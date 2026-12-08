type Step = { action: 'open' } | { action: 'press'; key: 'ArrowDown' | 'Enter' } | { assert: 'events'; equals: string[] };
export type Contract = { schemaVersion: 1; consumer: string; provider: string; component: 'Select'; scenarios: { name: string; inputs: { value: string; options: string[] }; steps: Step[] }[] };
export class ContractValidationError extends Error {
  constructor(public readonly path: string, message: string) {
    super(path + ': ' + message);
    this.name = 'ContractValidationError';
  }
}
function requireValue(condition: unknown, path: string, message: string): asserts condition {
  if (!condition) throw new ContractValidationError(path, message);
}
function object(value: unknown, path: string): Record<string, unknown> {
  requireValue(value !== null && typeof value === 'object' && !Array.isArray(value), path, 'expected object');
  return value as Record<string, unknown>;
}
function keys(value: Record<string, unknown>, allowed: string[], path: string) {
  for (const key of Object.keys(value)) requireValue(allowed.includes(key), path + '.' + key, 'unknown field');
}
function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}
function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(v => typeof v === 'string');
}
export function parseContract(value: unknown): Contract {
  const c = object(value, '$');
  keys(c, ['schemaVersion', 'consumer', 'provider', 'component', 'scenarios'], '$');
  requireValue(c.schemaVersion === 1, '$.schemaVersion', 'unsupported version');
  requireValue(c.component === 'Select', '$.component', 'unsupported component');
  for (const field of ['consumer', 'provider']) requireValue(nonempty(c[field]), '$.' + field, 'expected nonempty string');
  requireValue(Array.isArray(c.scenarios) && c.scenarios.length > 0, '$.scenarios', 'expected nonempty array');
  const names = new Set<string>();
  for (const [i, raw] of c.scenarios.entries()) {
    const p = '$.scenarios[' + i + ']';
    const s = object(raw, p);
    keys(s, ['name', 'inputs', 'steps'], p);
    requireValue(nonempty(s.name), p + '.name', 'expected nonempty string');
    requireValue(!names.has(s.name), p + '.name', 'duplicate scenario');
    names.add(s.name);
    const inputs = object(s.inputs, p + '.inputs');
    keys(inputs, ['value', 'options'], p + '.inputs');
    requireValue(strings(inputs.options) && inputs.options.length > 0, p + '.inputs.options', 'expected nonempty string array');
    requireValue(new Set(inputs.options).size === inputs.options.length, p + '.inputs.options', 'duplicate options');
    requireValue(typeof inputs.value === 'string' && inputs.options.includes(inputs.value), p + '.inputs.value', 'expected an available option');
    requireValue(Array.isArray(s.steps) && s.steps.length > 0, p + '.steps', 'expected nonempty array');
    let assertions = 0;
    for (const [j, rawStep] of s.steps.entries()) {
      const q = p + '.steps[' + j + ']';
      const step = object(rawStep, q);
      if (step.action === 'open') keys(step, ['action'], q);
      else if (step.action === 'press') {
        keys(step, ['action', 'key'], q);
        requireValue(step.key === 'ArrowDown' || step.key === 'Enter', q + '.key', 'unsupported key');
      } else if (step.assert === 'events') {
        keys(step, ['assert', 'equals'], q);
        requireValue(strings(step.equals), q + '.equals', 'expected string array');
        assertions++;
      } else throw new ContractValidationError(q, 'unsupported step');
    }
    requireValue(assertions > 0, p + '.steps', 'expected at least one assertion');
  }
  return value as Contract;
}
