import config from './config.js';
import { NightEffects } from './night.js';
import { Soundtrack } from './audio.js';

const $ = selector => document.querySelector(selector);
const stage = $('#stage');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const query = new URLSearchParams(location.search);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const duration = (ms, still = 0) => motion.matches ? still : ms;

const chapters = {
  intro: 'Lời chào từ Tiny', charge: 'Nạp năng lượng', memories: 'Tạm biệt năm cũ',
  countdown: 'Khoảnh khắc giao thừa', flight: 'Chuyến bay mang lời chúc',
  letter: 'Bức thư năm mới', wishes: 'Bầu trời điều ước', final: 'Hẹn gặp lại',
};
const sceneNames = Object.keys(chapters);
const chapterLights = [...document.querySelectorAll('.chapter-track i')];
const soundLevels = { intro: .75, charge: .68, memories: .53, countdown: .79, flight: .68, letter: .49, wishes: .65, final: .82 };
const storage = {
  read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  },
};
const wishesKey = 'tiny-2027:wishes';
const soundKey = 'tiny-2027:muted';
const recipient = Array.from((query.get('to') || '').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, '').trim()).slice(0, 48).join('') || config.recipient;
const countdownConfig = config.countdown ?? {};
const defaultTarget = '2027-01-01T00:00:00+07:00';
const defaultTargetMs = Date.parse(defaultTarget);
const configuredTarget = typeof countdownConfig.target === 'string' ? countdownConfig.target.trim() : '';
const hasTimeZone = /T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(configuredTarget);
const parsedTargetMs = hasTimeZone ? Date.parse(configuredTarget) : NaN;
const hasValidTarget = Number.isFinite(parsedTargetMs);
const targetMs = hasValidTarget ? parsedTargetMs : defaultTargetMs;
if (!hasValidTarget) {
  console.warn(`Invalid countdown.target or missing timezone. Falling back to ${defaultTarget}.`);
}
const experienceSeconds = clamp(Math.floor(Number(countdownConfig.experienceSeconds)) || 10, 1, 600);
function formatTargetClock(ms) {
  try {
    const parts = new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).formatToParts(new Date(ms));
    const part = type => parts.find(entry => entry.type === type)?.value;
    return `${part('hour')}:${part('minute')} · ${part('day')}.${part('month')}.${part('year')}`;
  } catch {
    return '00:00 · 01.01.2027';
  }
}
const clockDate = formatTargetClock(targetMs);

for (const [role, color] of Object.entries(config.colors)) {
  document.documentElement.style.setProperty(`--${role}`, color);
}
const sky = new NightEffects($('#night'), motion, config.colors);
const sound = new Soundtrack(config.music, storage.read(soundKey, false) === true);
const soundButton = $('.sound');
const tiny = $('.tiny');
const greet = $('#greeting');
const chapterNumber = $('#chapter span');
const transitions = new AbortController();

let activeName = 'intro';
let scope;
let transitioning = false;
let gazeFrame = 0;
let pointer = null;

class SceneScope {
  constructor() {
    this.controller = new AbortController();
    this.timers = new Set();
    this.signal = this.controller.signal;
    this.signal.addEventListener('abort', () => {
      for (const timer of this.timers) clearTimeout(timer);
      this.timers.clear();
    }, { once: true });
  }

  after(ms, action) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (!this.signal.aborted) action();
    }, ms);
    this.timers.add(timer);
  }

  on(target, type, action, options = {}) {
    target.addEventListener(type, action, { ...options, signal: this.signal });
  }

  stop() { this.controller.abort(); }
}

function syncAudioButton() {
  soundButton.setAttribute('aria-pressed', String(!sound.muted));
  $('#sound-label').textContent = sound.muted ? 'Âm thanh tắt' : 'Âm thanh bật';
}

function typeText(elements, lines, localScope, delay, complete, start = 0) {
  const characters = lines.map(line => Array.from(line));
  let line = 0, length = 0, done = false;

  function finish() {
    if (done || localScope.signal.aborted) return;
    done = true;
    elements.forEach((element, index) => {
      element.textContent = lines[index];
      element.classList.remove('running');
    });
    complete?.();
  }

  function step() {
    if (done) return;
    if (motion.matches || !characters.length) {
      finish();
      return;
    }
    const element = elements[line];
    element.classList.add('running');
    length += 2;
    element.textContent = characters[line].slice(0, length).join('');
    if (length >= characters[line].length) {
      element.classList.remove('running');
      line++;
      length = 0;
      if (line >= lines.length) finish();
      else localScope.after(delay * 4, step);
    } else {
      localScope.after(delay, step);
    }
  }

  if (start && !motion.matches) localScope.after(start, step);
  else step();
  return finish;
}

function go(name, immediate = false) {
  if (!sceneNames.includes(name) || transitioning) return;
  transitioning = true;
  scope?.stop();
  cancelAnimationFrame(gazeFrame);
  gazeFrame = 0;
  pointer = null;
  tiny.style.removeProperty('--eye-x');
  tiny.style.removeProperty('--eye-y');
  const outgoing = document.getElementById(activeName);

  function switchScene() {
    stage.classList.remove('departing', 'charged', 'dissolving', 'celebrating', 'flying', 'opening', 'wish-launched');
    outgoing.hidden = true;
    outgoing.classList.remove('current');
    sky.clearScene(name === 'countdown' && activeName === 'memories');
    activeName = name;
    stage.dataset.scene = name;
    scope = new SceneScope();
    const incoming = document.getElementById(name);
    incoming.hidden = false;
    incoming.classList.add('current');

    const index = sceneNames.indexOf(name);
    chapterNumber.textContent = String(index + 1).padStart(2, '0');
    $('#chapter-name').textContent = chapters[name].toLocaleUpperCase('vi');
    chapterLights.forEach((light, order) => {
      light.classList.toggle('done', order < index);
      light.classList.toggle('active', order === index);
    });
    sound.setLevel(soundLevels[name]);
    const desktopFocus = incoming.querySelector('h1, h2');
    if (!immediate) {
      window.scrollTo(0, 0);
      desktopFocus.focus({ preventScroll: true });
    }
    transitioning = false;
    starters[name](scope);
  }

  if (immediate || motion.matches) {
    switchScene();
  } else {
    stage.classList.add('departing');
    setTimeout(switchScene, 255);
  }
}

function intro(local) {
  const [hook = '', ...lines] = config.dialogue;
  $('#greeting-hook').textContent = hook;
  $('#greeting-accessible').textContent = lines.join(' ');
  greet.replaceChildren();
  const displays = lines.map(() => {
    const line = document.createElement('div');
    greet.append(line);
    return line;
  });
  typeText(displays, lines, local, 39, null, 220);
}

function charge(local) {
  const button = $('#charge-button');
  const hint = $('#charge-hint');
  const meter = $('#charge-meter');
  const readout = $('#charge-value');
  const portal = $('#portal-button');
  const status = $('#charge-status');
  const message = $('#charge-message');

  let energy = 0;
  let held = null;
  let lastFrame = 0;
  let burst = 0;
  let frame = 0;
  let displayed = -1;
  button.hidden = false;
  hint.hidden = false;
  portal.hidden = true;
  status.textContent = '';
  message.textContent = 'Tiny cần thêm chút năng lượng để mở cánh cổng sang năm mới.';

  function stopHold() {
    if (held !== null) {
      try {
        if (button.hasPointerCapture?.(held)) button.releasePointerCapture(held);
      } catch {}
    }
    held = null;
    cancelAnimationFrame(frame);
    lastFrame = 0;
  }

  function add(amount) {
    if (energy >= 100) return;
    energy = Math.min(100, energy + amount);
    update();
    if (energy < 100) return;
    stopHold();
    stage.classList.add('charged');
    message.textContent = 'Đầy pin rồi! Cánh cổng ánh sáng đã mở.';
    status.textContent = 'Năng lượng của Tiny đã đạt 100%.';
    spark(23, 1.4);
    sound.cue('wish');
    local.after(duration(440), () => {
      const moveFocus = document.activeElement === button;
      button.hidden = true;
      hint.hidden = true;
      portal.hidden = false;
      if (moveFocus) portal.focus({ preventScroll: true });
    });
  }

  function update() {
    const percent = Math.floor(energy);
    if (percent === displayed) return;
    displayed = percent;
    meter.value = percent;
    readout.textContent = `${percent}%`;
  }

  function spark(amount = 10, power = 1) {
    const { x, y } = sky.pointFor(button);
    sky.sparks(x, y, amount, power);
  }

  function tick(now) {
    if (held === null || document.hidden || energy >= 100) return;
    if (lastFrame) {
      add(Math.min(45, now - lastFrame) * .049);
      if (now - burst > 155 && energy < 100) {
        spark(5);
        sound.cue('charge', energy / 100);
        burst = now;
      }
    }
    lastFrame = now;
    if (held !== null) frame = requestAnimationFrame(tick);
  }

  local.on(button, 'pointerdown', event => {
    if ((event.pointerType === 'mouse' && event.button !== 0) || held !== null || energy >= 100) return;
    held = event.pointerId;
    try { button.setPointerCapture?.(held); } catch {}
    add(10);
    spark();
    sound.cue('charge', energy / 100);
    if (held !== null) frame = requestAnimationFrame(tick);
  });
  local.on(button, 'click', event => {
    if (event.detail !== 0 && window.PointerEvent) return;
    add(10);
    spark();
    sound.cue('charge', energy / 100);
  });
  for (const action of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    local.on(button, action, event => {
      if (event.pointerId === held) stopHold();
    });
  }
  local.on(window, 'blur', stopHold);
  local.on(document, 'visibilitychange', () => { if (document.hidden) stopHold(); });
  local.signal.addEventListener('abort', stopHold, { once: true });
  update();
}

function memories(local) {
  const photos = $('#memory-photos');
  if (!photos.childElementCount) {
    config.memories.slice(0, 3).forEach(memory => {
      const figure = document.createElement('figure');
      figure.className = 'polaroid';
      const picture = document.createElement('picture');
      const img = document.createElement('img');
      img.src = memory.src;
      img.alt = memory.alt || memory.caption || '';
      img.loading = 'lazy';
      img.decoding = 'async';
      if (Number.isInteger(memory.position) && memory.position >= 0 && memory.position <= 2) {
        img.className = 'triptych';
        img.style.setProperty('--tile', `${memory.position * -100}%`);
      }
      picture.append(img);
      const caption = document.createElement('figcaption');
      caption.textContent = memory.caption || '';
      figure.append(picture, caption);
      photos.append(figure);
    });
  }
  const reflections = $('#reflections');
  reflections.replaceChildren();
  config.reflections.forEach((line, index) => {
    const p = document.createElement('p');
    p.textContent = line;
    if (!motion.matches) {
      p.classList.add('pending');
      local.after(290 + index * 680, () => p.classList.remove('pending'));
    }
    reflections.append(p);
  });

  const farewell = $('#farewell');
  farewell.disabled = false;
  local.on(farewell, 'click', () => {
    farewell.disabled = true;
    sky.dissolve($('#memories-title'));
    stage.classList.add('dissolving');
    local.after(duration(980), () => go('countdown'));
  });

  if (motion.matches) return;
  let frame = 0;
  let offsetX = 0, offsetY = 0;
  function update() {
    frame = 0;
    [...photos.children].forEach((photo, i) => {
      const depth = (i + 1) * 5;
      photo.style.setProperty('--px', `${offsetX * depth}px`);
      photo.style.setProperty('--py', `${offsetY * depth}px`);
    });
  }
  local.on(stage, 'pointermove', event => {
    const bounds = stage.getBoundingClientRect();
    offsetX = (event.clientX - bounds.left) / bounds.width - .5;
    offsetY = (event.clientY - bounds.top) / bounds.height - .5;
    if (!frame) frame = requestAnimationFrame(update);
  }, { passive: true });
  local.signal.addEventListener('abort', () => cancelAnimationFrame(frame), { once: true });
}

function countdown(local) {
  const clockView = $('#clock-view');
  const realClock = $('#real-clock');
  const expClock = $('#experience-clock');
  const expButton = $('#experience-button');
  const realButton = $('#real-button');
  const again = $('#celebration-experience');
  const numbers = [...realClock.querySelectorAll('b')];
  const expNumber = expClock.querySelector('b');
  const note = $('#clock-note');
  const celebration = $('#celebration');
  const year = $('#new-year');
  const flight = $('#flight-next');
  const canExperience = countdownConfig.allowExperience !== false;
  let mode, deadline, previous, timer = 0, celebrated = false, zeroPending = false;
  let cycle = new SceneScope();

  function pulse(clock) {
    clock.classList.remove('pulse');
    void clock.offsetWidth;
    clock.classList.add('pulse');
    if (!document.hidden) {
      const point = sky.pointFor(clock);
      sky.sparks(point.x, point.y, 8 + (11 - Math.min(previous, 10)) * 2, 1.4);
    }
  }

  function celebrate() {
    clearTimeout(timer);
    celebrated = true;
    clockView.hidden = true;
    celebration.hidden = false;
    flight.hidden = true;
    again.hidden = true;
    stage.classList.add('celebrating');
    sound.setLevel(1.4);
    sound.cue('fireworks');
    year.classList.toggle('forming', !motion.matches);
    sky.form(year);
    sky.fireworks(true);
    cycle.after(duration(620), () => year.classList.remove('forming'));
    cycle.after(duration(1340), () => {
      flight.hidden = false;
      again.hidden = !canExperience || mode === 'experience';
    });
    cycle.after(duration(3200, 0), () => {
      if (!motion.matches && !document.hidden) {
        sky.fireworks();
        sound.cue('fireworks');
      }
    });
    year.focus({ preventScroll: true });
  }

  function tick() {
    if (celebrated || zeroPending || local.signal.aborted) return;
    clearTimeout(timer);
    const remaining = deadline - Date.now();
    const seconds = Math.max(0, Math.ceil(remaining / 1000));
    if (seconds !== previous) {
      previous = seconds;
      if (mode === 'experience') {
        expNumber.textContent = String(seconds);
      } else {
        const values = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
        numbers.forEach((number, i) => { number.textContent = String(values[i]).padStart(2, '0'); });
      }
      if (seconds > 0 && (mode === 'experience' || seconds <= 10)) {
        const ratio = mode === 'experience' ? seconds / experienceSeconds : seconds / 10;
        const intensity = Math.max(0, 1 - ratio);
        sound.setLevel(.78 + intensity * .65);
        sound.cue('count', intensity);
        if (!motion.matches) pulse(mode === 'experience' ? expClock : realClock);
      }
    }
    if (seconds === 0) {
      if (mode === 'experience' && !motion.matches && !document.hidden) {
        zeroPending = true;
        pulse(expClock);
        cycle.after(240, celebrate);
      } else {
        celebrate();
      }
      return;
    }
    timer = setTimeout(tick, Math.max(16, remaining % 1000 + 8));
  }

  function start(nextMode) {
    if (celebrated) {
      sky.clearScene();
      stage.classList.remove('celebrating');
    }
    cycle.stop();
    cycle = new SceneScope();
    celebrated = false;
    zeroPending = false;
    mode = nextMode;
    previous = undefined;
    const isExperience = mode === 'experience';
    deadline = isExperience ? Date.now() + experienceSeconds * 1000 : targetMs;
    clockView.hidden = false;
    celebration.hidden = true;
    realClock.hidden = isExperience;
    expClock.hidden = !isExperience;
    realButton.hidden = !isExperience;
    expButton.hidden = !canExperience || isExperience;
    note.textContent = isExperience ? 'Chế độ trải nghiệm' : clockDate;
    sound.setLevel(.79);
    tick();
  }

  local.on(expButton, 'click', () => {
    start('experience');
    realButton.focus({ preventScroll: true });
  });
  local.on(again, 'click', () => {
    start('experience');
    realButton.focus({ preventScroll: true });
  });
  local.on(realButton, 'click', () => {
    start('real');
    if (!celebrated && canExperience) expButton.focus({ preventScroll: true });
  });
  local.on(document, 'visibilitychange', () => { if (!document.hidden) tick(); });
  local.signal.addEventListener('abort', () => {
    clearTimeout(timer);
    cycle.stop();
  }, { once: true });
  const wantsExperience = (query.get('mode') || countdownConfig.defaultMode) === 'experience';
  start(canExperience && wantsExperience ? 'experience' : 'real');
}

function flight(local) {
  const delivery = $('#delivery');
  const message = $('#flight-message');
  delivery.hidden = true;
  delivery.disabled = false;
  message.textContent = 'Lời chúc đang trên đường tới chỗ cậu…';
  stage.classList.add('flying');
  sky.planeTrail($('.plane'));

  let remaining = duration(2790);
  let startedAt = 0;
  let timer = 0;
  let arrived = false;

  function arrive() {
    if (arrived || local.signal.aborted) return;
    arrived = true;
    clearTimeout(timer);
    timer = 0;
    stage.classList.remove('flying');
    delivery.hidden = false;
    message.textContent = 'Thư đã đến. Chạm vào phong bì để mở nhé!';
    const point = sky.pointFor(delivery);
    sky.sparks(point.x, point.y, 19);
  }

  function pause() {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
    remaining = Math.max(0, remaining - (performance.now() - startedAt));
  }

  function schedule() {
    if (arrived || local.signal.aborted || document.hidden || timer) return;
    if (remaining <= 0) {
      arrive();
      return;
    }
    startedAt = performance.now();
    timer = setTimeout(arrive, remaining);
  }

  local.on(document, 'visibilitychange', () => {
    if (document.hidden) pause();
    else schedule();
  });
  local.signal.addEventListener('abort', () => {
    clearTimeout(timer);
    timer = 0;
  }, { once: true });

  schedule();
}

function letter(local) {
  const envelope = $('#opening-envelope');
  const paper = $('#letter-paper');
  const copy = $('#letter-copy');
  const next = $('#letter-next');
  const show = $('#show-letter');
  envelope.hidden = false;
  paper.hidden = true;
  next.hidden = true;
  show.hidden = true;
  $('#recipient').textContent = `Gửi ${recipient},`;
  $('.letter .kicker').textContent = `✦  Từ ${config.sender}, gửi cậu  ✦`;
  $('#signature').textContent = `Thương mến, ${config.sender} ♡`;
  sound.cue('letter');
  stage.classList.add('opening');
  copy.replaceChildren();
  local.after(duration(880), () => {
    envelope.hidden = true;
    paper.hidden = false;
    const paragraphs = config.letter.map(() => {
      const paragraph = document.createElement('p');
      copy.append(paragraph);
      return paragraph;
    });
    show.hidden = motion.matches;
    const finish = typeText(paragraphs, config.letter, local, 21, () => {
      const moveFocus = document.activeElement === show;
      show.hidden = true;
      next.hidden = false;
      if (moveFocus) next.focus({ preventScroll: true });
    });
    local.on(show, 'click', finish, { once: true });
  });
}

function wishes(local) {
  const form = $('#wish-form');
  const input = $('#wish');
  const status = $('#wish-status');
  const next = $('#wish-next');
  const submit = form.querySelector('button');
  const orbit = $('.wish-orbit');
  const saved = storage.read(wishesKey, []);
  const previous = Array.isArray(saved) ? saved.filter(entry => entry && typeof entry.text === 'string') : [];
  form.hidden = false;
  submit.disabled = false;
  input.value = '';
  input.setCustomValidity('');
  status.textContent = '';
  next.textContent = 'Đi tiếp ⟶';
  sky.restoreLanterns(previous.length);

  local.on(input, 'input', () => input.setCustomValidity(''));
  local.on(form, 'submit', event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) {
      input.setCustomValidity('Cậu hãy viết một điều ước trước nhé.');
      input.reportValidity();
      return;
    }
    if (submit.disabled) return;
    submit.disabled = true;
    const stored = storage.write(wishesKey, [...previous, { text, at: new Date().toISOString() }].slice(-12));
    stage.classList.add('wish-launched');
    sky.lantern(orbit);
    sound.cue('wish');
    status.textContent = stored
      ? 'Điều ước của cậu đã bay lên và được lưu trên thiết bị này.'
      : 'Điều ước đã bay lên. Trình duyệt đang chặn lưu trên thiết bị.';
    form.hidden = true;
    next.textContent = 'Ngắm bầu trời năm mới ⟶';
    next.focus({ preventScroll: true });
  });
}

function final(local) {
  const status = $('#share-status');
  const link = $('#share-link');
  link.hidden = true;
  status.textContent = '';
  sky.fireworks();
  local.after(duration(3500, 0), () => {
    if (!document.hidden && !motion.matches) sky.fireworks();
  });
  local.on($('#replay'), 'click', () => {
    if (sound.music?.readyState) sound.music.currentTime = 0;
    go('intro');
  });
  local.on($('#share'), 'click', async () => {
    const data = { title: document.title, text: 'Cùng Tiny bước sang năm 2027 nhé!', url: location.href };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch (error) {
        if (error.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(data.url);
      if (!local.signal.aborted) status.textContent = 'Đã sao chép liên kết.';
    } catch {
      if (local.signal.aborted) return;
      link.value = data.url;
      link.hidden = false;
      link.focus();
      link.select();
      status.textContent = 'Sao chép liên kết bên dưới để chia sẻ.';
    }
  });
}

const starters = { intro, charge, memories, countdown, flight, letter, wishes, final };

function trackGaze(event) {
  if (document.hidden || motion.matches || event.target.closest('.tiny-set')) return;
  pointer = { x: event.clientX, y: event.clientY };
  if (gazeFrame) return;
  gazeFrame = requestAnimationFrame(() => {
    gazeFrame = 0;
    if (!pointer) return;
    const { x, y, width, height } = tiny.getBoundingClientRect();
    tiny.style.setProperty('--eye-x', `${clamp((pointer.x - x - width / 2) / 19, -width * .042, width * .042)}px`);
    tiny.style.setProperty('--eye-y', `${clamp((pointer.y - y - height / 2) / 24, -width * .025, width * .025)}px`);
  });
}

function firstGesture(event) {
  if (!event.isTrusted || sound.muted || event.target.closest?.('.sound')) return;
  if (sound.unlocked && (!sound.context || sound.context.state === 'running') && (!sound.music || !sound.music.paused)) {
    return;
  }
  sound.unlock();
}

for (const action of ['pointerup', 'click', 'keydown']) {
  document.addEventListener(action, firstGesture, { capture: true, signal: transitions.signal });
}
soundButton.addEventListener('click', () => {
  sound.setMuted(!sound.muted);
  syncAudioButton();
  storage.write(soundKey, sound.muted);
});
document.addEventListener('visibilitychange', () => {
  document.documentElement.classList.toggle('tab-hidden', document.hidden);
  sound.syncVisibility();
});
stage.addEventListener('pointermove', trackGaze, { passive: true });
stage.addEventListener('pointerdown', trackGaze, { passive: true });
stage.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.disabled || transitioning) return;
  if (button.id !== 'charge-button') sound.cue('tap');
  if (button.dataset.go) go(button.dataset.go);
});
for (const id of ['#opening-envelope', '#delivery']) {
  $(id).append($('#envelope-template').content.cloneNode(true));
}
syncAudioButton();
go('intro', true);
