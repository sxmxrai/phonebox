// Several computers on one panel: a computer widget whose "computer" option names another paired computer reads that
// computer's state through /agent/pc/<name>/api/state (the demo answers it with its own made-up state), shows the name
// in its label, and says so when that computer stops answering. The connected computer's own name shows it as usual.
const { test, expect } = require('@playwright/test');

const layout = {
  display: { language: 'en' }, night: { enabled: false }, shortcuts: [],
  pages: [{ id: 'pcs', title: 'PCs', widgets: [
    { id: 'other-cpu', type: 'stat', x: 0, y: 0, w: 4, h: 3, options: { metric: 'cpu', computer: 'Gaming-PC' } },
    { id: 'own-cpu', type: 'gauge', x: 4, y: 0, w: 4, h: 3, options: { metric: 'cpu', computer: 'desk-pc' } },
    { id: 'other-chart', type: 'chart', x: 8, y: 0, w: 4, h: 3, options: { metrics: ['cpu', 'ram'], computer: 'Gaming-PC' } },
  ] }],
};

test('a widget for another computer reads that one and says when it is away', async ({ page }) => {
  await page.goto('/panel/style.css');
  await page.evaluate((cfg) => localStorage.setItem('pb-demo-config', JSON.stringify(cfg)), layout);
  const asked = [];
  await page.exposeFunction('__askedFor', (url) => asked.push(url));
  await page.addInitScript(() => {
    const wrap = () => {
      const inner = window.fetch;
      window.fetch = (input, init) => {
        const url = typeof input === 'string' ? input : input.url;
        if (url.includes('/agent/pc/')) {
          window.__askedFor(url);
          if (window.__pcAway) return Promise.reject(new TypeError('offline'));
        }
        return inner(input, init);
      };
    };
    // after the demo installed its own fetch
    document.addEventListener('DOMContentLoaded', wrap);
  });
  await page.goto('/panel/');
  await expect(page.locator('.t-label').first()).toHaveText('CPU · Gaming-PC');
  await expect(page.locator('.t-val b').first()).not.toHaveText('—');
  await expect(page.locator('.g-label').first()).toHaveText('CPU'); // the connected computer (DESK-PC), case ignored
  await expect(page.locator('.s-label').first()).toHaveText(/· Gaming-PC$/);
  expect(asked.some((u) => u.includes('/agent/pc/Gaming-PC/api/state'))).toBe(true);
  expect(asked.some((u) => /desk-pc/i.test(u))).toBe(false);

  await page.evaluate(() => { window.__pcAway = true; });
  await expect(page.locator('.t-sub').first()).toHaveText('Gaming-PC not reachable', { timeout: 10_000 });
  await expect(page.locator('.t-val b').first()).toHaveText('—');
  await expect(page.locator('.g-label').first()).toHaveText('CPU');
});

test('the editor offers this computer, the paired ones and any other name', async ({ page }) => {
  await page.goto('/settings/#pages');
  await page.waitForFunction(() => cfg && cfg.pages);
  await page.evaluate(() => {
    const p = curPage();
    p.widgets.push({ id: 'pc-test', type: 'stat', x: 0, y: 0, w: 4, h: 3, options: { metric: 'cpu' } });
    selWidget = p.widgets.length - 1;
    renderInspector();
  });
  const field = page.locator('#inspector .field', { has: page.getByText('Computer', { exact: true }) });
  const select = field.locator('select');
  await expect(select.locator('option')).toHaveText(['The computer the phone is connected to', 'DESK-PC (this computer)', 'MacBook-Air', 'Other name…']);
  const options = () => page.evaluate(() => curPage().widgets[selWidget].options);
  await select.selectOption('MacBook-Air');
  await expect.poll(options).toMatchObject({ computer: 'MacBook-Air' });
  const custom = field.locator('input');
  await expect(custom).toBeHidden();
  await select.selectOption({ label: 'Other name…' });
  await expect(custom).toBeVisible();
  await custom.fill('Mini-PC');
  await expect.poll(options).toMatchObject({ computer: 'Mini-PC' });
  await select.selectOption('');
  await expect.poll(options).toMatchObject({ computer: '' });
});
