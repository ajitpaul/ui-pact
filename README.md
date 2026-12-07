# UI Pact

Consumer-driven contract testing for UI components. Know what breaks before you release.

**Status: early design; not yet usable.**

Shared component libraries can break downstream applications without changing their TypeScript interfaces. UI Pact proposes portable, consumer-owned behavioural expectations that providers verify against release candidates.

## Example

A checkout application depends on a Select component emitting onChange only when a choice is committed, not while navigating with arrow keys. A provider refactor that changes this behaviour should fail the consumer contract even when its types and screenshots are unchanged.

## Approach

Consumers publish versioned JSON contracts; providers supply component fixtures and run browser verification. Results identify affected consumers and distinguish assertion failures from infrastructure errors.

Inspired by [Pact](https://docs.pact.io/), but focused on observable UI behaviour rather than service messages. This is an independent project, not an official Pact integration.

## Roadmap

- [ ] Contract schema and Select proof of concept
- [ ] React fixture adapter and Playwright verification
- [ ] CLI and CI reports
- [ ] Cross-version compatibility matrix

See [RFC 001](docs/rfcs/001-consumer-contracts.md) for the proposed protocol.
