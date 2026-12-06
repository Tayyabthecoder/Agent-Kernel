#!/usr/bin/env node
// Installs or updates Agent Kernel in a project. No dependencies (Node.js 18+).
//
//   node scripts/install.mjs <project-dir> [--dry-run] [--force] [--claude-code]
//        [--exclude=<skill>[,<skill>]] [--include=<skill>[,<skill>]]
//
// Run it from a clone or download of Agent Kernel. It:
//   - copies .agents/ into the project. A checksum record (.agents/.agent-kernel-install.json)
//     lets later runs update files you have not edited, keep files you edited, and leave
//     files you deleted deleted. Files removed from Agent Kernel are removed only if unedited.
//   - creates AGENTS.md and CLAUDE.md, or adds Agent Kernel's content to existing ones inside
//     an "agent-kernel" marked block that later runs replace. Text outside the block is never
//     changed.
//   - skips files a skill lists in its .install-ignore (maintainer-only files such as data
//     validators), and skills you exclude.
//
// Options:
//   --dry-run      show what would change without writing anything
//   --force        also overwrite .agents/ files you edited (your version is lost)
//   --claude-code  then run .agents/scripts/claude-code-sync.mjs in the project
//   --exclude=a,b  do not install these skills (for example ui-ux-pro-max, ~2 MB, needs Python);
//                  remembered for later runs, and unedited files of them are removed
//   --include=a,b  install skills excluded earlier again
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { join, dirname, resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const STATE_FILE = ".agent-kernel-install.json";
const IGNORE_FILE = ".install-ignore";
// Local tool caches and environments (for example a skill's .venv) are never shipped.
const SKIP = new Set([".git", "node_modules", "__pycache__", ".venv", "venv", ".pytest_cache", ".mypy_cache", ".ruff_cache", ".DS_Store", "Thumbs.db", STATE_FILE, IGNORE_FILE]);
const START = "<!-- agent-kernel:start (managed by Agent Kernel's install script; edit outside this block) -->";
const END = "<!-- agent-kernel:end -->";

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log(readFileSync(fileURLToPath(import.meta.url), "utf8").split("\n").filter((l) => l.startsWith("//")).map((l) => l.slice(3)).join("\n"));
  process.exit(0);
}
const flags = new Set(args.filter((a) => a.startsWith("--") && !a.includes("=")));
for (const f of flags) if (!["--dry-run", "--force", "--claude-code"].includes(f)) fail(`unknown option ${f} (see --help)`);
const listOpt = (name) => args.filter((a) => a.startsWith(`--${name}=`)).flatMap((a) => a.slice(name.length + 3).split(",")).map((s) => s.trim()).filter(Boolean);
for (const a of args) if (a.includes("=") && a.startsWith("--") && !/^--(exclude|include)=/.test(a)) fail(`unknown option ${a.split("=")[0]} (see --help)`);
const excludeArg = listOpt("exclude");
const includeArg = listOpt("include");
const positional = args.filter((a) => !a.startsWith("--"));
if (positional.length !== 1) fail("usage: node scripts/install.mjs <project-dir> [--dry-run] [--force] [--claude-code] [--exclude=<skill>] [--include=<skill>]");
const dryRun = flags.has("--dry-run");
const force = flags.has("--force");

const DEST = resolve(positional[0]);
if (!existsSync(DEST) || !statSync(DEST).isDirectory()) fail(`${DEST} is not a directory`);
if (DEST === SRC) fail("the project directory is Agent Kernel itself; pass your project's directory");
if (!existsSync(join(SRC, ".agents", "rules"))) fail(`${SRC} does not look like Agent Kernel (no .agents/rules)`);

const log = { added: [], updated: [], removed: [], kept: [], notRestored: [], entry: [], excluded: [] };

function fail(msg) {
  console.error(`error: ${msg}`);
  process.exit(1);
}
const rawHash = (buf) => createHash("sha256").update(buf).digest("hex");
// Text files are hashed with CRLF read as LF, so a checkout's line endings
// (LF in the release zip, often CRLF in a Windows clone) are not changes.
const hash = (buf) => (buf.includes(0) ? rawHash(buf) : rawHash(Buffer.from(buf.toString("latin1").replace(/\r\n/g, "\n"), "latin1")));
// State files written before line endings were ignored hold raw-byte hashes.
const unedited = (buf, recorded) => recorded !== undefined && (recorded === hash(buf) || recorded === rawHash(buf));
const posix = (p) => p.split(sep).join("/");

function* walk(dir, base = dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p, base);
    else if (e.isFile()) yield posix(relative(base, p));
  }
}

function writeFile(path, data) {
  if (dryRun) return;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}

// ── .agents/ ─────────────────────────────────────────────────────────────
function syncAgentsDir() {
  const srcDir = join(SRC, ".agents");
  const destDir = join(DEST, ".agents");
  const statePath = join(destDir, STATE_FILE);
  const state = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : {};
  const previous = state.files ?? {};
  const next = {};

  // Skills to leave out: remembered from earlier runs, plus --exclude, minus --include.
  const skills = new Set(readdirSync(join(srcDir, "skills")).filter((d) => statSync(join(srcDir, "skills", d)).isDirectory()));
  for (const s of [...excludeArg, ...includeArg]) if (!skills.has(s)) fail(`unknown skill "${s}"`);
  const excluded = new Set([...(state.excluded ?? []), ...excludeArg].filter((s) => skills.has(s) && !includeArg.includes(s)));
  log.excluded = [...excluded].sort();

  // Maintainer-only files a skill lists in its .install-ignore.
  const ignored = [];
  for (const s of skills) {
    const p = join(srcDir, "skills", s, IGNORE_FILE);
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, "utf8").split(/\r?\n/)) {
      const entry = line.trim();
      if (entry && !entry.startsWith("#")) ignored.push(`skills/${s}/${entry}`);
    }
  }
  const skipped = (rel) =>
    [...excluded].some((s) => rel.startsWith(`skills/${s}/`)) ||
    ignored.some((i) => (i.endsWith("/") ? rel.startsWith(i) : rel === i));

  for (const rel of walk(srcDir)) {
    if (skipped(rel)) continue;
    const data = readFileSync(join(srcDir, rel));
    const srcHash = hash(data);
    const target = join(destDir, rel);
    if (!existsSync(target)) {
      if (rel in previous && !force) { log.notRestored.push(rel); next[rel] = previous[rel]; continue; }
      writeFile(target, data); log.added.push(rel); next[rel] = srcHash; continue;
    }
    const destData = readFileSync(target);
    if (hash(destData) === srcHash) { next[rel] = srcHash; continue; }
    if (unedited(destData, previous[rel]) || force) {
      writeFile(target, data); log.updated.push(rel); next[rel] = srcHash; continue;
    }
    // Edited locally (or present before the first install): keep it, and keep it marked as edited.
    log.kept.push(rel);
    next[rel] = previous[rel] ?? srcHash;
  }

  // Files Agent Kernel no longer ships: remove them only if unedited.
  for (const rel of Object.keys(previous)) {
    if (rel in next) continue;
    const target = join(destDir, rel);
    if (!existsSync(target)) continue;
    if (unedited(readFileSync(target), previous[rel]) || force) {
      if (!dryRun) {
        rmSync(target);
        // Prune folders left empty, up to .agents/ itself.
        for (let d = dirname(target); d !== destDir && d.startsWith(destDir) && readdirSync(d).length === 0; d = dirname(d)) rmSync(d, { recursive: true });
      }
      log.removed.push(rel);
    } else {
      log.kept.push(`${rel} (no longer in Agent Kernel)`);
    }
  }

  writeFile(statePath, JSON.stringify({ note: "Written by Agent Kernel's scripts/install.mjs; checksums of installed .agents/ files.", excluded: log.excluded, files: next }, null, 2) + "\n");
}

// ── AGENTS.md / CLAUDE.md ────────────────────────────────────────────────
function mergeEntryPoint(name, blockFor) {
  const target = join(DEST, name);
  const source = readFileSync(join(SRC, name), "utf8").replace(/\r\n/g, "\n").trim();
  if (!existsSync(target)) {
    writeFile(target, `${START}\n${blockFor(source, "")}\n${END}\n`);
    log.entry.push(`${name}: created`);
    return;
  }
  const raw = readFileSync(target, "utf8");
  const eol = raw.includes("\r\n") ? "\r\n" : "\n";
  const text = raw.replace(/\r\n/g, "\n");
  const s = text.indexOf(START), e = text.indexOf(END);
  let out;
  if (s !== -1 && e > s) {
    const outside = text.slice(0, s) + text.slice(e + END.length);
    out = `${text.slice(0, s)}${START}\n${blockFor(source, outside)}\n${END}${text.slice(e + END.length)}`;
  } else if (s !== -1 || e !== -1) {
    fail(`${name} has an incomplete agent-kernel block; fix or remove the marker lines and re-run`);
  } else {
    out = `${text.replace(/\n*$/, "")}\n\n${START}\n${blockFor(source, text)}\n${END}\n`;
  }
  if (out === text) return;
  writeFile(target, out.replace(/\n/g, eol));
  log.entry.push(`${name}: ${s === -1 ? "added Agent Kernel block" : "updated Agent Kernel block"}`);
}

// CLAUDE.md: drop import lines the user's own text already has.
const claudeBlock = (source, outside) => {
  const have = new Set(outside.split("\n").map((l) => l.trim()).filter((l) => l.startsWith("@")));
  return source.split("\n").filter((l) => !have.has(l.trim())).join("\n").replace(/\n{3,}/g, "\n\n").trim();
};

syncAgentsDir();
mergeEntryPoint("AGENTS.md", (source) => source);
mergeEntryPoint("CLAUDE.md", claudeBlock);

const show = (label, list) => { if (list.length) console.log(`${label} (${list.length}):\n${list.map((x) => `  ${x}`).join("\n")}`); };
console.log(`${dryRun ? "Dry run, nothing written. " : ""}Agent Kernel -> ${DEST}`);
show("Entry points", log.entry);
console.log(`.agents/: ${log.added.length} added, ${log.updated.length} updated, ${log.removed.length} removed`);
show("Kept your edited version (use --force to overwrite)", log.kept);
show("Not restored because you deleted them", log.notRestored);
if (log.excluded.length) console.log(`Excluded skills (add back with --include=<skill>): ${log.excluded.join(", ")}`);
if (!dryRun && /^@\.agents\/rules\/security\.md\s*$/m.test(readFileSafe(join(DEST, "CLAUDE.md")))) {
  console.log("Note: CLAUDE.md imports rules/security.md; import rules/security-baseline.md instead for a smaller always-on context.");
}

if (flags.has("--claude-code")) {
  const sync = join(DEST, ".agents", "scripts", "claude-code-sync.mjs");
  if (dryRun) console.log("Would run .agents/scripts/claude-code-sync.mjs");
  else {
    const r = spawnSync(process.execPath, [sync], { stdio: "inherit", cwd: DEST });
    if (r.status !== 0) fail("claude-code-sync.mjs failed");
  }
}

function readFileSafe(p) {
  return existsSync(p) ? readFileSync(p, "utf8") : "";
}
