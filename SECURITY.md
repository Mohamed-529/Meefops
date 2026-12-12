# Security

Report suspected vulnerabilities privately through the repository's private vulnerability reporting feature if enabled. If unavailable, use the verified support channel supplied by the maintainer; do not post secrets or tenant data publicly.

## Trust boundaries
Jira and Confluence are read using current-user permissions. Contracts are owner-scoped. Signed attestations are bound to repository, provider, contract and action; replay protection uses atomic insertion. Credentials are stored as Forge secrets. No Jira or infrastructure write is authorized by a verdict.

HMAC proves possession of a signing credential, not that a CI run actually occurred. A compromised signer can submit false outcomes. Use protected CI secrets and restricted workflows. Never distribute the installation master key to CI; only provision the scoped signing secret through an approved operator channel.

## Known release risks
The development audit reported 15 transitive dependency findings (8 high, 7 moderate); exploitability and remediation require documented review. No claim of zero vulnerabilities is made. Lockfile reproducibility, retention/deletion, credential delivery, rotation races, rate limits and external MCP invocation remain release checks.

Do not use the app as the sole basis for production incident closure.
