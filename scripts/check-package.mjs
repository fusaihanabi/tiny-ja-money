import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { copyFileSync, existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath } from "node:url"

const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)))
const dependencies = realpathSync(join(root, "node_modules"))
assert.equal(dirname(dependencies), root)
const npm = process.env.npm_execpath
assert.ok(npm, "Run this check with npm run check:package")
const consumer = mkdtempSync(join(dependencies, ".tiny-ja-money-package-"))
const cache = join(consumer, "cache")
// A publish dry run can pass dry-run through to this lifecycle script.
const offline = ["--offline", "--ignore-scripts", "--no-dry-run", "--cache", cache]

try {
  const report = execFileSync(process.execPath, [npm, "pack", "--json", "--pack-destination", consumer, ...offline], {
    cwd: root,
    encoding: "utf8",
  })
  const [{ filename, files, size }] = JSON.parse(report)
  const archive = join(consumer, filename)
  assert.ok(existsSync(archive), `npm pack did not create ${archive}`)
  const paths = files.map(({ path }) => path)
  const docs = ["README.md", "README.ja.md", "API.md", "CHANGELOG.md", "LICENSE", "package.json"]
  for (const path of [...docs, "dist/index.js", "dist/index.d.ts"]) assert.ok(paths.includes(path), `Missing ${path}`)
  for (const path of paths) {
    assert.ok(docs.includes(path) || /^dist\/[a-z]+\.(js|d\.ts)$/u.test(path), `Unexpected file ${path}`)
    if (path.endsWith(".js")) assert.ok(paths.includes(path.replace(/\.js$/u, ".d.ts")), `Missing declarations for ${path}`)
  }

  writeFileSync(join(consumer, "package.json"), JSON.stringify({ name: "tiny-ja-money-consumer", private: true }))
  copyFileSync(join(root, "scripts", "package-consumer.mts"), join(consumer, "consumer.mts"))
  const options = { cwd: consumer, stdio: "inherit" }
  execFileSync(process.execPath, [npm, "install", "--no-audit", "--no-fund", ...offline, archive], options)
  const manifest = JSON.parse(readFileSync(join(consumer, "node_modules", "tiny-ja-money", "package.json"), "utf8"))
  assert.deepEqual(manifest.dependencies ?? {}, {})
  assert.equal(manifest.sideEffects, false)
  const tsc = join(dependencies, "typescript", "bin", "tsc")
  execFileSync(process.execPath, [tsc, "--strict", "--verbatimModuleSyntax", "--module", "NodeNext",
    "--target", "ES2020", "consumer.mts"], options)
  execFileSync(process.execPath, ["consumer.mjs"], options)
  console.log(`Verified ${filename} (${size} bytes, ${paths.length} files) from a clean ESM consumer.`)
} finally {
  const directory = realpathSync(consumer)
  assert.equal(dirname(directory), dependencies)
  rmSync(directory, { recursive: true, force: true })
}
