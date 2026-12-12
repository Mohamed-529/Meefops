# Installation and evaluation

## Prerequisites
Node.js 22, Forge CLI, an authorized Atlassian development site with Jira and optionally Confluence, and permissions to read the selected issues/pages.

Clone the repository, install dependencies using the reviewed local lockfile where available, and run npm test. Replace the placeholder manifest app ID locally with the registered app ID. Do not register a duplicate app. Run forge lint, deploy to the intended environment, and install or upgrade Jira and Confluence using the authenticated CLI.

For reviewers, use the distribution installation link supplied by the owner after production distribution is enabled. No public installation link is currently established in this document.

## Evaluate
Open a Jira incident with a linked corrective action. Save a remediation contract, choose evidence requirements and reassess. A Done action without proof should remain unverified. Configure a credential only for a repository you control. The signing secret must be delivered through an approved operator-controlled channel; the UI intentionally returns metadata only. See the security document.

A valid signed pass can support human review; a conflicting fail must contradict it. Rovo and Graph availability depend on tenant configuration. External MCP requires a compatible authenticated client.

## Troubleshooting
Check Jira and Confluence access, linked action identity, timestamps, installation scopes, credential rotation and evidence expiry. Never paste secrets or webtrigger URLs into public issues. 
