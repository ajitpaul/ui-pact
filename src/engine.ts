import { parseContract, type Contract } from './contract';
export type Scenario = Contract['scenarios'][number];
export type Result = { scenario: string; status: 'pass' | 'fail' | 'error'; detail?: string };
export interface Session {
  open(): Promise<void>;
  press(key: 'ArrowDown' | 'Enter'): Promise<void>;
  events(): Promise<string[]>;
  close(): Promise<void>;
}
export interface Adapter {
  start(inputs: Scenario['inputs']): Promise<Session>;
}
export async function verifyContract(raw: unknown, adapter: Adapter): Promise<Result[]> {
  const contract = parseContract(raw);
  const results: Result[] = [];
  for (const scenario of contract.scenarios) {
    let session: Session | undefined;
    let result: Result = { scenario: scenario.name, status: 'pass', detail: undefined };
    try {
      session = await adapter.start(scenario.inputs);
      for (const step of scenario.steps) {
        if ('assert' in step) {
          const actual = await session.events();
          if (JSON.stringify(actual) !== JSON.stringify(step.equals)) {
            result = { scenario: scenario.name, status: 'fail', detail: 'Expected ' + JSON.stringify(step.equals) + '; received ' + JSON.stringify(actual) };
            break;
          }
        } else if (step.action === 'open') await session.open();
        else await session.press(step.key);
      }
    } catch (error) {
      result = { scenario: scenario.name, status: 'error', detail: String(error) };
    } finally {
      if (session) {
        try { await session.close(); }
        catch (error) {
          result = { scenario: scenario.name, status: 'error', detail: (result.detail ? result.detail + '; ' : '') + 'Cleanup: ' + String(error) };
        }
      }
    }
    results.push(result);
  }
  return results;
}
