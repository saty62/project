import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { chromium } from 'playwright';
import { preview } from 'vite';
import { expect, vi } from 'vitest';
import { createApp } from '../../api/src/app.js';
import { it } from '../../api/test/support/postgres.js';

it(
  'creates an account through the accessible registration form',
  { timeout: 30_000 },
  async ({ db }) => {
    vi.stubEnv('JWT_SECRET', randomUUID());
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
        host: '127.0.0.1',
        port: 0,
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
      await expect
        .poll(() => form.isVisible(), {
          timeout: 3_000,
          message: 'Expected a visible, named Create account form',
        })
        .toBe(true);
      const email = `${randomUUID()}@example.test`;
      await form.getByLabel(/email/i).fill(email);
      await form.getByLabel(/^password$/i).fill(randomUUID());
      const [response] = await Promise.all([
        page.waitForResponse(
          (r) => r.url() === new URL('/api/auth/register', url).href && r.request().method() === 'POST',
        ),
        form.getByRole('button', { name: /create account/i }).click(),
      ]);

      expect(response.status()).toBe(201);
      const { rows } = await db.query('SELECT id, role FROM users WHERE email = $1', [email]);
      expect(rows).toEqual([{ id: (await response.json()).data.id, role: 'USER' }]);
      await expect.poll(() => page.getByRole('status').textContent()).toMatch(/account created/i);
    } finally {
      await site.close();
    }
  },
);

it(
  'runs the box office, books the last seats and cancels on mobile',
  { timeout: 30_000 },
  async ({ db }) => {
    vi.stubEnv('JWT_SECRET', randomUUID());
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
        host: '127.0.0.1',
        port: 0,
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
      await expect
        .poll(() => form.isVisible(), {
          timeout: 3_000,
          message: 'Expected a visible, named Create account form',
        })
        .toBe(true);
      const email = `${randomUUID()}@example.test`;
      await form.getByLabel(/email/i).fill(email);
      const password = randomUUID();
      await form.getByLabel(/^password$/i).fill(password);
      const [response] = await Promise.all([
        page.waitForResponse(
          (r) => r.url() === new URL('/api/auth/register', url).href && r.request().method() === 'POST',
        ),
        form.getByRole('button', { name: /create account/i }).click(),
      ]);

      expect(response.status()).toBe(201);
      const { rows } = await db.query('SELECT id, role FROM users WHERE email = $1', [email]);
      expect(rows).toEqual([{ id: (await response.json()).data.id, role: 'USER' }]);
      await expect.poll(() => page.getByRole('status').textContent()).toMatch(/account created/i);

      page.setDefaultTimeout(3500);
      await db.query("UPDATE users SET role='ADMIN' WHERE email=$1", [email]);
      const btn = (name: string) => page.getByRole('button', { name, exact: true });
      await page.getByRole('link', { name: 'Sign in' }).click();
      await page.getByLabel(/email/i).fill(email);
      await page.getByLabel(/^password$/i).fill(password);
      await btn('Sign in').click();
      await btn('New event').click();
      const modal = page.getByRole('dialog');
      const fill = (name: string, value: string) => modal.getByLabel(name, { exact: true }).fill(value);
      await fill('Event name', 'Blue Hour Jazz');
      await fill('Event code', 'LIVE-01');
      await fill('Venue', 'Riverside Hall');
      await fill('Category', 'Concert');
      await fill('Starts at', '2033-09-10T20:00');
      await fill('Ticket price', '19.95');
      await fill('Available seats', '2');
      await btn('Save event').click();
      await btn('Book').waitFor();
      await btn('Edit').click();
      await fill('Venue', 'The Blue Room');
      await btn('Save event').click();
      await page.getByText('The Blue Room', { exact: true }).waitFor();
      await btn('Add seats').click();
      await fill('Seats to add', '1');
      await btn('Update inventory').click();
      await page.getByText('3 left', { exact: true }).waitFor();
      await page.getByLabel('Search events').fill('Jazz');
      await btn('Search').click();
      await btn('Book').click();
      await fill('Tickets', '3');
      await btn('Confirm booking').click();
      await btn('Sold out').waitFor();
      expect(await btn('Sold out').isDisabled()).toBe(true);
      await page.setViewportSize({ width: 390, height: 844 });
      await btn('My bookings').click();
      await page.getByText(/59[.]85/).waitFor();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      await btn('Cancel booking').click();
      await btn('Yes, cancel').click();
      await page.getByText('Cancelled', { exact: true }).waitFor();
      await btn('Discover').click();
      await page.getByText('3 left', { exact: true }).waitFor();
      await btn('Delete').click();
      await btn('Delete event').click();
      await page.getByText('No events found').waitFor();
    } finally {
      await site.close();
    }
  },
);
