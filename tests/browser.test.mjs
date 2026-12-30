import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';

const modulePath = process.env.TINY_PLAYWRIGHT_MODULE;
const { chromium, devices } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const url = process.env.TINY_TEST_URL || 'http://127.0.0.1:4173/';
const launch = { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined };
let browser;

before(async () => { browser = await chromium.launch(launch); });
after(async () => { await browser?.close(); });

async function chapter(page, id) {
  await page.locator(`#stage[data-scene="${id}"] #${id}`).waitFor({ state: 'visible' });
  assert.equal(await page.evaluate(() => document.querySelectorAll('.scene:not([hidden])').length), 1);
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

async function reachClock(page) {
  await page.getByRole('button', { name: /Đi thôi/ }).click();
  await chargeByKeyboard(page);
  await page.locator('#farewell').click();
  await chapter(page, 'countdown');
}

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
  await page.locator('#greeting').getByText(/cùng Tiny bước sang năm 2027/).waitFor();
  assert.equal(await page.evaluate(() => window.tinyMedia.length), 0);
  assert.equal(await page.locator('.tiny').evaluate(el => el.style.getPropertyValue('--eye-x')), '');
  await page.mouse.move(1210, 250);
  await page.waitForFunction(() => document.querySelector('.tiny').style.getPropertyValue('--eye-x') !== '');
  await page.getByRole('button', { name: /Đi thôi/ }).click();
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
  await page.waitForFunction(() => [...document.querySelectorAll('.polaroid img')].every(image => image.complete && image.naturalWidth > 0));
  assert.equal(await page.locator('.polaroid').count(), 3);
  await page.locator('#farewell').click();
  await chapter(page, 'countdown');
  const values = await page.locator('#real-clock b').allTextContents();
  assert.deepEqual(values.slice(0, 3), ['01', '00', '06']);
  await page.locator('#experience-button').click();
  assert.equal(await page.locator('#experience-clock b').textContent(), '10');
  await page.clock.fastForward(10_600);
  await page.locator('#new-year').waitFor();
  await page.locator('#flight-next').click();
  await chapter(page, 'flight');
  await page.locator('#delivery').click();
  await chapter(page, 'letter');
  await page.locator('#show-letter').click();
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
  await page.waitForFunction(() => /sao chép/i.test(document.querySelector('#share-status').textContent));
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /to=Ng%E1%BB%8Dc/);
  await noOverflow(page);
  await page.locator('#replay').click();
  await chapter(page, 'intro');
  await page.getByRole('button', { name: /Đi thôi/ }).click();
  await chapter(page, 'charge');
  assert.equal(await page.locator('#charge-value').textContent(), '0%');
  assert.deepEqual(diagnostics, []);
});

test('real countdown reaches midnight in Vietnam and offers a replay of the countdown', async t => {
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  t.after(() => page.close());
  await page.clock.install({ time: new Date('2026-12-31T16:59:50.000Z') });
  await page.goto(url);
  await reachClock(page);
  assert.ok(Number(await page.locator('#real-clock b').last().textContent()) > 0);
  await page.clock.fastForward(12_000);
  await page.locator('#new-year').waitFor();
  assert.deepEqual(await page.locator('#real-clock b').allTextContents(), ['00', '00', '00', '00']);
  await page.locator('#celebration-experience').click();
  assert.equal(await page.locator('#experience-clock b').textContent(), '10');
  await page.locator('#real-button').click();
  await page.locator('#new-year').waitFor();
});

test('missing or timezone-less countdown config keeps Vietnamese midnight across device timezones', async t => {
  const variants = [
    ['missing countdown block', /countdown:\s*\{[^}]+\},/, ''],
    ['target without timezone', '2027-01-01T00:00:00+07:00', '2027-01-01T00:00:00'],
  ];
  for (const [label, pattern, replacement] of variants) {
    await t.test(label, async subtest => {
      const page = await browser.newPage({ reducedMotion: 'reduce', timezoneId: 'America/Los_Angeles' });
      subtest.after(() => page.close());
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.route('**/config.js', async route => {
        const response = await route.fetch();
        const body = await response.text();
        assert.notEqual(body.replace(pattern, replacement), body, 'The test must modify the countdown config');
        await route.fulfill({ response, body: body.replace(pattern, replacement) });
      });
      await page.clock.setFixedTime(new Date('2026-12-31T16:59:50Z'));
      await page.goto(url);
      await reachClock(page);
      assert.deepEqual(await page.locator('#real-clock b').allTextContents(), ['00', '00', '00', '10']);
      assert.equal(await page.locator('#clock-note').textContent(), '00:00 · 01.01.2027');
      await page.locator('#experience-button').click();
      assert.equal(await page.locator('#experience-clock b').textContent(), '10');
      assert.deepEqual(errors, []);
    });
  }
});

test('compact touch layout, post-midnight entry, HTML-safe recipient and unavailable storage', async t => {
  const page = await browser.newPage({
    ...devices['iPhone 13'], viewport: { width: 320, height: 568 }, reducedMotion: 'reduce',
  });
  t.after(() => page.close());
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new Error('Storage blocked'); };
    Object.defineProperty(navigator, 'share', { value: async data => { window.tinySharedUrl = data.url; } });
  });
  const recipient = '<svg data-test="ngoc"></svg>';
  const address = new URL(url);
  address.searchParams.set('to', recipient);
  await page.clock.setFixedTime(new Date('2027-01-01T02:05:00.000Z'));
  await page.goto(address.href);
  await noOverflow(page);
  await page.getByRole('button', { name: /Đi thôi/ }).tap();
  await chapter(page, 'charge');
  for (let i = 0; i < 10; i++) await page.locator('#charge-button').tap();
  assert.equal(await page.locator('#charge-value').textContent(), '100%');
  await page.locator('#portal-button').tap();
  await noOverflow(page);
  await page.locator('#farewell').tap();
  await page.locator('#new-year').waitFor();
  await noOverflow(page);
  await page.locator('#flight-next').tap();
  await page.locator('#delivery').tap();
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
  assert.equal(await page.evaluate(() => window.tinySharedUrl), address.href);
  await noOverflow(page);
});
