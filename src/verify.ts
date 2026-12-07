import type { Page } from '@playwright/test';
type Step = { action: 'open' } | { action: 'press'; key: 'ArrowDown' | 'Enter' } | { assert: 'events'; equals: string[] };
export type Contract = { schemaVersion: 1; consumer: string; provider: string; component: 'Select'; scenarios: { name: string; inputs: { value: string; options: string[] }; steps: Step[] }[] };
export type Result = { scenario: string; status: 'pass' | 'fail' | 'error'; detail?: string };
export async function verify(page: Page, contract: Contract, version: 'baseline' | 'candidate'): Promise<Result[]> {
  if (contract.schemaVersion !== 1 || contract.component !== 'Select') throw new Error('Unsupported contract');
  const results: Result[] = [];
  for (const scenario of contract.scenarios) {
    try {
      const query = new URLSearchParams({ version, inputs: JSON.stringify(scenario.inputs) });
      await page.goto('/?' + query);
      const button = page.getByRole('button');
      let failure: string | undefined;
      for (const step of scenario.steps) {
        if ('assert' in step && step.assert === 'events') {
          const actual = JSON.parse(await page.getByTestId('events').innerText());
          if (JSON.stringify(actual) !== JSON.stringify(step.equals)) {
            failure = 'Expected ' + JSON.stringify(step.equals) + '; received ' + JSON.stringify(actual);
            break;
          }
        } else if ('action' in step && step.action === 'open') await button.click();
        else if ('action' in step && step.action === 'press') await button.press(step.key);
        else throw new Error('Unsupported step');
      }
      results.push({ scenario: scenario.name, status: failure ? 'fail' : 'pass', detail: failure });
    } catch (error) {
      results.push({ scenario: scenario.name, status: 'error', detail: String(error) });
    }
  }
  return results;
}
