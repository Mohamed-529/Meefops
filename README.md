# Meefops — Proof of Fix

**Closed doesn't mean fixed.**

Meefops is a Forge app for Jira software teams that checks whether linked corrective actions have the evidence required for human review.

## How it works

1. Open Meefops on a Jira incident and select linked corrective actions.
2. Save a contract specifying the fix timestamp and required test, deployment, monitoring or review evidence.
3. Configure a scoped signing credential and submit authenticated execution attestations.
4. Reassess the contract. Missing evidence remains unverified; conflicting evidence blocks review readiness.

Jira status, Confluence documents and Teamwork Graph artifacts provide context, not independent execution proof. Rovo can explain the assessment without changing Jira records.

## Getting started

See [installation](docs/install.md), [security](SECURITY.md), [privacy](docs/privacy.md) and [release gates](docs/release-checklist.md).

## Verification

Development release 4.0.0 was reported tested on a Jira/Confluence tenant with 85 passing tests and 60 labelled benchmark scenarios. These are bounded test results, not guarantees of production accuracy. External MCP invocation and a real CI-generated attestation remain release checks.

Run `npm test` using Node.js 22. Forge deployment requires a registered app ID and authenticated CLI. Never commit credentials.

Meefops does not automatically close issues, execute infrastructure changes or guarantee prevention of recurrence.
