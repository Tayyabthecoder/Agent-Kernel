# <img src="https://agent-kernel-site.vercel.app/icon.svg" alt="" width="32" height="32" valign="middle" /> Agent Kernel

[![lint](https://github.com/Tayyabthecoder/Agent-Kernel/actions/workflows/lint.yml/badge.svg)](https://github.com/Tayyabthecoder/Agent-Kernel/actions/workflows/lint.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**Universal building blocks for reliable, production-grade AI agent systems.**

Agent Kernel is a portable framework of agents, engineering rules, skills,
workflows, and templates that equips AI coding assistants with consistent,
high-quality engineering standards. It is written in plain Markdown, works with
any assistant that reads project instruction files, and requires no background
daemon or package install (Node.js 18+ optional for the installer and Claude
Code sync).

Browse the interactive catalog and custom stack installer at
**[agent-kernel-site.vercel.app](https://agent-kernel-site.vercel.app/)**.

[![Agent Kernel overview](https://agent-kernel-site.vercel.app/opengraph-image.png)](https://agent-kernel-site.vercel.app/)

## Table of Contents

- [Why Agent Kernel](#why-agent-kernel)
- [Quick Start](#quick-start)
- [Example Run](#example-run)
- [What Is Included](#what-is-included)
- [Architecture](#architecture)
- [Repository Structure](#repository-structure)
- [Platform Compatibility](#platform-compatibility)
- [Design Principles](#design-principles)
- [Documentation](#documentation)
- [Contributing](#contributing)
- [License](#license)

## Why Agent Kernel

AI coding assistants are capable but inconsistent: without guidance, they may
make broad unrequested changes, skip verification, or overlook security. Agent
Kernel addresses this by giving every assistant in your project the same:

- **Always-on safeguards** that enforce minimal, verified, secure changes and
  protect uncommitted work.
- **Specialized agents** with clearly bounded, least-privilege responsibilities.
- **Reusable skills and workflows** that encode proven engineering practices.
- **Standard templates** for planning and architecture documents.

## Quick Start

Run the installer from a clone of this repository (Node.js 18 or later). It
copies the framework into your project and merges into an existing `AGENTS.md`
or `CLAUDE.md` instead of overwriting them:

```bash
git clone --depth 1 https://github.com/Tayyabthecoder/Agent-Kernel.git /tmp/agent-kernel
node /tmp/agent-kernel/scripts/install.mjs /path/to/your-project
```

The installer tracks file checksums in `.agents/.agent-kernel-install.json` and
merges into existing entry files without overwriting your text (preview first
with `--dry-run`):

```text
Dry run, nothing written. Agent Kernel -> /path/to/your-project
Entry points (2):
  AGENTS.md: added Agent Kernel block
  CLAUDE.md: added Agent Kernel block
.agents/: 471 added, 0 updated, 0 removed
```

Re-run the same command to update; files you edited are kept. Only need rules for
specific languages? Generate a filtered install command with the
[Install Builder](https://agent-kernel-site.vercel.app/install). Without Node.js,
extract `agent-kernel-<version>.zip` from a
[GitHub release](https://github.com/Tayyabthecoder/Agent-Kernel/releases) into
your project root (releases after 1.0.0), or copy three items from this
repository into your project root:

```text
your-project/
├── AGENTS.md      # Entry point read by most AI assistants
├── CLAUDE.md      # Entry point for Claude Code
└── .agents/       # Framework content
```

```bash
git clone --depth 1 https://github.com/Tayyabthecoder/Agent-Kernel.git /tmp/agent-kernel
cp -R /tmp/agent-kernel/.agents /tmp/agent-kernel/AGENTS.md /tmp/agent-kernel/CLAUDE.md /path/to/your-project/
```

Your assistant discovers the framework automatically on its next session. When
copying by hand into a project that already has an `AGENTS.md` or `CLAUDE.md`,
merge rather than overwrite them.

See the **[Setup Guide](SETUP_GUIDE.md)** for Windows instructions, merging
existing files, platform configuration, verification, and usage examples.

## Example Run

> **Prompt:** `Follow .agents/workflows/feature-dev.md to add HMAC verification to the billing webhook.`

```text
1. [always-on]          change-safety.md & security-baseline.md loaded automatically
2. [architect-planner]  (read-only)  -> Scopes Work Package 1: verifySignature() + tests (2 files)
3. [code-implementer]   (read/write) -> Applies minimal diff to lib/webhook.ts & webhook.test.ts
4. [Primary Agent]                   -> Runs tests (10/10 pass) and passes diff to audit
5. [security-auditor]   (read-only)  -> Flags non-constant-time === check -> sends fix back
6. [code-implementer]   (read/write) -> Switches to crypto.timingSafeEqual
7. [qa-reviewer]        (read-only)  -> Verifies updated diff + 12/12 passing tests -> Done
```

## What Is Included

| Component | Count | Description |
|---|---:|---|
| [Agents](.agents/agents/) | 75 | 10 core framework agents and 65 extended specialist agents |
| [Rules](.agents/rules/) | 127 | 16 core workflow and domain standards and 111 language and stack rules |
| [Skills](.agents/skills/) | 129 | On-demand engineering, review, process, and design skills |
| [Workflows](.agents/workflows/) | 15 | Step-by-step engineering playbooks |
| [Templates](.agents/templates/) | 11 | Planning, requirements, and architecture document templates in 9 categories |

### Agents

The **10 core agents** form the primary architecture and are the default choice:

| Agent | Purpose |
|---|---|
| `architect-planner` | Turns requirements into work packages |
| `code-implementer` | Executes approved code changes (the only core agent with write access) |
| `qa-reviewer` | Gates quality before changes are finalized |
| `security-auditor` | Audits for vulnerabilities and exposed secrets |
| `diagnostic-debugger` | Performs root-cause analysis of defects |
| `accessibility-auditor` | Reviews WCAG and accessibility compliance |
| `docs-auditor` | Verifies documentation matches the code |
| `dependency-auditor` | Audits packages for risk and known vulnerabilities |
| `release-manager` | Issues go/no-go decisions on release readiness |
| `agent-evaluator` | Scores the quality of agent output |

The **65 extended agents**, adapted from the upstream
[ECC (Everything Claude Code)](https://github.com/affaan-m/ECC) project
(`ecc-universal`, MIT; see [third-party notices](.agents/THIRD_PARTY_NOTICES.md)),
provide language-, stack-, and domain-specific expertise. Twenty-seven of those
extended specialists (such as `*-build-resolver`, `tdd-guide`, `refactor-cleaner`,
and `doc-updater`) also declare write tools. See the
[agents guide](.agents/agents/README.md) for when to use them.

### Rules

- **Always-on rules** applied to every task:
  [change safety](.agents/rules/change-safety.md),
  [core workflow](.agents/rules/core-workflow.md), and
  [security baseline](.agents/rules/security-baseline.md). The full
  [security standard](.agents/rules/security.md) loads when a task touches
  security-sensitive code.
- **Domain standards** for architecture, backend, frontend, databases, API
  design, testing, performance, accessibility, and Git workflow.
- **Language and stack rules** for TypeScript, React, Python, Go, Rust, Java,
  C#, Dart/Flutter, Swift, Vue, Angular, Nuxt, PHP, and more.

### Skills

- **Core engineering skills** covering backend and frontend development,
  database design, authentication, CI/CD, observability, load testing, and
  debugging.
- **Language review and build-fix skills** such as `python-review`,
  `go-review`, `react-build-fix`, and `rust-build-fix`.
- **Process and utility skills** such as `council`, `context-budget`,
  `intent-driven-development`, and `e2e-testing`.
- **UI/UX Pro Max**, a third-party design intelligence skill with searchable
  styles, palettes, font pairings, and UX guidelines (requires Python 3). It is
  the largest skill (about 2 MB installed); projects without a user interface
  can skip it with the installer's `--exclude=ui-ux-pro-max`.
- **ECC plugin components**: a few skills and the `harness-optimizer` agent
  rely on commands, hooks, or scripts from the
  [ECC](https://github.com/affaan-m/ECC) plugin. They declare
  `requires: ecc-plugin` in their frontmatter and serve as reference material
  without it.

### Workflows

| Area | Workflows |
|---|---|
| Planning | `plan.md`, `plan-prd.md` |
| Development | `feature-dev.md`, `refactor-clean.md`, `migrate.md` |
| Quality | `code-review.md`, `pr.md`, `test-coverage.md` |
| Defects and incidents | `triage-bug.md`, `build-fix.md`, `incident.md`, `retro.md` |
| Release and maintenance | `release.md`, `update-docs.md`, `onboard-repo.md` |

### Templates

API design, architecture, database, deployment, PRD, project planning,
requirements analysis, SRS, and testing strategy.

## Architecture

Agent Kernel follows a **Primary Agent Broker** pattern. Your AI assistant acts
as the Primary Agent: it orchestrates the specialized agents, runs all
verification commands, and brokers results between them. Agents never delegate
to each other directly.

```text
                      ┌────────────────────┐
                      │   Primary Agent    │
                      │  (your assistant)  │
                      └─────────┬──────────┘
        ┌───────────────┬───────┴───────┬────────────────┐
        ▼               ▼               ▼                ▼
 architect-planner  code-implementer  qa-reviewer  security-auditor  ...
   (read-only)        (read/write)    (read-only)     (read-only)
```

This design models **least privilege**: only `code-implementer` among the core
agents declares file-write tools, while core planning, review, and audit agents
are read-only. In plain Markdown, tool lists and policies are **instructions to
the assistant** rather than OS-enforced locks; real enforcement depends on your
platform's tool allowlists (for example, [`claude-code-sync.mjs`](.agents/scripts/claude-code-sync.mjs)
maps them to Claude Code subagent tool restrictions). Agents declare
platform-neutral model tiers and tool names, which you map to your platform once
using [model-tiers.md](.agents/model-tiers.md) and
[tool-names.md](.agents/tool-names.md).

## Repository Structure

```text
Agent-Kernel/
├── .agents/
│   ├── agents/       # 75 Agent role definitions (core and extended)
│   ├── rules/        # 127 Engineering rules (core standards and language rules)
│   ├── skills/       # 129 Engineering and task skills
│   ├── templates/    # 9 Template categories (11 planning and architecture templates)
│   ├── workflows/    # 15 Engineering playbooks
│   ├── scripts/claude-code-sync.mjs  # Optional: registers agents and skills with Claude Code
│   ├── LICENSE              # Agent Kernel's MIT License, installed with the framework
│   ├── THIRD_PARTY_NOTICES.md  # Third-party attributions and license texts
│   ├── model-tiers.md       # Maps fast/reasoning tiers to platform models
│   └── tool-names.md        # Maps neutral tool names to platform tools
├── .github/workflows/
│   ├── lint.yml             # Continuous integration checks
│   └── release.yml          # Builds the release zip when a version tag is pushed
├── scripts/
│   ├── install.mjs          # Installs or updates Agent Kernel in a project
│   ├── lint.mjs             # Repository consistency checks
│   ├── manifest.mjs         # Generates manifest.json
│   └── frontmatter.mjs      # Shared frontmatter parser and tool/tier vocabularies
├── AGENTS.md                # Entry point for AI assistants
├── CHANGELOG.md             # Notable changes in each release
├── CLAUDE.md                # Entry point for Claude Code
├── CODE_OF_CONDUCT.md       # Community standards
├── CONTRIBUTING.md          # Contribution guidelines
├── LICENSE                  # MIT License (also shipped as .agents/LICENSE)
├── manifest.json            # Generated index of every agent, rule, skill, workflow and template
├── PROMPT_GUIDE.md          # Ready-to-use prompts
├── README.md                # Project overview
├── SETUP_GUIDE.md           # Installation and usage guide
```

## Platform Compatibility

Agent Kernel is platform-neutral. It works with any AI coding assistant that
reads project instruction files, including Claude Code, OpenAI Codex, Cursor,
Gemini CLI, and GitHub Copilot. Claude Code is supported out of the box through
`CLAUDE.md` (run [`claude-code-sync.mjs`](SETUP_GUIDE.md#claude-code-agents-and-skills)
to also register the agents and skills); other assistants discover the framework through `AGENTS.md`. See
[Platform Configuration](SETUP_GUIDE.md#platform-configuration) for details.

## Design Principles

- **Portable**: plain Markdown and self-contained scripts, usable in any
  AI-assisted development environment.
- **No adapters**: no platform-specific sync directories such as `.claude/`,
  `.gemini/`, `.codex/`, or `.cursor/` are shipped. For Claude Code, an
  optional script generates `.claude/agents/` and `.claude/skills/` from
  `.agents/`; see [Claude Code Agents and Skills](SETUP_GUIDE.md#claude-code-agents-and-skills).
- **No required runtime**: no background daemon, package install, or hook
  runner is required. Optional Node.js helper scripts (`scripts/install.mjs`,
  `.agents/scripts/claude-code-sync.mjs`), 10 skills with helper scripts, and
  language `*-hooks.md` rules (suggested formatter/linter hooks for your own
  assistant) are included if you choose to use them.
- **Least privilege**: agents receive only the tools their role requires.
- **Safe by default**: always-on rules protect user work and enforce secure,
  verified changes.

## Documentation

| Document | Description |
|---|---|
| [Setup Guide](SETUP_GUIDE.md) | Installation, configuration, and usage |
| [Changelog](CHANGELOG.md) | Notable changes and upgrade notes for each release |
| [Prompt Guide](PROMPT_GUIDE.md) | Ready-to-use prompts for every stage of development |
| [AGENTS.md](AGENTS.md) | Framework entry point and core agent roster |
| [Agents Guide](.agents/agents/README.md) | Agent architecture, permissions, and core vs. extended agents |
| [Model Tiers](.agents/model-tiers.md) | Mapping tiers to platform models |
| [Tool Names](.agents/tool-names.md) | Mapping neutral tool names to platform tools |

## Contributing

Contributions are welcome. Please read the
[Contributing Guidelines](CONTRIBUTING.md) before opening an issue or pull
request, and follow the [Code of Conduct](CODE_OF_CONDUCT.md). All changes must
pass `node scripts/lint.mjs`, which also runs in CI.

## License

Agent Kernel is released under the [MIT License](LICENSE). It includes material
adapted from third-party projects; see
[.agents/THIRD_PARTY_NOTICES.md](.agents/THIRD_PARTY_NOTICES.md) for attributions.
Both notices live inside `.agents/` so they are installed with the framework.
