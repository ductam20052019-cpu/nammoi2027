import { CelebrationShow } from './celebration.js?v=2027-fireworks-1';

const TAU = Math.PI * 2;
const random = (min, max) => min + Math.random() * (max - min);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function makeGlowSprite(color, coreWhite = false) {
  const size = 64;
  const sprite = document.createElement('canvas');
  sprite.width = size;
  sprite.height = size;
  const ctx = sprite.getContext('2d');
  if (!ctx) return null;
  const half = size / 2;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  if (coreWhite) {
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.18, color);
  } else {
    grad.addColorStop(0, color);
  }
  grad.addColorStop(0.45, `${color}66`);
  grad.addColorStop(0.78, `${color}18`);
  grad.addColorStop(1, `${color}00`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return sprite;
}

function normalizeHex(color) {
  if (typeof color !== 'string') return '#fff7e8';
  const trimmed = color.trim();
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) return trimmed;
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
    return `#${trimmed[1]}${trimmed[1]}${trimmed[2]}${trimmed[2]}${trimmed[3]}${trimmed[3]}`;
  }
  return '#fff7e8';
}

export class NightEffects {
  constructor(canvas, reduced, palette) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.reduced = reduced;
    this.lite = matchMedia('(pointer: coarse)').matches || navigator.hardwareConcurrency <= 4;
    this.palette = [
      normalizeHex(palette.gold),
      normalizeHex(palette.pink),
      '#b79df9',
      '#a7daff',
      normalizeHex(palette.cream),
    ];
    this.festiveColors = [
      '#ff6f9c',
      '#ff92df',
      '#5ef2e4',
      '#7bf7a8',
      '#79c4ff',
      '#ffa057',
      '#ffd866',
      '#ff7b72',
      normalizeHex(palette.cream),
    ];
    this.patterns = ['starburst', 'heart', 'circular', 'sparkle'];
    this.patternCursor = 0;
    this.glows = new Map();
    for (const hex of new Set([...this.palette, ...this.festiveColors, '#ffbe73'])) {
      this.glows.set(hex, makeGlowSprite(hex, false));
      this.glows.set(`${hex}:core`, makeGlowSprite(hex, true));
    }

    this.stars = Array.from({ length: this.lite ? 56 : 114 }, (_, i) => {
      const hero = i % (this.lite ? 8 : 7) === 0;
      return {
        x: Math.random(),
        y: Math.random(),
        phase: random(0, TAU),
        speed: random(0.85, 1.75),
        size: hero ? random(1.25, 1.85) : random(0.45, 1.3),
        light: hero ? random(0.58, 0.94) : random(0.22, 0.76),
        color: hero ? this.palette[i % 2 === 0 ? 0 : 3] : this.palette[4],
        hero,
      };
    });

    this.bits = [];
    this.rockets = [];
    this.bursts = [];
    this.lanterns = [];
    this.frame = 0;
    this.last = 0;
    this.clock = 0;
    this.nextMeteor = 2.6;
    this.meteor = null;
    this.trail = null;
    this.morph = null;
    this.shellIndex = 0;
    this.celebrationShow = null;
    this.w = 0;
    this.h = 0;

    this.frameLoop = this.frameLoop.bind(this);
    this.resize = this.resize.bind(this);
    this.sync = this.sync.bind(this);
    if (!this.context) return;

    const observer = new ResizeObserver(this.resize);
    observer.observe(canvas);
    document.addEventListener('visibilitychange', this.sync);
    if (reduced.addEventListener) reduced.addEventListener('change', this.sync);
    else reduced.addListener(this.sync);
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h || (this.w === w && this.h === h)) return;
    const oldWidth = this.w || w;
    const oldHeight = this.h || h;
    this.w = w;
    this.h = h;
    const dpr = Math.min(devicePixelRatio || 1, this.lite ? 1.2 : 1.65, Math.sqrt(1_500_000 / (w * h)));
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.context.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);

    if (this.morph) {
      const sx = w / oldWidth;
      const sy = h / oldHeight;
      for (const p of this.morph.points) {
        p.x *= sx;
        p.tx *= sx;
        p.y *= sy;
        p.ty *= sy;
      }
    }
    this.sync();
  }

  sync() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.last = 0;
    if (document.hidden || !this.context) return;
    if (this.reduced.matches) {
      this.clearScene();
      this.draw(0);
      return;
    }
    this.frame = requestAnimationFrame(this.frameLoop);
  }

  clearScene(keepMorph = false) {
    this.celebrationShow = null;
    this.bits.length = 0;
    this.rockets.length = 0;
    this.bursts.length = 0;
    this.lanterns.length = 0;
    this.trail = null;
    this.meteor = null;
    if (!keepMorph) this.morph = null;
  }

  relative(x, y) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: x - rect.left, y: y - rect.top };
  }

  pointFor(element) {
    const rect = element.getBoundingClientRect();
    return this.relative(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  textBox(element) {
    const range = document.createRange();
    range.selectNodeContents(element);
    const textRect = range.getBoundingClientRect();
    return textRect.width > 0 && textRect.height > 0 ? textRect : element.getBoundingClientRect();
  }

  drawGlow(ctx, color, x, y, radius, alpha, core = false) {
    if (alpha <= 0.004 || radius <= 0.5) return;
    const key = core ? `${color}:core` : color;
    const sprite = this.glows.get(key) || this.glows.get(this.palette[0]);
    if (!sprite) return;
    ctx.globalAlpha = alpha;
    ctx.drawImage(sprite, x - radius, y - radius, radius * 2, radius * 2);
  }

  sparks(x, y, amount = 10, power = 1) {
    if (this.reduced.matches || !this.context) return;
    for (let i = 0; i < amount; i++) {
      const angle = random(0, TAU);
      const speed = random(34, 158) * power;
      this.bits.push({
        x, y,
        px: x, py: y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 26,
        drag: 1.9,
        gravity: 88,
        life: random(0.32, 0.92),
        age: 0,
        color: this.palette[i % 5],
        size: random(0.85, 2.35),
        kind: 'spark',
      });
    }
  }

  yearPoints(element, numeral) {
    const scratch = document.createElement('canvas');
    const textRect = this.textBox(element);
    const canvasRect = this.canvas.getBoundingClientRect();
    const style = getComputedStyle(element);
    const size = parseFloat(style.fontSize);
    if (!size || !this.w || !this.h) return [];
    const spacing = parseFloat(style.letterSpacing) || 0;
    scratch.width = Math.max(32, Math.ceil(size * 3.6));
    scratch.height = Math.max(32, Math.ceil(size * 1.85));
    const ctx = scratch.getContext('2d', { willReadFrequently: true });
    if (!ctx) return [];

    ctx.font = `${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'alphabetic';
    const drawBaselineY = Math.ceil(size * 1.16);

    let metrics;
    if ('letterSpacing' in ctx) {
      ctx.letterSpacing = style.letterSpacing;
      metrics = ctx.measureText(numeral);
      const measuredW = metrics.width;
      const trimmedW = measuredW - spacing;
      const effectiveW = Math.abs(measuredW - textRect.width) <= Math.abs(trimmedW - textRect.width)
        ? measuredW
        : trimmedW;
      ctx.fillText(numeral, (scratch.width - effectiveW) / 2, drawBaselineY);
    } else {
      metrics = ctx.measureText(numeral);
      let manualW = spacing * (numeral.length - 1);
      for (const digit of numeral) manualW += ctx.measureText(digit).width;
      const withTrailing = manualW + spacing;
      const effectiveW = Math.abs(withTrailing - textRect.width) < Math.abs(manualW - textRect.width)
        ? withTrailing
        : manualW;
      let nextX = (scratch.width - effectiveW) / 2;
      for (const digit of numeral) {
        ctx.fillText(digit, nextX, drawBaselineY);
        nextX += ctx.measureText(digit).width + spacing;
      }
    }

    const domCenterX = textRect.left + textRect.width / 2 - canvasRect.left;
    let domBaselineY;
    if (
      metrics.fontBoundingBoxAscent !== undefined &&
      metrics.fontBoundingBoxDescent !== undefined &&
      metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent > 0
    ) {
      const fontBoxH = metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent;
      domBaselineY = (textRect.top - canvasRect.top) + textRect.height * (metrics.fontBoundingBoxAscent / fontBoxH);
    } else {
      const ascent = metrics.actualBoundingBoxAscent || size * 0.78;
      const descent = metrics.actualBoundingBoxDescent || size * 0.18;
      domBaselineY = (textRect.top + textRect.height / 2 - canvasRect.top) + (ascent - descent) / 2;
    }

    const sw = scratch.width;
    const sh = scratch.height;
    const { data } = ctx.getImageData(0, 0, sw, sh);
    const points = [];
    const target = this.lite ? 610 : 2100;
    let totalWeight = 0;

    for (let y = 1; y < sh - 1; y += 1) {
      const row = y * sw;
      for (let x = 1; x < sw - 1; x += 1) {
        const a = data[(row + x) * 4 + 3];
        if (a < 120) continue;
        const edge =
          data[(row + x - 1) * 4 + 3] < 120 ||
          data[(row + x + 1) * 4 + 3] < 120 ||
          data[(row - sw + x) * 4 + 3] < 120 ||
          data[(row + sw + x) * 4 + 3] < 120;
        const weight = edge ? 3 : 1;
        const point = {
          x: domCenterX + (x - sw / 2),
          y: domBaselineY + (y - drawBaselineY),
          edge,
        };
        for (let k = 0; k < weight; k++) {
          totalWeight++;
          if (points.length < target) {
            if (k === 0) points.push(point);
          } else if (k === 0 || Math.random() < 0.55) {
            const slot = Math.floor(Math.random() * totalWeight);
            if (slot < target) points[slot] = point;
          }
        }
      }
    }

    const band = Math.max(4, size * 0.075);
    points.sort((a, b) => {
      const ba = Math.floor((a.x - domCenterX) / band);
      const bb = Math.floor((b.x - domCenterX) / band);
      return ba !== bb ? ba - bb : a.y - b.y;
    });
    return points;
  }

  dissolve(element) {
    if (this.reduced.matches || !this.context) return;
    const raw = this.yearPoints(element, '2026');
    if (!raw.length) return;
    let minX = Infinity, maxX = -Infinity;
    for (const p of raw) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
    }
    const span = Math.max(1, maxX - minX);
    const points = raw.map((p, i) => {
      const normX = (p.x - minX) / span;
      const angle = random(-Math.PI * 0.92, -Math.PI * 0.08) + (normX - 0.5) * 0.85;
      const radius = random(0.16, 0.52) * Math.min(this.w, this.h);
      return {
        x: p.x,
        y: p.y,
        tx: p.x + Math.cos(angle) * radius + (normX - 0.5) * this.w * 0.36,
        ty: p.y + Math.sin(angle) * radius - random(28, this.h * 0.28),
        delay: normX * 0.24 + random(0, 0.14),
        swirl: random(-1.15, 1.15),
        phase: random(0, TAU),
        edge: p.edge,
        size: p.edge ? random(1.05, 2.05) : random(0.65, 1.65),
        color: p.edge ? this.palette[i % 2 === 0 ? 0 : 4] : this.palette[i % 5],
      };
    });
    this.morph = { points, age: 0 };
  }

  confettiBurst(x, y, amount = 42) {
    if (this.reduced.matches || !this.context) return;
    const colors = ['#ffd97d', '#ff94c2', '#8ef7d4', '#9ad8ff', '#cbb2ff', '#fff7e8'];
    const total = this.lite ? Math.round(amount * 0.65) : amount;
    for (let i = 0; i < total; i++) {
      const spread = random(-Math.PI * 0.88, -Math.PI * 0.12);
      const speed = random(115, 340);
      this.bits.push({
        x: x + random(-18, 18),
        y: y + random(-14, 10),
        vx: Math.cos(spread) * speed + random(-36, 36),
        vy: Math.sin(spread) * speed - random(20, 75),
        drag: 1.15,
        gravity: 135,
        life: random(1.45, 2.75),
        age: random(-0.06, 0),
        color: colors[i % colors.length],
        size: random(2.4, 4.6),
        spin: random(-9.5, 9.5),
        wobble: random(0, TAU),
        kind: 'confetti',
      });
    }
  }

  midnightFireworks(cue) {
    if (this.reduced.matches || !this.context || document.hidden) return false;
    this.celebrationShow = new CelebrationShow({ lite: this.lite, cue });
    return true;
  }

  nextPattern(preferred) {
    if (preferred) return preferred;
    const pick = this.patterns[this.patternCursor % this.patterns.length];
    this.patternCursor++;
    return pick;
  }

  pickFestivePair(pattern) {
    if (pattern === 'heart') {
      const hearts = [
        ['#ff6f9c', '#ffd866'],
        ['#ff92df', '#fff7e8'],
        ['#ff7b72', '#ff92df'],
      ];
      return hearts[Math.floor(Math.random() * hearts.length)];
    }
    const pool = this.festiveColors;
    const mainIdx = Math.floor(Math.random() * (pool.length - 1));
    const accentIdx = (mainIdx + 2 + Math.floor(Math.random() * 4)) % (pool.length - 1);
    return [pool[mainIdx], pool[accentIdx]];
  }

  launchAt(px, py, options = {}) {
    if (this.reduced.matches || !this.context || !this.w || !this.h) return false;
    const maxRockets = this.lite ? 14 : 26;
    if (this.rockets.length >= maxRockets) this.rockets.shift();

    const targetX = options.exactTarget ? clamp(px / this.w, 0, 1) : clamp(px / this.w, 0.04, 0.96);
    const targetY = options.exactTarget ? clamp(py / this.h, 0, 1) : clamp(py / this.h, 0.06, 0.88);
    const pattern = this.nextPattern(options.pattern);
    const [color, accent] = this.pickFestivePair(pattern);
    const startX = clamp(targetX + random(-0.14, 0.14), 0.05, 0.95);
    const startY = clamp(Math.max(targetY + random(0.28, 0.44), 0.78), 0.76, 0.96);
    const distance = Math.hypot(targetX - startX, targetY - startY);
    const duration = clamp(0.34 + distance * 0.42 + random(-0.04, 0.06), 0.32, 0.68);
    const delay = options.delay ?? 0;

    if (!delay) this.sparks(px, py, this.lite ? 5 : 8, 0.55);

    const pan = clamp(targetX * 2 - 1, -0.9, 0.9);
    if (!delay) {
      try { options.cue?.('launch', pan, 0.38); } catch {}
    }

    this.rockets.push({
      x: targetX,
      y: targetY,
      sx: startX,
      sy: startY,
      px: startX * this.w,
      py: startY * this.h,
      delay,
      duration,
      age: 0,
      sparkTimer: 0,
      color,
      accent,
      pattern,
      sizeScale: options.sizeScale ?? random(0.86, 1.26),
      curve: random(-24, 24),
      cue: options.cue || null,
      launchCued: !delay,
      grand: true,
      interactive: true,
    });
    return true;
  }

  launchSalvo(cue) {
    if (this.reduced.matches || !this.context || !this.w || !this.h) return 0;
    const count = this.lite ? 4 : 5;
    const batchPatterns = ['starburst', 'heart', 'circular', 'sparkle', this.nextPattern()];
    for (let i = 0; i < count; i++) {
      const slotMin = 0.12 + (i / count) * 0.72;
      const slotMax = slotMin + 0.72 / count;
      const px = clamp(random(slotMin, slotMax), 0.10, 0.90) * this.w;
      const py = random(0.13, 0.45) * this.h;
      this.launchAt(px, py, {
        delay: i * random(0.09, 0.14),
        pattern: batchPatterns[i % batchPatterns.length],
        sizeScale: random(0.92, 1.28),
        cue,
      });
    }
    return count;
  }

  fireworks(grand = false) {
    if (this.reduced.matches || !this.context) return;
    const positions = grand
      ? [[0.17, 0.28], [0.83, 0.26], [0.50, 0.14], [0.22, 0.41], [0.78, 0.39], [0.89, 0.17], [0.11, 0.18]]
      : [[0.21, 0.26], [0.79, 0.28], [0.52, 0.15]];
    positions.forEach(([x, y], i) => {
      const centerShot = x > 0.36 && x < 0.64;
      const side = i % 2 === 0 ? -1 : 1;
      const startX = centerShot
        ? clamp(x + side * random(0.16, 0.23), 0.12, 0.88)
        : clamp(x + random(-0.055, 0.055), 0.07, 0.93);
      const startY = random(0.73, 0.82);
      this.rockets.push({
        x,
        y,
        sx: startX,
        sy: startY,
        px: startX * this.w,
        py: startY * this.h,
        delay: i * (grand ? 0.28 : 0.62),
        duration: random(0.58, 0.72),
        age: 0,
        sparkTimer: 0,
        color: this.palette[i % 4],
        accent: this.palette[(i + 2) % 5],
        style: (this.shellIndex++) % 3,
        grand,
      });
    });
    if (!grand) return;
    for (let i = 0; i < (this.lite ? 38 : 84); i++) {
      this.bits.push({
        x: random(0.05, 0.95) * this.w,
        y: random(0.02, 0.26) * this.h,
        vx: random(-34, 34),
        vy: random(-28, 54),
        drag: 0.48,
        gravity: 36,
        life: random(2.3, 3.8),
        age: random(-0.55, -0.05),
        color: this.palette[i % 5],
        size: random(1.9, 3.8),
        spin: random(-6.5, 6.5),
        wobble: random(0, TAU),
        kind: 'confetti',
      });
    }
    this.nextMeteor = Math.min(this.nextMeteor, this.clock + 0.85);
  }

  burst(rocket) {
    const x = rocket.x * this.w;
    const y = rocket.y * this.h;
    const baseScale = clamp(Math.min(this.w, this.h) / 540, 0.64, 1.24)
      * (rocket.grand ? 1.14 : 0.98)
      * (rocket.sizeScale || 1);
    const pattern = rocket.pattern || null;
    const pan = clamp(rocket.x * 2 - 1, -0.9, 0.9);

    if (rocket.cue) {
      try {
        rocket.cue('boom', pan, 0.56);
        if (pattern === 'sparkle' || pattern === 'starburst') {
          rocket.cue('crackle', pan, 0.40);
        }
      } catch {}
    }

    this.bursts.push({
      x,
      y,
      age: 0,
      life: rocket.grand ? 0.84 : 0.66,
      color: rocket.color,
      accent: rocket.accent,
      scale: baseScale,
    });

    if (pattern === 'heart') {
      const count = this.lite ? 44 : 82;
      const tilt = random(-0.24, 0.24);
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);
      for (let i = 0; i < count; i++) {
        const t = (i / count) * TAU;
        const rawX = Math.pow(Math.sin(t), 3);
        const rawY = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 16;
        const rx = rawX * cosT - rawY * sinT;
        const ry = rawX * sinT + rawY * cosT;
        const ringMul = i % 5 === 0 ? 0.56 : random(0.95, 1.04);
        const speed = 215 * baseScale * ringMul;
        const color = i % 5 === 0 ? rocket.accent : i % 8 === 0 ? this.palette[4] : rocket.color;
        this.bits.push({
          x, y, px: x, py: y, ox: x, oy: y,
          vx: rx * speed,
          vy: ry * speed,
          drag: 2.35,
          gravity: 52,
          life: random(1.18, 1.85),
          age: 0,
          color,
          tipColor: rocket.accent,
          size: random(1.25, 2.35),
          trailMul: 1.38,
          strobe: i % 3 === 0,
          reflect: i % 2 === 0,
          phase: random(0, TAU),
          kind: 'firework',
        });
      }
      return;
    }

    if (pattern === 'starburst') {
      const count = this.lite ? 46 : 88;
      const points = Math.random() < 0.5 ? 5 : 6;
      const rot = random(0, TAU);
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU;
        const spike = 0.44 + 0.64 * Math.pow(Math.abs(Math.cos(points * a * 0.5)), 1.6);
        const angle = a + rot + random(-0.025, 0.025);
        const inner = i % 4 === 0;
        const speed = (inner ? 130 : 248 * spike) * baseScale * random(0.94, 1.06);
        const color = inner ? rocket.accent : spike > 0.88 ? this.palette[4] : rocket.color;
        this.bits.push({
          x, y, px: x, py: y, ox: x, oy: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          drag: 2.25,
          gravity: 64,
          life: random(1.1, 1.82),
          age: 0,
          color,
          tipColor: rocket.accent,
          size: random(1.1, 2.3),
          trailMul: 1.5,
          strobe: true,
          reflect: i % 2 === 0,
          phase: random(0, TAU),
          kind: 'firework',
        });
      }
      return;
    }

    if (pattern === 'circular') {
      const outerCount = this.lite ? 34 : 62;
      const innerCount = this.lite ? 16 : 28;
      const rot = random(0, TAU);
      for (let i = 0; i < outerCount + innerCount; i++) {
        const isInner = i >= outerCount;
        const idx = isInner ? i - outerCount : i;
        const total = isInner ? innerCount : outerCount;
        const angle = rot + (idx / total) * TAU + random(-0.02, 0.02);
        const speed = (isInner ? 128 : 228) * baseScale * random(0.96, 1.04);
        const color = isInner ? rocket.accent : idx % 6 === 0 ? this.palette[4] : rocket.color;
        this.bits.push({
          x, y, px: x, py: y, ox: x, oy: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          drag: 2.35,
          gravity: 58,
          life: isInner ? random(0.95, 1.45) : random(1.18, 1.85),
          age: 0,
          color,
          tipColor: isInner ? this.palette[4] : rocket.accent,
          size: random(1.15, 2.25),
          trailMul: 1.35,
          strobe: idx % 2 === 0,
          reflect: i % 2 === 0,
          phase: random(0, TAU),
          kind: 'firework',
        });
      }
      return;
    }

    const count = this.lite ? 40 : 82;
    const style = pattern === 'sparkle' ? 0 : rocket.style;
    const goldenAngle = 2.39996323;
    const rotOffset = random(0, TAU);
    for (let i = 0; i < count; i++) {
      const inner = style === 1 && i % 4 === 0;
      const willow = style === 0;
      const strobe = (style === 2 || pattern === 'sparkle') && i % 2 === 0;
      const u = 1 - (2 * (i + 0.5)) / count;
      const sphereR = Math.sqrt(Math.max(0.04, 1 - u * u));
      const baseAngle = i * goldenAngle + rotOffset + random(-0.06, 0.06);
      const radial = inner
        ? sphereR * random(0.42, 0.56)
        : (0.28 + 0.72 * sphereR) * random(0.88, 1.08);
      const speed = (willow ? 248 : 225) * radial * baseScale;
      const depth = 0.78 + 0.3 * Math.abs(u);
      const color = inner
        ? this.palette[4]
        : i % 5 === 0
          ? this.palette[4]
          : i % 3 === 0
            ? rocket.accent
            : rocket.color;

      this.bits.push({
        x, y,
        px: x, py: y,
        ox: x, oy: y,
        vx: Math.cos(baseAngle) * speed,
        vy: Math.sin(baseAngle) * speed,
        drag: willow ? 1.95 : 2.45,
        gravity: willow ? 84 : 70,
        life: willow ? random(1.38, 2.25) : inner ? random(0.82, 1.28) : random(1.0, 1.88),
        age: 0,
        color,
        tipColor: willow ? rocket.accent : this.palette[4],
        size: (willow ? random(1.1, 2.25) : random(0.95, 2.2)) * depth,
        trailMul: pattern === 'sparkle' ? 1.9 : willow ? 1.65 : 1.2,
        strobe,
        reflect: i % 2 === 0,
        phase: random(0, TAU),
        kind: 'firework',
      });
    }
  }

  planeTrail(element) {
    if (this.reduced.matches || !this.context) return;
    this.trail = { element, points: [], motes: [], age: 0, emitTimer: 0 };
  }

  lantern(element) {
    if (this.reduced.matches || !this.context) return;
    const point = this.pointFor(element);
    this.lanterns.push({
      ...point,
      age: 0,
      drift: random(-42, 46),
      phase: random(0, TAU),
      size: 9,
      glow: 0.84,
    });
  }

  restoreLanterns(count) {
    if (this.reduced.matches || !this.context) return;
    this.lanterns = Array.from({ length: Math.min(7, count) }, (_, i) => ({
      x: this.w * (0.15 + i * 0.115),
      y: this.h * (0.37 + (i % 3) * 0.055),
      age: 9 + i * 1.3,
      drift: (i % 2 ? 1 : -1) * 10,
      phase: i * 1.1,
      size: 5.4,
      glow: 0.56,
    }));
  }

  frameLoop(now) {
    this.frame = requestAnimationFrame(this.frameLoop);
    if (this.last && now - this.last < (this.lite ? 28 : 15)) return;
    const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0;
    this.last = now;
    this.clock += dt;
    this.draw(dt);
  }

  draw(dt) {
    const { context: ctx, w, h } = this;
    if (!w || !h) return;
    ctx.clearRect(0, 0, w, h);

    this.drawStars(ctx);
    if (this.reduced.matches) {
      ctx.globalAlpha = 1;
      return;
    }

    this.drawMeteor(ctx, dt);
    this.drawBursts(ctx, dt);
    this.drawRockets(ctx, dt);
    this.drawTrail(ctx, dt);
    this.drawMorph(ctx, dt);
    this.drawLanterns(ctx, dt);
    if (this.celebrationShow && !this.celebrationShow.draw(ctx, dt, w, h)) {
      this.celebrationShow = null;
    }

    const limit = this.lite ? 460 : 1100;
    if (this.bits.length > limit) this.bits.splice(0, this.bits.length - limit);
    let write = 0;
    for (let i = 0; i < this.bits.length; i++) {
      const p = this.bits[i];
      p.age += dt;
      if (p.age >= p.life) continue;
      if (p.age >= 0) this.drawParticle(ctx, p, dt);
      this.bits[write++] = p;
    }
    this.bits.length = write;
    ctx.globalAlpha = 1;
  }

  drawStars(ctx) {
    const { w, h, clock: t } = this;
    for (const s of this.stars) {
      const pulse = 0.68 + 0.32 * Math.sin(s.phase + t * s.speed);
      const alpha = s.light * pulse;
      const sx = s.x * w + Math.sin(t * 0.18 + s.phase) * s.size * 1.8;
      const sy = s.y * h * 0.74;
      if (s.hero && !this.reduced.matches) {
        this.drawGlow(ctx, s.color, sx, sy, s.size * 5.2, alpha * 0.32, false);
        if (pulse > 0.86) {
          ctx.strokeStyle = s.color;
          ctx.lineWidth = 0.7;
          ctx.globalAlpha = alpha * 0.55;
          const arm = s.size * 3.1;
          ctx.beginPath();
          ctx.moveTo(sx - arm, sy);
          ctx.lineTo(sx + arm, sy);
          ctx.moveTo(sx, sy - arm);
          ctx.lineTo(sx, sy + arm);
          ctx.stroke();
        }
      }
      ctx.fillStyle = s.color;
      ctx.globalAlpha = alpha;
      ctx.fillRect(sx - s.size * 0.5, sy - s.size * 0.5, s.size, s.size);
    }
    ctx.globalAlpha = 1;
  }

  drawRockets(ctx, dt) {
    const { w, h } = this;
    const horizon = h * 0.70;
    let write = 0;
    for (let i = 0; i < this.rockets.length; i++) {
      const r = this.rockets[i];
      r.age += dt;
      const phase = (r.age - r.delay) / r.duration;
      if (phase < 0) {
        this.rockets[write++] = r;
        continue;
      }
      if (r.cue && !r.launchCued) {
        r.launchCued = true;
        try { r.cue('launch', clamp(r.x * 2 - 1, -0.9, 0.9), 0.34); } catch {}
      }
      if (phase >= 1) {
        this.burst(r);
        continue;
      }

      const ease = 1 - Math.pow(1 - phase, 2.2);
      const arc = (r.curve || 0) * Math.sin(phase * Math.PI);
      const wobble = Math.sin(phase * 11 + r.delay * 5) * 2.4 * (1 - phase);
      const x = (r.sx + (r.x - r.sx) * phase) * w + wobble + arc;
      const y = (r.sy + (r.y - r.sy) * ease) * h;
      const dx = x - r.px;
      const dy = y - r.py;
      const dist = Math.hypot(dx, dy) || 1;
      const tailLen = clamp(dist * 3.6, 20, 46);
      const tx = x - (dx / dist) * tailLen;
      const ty = y - (dy / dist) * tailLen;

      const grad = ctx.createLinearGradient(x, y, tx, ty);
      grad.addColorStop(0, this.palette[4]);
      grad.addColorStop(0.32, r.color);
      grad.addColorStop(1, `${r.color}00`);
      ctx.globalAlpha = 0.92 * (1 - phase * 0.18);
      ctx.strokeStyle = grad;
      ctx.lineWidth = r.grand ? 2.1 : 1.7;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(x, y);
      ctx.stroke();

      this.drawGlow(ctx, r.color, x, y, r.grand ? 13 : 10, 0.58, true);

      if (y < horizon) {
        const ry = horizon + (horizon - y) * 0.34;
        if (ry < h * 0.96) {
          ctx.fillStyle = r.color;
          ctx.globalAlpha = 0.22 * (1 - phase * 0.4);
          ctx.fillRect(x - 4 + Math.sin(this.clock * 7 + phase * 9) * 2, ry, 8, 1.4);
        }
      }

      r.sparkTimer += dt;
      if (r.sparkTimer > (this.lite ? 0.05 : 0.032)) {
        r.sparkTimer = 0;
        this.bits.push({
          x: x + random(-1.8, 1.8),
          y: y + random(0, 3),
          px: x, py: y,
          vx: random(-20, 20) - dx * 2,
          vy: random(14, 46),
          drag: 2.2,
          gravity: 55,
          life: random(0.24, 0.5),
          age: 0,
          color: r.interactive && Math.random() < 0.65 ? r.accent : r.color,
          size: random(0.9, 1.75),
          kind: 'spark',
        });
      }

      r.px = x;
      r.py = y;
      this.rockets[write++] = r;
    }
    this.rockets.length = write;
  }

  drawBursts(ctx, dt) {
    const { h } = this;
    const horizon = h * 0.70;
    let write = 0;
    for (let i = 0; i < this.bursts.length; i++) {
      const b = this.bursts[i];
      b.age += dt;
      if (b.age >= b.life) continue;
      const progress = b.age / b.life;

      const bloomRadius = (30 + Math.pow(progress, 0.6) * 150) * b.scale;
      const bloomAlpha = 0.36 * Math.pow(1 - progress, 1.6);
      this.drawGlow(ctx, b.color, b.x, b.y, bloomRadius, bloomAlpha, false);

      if (b.age < 0.24) {
        const flashProgress = b.age / 0.24;
        const flashRadius = (18 + flashProgress * 54) * b.scale;
        this.drawGlow(ctx, b.color, b.x, b.y, flashRadius, 0.9 * Math.pow(1 - flashProgress, 1.3), true);
      }

      if (b.y < horizon) {
        const ry = clamp(horizon + (horizon - b.y) * 0.35, horizon + 8, h * 0.96);
        const rx = bloomRadius * 0.95;
        const rySpread = bloomRadius * 0.4;
        const sprite = this.glows.get(b.color);
        if (sprite) {
          ctx.globalAlpha = bloomAlpha * 0.64;
          ctx.drawImage(sprite, b.x - rx, ry - rySpread, rx * 2, rySpread * 2);
        }
        ctx.fillStyle = b.color;
        for (let band = 0; band < 4; band++) {
          const wy = ry + (band - 1.5) * 6.5 + Math.sin(this.clock * 3.8 + band * 2.1) * 1.6;
          if (wy <= horizon || wy >= h * 0.98) continue;
          const bw = (38 - band * 7) * b.scale * (1 - progress * 0.35);
          ctx.globalAlpha = bloomAlpha * (0.46 - band * 0.09);
          ctx.fillRect(b.x - bw * 0.5 + Math.sin(this.clock * 5 + band) * 4.5, wy, bw, 1.35);
        }
      }

      this.bursts[write++] = b;
    }
    this.bursts.length = write;
  }

  drawParticle(ctx, p, dt) {
    const prev2X = p.ox ?? p.px ?? p.x;
    const prev2Y = p.oy ?? p.py ?? p.y;
    const prevX = p.px ?? p.x;
    const prevY = p.py ?? p.y;
    p.ox = prevX;
    p.oy = prevY;
    p.px = p.x;
    p.py = p.y;

    const damp = Math.exp(-(p.drag || 1.2) * dt);
    p.vx *= damp;
    p.vy = p.vy * damp + (p.gravity || 74) * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    const ratio = p.age / p.life;
    const alpha = Math.pow(1 - ratio, 0.95);

    if (p.kind === 'confetti') {
      const flutter = Math.sin(this.clock * 5.2 + (p.wobble || 0));
      p.x += flutter * 11 * dt;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.age * p.spin);
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 0.5, -p.size * 0.55, p.size * (0.55 + 0.45 * Math.abs(flutter)), p.size * 1.65);
      ctx.restore();
      return;
    }

    if (p.kind !== 'firework') {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
      return;
    }

    let twinkle = 1;
    if (p.strobe && ratio > 0.52) {
      twinkle = 0.25 + 0.75 * Math.max(0, Math.sin(this.clock * 34 + p.phase));
    } else if (ratio > 0.68) {
      twinkle = 0.55 + 0.45 * Math.sin(this.clock * 22 + p.phase);
    }

    const visAlpha = alpha * twinkle;
    if (visAlpha < 0.015) return;

    const tailX = p.x + (prev2X - p.x) * (1.75 * p.trailMul);
    const tailY = p.y + (prev2Y - p.y) * (1.75 * p.trailMul);
    const midX = p.x + (prevX - p.x) * (1.15 * p.trailMul);
    const midY = p.y + (prevY - p.y) * (1.15 * p.trailMul);

    ctx.strokeStyle = p.color;
    ctx.lineCap = 'round';
    ctx.lineWidth = Math.max(0.7, p.size * 0.72 * (1 - ratio * 0.45));
    ctx.globalAlpha = visAlpha * 0.78;
    ctx.beginPath();
    ctx.moveTo(tailX, tailY);
    ctx.quadraticCurveTo(midX, midY, p.x, p.y);
    ctx.stroke();

    const hotCore = ratio < 0.34;
    ctx.fillStyle = hotCore ? this.palette[4] : (ratio > 0.68 ? p.tipColor : p.color);
    ctx.globalAlpha = Math.min(1, visAlpha * 1.12);
    const headSize = p.size * (hotCore ? 1.18 : 0.92);
    ctx.fillRect(p.x - headSize * 0.5, p.y - headSize * 0.5, headSize, headSize);

    const horizon = this.h * 0.70;
    if (p.reflect && p.y < horizon) {
      const ry = horizon + (horizon - p.y) * 0.35;
      if (ry > horizon + 2 && ry < this.h * 0.97) {
        const wave = Math.sin(this.clock * 5.2 + p.y * 0.11 + p.phase) * 3.8;
        const streakW = p.size * (2.6 + (1 - ratio) * 2.4);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = visAlpha * 0.24;
        ctx.fillRect(p.x - streakW * 0.5 + wave, ry, streakW, 1.15);
      }
    }
  }

  drawMeteor(ctx, dt) {
    if (this.clock >= this.nextMeteor) {
      this.nextMeteor = this.clock + random(5.2, 8.8);
      const vx = -random(360, 490);
      const vy = random(145, 225);
      this.meteor = {
        x: random(0.44, 0.92) * this.w,
        y: random(0.05, 0.25) * this.h,
        vx,
        vy,
        age: 0,
        life: random(0.72, 1.02),
        sparkAcc: 0,
      };
    }
    if (!this.meteor) return;
    const m = this.meteor;
    m.age += dt;
    if (m.age >= m.life) {
      this.meteor = null;
      return;
    }
    m.x += m.vx * dt;
    m.y += m.vy * dt;
    m.vy += 38 * dt;

    const speed = Math.hypot(m.vx, m.vy) || 1;
    const progress = m.age / m.life;
    const alpha = Math.sin(progress * Math.PI) * 0.92;
    const tailLen = (this.lite ? 95 : 138) * (0.55 + 0.45 * Math.sin(progress * Math.PI));
    const tx = m.x - (m.vx / speed) * tailLen;
    const ty = m.y - (m.vy / speed) * tailLen;

    const line = ctx.createLinearGradient(m.x, m.y, tx, ty);
    line.addColorStop(0, '#ffffff');
    line.addColorStop(0.18, this.palette[0]);
    line.addColorStop(0.58, `${this.palette[1]}66`);
    line.addColorStop(1, '#f5c7ff00');
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.85;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    this.drawGlow(ctx, this.palette[0], m.x, m.y, 11, alpha * 0.72, true);

    m.sparkAcc += dt;
    if (m.sparkAcc > (this.lite ? 0.065 : 0.04)) {
      m.sparkAcc = 0;
      this.bits.push({
        x: m.x + random(-2, 2),
        y: m.y + random(-2, 2),
        px: m.x, py: m.y,
        vx: -m.vx * 0.06 + random(-12, 12),
        vy: -m.vy * 0.06 + random(-8, 16),
        drag: 2.0,
        gravity: 22,
        life: random(0.28, 0.55),
        age: 0,
        color: this.palette[0],
        size: random(0.8, 1.5),
        kind: 'spark',
      });
    }
  }

  drawTrail(ctx, dt) {
    if (!this.trail) return;
    const t = this.trail;
    t.age += dt;
    if (t.age < 2.72 && t.age > 0.12 && dt) {
      const { x, y } = this.pointFor(t.element);
      const px = x - 13;
      const py = y + 11;
      t.points.push({ x: px, y: py, age: 0 });
      t.emitTimer += dt;
      if (t.emitTimer > (this.lite ? 0.08 : 0.05)) {
        t.emitTimer = 0;
        t.motes.push({
          x: px + random(-4, 4),
          y: py + random(-4, 4),
          vx: random(-14, 6),
          vy: random(-10, 18),
          age: 0,
          life: random(0.55, 1.05),
          size: random(1.1, 2.2),
          color: t.motes.length % 3 === 0 ? this.palette[4] : this.palette[0],
        });
      }
    }

    for (let i = 0; i < t.points.length; i++) t.points[i].age += dt;
    for (let i = 1; i < t.points.length; i++) {
      const prev = t.points[i - 1];
      const p = t.points[i];
      const fade = Math.max(0, 1 - p.age / 0.95);
      if (fade <= 0) continue;
      ctx.globalAlpha = fade * 0.82;
      ctx.strokeStyle = this.palette[0];
      ctx.lineWidth = 0.8 + fade * 1.65;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    if (t.points.length && t.age < 2.72) {
      const head = t.points[t.points.length - 1];
      this.drawGlow(ctx, this.palette[0], head.x, head.y, 12, 0.45, true);
    }

    let mw = 0;
    for (let i = 0; i < t.motes.length; i++) {
      const m = t.motes[i];
      m.age += dt;
      if (m.age >= m.life) continue;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      ctx.globalAlpha = (1 - m.age / m.life) * 0.85;
      ctx.fillStyle = m.color;
      ctx.fillRect(m.x - m.size * 0.5, m.y - m.size * 0.5, m.size, m.size);
      t.motes[mw++] = m;
    }
    t.motes.length = mw;

    if (t.age > 3.85) this.trail = null;
  }

  drawMorph(ctx, dt) {
    if (!this.morph) return;
    const m = this.morph;
    m.age += dt;

    if (m.age > 13.5) return;
    const driftFade = m.age < 1.8
      ? 0.92 * Math.exp(-m.age * 0.52)
      : 0.36 * Math.exp(-(m.age - 1.8) * 0.24);
    if (driftFade < 0.015) return;

    for (const p of m.points) {
      const localAge = m.age - p.delay;
      if (localAge <= 0) {
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
        continue;
      }
      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const ease = Math.min(0.14, 1.45 * dt);
      const swirl = p.swirl * Math.exp(-localAge * 1.4) * dt * 0.55;
      p.x += dx * ease - dy * swirl + Math.sin(this.clock * 1.3 + p.phase) * 5 * dt;
      p.y += dy * ease + dx * swirl - 6 * dt;

      const shimmer = 0.7 + 0.3 * Math.sin(this.clock * 4.2 + p.phase);
      ctx.globalAlpha = driftFade * shimmer;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
    }
  }

  drawLanterns(ctx, dt) {
    const horizon = this.h * 0.70;
    for (const p of this.lanterns) {
      p.age += dt;
      const phase = Math.min(p.age / 5.2, 1);
      const y = p.y - Math.min(p.age * 33, p.y * 0.71);
      const x = p.x + phase * p.drift + Math.sin(p.age * 1.7 + (p.phase || 0)) * 6.5;
      const size = p.size * (1 - phase * 0.73);
      const flicker = 0.88 + 0.12 * Math.sin(this.clock * 8.5 + (p.phase || 0));

      this.drawGlow(ctx, '#ffbe73', x, y, size * 4.6, p.glow * 0.72 * flicker, false);
      this.drawGlow(ctx, this.palette[0], x, y + size * 0.15, size * 1.8, p.glow * 0.85 * flicker, true);

      ctx.globalAlpha = Math.min(1, p.glow * 1.15);
      ctx.fillStyle = this.palette[0];
      ctx.beginPath();
      ctx.roundRect
        ? ctx.roundRect(x - size * 0.46, y - size * 0.66, size * 0.92, size * 1.32, size * 0.26)
        : ctx.rect(x - size * 0.46, y - size * 0.66, size * 0.92, size * 1.32);
      ctx.fill();

      ctx.fillStyle = this.palette[4];
      ctx.globalAlpha = Math.min(1, p.glow * flicker);
      ctx.fillRect(x - size * 0.18, y + size * 0.05, size * 0.36, size * 0.42);

      if (y < horizon) {
        const ry = horizon + (horizon - y) * 0.34;
        if (ry < this.h * 0.96) {
          ctx.fillStyle = '#ffbe73';
          ctx.globalAlpha = p.glow * 0.2 * (1 - phase * 0.5);
          ctx.fillRect(x - size * 1.4 + Math.sin(this.clock * 4 + p.phase) * 2.5, ry, size * 2.8, 1.2);
        }
      }
    }
    if (this.lanterns.length > 10) this.lanterns.splice(0, this.lanterns.length - 10);
  }
}
