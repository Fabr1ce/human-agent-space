import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { checkOpenCodeInstructions, parseJsonc } from '../src/core/opencode-config.js';

const temporaryDirectories: string[] = [];
const line = '"instructions": [".opencode/rules/*.md"]';

async function makeRepository(options: { rules?: boolean } = {}): Promise<{ repo: string; home: string }> {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'has-opencode-config-'));
  temporaryDirectories.push(directory);
  const repo = path.join(directory, 'repo');
  const home = path.join(directory, 'home');
  await mkdir(repo, { recursive: true });
  await mkdir(home, { recursive: true });
  if (options.rules !== false) {
    await mkdir(path.join(repo, '.opencode', 'rules'), { recursive: true });
    await writeFile(path.join(repo, '.opencode', 'rules', 'rule-style.md'), 'Rule.\n');
  }
  return { repo, home };
}

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

describe('parseJsonc', () => {
  it('accepts comments, trailing commas, a BOM, and comment markers inside strings', () => {
    const text = `\uFEFF{
      // line comment
      "url": "https://example.com/a//b", /* block */
      "list": ["a", "b",],
      "text": "say \\"hi\\" /* not a comment */, ]",
    }`;
    expect(parseJsonc(text)).toEqual({
      url: 'https://example.com/a//b',
      list: ['a', 'b'],
      text: 'say "hi" /* not a comment */, ]',
    });
  });

  it('rejects invalid JSON', () => {
    expect(() => parseJsonc('{ "a": }')).toThrow();
    expect(() => parseJsonc('{ "a": 1 /* open')).toThrow();
  });
});

describe('checkOpenCodeInstructions', () => {
  it('returns nothing when no OpenCode rules were generated', async () => {
    const { repo, home } = await makeRepository({ rules: false });
    expect(await checkOpenCodeInstructions(repo, home)).toBeUndefined();
  });

  it('warns and prints the exact line when no config exists', async () => {
    const { repo, home } = await makeRepository();
    const result = await checkOpenCodeInstructions(repo, home);
    expect(result?.status).toBe('WARN');
    expect(result?.detail).toContain(line);
  });

  it.each([
    ['opencode.json', '{"instructions": [".opencode/rules/*.md"]}'],
    ['opencode.jsonc', '{\n  // load HAS rules\n  "instructions": ["./.opencode/rules/*.md",],\n}'],
    [path.join('.opencode', 'opencode.json'), '{"instructions": [".opencode/**/*.md"]}'],
    ['opencode.json', '{"instructions": [".opencode/rules/rule-style.md"]}'],
  ])('passes when %s covers the generated rules', async (name, content) => {
    const { repo, home } = await makeRepository();
    await mkdir(path.dirname(path.join(repo, name)), { recursive: true });
    await writeFile(path.join(repo, name), content);
    const result = await checkOpenCodeInstructions(repo, home);
    expect(result?.status).toBe('PASS');
    expect(result?.detail).toContain(name.split(path.sep).join('/'));
  });

  it('passes when only the global OpenCode config covers the rules', async () => {
    const { repo, home } = await makeRepository();
    const globalDirectory = path.join(home, '.config', 'opencode');
    await mkdir(globalDirectory, { recursive: true });
    await writeFile(path.join(globalDirectory, 'opencode.jsonc'), '{ "instructions": [".opencode/rules/*.md"] }');
    const result = await checkOpenCodeInstructions(repo, home);
    expect(result?.status).toBe('PASS');
    expect(result?.detail).toContain('~/.config/opencode/opencode.jsonc');
  });

  it('accepts an absolute entry that points at the generated rules', async () => {
    const { repo, home } = await makeRepository();
    await writeFile(
      path.join(repo, 'opencode.json'),
      JSON.stringify({ instructions: [path.join(repo, '.opencode', 'rules', '*.md')] }),
    );
    expect((await checkOpenCodeInstructions(repo, home))?.status).toBe('PASS');
  });

  describe('with several generated rules', () => {
    async function twoRules(): Promise<{ repo: string; home: string }> {
      const sandbox = await makeRepository();
      await writeFile(path.join(sandbox.repo, '.opencode', 'rules', 'rule-extra.md'), 'Extra.\n');
      return sandbox;
    }

    it('warns and names the rules that no instructions entry loads', async () => {
      const { repo, home } = await twoRules();
      await writeFile(
        path.join(repo, 'opencode.json'),
        JSON.stringify({ instructions: ['.opencode/rules/rule-style.md'] }),
      );
      const result = await checkOpenCodeInstructions(repo, home);

      expect(result?.status).toBe('WARN');
      expect(result?.detail).toContain('.opencode/rules/rule-extra.md');
      expect(result?.detail).not.toContain('.opencode/rules/rule-style.md');
      expect(result?.detail).toContain(line);
    });

    it('passes when several entries together load every rule', async () => {
      const { repo, home } = await twoRules();
      await writeFile(
        path.join(repo, 'opencode.json'),
        JSON.stringify({ instructions: ['.opencode/rules/rule-style.md', '.opencode/rules/rule-extra.md'] }),
      );
      expect((await checkOpenCodeInstructions(repo, home))?.status).toBe('PASS');
    });

    it('combines the project and global configs, as OpenCode merges them', async () => {
      const { repo, home } = await twoRules();
      await writeFile(path.join(repo, 'opencode.json'), JSON.stringify({ instructions: ['.opencode/rules/rule-style.md'] }));
      const globalDirectory = path.join(home, '.config', 'opencode');
      await mkdir(globalDirectory, { recursive: true });
      await writeFile(
        path.join(globalDirectory, 'opencode.json'),
        JSON.stringify({ instructions: ['.opencode/rules/rule-extra.md'] }),
      );
      const result = await checkOpenCodeInstructions(repo, home);

      expect(result?.status).toBe('PASS');
      expect(result?.detail).toContain('opencode.json');
      expect(result?.detail).toContain('~/.config/opencode/opencode.json');
    });
  });

  it('ignores URLs, home paths, unrelated globs, and non-string entries', async () => {
    const { repo, home } = await makeRepository();
    await writeFile(
      path.join(repo, 'opencode.json'),
      JSON.stringify({
        instructions: ['https://example.com/rules.md', '~/rules/*.md', 'docs/*.md', '/elsewhere/*.md', 7],
      }),
    );
    const result = await checkOpenCodeInstructions(repo, home);
    expect(result?.status).toBe('WARN');
    expect(result?.detail).toContain(line);
  });

  it('ignores a config whose instructions field is not an array', async () => {
    const { repo, home } = await makeRepository();
    await writeFile(path.join(repo, 'opencode.json'), '{"instructions": ".opencode/rules/*.md"}');
    expect((await checkOpenCodeInstructions(repo, home))?.status).toBe('WARN');
  });

  it('warns about an unparseable config and still prints the line', async () => {
    const { repo, home } = await makeRepository();
    await writeFile(path.join(repo, 'opencode.json'), '{ not json');
    const result = await checkOpenCodeInstructions(repo, home);
    expect(result?.status).toBe('WARN');
    expect(result?.detail).toContain('Could not parse opencode.json');
    expect(result?.detail).toContain(line);
  });

  it('warns about an unparseable config even when another config loads every rule', async () => {
    const { repo, home } = await makeRepository();
    await writeFile(path.join(repo, 'opencode.json'), '{ not json');
    const globalDirectory = path.join(home, '.config', 'opencode');
    await mkdir(globalDirectory, { recursive: true });
    await writeFile(path.join(globalDirectory, 'opencode.json'), '{ "instructions": [".opencode/rules/*.md"] }');
    const result = await checkOpenCodeInstructions(repo, home);

    expect(result?.status).toBe('WARN');
    expect(result?.detail).toContain('Could not parse opencode.json');
    expect(result?.detail).toContain('~/.config/opencode/opencode.json load .opencode/rules/*.md');
  });

  it('does not inspect the permissions setting', async () => {
    const { repo, home } = await makeRepository();
    await writeFile(
      path.join(repo, 'opencode.json'),
      JSON.stringify({ instructions: ['.opencode/rules/*.md'], permissions: 'invalid', permission: 7 }),
    );
    expect((await checkOpenCodeInstructions(repo, home))?.status).toBe('PASS');
  });
});
