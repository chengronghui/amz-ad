import { readFile, writeFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import { resolve } from 'node:path';

const seedNames = [
  'PROPOSAL_SEED',
  'IGNORED_ARCHIVE',
  'SEARCH_TERMS',
  'ADS',
  'CAMPAIGNS',
  'KB_PRODUCTS',
  'LISTING_MODULES',
  'REPORTS',
  'VIEW_META',
] as const;

function findLiteral(source: string, name: string): string {
  const declaration = new RegExp(`(?:const|let|var)\\s+${name}\\s*=`).exec(source);
  if (!declaration) throw new Error(`Prototype data constant not found: ${name}`);

  let start = declaration.index + declaration[0].length;
  while (/\s/.test(source[start] ?? '')) start += 1;

  let depth = 0;
  let quote: string | null = null;
  let end = start;
  for (; end < source.length; end += 1) {
    const character = source[end];
    if (quote !== null) {
      if (character === '\\') {
        end += 1;
      } else if (character === quote) {
        quote = null;
      }
      continue;
    }
    if (character === '"' || character === "'" || character === '`') {
      quote = character;
    } else if (character === '{' || character === '[' || character === '(') {
      depth += 1;
    } else if (character === '}' || character === ']' || character === ')') {
      depth -= 1;
      if (depth === 0) break;
    }
  }
  if (depth !== 0) throw new Error(`Unterminated prototype data constant: ${name}`);
  return source.slice(start, end + 1);
}

export function extractPrototypeConstants(source: string): Record<string, unknown> {
  const sourceMatch = /<script[^>]+src=["']data:[^;]+;base64,([^"']+)["'][^>]*>/i.exec(source);
  if (!sourceMatch?.[1]) throw new Error('Prototype base64 script not found');
  const script = Buffer.from(sourceMatch[1], 'base64').toString('utf8');
  const sandbox = {
    campLink: (name: string) => name,
    pill: (label: string) => label,
    dash: '—',
  };
  const data: Record<string, unknown> = {};

  for (const name of seedNames) {
    const literal = findLiteral(script, name);
    data[name] = runInNewContext(`(${literal})`, sandbox, { timeout: 1_000 });
  }
  return data;
}

if (process.argv[1]?.endsWith('extract-prototype-data.ts')) {
  const inputPath = resolve(process.cwd(), 'prototype/index.html');
  const outputPath = resolve(process.cwd(), 'src/mock/data/prototype.json');
  const html = await readFile(inputPath, 'utf8');
  const data = extractPrototypeConstants(html);
  await writeFile(outputPath, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
  console.log(`Extracted ${seedNames.length} prototype seed constants to ${outputPath}`);
}
