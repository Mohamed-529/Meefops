# Demo — Closed doesn't mean fixed

Target runtime: 4 minutes 30 seconds. Use a dedicated demo contract with genuine execution evidence. Preserve the existing contradictory contract as a separate example. Do not expose credentials, account IDs or installation secrets.

| Time | Screen | Narration |
|---|---|---|
| 0:00–0:25 | Jira incident and Done corrective action | The incident is closed. The corrective ticket is Done. But where is the evidence that the fix was tested? |
| 0:25–1:05 | Meefops Proof of Fix | Define the required regression test and fix timestamp. A closed action with missing proof stays unverified. |
| 1:05–1:55 | Actual GitHub Actions run | The workflow executes tests, captures the exit code and log digest, and submits a signed result scoped to this contract and action. |
| 1:55–2:30 | Reassess a clean contract | Show the actual accepted source and Ready for human review verdict, only after live verification. This is not automatic closure. |
| 2:30–3:00 | Existing contradictory contract | Show the earlier synthetic failure alongside genuine passing run 48957821467-1. Explain that contradictory evidence blocks readiness. Label the synthetic record explicitly. |
| 3:00–3:35 | Rovo audit | Ask what evidence is missing or conflicting. Show cited source records and read-only guidance. |
| 3:35–4:05 | Architecture and test results | Forge UI Kit, Jira and Confluence, KVS secrets, signed evidence, deterministic verification. Show 85 tests and 60 labelled scenarios, not a universal accuracy guarantee. |
| 4:05–4:30 | Closing | Closed doesn't mean fixed. Meefops makes the evidence gap visible before human review. |

Do not show external MCP as working until verified. Graph artifacts are contextual, not independent execution proof. Confirm production installation and privacy gates before publishing.
