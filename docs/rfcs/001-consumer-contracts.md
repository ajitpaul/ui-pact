# RFC 001: Consumer-driven UI contracts

Status: Draft

## Goal
Detect changes in observable component behaviour that violate independently authored consumer expectations.

## Protocol
A JSON artifact identifies schemaVersion, consumer name and version, provider package, component fixture ID and scenarios. Each scenario supplies JSON inputs, ordered actions and assertions. Provider-owned fixtures map stable semantic targets and capture public callback emissions. No executable consumer code is accepted in v0.1.

## Example
A Select fixture receives options and an initial value. Opening the list and pressing ArrowDown must not emit onChange; pressing Enter must emit exactly one onChange with the chosen value.

## Verification
Execute each scenario in an isolated browser context with a fresh fixture. Record pass, assertion failure, or execution error. Missing fixtures and unsupported schema versions are errors, never passes. Report consumer, provider version, scenario and expected versus actual values. A release gate fails on errors or failed required contracts.

## Compatibility
Verify the same contracts against baseline and candidate versions. A baseline pass followed by a candidate assertion failure is a detected regression. A baseline failure is not evidence of a newly introduced regression. Passing all registered contracts does not prove universal compatibility. Version recommendations are advisory.

## Non-goals
Visual regression, arbitrary JavaScript in contracts, full application end-to-end testing, hosted registry and automatic discovery of all consumer expectations.

## Open questions
Fixture portability, semantic target naming, async settling, consumer contract distribution and contract retirement.
