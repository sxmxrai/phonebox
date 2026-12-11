import { h, bridge, haptic, toast, t, tp, en, pairedPcs } from '../main.js';
import { W } from '../registry.js';

// ---------------------------------------------------------------- Moonlight (game stream / remote desktop)
// One button: opens the Moonlight app on this device and starts streaming a computer that runs Sunshine.
// The computer is its name in Moonlight. Left empty, the widget uses the name of the computer this panel is
// connected to right now, so switching the panel to another computer also switches the stream.
// Only the two names go to the app (MainActivity.openMoonlight -> Moonlight.kt); nothing leaves the device.

/** The computer to stream: the option, else the active paired computer's name, else '' (Moonlight's list). */
export function moonlightTarget(option, pcs) {
  const typed = String(option || '').trim();
  if (typed) return typed;
  const active = (pcs || []).find((p) => p && p.active);
  return active && active.name ? String(active.name).trim() : '';
}

W.moonlight = {
  needs: ['tick'],
  create(box, { o }) {
    box.classList.add('w-moonlight');
    const app = o.app == null ? 'Desktop' : String(o.app).trim();
    const confirm = o.confirm === true;
    let armed = false, armTimer = 0;

    const icon = h('div', 'ml-icon', '🖥️');
    const name = h('div', 'ml-name');
    const sub = h('div', 'ml-sub');
    const btn = h('button', 'ml-btn', icon, h('div', 'ml-text', name, sub));
    const head = h('div', 'w-title', o.title || en('Moonlight'));
    box.append(head, btn);

    const target = () => moonlightTarget(o.pc, pairedPcs());

    const render = () => {
      const pc = target();
      name.textContent = armed ? tp('Tap again to stream') : (pc || tp('Choose a computer'));
      sub.textContent = !bridge || !bridge.openMoonlight ? t('moonlight.needsApp')
        : bridge.hasMoonlight && bridge.hasMoonlight() === false ? t('moonlight.install')
          : (pc ? (app || tp('App list')) : tp('Moonlight'));
      btn.classList.toggle('armed', armed);
    };

    const start = () => {
      if (!bridge || !bridge.openMoonlight) { toast(t('moonlight.needsApp'), 'err'); return; }
      let res = 'error';
      try { res = bridge.openMoonlight(target(), app); } catch (_) { res = 'error'; }
      if (res === 'missing') toast(t('moonlight.install'), 'warn');
      else if (res !== 'ok') toast(t('moonlight.failed'), 'err');
    };

    btn.addEventListener('click', () => {
      haptic();
      if (confirm && !armed) {
        armed = true;
        clearTimeout(armTimer);
        armTimer = setTimeout(() => { armed = false; render(); }, 4000);
        render();
        return;
      }
      clearTimeout(armTimer);
      armed = false;
      render();
      start();
    });

    render();
    return {
      update: render,
      destroy: () => clearTimeout(armTimer),
    };
  },
};
