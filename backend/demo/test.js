import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { env } from '../config/env.js';
import { pool } from '../db/pool.js';

import express from 'express';
import { chatRoutes } from '../routes/chatRoutes.js';

assert.equal(new URL(env.databaseUrl).pathname, '/school_demo');
assert.ok(!env.groqApiKey);
const data = JSON.parse(
  readFileSync(new URL('../../data/az26.json', import.meta.url)),
)
  .documents.map((d) => d.metadata)
  .filter((r) => r.adm_num);
assert.equal(new Set(data.map((s) => s.adm_num)).size, 5200);
const section = data.filter((s) => s.class === '10F' && s.balance > 0);
const due = section.reduce((n, s) => n + s.balance, 0);
const app = express();
app.use(express.json());
app.use('/api', chatRoutes);
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const endpoint = 'http://127.0.0.1:' + server.address().port + '/api';
try {
  const { students, demo } = await (await fetch(endpoint + '/overview')).json();
  assert.ok(demo);
  assert.equal(Number(students), 5200);
  async function register(question, roster) {
    const response = await fetch(endpoint + '/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question, roster }),
    });
    assert.equal(response.status, 200);
    return response.json();
  }
  const all = await register(
    'Can you give me the list of all student with the classes',
  );
  assert.equal(all.roster.pages, 260);
  const last = await register('page 260', all.roster);
  assert.match(last.answer, /5,181–5,200 of 5,200/);
  assert.equal(last.answer.match(/AZ\d{5}/g).length, 20);
  const filtered = await register('List active students in class 10F');
  const expanded = await register('i ask for full details', filtered.roster);
  assert.deepEqual(
    expanded.answer.match(/AZ\d{5}/g),
    filtered.answer.match(/AZ\d{5}/g),
  );
  assert.equal(expanded.answer.match(/ · 10F\nActive/g).length, 20);
  assert.match(
    (await register('i ask for full details')).answer,
    /Which students/,
  );
  assert.match(
    (await register('Full details of all students')).answer,
    /Guardian /,
  );
  console.log('Register pagination, filters and follow-ups passed');
  const spoken = await register(
    'can you give me this stuff, top 10 student which is high, deals.',
  );
  assert.match(spoken.answer, /^Highest unpaid balances/);
  const leaders = data
    .filter((r) => r.balance > 0)
    .sort((a, b) => b.balance - a.balance || a.adm_num.localeCompare(b.adm_num))
    .slice(0, 10);
  assert.deepEqual(
    spoken.answer.match(/AZ\d{5}/g),
    leaders.map((r) => r.adm_num),
  );
  assert.match(spoken.interpretedAs, /top 10 students with high dues/i);
  const ten = await register(
    'top ten students with highest deals in class 10F',
  );
  assert.equal(ten.answer.match(/AZ\d{5}/g).length, 10);
  assert.match(ten.answer, /Highest unpaid balances in 10F/);
  console.log('Spoken rankings passed');
  const paidQuestion = 'list of studnet whos piad their dues';
  const paidList = await register(paidQuestion);
  assert.equal(paidList.interpretedAs, 'list of student who paid their dues');
  const idsOf = (reply) => reply.answer.match(/AZ\d{5}/g);
  const paidIds = data
    .filter((r) => r.balance === 0)
    .map((r) => r.adm_num)
    .sort();
  assert.match(
    paidList.answer,
    new RegExp('^' + paidIds.length + ' students paid in full'),
  );
  assert.deepEqual(idsOf(paidList), paidIds.slice(0, 20));
  const second = await register('next page', paidList.roster);
  const details = await register('full details', second.roster);
  assert.deepEqual(idsOf(details), paidIds.slice(20, 40));
  assert.equal(details.answer.match(/Balance PKR 0\b/g).length, 20);
  const pending = await register('list of studnet with pending dues');
  assert.deepEqual(
    idsOf(pending),
    idsOf(await register("students who haven't paid their fees")),
  );
  assert.ok(idsOf(pending).every((id) => !paidIds.includes(id)));
  assert.equal((await register('details of Yasmin Rashid')).sources.length, 1);
  console.log('Paid, unpaid and follow-up checks passed');
  const detailedRanking = 'top 3 maximum dues students and their full details';
  const cases = [
    [detailedRanking, /^Highest unpaid balances/],
    [
      'Show the 2 students with the largest outstanding balances in class 10F and complete profiles',
      /^Highest unpaid balances in 10F/,
    ],
    ['Minimum 2 dues students with details', /^Lowest unpaid balances/],
    [
      'total amouit in dues',
      /^Outstanding fees: PKR 6,516,928\n1,868 students/,
    ],
    ['total amount in dues', /^Outstanding fees: PKR 6,516,928/],
    ['the hight dues student list', /^Highest unpaid balances[\s\S]+AZ04801/],
    [
      'Can you give me the list of those stood and which is high dues',
      /^Highest unpaid balances/,
    ],
    ['List of students with high dues', /^Highest unpaid balances/],
    [
      'Top 5 studnets by outstanding fees in class 10F',
      /^Highest unpaid balances in 10F/,
    ],
    ['Total studnets', /^4992 active/],
    ['Show fee history of Mahnor', /^Did you mean Mahnoor/],
    ['ADM AZ04826', /^Iram Marwat/],
    ['ADM AZ99999', /^No matching/],
    ['School overview', /5200 students/],
    ['How many students are in class nine S?', /^48 active/],
    ['What is the balance for Mahnoor Shah in December?', /Due PKR 1,500/],
    ['How many alumni?', /^104 alumni/],
    ['Total fee collection in November', /NOV/],
    ['Ahmad', /^2 students match/],
    ['Sami Example', /Sami Example/],
    ['ADM DEMO002, Class 9S', /DEMO002/],
    ['Show fee history of Mahnoor.', /Mahnoor Shah[\s\S]*Due PKR 2,250/],
    ['How many students are in class 9S?', /^48 active/],
    [
      'Who are the fee defaulters in class 10F?',
      new RegExp(
        '^' +
          section.length +
          ' students[\\s\\S]+Outstanding PKR ' +
          due.toLocaleString('en-US'),
      ),
    ],
    ['List struck off students.', /^104 struck off/],
    [
      'Which students have balance remaining?',
      new RegExp('^' + data.filter((s) => s.balance > 0).length + ' students'),
    ],
    ['Zqx Unknown', /^No matching/],
    ['Show fee history of Nobody Here', /^No matching/],
    ['How many students are in class 9X?', /^No matching/],
    ['ADM AZ00003, Class 10F', /^No matching/],
    ['Who teaches class 9S?', /class teacher in 9S/],
    ['Show the profile of Mahnoor Shah', /Guardian/],
    ['Top performers in class 9S', /Average score in 9S .*across 48 students/],
    ['Attendance below 75% in class 10F', /Average attendance in 10F/],
    ['List scholarships in class 10F', /Discount 25%/],
    ['How many library books can I borrow?', /two library books/],
    ['What is the minimum attendance required?', /75%/],
    ['When are fees due?', /10th/],
    ['Receipt RC0000307', /Mahnoor Shah[\s\S]*Jul 2026/],
    ['How many active students?', /^4992/],
    ['How many classes?', /^104 active sections/],
    ['Total fee collection', /85,521,272/],
    ['Who is in class 10F?', /10F/],
    ['Show fee history of AZ00003', /RC0000307/],
  ];
  for (const [question, expected] of cases) {
    const res = await fetch(endpoint + '/chat', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ question }),
    });
    assert.equal(res.status, 200);
    const { answer, sources } = await res.json();
    console.log(question, answer.slice(0, 62));
    assert.match(answer, expected);
    if (
      question === detailedRanking ||
      question.includes('complete profiles') ||
      question.startsWith('Minimum')
    ) {
      const direction = question.startsWith('Minimum') ? 1 : -1;
      const expectedRows = (question.includes('10F') ? section : data)
        .filter((r) => r.balance > 0)
        .sort(
          (a, b) =>
            direction * (a.balance - b.balance) ||
            a.adm_num.localeCompare(b.adm_num),
        )
        .slice(0, question === detailedRanking ? 3 : 2);
      const ids = expectedRows.map((r) => r.adm_num);
      assert.deepEqual(answer.match(/AZ\d{5}/g), ids);
      assert.deepEqual(
        sources.map((s) => s.source_id),
        ids,
      );
      for (const r of expectedRows) {
        assert.ok(
          answer.includes(
            r.name +
              ' · ' +
              r.adm_num +
              ' · ' +
              r.class +
              ' · PKR ' +
              r.balance.toLocaleString('en-US'),
          ),
        );
        assert.ok(answer.includes('Guardian ' + r.guardian));
        assert.ok(
          answer.includes(
            'Attendance ' + r.present + '/100 days · Average ' + r.score + '%',
          ),
        );
      }
    }
    if (question === 'total amouit in dues')
      assert.equal(answer.split('\n').length, 2);
    if (question.startsWith('Top 5'))
      assert.equal(answer.match(/AZ\d{5}/g).length, 5);
    if (question.includes('Mahnor')) assert.equal(sources.length, 0);
    assert.equal(new Set(sources.map((s) => s.source_id)).size, sources.length);
    if (question.includes('10F') && question.includes('defaulters'))
      assert.ok(!answer.includes('9S'));
  }
  for (const question of [
    paidQuestion,
    detailedRanking,
    'total amouit in dues',
    'List struck off students',
    'Show fee history of Mahnor',
    'What is the minimum attendance required?',
  ]) {
    const request = (accept) =>
      fetch(endpoint + '/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: accept },
        body: JSON.stringify({ question }),
      });
    const plain = await (await request('application/json')).json();
    const streamed = await request('application/x-ndjson');
    assert.match(streamed.headers.get('content-type'), /ndjson/);
    const events = (await streamed.text())
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    assert.equal(events[0].type, 'status');
    assert.equal(events.at(-1).type, 'done');
    assert.equal(
      events.find((e) => e.type === 'correction')?.text,
      plain.interpretedAs,
    );
    assert.equal(
      events
        .filter((e) => e.type === 'row')
        .map((e) => e.text)
        .join(''),
      plain.answer,
    );
    assert.equal(events.at(-1).suggestion, plain.suggestion);
    assert.deepEqual(events.at(-1).sources, plain.sources);
  }
  console.log('6 streaming parity checks passed');
  console.log(cases.length + ' scenarios passed');
} finally {
  server.close();
  await pool.end();
}
