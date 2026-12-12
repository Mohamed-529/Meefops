# Real GitHub Actions evidence

The manually dispatched Signed regression evidence workflow runs the repository test suite on main and signs its actual exit code and log digest. It does not accept a user-supplied pass/fail value.

Before running, configure a protected GitHub environment named meefops-proof, restrict deployment branches to main, require reviewer approval where available, and protect workflow changes. Set environment secrets MEEFOPS_PROOF_URL and MEEFOPS_PROOF_SECRET (only the scoped signing secret, never the master key). Set environment variables MEEFOPS_CONTRACT_ID and MEEFOPS_ACTION_KEY to the saved contract and linked action. Confirm the endpoint hostname matches the sender allowlist; do not weaken HTTPS or redirect protections.

Dispatch only after the fix timestamp. Compare the resulting GitHub run ID and attempt, commit, outcome and log digest with the Jira source record. A passing suite supports only the configured test requirement; it does not prove deployment or production health. A failed suite must remain failed in GitHub even if the signed submission succeeds.

This workflow is prepared, not yet demonstrated against a live tenant. Operator credential delivery and environment approval are required. The signer is trusted; this is not independent GitHub API verification.
