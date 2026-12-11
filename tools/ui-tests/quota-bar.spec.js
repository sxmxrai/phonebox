const { test, expect } = require('@playwright/test');

// The Quota bar fits one provider's limits into a 3×1 tile: a bar and a percentage per limit, the time to the next
// reset, and red from 90%.
test('the quota bar shows both Claude limits in one row and turns red at 90%', async ({ page }) => {
  await page.goto('/panel/style.css');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('pb-demo-config', JSON.stringify({ night: { enabled: false }, shortcuts: [], display: { idleReturnSec: 0 },
      pages: [{ id: 'b', title: 'Bar', widgets: [
        { id: 'b1', type: 'quotabar', x: 0, y: 0, w: 3, h: 1, options: { provider: 'claude' } },
        { id: 'b2', type: 'stat', x: 3, y: 0, w: 3, h: 2, options: { metric: 'cpu' } }] }] }));
  });
  await page.goto('/panel/');
  await expect(page.locator('.w-quotabar')).toHaveCount(1);
  await page.evaluate(async () => {
    const { D, emit } = await import('/panel/main.js');
    const now = Date.now();
    D.quotas = { providers: [{ id: 'claude', name: 'Claude', limits: [
      { label: '5-hour session', percent: 93, windowSec: 18000, resetsAt: now + 80 * 60_000 },
      { label: 'Weekly', percent: 41, windowSec: 604800, resetsAt: now + 3 * 86400_000 }] }] };
    emit('quotas');
  });
  const bar = page.locator('.w-quotabar');
  await expect(bar.locator('.qb-item')).toHaveCount(2);
  await expect(bar.locator('.qb-p').first()).toHaveText('93%');
  await expect(bar.locator('.qb-l').first()).toHaveText('5h');
  await expect(bar.locator('.qb-reset')).toContainText('1:20');
  await expect(bar).toHaveClass(/hot/);
  const box = await bar.boundingBox();
  for (const el of await bar.locator('.qb-item, .qb-reset, .qb-logo').all()) {
    const b = await el.boundingBox();
    expect(b.x + b.width).toBeLessThanOrEqual(box.x + box.width + 1);
    expect(b.y + b.height).toBeLessThanOrEqual(box.y + box.height + 1);
  }
  if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
});
