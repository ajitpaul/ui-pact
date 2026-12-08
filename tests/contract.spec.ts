import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { parseContract, ContractValidationError } from '../src/contract';
const fresh = () => JSON.parse(readFileSync(new URL('../contracts/checkout.select.json', import.meta.url), 'utf8'));
test('accepts valid contract', () => expect(parseContract(fresh())).toEqual(fresh()));
for (const [name, mutate, path] of [
  ['version', (c: any) => { c.schemaVersion = 2; }, '$.schemaVersion'],
  ['operation', (c: any) => { c.scenarios[0].steps[0] = { action: 'eval' }; }, '$.scenarios[0].steps[0]'],
  ['input', (c: any) => { c.scenarios[0].inputs.value = 'missing'; }, '$.scenarios[0].inputs.value'],
  ['empty scenarios', (c: any) => { c.scenarios = []; }, '$.scenarios'],
  ['unknown field', (c: any) => { c.extra = true; }, '$.extra'],
  ['no assertions', (c: any) => { c.scenarios[0].steps = [{ action: 'open' }]; }, '$.scenarios[0].steps']
] as const) {
  test('rejects ' + name, () => {
    const c = fresh();
    mutate(c);
    expect(() => parseContract(c)).toThrow(ContractValidationError);
    expect(() => parseContract(c)).toThrow(path);
  });
}
