# Privacy notice — owner approved (2026-12-12)

Meefops processes Jira issue identifiers, metadata and links, selected Confluence page metadata, Teamwork Graph context, Atlassian account identifiers, owner-scoped remediation contracts, signing credentials and submitted CI/CD attestation metadata. The purpose is corrective-action evidence assessment.

Contracts and attestations are stored in Forge installation-local storage (`@forge/kvs`); signing credentials use Forge encrypted secret storage (`kvs.setSecret`). The manifest declares no external egress (`Runs on Atlassian` eligible). Rovo actions may return assessment data to Atlassian Rovo for explanation. The app does not send issue data to any developer-operated external backend or analytics service.

## Retention and deletion
- **Automatic retention:** Submitted CI/CD attestations are stored with a 30-day automatic Forge KVS TTL (`RETENTION_DAYS = 30`) and historical records older than 30 days can also be purged explicitly via `purgeExpiredEvidence`. Only attestations within the 7-day verification window are eligible for verdicts.
- **Per-contract deletion & replacement cleanup:** Owners can delete a saved contract, its encrypted signing credential, and all stored attestations directly from the Jira panel (`deleteRemediationContract`, requiring explicit confirmation). Replacing a contract automatically revokes and erases the previous contract's credential and evidence. Deletion revokes the signing credential first and performs a post-drain concurrency check to prevent race-condition remnants.
- **Account-wide deletion:** Authenticated users can erase all contracts, signing credentials, and evidence across all incidents via `deleteAccountRemediationData` (requires explicit confirmation).
- **Uninstall lifecycle:** Atlassian Forge isolates storage per installation and removes installation storage upon app uninstall; `eraseInstallationData` is also provided for explicit installation-scoped cleanup.

## Access and trust boundaries
Access follows current-user Jira/Confluence permissions and owner-scoped contracts. Signed submissions are authenticated by scoped credentials. A signature authenticates the signer, not the underlying execution independently.

## Contact and personal data declaration
- **Support & privacy contact:** `https://github.com/Mohamed-529/Meefops/issues` (owner-approved public support and privacy contact channel).
- **Personal data declaration:** **Yes** — Atlassian account identifiers (`accountId`) are stored with owner-scoped remediation contracts in Forge installation-local storage. Declared as `Yes` in Atlassian Developer Console. Atlassian platform processing is subject to Atlassian's own terms and privacy notices.

Status: owner-approved (2026-12-12) for 30-day automatic attestation retention, confirmed per-contract and account-wide deletion, and GitHub Issues public support channel.
