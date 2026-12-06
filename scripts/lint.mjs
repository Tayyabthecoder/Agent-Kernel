#!/usr/bin/env node
// Consistency checks for the .agents/ framework. No dependencies.
// Usage: node scripts/lint.mjs
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { join, dirname, resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { frontmatter, KNOWN_TOOLS, TIERS } from "./frontmatter.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const A = join(root, ".agents");
const errors = [];
const err = (file, msg) => errors.push(`${relative(root, file).replaceAll("\\", "/")}: ${msg}`);

// 1. Agent frontmatter
const agentFiles = readdirSync(join(A, "agents")).filter((f) => f.endsWith(".md") && f !== "README.md");
const coreFlagged = new Set();
for (const f of agentFiles) {
  const p = join(A, "agents", f);
  const fm = frontmatter(readFileSync(p, "utf8"));
  if (!fm) { err(p, "missing frontmatter"); continue; }
  if (fm.name !== f.replace(/\.md$/, "")) err(p, `name "${fm.name}" does not match filename`);
  if (!fm.description) err(p, "missing description");
  if (!TIERS.has(fm.tier)) err(p, `tier must be fast|reasoning, got "${fm.tier ?? ""}"`);
  if (!Array.isArray(fm.tools) || fm.tools.length === 0) err(p, "missing tools list");
  else for (const t of fm.tools) if (!KNOWN_TOOLS.has(t)) err(p, `unknown tool "${t}" (add it to .agents/tool-names.md and scripts/frontmatter.mjs)`);
  if (fm.core !== undefined && fm.core !== "true") err(p, `core must be "true" or omitted, got "${fm.core}"`);
  if (fm.core === "true") coreFlagged.add(fm.name);
}

// 1b. `core: true` agents match the "Core Framework Agents" table in AGENTS.md
const agentsMdPath = join(root, "AGENTS.md");
const coreSection = readFileSync(agentsMdPath, "utf8").split(/^## Core Framework Agents\s*$/m)[1]?.split(/^## /m)[0] ?? "";
const coreListed = new Set([...coreSection.matchAll(/^\|\s*`([a-z0-9-]+)`\s*\|/gm)].map((m) => m[1]));
if (coreListed.size === 0) err(agentsMdPath, 'no agents found in the "Core Framework Agents" table');
for (const n of coreListed) if (!coreFlagged.has(n)) err(join(A, "agents", `${n}.md`), "listed as core in AGENTS.md but missing `core: true`");
for (const n of coreFlagged) if (!coreListed.has(n)) err(join(A, "agents", `${n}.md`), "has `core: true` but is not in the AGENTS.md core table");

// 2. Skills have SKILL.md
const skillDirs = readdirSync(join(A, "skills")).filter((d) => statSync(join(A, "skills", d)).isDirectory());
for (const d of skillDirs) if (!existsSync(join(A, "skills", d, "SKILL.md"))) err(join(A, "skills", d), "missing SKILL.md");

// 3. README counts
const count = (dir) => readdirSync(join(A, dir)).filter((f) => f !== "README.md").length;
const readmePath = join(root, "README.md");
const readme = readFileSync(readmePath, "utf8");
for (const dir of ["agents", "rules", "skills", "templates", "workflows"]) {
  const m = readme.match(new RegExp(`${dir}/\\s+#\\s+(\\d+)`));
  const actual = dir === "agents" ? agentFiles.length : count(dir);
  if (!m) err(readmePath, `no count found for ${dir}/ in directory tree`);
  else if (Number(m[1]) !== actual) err(readmePath, `${dir}/ count is ${m[1]}, actual ${actual}`);
}

// 4. Relative links in Markdown resolve
function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === ".git" || e.name === "node_modules") continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p); else if (e.name.endsWith(".md")) yield p;
  }
}
for (const p of walk(root)) {
  const raw = readFileSync(p, "utf8");
  if (raw.charCodeAt(0) === 0xfeff) err(p, "starts with a UTF-8 BOM (breaks some frontmatter parsers)");
  const text = raw.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(https?:|mailto:|#)/.test(target)) continue;
    const file = decodeURIComponent(target.split("#")[0]);
    if (!file) continue;
    const abs = resolve(dirname(p), file);
    // Links into <project>/docs/ point at the consuming project's own docs, not this repo.
    if (!relative(root, abs).startsWith("..") && relative(root, abs).split(/[\\/]/)[0] === "docs") continue;
    if (!existsSync(abs)) { err(p, `broken link -> ${target}`); continue; }
    // Shipped files (AGENTS.md, CLAUDE.md, .agents/) must link only to shipped files;
    // README.md, LICENSE and other repository files are not installed into projects.
    if (isShipped(p) && !isShipped(abs)) err(p, `links to ${relative(root, abs).replaceAll("\\", "/")}, which is not installed into projects; use a GitHub URL instead -> ${target}`);
  }
}
// 4b. License notices ship inside .agents/ (MIT requires them in every copy).
const eol = (s) => s.replace(/\r\n/g, "\n");
if (!existsSync(join(A, "THIRD_PARTY_NOTICES.md"))) err(join(A, "THIRD_PARTY_NOTICES.md"), "missing; third-party notices must ship inside .agents/");
if (!existsSync(join(A, "LICENSE"))) err(join(A, "LICENSE"), "missing; copy the root LICENSE so it ships inside .agents/");
else if (eol(readFileSync(join(A, "LICENSE"), "utf8")) !== eol(readFileSync(join(root, "LICENSE"), "utf8"))) err(join(A, "LICENSE"), "differs from the root LICENSE; keep the two identical");

// 4c. CHANGELOG.md keeps an Unreleased section and a link for every version heading.
const changelogPath = join(root, "CHANGELOG.md");
if (!existsSync(changelogPath)) err(changelogPath, "missing");
else {
  const log = readFileSync(changelogPath, "utf8");
  if (!/^## \[Unreleased\]\s*$/m.test(log)) err(changelogPath, "needs a `## [Unreleased]` section for upcoming changes");
  for (const [, v] of log.matchAll(/^## \[([^\]]+)\]/gm)) {
    if (!new RegExp(`^\\[${v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\]: https?://`, "m").test(log)) err(changelogPath, `version heading [${v}] has no link definition at the bottom`);
  }
}

function isShipped(p) {
  const r = relative(root, p).replaceAll("\\", "/");
  return r === "AGENTS.md" || r === "CLAUDE.md" || r === ".agents" || r.startsWith(".agents/");
}

// 5. Named references in inline code (`skills/x`, `agents/x.md`, `rules/x.md`, ...)
// Code blocks are skipped: they hold example output and upstream (ECC) paths.
const KINDS = {
  skills: (n) => existsSync(join(A, "skills", n.replace(/\/.*$/, ""))),
  agents: (n) => existsSync(join(A, "agents", n)),
  rules: (n) => existsSync(join(A, "rules", n)),
  workflows: (n) => existsSync(join(A, "workflows", n)),
  templates: (n) => existsSync(join(A, "templates", n)),
};
for (const p of walk(A)) {
  const text = readFileSync(p, "utf8").replace(/```[\s\S]*?```/g, "");
  for (const [, span] of text.matchAll(/`([^`\n]+)`/g)) {
    if (/[~<*]|\.claude|^https?:/.test(span)) continue;
    const m = span.match(/^(?:\.agents\/)?(skills|agents|rules|workflows|templates)\/([A-Za-z0-9_.\/-]+?)\/?$/);
    if (m && !KINDS[m[1]](m[2])) err(p, `reference to missing ${m[1]}: \`${span}\``);
  }
}

// 6. Skill frontmatter: name matches the folder, description present
for (const d of skillDirs) {
  const p = join(A, "skills", d, "SKILL.md");
  if (!existsSync(p)) continue; // reported by check 2
  const fm = frontmatter(readFileSync(p, "utf8"));
  if (!fm) { err(p, "missing frontmatter"); continue; }
  if (fm.name !== d) err(p, `name "${fm.name ?? ""}" does not match folder "${d}"`);
  if (typeof fm.description !== "string" || !fm.description) err(p, "missing description");
}

// 7. Rule frontmatter: known trigger, description, and globs for glob rules
const TRIGGERS = new Set(["always_on", "model_decision", "glob"]);
for (const f of readdirSync(join(A, "rules")).filter((f) => f.endsWith(".md") && f !== "README.md")) {
  const p = join(A, "rules", f);
  const fm = frontmatter(readFileSync(p, "utf8"));
  if (!fm) { err(p, "missing frontmatter"); continue; }
  if (!TRIGGERS.has(fm.trigger)) err(p, `trigger must be always_on|model_decision|glob, got "${fm.trigger ?? ""}"`);
  if (typeof fm.description !== "string" || !fm.description) err(p, "missing description");
  const hasGlobs = (typeof fm.globs === "string" && fm.globs) || (Array.isArray(fm.paths) && fm.paths.length > 0);
  if (fm.trigger === "glob" && !hasGlobs) err(p, "glob rule needs `globs:` or `paths:`");
}

// 8. Slash commands in inline code (`/name`) resolve to a workflow or skill.
// Host built-ins and URL paths are not commands.
const HOST_COMMANDS = new Set(["compact", "context", "cost", "goal", "loop", "model", "reload-plugins", "schedule", "usage"]);
const URL_PATHS = new Set(["account", "admin", "checkout", "health", "healthz", "live", "metrics", "ready", "reset-password", "startup", "tmp"]);
const commands = new Set([
  ...readdirSync(join(A, "workflows")).map((f) => f.replace(/\.md$/, "")),
  ...skillDirs,
]);
// Components marked `requires: ecc-plugin` document ECC's own commands and are exempt.
const REQUIRES = new Set(["ecc-plugin"]);
const eccOnly = new Set();
const componentFiles = [
  ...agentFiles.map((f) => join(A, "agents", f)),
  ...skillDirs.map((d) => join(A, "skills", d, "SKILL.md")).filter((p) => existsSync(p)),
];
for (const p of componentFiles) {
  const fm = frontmatter(readFileSync(p, "utf8")) ?? {};
  if (fm.requires === undefined) continue;
  if (!REQUIRES.has(fm.requires)) err(p, `requires must be one of ${[...REQUIRES].join(", ")}, got "${fm.requires}"`);
  else eccOnly.add(p.endsWith("SKILL.md") ? dirname(p) + sep : p);
}
const isEccOnly = (p) => [...eccOnly].some((x) => p === x || p.startsWith(x));
for (const p of walk(A)) {
  if (isEccOnly(p)) continue;
  const text = readFileSync(p, "utf8").replace(/```[\s\S]*?```/g, "");
  for (const [, span] of text.matchAll(/`([^`\n]+)`/g)) {
    const m = span.match(/^\/([a-z][a-z0-9-]*)(?::[a-z0-9-]+)?(?:\s.*)?$/);
    if (!m || commands.has(m[1]) || HOST_COMMANDS.has(m[1]) || URL_PATHS.has(m[1])) continue;
    err(p, `unknown command \`${span.split(/\s/)[0]}\` (no matching workflow or skill; mark ECC-only components \`requires: ecc-plugin\`)`);
  }
}

if (errors.length) {
  console.error(errors.join("\n"));
  console.error(`\n${errors.length} problem(s) found.`);
  process.exit(1);
}
console.log(`OK: ${agentFiles.length} agents, ${skillDirs.length} skills checked.`);
