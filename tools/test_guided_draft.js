#!/usr/bin/env node
const assert = require('node:assert/strict');
const { readdirSync, readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createContext, runInContext } = require('node:vm');
const src = join(__dirname, '..', 'src');
const sandbox = createContext({
  window: {}, Intl, performance: { now: () => 0 },
  document: { createElement: () => ({ style: {}, getContext: () => ({ measureText: s => ({ width: [...String(s)].length * 10 }) }), width: 0, height: 0 }), getElementById: () => null },
});
for (const file of readdirSync(src).filter(f => f.endsWith('.js') && f !== '12_ui.js').sort()) {
  runInContext(readFileSync(join(src, file), 'utf8'), sandbox, { filename: file });
}
const J = sandbox.window.J;
const audio = { duration: 18, beats: [0.48, 1, 1.52] };
const shots = (src, name) => {
  const draft = J.draftLyrics(src, name);
  const project = Object.assign(J.defaultProject(), { lyrics: draft.lyrics, timing: J.draftTiming(draft, audio) });
  return [draft, Array.from(J.plan(project, audio).lines.filter(l => !l.interlude), l => l.start)];
};
let [draft, starts] = shots('\ufeff[00:00.550]가나다\r\n[00:02.000]라마바', 'take.LRC');
assert.equal(draft.mode, 'anchored'); assert.deepEqual(starts, [0.55, 2]);
[draft, starts] = shots('1\n00:00:00,425 --> 00:00:01,510\n첫 번째\n\n2\n00:00:02,725 --> 00:00:04,250\n두 번째\n', 'take.srt');
assert.equal(draft.mode, 'anchored'); assert.deepEqual(starts, [0.425, 2.725]);
[draft, starts] = shots('WEBVTT\n\n00:00.225 --> 00:00.900\n가나다\n\n00:02.125 --> 00:03.211\n라마바\n', 'take.vtt');
assert.equal(draft.mode, 'anchored'); assert.deepEqual(starts, [0.225, 2.125]);
[draft, starts] = shots('[00:01.000]첫 줄\n시각 없는 줄\n[00:08.000]끝 줄', 'take.lrc');
assert.equal(draft.mode, 'mixed'); assert.equal(starts[0], 1); assert.equal(starts[2], 8); assert(starts[1] > 1 && starts[1] < 8);
[draft, starts] = shots('# 주석\n첫 번째\n두 번째', 'take.txt');
assert.equal(draft.mode, 'estimated'); assert.equal(starts[0], 0.48); assert(starts[1] > starts[0]);
assert.equal(J.draftLyricsFile({ name:'test.VTT' }), true);
assert.equal(J.draftAudioFile({ name:'test.M4A', type:'' }), true);
assert.throws(() => J.draftLyrics('# only a comment', 'fixture.txt'), /invalidLyrics/);
assert.throws(() => J.draftLyrics('no cues', 'fixture.srt'), /invalidLyrics/);
assert.throws(() => J.draftLyrics('no cues', 'fixture.lrc'), /invalidLyrics/);
assert.throws(() => J.draftLyrics('가\n'.repeat(301), 'fixture.txt'), /invalidLyrics/);
console.log('guided draft timing OK (LRC, SRT, VTT, mixed, TXT, invalid input)');
