# Proof of Fix

A closed corrective action is not proof that a failure condition has been addressed.

## Verification contract

Each corrective action identifies its Jira key, fix timestamp and required evidence categories: test, deployment, monitoring or review. A trusted server adapter must retrieve source records using the current user's permissions. A client-supplied outcome, issue status, free-text claim or arbitrary URL is not sufficient proof.

The engine rejects unrelated, pre-fix and future-dated evidence. A failed check overrides passing evidence. Complete evidence permits human review, not automatic closure or a guarantee against recurrence.

## Release gates

- Retrieve actual linked corrective actions and explicitly configured contracts.
- Persist contracts with authenticated ownership and installation isolation.
- Establish source-specific evidence adapters and show provenance in the UI.
- Do not label manually attested evidence as independently verified telemetry.
- Demonstrate a closed action with missing proof, conflicting evidence, and a supported action using reproducible fixtures and separately identified live records.
- Integrate the same verdict into Rovo and MCP; verify actual invocation.
- Do not claim direct ICC integration, prevention of recurrence, or world-first status without evidence.
- Benchmark false acceptance and false blocking on labeled cases before publishing metrics.
