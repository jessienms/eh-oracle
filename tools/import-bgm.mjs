// melodice 재생목록 페이지(HTML) → data/bgm-playlist.js
// 사용: curl -sS -A "Mozilla/5.0" -o page.html https://melodice.org/playlist/eldritch-horror-2013/
//       node tools/import-bgm.mjs page.html
// 음원은 받지 않는다. 유튜브 영상 ID와 제목만 저장하고, 재생은 유튜브 퍼가기 플레이어로 스트리밍한다 (js/bgm.js)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SOURCE = 'https://melodice.org/playlist/eldritch-horror-2013/';
const file = process.argv[2];
if (!file) { console.error('usage: node tools/import-bgm.mjs <melodice page.html>'); process.exit(1); }
const html = fs.readFileSync(file, 'utf8');

const decode = (s) => s
  .replace(/\\'/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
  .replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

const tracks = [];
const seen = new Set();
for (const m of html.matchAll(/'eid':\s*'([A-Za-z0-9_-]{11})',\s*'title':\s*'((?:[^'\\]|\\.)*)'/g)) {
  if (seen.has(m[1])) continue;
  seen.add(m[1]);
  tracks.push([m[1], decode(m[2])]);
}
if (!tracks.length) throw new Error('no tracks found');

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const out = path.join(root, 'data', 'bgm-playlist.js');
fs.writeFileSync(out, `// 생성물 (tools/import-bgm.mjs) — 직접 수정 금지\n// 출처: ${SOURCE} (유튜브 영상 ID, 제목)\nwindow.EH_BGM = {\n  source: ${JSON.stringify(SOURCE)},\n  tracks: [\n${tracks.map((t) => `    ${JSON.stringify(t)},`).join('\n')}\n  ],\n};\n`);
console.log(`${tracks.length} tracks → ${path.relative(root, out)}`);
