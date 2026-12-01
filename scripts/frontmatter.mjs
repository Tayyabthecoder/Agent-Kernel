// Shared helpers for scripts/lint.mjs and scripts/manifest.mjs. No dependencies.

/** Neutral tool names (see .agents/tool-names.md). */
export const KNOWN_TOOLS = new Set([
  "read_file", "write_file", "edit_file", "run_command", "send_message", "manage_task",
  "view_file", "grep_search", "find_by_name", "write_to_file", "replace_file_content",
  "search_web", "read_url_content",
]);

/** Tools that count as mutating for least privilege (.agents/tool-names.md, "Write and Command Access"). */
export const WRITE_TOOLS = new Set(["write_file", "write_to_file", "edit_file", "replace_file_content"]);
export const COMMAND_TOOLS = new Set(["run_command"]);

/** Capability tiers (see .agents/model-tiers.md). */
export const TIERS = new Set(["fast", "reasoning"]);

const unquote = (v) => v.trim().replace(/^["']|["']$/g, "");

/**
 * Minimal YAML frontmatter reader for the shapes used in .agents/:
 *   key: value
 *   key:            followed by "  - item" lines  -> array
 *   key:            followed by "  sub: value"    -> one-level object
 * Returns null when the file has no frontmatter.
 */
export function frontmatter(text) {
  const m = text.replace(/^﻿/, "").match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return null;
  const fm = {};
  let key = null;
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/);
    if (kv) {
      key = kv[1];
      fm[key] = kv[2].trim() === "" ? [] : unquote(kv[2]);
      continue;
    }
    if (!key) continue;
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && Array.isArray(fm[key])) { fm[key].push(unquote(item[1])); continue; }
    const sub = line.match(/^\s+([A-Za-z_][\w-]*):\s*(.*)$/);
    if (sub) {
      if (Array.isArray(fm[key]) && fm[key].length === 0) fm[key] = {};
      if (fm[key] && typeof fm[key] === "object" && !Array.isArray(fm[key])) fm[key][sub[1]] = unquote(sub[2]);
    }
  }
  return fm;
}

/** First "# Heading" line in a Markdown file, outside frontmatter. */
export function firstHeading(text) {
  const body = text.replace(/^﻿/, "").replace(/^---\r?\n[\s\S]*?\r?\n---/, "");
  const h = body.match(/^#\s+(.+?)\s*$/m);
  return h ? h[1] : null;
}
