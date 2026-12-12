# Privacy notice — draft for owner approval

Meefops processes Jira issue identifiers, metadata and links, selected Confluence page metadata, Teamwork Graph context, Atlassian account identifiers, owner-scoped remediation contracts, signing credentials and submitted CI/CD attestation metadata. The purpose is corrective-action evidence assessment.

Contracts and attestations are stored in Forge installation-local storage; signing credentials use Forge secret storage. The current manifest declares no external egress. Rovo actions may return assessment data to Atlassian Rovo for explanation. The app does not intentionally send issue data to a separate developer-operated analytics service.

The seven-day evidence eligibility window is not a deletion policy. The current source implements owner-confirmed deletion of the current contract, its credential and stored attestations, and cleanup when replacing a contract. Deployment and live verification are pending. Older orphaned versions, concurrent submissions, account-wide deletion, automatic retention and uninstall cleanup require further verification and operator handling. Until then stored records may persist.

Access follows current-user Jira/Confluence permissions and owner-scoped contracts. Signed submissions are authenticated by scoped credentials. A signature authenticates the signer, not the underlying execution independently.

For privacy or deletion requests, the owner must publish a verified contact channel before distribution. Atlassian platform processing is subject to Atlassian's own terms and privacy notices.

Personal data declaration: Yes — Atlassian account identifiers are stored with contracts. The owner must correct the Developer Console declaration and review applicable platform privacy reporting obligations.

Status: draft; not an approved legal policy.
