const STATES = new Set([
  'idle', 'curious', 'sleepy', 'surprised', 'happy', 'annoyed', 'excited', 'sad', 'dancing',
]);

const TAP_QUIPS = [
  'Ủa alo???',
  'Ơi, mình nghe nè!',
  '2027 rồi mà bạn vẫn nghịch!',
  'Chọt nhẹ thôi nha!',
];

const LOVE_QUIPS = [
  'Hihi, bạn dễ thương ghê!',
  'Chúc bạn 2027 thật rực rỡ nha!',
  'Tim bay phấp phới luôn nè!',
];

const SHAKE_QUIPS = [
  'Ê, nhột nha!',
  'Á á, mình chóng mặt rồi!',
  'Đừng lắc nữa mà, hihi!',
];

const ANNOYED_STEPS = [
  'Mình đang làm việc mà!',
  '2027 rồi mà bạn vẫn nghịch!',
  'Bấm nữa mình nghỉ việc á!',
];

const FORGIVE_QUIP = 'Thôi, mình bỏ qua cho bạn đó!';
const WAKE_QUIP = 'Ơ! Mình tỉnh liền nè!';
const FIREWORK_QUIPS = [
  'Bắn nữa đi, năm mới mà!',
  '2027 phải rực rỡ thế này chứ!',
  'Trời đêm 2027 lung linh quá!',
  'Đẹp xỉu luôn bạn ơi!',
];
const BUDGET_QUIP = 'Từ từ, hết ngân sách pháo hoa rồi!';

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export class TinyCharacter {
  constructor({ root, stage, film, motion, onSound }) {
    this.root = root;
    this.bob = root.querySelector('.tiny-bob');
    this.body = root.querySelector('.tiny');
    this.fxLayer = root.querySelector('.tiny-fx');
    this.bubble = root.querySelector('.tiny-speech');
    this.stage = stage;
    this.film = film;
    this.motion = motion;
    this.onSound = onSound;

    this.scene = 'intro';
    this.baseState = 'sleepy';
    this.state = 'sleepy';
    this.inactivityMs = 15_000;

    this.blinkTimer = 0;
    this.blinkResetTimer = 0;
    this.doubleBlinkTimer = 0;
    this.idleBehaviorTimer = 0;
    this.inactivityTimer = 0;
    this.zzzTimer = 0;
    this.stateRevertTimer = 0;
    this.actionTimer = 0;
    this.bubbleTimer = 0;
    this.longPressTimer = 0;
    this.lanternFrame = 0;
    this.gazeFrame = 0;

    this.pointer = null;
    this.lastPointerMove = -Infinity;
    this.lastInteractionAt = 0;
    this.lastBubbleAt = -Infinity;
    this.lastQuip = '';
    this.fireworkInteractions = 0;
    this.lastFireworkQuipAt = -Infinity;
    this.lastFireworkBounceAt = -Infinity;
    this.tapTimes = [];
    this.annoyedCooldownUntil = 0;
    this.activePress = null;
    this.suppressNextClick = false;
    this.scriptedLockUntil = 0;

    this.controller = new AbortController();
    this.bindEvents();
    this.applyState('sleepy');
    this.scheduleBlink();
    this.scheduleIdleBehavior();
    this.resetInactivity();
  }

  isInteractiveScene() {
    if (!this.root || document.hidden) return false;
    if (this.scene === 'intro' && this.film?.dataset.opening !== 'reveal') return false;
    return true;
  }

  isPointOnTiny(clientX, clientY) {
    if (!this.isInteractiveScene() || !this.body) return false;
    const rect = this.body.getBoundingClientRect();
    if (rect.width < 12 || rect.height < 12) return false;
    const padX = rect.width * 0.08;
    const topY = rect.top + rect.height * 0.10;
    const botY = rect.bottom - rect.height * 0.03;
    return (
      clientX >= rect.left + padX &&
      clientX <= rect.right - padX &&
      clientY >= topY &&
      clientY <= botY
    );
  }

  isBlockedTarget(target) {
    if (!target || typeof target.closest !== 'function') return false;
    return Boolean(
      target.closest('button, a, input, textarea, select, label, form, .letter-paper, #wake-tiny')
    );
  }

  bindEvents() {
    const { signal } = this.controller;

    this.stage.addEventListener('pointermove', event => {
      if (document.hidden) return;
      const overControl = this.isBlockedTarget(event.target);
      const onTiny = !overControl && this.isPointOnTiny(event.clientX, event.clientY);
      if (event.pointerType === 'mouse') {
        this.stage.classList.toggle('tiny-hover', onTiny);
      }
      if (this.activePress && event.pointerId === this.activePress.id) {
        const dist = Math.hypot(event.clientX - this.activePress.x, event.clientY - this.activePress.y);
        if (dist > 20) this.cancelLongPress();
      }
      this.noteActivity(false);
      this.trackPointer(event.clientX, event.clientY);
    }, { passive: true, signal });

    this.stage.addEventListener('pointerdown', event => {
      if (document.hidden) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      const wasSleeping = this.state === 'sleepy' && this.baseState !== 'sleepy';
      const overControl = this.isBlockedTarget(event.target);
      const hitTiny = !overControl && this.isPointOnTiny(event.clientX, event.clientY);

      if (!hitTiny) {
        if (wasSleeping) this.wakeFromInactivity(false);
        else this.noteActivity(false);
        this.trackPointer(event.clientX, event.clientY);
        return;
      }

      this.trackPointer(event.clientX, event.clientY);
      this.cancelLongPress();
      this.activePress = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        wasSleeping,
        longFired: false,
      };
      this.stage.classList.add('tiny-pressing');
      this.longPressTimer = setTimeout(() => {
        if (!this.activePress || this.activePress.id !== event.pointerId) return;
        this.activePress.longFired = true;
        this.suppressNextClick = true;
        this.handleLongPress();
      }, 460);
    }, { passive: true, signal });

    const finishPress = event => {
      if (!this.activePress || event.pointerId !== this.activePress.id) return;
      const press = this.activePress;
      this.cancelLongPress();
      if (event.type === 'pointercancel') return;
      const dist = Math.hypot(event.clientX - press.x, event.clientY - press.y);
      if (!press.longFired && dist <= 24) {
        this.suppressNextClick = true;
        this.handleTap(press.wasSleeping);
      }
    };

    this.stage.addEventListener('pointerup', finishPress, { passive: true, signal });
    this.stage.addEventListener('pointercancel', finishPress, { passive: true, signal });

    this.stage.addEventListener('contextmenu', event => {
      if (this.activePress || (!this.isBlockedTarget(event.target) && this.isPointOnTiny(event.clientX, event.clientY))) {
        event.preventDefault();
      }
    }, { signal });

    this.stage.addEventListener('click', event => {
      if (this.suppressNextClick) {
        this.suppressNextClick = false;
        if (!this.isBlockedTarget(event.target)) {
          event.stopPropagation();
        }
      }
    }, { capture: true, signal });

    document.addEventListener('keydown', () => {
      if (!document.hidden) this.noteActivity(false);
    }, { passive: true, signal });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.pauseTimers();
      } else {
        this.resumeTimers();
      }
    }, { signal });
  }

  cancelLongPress() {
    clearTimeout(this.longPressTimer);
    this.longPressTimer = 0;
    this.activePress = null;
    this.stage.classList.remove('tiny-pressing');
  }

  pauseTimers() {
    this.cancelLongPress();
    clearTimeout(this.blinkTimer);
    clearTimeout(this.blinkResetTimer);
    clearTimeout(this.doubleBlinkTimer);
    clearTimeout(this.idleBehaviorTimer);
    clearTimeout(this.inactivityTimer);
    clearInterval(this.zzzTimer);
    cancelAnimationFrame(this.lanternFrame);
    cancelAnimationFrame(this.gazeFrame);
    this.zzzTimer = 0;
    this.lanternFrame = 0;
    this.gazeFrame = 0;
  }

  resumeTimers() {
    this.scheduleBlink();
    this.scheduleIdleBehavior();
    if (this.state === 'sleepy') this.startZzzLoop();
    else this.resetInactivity();
  }

  noteActivity(fromDirectTap = false) {
    if (!fromDirectTap && this.state === 'sleepy' && this.baseState !== 'sleepy') {
      this.wakeFromInactivity(false);
      return;
    }
    this.resetInactivity();
  }

  resetInactivity() {
    clearTimeout(this.inactivityTimer);
    if (document.hidden || this.motion.matches) return;
    if (this.scene === 'intro' && this.film?.dataset.opening !== 'reveal') return;
    this.inactivityTimer = setTimeout(() => {
      if (document.hidden || !this.isInteractiveScene()) return;
      if (performance.now() < this.scriptedLockUntil) {
        this.resetInactivity();
        return;
      }
      this.enterSleepyInactivity();
    }, this.inactivityMs);
  }

  enterSleepyInactivity() {
    clearTimeout(this.stateRevertTimer);
    this.applyState('sleepy');
    this.resetGaze();
    this.startZzzLoop();
  }

  startZzzLoop() {
    clearInterval(this.zzzTimer);
    this.zzzTimer = 0;
    if (this.motion.matches || document.hidden || !this.isInteractiveScene()) return;
    this.spawnParticles('zzz', 1);
    this.zzzTimer = setInterval(() => {
      if (this.state !== 'sleepy' || document.hidden || !this.isInteractiveScene()) {
        clearInterval(this.zzzTimer);
        this.zzzTimer = 0;
        return;
      }
      this.spawnParticles('zzz', 1);
    }, 1850);
  }

  stopZzzLoop() {
    clearInterval(this.zzzTimer);
    this.zzzTimer = 0;
  }

  wakeFromInactivity(withQuip = false) {
    this.stopZzzLoop();
    this.resetInactivity();
    if (withQuip) {
      this.triggerAction('act-bounce', 520);
      this.setTemporaryState('surprised', 1100);
      this.say(WAKE_QUIP, 1850);
      this.sound('tiny-boop');
    } else {
      this.applyState(this.baseState);
      this.blinkOnce();
    }
  }

  handleTap(wokeFromSleep = false) {
    const now = performance.now();
    this.stopZzzLoop();
    this.resetInactivity();

    if (wokeFromSleep) {
      this.tapTimes = [now];
      this.lastInteractionAt = now;
      this.wakeFromInactivity(true);
      return;
    }

    if (now < this.annoyedCooldownUntil) return;

    const prevTap = this.tapTimes[this.tapTimes.length - 1] ?? -Infinity;
    if (now - prevTap > 1400) {
      this.tapTimes = [now];
    } else {
      this.tapTimes.push(now);
    }
    this.lastInteractionAt = now;
    const count = this.tapTimes.length;

    if (count === 1 || (count === 2 && now - prevTap > 600)) {
      if (count === 2) this.tapTimes = [now];
      this.triggerAction('act-bounce', 540);
      this.setTemporaryState('surprised', 1250);
      this.spawnParticles('spark', 2);
      this.say(this.pickQuip(TAP_QUIPS), 1950, true);
      this.sound('tiny-boop');
      return;
    }

    if (count === 2) {
      this.triggerAction('act-joy', 720);
      this.setTemporaryState('happy', 1800);
      this.spawnParticles('heart', 4);
      this.say(this.pickQuip(LOVE_QUIPS), 2200, true);
      this.sound('tiny-love');
      return;
    }

    // Progressive cute annoyance on repeated taps (3, 4, 5), then sweet forgiveness + cooldown
    const stepIndex = count - 3;
    if (stepIndex < ANNOYED_STEPS.length) {
      this.root.dataset.annoyLevel = String(stepIndex + 1);
      this.triggerAction(stepIndex >= 2 ? 'act-stomp' : 'act-huff', 620);
      this.setTemporaryState('annoyed', 1900);
      this.spawnParticles('puff', 2);
      this.say(ANNOYED_STEPS[stepIndex], 2100, true);
      this.sound('tiny-grump');
    } else {
      delete this.root.dataset.annoyLevel;
      this.tapTimes = [];
      this.annoyedCooldownUntil = now + 1350;
      this.triggerAction('act-joy', 700);
      this.setTemporaryState('happy', 2200);
      this.spawnParticles('heart', 3);
      this.say(FORGIVE_QUIP, 2400, true);
      this.sound('tiny-love');
    }
  }

  handleLongPress() {
    const now = performance.now();
    this.stopZzzLoop();
    this.resetInactivity();
    this.lastInteractionAt = now;
    this.tapTimes = [];

    this.triggerAction('act-shake', 760);
    this.setTemporaryState('excited', 1650);
    this.spawnParticles('spark', 4);
    this.say(this.pickQuip(SHAKE_QUIPS), 2200, true);
    this.sound('tiny-shake');
  }

  pickQuip(pool) {
    const choices = pool.filter(line => line !== this.lastQuip);
    const picked = choices[Math.floor(Math.random() * choices.length)] || pool[0];
    this.lastQuip = picked;
    return picked;
  }

  say(text, durationMs = 2000, force = false) {
    if (!this.bubble || !text) return;
    const yearPhase = document.getElementById('year-act')?.dataset.phase;
    if (this.scene === 'countdown') {
      if (yearPhase === 'ready' || (['impact', 'drop'].includes(yearPhase) && text !== 'Ủa alo???')) return;
    }
    const now = performance.now();
    if (!force && now - this.lastBubbleAt < 420) return;
    this.lastBubbleAt = now;

    clearTimeout(this.bubbleTimer);
    this.bubble.textContent = text;
    this.bubble.classList.remove('is-visible');
    if (!this.motion.matches) void this.bubble.offsetWidth;
    this.bubble.classList.add('is-visible');

    this.bubbleTimer = setTimeout(() => {
      this.bubble.classList.remove('is-visible');
    }, durationMs);
  }

  hideBubble() {
    clearTimeout(this.bubbleTimer);
    this.bubble?.classList.remove('is-visible');
  }

  applyState(nextState) {
    const valid = STATES.has(nextState) ? nextState : 'idle';
    if (valid !== 'sleepy') this.stopZzzLoop();
    if (valid !== 'annoyed') delete this.root.dataset.annoyLevel;
    this.state = valid;
    this.root.dataset.tinyState = valid;
  }

  setTemporaryState(nextState, holdMs = 1500) {
    clearTimeout(this.stateRevertTimer);
    this.applyState(nextState);
    this.stateRevertTimer = setTimeout(() => {
      this.applyState(this.baseState);
    }, holdMs);
  }

  setMood(nextBaseState, options = {}) {
    const valid = STATES.has(nextBaseState) ? nextBaseState : 'idle';
    this.baseState = valid;
    clearTimeout(this.stateRevertTimer);
    this.applyState(valid);
    if (options.action) this.triggerAction(options.action, options.actionMs || 650);
    if (options.particles) this.spawnParticles(options.particles, options.particleCount || 3);
    if (options.quip) this.say(options.quip, options.quipMs || 2000, true);
    if (options.lockMs) this.scriptedLockUntil = performance.now() + options.lockMs;
  }

  setScene(sceneName, initialMood = 'idle') {
    this.scene = sceneName;
    this.tapTimes = [];
    this.scriptedLockUntil = 0;
    this.clearAction();
    this.cancelLongPress();
    cancelAnimationFrame(this.lanternFrame);
    this.lanternFrame = 0;
    this.hideBubble();
    this.clearParticles();
    this.resetGaze();
    this.root.style.removeProperty('--charge-boost');
    this.stage.classList.remove('tiny-hover');
    this.setMood(initialMood);
    this.resetInactivity();

    if (sceneName === 'final' && !this.motion.matches) {
      this.triggerAction('act-wave', 1150);
      this.spawnParticles('heart', 3);
    }
  }

  setChargeProgress(energy) {
    if (this.scene !== 'charge') return;
    const ratio = clamp(energy / 100, 0, 1);
    this.root.style.setProperty('--charge-boost', ratio.toFixed(2));
    this.resetInactivity();
    if (energy >= 100) return;
    if (energy >= 45 && this.baseState !== 'excited') {
      this.setMood('excited');
    } else if (energy > 0 && energy < 45 && this.baseState === 'sleepy') {
      this.setMood('curious', { action: 'act-bounce', actionMs: 460 });
    }
  }

  celebrateCharge() {
    this.setMood('excited', {
      action: 'act-jump',
      actionMs: 860,
      particles: 'spark',
      particleCount: 5,
      lockMs: 1400,
    });
  }

  onCountdownTick(seconds, clockEl) {
    if (this.scene !== 'countdown') return;
    this.resetInactivity();
    if (clockEl) this.lookAtElement(clockEl);
    if (seconds <= 5) {
      if (this.baseState !== 'excited') this.setMood('excited');
      this.triggerAction('act-nervous', 420);
    } else if (seconds <= 10 && this.baseState !== 'curious') {
      this.setMood('curious');
    }
  }

  onYearApproach(targetEl) {
    if (this.scene !== 'countdown') return;
    this.resetInactivity();
    this.setMood('curious', { lockMs: 2800 });
    if (targetEl) this.lookAtElement(targetEl);
  }

  onYearImpact() {
    if (this.scene !== 'countdown') return;
    this.hideBubble();
    this.resetGaze();
    this.setMood('surprised', {
      action: 'act-shock',
      actionMs: 620,
      lockMs: 2100,
    });
  }

  onFireworksCelebration() {
    this.fireworkInteractions = 0;
    this.setMood('dancing', {
      action: 'act-joy',
      actionMs: 820,
      particles: 'spark',
      particleCount: 4,
      lockMs: 2500,
    });
  }

  onInteractiveFirework(clientX, clientY, salvo = false) {
    if (this.scene !== 'countdown') return;
    this.stopZzzLoop();
    this.resetInactivity();
    this.fireworkInteractions += salvo ? 2 : 1;

    if (Number.isFinite(clientX) && Number.isFinite(clientY) && !this.motion.matches) {
      this.applyGazeTowards(clientX, clientY);
    }

    const now = performance.now();
    if (now - this.lastFireworkBounceAt > 520) {
      this.lastFireworkBounceAt = now;
      this.setTemporaryState(salvo ? 'dancing' : 'happy', 1750);
      this.triggerAction(salvo ? 'act-joy' : 'act-bounce', salvo ? 700 : 520);
      this.spawnParticles(Math.random() < 0.45 ? 'heart' : 'spark', salvo ? 3 : 2);
    }

    // Occasionally show playful non-repetitive dialogue without cluttering the sky
    const shouldSpeak =
      this.fireworkInteractions === 1 ||
      this.fireworkInteractions === 5 ||
      (this.fireworkInteractions > 5 && this.fireworkInteractions % 4 === 0);

    if (shouldSpeak && now - this.lastFireworkQuipAt > 2800) {
      this.lastFireworkQuipAt = now;
      const line = (this.fireworkInteractions >= 5 && this.fireworkInteractions % 8 === 5)
        ? BUDGET_QUIP
        : this.pickQuip(FIREWORK_QUIPS);
      this.say(line, 2300, true);
    }
  }

  onLetterOpened() {
    if (this.scene !== 'letter') return;
    this.setMood('happy', {
      action: 'act-joy',
      actionMs: 700,
      particles: 'heart',
      particleCount: 4,
    });
  }

  watchLantern(orbitEl) {
    if (this.scene !== 'wishes') return;
    this.setMood('excited', {
      action: 'act-bounce',
      actionMs: 560,
      particles: 'spark',
      particleCount: 3,
      lockMs: 2400,
    });
    if (this.motion.matches || !orbitEl || !this.body) return;

    cancelAnimationFrame(this.lanternFrame);
    const start = performance.now();
    const orbitRect = orbitEl.getBoundingClientRect();
    const follow = now => {
      const progress = clamp((now - start) / 2200, 0, 1);
      const targetX = orbitRect.left + orbitRect.width * 0.5 + progress * 42;
      const targetY = orbitRect.top + orbitRect.height * 0.4 - progress * 240;
      this.applyGazeTowards(targetX, targetY);
      if (progress < 1 && this.scene === 'wishes' && !document.hidden) {
        this.lanternFrame = requestAnimationFrame(follow);
      } else {
        this.lanternFrame = 0;
        this.setMood('happy', { particles: 'heart', particleCount: 2 });
      }
    };
    this.lanternFrame = requestAnimationFrame(follow);
  }

  lookAtElement(element) {
    if (!element || this.motion.matches || document.hidden) return;
    const rect = element.getBoundingClientRect();
    if (!rect.width && !rect.height) return;
    this.applyGazeTowards(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  trackPointer(clientX, clientY) {
    if (document.hidden || this.motion.matches || !this.isInteractiveScene()) return;
    if (this.lanternFrame) return;
    this.lastPointerMove = performance.now();
    this.pointer = { x: clientX, y: clientY };
    if (this.gazeFrame) return;
    this.gazeFrame = requestAnimationFrame(() => {
      this.gazeFrame = 0;
      if (!this.pointer) return;
      this.applyGazeTowards(this.pointer.x, this.pointer.y);
    });
  }

  applyGazeTowards(targetX, targetY) {
    if (!this.body) return;
    const { x, y, width, height } = this.body.getBoundingClientRect();
    if (!width) return;
    const dx = targetX - (x + width / 2);
    const dy = targetY - (y + height * 0.44);
    const maxX = width * 0.052;
    const maxY = width * 0.036;
    const eyeX = clamp(dx / 17, -maxX, maxX);
    const eyeY = clamp(dy / 21, -maxY, maxY);
    const tilt = clamp(dx / 95, -3.5, 3.5);
    this.body.style.setProperty('--eye-x', `${eyeX.toFixed(2)}px`);
    this.body.style.setProperty('--eye-y', `${eyeY.toFixed(2)}px`);
    this.body.style.setProperty('--look-tilt', `${tilt.toFixed(2)}deg`);
  }

  resetGaze() {
    if (!this.body) return;
    this.pointer = null;
    this.body.style.removeProperty('--eye-x');
    this.body.style.removeProperty('--eye-y');
    this.body.style.removeProperty('--look-tilt');
  }

  clearAction() {
    clearTimeout(this.actionTimer);
    this.bob?.classList.remove(
      'act-bounce', 'act-joy', 'act-jump', 'act-shake', 'act-huff', 'act-stomp', 'act-nervous', 'act-shock', 'act-wave'
    );
  }

  triggerAction(className, durationMs = 600) {
    if (!this.bob || this.motion.matches) return;
    this.clearAction();
    void this.bob.offsetWidth;
    this.bob.classList.add(className);
    this.actionTimer = setTimeout(() => {
      this.bob.classList.remove(className);
    }, durationMs);
  }

  blinkOnce(doubleBlink = false) {
    if (!this.body || this.motion.matches || document.hidden) return;
    if (['sleepy', 'happy', 'dancing', 'surprised'].includes(this.state)) return;
    clearTimeout(this.blinkResetTimer);
    clearTimeout(this.doubleBlinkTimer);
    this.body.classList.add('is-blinking');
    this.blinkResetTimer = setTimeout(() => {
      this.body.classList.remove('is-blinking');
      if (doubleBlink) {
        this.doubleBlinkTimer = setTimeout(() => {
          this.body.classList.add('is-blinking');
          this.blinkResetTimer = setTimeout(() => {
            this.body.classList.remove('is-blinking');
          }, 115);
        }, 145);
      }
    }, 125);
  }

  scheduleBlink() {
    clearTimeout(this.blinkTimer);
    if (document.hidden || this.motion.matches) return;
    const delay = 2100 + Math.random() * 3900;
    this.blinkTimer = setTimeout(() => {
      this.blinkOnce(Math.random() < 0.24);
      this.scheduleBlink();
    }, delay);
  }

  scheduleIdleBehavior() {
    clearTimeout(this.idleBehaviorTimer);
    if (document.hidden || this.motion.matches) return;
    const delay = 4400 + Math.random() * 4800;
    this.idleBehaviorTimer = setTimeout(() => {
      if (
        this.isInteractiveScene() &&
        !this.lanternFrame &&
        performance.now() - this.lastPointerMove > 2800 &&
        performance.now() >= this.scriptedLockUntil &&
        (this.state === 'idle' || this.state === 'curious')
      ) {
        const roll = Math.random();
        if (roll < 0.42 && this.state === 'idle') {
          // Occasional curious head-tilt & asymmetrical glance
          this.setTemporaryState('curious', 1650);
          const { width } = this.body.getBoundingClientRect();
          if (width) {
            const dir = Math.random() < 0.5 ? -1 : 1;
            this.body.style.setProperty('--eye-x', `${(dir * width * 0.036).toFixed(2)}px`);
            this.body.style.setProperty('--eye-y', `${(-width * 0.015).toFixed(2)}px`);
            this.body.style.setProperty('--look-tilt', `${(dir * 3.2).toFixed(2)}deg`);
          }
        } else if (roll < 0.78) {
          const { width } = this.body.getBoundingClientRect();
          if (width) {
            const gx = (Math.random() - 0.5) * width * 0.065;
            const gy = (Math.random() - 0.5) * width * 0.035;
            this.body.style.setProperty('--eye-x', `${gx.toFixed(2)}px`);
            this.body.style.setProperty('--eye-y', `${gy.toFixed(2)}px`);
          }
        } else {
          this.resetGaze();
        }
      }
      this.scheduleIdleBehavior();
    }, delay);
  }

  spawnParticles(kind, count = 3) {
    if (!this.fxLayer || this.motion.matches || document.hidden) return;
    // Cap active DOM particles to avoid clutter
    while (this.fxLayer.childElementCount > 10) {
      this.fxLayer.firstElementChild?.remove();
    }
    const symbols = {
      heart: ['♥', '♡', '♥'],
      spark: ['✦', '✧', '⋆'],
      zzz: ['Z', 'z', 'z'],
      puff: ['💢', '!', '✦'],
    }[kind] || ['✦'];

    for (let i = 0; i < count; i++) {
      const item = document.createElement('i');
      item.className = `tiny-particle is-${kind}`;
      item.textContent = symbols[i % symbols.length];
      const spreadX = kind === 'zzz'
        ? 18 + i * 10
        : (Math.random() - 0.5) * 64;
      const driftX = kind === 'zzz'
        ? 16 + Math.random() * 14
        : (Math.random() - 0.5) * 44;
      item.style.setProperty('--px', `${spreadX.toFixed(1)}px`);
      item.style.setProperty('--dx', `${driftX.toFixed(1)}px`);
      item.style.setProperty('--delay', `${(i * 110).toFixed(0)}ms`);
      this.fxLayer.append(item);
      item.addEventListener('animationend', () => item.remove(), { once: true });
    }
  }

  clearParticles() {
    this.fxLayer?.replaceChildren();
  }

  sound(cueName) {
    try {
      this.onSound?.(cueName);
    } catch {}
  }

  destroy() {
    this.pauseTimers();
    clearTimeout(this.stateRevertTimer);
    clearTimeout(this.actionTimer);
    clearTimeout(this.bubbleTimer);
    this.controller.abort();
  }
}
