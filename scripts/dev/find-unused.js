#!/usr/bin/env node
/**
 * Lists files under src/ that are not reachable from any Next.js entry point.
 *
 *   node scripts/dev/find-unused.js          # print unused files
 *   node scripts/dev/find-unused.js --json   # machine readable
 *
 * Entry points: app router special files (page/layout/route/loading/error/...),
 * proxy.ts / middleware.ts, instrumentation.ts. Imports are followed through
 * `@/` aliases, relative paths, `export ... from` and dynamic `import()`.
 * Anything else is reported as unused. Review each file before deleting it:
 * a file loaded by string (e.g. `require(variable)`) cannot be detected.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(ROOT, "src");
const EXTS = [".ts", ".tsx", ".js", ".jsx"];

function walk(dir, out = []) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) walk(full, out);
    else if (
      EXTS.includes(path.extname(name)) &&
      !name.endsWith(".d.ts") &&
      !/\.(test|spec)\.(t|j)sx?$/.test(name) // unit tests are entry points of their own
    )
      out.push(full);
  }
  return out;
}

function resolveSpecifier(spec, fromFile) {
  let base;
  if (spec.startsWith("@/")) base = path.join(SRC, spec.slice(2));
  else if (spec.startsWith(".")) base = path.resolve(path.dirname(fromFile), spec);
  else return null; // external package
  const candidates = [base, ...EXTS.map((e) => base + e), ...EXTS.map((e) => path.join(base, "index" + e))];
  return candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile()) || null;
}

const SPEC_RE = /(?:from\s+|import\s*\(\s*|import\s+|require\(\s*)["']([^"']+)["']/g;

function importsOf(file) {
  const text = fs.readFileSync(file, "utf8");
  const found = new Set();
  let m;
  while ((m = SPEC_RE.exec(text))) {
    const resolved = resolveSpecifier(m[1], file);
    if (resolved) found.add(resolved);
  }
  return found;
}

const files = walk(SRC);
const isEntry = (f) => {
  const rel = path.relative(SRC, f).split(path.sep).join("/");
  return (
    /^app\/(?:.*\/)?(page|layout|route|loading|error|global-error|not-found|global-not-found|template|default|manifest|sitemap|robots|opengraph-image|twitter-image|icon|apple-icon)\.(t|j)sx?$/.test(rel) ||
    /^(proxy|middleware|instrumentation)\.(t|j)s$/.test(rel)
  );
};

const reachable = new Set();
const queue = files.filter(isEntry);
// root-level middleware/proxy lives outside src/
for (const name of ["proxy", "middleware", "instrumentation"]) {
  for (const e of [".ts", ".js"]) {
    const p = path.join(ROOT, name + e);
    if (fs.existsSync(p)) queue.push(p);
  }
}
while (queue.length) {
  const f = queue.pop();
  if (reachable.has(f)) continue;
  reachable.add(f);
  for (const dep of importsOf(f)) if (!reachable.has(dep)) queue.push(dep);
}

const unused = files.filter((f) => !reachable.has(f)).map((f) => path.relative(ROOT, f)).sort();

if (process.argv.includes("--json")) {
  console.log(JSON.stringify(unused, null, 2));
} else if (unused.length === 0) {
  console.log("No unused files found under src/.");
} else {
  console.log(`${unused.length} file(s) not reachable from any entry point:\n`);
  unused.forEach((f) => console.log("  " + f));
}
