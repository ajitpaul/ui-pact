import type { Browser } from '@playwright/test';
import type { PortableAdapter } from './portable';
export function portableBrowser(browser: Browser, baseURL: string, version: 'baseline' | 'candidate'): PortableAdapter {
  return {
    async start(component, inputs) {
      if (component !== 'Select' && component !== 'Toggle') throw new Error('Unknown component: ' + component);
      const context = await browser.newContext({ baseURL });
      try {
        const page = await context.newPage();
        const query = new URLSearchParams({ component, version, inputs: JSON.stringify(inputs) });
        await page.goto('/?' + query);
        const control = (target: string) => {
          if (target !== 'control') throw new Error('Unknown control: ' + target);
          return page.getByRole('button');
        };
        return {
          async click(target) { await control(target).click(); },
          async press(target, key) { await control(target).press(key); },
          async events(target) {
            if (target !== 'change') throw new Error('Unknown event channel: ' + target);
            const value: unknown = JSON.parse(await page.getByTestId('events').innerText());
            if (!Array.isArray(value) || !value.every(v => typeof v === 'string')) throw new Error('Invalid event log');
            return value;
          },
          async close() { await context.close(); }
        };
      } catch (error) { await context.close(); throw error; }
    }
  };
}
