# ADR 001: Start with a vertical slice

Status: Proposed

Use a single TypeScript project, React fixture and Playwright runner before extracting packages. A consumer JSON artifact is interpreted by a provider-owned adapter. The example deliberately changes event semantics while keeping consumer props unchanged.

The fixture is a test double, not a production-ready accessible Select. The prototype supports only synchronous event assertions and a small action vocabulary. Runtime schema validation, independent browser contexts per scenario, asynchronous settling, versioned provider artifacts and release gates are follow-up work. No universal compatibility or semantic-version guarantees are made.
