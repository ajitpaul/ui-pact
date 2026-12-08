# Consumer artifacts and provider release gates

The demo workflow separates consumer validation and provider verification into two jobs with an artifact handoff. This is a same-repository simulation, not yet a live two-repository integration.

A real consumer repository can publish validated *.v2.json files as an Actions artifact. The provider should download the artifact from an explicitly trusted consumer repository and successful run ID using actions/download-artifact@v4 (repository, run-id and a token with actions:read on the consumer repository). Pin the run ID rather than silently selecting the latest artifact. Never execute consumer-supplied code.

The provider owns examples/provider.json-style mappings from semantic control and event names to fixture test IDs. The fixture protocol still expects component, version and JSON inputs query parameters at the root URL, plus a JSON string-array event log. Both comparison endpoints must implement that protocol.

Run the gate with npm run --silent ui-pact -- compare incoming --baseline BASE_URL --candidate CANDIDATE_URL --provider provider.json --json > compatibility.json. A production gate must propagate the CLI exit code: 0 compatible, 1 regression, 2 inconclusive or error. Upload reports even when the gate fails. The demo deliberately expects exit 1 to prove detection, so its successful workflow is not evidence that the candidate is compatible.

Use read-only scoped credentials, trusted fixture hosts and immutable artifact provenance. The current demo does not authenticate artifact publishers, support arbitrary provider fixture URLs or publish a package. A real separate-repository demonstration remains a follow-up.
