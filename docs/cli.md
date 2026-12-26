# CLI prototype

Requires Node 22, npm install and npx playwright install chromium.
Start the fixture in a separate terminal with npx vite --host 127.0.0.1.

    npm run ui-pact -- validate contracts
    npm run ui-pact -- verify contracts --url http://127.0.0.1:5173
    npm run ui-pact -- compare contracts --baseline http://127.0.0.1:5173 --candidate http://127.0.0.1:5173 --json

Directory mode selects immediate *.v2.json files. Explicit files must be v2.
Compare uses baseline and candidate fixture modes respectively. Provider URLs must implement the prototype fixture protocol; arbitrary websites are not supported.
JSON reports remain the default and `--json` is explicit. Use `--text` for a human-readable report (cannot be combined with `--json`). Exit 0 means success, 1 means failed verification or regression, 2 means invalid input, infrastructure error or inconclusive comparison. Inconclusive results take precedence over regressions in the exit code.
The CLI can also be installed using a local npm pack tarball; it is not published to npm.

## Timed event assertions

Existing v2 assertions without timing remain immediate. Optional timing applies to both verify and compare; validate checks its schema.

```json
{"assert":"events","target":"change","equals":["Premium"],"timing":{"mode":"eventually","timeoutMs":500}}
```

`eventually` requires an exact ordered log match within the window. `stable` requires every sampled log to match until the window ends, including the initial sample.

```json
{"assert":"events","target":"change","equals":[],"timing":{"mode":"stable","timeoutMs":250}}
```

Timeouts are integer milliseconds from 1 to 5000. Sampling is approximately every 25 ms plus adapter latency. Logs should be append-only; transient changes may be missed. The observation window does not cancel an in-flight read by itself; the scenario deadline bounds the wait. Assertion mismatches fail verification; adapter errors remain infrastructure errors.

Event logs also support structured JSON payloads. Object property order is ignored; array order and primitive types are significant. This applies to immediate and timed assertions alike.

## Diagnostics and limits

Comparison reports retain the existing array and scenario shape. Additive fields include `provider`, `baselineProvider`, `candidateProvider` (URL, fixture mode and optional caller-supplied ID). Verify uses `providerTarget`. Assertion failures include `code: "assertion_mismatch"`, one-based `step`, `target`, `expected` and `actual`; execution errors, deadlines and cleanup errors have distinct codes. A baseline failure or candidate execution error is inconclusive (exit 2), never a proven regression.

    npm run --silent ui-pact -- compare contracts --baseline http://127.0.0.1:5173 --candidate http://127.0.0.1:5173 --provider examples/provider.json --baseline-id demo-baseline --candidate-id demo-candidate --text

`--provider-id` labels a verify target; `--baseline-id` and `--candidate-id` label compare targets. These labels are not attestation of independently built releases. The fixture protocol still uses baseline/candidate query modes.

Provider URLs must be HTTP(S) origins without credentials, path, query or fragment. Provider mappings must contain non-empty `controls` and `events` string maps; unknown components and targets fail preflight before browser launch.

| Limit | Value |
|---|---:|
| Contract files per run | 32 |
| JSON file | 256 KiB |
| JSON tree | 20,000 nodes, depth 32 |
| Encoded fixture query | 16 KiB |
| Browser event log | 64 KiB |
| Browser action/navigation | 5 / 10 seconds |
| Scenario deadline | 15 seconds |
| Verification run deadline (after browser launch) | 120 seconds |
| Cleanup wait | 2 seconds per session/browser |

Contract validation and browser launch occur before the run deadline; cleanup and report generation can extend wall time. Timeouts classify as infrastructure errors, not behavioural regressions. Provider code and adapters must be trusted; see [security boundaries](security.md).

## Component discovery

`ui-pact catalog list [--catalog FILE] [--json|--text]` lists available components.

`ui-pact catalog show <component-id> [--catalog FILE] [--json|--text]` includes props, events, behavior and a usage example. JSON is the default; invalid catalogs and unknown components exit 2. See [component discovery](catalog.md).
