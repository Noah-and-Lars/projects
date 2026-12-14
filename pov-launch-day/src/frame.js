// Draws one frame at time t. Every element is a function of t only, so any frame can be drawn alone.
import { C, clamp, lerp, seg, ease, easeIO, easeOut, hash, vnoise, mixHex, text, textW, rr, SANS } from './draw.js';
import { drawCockpit, drawStraps, L } from './cockpit.js';
import { drawHand } from './hands.js';
import { skyAt } from './window.js';
import { FPS, DURATION, BOOM, FLASH_LEN, MET, ALT, VEL, RADIO, CAUTION_AT, CAUTION_RESET, ALARM_AT, END } from './timeline.js';

const bump = (t, a, b, c, d) => seg(t, a, b) * (1 - seg(t, c, d));
const blink = (t, t0, hz = 2.5, duty = 0.6) => (t >= t0 && ((t - t0) * hz) % 1 < duty ? 1 : 0);

export function shakeAt(t) {
  const amp = 2.5 + 4 * seg(t, 0, 12) + 5 * bump(t, 11.5, 13.5, 15.5, 17.5) + 9 * seg(t, 18.4, 21.9) + 3 * bump(t, 15.2, 15.4, 15.6, 16.2);
  const f = Math.round(t * FPS);
  const x = amp * (0.55 * vnoise(t * 27) + 0.6 * (hash(f * 1.31) - 0.5));
  const y = amp * (0.55 * vnoise(t * 31 + 9) + 0.6 * (hash(f * 2.17 + 5) - 0.5));
  return { x, y, amp, rot: amp * 0.0006 * vnoise(t * 13 + 2) };
}

export function stateAt(t) {
  const met = MET(t), alt = ALT(t), vel = VEL(t);
  const sh = shakeAt(t);
  const wob = shakeAt(t + 0.37);
  const fail = seg(t, CAUTION_AT, ALARM_AT), fail2 = seg(t, ALARM_AT, BOOM);
  const pc2 = 0.97 - 0.25 * ease(fail) - 0.45 * ease(fail2) + 0.02 * vnoise(t * 17) + (t > CAUTION_AT ? 0.05 * vnoise(t * 9 + 3) : 0);
  const g = 1.3 + 1.1 * clamp(t / 18) - 0.25 * fail2 + 0.05 * vnoise(t * 19);
  const ground = RADIO.find((r) => r.who === 'GROUND' && t >= r.t && t < r.end);
  const crew = RADIO.find((r) => r.who === 'CREW' && t >= r.t && t < r.end);
  const [, skyBot] = skyAt(alt);
  const sp = (a) => { const n = parseInt(skyBot.slice(1), 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; };
  return {
    t, met, alt, vel, g, roll: -0.32 * easeIO(seg(t, 4.9, 8.2)) + 0.25 * fail2 * Math.sin(t * 5.3) + 0.01 * vnoise(t * 5),
    pitch: lerp(90, 58, easeIO(seg(t, 6.5, 21))) + 0.4 * vnoise(t * 7) + 6 * fail2 * vnoise(t * 3.1),
    yaw: 0.3 * vnoise(t * 4) + 4 * fail2 * vnoise(t * 2.3 + 8),
    fuel: 0.98 - t * 0.017, ox: 0.97 - t * 0.0165,
    pc: [0.96 + 0.02 * vnoise(t * 15), clamp(pc2), 0.95 + 0.02 * vnoise(t * 13 + 5)],
    gNeedle: g / 4 + 0.008 * vnoise(t * 40), pcNeedle: clamp(pc2) * 0.95 + 0.012 * vnoise(t * 45),
    evt: t >= 1.3 ? met - MET(1.3) : null, evtPress: bump(t, 1.18, 1.28, 1.38, 1.48),
    disp: easeIO(seg(t, 5.65, 6.2)),
    sw: { telem: 1, pumpA: 1, pumpB: easeIO(seg(t, 10.66, 10.75)), cool1: 1, cool2: easeIO(seg(t, 11.51, 11.6)) },
    abortGuard: easeIO(seg(t, 20.3, 20.85)), abortSw: 0.4 * easeIO(seg(t, 21.65, BOOM)),
    eng2Light: seg(t, CAUTION_AT, CAUTION_AT + 0.08),
    cautionLight: t < CAUTION_RESET ? blink(t, CAUTION_AT) : 0, cautionPress: bump(t, 16.6, 16.68, 16.8, 16.9),
    alarmLight: blink(t, ALARM_AT, 2.5, 0.55), alarmPress: 0,
    rx: !!ground, tx: !!crew, rxFlick: hash(Math.round(t * FPS) * 3.7),
    rhcX: wob.x * 0.4, rhcY: wob.y * 0.4, bodyY: wob.y * 1.5,
    winShakeX: wob.x, winShakeY: wob.y,
    spill: sp(lerp(0.16, 0.05, seg(t, 0, 20))),
    shake: sh,
  };
}

// ---------- overlays (not shaken) ----------
function title(ctx, t) {
  const a = 1 - seg(t, 2.4, 2.8);
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha = a;
  const w1 = textW(ctx, 'POV:', 50, 800, SANS, 1), w2 = textW(ctx, 'LAUNCH DAY', 50, 800, SANS, 1);
  const x = 52, y = 34, w = w1 + w2 + 64;
  rr(ctx, x, y, w, 78, 10, 'rgba(8,10,14,0.86)');
  rr(ctx, x, y, 8, 78, 4, C.amber);
  text(ctx, 'POV:', x + 28, y + 41, { size: 50, weight: 800, color: C.amber, align: 'left', spacing: 1 });
  text(ctx, 'LAUNCH DAY', x + 40 + w1, y + 41, { size: 50, weight: 800, color: C.white, align: 'left', spacing: 1 });
  ctx.restore();
}

function wrap(ctx, s, size, weight, maxW) {
  const words = s.split(' '), lines = []; let cur = '';
  for (const w of words) { const n = cur ? cur + ' ' + w : w; if (textW(ctx, n, size, weight) > maxW && cur) { lines.push(cur); cur = w; } else cur = n; }
  if (cur) lines.push(cur); return lines;
}

function subtitle(ctx, t) {
  const r = RADIO.find((x) => t >= x.t && t < x.end);
  if (!r) return;
  const inA = ease(seg(t, r.t, r.t + 0.12)), outA = r.end === BOOM ? 1 : 1 - seg(t, r.end - 0.1, r.end);
  const a = inA * outA;
  const size = 44, lines = wrap(ctx, r.text, size, 700, 760);
  // words appear quickly one after another, like speech
  const words = r.text.split(' ').length, shown = Math.ceil(words * clamp((t - r.t) / Math.min(0.9, 0.09 * words)));
  let left = shown;
  const ground = r.who === 'GROUND', col = ground ? C.cyan : C.amber;
  const w = Math.max(...lines.map((l) => textW(ctx, l, size, 700))) + 64, h = 70 + lines.length * 56;
  const x = 500 - w / 2, y = 1500 - h;
  ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - inA) * 10);
  rr(ctx, x, y, w, h, 12, 'rgba(8,10,14,0.88)');
  rr(ctx, x, y, 8, h, 4, col);
  // little radio icon + speaker name
  ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 1; i <= 2; i++) { ctx.beginPath(); ctx.arc(x + 36, y + 34, 5 + i * 7, -0.7, 0.7); ctx.stroke(); }
  ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x + 36, y + 34, 4, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  text(ctx, ground ? 'GROUND' : 'CREW', x + 62, y + 35, { size: 22, weight: 800, color: col, align: 'left', spacing: 3 });
  lines.forEach((l, i) => {
    const ws = l.split(' '); const vis = ws.slice(0, Math.max(0, left)).join(' '); left -= ws.length;
    text(ctx, vis, x + 32, y + 92 + i * 56, { size, weight: 700, color: C.white, align: 'left' });
  });
  ctx.restore();
}

function endCard(ctx, t) {
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 1080, 1920);
  const out = 1 - seg(t, END.out.t, END.out.t + END.out.fade);
  const a1 = ease(seg(t, END.line1.t, END.line1.t + END.line1.fade)) * out;
  const a2 = ease(seg(t, END.line2.t, END.line2.t + END.line2.fade)) * out;
  const l1 = END.line1.lines;
  l1.forEach((s, i) => text(ctx, s, 515, 830 + i * 80, { size: 64, weight: 600, color: '#e6e6e6', a: a1 }));
  text(ctx, END.line2.text, 515, 830 + l1.length * 80 + 100, { size: 76, weight: 800, color: '#ffffff', a: a2 });
}

export function drawFrame(ctx, t, opts = {}) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#171b21'; ctx.fillRect(0, 0, 1080, 1920);
  if (t >= BOOM) {
    if (t < BOOM + FLASH_LEN) { ctx.fillStyle = '#fff6e6'; ctx.fillRect(0, 0, 1080, 1920); return; }
    endCard(ctx, t); return;
  }
  const S = stateAt(t);
  const sh = opts.still ? { x: 0, y: 0, amp: 0, rot: 0 } : S.shake;
  if (opts.still) { S.winShakeX = S.winShakeY = S.rhcX = S.rhcY = S.bodyY = 0; }
  ctx.save();
  if (opts.zoom) { const { x, y, s } = opts.zoom; ctx.translate(540, 960); ctx.scale(s, s); ctx.translate(-x, -y); }
  ctx.save();
  ctx.translate(540 + sh.x, 960 + sh.y); ctx.rotate(sh.rot); ctx.translate(-540, -960);
  drawCockpit(ctx, S);
  ctx.restore();
  drawStraps(ctx, S);
  if (!opts.noHands) { drawHand(ctx, 'L', t, sh); drawHand(ctx, 'R', t, sh); }
  // a slow red tint once the master alarm is on (steady, never flashing)
  ctx.restore();
  const red = 0.07 * seg(t, ALARM_AT, ALARM_AT + 1.5);
  if (red > 0) { ctx.fillStyle = `rgba(255,40,30,${red})`; ctx.fillRect(0, 0, 1080, 1920); }
  if (!opts.noText) { title(ctx, t); subtitle(ctx, t); }
}

// checkpoint stills: name -> [t, options]
export const STILLS = {
  '1-panel-at-rest': [3.2, { still: true, noText: true, noHands: false }],
  '2-first-frame-0.4s': [0.4, {}],
  '3-switch-closeup-pump-b': [10.72, { zoom: { x: 450, y: 1130, s: 2.1 }, noText: true }],
  '4-window-at-1.6s': [1.6, { zoom: { x: 540, y: 330, s: 2.0 }, noText: true, still: true }],
  '5-window-at-9s': [9.0, { zoom: { x: 540, y: 330, s: 2.0 }, noText: true, still: true }],
  '6-window-at-20s': [20.0, { zoom: { x: 540, y: 330, s: 2.0 }, noText: true, still: true }],
  '7-climb-12s': [12.0, {}],
  '8-warning-16.3s': [16.3, {}],
  '9-master-alarm-19.3s': [19.3, {}],
  '10-abort-guard-21.2s': [21.2, {}],
  '11-end-card': [28.5, {}],
};
