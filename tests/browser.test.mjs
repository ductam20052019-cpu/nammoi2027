import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import config from '../config.js';

const modulePath = process.env.TINY_PLAYWRIGHT_MODULE;
const { chromium, devices } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const url = process.env.TINY_TEST_URL || 'http://127.0.0.1:4174/';
const shareUrl = 'https://tiny-giao-thua-2027.web.app/';
const launch = { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined };
let browser;

before(async () => { browser = await chromium.launch(launch); });
after(async () => { await browser?.close(); });

test('canonical and social preview URLs point to the Firebase production site', async t => {
  const page = await browser.newPage();
  t.after(() => page.close());
  await page.goto(new URL('?to=Tiny', url).href);
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), shareUrl);
  assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'), shareUrl);
  assert.equal(await page.locator('meta[property="og:image"]').getAttribute('content'), shareUrl + 'assets/images/social-preview.jpg');
});

async function chapter(page, id) {
  await page.locator(`#stage[data-scene="${id}"] #${id}`).waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => document.querySelectorAll('.scene:not([hidden])').length), 1);
  if (id !== 'countdown') {
    assert.equal(await page.locator('#countdown-clock:visible, #new-year-clock:visible').count(), 0);
  }
  if (id === 'intro') {
    assert.equal(await page.locator('#intro').innerText(), 'Chạm nhẹ để đánh thức Tiny...');
    assert.equal(await page.locator('#intro .opening-eye:visible').count(), 2);
    assert.equal(await page.locator('#stage').evaluate(el => getComputedStyle(el).backgroundColor), 'rgb(0, 0, 0)');
  }
}

async function noOverflow(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
}

async function chargeByKeyboard(page) {
  const button = page.locator('#charge-button');
  for (let i = 0; i < 10; i++) await button.press('Enter');
  assert.equal(await page.locator('#charge-meter').getAttribute('value'), '100');
  await page.locator('#portal-button').click();
}

async function wakeTiny(page, touch = false) {
  const wake = page.locator('#wake-tiny');
  if (touch) await wake.tap();
  else await wake.click();
  if (!await page.locator('#change-name').isVisible()) {
    const skip = page.locator('#name-skip');
    if (touch) await skip.tap();
    else await skip.click();
  }
  await chapter(page, 'charge');
}

async function reachClock(page) {
  await wakeTiny(page);
  await chargeByKeyboard(page);
  await page.locator('#farewell').click();
  await chapter(page, 'countdown');
  await page.locator('#experience-button').click();
}

for (const [layout, options] of [
  ['desktop', { viewport: { width: 1440, height: 900 } }],
  ['mobile', { ...devices['iPhone 13'], viewport: { width: 320, height: 568 } }],
]) {
  test(`scene transitions keep the countdown and envelope frames in order on ${layout}`, async t => {
    const page = await browser.newPage(options);
    t.after(() => page.close());
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.addInitScript(() => localStorage.setItem('tiny-2027:muted', 'true'));
    await page.clock.install({ time: new Date('2026-12-31T13:00:00Z') });
    await page.goto(url);
    const touch = layout === 'mobile';
    const activate = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
    const phase = name => page.locator(`#year-act[data-phase="${name}"]`).waitFor();
    const letterPhase = name => page.locator(`.letter-stack[data-letter-phase="${name}"]`).waitFor();

    async function assertClock(seconds) {
      const frame = await page.evaluate(() => ({
        countdown: document.querySelector('#countdown-clock b').textContent,
        phase: document.querySelector('#year-act').dataset.phase,
        visible: [...document.querySelectorAll('.year-horse,.goat-stage,.year-bubble,.tiny-speech,.tiny-quip')]
          .filter(element => element.checkVisibility({ opacityProperty: true, visibilityProperty: true }))
          .map(element => element.className),
        animations: document.querySelector('#year-act').getAnimations({ subtree: true }).length,
      }));
      assert.deepEqual(frame, { countdown: String(seconds), phase: 'ready', visible: [], animations: 0 });
      assert.ok(await page.locator('#countdown-clock').isVisible());
    }

    async function assertLetterBounds(selector, checkNavigation = false) {
      const heading = await page.locator('#letter-title').boundingBox();
      const element = await page.locator(selector).boundingBox();
      assert.ok(element && element.y + 1 >= heading.y + heading.height, `${selector} overlaps the heading`);
      await noOverflow(page);
      if (checkNavigation) {
        const next = await page.locator('#letter-next').boundingBox();
        assert.ok(next && next.y + 1 >= element.y + element.height, `${selector} overlaps navigation`);
      } else {
        assert.equal(await page.locator('#letter-next').isVisible(), false);
      }
    }

    async function checkOpenCard() {
      await letterPhase('open');
      await assertLetterBounds('#letter-paper', true);
      assert.deepEqual(await page.locator('#letter-copy p').allTextContents(), config.letter);
      assert.ok(await page.locator('#signature').isVisible());
      const card = await page.locator('#letter-paper').boundingBox();
      assert.ok(Math.abs(card.x + card.width / 2 - options.viewport.width / 2) < 2);
      await page.locator('#letter-next').scrollIntoViewIfNeeded();
      assert.ok(await page.locator('#letter-next').isVisible());
    }

    await chapter(page, 'intro');
    await wakeTiny(page, touch);
    await chargeByKeyboard(page);
    await activate('#farewell');
    await chapter(page, 'countdown');
    await activate('#experience-button');
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 300));
    for (let seconds = 10; seconds > 0; seconds--) {
      await assertClock(seconds);
      await page.clock.runFor(1_000);
    }

    await phase('entrance');
    assert.equal(await page.locator('#countdown-clock b').textContent(), '');
    assert.equal(await page.locator('#clock-view').isVisible(), false);
    assert.equal(await page.locator('#new-year').getAttribute('aria-label'), '2026');
    assert.ok(await page.locator('.year-six').isVisible());
    assert.ok(await page.locator('.year-horse svg').isVisible());
    assert.equal(await page.locator('.year-seven').isVisible(), false);
    await page.clock.resume();
    await page.waitForFunction(() => {
      const act = document.querySelector('#year-act');
      const goat = act.querySelector('.goat-stage');
      const dialogue = act.querySelector('.goat-bubble');
      return act.dataset.phase === 'entrance' && Number(getComputedStyle(goat).opacity) > .8 && Number(getComputedStyle(dialogue).opacity) > .5;
    });
    await phase('impact');
    assert.ok(await page.locator('.year-exit').evaluate(element => element.contains(document.querySelector('.year-horse')) && element.contains(document.querySelector('.year-six'))));
    assert.equal(await page.locator('.year-exit').evaluate(element => getComputedStyle(element).animationName), 'year-eject-arc');
    await phase('drop');
    assert.equal(await page.locator('.year-exit').isVisible(), false);
    assert.equal(await page.locator('.year-seven').evaluate(element => getComputedStyle(element).animationName), 'year-seven-bounce');
    await phase('complete');
    assert.ok(await page.locator('#stage.fireworks-playground #firework-button').isVisible());
    await activate('#celebration-experience');
    await assertClock(10);
    assert.equal(await page.locator('.goat-stage').getAttribute('data-trick'), null);
    assert.equal(await page.locator('#celebration').isVisible(), false);
    await page.clock.runFor(10_000);
    await phase('complete');

    await activate('#flight-next');
    await chapter(page, 'flight');
    await page.clock.fastForward(3_000);
    await activate('#delivery');
    await chapter(page, 'letter');
    await letterPhase('closed');
    await page.clock.fastForward(2_000);
    await letterPhase('closed');
    assert.equal(await page.locator('#letter-paper').isVisible(), false);
    await assertLetterBounds('#opening-envelope');
    const target = await page.locator('#opening-envelope').boundingBox();
    await activate('#opening-envelope');
    assert.ok(await page.locator('#opening-envelope').isDisabled());
    for (let tap = 0; tap < 3; tap++) {
      if (touch) await page.touchscreen.tap(target.x + target.width / 2, target.y + target.height / 2);
      else await page.mouse.click(target.x + target.width / 2, target.y + target.height / 2);
    }
    await page.waitForFunction(() => document.querySelector('.letter-stack').dataset.letterPhase === 'flap'
      && getComputedStyle(document.querySelector('#opening-envelope .envelope-flap')).transform.startsWith('matrix3d'));
    await assertLetterBounds('#opening-envelope .envelope-flap');
    await page.waitForFunction(() => {
      const stack = document.querySelector('.letter-stack');
      const insert = stack.querySelector('.envelope-insert');
      const envelope = stack.querySelector('.envelope-back');
      return stack.dataset.letterPhase === 'extracting' && insert.getBoundingClientRect().top < envelope.getBoundingClientRect().top - 10;
    });
    const envelopeLayers = await page.locator('#opening-envelope').evaluate(element => (
      ['.envelope-flap', '.envelope-insert', '.envelope-front'].map(layer => Number(getComputedStyle(element.querySelector(layer)).zIndex))
    ));
    assert.ok(envelopeLayers[0] < envelopeLayers[1] && envelopeLayers[1] < envelopeLayers[2]);
    await assertLetterBounds('#opening-envelope .envelope-insert');
    await letterPhase('expanding');
    await assertLetterBounds('#letter-paper');
    await checkOpenCard();

    await activate('#letter-next');
    await activate('#wish-next');
    await chapter(page, 'final');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await activate('#replay');
    await chapter(page, 'intro');
    await wakeTiny(page, touch);
    await chargeByKeyboard(page);
    await activate('#farewell');
    await chapter(page, 'countdown');
    await activate('#experience-button');
    await page.clock.runFor(10_000);
    await activate('#flight-next');
    await activate('#delivery');
    await letterPhase('closed');
    assert.ok(await page.locator('#opening-envelope').isEnabled());
    assert.equal(await page.locator('#letter-paper').isVisible(), false);
    await activate('#opening-envelope');
    await checkOpenCard();
    assert.deepEqual(errors, []);
  });
}

for (const manual of [false, true]) {
  test(`Vietnam midnight while ${manual ? 'playing manually' : 'waiting for the live transition'}`, async t => {
    const page = await browser.newPage({ timezoneId: 'America/Los_Angeles', reducedMotion: 'reduce' });
    t.after(() => page.close());
    const midnight = Date.parse('2027-01-01T00:00:00+07:00');
    await page.clock.install({ time: new Date(midnight - 60_000) });
    await page.goto(url);
    await chapter(page, 'intro');
    await wakeTiny(page);
    await chargeByKeyboard(page);
    await chapter(page, 'memories');
    await page.clock.pauseAt(new Date(midnight - 12_500));
    await page.locator('#farewell').click();
    await page.clock.runFor(0);
    await chapter(page, 'countdown');
    const time = page.locator('#new-year-clock b');
    const state = () => page.locator('#countdown').getAttribute('data-countdown-state');
    const button = page.locator('#experience-button');
    const digit = page.locator('#countdown-clock b');
    assert.deepEqual(await time.allTextContents(), ['00', '00', '00', '13']);
    await page.clock.runFor(11_000);
    assert.equal(await state(), 'WAITING');
    assert.equal(await digit.isVisible(), false);
    assert.deepEqual(await time.allTextContents(), ['00', '00', '00', '02']);
    assert.equal(await button.textContent(), 'Trải nghiệm giao thừa ngay');
    if (manual) {
      await button.click();
      assert.equal(await digit.innerText(), '10');
      assert.equal(await page.locator('#clock-view').isVisible(), false);
      await page.clock.runFor(1500);
      assert.equal(await state(), 'MANUAL_COUNTDOWN');
      assert.equal(await digit.innerText(), '9');
      await page.clock.runFor(8499);
      assert.equal(await digit.innerText(), '1');
      assert.ok(await digit.isVisible());
      await page.clock.runFor(1);
    } else {
      await page.clock.runFor(1499);
      assert.equal(await state(), 'WAITING');
      assert.equal(await time.last().innerText(), '01');
      await page.emulateMedia({ reducedMotion: 'no-preference' });
      await page.clock.runFor(1);
      assert.equal(await state(), 'YEAR_TRANSITION');
      assert.equal(await page.locator('#year-act').getAttribute('data-phase'), 'entrance');
      await button.dispatchEvent('click');
      assert.equal(await state(), 'YEAR_TRANSITION');
      await page.clock.resume();
      await page.locator('#year-act[data-phase="complete"]').waitFor();
    }
    assert.equal(await state(), 'CELEBRATION');
    assert.equal(await page.locator('#clock-view').isVisible(), false);
    assert.equal(await digit.isVisible(), false);
    assert.ok(await page.locator('#celebration').isVisible());
  });
}

test('midnight during memories leaves the visitor there and offers replay on arrival', async t => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  t.after(() => page.close());
  const midnight = Date.parse('2027-01-01T00:00:00+07:00');
  await page.clock.install({ time: new Date(midnight - 60_000) });
  await page.goto(url);
  await wakeTiny(page);
  await chargeByKeyboard(page);
  await chapter(page, 'memories');
  await page.clock.pauseAt(new Date(midnight - 1));
  await page.clock.runFor(1);
  await chapter(page, 'memories');
  await page.locator('#farewell').click();
  await page.clock.runFor(0);
  await chapter(page, 'countdown');
  assert.equal(await page.locator('#countdown').getAttribute('data-countdown-state'), 'POST_MIDNIGHT');
  assert.equal(await page.locator('#new-year-welcome').innerText(), 'Chào mừng năm 2027!');
  assert.ok(await page.locator('#experience-button').isVisible());
  assert.equal(await page.locator('#new-year-clock:visible, #countdown-clock:visible').count(), 0);
});

async function verifyOpeningHandoff(page, touch = false) {
  await page.locator('#name-form').waitFor();
  assert.deepEqual(await page.locator('#greeting > div').allTextContents(), config.dialogue);
  await page.locator('#name-skip').click();
  await page.locator('.film[data-opening="reveal"] #intro-title').waitFor();
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('.sky')).opacity) > .9);
  await chapter(page, 'charge');
  const charge = page.locator('#charge-button');
  if (touch) await charge.tap();
  else await charge.click();
  assert.ok(Number(await page.locator('#charge-meter').getAttribute('value')) > 0);
}

test('a background click wakes Tiny and reaches interactive charging even when audio is denied', async t => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  t.after(() => page.close());
  await page.clock.setFixedTime(new Date('2026-12-31T20:00:00+07:00'));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    window.audioAttempts = 0;
    HTMLMediaElement.prototype.play = function () {
      window.audioAttempts++;
      return Promise.reject(new DOMException('Playback blocked', 'NotAllowedError'));
    };
  });
  await page.goto(url);
  await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('#wake-tiny span')).opacity) > .7);
  assert.equal(await page.evaluate(() => window.audioAttempts), 0);
  await page.mouse.click(25, 110);
  await page.locator('#opening-face[data-expression="surprised"]').waitFor();
  assert.equal(await page.evaluate(() => window.audioAttempts), 1);
  await page.mouse.click(30, 120, { clickCount: 2 });
  await verifyOpeningHandoff(page);
  assert.deepEqual(errors, []);
});

test('the sound-on link clears saved mute and still waits for a real wake gesture', async t => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  t.after(() => page.close());
  await page.addInitScript(() => {
    localStorage.setItem('tiny-2027:muted', 'true');
    const play = HTMLMediaElement.prototype.play;
    window.tinyTracks = [];
    HTMLMediaElement.prototype.play = function (...args) {
      window.tinyTracks.push(this);
      return play.apply(this, args);
    };
  });
  const address = new URL(url);
  address.searchParams.set('sound', 'on');
  address.searchParams.set('to', 'Tiny');
  await page.goto(address.href);
  assert.equal(new URL(page.url()).searchParams.has('sound'), false);
  assert.equal(new URL(page.url()).searchParams.get('to'), 'Tiny');
  assert.equal(await page.evaluate(() => localStorage.getItem('tiny-2027:muted')), 'false');
  assert.equal(await page.evaluate(() => window.tinyTracks.length), 0);
  await page.mouse.click(25, 110);
  await page.waitForFunction(() => window.tinyTracks.some(media =>
    media.currentSrc.endsWith('/tiny-2027-bgm.mp3') && media.currentTime > 0 && !media.paused && !media.muted && media.volume > 0
  ));
});

test('the soundtrack emits decoded audio when the effects AudioContext cannot resume', async t => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  t.after(() => page.close());
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const NativeContext = window.AudioContext;
    window.AudioContext = class extends NativeContext {
      constructor() {
        super();
        NativeContext.prototype.suspend.call(this);
      }
      resume() {
        return Promise.reject(new DOMException('Effects audio is blocked', 'NotAllowedError'));
      }
    };
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      if (!window.tinyAudioProbe) {
        const context = new NativeContext();
        const analyser = context.createAnalyser();
        const samples = new Float32Array(analyser.fftSize);
        window.tinyAudioProbe = { media: this, analyser, samples };
        context.resume().catch(() => {});
        this.addEventListener('playing', () => {
          const stream = this.captureStream();
          context.createMediaStreamSource(stream).connect(analyser);
        }, { once: true });
      }
      return play.apply(this, args);
    };
  });
  await page.goto(url);
  assert.equal(await page.evaluate(() => Boolean(window.tinyAudioProbe)), false);
  await page.mouse.click(25, 110);
  await page.waitForFunction(() => {
    const probe = window.tinyAudioProbe;
    if (!probe || probe.media.paused || probe.media.muted || probe.media.volume <= 0 || probe.media.currentTime < .25) return false;
    probe.analyser.getFloatTimeDomainData(probe.samples);
    return probe.samples.some(sample => Math.abs(sample) > .001);
  });
  await page.locator('#name-skip').click();
  await chapter(page, 'charge');
  assert.deepEqual(errors, []);
});

test('a touch on the opening is kept while the story script is still loading', async t => {
  const page = await browser.newPage({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
  t.after(() => page.close());
  await page.clock.setFixedTime(new Date('2026-12-31T20:00:00+07:00'));
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let releaseScript;
  const scriptCanLoad = new Promise(resolve => { releaseScript = resolve; });
  await page.route(address => address.pathname.endsWith('/script.js'), async route => {
    await scriptCanLoad;
    await route.continue();
  });
  try {
    await page.goto(url, { waitUntil: 'commit' });
    await page.waitForFunction(() => Number(getComputedStyle(document.querySelector('#wake-tiny span')).opacity) > .7);
    await page.touchscreen.tap(195, 422);
    await page.locator('#opening-face[data-expression="surprised"]').waitFor({ timeout: 1000 });
    assert.equal(await page.locator('#wake-tiny').isVisible(), false);
    await page.waitForFunction(() => {
      const music = document.querySelector('#background-music');
      return !music.paused && !music.muted && music.currentTime > .15;
    });
    await page.evaluate(() => { window.earlyMusic = document.querySelector('#background-music'); });
  } finally {
    releaseScript();
  }
  await page.waitForLoadState('domcontentloaded');
  await verifyOpeningHandoff(page, true);
  assert.ok(await page.evaluate(() => earlyMusic === document.querySelector('#background-music') && !earlyMusic.paused));
  assert.deepEqual(errors, []);
});

test('desktop runs the eight scenes with audio, a personal letter and a replay', async t => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  t.after(() => context.close());
  const page = await context.newPage();
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => { if (message.type() === 'error') diagnostics.push(message.text()); });
  page.on('requestfailed', request => {
    if (request.failure()?.errorText !== 'net::ERR_ABORTED') diagnostics.push(request.url());
  });
  page.on('response', response => { if (response.status() >= 400) diagnostics.push(`${response.status()} ${response.url()}`); });
  await page.addInitScript(() => {
    window.tinyMedia = [];
    Object.defineProperty(navigator, 'share', { value: undefined });
    const original = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      window.tinyMedia.push(this);
      return original.apply(this, args);
    };
  });
  await page.clock.install({ time: new Date('2026-12-30T16:53:15.000Z') });
  await page.goto(new URL('?to=Ng%E1%BB%8Dc', url).href);
  await chapter(page, 'intro');
  assert.equal(await page.evaluate(() => window.tinyMedia.length), 0);
  assert.equal(await page.locator('.film').getAttribute('data-opening'), 'sleep');
  assert.equal(await page.locator('header, .wordmark, #stage .frame').count(), 0);
  assert.equal(await page.locator('.sound').isVisible(), false);
  assert.equal(await page.locator('.sky').evaluate(el => getComputedStyle(el).opacity), '0');
  assert.equal(await page.locator('.tiny-set').evaluate(el => getComputedStyle(el).opacity), '0');
  await page.locator('#opening-face.blinking').waitFor();
  await page.mouse.move(1210, 250);
  await page.waitForFunction(() => parseFloat(document.querySelector('#opening-face').style.getPropertyValue('--look-x')) > 0);
  await page.locator('#wake-tiny').click();
  await page.locator('#opening-face[data-expression="surprised"]').waitFor();
  await page.mouse.click(940, 460);
  assert.equal(await page.locator('.film').getAttribute('data-opening'), 'dialogue');
  await page.locator('#opening-face[data-expression="happy"]').waitFor();
  await page.locator('#name-form').waitFor();
  assert.equal(await page.locator('#visitor-name').inputValue(), 'Ngọc');
  await page.locator('#visitor-name').press('Enter');
  await page.locator('#greeting').getByText('À há, Ngọc hả!', { exact: true }).waitFor();
  await page.locator('.film[data-opening="embers"]').waitFor();
  await page.locator('.film[data-opening="reveal"] #intro-title').waitFor();
  await chapter(page, 'charge');
  await page.waitForFunction(() => window.tinyMedia.some(media => media.currentTime > 0 && !media.paused));
  await page.locator('.sound').click();
  assert.equal(await page.locator('.sound').getAttribute('aria-pressed'), 'false');
  assert.ok(await page.evaluate(() => window.tinyMedia.every(media => media.paused)));
  await page.locator('.sound').click();
  await page.waitForFunction(() => window.tinyMedia.some(media => !media.paused));

  const bounds = await page.locator('#charge-button').boundingBox();
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  await page.locator('#portal-button').waitFor();
  await page.mouse.up();
  assert.equal(await page.locator('#charge-value').textContent(), '100%');
  await page.locator('#portal-button').click();
  await chapter(page, 'memories');
  assert.equal(await page.locator('#memories :is(figure, picture, img)').count(), 0);
  assert.equal(await page.locator('#reflections p').count(), 4);
  await page.locator('#farewell').click();
  await page.locator('#stage[data-scene="memories"].dissolving').waitFor();
  await chapter(page, 'countdown');
  await page.locator('#experience-button').click();
  assert.equal(await page.locator('#countdown-clock b').textContent(), '10');
  await page.clock.runFor(10_000);
  await page.locator('#new-year').waitFor();
  await page.locator('#flight-next').click();
  await chapter(page, 'flight');
  await page.locator('#delivery').click();
  await chapter(page, 'letter');
  await page.locator('#opening-envelope').click();
  await page.locator('#letter-next').waitFor();
  assert.equal(await page.locator('#recipient').textContent(), 'Gửi Ngọc,');
  assert.match(await page.locator('#letter-copy').textContent(), /Happy New Year 2027!/);
  await page.locator('#letter-next').click();
  await chapter(page, 'wishes');
  await page.locator('#wish').fill('Mong cả nhà bình an.');
  await page.getByRole('button', { name: /Thả điều ước/ }).click();
  assert.match(await page.locator('#wish-status').textContent(), /được lưu trên thiết bị này/);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('tiny-2027:wishes'))[0].text), 'Mong cả nhà bình an.');
  await page.locator('#wish-next').click();
  await chapter(page, 'final');
  await page.locator('#share').click();
  await page.getByText('Đã sao chép link! Gửi cho bạn bè cùng đón năm mới nhé!', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), shareUrl);
  await noOverflow(page);
  const trackAtReplay = await page.evaluateHandle(() => document.querySelector('#background-music'));
  await page.locator('#replay').click();
  await chapter(page, 'intro');
  assert.equal(await page.locator('.film').getAttribute('data-opening'), 'sleep');
  assert.ok(await trackAtReplay.evaluate(track => !track.paused && !track.muted && track === document.querySelector('#background-music')));
  await trackAtReplay.dispose();
  await wakeTiny(page);
  await chapter(page, 'charge');
  assert.equal(await page.locator('#charge-value').textContent(), '0%');
  assert.deepEqual(diagnostics, []);
});

test('compact touch layout, post-midnight entry, HTML-safe recipient and unavailable storage', async t => {
  const page = await browser.newPage({
    ...devices['iPhone 13'], viewport: { width: 320, height: 568 }, reducedMotion: 'reduce',
  });
  t.after(() => page.close());
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new Error('Storage blocked'); };
    window.tinyShares = [];
    window.clipboardAttempts = 0;
    Object.defineProperty(navigator, 'share', { value: async data => {
      window.tinyShares.push(data);
      if (window.tinyShares.length === 1) throw new DOMException('Cancelled', 'AbortError');
    } });
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: async () => { window.clipboardAttempts++; } } });
  });
  const recipient = '<svg data-test="ngoc">';
  await page.clock.install({ time: new Date('2027-01-01T02:05:00.000Z') });
  await page.goto(url);
  await chapter(page, 'intro');
  await noOverflow(page);
  await page.locator('#wake-tiny').tap();
  await page.locator('#visitor-name').fill(recipient);
  await page.locator('#name-submit').tap();
  await chapter(page, 'charge');
  for (let i = 0; i < 10; i++) await page.locator('#charge-button').tap();
  assert.equal(await page.locator('#charge-value').textContent(), '100%');
  await page.locator('#portal-button').tap();
  await noOverflow(page);
  await page.locator('#farewell').tap();
  await chapter(page, 'countdown');
  assert.ok(await page.locator('#new-year-welcome').isVisible());
  assert.equal(await page.locator('#experience-button').textContent(), 'Trải nghiệm lại giao thừa');
  await page.clock.runFor(12_000);
  assert.equal(await page.locator('#countdown').getAttribute('data-countdown-state'), 'POST_MIDNIGHT');
  await page.locator('#experience-button').tap();
  await page.clock.runFor(10_000);
  await page.locator('#new-year').waitFor();
  await noOverflow(page);
  await page.locator('#flight-next').tap();
  await page.locator('#delivery').tap();
  await page.locator('#opening-envelope').tap();
  await page.locator('#letter-paper').waitFor();
  assert.equal(await page.locator('#recipient').textContent(), `Gửi ${recipient},`);
  assert.equal(await page.locator('#recipient svg').count(), 0);
  await noOverflow(page);
  await page.locator('#letter-next').tap();
  await page.locator('#wish').fill('Một năm khỏe mạnh.');
  await page.getByRole('button', { name: /Thả điều ước/ }).tap();
  assert.match(await page.locator('#wish-status').textContent(), /chặn lưu/);
  await page.locator('#wish-next').tap();
  await chapter(page, 'final');
  await page.locator('#share').tap();
  assert.equal(await page.locator('#share-status').textContent(), '');
  assert.equal(await page.evaluate(() => window.clipboardAttempts), 0);
  await page.locator('#share').tap();
  const shares = await page.evaluate(() => window.tinyShares);
  assert.equal(shares.length, 2);
  assert.deepEqual(shares[1], {
    title: 'Chúc mừng năm mới 2027!',
    text: 'Mình gửi bạn một món quà nhỏ đầu năm. Cùng đón năm 2027 nhé!',
    url: shareUrl,
  });
  await noOverflow(page);
  await page.locator('#replay').tap();
  await chapter(page, 'intro');
});

test('visitors can copy the share link manually when native sharing and clipboard are unavailable', async t => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  t.after(() => page.close());
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: undefined });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: () => Promise.reject(new Error('Clipboard denied')) },
    });
  });
  await page.clock.install({ time: new Date('2027-01-01T00:05:00+07:00') });
  const address = new URL('?to=Minh', url).href;
  await page.goto(address);
  await reachClock(page);
  await page.clock.runFor(10_000);
  await page.locator('#flight-next').click();
  await page.locator('#delivery').click();
  await page.locator('#opening-envelope').click();
  await page.locator('#letter-next').click();
  await page.locator('#wish-next').click();
  await page.locator('#share').click();
  const link = page.locator('#share-link');
  await link.waitFor({ state: 'visible' });
  assert.equal(await link.inputValue(), shareUrl);
  assert.match(await page.locator('#share-status').textContent(), /Sao chép liên kết/);
});

test('the final sky and fireworks button work by touch without firing on share or replay', async t => {
  const page = await browser.newPage({ ...devices['Pixel 7'], viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });
  t.after(() => page.close());
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', { value: async () => {} });
  });
  await page.clock.install({ time: new Date('2027-01-01T00:05:00+07:00') });
  await page.goto(url);
  await page.evaluate(async () => {
    const { NightEffects } = await import('./night.js?v=2027-playground-2');
    const launchAt = NightEffects.prototype.launchAt;
    window.finalShots = [];
    NightEffects.prototype.launchAt = function (px, py, options) {
      const launched = launchAt.call(this, px, py, options);
      if (launched) {
        const { x, y } = this.rockets.at(-1);
        window.finalShots.push([x * this.w, y * this.h]);
      }
      return launched;
    };
  });
  await wakeTiny(page, true);
  await chargeByKeyboard(page);
  await page.locator('#farewell').tap();
  await chapter(page, 'countdown');
  await page.locator('#experience-button').tap();
  await page.clock.runFor(10_000);
  for (const id of ['flight-next', 'delivery', 'opening-envelope', 'letter-next', 'wish-next']) {
    await page.locator('#' + id).tap();
  }
  await chapter(page, 'final');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const shots = () => page.evaluate(() => window.finalShots);
  assert.equal(await page.locator('#final .firework-hint').textContent(), 'Chạm vào bầu trời để bắn pháo hoa!');
  const sky = await page.locator('#night').boundingBox();
  await page.touchscreen.tap(sky.x + 7, sky.y + 14);
  const [first] = await shots();
  assert.ok(Math.abs(first[0] - 7) < 2 && Math.abs(first[1] - 14) < 2);
  await page.getByRole('button', { name: 'Gửi cho bạn bè' }).tap();
  assert.equal((await shots()).length, 1);
  await page.getByRole('button', { name: 'Bắn pháo hoa' }).tap();
  const salvoCount = (await shots()).length;
  assert.ok(salvoCount >= 5);
  await page.clock.fastForward(120_000);
  await chapter(page, 'final');
  await noOverflow(page);
  await page.locator('#replay').tap();
  await chapter(page, 'intro');
  assert.equal((await shots()).length, salvoCount);
});

test('midnight particle fireworks follow the original horse/goat act, load real sound samples and replay', async t => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  t.after(() => page.close());
  const errors = [], samples = new Set();
  page.on('pageerror', error => errors.push(error.message));
  page.on('response', response => {
    if (response.ok() && /fireworks-(launch|boom|crackle)\.mp3$/.test(response.url())) samples.add(response.url().split('/').pop());
  });
  await page.clock.install({ time: new Date('2026-12-31T13:00:00.000Z') });
  await page.goto(url);
  await page.evaluate(async () => {
    const { Soundtrack } = await import('./audio.js?v=persistent-audio-1');
    window.midnightCues = [];
    const original = Soundtrack.prototype.firework;
    Soundtrack.prototype.firework = function (name, pan, amount) {
      window.midnightCues.push({ name, pan, amount, phase: document.querySelector('#year-act').dataset.phase });
      return original.call(this, name, pan, amount);
    };
  });
  await reachClock(page);
  await page.locator('.year-horse svg').waitFor({ state: 'attached' });
  await page.locator('.year-goat svg').waitFor({ state: 'attached' });
  await page.clock.runFor(10_000);
  await page.locator('#year-act[data-phase="complete"]').waitFor();
  await page.clock.runFor(3_000);
  const cues = await page.evaluate(() => window.midnightCues);
  assert.ok(cues.length > 8);
  assert.ok(cues.every(cue => cue.phase === 'complete'));
  assert.ok(cues.some(cue => cue.name === 'launch') && cues.some(cue => cue.name === 'boom'));
  assert.ok(cues.some(cue => cue.pan < 0) && cues.some(cue => cue.pan > 0));
  assert.deepEqual([...samples].sort(), ['fireworks-boom.mp3', 'fireworks-crackle.mp3', 'fireworks-launch.mp3']);
  await page.locator('#celebration-experience').click();
  const cueCount = await page.evaluate(() => window.midnightCues.length);
  await page.clock.runFor(1000);
  assert.equal(await page.evaluate(() => window.midnightCues.length), cueCount);
  await noOverflow(page);
  assert.deepEqual(errors, []);
});

test('Tiny reacts to taps, double taps, repeated taps, long press, inactivity, all 8 scenes and replay', async t => {
  const page = await browser.newPage({ ...devices['iPhone 13'], viewport: { width: 390, height: 844 } });
  t.after(() => page.close());
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.clock.install({ time: new Date('2026-12-31T16:55:00.000Z') });
  await page.goto(url);

  const tinySet = page.locator('.tiny-set');
  const speech = page.locator('.tiny-speech');
  async function tapTiny() {
    const box = await page.locator('.tiny').boundingBox();
    await page.touchscreen.tap(box.x + box.width * 0.5, box.y + box.height * 0.52);
  }

  // Scene 1: Intro -> sleepy, curious, excited
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'sleepy');
  await page.locator('#wake-tiny').tap();
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'curious');
  await page.clock.runFor(4500);
  await page.locator('#name-skip').tap();
  await page.clock.runFor(5000);
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'excited');
  await page.clock.runFor(4000);
  await chapter(page, 'charge');

  // Scene 2: Charge -> single tap, double tap, repeated taps, long press, inactivity sleep & wake
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'sleepy');

  // Pointer gaze tracking
  await page.mouse.move(360, 220);
  await page.waitForFunction(() => parseFloat(document.querySelector('.tiny').style.getPropertyValue('--eye-x')) > 0);

  // Inactivity -> sleepy + Zzz particles, then wake up immediately on tap
  await page.locator('#charge-button').tap();
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'curious');
  await page.clock.runFor(16_000);
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'sleepy');
  assert.ok(await page.locator('.tiny-particle.is-zzz').count() >= 1);
  await tapTiny();
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'surprised');
  assert.match(await speech.textContent(), /Mình tỉnh liền/);

  // Wait >1.4s then test Single Tap -> Double Tap -> Repeated Taps (annoyed -> forgive + cooldown)
  await page.clock.runFor(1600);
  await tapTiny();
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'surprised');
  await page.clock.runFor(150);
  await tapTiny();
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'happy');
  assert.ok(await page.locator('.tiny-particle.is-heart').count() >= 1);

  await page.clock.runFor(150);
  await tapTiny();
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'annoyed');
  assert.equal(await tinySet.getAttribute('data-annoy-level'), '1');
  await page.clock.runFor(150);
  await tapTiny();
  assert.equal(await tinySet.getAttribute('data-annoy-level'), '2');
  await page.clock.runFor(150);
  await tapTiny();
  assert.equal(await tinySet.getAttribute('data-annoy-level'), '3');
  await page.clock.runFor(150);
  await tapTiny();
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'happy');
  assert.equal(await speech.textContent(), 'Thôi, mình bỏ qua cho bạn đó!');

  // Cooldown finished -> Long press shake
  await page.clock.runFor(1500);
  const tBox = await page.locator('.tiny').boundingBox();
  await page.mouse.move(tBox.x + tBox.width * 0.5, tBox.y + tBox.height * 0.52);
  await page.mouse.down();
  await page.clock.runFor(520);
  assert.ok(await page.locator('.tiny-bob').evaluate(el => el.classList.contains('act-shake')));
  await page.mouse.up();

  // Finish charging to 100% -> jump + excited, without blocking button navigation
  for (let i = 0; i < 9; i++) await page.locator('#charge-button').tap();
  assert.equal(await page.locator('#charge-value').textContent(), '100%');
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'excited');
  await page.clock.runFor(500);
  await page.locator('#portal-button').tap();
  await page.clock.runFor(350);

  // Scene 3: Goodbye 2026 -> gentle emotional sad
  await chapter(page, 'memories');
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'sad');
  await page.locator('#farewell').tap();
  await page.clock.runFor(1300);

  // Scene 4: Countdown -> entrance -> impact shocked (surprised) -> fireworks dancing
  await chapter(page, 'countdown');
  await page.locator('#experience-button').tap();
  await page.clock.runFor(10_050);
  await page.locator('#year-act[data-phase="entrance"]').waitFor();
  await page.locator('#year-act[data-phase="impact"]').waitFor();
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'surprised');
  await page.locator('#year-act[data-phase="complete"]').waitFor();
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'dancing');
  await page.locator('#flight-next').tap();
  await page.clock.runFor(350);

  // Scene 5: Flight -> delivery excited
  await chapter(page, 'flight');
  await page.clock.runFor(2900);
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'excited');
  await page.locator('#delivery').tap();
  await page.clock.runFor(350);

  // Scene 6: Letter -> happy + hearts
  await chapter(page, 'letter');
  await page.locator('#opening-envelope').tap();
  await page.locator('#letter-next').waitFor();
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'happy');
  assert.ok(await page.locator('.tiny-particle.is-heart').count() >= 1);
  await page.locator('#letter-next').tap();
  await page.clock.runFor(350);

  // Scene 7: Wishes -> watches released lantern
  await chapter(page, 'wishes');
  await page.locator('#wish').fill('Năm mới bình an và nhiều niềm vui!');
  await page.getByRole('button', { name: /Thả điều ước/ }).tap();
  await page.clock.runFor(400);
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'excited');
  await page.locator('#wish-next').tap();
  await page.clock.runFor(350);

  // Scene 8: Final -> dancing + replay -> still interactive after replay!
  await chapter(page, 'final');
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'dancing');
  assert.equal(await page.evaluate(() => /\bcậu\b/i.test(document.body.innerText)), false);
  await noOverflow(page);

  await page.locator('#replay').tap();
  await page.clock.runFor(350);
  await chapter(page, 'intro');
  await page.locator('#wake-tiny').tap();
  await page.clock.runFor(11_800);
  await chapter(page, 'charge');
  await tapTiny();
  assert.equal(await tinySet.getAttribute('data-tiny-state'), 'surprised');
  assert.ok(await speech.evaluate(el => el.classList.contains('is-visible')));
  assert.deepEqual(errors, []);
});

test('interactive 2027 fireworks playground launches exact-coordinate and salvo fireworks, goat tricks and cleans up', async t => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  t.after(() => page.close());
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  await page.clock.install({ time: new Date('2027-01-01T00:05:00+07:00') });
  await page.goto(url);
  await page.evaluate(async () => {
    const { NightEffects } = await import('./night.js?v=2027-playground-2');
    window.launchedCoords = [];
    const origLaunchAt = NightEffects.prototype.launchAt;
    NightEffects.prototype.launchAt = function (px, py, opts) {
      window.launchedCoords.push({ px, py, pattern: opts?.pattern || 'cycle' });
      window.lastSky = this;
      return origLaunchAt.call(this, px, py, opts);
    };
  });

  await reachClock(page);
  await page.clock.runFor(10_000);
  await page.locator('#year-act[data-phase="complete"]').waitFor();

  // Full-bleed celebration without a decorative frame or Tiny's circular halo
  assert.equal(await page.locator('#stage .frame').count(), 0);
  assert.equal(await page.locator('#stage').evaluate(el => getComputedStyle(el).borderTopWidth), '0px');
  assert.equal(await page.locator('.tiny-set .halo').first().isVisible(), false);

  // Soft cream-to-gold 2027 typography (no heavy purple or thick orange text-shadow)
  const yearShadow = await page.locator('#new-year').evaluate(el => getComputedStyle(el).textShadow);
  assert.equal(yearShadow, 'none');

  // Subtle instruction & prominent firework button with inline SVG icon (no emoji)
  await page.locator('#firework-hint').waitFor({ state: 'visible' });
  assert.equal(await page.locator('#firework-hint').textContent(), 'Chạm vào bầu trời để bắn pháo hoa!');
  const fwBtn = page.locator('#firework-button');
  await fwBtn.waitFor({ state: 'visible' });
  assert.match(await fwBtn.textContent(), /Bắn pháo hoa/);
  assert.equal(await fwBtn.locator('svg.firework-icon').count(), 1);
  assert.equal(/🎆/.test(await fwBtn.textContent()), false);

  // Exact-coordinate sky click launches firework at exact canvas coordinates
  const stageBox = await page.locator('#stage').boundingBox();
  const clickX = stageBox.x + 260;
  const clickY = stageBox.y + 180;
  await page.mouse.click(clickX, clickY);
  const firstShot = await page.evaluate(() => window.launchedCoords[0]);
  assert.ok(Math.abs(firstShot.px - 260) <= 2);
  assert.ok(Math.abs(firstShot.py - 180) <= 2);

  // Tiny reacts happily with playful Vietnamese firework dialogue
  assert.equal(await page.locator('.tiny-set').getAttribute('data-tiny-state'), 'happy');
  assert.ok(await page.locator('.tiny-speech').evaluate(el => el.classList.contains('is-visible')));

  // Prominent button press launches multiple colorful fireworks across the sky (including heart & starburst)
  await fwBtn.click();
  const afterSalvo = await page.evaluate(() => window.launchedCoords);
  assert.ok(afterSalvo.length >= 6);
  assert.ok(afterSalvo.some(s => s.pattern === 'heart') && afterSalvo.some(s => s.pattern === 'starburst'));

  // Clicking the goat triggers a funny jumping/dancing trick
  await page.locator('.goat-stage').click();
  assert.ok(['jump', 'jig', 'buck'].includes(await page.locator('.goat-stage').getAttribute('data-trick')));

  // Rapid repeated presses stay bounded under particle limit and do not auto-advance scene
  for (let i = 0; i < 8; i++) await fwBtn.click();
  await page.clock.runFor(900);
  const activeCounts = await page.evaluate(() => ({
    rockets: window.lastSky.rockets.length,
    bits: window.lastSky.bits.length,
  }));
  assert.ok(activeCounts.rockets <= 26);
  assert.ok(activeCounts.bits <= 1100);
  await chapter(page, 'countdown');

  // Navigation buttons still work and clean up particles upon leaving scene
  await page.locator('#flight-next').click();
  await page.clock.runFor(400);
  await chapter(page, 'flight');
  assert.equal(await page.evaluate(() => {
    const { rockets, bits } = window.lastSky;
    return rockets.length + bits.filter(({ kind }) => kind === 'firework' || kind === 'confetti').length;
  }), 0);
  assert.deepEqual(errors, []);
});
