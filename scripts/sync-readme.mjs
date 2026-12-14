import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = join(dirname(fileURLToPath(import.meta.url)), '..');
const jsPath = join(repo, 'wcs-home-security.js');
const readmePath = join(repo, 'README.md');
const startMarker = '<!-- defaults:start -->';
const endMarker = '<!-- defaults:end -->';

const source = readFileSync(jsPath, 'utf8');
const declaration = 'const sectionDefaults = ';
const declarationAt = source.indexOf(declaration);
if (declarationAt === -1) throw new Error('sectionDefaults not found in wcs-home-security.js');

let index = declarationAt + declaration.length;
if (source[index] !== '{') throw new Error('sectionDefaults is not an object');
let depth = 0;
let endAt = -1;
for (; index < source.length; index += 1) {
  if (source[index] === '{') depth += 1;
  else if (source[index] === '}') {
    depth -= 1;
    if (depth === 0) {
      endAt = index + 1;
      break;
    }
  }
}
if (endAt === -1) throw new Error('sectionDefaults is not closed');
const defaults = new Function(`return (${source.slice(declarationAt + declaration.length, endAt)});`)();

const scalar = (value) => {
  const text = String(value);
  const needsQuotes = text === ''
    || /^[\s\-?:,[\]{}#&*!|>'"%@`]/.test(text)
    || /: | #/.test(text)
    || /^(true|false|null|yes|no|on|off|~)$/i.test(text)
    || /^[\d.+-]+$/.test(text);
  return needsQuotes ? `'${text.replace(/'/g, "''")}'` : text;
};

const lines = [];
const emit = (value, indent) => {
  const pad = ' '.repeat(indent);
  if (Array.isArray(value)) {
    for (const item of value) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const entries = Object.entries(item);
        const [firstKey, firstValue] = entries[0];
        if (firstValue && typeof firstValue === 'object') {
          lines.push(`${pad}- ${firstKey}:`);
          emit(firstValue, indent + 4);
        } else {
          lines.push(`${pad}- ${firstKey}: ${scalar(firstValue)}`);
        }
        for (const [key, nested] of entries.slice(1)) {
          if (nested && typeof nested === 'object') {
            lines.push(`${pad}  ${key}:`);
            emit(nested, indent + 4);
          } else {
            lines.push(`${pad}  ${key}: ${scalar(nested)}`);
          }
        }
      } else {
        lines.push(`${pad}- ${scalar(item)}`);
      }
    }
    return;
  }
  for (const [key, nested] of Object.entries(value)) {
    if (nested && typeof nested === 'object') {
      lines.push(`${pad}${key}:`);
      emit(nested, indent + 2);
    } else {
      lines.push(`${pad}${key}: ${scalar(nested)}`);
    }
  }
};

lines.push('strategy:', '  type: custom:wcs-home-security');
emit({ sections: defaults }, 2);

const block = `${startMarker}\n\`\`\`yaml\n${lines.join('\n')}\n\`\`\`\n${endMarker}`;
const readme = readFileSync(readmePath, 'utf8');
const blockAt = readme.indexOf(startMarker);
const blockEnd = readme.indexOf(endMarker);
if (blockAt === -1 || blockEnd === -1) throw new Error('README defaults markers not found');
const current = readme.slice(blockAt, blockEnd + endMarker.length);

if (process.argv.includes('--check')) {
  if (current !== block) {
    console.error('README defaults are out of sync. Run: node scripts/sync-readme.mjs');
    process.exit(1);
  }
  console.log('README defaults are in sync.');
} else {
  writeFileSync(readmePath, readme.slice(0, blockAt) + block + readme.slice(blockEnd + endMarker.length));
  console.log('README defaults updated.');
}
