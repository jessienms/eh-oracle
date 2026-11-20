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

// 장면 삽화: 한 Artifact 버전은 파일 512개까지라 그림(수백 장)을 더미별 묶음 파일로 합친다.
// 게시본 매니페스트 값 = [묶음 파일, 바이트 위치, 길이] (app.js가 잘라서 표시). 로컬 index.html은 낱장 그대로
const ART_PACK_SIZE = 24;
const artManifestFile = path.join(root, 'js/encounter-art.js');
const artSrc = fs.existsSync(artManifestFile)
  ? JSON.parse(fs.readFileSync(artManifestFile, 'utf8').match(/window\.EH_ART = (.*);\s*$/s)[1]) : {};
const packDir = path.join(root, 'dist', 'art-packs');
fs.rmSync(packDir, { recursive: true, force: true });
fs.mkdirSync(packDir, { recursive: true });
const artPacked = {};
const artPackFiles = [];
{
  const byDeck = {};
  for (const [k, f] of Object.entries(artSrc)) (byDeck[k.split('|')[0]] ??= []).push([k, f]);
  for (const [deck, items] of Object.entries(byDeck)) {
    const slug = deck.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    for (let i = 0; i < items.length; i += ART_PACK_SIZE) {
      const name = `assets/art-packs/${slug}-${i / ART_PACK_SIZE + 1}.bin`;
      const bufs = [];
      let pos = 0;
      for (const [k, f] of items.slice(i, i + ART_PACK_SIZE)) {
        const b = fs.readFileSync(path.join(root, f));
        artPacked[k] = [name, pos, b.length];
        bufs.push(b);
        pos += b.length;
      }
      fs.writeFileSync(path.join(packDir, path.basename(name)), Buffer.concat(bufs));
      artPackFiles.push(name);
    }
  }
}

// <script src="..."></script> → 인라인
const inlined = body.replace(/<script src="([^"]+)"><\/script>/g, (_, src) => {
  const code = (src === 'js/encounter-art.js'
    ? `window.EH_ART = ${JSON.stringify(artPacked)};`
    : fs.readFileSync(path.join(root, src), 'utf8')).replace(/<\/script/gi, '<\\/script');
  return `<script>/* ${src} */\n${code}\n</script>`;
});
if (/<script src=/.test(inlined)) throw new Error('unresolved external script');

const outFile = path.join(root, 'dist', 'eh-oracle.html');
fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, `${headParts.join('\n')}\n${inlined.trim()}\n`);
console.log(`${path.relative(root, outFile)} (${(fs.statSync(outFile).size / 1024 / 1024).toFixed(2)} MB)`);

// 낭독 음성·장면 삽화는 페이지에 넣지 않고 따로 게시한다 (Artifact files). 게시할 목록을 남긴다
const filesOf = (manifest, re, pick) => {
  const f = path.join(root, manifest);
  if (!fs.existsSync(f)) return [];
  return pick(JSON.parse(fs.readFileSync(f, 'utf8').match(re)[1]));
};
const voice = filesOf('js/voice-manifest.js', /window\.EH_VOICE = (.*);\s*$/s, (m) => m.files);
const art = Object.fromEntries(artPackFiles.map((f) => [f, { from: `dist/art-packs/${path.basename(f)}`, contentType: 'application/octet-stream' }]));
fs.writeFileSync(path.join(root, 'dist', 'artifact-files.json'), JSON.stringify({ ...Object.fromEntries(voice.map((f) => [f, f])), ...art }, null, 1));
fs.writeFileSync(path.join(root, 'dist', 'artifact-files-art.json'), JSON.stringify(art, null, 1));
const mb = (fs_) => (fs_.reduce((n, f) => n + fs.statSync(path.join(root, f)).size, 0) / 1024 / 1024).toFixed(1);
console.log(`voice: ${voice.length} files, ${mb(voice)} MB; art: ${Object.keys(artSrc).length} images in ${artPackFiles.length} packs, ${mb(Object.values(art).map((a) => a.from))} MB → dist/artifact-files.json (art only: artifact-files-art.json)`);
