import Ajv2020 from 'ajv/dist/2020.js';
import schema from '../schemas/contract-v2.json' with { type: 'json' };
import { isDeepStrictEqual } from 'node:util';
import { performance } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import type { Result } from './engine';
export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
export type Step = { action: 'click'; target: string } | { action: 'press'; target: string; key: string } | { assert: 'events'; target: string; equals: JsonValue[]; timing?: { mode: 'eventually' | 'stable'; timeoutMs: number } };
export type PortableContract = { schemaVersion: 2; consumer: string; provider: string; component: string; scenarios: { name: string; inputs: Record<string, unknown>; steps: Step[] }[] };
const validate = new Ajv2020({ allErrors: true, strictRequired: false }).compile<PortableContract>(schema);
export function parsePortable(raw: unknown): PortableContract {
  if (!validate(raw)) throw new Error('Invalid v2 contract: ' + JSON.stringify(validate.errors));
  if (new Set(raw.scenarios.map(s => s.name)).size !== raw.scenarios.length) throw new Error('Duplicate scenario name');
  return raw;
}
export interface PortableSession {
  click(target: string): Promise<void>;
  press(target: string, key: string): Promise<void>;
  events(target: string): Promise<JsonValue[]>;
  close(): Promise<void>;
}
export interface PortableAdapter {
  start(component: string, inputs: Record<string, unknown>): Promise<PortableSession>;
}
async function observe(session: PortableSession, step: Extract<Step, { assert: 'events' }>) {
  const deadline = performance.now() + (step.timing?.timeoutMs ?? 0);
  while (true) {
    const actual = await session.events(step.target);
    const matches = isDeepStrictEqual(actual, step.equals);
    const remaining = deadline - performance.now();
    if (!step.timing) return { actual, matches };
    if (step.timing.mode === 'eventually') {
      if (matches || remaining <= 0) return { actual, matches: matches && remaining >= 0 };
    } else {
      if (!matches || remaining <= 0) return { actual, matches };
    }
    await delay(Math.min(25, remaining));
  }
}
export async function verifyPortable(raw: unknown, adapter: PortableAdapter): Promise<Result[]> {
  const contract = parsePortable(raw);
  const results: Result[] = [];
  for (const scenario of contract.scenarios) {
    let session: PortableSession | undefined;
    let result: Result = { scenario: scenario.name, status: 'pass' };
    try {
      session = await adapter.start(contract.component, scenario.inputs);
      for (const [i, step] of scenario.steps.entries()) {
        if ('assert' in step) {
          const { actual, matches } = await observe(session, step);
          if (!matches) {
            result = { scenario: scenario.name, status: 'fail', detail: 'Step ' + (i+1) + ': expected ' + JSON.stringify(step.equals) + '; received ' + JSON.stringify(actual) };
            break;
          }
        } else if (step.action === 'click') await session.click(step.target);
        else await session.press(step.target, step.key === 'Space' ? 'Space' : step.key);
      }
    } catch (error) { result = { scenario: scenario.name, status: 'error', detail: String(error) }; }
    finally {
      if (session) try { await session.close(); } catch (error) { result = { scenario: scenario.name, status: 'error', detail: (result.detail ?? '') + ' Cleanup: ' + String(error) }; }
    }
    results.push(result);
  }
  return results;
}
