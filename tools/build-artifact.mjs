// index.html + 스크립트들을 HTML 파일 하나로 묶는다 (claude.ai Artifact 게시용).
// Artifact는 <!doctype>/<html>/<head>/<body>를 자동으로 감싸므로 내용만 출력한다.
//
// 사용법: node tools/build-artifact.mjs   →  dist/eh-oracle.html

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

const head = html.match(/<head>([\s\S]*?)<\/head>/)[1];
const body = html.match(/<body>([\s\S]*?)<\/body>/)[1];

// head에서 title, claude 메타, 글꼴 link, style만 가져온다 (charset/viewport는 Artifact가 넣음)
const headParts = [
  head.match(/<title>[\s\S]*?<\/title>/)[0],
  ...(head.match(/<meta name="claude:[^>]*>/g) ?? []),
  ...(head.match(/<link [^>]*fonts\.(googleapis|gstatic)\.com[^>]*>/g) ?? []),
  head.match(/<style>[\s\S]*?<\/style>/)[0],
];

// <script src="..."></script> → 인라인
const inlined = body.replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
  const code = fs.readFileSync(path.join(root, src), 'utf8').replace(/<\/script/gi, '<\\/script');
  return `<script>/* ${src} */\n${code}\n</script>`;
});
if (/<script src=/.test(inlined)) throw new Error('unresolved external script');

const outFile = path.join(root, 'dist', 'eh-oracle.html');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, `${headParts.join('\n')}\n${inlined.trim()}\n`);
console.log(`${path.relative(root, outFile)} (${(fs.statSync(outFile).size / 1024 / 1024).toFixed(2)} MB)`);

// 낭독 음성은 페이지에 넣지 않고 따로 게시한다 (Artifact files). 게시할 목록을 남긴다
const voiceFile = path.join(root, 'js/voice-manifest.js');
if (fs.existsSync(voiceFile)) {
  const m = fs.readFileSync(voiceFile, 'utf8').match(/window\.EH_VOICE = (.*);\s*$/s);
  const files = JSON.parse(m[1]).files;
  fs.writeFileSync(path.join(root, 'dist', 'artifact-files.json'), JSON.stringify(Object.fromEntries(files.map((f) => [f, f])), null, 1));
  const mb = files.reduce((n, f) => n + fs.statSync(path.join(root, f)).size, 0) / 1024 / 1024;
  console.log(`voice: ${files.length} files, ${mb.toFixed(1)} MB → dist/artifact-files.json (publish as Artifact files)`);
}
