# UI Pact

**Consumer-driven contract testing for UI components. Know what breaks before you release.**

Experimental v0.1.0 release candidate. Not published to npm and not production-ready.

[![CI](https://github.com/ajitpaul/ui-pact/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/ajitpaul/ui-pact/actions/workflows/ci.yml) [![External consumer verification](https://github.com/ajitpaul/ui-pact/actions/workflows/external-consumer.yml/badge.svg?branch=main)](https://github.com/ajitpaul/ui-pact/actions/workflows/external-consumer.yml) [![Package smoke test](https://github.com/ajitpaul/ui-pact/actions/workflows/package-smoke.yml/badge.svg?branch=main)](https://github.com/ajitpaul/ui-pact/actions/workflows/package-smoke.yml)

## The problem

A checkout application depends on a Select emitting a change only when a choice is confirmed. A library refactor emits a change on ArrowDown instead. The TypeScript interface remains unchanged, but the consumer can now trigger an unwanted API request.

UI Pact lets consumers describe observable expectations as JSON artifacts. Providers verify those expectations against their own fixtures before releasing.

**[Try the interactive checkout demo](https://ajitpaul.github.io/ui-pact-demo-consumer/)** — compare compatible and regressed behaviour without installing anything. This browser demo simulates consumer impact; it does not execute the verification engine.

## Try it

Requires Node 22 and Chromium.

    git clone https://github.com/ajitpaul/ui-pact.git
    cd ui-pact
    npm ci
    npx playwright install chromium
    npm run ui-pact -- validate contracts

Start the demo provider in another terminal:

    npx vite --host 127.0.0.1 --port 5173

Verify the baseline and compare it with the intentionally broken candidate:

    npm run --silent ui-pact -- verify contracts --url http://127.0.0.1:5173 --provider examples/provider.json
    npm run --silent ui-pact -- compare contracts --baseline http://127.0.0.1:5173 --candidate http://127.0.0.1:5173 --provider examples/provider.json

The baseline should pass; comparison should identify a Select regression and exit 1. Both endpoints use the demo fixture protocol and version query parameter.

## How it works

Consumer JSON → schema validation → verification engine → provider-owned browser adapter → compatibility report.

Exit codes: 0 success, 1 regression or assertion failure, 2 invalid input, infrastructure error or inconclusive comparison. Compatibility only applies to the registered scenarios, not every possible consumer.

JSON remains the default report format (or specify `--json`); use `--text` for terminal review. Failed assertions include step, target, expected and actual JSON values. Provider identities can be annotated with `--baseline-id` and `--candidate-id` (caller-supplied labels, not authenticated provenance). The CLI validates provider mappings before launching Chromium, bounds JSON inputs and execution, and distinguishes timeouts from behavioural failures. See [CLI reference](docs/cli.md) and [security boundaries](docs/security.md).

## Cross-repository demonstration

The independent [checkout consumer](https://github.com/ajitpaul/ui-pact-demo-consumer) owns and publishes its behavioural contract. The provider verifies those expectations in browser fixtures.

```mermaid
flowchart LR
  A[Consumer contract] --> B[Pinned contract snapshot]
  B --> C[Schema validation]
  C --> D[Provider browser verification]
  D --> E[Compatibility report]
```

The consumer expects ArrowDown to navigate without emitting a change, and Enter to confirm Premium. The baseline passes; the deliberately broken candidate emits too early and is classified as a regression.

Cross-repository artifact retrieval has been demonstrated in CI. Recurring CI now uses an immutable consumer Git commit instead of an expiring artifact. Only declarative JSON is processed; consumer code is not executed.

See [the external consumer demo](docs/external-consumer-demo.md) for the pinned source and demonstration boundaries.

## Timed event assertions

Existing event assertions remain immediate. Add optional timing to observe delayed behaviour:

```json
{"assert":"events","target":"change","equals":["Premium"],"timing":{"mode":"eventually","timeoutMs":500}}
```

Use `stable` with an expected log to check that it stays equal throughout a window. Both modes sample the event log approximately every 25 ms, with a configurable 1–5000 ms window. They assume an append-only event log; transient changes between samples may be missed. The observation window itself is sampled; the overall scenario deadline interrupts waiting on stalled operations and closes the browser context.

## Structured event payloads

Event logs can contain JSON objects, arrays, numbers, booleans, null and strings. Existing string contracts remain valid.

```json
{"assert":"events","target":"change","equals":[{"value":"Premium","confirmed":true}]}
```

Equality is structural: object property order does not matter, array order and primitive types do. The provider fixture must expose the actual payload as JSON; no partial matching or runtime TypeScript validation is implied.

## Discover and reuse components

The example provider fixture imports a small reusable React design system. Its versioned catalog exposes component purpose, props, events, and intended behavior.

    npm run --silent ui-pact -- catalog list
    npm run --silent ui-pact -- catalog show Select

Use this JSON output as context for a developer or coding assistant before writing a consumer contract. See [component discovery and adoption](docs/catalog.md). Discovery is local and descriptive, not an AI runtime or an enforcement mechanism.

## Local package

Run npm pack, then install the resulting tarball into another Node 22 project. The ui-pact executable is available in node_modules/.bin. The package is intentionally private until publication is approved.

## Documentation

- [Contract design RFC](docs/rfcs/001-consumer-contracts.md)
- [CLI](docs/cli.md)
- [Component discovery](docs/catalog.md)
- [Artifact handoff and release gates](docs/cross-repository.md)
- [v2 JSON Schema](schemas/contract-v2.json)
- [Changelog](CHANGELOG.md)

## Limitations

The current adapter requires provider fixtures implementing the root URL query protocol and JSON-array event logs. Authenticated artifact provenance remains future work. The cross-repository demo compares fixture modes on one server, not independently deployed provider releases. Its CI expects a deliberate regression; a production release gate must instead fail on regression.

## Engineering journal

Read the [UI Pact design notes](https://ampaul.in/writing/) for the rationale behind consumer ownership, portable contracts and behavioural verification.

Inspired by [Pact](https://docs.pact.io/). Independent project, not an official Pact integration.

MIT.
