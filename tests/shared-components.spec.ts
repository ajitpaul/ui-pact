import { test, expect } from '@playwright/test';

test('Select distinguishes active and selected options; Escape cancels and Enter confirms', async ({ page }) => {
  await page.goto('/?' + new URLSearchParams({ inputs: JSON.stringify({ value: 'Basic', options: ['Basic', 'Premium'] }) }));
  const control = page.getByRole('combobox', { name: 'Plan' });
  const events = page.getByTestId('events');
  await control.focus();
  await control.press('ArrowDown');
  await control.press('ArrowDown');
  await expect(control).toBeFocused();
  await expect(page.getByRole('option', { name: 'Basic', selected: true })).toBeVisible();
  const active = await page.getByRole('option', { name: 'Premium' }).getAttribute('id');
  await expect(control).toHaveAttribute('aria-activedescendant', active!);
  await expect(events).toHaveText('[]');
  await control.press('Escape');
  await expect(control).toHaveAttribute('aria-expanded', 'false');
  await expect(events).toHaveText('[]');
  await control.press('ArrowDown');
  await control.press('ArrowDown');
  await control.press('Enter');
  await expect(control).toHaveText('Premium');
  await expect(events).toHaveText('["Premium"]');
});

test('Toggle supports keyboard activation and exposes state', async ({ page }) => {
  await page.goto('/?' + new URLSearchParams({ component: 'Toggle', inputs: '{"checked":false}' }));
  const control = page.getByRole('button', { name: 'Toggle' });
  await expect(control).toHaveAttribute('aria-pressed', 'false');
  await control.press('Space');
  await expect(control).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('events')).toHaveText('["true"]');
});
