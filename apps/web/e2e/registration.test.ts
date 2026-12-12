import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { expect } from 'vitest';
import { createApp } from '../../api/src/app.js';
import { it } from '../../api/test/support/postgres.js';

it('creates an account through the accessible registration form', { timeout: 30_000 }, async ({ db }) => {
  await using api = createApp().listen(0, '127.0.0.1');
  await once(api, 'listening');
  const address = api.address();
  if (!address || typeof address === 'string') throw new Error('No HTTP listener');

  await using browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
  });
  const site = await preview({
    configFile: false,
    preview: {
      host: '127.0.0.1', port: 0,
      proxy: { '/api': `http://127.0.0.1:${address.port}` },
    },
  });
  try {
    const url = site.resolvedUrls?.local[0];
    if (!url) throw new Error('No Vite preview URL');
    const page = await browser.newPage({ baseURL: url });
    await page.goto('/register');
    await page.getByRole('main').waitFor({ state: 'attached', timeout: 5_000 });

    const form = page.getByRole('form', { name: /create (an |your )?account/i });
    await expect.poll(() => form.isVisible(), {
      timeout: 3_000, message: 'Expected a visible, named Create account form',
    }).toBe(true);
    const email = `${randomUUID()}@example.test`;
    await form.getByLabel(/email/i).fill(email);
    await form.getByLabel(/^password$/i).fill(randomUUID());
    const [response] = await Promise.all([
      page.waitForResponse(r => r.url() === new URL('/api/auth/register', url).href
        && r.request().method() === 'POST'),
      form.getByRole('button', { name: /create account/i }).click(),
    ]);

    expect(response.status()).toBe(201);
    const { rows } = await db.query('SELECT id, role FROM users WHERE email = $1', [email]);
    expect(rows).toEqual([{ id: (await response.json()).data.id, role: 'USER' }]);
    await expect.poll(() => page.getByRole('status').textContent()).toMatch(/account created/i);
  } finally {
    await site.close();
  }
});
