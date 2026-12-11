const { test, expect } = require('@playwright/test');

// The Govee widget lists the agent's lights, switches them and sends colours and brightness to every light it controls.
test('the Govee widget switches only the chosen light: on/off, colour and brightness', async ({ page }) => {
  const sent = () => page.evaluate(() => window.__goveeSent || []);
  await page.goto('/panel/style.css');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, shortcuts: [], display: { idleReturnSec: 0 },
      pages: [{ id: 'g', title: 'Licht', widgets: [{ id: 'g1', type: 'govee', x: 0, y: 0, w: 4, h: 3, options: { light: 'AA:01' } }] }] }));
  });
  await page.goto('/panel/');
  const w = page.locator('.w-govee');
  await expect(w.locator('.gv-pct')).toHaveText('40%');
  await expect(w.locator('.gv-col')).toHaveCount(7);
  await expect(w.locator('.gv-white')).toHaveCount(2);
  await w.locator('.gv-power').click();
  await expect.poll(async () => (await sent()).length).toBe(1);
  expect((await sent())[0]).toEqual(['192.168.1.50', 'turn', 'on']);
  await expect(w).toHaveClass(/gv-on/);
  await w.locator('.gv-col').nth(4).click();
  await expect.poll(async () => (await sent()).length).toBe(2);
  expect((await sent())[1]).toEqual(['192.168.1.50', 'color', '#00b4ff']);
  await w.locator('.gv-white.warm').click();
  await expect.poll(async () => (await sent()).length).toBe(3);
  expect((await sent())[2]).toEqual(['192.168.1.50', 'kelvin', '2700']);
  await w.locator('.gv-bright').fill('75');
  await expect.poll(async () => (await sent()).some((s) => s[1] === 'brightness' && s[2] === '75')).toBe(true);
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
});

test('the Govee widget says how to switch on LAN Control when its light does not answer', async ({ page }) => {
  await page.goto('/panel/style.css');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, shortcuts: [], display: { idleReturnSec: 0 },
      pages: [{ id: 'g', title: 'Licht', widgets: [{ id: 'g1', type: 'govee', x: 0, y: 0, w: 4, h: 3, options: { light: '192.168.1.99' } }] }] }));
  });
  await page.goto('/panel/');
  await expect(page.locator('.w-govee .gv-msg')).toContainText('LAN Control');
  await expect(page.locator('.w-govee')).toHaveClass(/gv-none/);
});

test('the 1x1 button look only switches the light on and off', async ({ page }) => {
  await page.goto('/panel/style.css');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, shortcuts: [], display: { idleReturnSec: 0 },
      pages: [{ id: 'g', title: 'Licht', widgets: [{ id: 'g1', type: 'govee', x: 0, y: 0, w: 1, h: 1, options: { look: 'button', light: 'AA:01' } }] }] }));
  });
  await page.goto('/panel/');
  const w = page.locator('.w-govee.gv-btnmode');
  await expect(w).toHaveClass(/bare/);
  await expect(w.locator('.key .k-label')).toHaveCount(0);
  await expect(w.locator('.key')).toHaveAttribute('aria-label', 'H6056');
  await expect(w.locator('.key')).not.toHaveClass(/\bon\b/);
  await expect(w.locator('.gv-bright, .gv-sw')).toHaveCount(0);
  await w.locator('.key').click();
  await expect(w.locator('.key')).toHaveClass(/\bon\b/);
  expect(await page.evaluate(() => window.__goveeSent)).toEqual([['192.168.1.50', 'turn', 'on']]);
  const box = await w.boundingBox();
  for (const el of await w.locator('.key, .k-icon').all()) {
    const b = await el.boundingBox();
    expect(b.y + b.height).toBeLessThanOrEqual(box.y + box.height + 1);
  }
  if (process.env.SHOT2) await page.screenshot({ path: process.env.SHOT2 });
});

test('with all lights chosen, one tap switches every light found', async ({ page }) => {
  await page.goto('/panel/style.css');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, shortcuts: [], display: { idleReturnSec: 0 },
      pages: [{ id: 'g', title: 'Licht', widgets: [{ id: 'g1', type: 'govee', x: 0, y: 0, w: 1, h: 1, options: { look: 'button' } }] }] }));
  });
  await page.goto('/panel/');
  await page.locator('.w-govee .key').click();
  await expect.poll(() => page.evaluate(() => (window.__goveeSent || []).map((s) => s[0]).sort())).toEqual(['192.168.1.50', '192.168.1.66']);
});

test('a second tap right after the first does not switch the light straight back', async ({ page }) => {
  await page.goto('/panel/style.css');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, shortcuts: [], display: { idleReturnSec: 0 },
      pages: [{ id: 'g', title: 'Licht', widgets: [{ id: 'g1', type: 'govee', x: 0, y: 0, w: 1, h: 1, options: { look: 'button', light: 'AA:01' } }] }] }));
  });
  await page.goto('/panel/');
  const key = page.locator('.w-govee .key');
  await key.click();
  await key.click();
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => window.__goveeSent)).toEqual([['192.168.1.50', 'turn', 'on']]);
});
