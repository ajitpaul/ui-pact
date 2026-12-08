import type { Browser } from '@playwright/test';
import type { PortableAdapter } from './portable';
export type ProviderConfig = Record<string, { controls: Record<string, string>; events: Record<string, string> }>;
export function portableBrowser(browser: Browser, baseURL: string, version: 'baseline' | 'candidate', config?: ProviderConfig): PortableAdapter {
  return {
    async start(component, inputs) {
      if (config ? !Object.hasOwn(config, component) : component !== 'Select' && component !== 'Toggle') throw new Error('Unknown component: ' + component);
      const context = await browser.newContext({ baseURL });
      try {
        const page = await context.newPage();
        const query = new URLSearchParams({ component, version, inputs: JSON.stringify(inputs) });
        await page.goto('/?' + query);
        const control = (target: string) => {
          if (config) {
            const controls = config[component].controls;
            if (!Object.hasOwn(controls, target)) throw new Error('Unknown control: ' + target);
            return page.getByTestId(controls[target]);
          }
          if (target !== 'control') throw new Error('Unknown control: ' + target);
          return page.getByRole('button');
        };
        return {
          async click(target) { await control(target).click(); },
          async press(target, key) { await control(target).press(key); },
          async events(target) {
            const channels = config?.[component].events;
            if (channels ? !Object.hasOwn(channels, target) : target !== 'change') throw new Error('Unknown event channel: ' + target);
            const value: unknown = JSON.parse(await page.getByTestId(channels ? channels[target] : 'events').innerText());
            if (!Array.isArray(value) || !value.every(v => typeof v === 'string')) throw new Error('Invalid event log');
            return value;
          },
          async close() { await context.close(); }
        };
      } catch (error) { await context.close(); throw error; }
    }
  };
}
