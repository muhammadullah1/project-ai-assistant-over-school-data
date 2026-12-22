import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
import express from 'express';
import { transcribe } from '../services/transcription.js';
const dir = mkdtempSync(join(tmpdir(), 'az-test-'));
const app = express();
app.post(
  '/api/transcribe',
  express.raw({ type: 'audio/mp4', limit: '2mb' }),
  transcribe,
);
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
try {
  const send = (body) =>
    fetch('http://127.0.0.1:' + server.address().port + '/api/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': 'audio/mp4' },
      body,
    });
  assert.equal((await send('not audio')).status, 415);
  const input = join(dir, 'example.aiff'),
    output = join(dir, 'example.m4a');
  execFileSync('/usr/bin/say', [
    '-o',
    input,
    'Can you give me the list of students with high dues?',
  ]);
  execFileSync('/usr/bin/afconvert', [
    input,
    output,
    '-f',
    'm4af',
    '-d',
    'aac',
  ]);
  const response = await send(readFileSync(output));
  const data = await response.json();
  console.log(data);
  assert.equal(response.status, 200);
  assert.match(data.text, /student/i);
} finally {
  server.close();
  rmSync(dir, { recursive: true, force: true });
}
