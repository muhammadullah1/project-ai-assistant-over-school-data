import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { pipeline } from '@xenova/transformers';

const run = promisify(execFile);
let recognizer;
let processing = false;

function samples(wav) {
  // afconvert may insert a large FLLR chunk before the PCM data.
  for (let offset = 12; offset + 8 <= wav.length; ) {
    const size = wav.readUInt32LE(offset + 4);
    const start = offset + 8;
    if (wav.toString('ascii', offset, offset + 4) === 'data') {
      if (size > 32 * 32000 || size < 8000 || start + size > wav.length) break;
      const pcm = new Float32Array(Math.floor(size / 2));
      for (let i = 0; i < pcm.length; i++)
        pcm[i] = wav.readInt16LE(start + i * 2) / 32768;
      return pcm;
    }
    offset = start + size + (size % 2);
  }
  return new Float32Array();
}

async function decode(bytes) {
  const folder = await mkdtemp(join(tmpdir(), 'school-voice-'));
  try {
    const input = join(folder, 'clip.m4a'),
      output = join(folder, 'clip.wav');
    await writeFile(input, bytes);
    await run(
      '/usr/bin/afconvert',
      [input, output, '-f', 'WAVE', '-d', 'LEI16@16000', '-c', '1'],
      { timeout: 8000 },
    );
    return samples(await readFile(output));
  } finally {
    await rm(folder, { recursive: true, force: true });
  }
}

export async function transcribe(req, res) {
  if (
    !Buffer.isBuffer(req.body) ||
    req.body.toString('ascii', 4, 8) !== 'ftyp'
  ) {
    return res.status(415).json({ error: 'Expected an M4A recording.' });
  }
  if (processing)
    return res
      .status(429)
      .json({ error: 'Another recording is processing. Try again shortly.' });
  processing = true;
  try {
    const audio = await decode(req.body);
    const speech = audio.some((x) => Math.abs(x) > 0.008);
    if (!speech)
      return res
        .status(422)
        .json({ error: 'No speech detected. Speak closer to the microphone.' });
    recognizer ??= pipeline(
      'automatic-speech-recognition',
      'Xenova/whisper-base.en',
    ).catch((error) => {
      recognizer = undefined;
      throw error;
    });
    const model = await recognizer;
    const result = await model(audio, {
      max_new_tokens: 100,
      do_sample: false,
    });
    const text = result.text.trim().slice(0, 500);
    if (!text)
      return res
        .status(422)
        .json({ error: 'No speech detected. Please try again.' });
    res.set('Cache-Control', 'no-store').json({ text });
  } catch (error) {
    console.warn('Speech transcription failed', error.code || error.name);
    res
      .status(503)
      .json({
        error:
          'The speech service could not process this recording. Check the Mac server.',
      });
  } finally {
    processing = false;
  }
}
