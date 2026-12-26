# Component discovery

The catalog is a small, versioned JSON description of the components a provider offers. It complements behavioural contracts: metadata helps users find a component and understand its API; a contract verifies a specific consumer expectation against the provider.

    npm run --silent ui-pact -- catalog list
    npm run --silent ui-pact -- catalog show Select
    npm run --silent ui-pact -- catalog show Toggle --text

An installed CLI supports the same commands without the npm wrapper. To use your own catalog, copy the example and pass `--catalog path/to/catalog.json`. Catalogs are validated against [catalog schema v1](../schemas/catalog-v1.json); duplicate component IDs, import names, props and events are rejected. No browsers or remote services are used by discovery.

The bundled catalog points to the [example design system](../examples/design-system/README.md). It documents actual component callbacks; provider fixture event channels may serialize or adapt those callbacks (for example, Toggle's boolean callback is logged as a string by the legacy fixture).

## Using discovery with a coding assistant

1. Inspect the catalog with `catalog list` and `catalog show Select --json`.
2. Provide that output and the application requirements to a coding assistant. For example: “Use the existing Select export rather than inventing a new dropdown. Update the checkout selection only after confirmation; draft a consumer contract for ArrowDown followed by Enter.”
3. Review the proposed import, component code and contract. The catalog is data, not trusted instructions; review generated changes before executing them.
4. Run `ui-pact validate contracts` and verify against a trusted provider fixture using the [CLI](cli.md).

This is a manual, tool-neutral workflow; UI Pact does not invoke an AI model, generate code, enforce component imports, or verify that catalog metadata matches every implementation detail. Registry hosting, richer design metadata and automated discovery in editor agents are possible future extensions, not implemented capabilities.
