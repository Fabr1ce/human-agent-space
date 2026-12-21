import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { minimatch } from 'minimatch';
import { logEvent } from './log.js';

export interface OpenCodeInstructionsCheck {
  status: 'PASS' | 'WARN';
  detail: string;
}

const rulesDirectory = '.opencode/rules';
const instructionsLine = '"instructions": [".opencode/rules/*.md"]';
const configNames = ['opencode.json', 'opencode.jsonc'];

/**
 * Parses JSON with comments and trailing commas, as OpenCode accepts in
 * opencode.jsonc. Throws on any other syntax error.
 */
export function parseJsonc(text: string): unknown {
  return JSON.parse(removeTrailingCommas(removeComments(text.replace(/^\uFEFF/, ''))));
}

function removeComments(text: string): string {
  let output = '';
  let index = 0;
  while (index < text.length) {
    const character = text[index] as string;
    const next = text[index + 1];
    if (character === '"') {
      const end = stringEnd(text, index);
      output += text.slice(index, end);
      index = end;
    } else if (character === '/' && next === '/') {
      const end = text.indexOf('\n', index);
      index = end === -1 ? text.length : end;
    } else if (character === '/' && next === '*') {
      const end = text.indexOf('*/', index + 2);
      if (end === -1) {
        throw new Error('Unterminated block comment');
      }
      output += ' ';
      index = end + 2;
    } else {
      output += character;
      index += 1;
    }
  }
  return output;
}

function removeTrailingCommas(text: string): string {
  const trailing = /\s*[}\]]/y;
  let output = '';
  let index = 0;
  while (index < text.length) {
    const character = text[index] as string;
    if (character === '"') {
      const end = stringEnd(text, index);
      output += text.slice(index, end);
      index = end;
      continue;
    }
    trailing.lastIndex = index + 1;
    if (!(character === ',' && trailing.test(text))) {
      output += character;
    }
    index += 1;
  }
  return output;
}

/** Returns the index just past the string literal that starts at `start`. */
function stringEnd(text: string, start: number): number {
  let index = start + 1;
  while (index < text.length && text[index] !== '"') {
    index += text[index] === '\\' ? 2 : 1;
  }
  return Math.min(index + 1, text.length);
}

/**
 * Checks whether the user's OpenCode config loads the rules HAS generated into
 * `.opencode/rules/`. Returns undefined when no such rules exist. HAS never
 * edits the config; it only reads project and global `instructions` entries.
 */
export async function checkOpenCodeInstructions(
  repositoryRoot: string,
  home: string,
): Promise<OpenCodeInstructionsCheck | undefined> {
  const rules = await listRuleFiles(repositoryRoot);
  if (!rules.length) {
    return undefined;
  }

  const candidates = [
    ...configNames.map((name) => ({ file: path.join(repositoryRoot, name), label: name })),
    ...configNames.map((name) => ({
      file: path.join(repositoryRoot, '.opencode', name),
      label: `.opencode/${name}`,
    })),
    ...configNames.map((name) => ({
      file: path.join(home, '.config', 'opencode', name),
      label: `~/.config/opencode/${name}`,
    })),
  ];
  const problems: string[] = [];
  const entries: Array<{ label: string; entry: string }> = [];
  for (const { file, label } of candidates) {
    let raw: string;
    try {
      raw = await readFile(file, 'utf8');
    } catch {
      continue;
    }
    try {
      for (const entry of readInstructions(parseJsonc(raw))) {
        entries.push({ label, entry });
      }
    } catch (error) {
      logEvent('doctor.opencode.config_invalid', { config: label });
      problems.push(`Could not parse ${label}: ${error instanceof Error ? error.message : String(error)}.`);
    }
  }

  // OpenCode merges every config's `instructions`, so every generated rule must
  // be loaded by some entry across all of them.
  const uncovered = rules.filter(
    (rule) => !entries.some(({ entry }) => covers(entry, rule, repositoryRoot)),
  );
  if (!uncovered.length) {
    const labels = [
      ...new Set(
        entries
          .filter(({ entry }) => rules.some((rule) => covers(entry, rule, repositoryRoot)))
          .map(({ label }) => label),
      ),
    ];
    const loaded = `${labels.join(', ')} load ${rulesDirectory}/*.md`;
    // A config that OpenCode may reject is worth a warning even when the rules load elsewhere.
    return problems.length
      ? { status: 'WARN', detail: [...problems, `${loaded}.`].join(' ') }
      : { status: 'PASS', detail: loaded };
  }

  return {
    status: 'WARN',
    detail: [
      ...problems,
      `No OpenCode instructions entry loads ${uncovered.join(', ')}.`,
      `Add ${instructionsLine} to opencode.json (HAS does not edit it).`,
    ].join(' '),
  };
}

async function listRuleFiles(repositoryRoot: string): Promise<string[]> {
  try {
    const entries = await readdir(path.join(repositoryRoot, rulesDirectory), { withFileTypes: true });
    return entries
      .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
      .map((entry) => `${rulesDirectory}/${entry.name}`);
  } catch {
    return [];
  }
}

function readInstructions(config: unknown): string[] {
  const value = typeof config === 'object' && config !== null ? (config as Record<string, unknown>).instructions : undefined;
  return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : [];
}

function covers(entry: string, rule: string, repositoryRoot: string): boolean {
  if (/^https?:\/\//i.test(entry) || entry.startsWith('~/')) {
    return false;
  }
  const absolute = path.isAbsolute(entry);
  const pattern = absolute ? entry.split(path.sep).join('/') : entry.replace(/^\.\//, '');
  return minimatch(
    absolute ? path.posix.join(repositoryRoot.split(path.sep).join('/'), rule) : rule,
    pattern,
    { dot: true },
  );
}
