import { h, API, PANEL_HEADERS, api, haptic, toast, t, tp, en, rich } from '../main.js';
import { W } from '../registry.js';
import { every } from './helpers.js';

// ---------------------------------------------------------------- Govee lights (LAN API)
// On / off, brightness, colour buttons and warm / cold white for Govee lights on the local network. The agent talks to the
// lights over Govee's LAN API (GoveeLan.cs): no account and no cloud, but "LAN Control" must be on in the Govee app.
// The light option is a light's device id (or, from an older layout, its IP); empty controls every light found. The "button" look shows
// only the on / off button, for a 1x1 tile.

export const GOVEE_DEFAULT_COLOURS = '#ff2a2a #ff8a00 #ffd400 #2bff6a #00b4ff #7a3cff #ff3ccf';
const WARM = 2700, COLD = 6500;
const TAP_GAP = 1500;

/** The colour buttons of the option: up to 12 valid #RRGGBB colours. */
export function goveeColours(text) {
  const raw = String(text == null ? GOVEE_DEFAULT_COLOURS : text).split(/[\s,;]+/);
  return raw.map((c) => c.trim().replace(/^#?/, '#').toLowerCase()).filter((c) => /^#[0-9a-f]{6}$/.test(c)).slice(0, 12);
}

const hex = (rgb) => '#' + rgb.map((n) => Math.max(0, Math.min(255, n | 0)).toString(16).padStart(2, '0')).join('');

W.govee = {
  needs: ['tick'],
  // the on / off button looks like a shortcut key (no card around it), so it sits among the keys
  bare: (o) => o.look === 'button',
  create(box, { o }) {
    box.classList.add('w-govee');
    const buttonOnly = o.look === 'button';
    box.classList.toggle('gv-btnmode', buttonOnly); // just the on / off button, fits a 1x1 tile
    const want = String(o.light || o.ip || '').trim();
    const wantIp = /^\d+\.\d+\.\d+\.\d+$/.test(want) ? want : '';
    const colours = goveeColours(o.colours);
    const whites = o.whites !== false;
    let data = null, lastKey = '', dragging = false, sendTimer = 0, holdUntil = 0;

    const head = h('div', 'w-title', o.title || en('Govee lights'));
    const keyLabel = h('span', 'k-label', o.title || '');
    const power = buttonOnly
      ? h('button', 'key toggle gv-power' + (o.title ? '' : ' k-nolabel'), h('span', 'k-icon', rich('💡')), ...(o.title ? [keyLabel] : []), h('span', 'gv-state'))
      : h('button', 'gv-power', h('span', 'gv-dot'), h('span', 'gv-state'));
    const slider = h('input', 'gv-bright');
    slider.type = 'range'; slider.min = '1'; slider.max = '100'; slider.step = '1';
    const pct = h('span', 'gv-pct');
    const row = h('div', 'gv-row', power, h('div', 'gv-slide', slider, pct));
    const swatches = h('div', 'gv-swatches');
    const msg = h('div', 'gv-msg');
    if (buttonOnly) box.append(power);
    else box.append(head, row, swatches, msg);

    const targets = () => {
      const all = (data && data.lights) || [];
      return want ? all.filter((l) => l.device === want || l.ip === want) : all;
    };
    const lead = () => targets().find((l) => l.online) || targets()[0] || null;

    const send = async (cmd, value) => {
      const list = targets();
      if (!list.length) { toast(tp('No Govee light found'), 'warn'); return; }
      holdUntil = Date.now() + 1500; // keep the shown value until the lights report the new one
      for (const l of list) {
        Object.assign(l, cmd === 'turn' ? { on: value === 'on' } : cmd === 'brightness' ? { brightness: +value, on: true }
          : cmd === 'color' ? { color: [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)), kelvin: 0, on: true } : { kelvin: +value, on: true });
      }
      render(true);
      const results = await Promise.all(list.map(async (l) => {
        try {
          const r = await fetch(`${API}/govee/${encodeURIComponent(l.ip)}/${cmd}?value=${encodeURIComponent(value)}`, { method: 'POST', cache: 'no-store', headers: PANEL_HEADERS });
          return r.ok ? null : ((await r.json().catch(() => ({}))).error || tp('Could not switch it'));
        } catch (_) { return t('panel.pcNoAnswer'); }
      }));
      const err = results.find(Boolean);
      if (err) toast(err, 'err');
    };

    // A second tap right after the first (a bump while picking the tablet up, a palm on the edge) would switch the
    // lights straight back: taps within TAP_GAP ms of the last switch are ignored.
    let lastToggle = 0;
    power.addEventListener('click', () => {
      if (Date.now() - lastToggle < TAP_GAP) return;
      lastToggle = Date.now();
      haptic(); const l = lead(); send('turn', l && l.on ? 'off' : 'on');
    });
    slider.addEventListener('input', () => {
      dragging = true;
      slider.style.setProperty('--p', slider.value + '%');
      pct.textContent = slider.value + '%';
      clearTimeout(sendTimer);
      sendTimer = setTimeout(() => send('brightness', slider.value), 180);
    });
    slider.addEventListener('change', () => { dragging = false; clearTimeout(sendTimer); send('brightness', slider.value); });

    const sw = (cls, bg, label, onTap) => {
      const b = h('button', 'gv-sw ' + cls);
      b.style.background = bg;
      b.title = label; b.setAttribute('aria-label', label);
      b.addEventListener('click', () => { haptic(); onTap(); });
      return b;
    };
    swatches.append(...colours.map((c) => sw('gv-col', c, c, () => send('color', c))));
    if (whites) swatches.append(
      sw('gv-white warm', '#ffd8a0', tp('Warm white'), () => send('kelvin', String(WARM))),
      sw('gv-white cold', '#e8f0ff', tp('Cold white'), () => send('kelvin', String(COLD))));

    const render = (force = false) => {
      const l = lead();
      const key = JSON.stringify([!!data, data && data.error, l, targets().length]);
      if (!force && key === lastKey) return;
      lastKey = key;
      const found = targets().length > 0;
      box.classList.toggle('gv-none', !found);
      box.classList.toggle('gv-on', !!(l && l.on));
      if (!data) msg.textContent = t('w.loading');
      else if (data.error) msg.textContent = data.error;
      else if (!found) msg.textContent = want ? tp('This light does not answer: is LAN Control on in the Govee app?') : tp('No Govee light found: switch on LAN Control in the Govee app');
      else msg.textContent = '';
      power.querySelector('.gv-state').textContent = !l ? '—' : l.on == null ? '…' : l.on ? tp('On') : tp('Off');
      const shown = l && l.kelvin ? (l.kelvin < 4500 ? '#ffd8a0' : '#e8f0ff') : l && l.color ? hex(l.color) : '';
      power.style.setProperty('--gv', shown || 'var(--muted, #888)');
      if (buttonOnly) {
        power.style.setProperty('--k', shown || '#6b7280');
        power.classList.toggle('on', !!(l && l.on));
        if (!o.title) power.setAttribute('aria-label', l ? (l.sku || 'Govee') : tp('Govee lights')); // no text on the key unless a title is set
        power.title = msg.textContent;
      }
      if (!dragging && l && l.brightness != null) {
        slider.value = String(l.brightness);
        slider.style.setProperty('--p', l.brightness + '%');
        pct.textContent = l.brightness + '%';
      }
      slider.disabled = !found;
      head.title = targets().map((x) => `${x.sku || 'Govee'} ${x.ip}`).join(', ');
    };

    const load = async () => {
      if (Date.now() < holdUntil) return;
      try { data = await api('/govee' + (wantIp ? '?ip=' + encodeURIComponent(wantIp) : '')); } catch (_) {}
    };
    const tick = every(3000, async () => { await load(); render(); });
    render(true);
    return { update: () => { tick(); render(); }, destroy: () => clearTimeout(sendTimer) };
  },
};
