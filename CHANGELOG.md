# Changelog

All notable changes to Agent Kernel are recorded here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.2.0] - 2026-12-15

### Removed

- Removed off-topic non-software-engineering agents (`chief-of-staff` and
  `marketing-agent`), bringing extended agents from 67 to 65 (75 agents total).

### Changed

- Clarified in `README.md`, `AGENTS.md`, and `.agents/agents/README.md` that
  Markdown tool declarations are instructions to the assistant (enforced only
  where the host platform maps tool allowlists) and that 27 extended specialists
  also declare write tools.
- Clarified upstream **ECC** attribution (`Everything Claude Code` /
  `ecc-universal`) and distinguished optional helper scripts and `*-hooks.md`
  suggestions from required runtime overhead.

## [1.1.1] - 2026-12-06

### Fixed

- The installer ignores line-ending differences, so updating a project
  installed from the release zip (LF) with a Windows clone (CRLF) no longer
  reports unchanged files as updated. Installs made with earlier versions
  still update normally.

## [1.1.0] - 2026-12-06

### Added

- **Installer** (`scripts/install.mjs`): installs Agent Kernel into a project
  and updates it safely when re-run. It keeps files you edited, does not restore
  files you deleted, and merges into existing `AGENTS.md` and `CLAUDE.md`
  through a marked block. Options: `--dry-run`, `--force`, `--claude-code`,
  `--exclude=<skill>`, and `--include=<skill>`.
- **Claude Code sync** (`.agents/scripts/claude-code-sync.mjs`): registers the
  agents as Claude Code subagents and the skills as Claude Code skills by
  generating `.claude/agents/` and `.claude/skills/`.
- **Security baseline** (`.agents/rules/security-baseline.md`): a short
  always-on rule with the security non-negotiables and the issue response
  protocol.
- **Skill `.install-ignore`**: lists maintainer-only files that the installer
  does not copy into projects.
- **`requires: ecc-plugin`** frontmatter marker for the agents and skills that
  only work with the ECC plugin.
- **Lint checks**: skill and rule frontmatter, unknown slash commands, links
  from installed files to files that are not installed, and the license copies
  in `.agents/`.
- CI smoke tests for the installer and the Claude Code sync.
- **Release zip**: pushing a version tag builds `agent-kernel-<version>.zip`
  (what the installer puts in a project) with a SHA-256 checksum and publishes
  it as a GitHub release, with that version's changelog section as the notes.

### Changed

- The always-on context loaded in every session dropped from about 31 KB to
  about 19 KB. `security.md` now loads on demand (`model_decision`) instead of
  always.
- Installs are smaller: about 5.5 MB instead of 6.8 MB, or about 3.4 MB with
  `--exclude=ui-ux-pro-max`.
- Fourteen overlapping skills now state in their descriptions when to use the
  other one, for example `e2e-testing` and `end-to-end-testing`.
- `THIRD_PARTY_NOTICES.md` moved into `.agents/`, and `.agents/LICENSE` was
  added, so both notices are installed with the framework as the MIT licenses
  require.
- The CI lint workflow runs on Node.js 24.

### Fixed

- The core agent count in `core-workflow.md`, the template count in the README,
  and references to a nonexistent `.agents/hooks.json`.
- Upstream ECC slash commands that do not exist in Agent Kernel now point to
  equivalent skills; skill scripts run from `.agents/skills/` instead of
  `~/.claude/skills/`.
- Links in `AGENTS.md` and the agents guide that broke inside installed
  projects.
- The installer and the Claude Code sync no longer copy local tool folders such
  as `.venv` or `__pycache__`.

### Upgrade notes

- Projects that still import `@.agents/rules/security.md` in `CLAUDE.md` keep
  working; import `@.agents/rules/security-baseline.md` instead for the smaller
  always-on context. The installer updates its own `CLAUDE.md` block for you.
- Keep `.agents/LICENSE` and `.agents/THIRD_PARTY_NOTICES.md` when trimming an
  installation.

## [1.0.0] - 2026-12-01

First tagged release.

- 77 agents (10 core, 67 extended), 126 rules (3 always-on safeguards, 12
  domain standards, 111 stack rules), 129 skills, 15 workflows, and 11 document
  templates.
- Entry points: `AGENTS.md` and `CLAUDE.md`.
- `manifest.json`: a generated index of every component, checked in CI.

[Unreleased]: https://github.com/Tayyabthecoder/Agent-Kernel/compare/v1.2.0...HEAD
[1.2.0]: https://github.com/Tayyabthecoder/Agent-Kernel/compare/v1.1.1...v1.2.0
[1.1.1]: https://github.com/Tayyabthecoder/Agent-Kernel/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/Tayyabthecoder/Agent-Kernel/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Tayyabthecoder/Agent-Kernel/releases/tag/v1.0.0
