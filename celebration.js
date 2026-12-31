/**
 * Tiny's midnight show. Simulation is driven by the existing sky's frame clock;
 * cues follow the actual rocket launch/burst, not wall-clock timers.
 */
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const colors = ['#ffd15d', '#ff9aab', '#75efd3', '#9ed3ff', '#bd9cff', '#fff1bc'];
const gold = ['#ffd36c', '#ffb42c', '#ffe5a4', '#fff5cf'];

// Render each glyph, preserving counters (the hollow part of zero) and spacing.
// Normalized points make the whole number responsive without re-sampling on resize.
export function digitMask(digit, count) {
  const c = document.createElement('canvas');
  c.width = 88; c.height = 112;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];
  ctx.font = '900 104px Arial, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(digit, 44, 59);
  const data = ctx.getImageData(0, 0, c.width, c.height).data;
  const pixels = [];
  let left = 88, right = 0, top = 112, bottom = 0;
  for (let y = 1; y < c.height - 1; y++) {
    for (let x = 1; x < c.width - 1; x++) {
      if (data[(y * c.width + x) * 4 + 3] < 155) continue;
      pixels.push([x, y]); left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  if (!pixels.length) return [];
  const stride = pixels.length / count;
  return Array.from({ length: count }, (_, i) => {
    const [x, y] = pixels[Math.min(pixels.length - 1, Math.floor((i + Math.random()) * stride))];
    return [(x - (left + right) / 2 + rand(-.9, .9)) / (bottom - top),
      (y - (top + bottom) / 2 + rand(-.9, .9)) / (bottom - top)];
  });
}

const shells = [
  // Four golden rockets expand into the individual digits.
  ...Array.from('2027', (digit, i) => ({ time: .08 + i * .12, kind: 'digit', digit, index: i, color: colors[0], duration: .86 })),
  // The next salvo frames the lettering, then develops into a multi-color finale.
  { time: 1.55, x: .15, y: .27, color: colors[1], accent: colors[5], style: 'chrysanthemum', duration: .78 },
  { time: 1.94, x: .85, y: .27, color: colors[2], accent: colors[0], style: 'ring', duration: .88 },
  { time: 2.62, x: .26, y: .1, color: colors[4], accent: colors[3], style: 'peony', duration: .76 },
  { time: 2.94, x: .76, y: .13, color: colors[0], accent: colors[5], style: 'willow', duration: .95 },
  { time: 3.60, x: .1, y: .43, color: colors[3], accent: colors[2], style: 'ring', duration: .7 },
  { time: 3.90, x: .9, y: .43, color: colors[1], accent: colors[4], style: 'chrysanthemum', duration: .72 },
  { time: 4.60, x: .20, y: .20, color: colors[0], accent: colors[5], style: 'willow', duration: .82 },
  { time: 4.85, x: .50, y: .13, color: colors[2], accent: colors[3], style: 'peony', duration: .88 },
  { time: 5.02, x: .80, y: .21, color: colors[4], accent: colors[1], style: 'chrysanthemum', duration: .78 },
  { time: 5.65, x: .32, y: .27, color: colors[1], accent: colors[5], style: 'ring', duration: .7 },
  { time: 5.85, x: .68, y: .24, color: colors[3], accent: colors[2], style: 'willow', duration: .78 },
  { time: 6.40, x: .50, y: .15, color: colors[0], accent: colors[5], style: 'chrysanthemum', duration: .9, finale: true },
];

export class CelebrationShow {
  constructor({ lite = false, cue = () => {} } = {}) {
    this.lite = lite;
    this.cue = cue;
    this.age = 0;
    this.next = 0;
    this.rockets = [];
    this.digits = [];
    this.sparks = [];
    this.flashes = [];
    this.schedule = shells.filter((shell, i) => !lite || ![6, 9, 13].includes(i));
  }

  // The number stays in the upper sky, above the greeting and existing actors.
  layout(w, h) {
    const size = Math.min(w * .235, h * .137, 102);
    return { w, h, size, spacing: size * .80, y: Math.max(size * .57 + 20, h * .13) };
  }

  center(shell, layout) {
    const { w, h, spacing, y } = layout;
    return shell.kind === 'digit'
      ? [(w * .5 + (shell.index - 1.5) * spacing) / w, y / h]
      : [shell.x, shell.y];
  }

  position(shell, phase, layout) {
    const [x, y] = this.center(shell, layout);
    const sx = clamp(x + (shell.index % 2 ? .045 : -.045), .06, .94);
    const p = clamp(phase, 0, 1);
    return [
      layout.w * (sx + (x - sx) * p) + Math.sin(p * TAU) * 2.2,
      layout.h * (.82 + (y - .82) * (1 - (1 - p) ** 1.7)),
    ];
  }

  emit(name, x, amount = 1) {
    // Audio may be denied/muted; it must never stop a visual frame.
    try { this.cue(name, clamp(x * 2 - 1, -.9, .9), amount); } catch {}
  }

  launch(shell, layout) {
    this.rockets.push({ shell, age: 0 });
    const [x] = this.center(shell, layout);
    this.emit('launch', x, shell.kind === 'digit' ? .47 : .72);
  }

  burst(shell, layout) {
    const [x, y] = this.center(shell, layout);
    const digit = shell.kind === 'digit';
    this.flashes.push({ x, y, color: shell.color, age: 0, size: digit ? .042 : .09, life: .25 });
    // Four near-simultaneous digits are quieter than the finale, and are equally audible.
    this.emit('boom', x, digit ? .46 : shell.finale ? 1.0 : .78);
    if (digit) {
      // Each rocket expands from its own center into hundreds of points.
      this.digits.push({ shell, age: 0, points: digitMask(shell.digit, this.lite ? 170 : 280).map(([tx, ty], i) => ({
        tx, ty, color: gold[i % gold.length], size: rand(.9, 1.85), phase: rand(0, TAU),
        delay: rand(0, .13), driftX: rand(-.12, .12), driftY: rand(.04, .48),
      })) });
      return;
    }
    if (shell.style === 'willow' || shell.finale) this.emit('crackle', x, .58);
    const count = this.lite ? 62 : shell.finale ? 154 : 104;
    const rot = rand(0, TAU);
    for (let i = 0; i < count; i++) {
      const a = rot + TAU * i / count + rand(-.026, .026);
      const inner = shell.style === 'peony' && i % 4 === 0;
      const ring = shell.style === 'ring';
      const speed = (ring ? rand(.92, 1.02) : inner ? rand(.34, .55) : rand(.68, 1.12))
        * (shell.finale ? .51 : .37);
      const willow = shell.style === 'willow';
      this.sparks.push({ x, y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed * (ring ? .86 : 1),
        age: 0, life: willow ? rand(1.9, 2.8) : rand(1.4, 2.35), drag: willow ? 1.45 : 1.7,
        gravity: willow ? .14 : .11, color: inner ? shell.accent : i % 7 === 0 ? colors[5] : shell.color,
        tip: shell.accent, size: rand(.75, 1.7), phase: rand(0, TAU), willow });
    }
  }

  trajectory(s, t, layout) {
    const u = Math.min(layout.w, layout.h);
    const d = s.drag;
    const k = (1 - Math.exp(-d * Math.max(0, t))) / d;
    return [s.x * layout.w + s.vx * k * u,
      s.y * layout.h + (s.vy * k + s.gravity / d * (t - k)) * u];
  }

  // Draw a small bright core and halo, rather than expensive per-particle shadows.
  dot(ctx, x, y, size, color, alpha, halo = false) {
    if (alpha < .02) return;
    if (halo) {
      ctx.globalAlpha = alpha * .13; ctx.fillStyle = color;
      ctx.fillRect(x - size * 1.55, y - size * 1.55, size * 3.1, size * 3.1);
    }
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color; ctx.fillRect(x - size / 2, y - size / 2, size, size);
  }

  draw(ctx, dt, w, h) {
    this.age += dt;
    const layout = this.layout(w, h);
    while (this.next < this.schedule.length && this.schedule[this.next].time <= this.age) {
      this.launch(this.schedule[this.next++], layout);
    }
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    this.rockets = this.rockets.filter(r => {
      r.age += dt;
      const phase = r.age / r.shell.duration;
      if (phase >= 1) { this.burst(r.shell, layout); return false; }
      const [x, y] = this.position(r.shell, phase, layout);
      const [tx, ty] = this.position(r.shell, Math.max(0, phase - .12), layout);
      const tail = ctx.createLinearGradient(tx, ty, x, y);
      tail.addColorStop(0, '#ffffff00'); tail.addColorStop(.55, r.shell.color + '9c'); tail.addColorStop(1, '#fffbe5');
      ctx.strokeStyle = tail; ctx.lineWidth = 2; ctx.globalAlpha = .94;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
      this.dot(ctx, x, y, 3.0, '#fff7d2', .9, true);
      return true;
    });
    this.flashes = this.flashes.filter(f => {
      f.age += dt;
      if (f.age > f.life) return false;
      const p = f.age / f.life, x = f.x * w, y = f.y * h;
      const radius = (f.size * Math.min(w, h)) * (.5 + p);
      if (radius < 1) return true;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, '#fff7d9'); glow.addColorStop(.24, f.color + 'a0'); glow.addColorStop(1, f.color + '00');
      ctx.globalAlpha = .65 * (1 - p) ** 2; ctx.fillStyle = glow; ctx.fillRect(x-radius, y-radius, radius*2, radius*2);
      return true;
    });
    this.sparks = this.sparks.filter(s => {
      s.age += dt; if (s.age >= s.life) return false;
      const p = s.age / s.life;
      const [x, y] = this.trajectory(s, s.age, layout);
      const [tx, ty] = this.trajectory(s, Math.max(0, s.age - (s.willow ? .19 : .145)), layout);
      const [mx, my] = this.trajectory(s, Math.max(0, s.age - .06), layout);
      const twinkle = p > .43 ? .65 + .35 * Math.sin(s.age * 34 + s.phase) : 1;
      const alpha = (1 - p) ** .9 * twinkle;
      const stroke = p > .68 ? s.tip : s.color;
      ctx.strokeStyle = stroke; ctx.globalAlpha = alpha * .74;
      ctx.lineWidth = Math.max(.65, s.size * (1 - p * .48));
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(mx, my, x, y); ctx.stroke();
      this.dot(ctx, x, y, s.size * (1.2 - p * .38), p < .24 ? '#fffce6' : stroke, alpha, !this.lite && p < .36);
      return true;
    });
    this.digits = this.digits.filter(d => {
      d.age += dt; if (d.age > 3.25) return false;
      const [nx, ny] = this.center(d.shell, layout);
      const cx = nx * w, cy = ny * h;
      for (const p of d.points) {
        const t = d.age - p.delay;
        if (t < 0) continue;
        const expansion = 1 - (1 - clamp(t / .64, 0, 1)) ** 2.7;
        const fall = Math.max(0, t - 1.55);
        const tremble = .8 * Math.sin(t * 9 + p.phase);
        const x = cx + (p.tx * expansion + p.driftX * fall) * layout.size + tremble;
        const y = cy + (p.ty * expansion + p.driftY * fall ** 1.7) * layout.size + tremble;
        const fade = Math.max(0, 1 - fall / 1.55);
        const shimmer = .60 + .40 * Math.sin(t * 22 + p.phase);
        const alpha = fade * (.52 + shimmer * .48);
        this.dot(ctx, x, y, p.size * (this.lite ? 1.08 : 1.12), p.color, alpha, shimmer > .8);
      }
      return true;
    });
    ctx.restore();
    return this.next < this.schedule.length || !!(this.rockets.length || this.sparks.length || this.flashes.length || this.digits.length);
  }
}
