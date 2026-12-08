import type { Page } from '@playwright/test';
import { verifyContract } from './engine';
import { playwrightAdapter } from './playwright-adapter';
export type { Contract } from './contract';
export type { Result } from './engine';
export function verify(page: Page, rawContract: unknown, version: 'baseline' | 'candidate') {
  return verifyContract(rawContract, playwrightAdapter(page, version));
}
