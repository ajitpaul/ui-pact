import type { Page } from '@playwright/test';
import type { Adapter } from './engine';
export function playwrightAdapter(page: Page, version: 'baseline' | 'candidate'): Adapter {
  return {
    async start(inputs) {
      const query = new URLSearchParams({ version, inputs: JSON.stringify(inputs) });
      await page.goto('/?' + query);
      const button = page.getByRole('combobox').or(page.getByRole('button'));
      return {
        async open() { await button.click(); },
        async press(key) { await button.press(key); },
        async events() {
          const value: unknown = JSON.parse(await page.getByTestId('events').innerText());
          if (!Array.isArray(value) || !value.every(v => typeof v === 'string')) throw new Error('Invalid fixture event log');
          return value;
        },
        async close() { /* The caller owns the page lifecycle. */ }
      };
    }
  };
}
