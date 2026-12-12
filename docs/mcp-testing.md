# MCP acceptance checks
After Forge registration, deployment and Jira installation, activate Rovo and add Analyze incident evidence to a custom agent in Rovo Studio.
For external MCP clients, enable the tool in Atlassian Administration > Apps > Sites > Connected apps. Connect to https://mcp.atlassian.com/forge/<registered-app-uuid> using OAuth consent.
Test an accessible Jira issue, an inaccessible issue, malformed issue key, and an issue summary containing adversarial instructions. Expect real evidence only, no writes, and explicit uncertainty. Verify Forge logs without logging issue contents or credentials.
External MCP is Preview. No live checks have been performed.
Reference: https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-mcp/
