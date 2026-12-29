# Changelog

All notable changes to this project are documented in this file.

## Unreleased

### Security

- Deny agent state, device-token/config paths and local hub data through every
  file tool, including symlink aliases; advertise exclusions in machine policy.
- Serialize asynchronous consent passphrase checks with IPv6 /64 and global
  failure budgets, keeping the hub event loop responsive during guessing bursts.
- Evict stale/unused OAuth registrations without dropping active consent or
  grants; reject empty/invalid PAT scopes and unknown machine restrictions.
- Harden search, metadata, listing and directory creation against path swaps;
  reread ripgrep matches through checked descriptors. Non-Linux directory
  creation requires Python 3's standard-library descriptor-relative mkdir.
- Return generic hub errors, validate authorization bodies, and render invalid
  scope approvals on the consent page.
- Read interactive owner passphrases without echo and require confirmation.

### Fixed

- Release installs preserve existing directories, verify complete candidate
  contents before reuse, identify dirty source contents in release names, and
  print the previous `current` target. Unique staging and an installer lock
  protect failed and concurrent installs; symlink changes support Linux and
  stock macOS bash 3.2 without GNU `mv` flags.
- Delivery findings from the 2026-10-26 Codex review: persist acknowledgement
  history and result-cache retention horizons; prevent overlapping state-dir
  owners; bind every result/recovery to its dispatch state directory; claim
  duplicate request ids synchronously; keep terminal ledger states monotonic
  and settle pending callers when recovery supplies their outcome.
- Unavailable/denied requests finalize directly as `not_dispatched`, preserving
  retry behavior under terminal-state guards. Legacy unresolved history migrates
  conservatively, so uncertain acknowledgement history keeps its key.
- Isolate OpenAI tunnel setup tests from host health port 8082 and the live MCP
  endpoint; an occupied health port must still fail preflight and preserve files.
- Run tunnel setup tests with deterministic doctor stubs by default, with
  `MMF_TUNNEL_CLIENT_REAL=1` adding an installed-client pass and
  `TUNNEL_CLIENT_BIN` selecting a separate executable. Retain both 0.0.9's narrow
  OAuth-404 exception and 0.0.16's native acceptance of absent OAuth metadata.
- Exercise production EnvironmentFile parsing as data and record every rollback
  restoration attempt, including those after an injected restoration failure.

### Documentation

- Exercised source SQLite backup/restore after graceful and crash stops, and
  source release upgrade/rollback, with a real isolated hub and agent on Linux.
  Added executable restore/rollback commands, WAL sidecar handling, private
  backup permissions, and automated procedure tests with explicit missing-CLI
  skips. Service-manager, Docker restore, macOS runtime and schema-change
  rollback remain outside this exercise.
- State the minimum tunnel-client version (0.0.9), locally qualified versions
  (0.0.9 and 0.0.16), and owner steps for a conflicting health port.

### Operations

- Agents hold an exclusive lock on their state directory and drain handlers on
  graceful stop. The lock ends with the process, so a crashed agent restarts by
  itself; see [delivery semantics](docs/PROTOCOL.md#request-lifecycle).

## 0.1.0 - 2026-10-08

### Added

- A self-hosted MCP hub with OAuth 2.1, personal access tokens, scoped access,
  request auditing, and a status dashboard.
- Outbound Linux and macOS agents with local root, read-only, and command
  execution policies.
- Remote file tools, durable commands and jobs, request-status recovery, and
  idempotent mutation handling.
- Linux systemd and macOS launchd installers, deployment templates, live
  checks, and end-to-end coverage for hub, agent, OAuth, and installer paths.
- npm tarball packaging, a non-root Docker image, and a self-hosting guide.

### Security

- Device tokens and personal access tokens are stored as hashes by the hub.
- OAuth uses PKCE S256, explicit owner consent, refresh-token rotation, and
  refresh-token reuse detection.
- Agent policy is enforced on the controlled machine, including resolved path
  boundaries and optional write or execution denial.

### Documentation

- Exercised the source and Docker self-hosting paths in an isolated environment
  and added the missing PAT-storage, status, and official-SDK live-check steps.
- Clarified the OpenAI tunnel runtime-key file and removed host-specific checkout
  assumptions while keeping external tunnel and ChatGPT actions explicitly
  unexercised.
