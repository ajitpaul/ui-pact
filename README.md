# UI Pact

**Consumer-driven contract testing for UI components. Know what breaks before you release.**

Experimental v0.1.0 release candidate. Not published to npm and not production-ready.

## The problem

A checkout application depends on a Select emitting a change only when a choice is confirmed. A library refactor emits a change on ArrowDown instead. The TypeScript interface remains unchanged, but the consumer can now trigger an unwanted API request.

UI Pact lets consumers describe observable expectations as JSON artifacts. Providers verify those expectations against their own fixtures before releasing.

## Try it

Requires Node 22 and Chromium.

    git clone https://github.com/ajitpaul/ui-pact.git
    cd ui-pact
    npm install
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

## Local package

Run npm pack, then install the resulting tarball into another Node 22 project. The ui-pact executable is available in node_modules/.bin. The package is intentionally private until publication is approved.

## Documentation

- [Contract design RFC](docs/rfcs/001-consumer-contracts.md)
- [CLI](docs/cli.md)
- [Artifact handoff and release gates](docs/cross-repository.md)
- [v2 JSON Schema](schemas/contract-v2.json)
- [Changelog](CHANGELOG.md)

## Limitations

The current adapter requires provider fixtures implementing the root URL query protocol and string-array event logs. Asynchronous assertion semantics, typed payloads, authenticated artifact provenance and a live two-repository demonstration remain future work. The existing CI artifact demo uses separate jobs in one repository.

Inspired by [Pact](https://docs.pact.io/). Independent project, not an official Pact integration.

MIT.
