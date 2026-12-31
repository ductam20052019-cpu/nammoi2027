import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdir, mkdtemp, realpath, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';

const modulePath = process.env.TINY_PLAYWRIGHT_MODULE;
const { chromium } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const url = process.env.TINY_TEST_URL || 'http://127.0.0.1:4174/';
const executable = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || chromium.executablePath();
const expectedDigits = ['10', '9', '8', '7', '6', '5', '4', '3', '2', '1'];
const dates = [
  ['December 31 before midnight', '2026-12-31T23:59:40+07:00', 'Asia/Ho_Chi_Minh'],
  ['January 1 exactly at midnight', '2027-01-01T00:00:00+07:00', 'Asia/Ho_Chi_Minh'],
  ['January 1 after midnight', '2027-01-01T00:05:00+07:00', 'Asia/Tokyo'],
  ['January 2', '2027-01-02T09:00:00+07:00', 'Europe/Paris'],
  ['January 6', '2027-01-06T12:00:00+07:00', 'America/New_York'],
  ['July 15', '2027-07-15T12:00:00+07:00', 'America/Los_Angeles'],
];

function debugEndpoint(chrome) {
  return new Promise((resolve, reject) => {
    let output = '';
    const timeout = setTimeout(() => reject(new Error('Chrome DevTools did not start.')), 15_000);
    chrome.once('error', error => { clearTimeout(timeout); reject(error); });
    chrome.once('exit', code => { clearTimeout(timeout); reject(new Error(`Chrome exited with code ${code}.`)); });
    chrome.stderr.on('data', chunk => {
      output += chunk;
      const match = output.match(/DevTools listening on (ws:\/\/\S+)/);
      if (!match) return;
      clearTimeout(timeout);
      resolve(match[1]);
    });
  });
}

async function openTabs(t) {
  const tempRoot = await realpath(tmpdir());
  const profile = await mkdtemp(join(tempRoot, 'tiny-countdown-'));
  const chrome = spawn(executable, [
    '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', 'about:blank',
  ], { windowsHide: true });
  const exited = once(chrome, 'exit').catch(() => {});
  t.after(async () => {
    chrome.kill();
    await exited;
    const resolved = await realpath(profile);
    assert.equal(dirname(resolved), tempRoot);
    assert.match(relative(tempRoot, resolved), /^tiny-countdown-[a-zA-Z0-9]+$/);
    await rm(resolved, { recursive: true, force: true, maxRetries: 5 });
  });

  // A default Playwright launch emulates focus. A clean Chrome window exposes native tab visibility.
  const browser = await chromium.connectOverCDP(await debugEndpoint(chrome), { noDefaults: true });
  const context = browser.contexts()[0];
  const page = context.pages()[0];
  await page.setContent('<a href="about:blank" target="_blank">Open background test tab</a>');
  const [other] = await Promise.all([
    context.waitForEvent('page'), page.getByText('Open background test tab').click(),
  ]);
  await page.bringToFront();
  return { page, other, devtools: await context.newCDPSession(page) };
}

async function startTrace(page) {
  await page.evaluate(() => {
    const stage = document.querySelector('#stage');
    const scene = document.querySelector('#countdown');
    const clock = scene.querySelector('#countdown-clock');
    const waiting = scene.querySelector('#clock-view');
    const digit = clock.querySelector('b');
    const act = scene.querySelector('#year-act');
    const horse = act.querySelector('.year-horse');
    const goat = act.querySelector('.goat-stage');
    const visible = element => element.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const events = [];
    const record = (event, ms = performance.now()) => events.push({
      event, ms, hidden: document.hidden,
      scene: stage.dataset.scene,
      state: scene.dataset.countdownState || null,
      phase: act.dataset.phase,
      digit: digit.textContent,
      clockVisible: visible(clock),
      waitingVisible: visible(waiting),
      horseVisible: visible(horse),
      goatVisible: visible(goat),
    });
    const observer = new MutationObserver(() => record('render'));
    observer.observe(stage, { attributes: true, attributeFilter: ['data-scene'] });
    observer.observe(scene, { attributes: true, attributeFilter: ['data-countdown-state'] });
    observer.observe(act, { attributes: true, attributeFilter: ['data-phase'] });
    observer.observe(digit, { childList: true });
    document.addEventListener('visibilitychange', event => record('visibility', event.timeStamp));
    window.countdownTrace = events;
    record('start');
  });
}

async function rapidClicks(page) {
  const { x, y, width, height } = await page.locator('#countdown-clock').boundingBox();
  await page.mouse.click(x + width / 2, y + height / 2, { clickCount: 3 });
  // Dispatching old navigation events must also be harmless while the controls are disabled.
  await page.locator('#portal-button').dispatchEvent('click');
  await page.locator('#experience-button').dispatchEvent('click');
  await page.locator('#flight-next').dispatchEvent('click');
  await page.locator('#celebration-experience').dispatchEvent('click');
}

function verifyPlayback(events, expectBackground) {
  const phaseChanges = events.filter((event, i) => i === 0 || event.phase !== events[i - 1].phase);
  assert.deepEqual(phaseChanges.map(event => event.phase), ['ready', 'entrance', 'impact', 'drop', 'complete']);
  assert.equal(events.filter(event => event.state === 'YEAR_TRANSITION' && event.phase === 'entrance' && event.event === 'render').length, 1);
  const counts = events.filter(event => event.state === 'MANUAL_COUNTDOWN');
  assert.ok(events.every(event => !(event.clockVisible && event.waitingVisible)));
  assert.ok(counts.every(event => event.scene === 'countdown' && event.clockVisible && !event.horseVisible && !event.goatVisible));
  const digits = counts.filter((event, i) => i === 0 || event.digit !== counts[i - 1].digit);
  assert.deepEqual(digits.map(event => event.digit), expectedDigits);
  const entrance = phaseChanges[1];
  assert.equal(entrance.state, 'YEAR_TRANSITION');
  assert.equal(entrance.clockVisible, false);
  assert.equal(entrance.digit, '');
  assert.equal(phaseChanges.at(-1).state, 'CELEBRATION');
  const visibility = events.filter(event => event.event === 'visibility');
  assert.deepEqual(visibility.map(event => event.hidden), expectBackground ? [true, false] : []);
  let hiddenTime = 0;
  if (expectBackground) {
    assert.equal(visibility[0].digit, visibility[1].digit);
    hiddenTime = visibility[1].ms - visibility[0].ms;
    assert.ok(hiddenTime >= 2_000, `Only ${hiddenTime} ms in the background`);
  }

  const digitDurations = digits.map((entry, i) => {
    const next = digits[i + 1] || entrance;
    const hidden = expectBackground ? Math.max(0, Math.min(next.ms, visibility[1].ms) - Math.max(entry.ms, visibility[0].ms)) : 0;
    const visibleMs = next.ms - entry.ms - hidden;
    assert.ok(visibleMs >= 998, `Digit ${entry.digit} was visible for only ${visibleMs} ms`);
    return { digit: entry.digit, atMs: entry.ms, visibleMs };
  });
  const visibleMs = entrance.ms - digits[0].ms - hiddenTime;
  assert.ok(visibleMs >= 9_998, `Countdown lasted only ${visibleMs} visible ms`);
  return { visibleMs, hiddenTime, digitDurations, events };
}

test('independent countdown across simulated dates', { concurrency: 2 }, async t => {
  const startedAt = new Date().toISOString();
  const evidence = [];
  await Promise.all(dates.map(([label, date, timezoneId]) => t.test(label, { timeout: 100_000 }, async subtest => {
    const { page, other, devtools } = await openTabs(subtest);
    await devtools.send('Emulation.setTimezoneOverride', { timezoneId });
    await page.clock.setFixedTime(new Date(date));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => localStorage.setItem('tiny-2027:muted', 'true'));
    await page.route('**/assets/audio/**', route => route.abort());
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const failedScripts = [];
    page.on('requestfailed', request => {
      if (request.resourceType() === 'script') failedScripts.push(`${request.url()} ${request.failure()?.errorText}`);
    });
    assert.equal((await page.goto(url)).status(), 200);
    assert.equal(await page.locator('#countdown-clock').count(), 1,
      'Expected the current countdown source. Serve the current worktree root or rebuild dist before running this test.');
    await startTrace(page);
    assert.equal(await page.evaluate(() => new Date().toISOString()), new Date(date).toISOString());
    const wake = page.locator('#wake-tiny[data-ready="true"]');
    await wake.waitFor({ timeout: 15_000 }).catch(error => {
      throw new Error(JSON.stringify({ errors, failedScripts }), { cause: error });
    });
    const beforeMidnight = date.startsWith('2026');
    assert.equal(await page.locator('#new-year-clock:visible, #countdown-clock:visible').count(), 0);
    assert.equal(await page.locator('#intro').innerText(), 'Chạm nhẹ để đánh thức Tiny...');
    await wake.click();
    if (!beforeMidnight) {
      assert.deepEqual(await page.locator('#greeting > div').allTextContents(), [
        'Ơ, sang 2027 mất rồi à?',
        'Thôi kệ, mình đón giao thừa lại một lần nữa nhé!',
      ]);
    }
    const charge = page.locator('#stage[data-scene="charge"] #charge-button');
    await charge.waitFor();
    for (let i = 0; i < 10; i++) await charge.press('Enter');
    await page.locator('#portal-button').click();
    await page.locator('#stage[data-scene="memories"]').waitFor();
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.locator('#farewell').click({ clickCount: 3 });
    const experience = page.locator('#experience-button');
    await experience.waitFor();
    assert.equal(await page.locator('#countdown').getAttribute('data-countdown-state'), beforeMidnight ? 'WAITING' : 'POST_MIDNIGHT');
    assert.equal(await experience.textContent(), beforeMidnight ? 'Trải nghiệm giao thừa ngay' : 'Trải nghiệm lại giao thừa');
    assert.equal(await page.locator('#countdown-clock').isVisible(), false);
    assert.equal(await page.locator('#new-year-welcome').isVisible(), !beforeMidnight);
    assert.equal(await page.locator('#new-year-clock').isVisible(), beforeMidnight);
    if (beforeMidnight) assert.deepEqual(await page.locator('#new-year-clock b').allTextContents(), ['00', '00', '00', '20']);
    await experience.dblclick();
    await page.locator('#countdown-clock').waitFor();
    assert.equal(await page.locator('#clock-view').isVisible(), false);
    await rapidClicks(page);
    await page.waitForFunction(() => document.querySelector('#countdown-clock b').textContent === '7');
    if (beforeMidnight) await page.clock.setFixedTime(new Date('2027-01-01T00:00:00+07:00'));
    await delay(200);
    await other.bringToFront();
    await page.waitForFunction(() => document.hidden, null, { polling: 50 });
    const pausedDigit = await page.locator('#countdown-clock b').textContent();
    await delay(2_250);
    assert.equal(await page.locator('#countdown-clock b').textContent(), pausedDigit);
    await page.bringToFront();
    await page.waitForFunction(() => !document.hidden);

    await page.locator('#countdown[data-countdown-state="YEAR_TRANSITION"]').waitFor();
    assert.equal(await page.locator('#new-year-clock').isVisible(), false);
    await page.locator('#portal-button').dispatchEvent('click');
    await page.locator('#flight-next').dispatchEvent('click');
    await page.locator('#celebration-experience').waitFor();
    await delay(500);
    assert.equal(await page.locator('#stage').getAttribute('data-scene'), 'countdown');
    const firstTrace = await page.evaluate(() => window.countdownTrace.length);

    await page.locator('#celebration-experience').dblclick();
    assert.equal(await page.locator('#countdown-clock b').textContent(), '10');
    assert.equal(await page.locator('#clock-view').isVisible(), false);
    await rapidClicks(page);
    await page.locator('#firework-button').waitFor();
    await page.locator('#firework-button').click();
    assert.equal(await page.locator('#stage').getAttribute('data-scene'), 'countdown');
    const replayEnd = await page.evaluate(() => window.countdownTrace.length);
    await page.locator('#flight-next').click();
    await page.locator('#flight').waitFor();
    const trace = await page.evaluate(() => window.countdownTrace);
    const scenes = trace.filter((event, i) => i === 0 || event.scene !== trace[i - 1].scene).map(event => event.scene);
    assert.deepEqual(scenes, ['intro', 'charge', 'memories', 'countdown', 'flight']);
    assert.deepEqual(errors, []);
    const first = verifyPlayback(trace.slice(0, firstTrace).filter(event => event.state), true);
    const replay = verifyPlayback(trace.slice(firstTrace, replayEnd), false);
    evidence.push({ label, date, timezoneId, scenes, first, replay });
  })));

  const evidencePath = process.env.TINY_COUNTDOWN_EVIDENCE;
  if (evidencePath) {
    await mkdir(dirname(evidencePath), { recursive: true });
    const cases = dates.flatMap(([label]) => evidence.filter(entry => entry.label === label));
    await writeFile(evidencePath, JSON.stringify({ url, startedAt, cases }, null, 2) + '\n');
  }
});
