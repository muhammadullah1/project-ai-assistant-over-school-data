import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import express from 'express';
import { chatRoutes } from '../../backend/routes/chatRoutes.js';
import { pool } from '../../backend/db/pool.js';
assert.ok(
  ['localhost', '127.0.0.1'].includes(
    new URL(process.env.DATABASE_URL).hostname,
  ),
);
assert.equal(new URL(process.env.DATABASE_URL).pathname, '/school_demo');
assert.ok(!process.env.GROQ_API_KEY);
const app = express();
// Hold only the first request open so Stop can be tested deterministically.
let started = 0;
app.use(express.json());
app.post('/api/chat', (req, res, next) => {
  if (started++ > 0) return next();
  res.setHeader('Content-Type', 'application/x-ndjson');
  res.write('{"type":"status","message":"Checking the fee ledger"}\n');
});
app.use('/api', chatRoutes);
app.use(express.static('dist'));
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome' });
  const page = await browser.newPage({
    viewport: { width: 1280, height: 780 },
  });
  page.setDefaultTimeout(6000);
  page.on('pageerror', console.error);
  await page.goto('http://127.0.0.1:' + server.address().port);
  const btn = (name) => page.getByRole('button', { name, exact: true });
  const field = page.getByRole('textbox', { name: 'Question' });
  await page.evaluate(() => {
    window.sessions = [];
    window.SpeechRecognition = class {
      start() {
        window.sessions.push(this);
      }
      emit(...texts) {
        this.onresult({ results: texts.map((transcript) => [{ transcript }]) });
      }
      stop() {
        this.emit('in class 10F');
        this.onend();
      }
      abort() {}
    };
  });
  await field.fill('Show');
  await btn('Dictate question').click();
  await page.evaluate(() => {
    const mic = window.sessions[0];
    if (!mic.continuous) throw Error('Single phrase mode');
    mic.emit('the top');
    mic.emit('the top ten', 'students with high');
    mic.emit('the top ten', 'students with high dues');
    mic.onend();
  });
  await page.waitForFunction(() => window.sessions.length === 2);
  await page.evaluate(() => window.sessions[1].emit('in class ten'));
  await btn('Stop listening').click();
  await btn('Dictate question').waitFor();
  assert.equal(
    await field.inputValue(),
    'Show the top ten students with high dues in class 10F',
  );
  await btn('Dictate question').click();
  await field.fill('My edit');
  await page.evaluate(() => window.sessions[2].emit('late event'));
  assert.equal(await field.inputValue(), 'My edit');
  console.log(
    'Continuous speech, pause recovery, final correction and manual edits passed',
  );
  await field.fill('Who are the fee defaulters in class 10F?');
  await field.press('Enter');
  await page.getByText('Checking the fee ledger').waitFor();
  await field.fill('total amouit in dues');
  await btn('Stop response').click();
  await btn('Try again').waitFor();
  assert.equal(await field.inputValue(), 'total amouit in dues');
  await btn('Try again').click();
  await btn('Regenerate answer').waitFor();
  assert.equal(await field.inputValue(), 'total amouit in dues');
  assert.equal(await page.locator('.record').count(), 16);
  await btn('Jump to latest').click();
  await btn('Jump to latest').waitFor({ state: 'hidden' });
  await field.press('Enter');
  await page.getByText('Outstanding fees: PKR 6,516,928').waitFor();
  await btn('Regenerate answer').click();
  await btn('Regenerate answer').waitFor();
  assert.equal(await page.locator('article').count(), 2);
  await field.fill('Can you give me the list of all student with the classes');
  await field.press('Enter');
  await btn('Full details').waitFor();
  const latest = page.locator('article').last();
  const ids = () => latest.locator('.record').allTextContents();
  const first = await ids();
  assert.equal(first.length, 20);
  await field.fill('i ask for full details');
  await field.press('Enter');
  await btn('Next page').waitFor();
  assert.equal(await latest.getByText(/^Guardian /).count(), 20);
  assert.deepEqual(
    (await ids()).map((line) => line.match(/AZ\d+/)[0]),
    first.map((line) => line.match(/AZ\d+/)[0]),
  );
  await btn('Next page').click();
  await btn('Previous page').waitFor();
  assert.equal(await latest.getByText(/^Guardian /).count(), 20);
  await latest.getByText(/Page 2 of 260/).waitFor();
  await field.fill('list of studnet whos piad their dues');
  await field.press('Enter');
  await latest.getByText(/^3332 students paid in full/).waitFor();
  await btn('Full details').waitFor();
  assert.equal(
    (await ids()).filter((line) => line.includes('Balance PKR 0')).length,
    20,
  );
  await field.fill('details of Yasmin Rashid');
  await field.press('Enter');
  await latest.getByText('Student record', { exact: true }).waitFor();
  assert.equal(
    (await latest.innerText()).match(/Yasmin Rashid · AZ04801/g).length,
    1,
  );
  await page.setViewportSize({ width: 390, height: 844 });
  await btn('New chat').click();
  await page.getByText('How many students are in class 9S?').click();
  await page.getByText('48 active students in 9S.').waitFor();
  console.log(
    'Chrome: loading, stop, retry, preserved draft, jump, regenerate, mobile layout and class count passed',
  );
} finally {
  await browser?.close();
  server.closeAllConnections();
  server.close();
  await pool.end();
}
