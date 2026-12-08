# Independent consumer demonstration

The checkout consumer lives at https://github.com/ajitpaul/ui-pact-demo-consumer.

Its contract describes a Select that emits a change only on confirmation. The consumer publishes a JSON artifact through GitHub Actions. The original cross-repository artifact verification passed, but artifacts expire.

For repeatable CI, the provider now checks out consumer commit `45953ca6d50c9ab08d318d30c93a58d174de8242` and copies only declarative contract files. It does not install or execute consumer code. Update the pinned commit deliberately when adopting new expectations.

The provider validates the contract, verifies the baseline, and expects the intentionally broken candidate to return exit code 1. This is a demonstration test, not a production release gate: a real gate must propagate regression exit codes and fail the release.

The fixture modes share a server; they are not independently deployed provider releases. Passing registered contracts does not guarantee universal compatibility.
