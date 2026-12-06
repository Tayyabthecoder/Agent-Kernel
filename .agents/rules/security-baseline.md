---
trigger: always_on
description: Baseline secure-coding rules for every task. Load the full security.md standard when work touches authentication, authorization, sessions, APIs, data access, file handling, cryptography, or external integrations.
---

# Security Baseline

These rules apply to every task. They are the always-on core of the full
[security standard](security.md), which holds the detailed controls.

## Load the Full Standard When Needed

Read [`security.md`](security.md) before designing, implementing, or reviewing
authentication, authorization, sessions or CSRF, API endpoints, database
queries, file uploads or downloads, cryptography, browser security headers,
outbound requests to user-supplied URLs, subprocess execution, security
logging, or deployment hardening.

## Non-Negotiables

- **Never weaken security controls for convenience**: do not disable TLS
  verification, authorization checks, CSRF protection, or security tests to fix
  friction or make a test pass.
- **Treat all external input as untrusted**: validate it on the server against
  explicit schemas and allowlists; client-side validation is UX only.
- **Prevent injection**: use parameterized queries, pass subprocess arguments
  as arrays without shell interpolation, and never `eval()` or execute strings
  derived from external input.
- **Encode output for its context** and avoid dangerous sinks such as
  `innerHTML`; sanitize required user HTML with a vetted library.
- **Authorize on the server, deny by default**: derive identity and roles from
  the verified session, never from client-supplied IDs, roles, or flags, and
  check ownership of every requested resource.
- **Keep secrets out of code and output**: never hardcode, commit, log, or echo
  credentials, keys, or tokens; load them from environment variables or a
  secret store, use placeholders in sample configs, and redact found secrets
  as `[REDACTED_SECRET: TYPE]`.
- **Use standard cryptography**: established libraries, a CSPRNG for tokens and
  keys, Argon2id, bcrypt, or scrypt for passwords, and TLS 1.2+; never custom
  algorithms, MD5, SHA-1, or ECB for security purposes.
- **Fail safely**: client-facing errors carry no stack traces, queries,
  internal paths, or environment details.
- **Vet dependencies**: prefer maintained packages, keep lockfiles, and never
  pipe remote scripts into a shell (`curl | sh`).

## Security Issue Response Protocol

When a vulnerability or exposed secret is discovered during any task:

1. **Stop**: pause the current change; do not build further on vulnerable code.
2. **Report**: tell the user what was found, where, and its severity, redacting
   any secret values.
3. **Fix critical first**: resolve critical issues before resuming other work,
   using the `security-review` skill or `security-auditor` subagent for analysis.
4. **Rotate exposed secrets**: recommend revoking and rotating any credential
   that may have been exposed; removing it from code is not enough.
5. **Search for siblings**: search the codebase for the same pattern elsewhere
   and fix or report every instance.

*Condensed from [`security.md`](security.md), adapted from ECC `common/security` (MIT); see .agents/THIRD_PARTY_NOTICES.md.*
