// AI 入场视频以 base64 分片存仓库（推送通道只支持 UTF-8），构建前解码还原。
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
const dir = 'public/assets/video/encoded';
mkdirSync('public/assets/video', { recursive: true });
const groups = new Map();
for (const name of readdirSync(dir).sort()) {
  const match = name.match(/^(station-\d+(?:-portrait)?)\.b64\./);
  if (!match) continue;
  groups.set(match[1], [...(groups.get(match[1]) ?? []), name]);
}
for (const [station, parts] of groups) {
  const b64 = parts.map((part) => readFileSync(join(dir, part), 'utf8')).join('');
  writeFileSync(`public/assets/video/${station}.mp4`, Buffer.from(b64, 'base64'));
  console.log(`decoded ${station}.mp4 from ${parts.length} parts`);
}
