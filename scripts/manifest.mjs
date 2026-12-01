#!/usr/bin/env node
// Builds manifest.json: a machine-readable index of everything in .agents/.
// Downstream tools (e.g. the Agent Kernel website) read this file instead of
// hand-copying counts and metadata. No dependencies.
//
// Usage:
//   node scripts/manifest.mjs           write manifest.json
//   node scripts/manifest.mjs --check   fail if manifest.json is missing or stale (used in CI)
//
// The output is deterministic (sorted, no timestamps or commit hashes) so that
// --check only fails when the content of .agents/ actually changed.
import { readFileSync, readdirSync, existsSync, statSync, writeFileSync } from "node:fs";
import { join, dirname, resolve, relative, extname, basename } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { frontmatter, firstHeading, TIERS, KNOWN_TOOLS, WRITE_TOOLS, COMMAND_TOOLS } from "./frontmatter.mjs";

export const SCHEMA_VERSION = 1;

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const A = join(root, ".agents");
const OUT = join(root, "manifest.json");
const rel = (p) => relative(root, p).replaceAll("\\", "/");
// Code-point order, not localeCompare: output must be identical on every OS/locale.
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const byName = (a, b) => cmp(a.name, b.name);
const read = (p) => readFileSync(p, "utf8");
const errors = [];

// Only index files that would exist in a fresh clone. Local, git-ignored files
// (e.g. a skill's Python .venv/) must not change the manifest, or --check
// passes locally and fails in CI. With git: tracked + new non-ignored files.
// Without git: skip hidden directories inside .agents/.
function gitVisibleFiles() {
  try {
    const out = execFileSync(
      "git",
      ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", ".agents"],
      { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
    return new Set(out.split("\0").filter((f) => f && existsSync(join(root, f))));
  } catch {
    return null;
  }
}
const VISIBLE = gitVisibleFiles();
const isVisible = (p) =>
  VISIBLE ? VISIBLE.has(rel(p)) : !rel(p).split("/").slice(1).some((seg) => seg.startsWith("."));
const hasVisibleFiles = (dir) => {
  const prefix = `${rel(dir)}/`;
  return VISIBLE ? [...VISIBLE].some((f) => f.startsWith(prefix)) : isVisible(dir);
};
const listFiles = (dir) => readdirSync(dir).filter((f) => isVisible(join(dir, f))).sort(cmp);

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true }).sort(byName)) {
    const p = join(dir, e.name);
    if (e.isDirectory()) { if (hasVisibleFiles(p)) yield* walk(p); }
    else if (isVisible(p)) yield p;
  }
}

// ── Agents ────────────────────────────────────────────────────────────────
const skillNames = new Set(
  readdirSync(join(A, "skills")).filter((d) => {
    const p = join(A, "skills", d);
    return statSync(p).isDirectory() && hasVisibleFiles(p);
  }),
);

const agents = listFiles(join(A, "agents"))
  .filter((f) => f.endsWith(".md") && f !== "README.md")
  .map((f) => {
    const p = join(A, "agents", f);
    const fm = frontmatter(read(p)) ?? {};
    const tools = Array.isArray(fm.tools) ? fm.tools : [];
    const skills = (Array.isArray(fm.skills) ? fm.skills : []).map((s) => s.replace(/^skills\//, "").replace(/\/$/, ""));
    for (const s of skills) if (!skillNames.has(s)) errors.push(`${rel(p)}: references missing skill "${s}"`);
    return {
      name: fm.name,
      description: fm.description ?? "",
      tier: fm.tier,
      core: fm.core === "true",
      tools,
      canWrite: tools.some((t) => WRITE_TOOLS.has(t)),
      canRunCommands: tools.some((t) => COMMAND_TOOLS.has(t)),
      commandExecutionPolicy: typeof fm.commandExecutionPolicy === "string" ? fm.commandExecutionPolicy : null,
      skills,
      path: rel(p),
    };
  })
  .sort(byName);

// ── Rules ─────────────────────────────────────────────────────────────────
const RULE_KIND = { always_on: "safeguard", model_decision: "domain", glob: "stack" };
// Stack rules are named "<stack>-<aspect>.md"; the aspect list keeps multi-word
// stacks such as "react-native" intact. A new aspect must be added here.
const STACK_RULE = /^(.+?)-(coding-style|hooks|patterns|security|testing|fastapi|accessibility|performance|production-readiness|design-quality)$/;

const rules = listFiles(join(A, "rules"))
  .filter((f) => f.endsWith(".md") && f !== "README.md")
  .map((f) => {
    const p = join(A, "rules", f);
    const fm = frontmatter(read(p)) ?? {};
    const name = basename(f, ".md");
    const kind = RULE_KIND[fm.trigger];
    if (!kind) errors.push(`${rel(p)}: unknown trigger "${fm.trigger ?? ""}"`);
    let stack = null;
    if (kind === "stack") {
      const m = name.match(STACK_RULE);
      if (m) stack = m[1];
      else errors.push(`${rel(p)}: stack rule name does not match <stack>-<aspect> (update STACK_RULE in scripts/manifest.mjs)`);
    }
    const globs = Array.isArray(fm.paths) ? fm.paths : typeof fm.globs === "string" ? [fm.globs] : [];
    return {
      name,
      description: fm.description ?? "",
      kind: kind ?? null,
      stack,
      globs,
      source: typeof fm.source === "string" ? fm.source : null,
      path: rel(p),
    };
  })
  .sort(byName);

// ── Skills ────────────────────────────────────────────────────────────────
const SCRIPT_LANGUAGES = { ".py": "python", ".sh": "shell", ".ps1": "powershell", ".mjs": "node", ".js": "node", ".ts": "node" };

const skills = [...skillNames]
  .map((dir) => {
    const p = join(A, "skills", dir, "SKILL.md");
    const fm = existsSync(p) ? frontmatter(read(p)) ?? {} : {};
    const languages = new Set();
    for (const file of walk(join(A, "skills", dir))) {
      const lang = SCRIPT_LANGUAGES[extname(file)];
      if (lang) languages.add(lang);
    }
    const origin =
      typeof fm.origin === "string" ? fm.origin
      : fm.metadata && typeof fm.metadata === "object" && typeof fm.metadata.origin === "string" ? fm.metadata.origin
      : null;
    return {
      name: dir,
      description: fm.description ?? "",
      origin,
      hasScripts: languages.size > 0,
      scriptLanguages: [...languages].sort(),
      path: rel(p),
    };
  })
  .sort(byName);

// ── Workflows ─────────────────────────────────────────────────────────────
const workflows = listFiles(join(A, "workflows"))
  .filter((f) => f.endsWith(".md") && f !== "README.md")
  .map((f) => {
    const p = join(A, "workflows", f);
    const fm = frontmatter(read(p)) ?? {};
    return {
      name: basename(f, ".md"),
      description: fm.description ?? "",
      argumentHint: typeof fm["argument-hint"] === "string" ? fm["argument-hint"] : null,
      source: typeof fm.source === "string" ? fm.source : null,
      path: rel(p),
    };
  })
  .sort(byName);

// ── Templates ─────────────────────────────────────────────────────────────
const templates = [...walk(join(A, "templates"))]
  .filter((p) => p.endsWith(".md") && basename(p) !== "README.md")
  .map((p) => ({
    name: basename(p, ".md"),
    title: firstHeading(read(p)) ?? basename(p, ".md"),
    category: relative(join(A, "templates"), dirname(p)).replaceAll("\\", "/") || null,
    path: rel(p),
  }))
  .sort(byName);

// ── Manifest ──────────────────────────────────────────────────────────────
const countBy = (items, key) =>
  Object.fromEntries(
    Object.entries(items.reduce((acc, i) => ((acc[i[key]] = (acc[i[key]] ?? 0) + 1), acc), {})).sort(([a], [b]) => cmp(a, b)),
  );

const coreAgents = agents.filter((a) => a.core).length;
const manifest = {
  schemaVersion: SCHEMA_VERSION,
  counts: {
    agents: agents.length,
    coreAgents,
    extendedAgents: agents.length - coreAgents,
    rules: rules.length,
    rulesByKind: countBy(rules, "kind"),
    skills: skills.length,
    skillsWithScripts: skills.filter((s) => s.hasScripts).length,
    workflows: workflows.length,
    templates: templates.length,
    templateCategories: new Set(templates.map((t) => t.category)).size,
    total: agents.length + rules.length + skills.length + workflows.length + templates.length,
  },
  tiers: [...TIERS].sort(),
  tools: [...KNOWN_TOOLS].sort(),
  agents,
  rules,
  skills,
  workflows,
  templates,
};

if (errors.length) {
  console.error(errors.join("\n"));
  console.error(`\n${errors.length} problem(s) found; manifest not written.`);
  process.exit(1);
}

const json = `${JSON.stringify(manifest, null, 2)}\n`;
const summary = `${agents.length} agents (${coreAgents} core), ${rules.length} rules, ${skills.length} skills, ${workflows.length} workflows, ${templates.length} templates`;

if (process.argv.includes("--check")) {
  const current = existsSync(OUT) ? read(OUT).replace(/\r\n/g, "\n") : null;
  if (current !== json) {
    console.error(`${rel(OUT)} is ${current === null ? "missing" : "out of date"}. Run: node scripts/manifest.mjs`);
    process.exit(1);
  }
  console.log(`OK: ${rel(OUT)} is up to date (${summary}).`);
} else {
  writeFileSync(OUT, json);
  console.log(`Wrote ${rel(OUT)}: ${summary}.`);
}
