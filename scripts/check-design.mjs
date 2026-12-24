import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const sourceRoot = 'src';
const failures = [];
function files(path) {
  return readdirSync(path, { withFileTypes: true }).flatMap((item) => item.isDirectory() ? files(join(path, item.name)) : [join(path, item.name)]);
}
for (const path of files(sourceRoot)) {
  if (!/\.(css|tsx)$/.test(path)) continue;
  const source = readFileSync(path, 'utf8');
  const stripped = path.endsWith('styles.css') ? source.replace(/:root,\s*\[data-theme='claude'\]\s*\{[\s\S]*?\}\s*\[data-theme='gpt'\]\s*\{[\s\S]*?\}\s*\[data-theme='conversation'\]\s*\{[\s\S]*?\}\s*:root\s*\{[\s\S]*?\}/, '') : source;
  if (/#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(/.test(stripped)) failures.push(`${path}: 裸色值应移动到主题 Token`);
  if (/dangerouslySetInnerHTML/.test(source)) failures.push(`${path}: 禁止将书籍内容注入 HTML`);
  if (/min-width:\s*(?:[4-9]\d\d|\d{4,})px/.test(source)) failures.push(`${path}: 禁止桌面最小宽度`);
  if (/className=["'][^"']*\p{Extended_Pictographic}/u.test(source)) failures.push(`${path}: 禁止 emoji 充当图标`);
}
const app = readFileSync('src/App.tsx', 'utf8');
const css = readFileSync('src/styles.css', 'utf8');
for (const token of ['--canvas', '--sidebar', '--surface', '--ink', '--muted', '--line', '--accent', '--error']) {
  if (!css.includes(token)) failures.push(`缺少语义 Token ${token}`);
}
for (const landmark of ['<header', '<main', '<nav', '<aside', '<footer']) {
  const all = [...files(sourceRoot).filter((path) => path.endsWith('.tsx')).map((path) => readFileSync(path, 'utf8'))].join('\n');
  if (!all.includes(landmark)) failures.push(`缺少语义标签 ${landmark}`);
}
if (!app.includes("event.key !== 'Enter'")) failures.push('缺少 Enter 下一章键盘事件');
const thumbs = ['claude', 'gpt', 'conversation'].map((theme) => {
  const block = css.match(new RegExp(`\\[data-theme='${theme}'\\]\\s*\\{([\\s\\S]*?)\\}`));
  const thumb = block?.[1].match(/--scroll-thumb:\s*(#[0-9a-fA-F]{6})/)?.[1];
  const track = block?.[1].match(/--scroll-track:\s*(#[0-9a-fA-F]{6})/)?.[1];
  if (!thumb || !track) failures.push(`${theme} 视图缺少滚动条滑块/轨道色`);
  return thumb;
});
if (new Set(thumbs).size !== 3) failures.push('三个视图的滚动条滑块色应各自适配');
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1; }
else console.log('设计扫描通过：Token、语义标签、键盘路径、裸色值与最小宽度。');
