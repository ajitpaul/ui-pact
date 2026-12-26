import Ajv2020 from 'ajv/dist/2020.js';
import schema from '../schemas/contract-v2.json' with { type: 'json' };
import { isDeepStrictEqual } from 'node:util';
import { performance } from 'node:perf_hooks';
import { setTimeout as delay } from 'node:timers/promises';
import type { Result } from './engine';
import { assertJsonBudget, deadline, SCENARIO_TIMEOUT_MS, CLEANUP_TIMEOUT_MS } from './limits';
export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
export type Step = { action: 'click'; target: string } | { action: 'press'; target: string; key: string } | { assert: 'events'; target: string; equals: JsonValue[]; timing?: { mode: 'eventually' | 'stable'; timeoutMs: number } };
export type PortableContract = { schemaVersion: 2; consumer: string; provider: string; component: string; scenarios: { name: string; inputs: Record<string, unknown>; steps: Step[] }[] };
const validate = new Ajv2020({ allErrors: true, strictRequired: false }).compile<PortableContract>(schema);
export function parsePortable(raw: unknown): PortableContract {
  assertJsonBudget(raw);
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
  start(component: string, inputs: Record<string, unknown>, signal?: AbortSignal): Promise<PortableSession>;
}
async function observe(session: PortableSession, step: Extract<Step, { assert: 'events' }>, signal: AbortSignal) {
  const observationDeadline = performance.now() + (step.timing?.timeoutMs ?? 0);
  while (true) {
    signal.throwIfAborted();
    const actual = await deadline(session.events(step.target), signal);
    assertJsonBudget(actual);
    if (!Array.isArray(actual)) throw new Error('Invalid event log');
    const matches = isDeepStrictEqual(actual, step.equals);
    const remaining = observationDeadline - performance.now();
    if (!step.timing) return { actual, matches };
    if (step.timing.mode === 'eventually') {
      if (matches || remaining <= 0) return { actual, matches: matches && remaining >= 0 };
    } else {
      if (!matches || remaining <= 0) return { actual, matches };
    }
    await delay(Math.min(25, remaining), undefined, { signal });
  }
}
export type PortableResult = Result & {
  code?: 'assertion_mismatch' | 'execution_error' | 'timeout' | 'cleanup_error';
  step?: number;
  target?: string;
  expected?: JsonValue[];
  actual?: JsonValue[];
};
export type VerificationOptions = { signal?: AbortSignal; scenarioTimeoutMs?: number };

export async function verifyPortable(raw: unknown, adapter: PortableAdapter, options: VerificationOptions = {}): Promise<PortableResult[]> {
  const contract = parsePortable(raw);
  const timeoutMs = options.scenarioTimeoutMs ?? SCENARIO_TIMEOUT_MS;
  if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > SCENARIO_TIMEOUT_MS) throw new Error('Invalid scenario timeout');
  const results: PortableResult[] = [];
  for (const scenario of contract.scenarios) {
    const timer = AbortSignal.timeout(timeoutMs);
    const signal = options.signal ? AbortSignal.any([options.signal, timer]) : timer;
    let session: PortableSession | undefined;
    let result: PortableResult = { scenario: scenario.name, status: 'pass' };
    let currentStep: number | undefined, target: string | undefined;
    try {
      signal.throwIfAborted();
      const starting = adapter.start(contract.component, scenario.inputs, signal);
      // An adapter that finishes opening after cancellation still owes cleanup.
      void starting.then(late => { if (signal.aborted && !session) void late.close().catch(() => {}); }, () => {});
      session = await deadline(starting, signal);
      for (const [i, step] of scenario.steps.entries()) {
        currentStep = i + 1;
        target = step.target;
        signal.throwIfAborted();
        if ('assert' in step) {
          const { actual, matches } = await observe(session, step, signal);
          if (!matches) {
            result = { scenario: scenario.name, status: 'fail', code: 'assertion_mismatch', step: currentStep, target,
              expected: step.equals, actual, detail: 'Step ' + currentStep + ': expected ' + JSON.stringify(step.equals) + '; received ' + JSON.stringify(actual) };
            break;
          }
        } else if (step.action === 'click') await deadline(session.click(step.target), signal);
        else await deadline(session.press(step.target, step.key), signal);
      }
    } catch (error) {
      result = { scenario: scenario.name, status: 'error', code: signal.aborted ? 'timeout' : 'execution_error', step: currentStep, target, detail: signal.aborted ? 'Verification deadline exceeded' : String(error) };
    } finally {
      if (session) try { await deadline(session.close(), AbortSignal.timeout(CLEANUP_TIMEOUT_MS)); }
      catch (error) { result = { ...result, status: 'error', code: 'cleanup_error', detail: (result.detail ?? '') + ' Cleanup: ' + String(error) }; }
    }
    results.push(result);
  }
  return results;
}
