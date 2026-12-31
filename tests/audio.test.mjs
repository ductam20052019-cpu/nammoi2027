import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const modulePath = process.env.TINY_PLAYWRIGHT_MODULE;
const { chromium, devices } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const url = process.env.TINY_TEST_URL || 'http://127.0.0.1:4174/';
const asset = new URL('assets/audio/tiny-2027-bgm.mp3', url).href;
let browser;

before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined,
    args: ['--autoplay-policy=user-gesture-required'],
  });
});
after(async () => { await browser?.close(); });

async function expectPlaying(page) {
  await page.waitForFunction(() => {
    const track = document.querySelector('#background-music');
    return !track.paused && !track.muted && track.volume > 0 && track.readyState >= 2;
  });
  const before = await page.locator('#background-music').evaluate(track => track.currentTime);
  await page.waitForFunction(start => {
    const track = document.querySelector('#background-music');
    const elapsed = (track.currentTime - start + track.duration) % track.duration;
    return !track.paused && !track.muted && elapsed >= .15;
  }, before);
}

for (const [profile, options] of [
  ['desktop', { viewport: { width: 1440, height: 900 } }],
  ['mobile', { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } }],
]) {
  test(`the soundtrack stays continuous through the whole ${profile} journey`, { timeout: 90_000 }, async t => {
    const page = await browser.newPage(options);
    t.after(() => page.close());
    const play = selector => profile === 'mobile' ? page.locator(selector).tap() : page.locator(selector).click();
    const errors = [];
    const responses = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
    page.on('response', response => {
      if (response.url() === asset) responses.push(response);
    });

    await page.addInitScript(() => {
      const mediaPlay = HTMLMediaElement.prototype.play;
      const effectStart = AudioBufferSourceNode.prototype.start;
      const toneStart = OscillatorNode.prototype.start;
      const probe = { tracks: [], requestTimes: [], wraps: 0, effects: [], errors: [] };
      window.musicProbe = probe;
      document.addEventListener('error', event => {
        if (event.target instanceof HTMLMediaElement) probe.errors.push(event.target.error?.message);
      }, true);
      HTMLMediaElement.prototype.play = function (...args) {
        probe.requestTimes.push(this.currentTime);
        if (!probe.tracks.includes(this)) {
          probe.tracks.push(this);
          let last;
          this.addEventListener('timeupdate', () => {
            if (last > this.duration - 1 && this.currentTime < 1) probe.wraps++;
            last = this.currentTime;
          });
        }
        return mediaPlay.apply(this, args);
      };
      const recordEffect = kind => {
        const track = document.querySelector('#background-music');
        if (track && !track.paused && !track.muted) {
          probe.effects.push({
            kind,
            scene: document.querySelector('#stage').dataset.scene,
            state: document.querySelector('#countdown').dataset.countdownState,
          });
        }
      };
      AudioBufferSourceNode.prototype.start = function (...args) {
        recordEffect('buffer');
        return effectStart.apply(this, args);
      };
      OscillatorNode.prototype.start = function (...args) {
        recordEffect('tone');
        return toneStart.apply(this, args);
      };
    });

    await page.goto(url);
    const track = page.locator('#background-music');
    assert.deepEqual(await track.evaluate(audio => ({ paused: audio.paused, time: audio.currentTime })), { paused: true, time: 0 });
    assert.equal(await page.evaluate(() => musicProbe.requestTimes.length), 0);
    await play('#wake-tiny');
    await expectPlaying(page);
    assert.equal(await track.evaluate(audio => audio.currentSrc), asset);
    assert.equal(await track.evaluate(audio => audio.loop), true);
    assert.ok(responses.some(response => response.ok() && /^audio\/(?:mpeg|mp3)/i.test(response.headers()['content-type'] || '')));

    await page.locator('#visitor-name').fill('Hà My');
    await expectPlaying(page);
    await play('#name-submit');
    await expectPlaying(page);
    const charge = page.locator('#stage[data-scene="charge"] #charge-button');
    await charge.waitFor();
    await play('.sound');
    await page.waitForFunction(() => {
      const audio = document.querySelector('#background-music');
      return audio.paused && audio.muted;
    });
    assert.equal(await page.locator('.sound').getAttribute('aria-pressed'), 'false');
    const mutedAt = await track.evaluate(audio => audio.currentTime);
    await delay(300);
    assert.equal(await track.evaluate(audio => audio.currentTime), mutedAt);
    await play('.sound');
    await expectPlaying(page);
    assert.equal(await page.evaluate(() => musicProbe.requestTimes.at(-1)), mutedAt);
    assert.equal(await page.locator('.sound').getAttribute('aria-pressed'), 'true');

    for (let i = 0; i < 10; i++) await charge.press('Enter');
    await play('#portal-button');
    await play('#farewell');
    await play('#experience-button');
    await page.locator('#countdown[data-countdown-state="MANUAL_COUNTDOWN"]').waitFor();
    await expectPlaying(page);
    await page.locator('#countdown[data-countdown-state="YEAR_TRANSITION"]').waitFor();
    await expectPlaying(page);
    await page.locator('#countdown[data-countdown-state="CELEBRATION"]').waitFor();
    await play('#firework-button');
    await page.waitForFunction(() => musicProbe.effects.some(effect => effect.state === 'CELEBRATION' && effect.kind === 'buffer'));
    assert.ok(await page.evaluate(() => musicProbe.effects.some(effect => effect.scene === 'charge' && effect.kind === 'tone')));
    await expectPlaying(page);

    await play('#flight-next');
    await play('#delivery');
    await play('#opening-envelope');
    await page.locator('.letter-stack[data-letter-phase="flap"]').waitFor();
    await expectPlaying(page);
    await play('#letter-next');
    await play('#wish-next');
    await page.locator('#final-title').waitFor();
    await expectPlaying(page);
    await page.waitForFunction(() => musicProbe.wraps >= 1);

    await play('#replay');
    await page.locator('#stage[data-scene="intro"] #wake-tiny').waitFor();
    await expectPlaying(page);
    await play('#wake-tiny');
    await expectPlaying(page);
    const { wraps, ...playback } = await page.evaluate(() => ({
      nodes: document.querySelectorAll('audio').length,
      tracks: musicProbe.tracks.length,
      requests: musicProbe.requestTimes.length,
      wraps: musicProbe.wraps,
      errors: musicProbe.errors,
    }));
    assert.deepEqual(playback, { nodes: 1, tracks: 1, requests: 2, errors: [] });
    assert.ok(wraps >= 1);
    assert.deepEqual(errors, []);
  });
}

test('a rejected play request retries on the next gesture on the same track', async t => {
  const page = await browser.newPage();
  t.after(() => page.close());
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    const original = HTMLMediaElement.prototype.play;
    window.playRequests = [];
    HTMLMediaElement.prototype.play = function (...args) {
      playRequests.push(this);
      if (playRequests.length === 1) return Promise.reject(new DOMException('Playback blocked', 'NotAllowedError'));
      return original.apply(this, args);
    };
  });
  await page.goto(url);
  await page.locator('#wake-tiny').click();
  assert.equal(await page.evaluate(() => playRequests.length), 1);
  assert.ok(await page.locator('#background-music').evaluate(track => track.paused));
  await page.mouse.click(25, 100);
  await expectPlaying(page);
  assert.ok(await page.evaluate(() => playRequests.length === 2 && playRequests[0] === playRequests[1]));
  assert.deepEqual(errors, []);
});
