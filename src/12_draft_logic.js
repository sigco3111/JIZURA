/* Guided draft. These helpers operate on detached input and never touch the editor or storage. */
(() => {
'use strict';
const lyricsExt = new Set(['lrc', 'srt', 'vtt', 'txt']);
const audioExt = new Set(['mp3', 'wav', 'm4a', 'aac', 'ogg', 'flac', 'opus', 'aiff']);
const ext = f => (f.name.match(/\.([^.]+)$/) || ['', ''])[1].toLowerCase();
J.draftLyricsFile = f => !!f && lyricsExt.has(ext(f));
J.draftAudioFile = f => !!f && (/^audio\//i.test(f.type) || audioExt.has(ext(f)));
J.draftLyrics = (raw, filename) => {
  let lyrics = String(raw).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').trim();
  const kind = ext({ name: filename });
  if (kind === 'srt' || kind === 'vtt') {
    // Same subtitle syntax as the existing importer, with millisecond start anchors.
    const sub = J.srtToLyrics(lyrics, 1, 3);
    if (!sub) throw new Error('invalidLyrics');
    lyrics = sub.lyrics;
  }
  const { lines } = J.parseLyrics(lyrics);
  if (!lines.some(l => !l.interlude && l.text) || lines.length > 300 || lines.some(l => l.lrc != null && l.lrc > 7200)) throw new Error('invalidLyrics');
  const anchors = lines.filter(l => !l.interlude && l.lrc != null).length;
  const sung = lines.filter(l => !l.interlude).length;
  if (kind === 'lrc' && !anchors) throw new Error('invalidLyrics');
  return { lyrics, lines, anchors, mode: anchors === sung ? 'anchored' : anchors ? 'mixed' : 'estimated' };
};
J.draftTiming = (parsed, audio) => {
  const clean = J.defaultProject().timing;
  if (parsed.mode === 'anchored') return clean;
  // Match the existing planner's text-length weights. Fit plain text into most of the song,
  // without stretching short input across a long instrumental or changing supplied anchors.
  const base = parsed.lines.reduce((n, l) => n + (l.interlude ? l.secs || 4 : J.clamp(0.8 + [...l.text].length * 0.17, 1.3, 5.2)) + (l.gapBefore ? 0.8 : 0), 0);
  const available = Math.max(1, audio.duration * 0.76 - 0.4);
  const offset = parsed.mode === 'estimated' ? (audio.beats.find(t => t >= 0.16 && t <= 0.9) ?? 0.4) : clean.offset;
  return { ...clean, offset, lineScale: J.clamp(available / base, 0.4, 3) };
};
})();
