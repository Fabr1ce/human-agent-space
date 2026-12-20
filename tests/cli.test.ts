import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createProgram } from '../src/cli.js';

const temporaryDirectories: string[] = [];

async function makeTemporaryDirectory(): Promise<string> {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'has-cli-test-'));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
  process.exitCode = 0;
  vi.restoreAllMocks();
});

async function run(args: string[]): Promise<void> {
  const program = createProgram();
  program.exitOverride();
  await program.parseAsync(['node', 'has', ...args]);
}

async function writeRule(root: string, id = 'rule-cli'): Promise<void> {
  const directory = path.join(root, '.has', 'rules');
  await mkdir(directory, { recursive: true });
  await writeFile(
    path.join(directory, `${id}.md`),
    `---\nschema_version: 1\nid: ${id}\ndescription: CLI test rule\nscope: project\npriority: 1\nglobs: [\"src/**/*.ts\"]\nauthor: human\n---\nKeep the CLI safe.\n`,
  );
}

async function writeSkill(root: string, name = 'cli-skill'): Promise<void> {
  const directory = path.join(root, '.has', 'skills', name);
  await mkdir(directory, { recursive: true });
  await writeFile(
    path.join(directory, 'SKILL.md'),
    `---\nschema_version: 1\nname: ${name}\ndescription: CLI test skill\nversion: 1.0.0\ncompatibility: [copilot, claude-code]\ntags: [testing]\nauthor: human\n---\nUse this test skill.\n`,
  );
}

describe('CLI', () => {
  it('initializes a project idempotently and adds a local-data ignore rule', async () => {
    const root = await makeTemporaryDirectory();
    await run(['init', '--workspace', root]);
    const configPath = path.join(root, '.has', 'config.yaml');
    const firstConfig = await readFile(configPath, 'utf8');
    await run(['init', '--workspace', root]);

    expect(await readFile(configPath, 'utf8')).toBe(firstConfig);
    expect(await readFile(path.join(root, '.gitignore'), 'utf8')).toBe('.has/.local/\n');
    expect(await readFile(path.join(root, '.has', 'AGENTS.md'), 'utf8')).toContain('human-authored');
  });

  it('does not write during init dry-run and emits valid JSON', async () => {
    const root = await makeTemporaryDirectory();
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await run(['init', '--workspace', root, '--dry-run', '--json']);

    expect(output).toHaveBeenCalledOnce();
    expect(() => JSON.parse(output.mock.calls[0]?.[0] as string)).not.toThrow();
    await expect(readFile(path.join(root, '.has', 'config.yaml'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(readFile(path.join(root, '.gitignore'), 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('preserves existing starter files and appends to an existing gitignore', async () => {
    const root = await makeTemporaryDirectory();
    const hasRoot = path.join(root, '.has');
    await mkdir(hasRoot, { recursive: true });
    await writeFile(path.join(hasRoot, 'config.yaml'), 'schema_version: 1\nworkspace:\n  name: keep-me\n');
    await writeFile(path.join(hasRoot, 'AGENTS.md'), 'Human-authored instructions\n');
    await writeFile(path.join(root, '.gitignore'), 'node_modules/\n');

    await run(['init', '--workspace', root]);

    expect(await readFile(path.join(hasRoot, 'config.yaml'), 'utf8')).toContain('keep-me');
    await expect(readFile(path.join(hasRoot, 'AGENTS.md'), 'utf8')).resolves.toBe('Human-authored instructions\n');
    await expect(readFile(path.join(root, '.gitignore'), 'utf8')).resolves.toBe('node_modules/\n.has/.local/\n');
  });

  it('prints valid JSON status in global-only mode', async () => {
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const root = await makeTemporaryDirectory();
    await run(['status', '--workspace', root, '--json']);
    const result = JSON.parse(output.mock.calls[0]?.[0] as string) as { projectRoot: string | null };
    expect(result.projectRoot).toBe(path.join(root, '.has'));
  });

  it('reports agent trust as unknown and keeps doctor JSON valid', async () => {
    const root = await makeTemporaryDirectory();
    await run(['init', '--workspace', root]);
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await run(['doctor', '--workspace', root, '--json']);
    const report = JSON.parse(output.mock.calls[0]?.[0] as string) as {
      status: string;
      checks: Array<{ name: string; status: string }>;
    };

    expect(report.status).toBe('WARN');
    expect(report.checks.find((check) => check.name === 'agent trust')?.status).toBe('WARN');
  });

  it('lists, shows, and validates rules and skills as JSON', async () => {
    const root = await makeTemporaryDirectory();
    await writeRule(root);
    await writeSkill(root);
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    await run(['rules', 'list', '--workspace', root, '--json']);
    expect(JSON.parse(output.mock.calls.at(-1)?.[0] as string)).toEqual([
      expect.objectContaining({ id: 'rule-cli', description: 'CLI test rule' }),
    ]);
    await run(['rules', 'show', 'rule-cli', '--workspace', root, '--json']);
    expect(JSON.parse(output.mock.calls.at(-1)?.[0] as string).document).toContain('Keep the CLI safe.');
    await run(['rules', 'validate', '--workspace', root, '--json']);
    expect(JSON.parse(output.mock.calls.at(-1)?.[0] as string)[0].valid).toBe(true);

    await run(['skills', 'list', '--workspace', root, '--json']);
    expect(JSON.parse(output.mock.calls.at(-1)?.[0] as string)).toEqual([
      expect.objectContaining({ name: 'cli-skill', description: 'CLI test skill' }),
    ]);
    await run(['skills', 'show', 'cli-skill', '--workspace', root, '--json']);
    expect(JSON.parse(output.mock.calls.at(-1)?.[0] as string).document).toContain('Use this test skill.');
    await run(['skills', 'validate', '--workspace', root, '--json']);
    expect(JSON.parse(output.mock.calls.at(-1)?.[0] as string)[0].valid).toBe(true);
  });

  it('handles empty knowledge listings, missing items, and invalid knowledge', async () => {
    const root = await makeTemporaryDirectory();
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await run(['rules', 'list', '--workspace', root]);
    expect(output.mock.calls.at(-1)?.[0]).toBe('No rules found.');
    await run(['skills', 'list', '--workspace', root]);
    expect(output.mock.calls.at(-1)?.[0]).toBe('No skills found.');
    await expect(run(['rules', 'show', 'missing', '--workspace', root])).rejects.toThrow('Rule "missing" was not found');
    await expect(run(['skills', 'show', 'missing', '--workspace', root])).rejects.toThrow('Skill "missing" was not found');

    await writeRule(root);
    await writeFile(path.join(root, '.has', 'rules', 'rule-invalid.md'), 'not valid frontmatter');
    await run(['rules', 'validate', '--workspace', root, '--json']);
    expect(JSON.parse(output.mock.calls.at(-1)?.[0] as string).some((entry: { valid: boolean }) => !entry.valid)).toBe(true);
    expect(process.exitCode).toBe(1);
  });

  it('reports invalid project configuration and missing ignore setup in doctor output', async () => {
    const root = await makeTemporaryDirectory();
    await mkdir(path.join(root, '.has'), { recursive: true });
    await writeFile(path.join(root, '.has', 'config.yaml'), 'schema_version: invalid\n');
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await run(['doctor', '--workspace', root, '--json']);

    const report = JSON.parse(output.mock.calls.at(-1)?.[0] as string) as {
      status: string;
      checks: Array<{ name: string; status: string }>;
    };
    expect(report.status).toBe('FAIL');
    expect(report.checks.find((check) => check.name === 'project config')?.status).toBe('FAIL');
    expect(report.checks.find((check) => check.name === '.local gitignore')?.status).toBe('FAIL');
    expect(process.exitCode).toBe(1);
  });

  it('prints human-readable status and empty sync plans', async () => {
    const root = await makeTemporaryDirectory();
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await run(['init', '--workspace', root]);
    await run(['status', '--workspace', root]);
    expect(output.mock.calls.at(-1)?.[0]).toContain(`Project: ${path.join(root, '.has')}`);
    await run(['sync', '--workspace', root]);
    expect(output.mock.calls.join('\n')).toContain('no files to sync');
  });

  it('rejects invalid sync options and unsupported agents', async () => {
    const root = await makeTemporaryDirectory();
    await expect(run(['sync', '--workspace', root, '--dry-run', '--check']))
      .rejects.toThrow('Use either --check or --dry-run, not both');
    await expect(run(['sync', '--workspace', root, '--agent', 'unknown']))
      .rejects.toThrow('Unknown agent "unknown"');
  });

  it('supports sync preview, apply, drift checks, and explicit adoption in JSON mode', async () => {
    const root = await makeTemporaryDirectory();
    const ruleDirectory = path.join(root, '.has', 'rules');
    await mkdir(ruleDirectory, { recursive: true });
    await writeFile(
      path.join(ruleDirectory, 'cli.md'),
      `---\nschema_version: 1\nid: rule-cli\ndescription: CLI test rule\nscope: project\npriority: 1\nglobs: [\"src/**/*.ts\"]\nauthor: human\n---\nKeep the CLI safe.\n`,
    );
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const target = path.join(root, '.github/instructions/rule-cli.instructions.md');

    await run(['sync', '--workspace', root, '--agent', 'copilot', '--dry-run', '--json']);
    const preview = JSON.parse(output.mock.calls.at(-1)?.[0] as string) as {
      operations: Array<{ action: string; path: string }>;
      drift: boolean;
    };
    expect(preview.drift).toBe(true);
    expect(preview.operations).toContainEqual(expect.objectContaining({ action: 'create', path: '.github/instructions/rule-cli.instructions.md' }));
    await expect(readFile(target, 'utf8')).rejects.toMatchObject({ code: 'ENOENT' });

    await run(['sync', '--workspace', root, '--agent', 'copilot', '--json']);
    expect(JSON.parse(output.mock.calls.at(-1)?.[0] as string).applied).toContain('.github/instructions/rule-cli.instructions.md');
    await run(['sync', '--workspace', root, '--agent', 'copilot', '--check', '--json']);
    expect(JSON.parse(output.mock.calls.at(-1)?.[0] as string).drift).toBe(false);

    await writeFile(target, 'Unmanaged changes\n');
    await run(['sync', '--workspace', root, '--agent', 'copilot', '--check', '--json']);
    expect(process.exitCode).toBe(1);
    process.exitCode = 0;
    expect(JSON.parse(output.mock.calls.at(-1)?.[0] as string).blocked).toBe(true);

    await run(['adopt', '.github/instructions/rule-cli.instructions.md', '--workspace', root, '--json']);
    const adopted = JSON.parse(output.mock.calls.at(-1)?.[0] as string) as { backup?: string };
    expect(adopted.backup).toBeDefined();
    await expect(readFile(path.join(root, adopted.backup!), 'utf8')).resolves.toBe('Unmanaged changes\n');
    await expect(readFile(target, 'utf8')).resolves.toContain('Keep the CLI safe.');
  });

  it('supports syncing to Kiro steering and skills', async () => {
    const root = await makeTemporaryDirectory();
    await writeRule(root);
    await writeSkill(root);
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    await run(['sync', '--workspace', root, '--agent', 'kiro', '--dry-run', '--json']);
    const preview = JSON.parse(output.mock.calls.at(-1)?.[0] as string) as {
      operations: Array<{ action: string; path: string }>;
    };
    expect(preview.operations).toContainEqual(
      expect.objectContaining({ action: 'create', path: '.kiro/steering/rule-cli.md' }),
    );
    expect(preview.operations).toContainEqual(
      expect.objectContaining({ action: 'create', path: '.kiro/skills/cli-skill/SKILL.md' }),
    );

    await run(['sync', '--workspace', root, '--agent', 'kiro', '--json']);
    expect(JSON.parse(output.mock.calls.at(-1)?.[0] as string).applied)
      .toContain('.kiro/steering/rule-cli.md');
    await expect(readFile(path.join(root, '.kiro/steering/rule-cli.md'), 'utf8'))
      .resolves.toContain('inclusion: fileMatch');
    await run(['sync', '--workspace', root, '--agent', 'kiro', '--check', '--json']);
    expect(JSON.parse(output.mock.calls.at(-1)?.[0] as string).drift).toBe(false);
  });
});

describe('CLI OpenCode sync', () => {
  it('has doctor warns until an instructions entry covers the generated OpenCode rules', async () => {
    const root = await makeTemporaryDirectory();
    await writeRule(root);
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    type Doctor = { checks: Array<{ name: string; status: string; detail: string }> };
    const doctor = async (): Promise<Doctor['checks'][number] | undefined> => {
      await run(['doctor', '--workspace', root, '--json']);
      return (JSON.parse(output.mock.calls.at(-1)?.[0] as string) as Doctor).checks
        .find((check) => check.name === 'opencode instructions');
    };

    expect(await doctor()).toBeUndefined();
    await run(['sync', '--workspace', root, '--agent', 'opencode', '--json']);
    const warned = await doctor();
    expect(warned?.status).toBe('WARN');
    expect(warned?.detail).toContain('"instructions": [".opencode/rules/*.md"]');

    await writeFile(path.join(root, 'opencode.json'), '{ "instructions": [".opencode/rules/*.md"] }');
    expect((await doctor())?.status).toBe('PASS');
  });

  it('syncs to .opencode and lists opencode among supported agents', async () => {
    const root = await makeTemporaryDirectory();
    await writeRule(root);
    await writeSkill(root);
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);

    await run(['sync', '--workspace', root, '--agent', 'opencode', '--json']);
    const report = JSON.parse(output.mock.calls.at(-1)?.[0] as string) as { applied: string[] };
    expect(report.applied).toContain('.opencode/rules/rule-cli.md');
    expect(report.applied).toContain('.opencode/skills/cli-skill/SKILL.md');

    await expect(run(['sync', '--workspace', root, '--agent', 'nope']))
      .rejects.toThrow(/Supported agents: .*opencode/);
  });
});

describe('CLI import', () => {
  async function seeded(): Promise<string> {
    const root = await makeTemporaryDirectory();
    await run(['init', '--workspace', root]);
    await mkdir(path.join(root, '.kiro', 'steering'), { recursive: true });
    await writeFile(path.join(root, '.kiro', 'steering', 'style.md'), '# Style\nUse tabs.\n');
    await writeFile(path.join(root, 'AGENTS.md'), '# Agents\nRoot rule.\n');
    return root;
  }
  const imported = (root: string): Promise<string> =>
    readFile(path.join(root, '.has', 'rules', 'rule-style.md'), 'utf8');

  it('init and sync never import existing agent files', async () => {
    const root = await seeded();
    await run(['sync', '--workspace', root]);
    await run(['init', '--workspace', root]);
    await expect(imported(root)).rejects.toThrow();
    await expect(readFile(path.join(root, '.has', 'rules', 'rule-agents.md'), 'utf8')).rejects.toThrow();
  });

  it('previews by default, with --dry-run, and writes nothing', async () => {
    const root = await seeded();
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await run(['import', '--workspace', root]);
    await run(['import', '--workspace', root, '--dry-run', '--yes']);
    expect(String(output.mock.calls[0]?.[0])).toContain('Preview only');
    await expect(imported(root)).rejects.toThrow();
  });

  it('writes with --yes and reports JSON', async () => {
    const root = await seeded();
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await run(['import', '--workspace', root, '--yes', '--json', '--from', 'kiro']);
    const report = JSON.parse(String(output.mock.calls[0]?.[0])) as { written: boolean; items: unknown[] };
    expect(report.written).toBe(true);
    expect(report.items).toHaveLength(1);
    expect(await imported(root)).toContain('Imported by HAS');
    output.mockClear();
    await run(['import', '--workspace', root, '--yes']);
    expect(String(output.mock.calls[0]?.[0])).toContain('SKIPPED-EXISTS');
  });

  it('asks on a TTY and only writes on y', async () => {
    const root = await seeded();
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const answers = ['n', 'y'];
    vi.doMock('node:readline/promises', () => ({
      createInterface: () => ({ question: async () => answers.shift() ?? 'n', close: () => undefined }),
    }));
    const tty = Object.getOwnPropertyDescriptor(process.stdin, 'isTTY');
    Object.defineProperty(process.stdin, 'isTTY', { value: true, configurable: true });
    try {
      await run(['import', '--workspace', root, '--from', 'kiro']);
      await expect(imported(root)).rejects.toThrow();
      await run(['import', '--workspace', root, '--from', 'kiro']);
      expect(await imported(root)).toContain('Imported by HAS');
    } finally {
      vi.doUnmock('node:readline/promises');
      if (tty) Object.defineProperty(process.stdin, 'isTTY', tty);
      else delete (process.stdin as { isTTY?: boolean }).isTTY;
    }
  });

  it('rejects --global with --workspace and unknown agents', async () => {
    const root = await seeded();
    await expect(run(['import', '--global', '--workspace', root])).rejects.toThrow('cannot be combined');
    await expect(run(['import', '--workspace', root, '--from', 'vim'])).rejects.toThrow('Unknown agent');
  });
});

describe('CLI import output', () => {
  it('escapes terminal control characters from source file names', async () => {
    const root = await makeTemporaryDirectory();
    await run(['init', '--workspace', root]);
    await mkdir(path.join(root, '.kiro', 'steering'), { recursive: true });
    await writeFile(path.join(root, '.kiro', 'steering', 'evil\u001b[2J\u009b31m.md'), 'body\n');
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await run(['import', '--workspace', root]);
    const text = String(output.mock.calls[0]?.[0]);
    expect(text).not.toMatch(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/);
    expect(text).toContain('%1B');
  });

  it('escapes C1 control characters in JSON output and keeps it valid JSON', async () => {
    const root = await makeTemporaryDirectory();
    await run(['init', '--workspace', root]);
    await mkdir(path.join(root, '.kiro', 'steering'), { recursive: true });
    await writeFile(path.join(root, '.kiro', 'steering', 'evil\u009b31m.md'), 'body\n');
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await run(['import', '--workspace', root, '--json']);
    const text = String(output.mock.calls[0]?.[0]);
    expect(text).not.toMatch(/[\u007f-\u009f]/);
    const report = JSON.parse(text) as { items: Array<{ source: string }> };
    expect(report.items[0]?.source).toContain('\u009b');
  });
});

describe('CLI new', () => {
  it('creates a rule and a skill, previews with --dry-run, and prints JSON', async () => {
    const root = await makeTemporaryDirectory();
    await run(['init', '--workspace', root]);
    const output = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    await run(['rules', 'new', 'dry', '--description', 'Dry', '--dry-run', '--workspace', root]);
    expect(String(output.mock.calls[0]?.[0])).toContain('Would create');
    await expect(readFile(path.join(root, '.has', 'rules', 'rule-dry.md'), 'utf8')).rejects.toThrow();

    await run(['rules', 'new', 'style', '--description', 'Style', '--glob', 'src/**', '--json', '--workspace', root]);
    expect(JSON.parse(String(output.mock.calls[1]?.[0]))).toMatchObject({ name: 'rule-style', created: true });

    await run(['skills', 'new', 'notes', '--description', 'Notes', '--compatibility', 'kiro', '--workspace', root]);
    expect(String(output.mock.calls[2]?.[0])).toContain('Created');
    expect(await readFile(path.join(root, '.has', 'skills', 'notes', 'SKILL.md'), 'utf8')).toContain('- kiro');
  });

  it('rejects --global combined with --workspace', async () => {
    const root = await makeTemporaryDirectory();
    for (const command of ['rules', 'skills']) {
      await expect(
        run([command, 'new', 'x', '--description', 'X', '--global', '--workspace', root]),
      ).rejects.toThrow('cannot be combined');
    }
  });

  it('requires a description and refuses to overwrite', async () => {
    const root = await makeTemporaryDirectory();
    await run(['init', '--workspace', root]);
    vi.spyOn(console, 'log').mockImplementation(() => undefined);
    vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
    await expect(run(['rules', 'new', 'x', '--workspace', root])).rejects.toThrow();
    await run(['skills', 'new', 'dup', '--description', 'D', '--workspace', root]);
    await expect(run(['skills', 'new', 'dup', '--description', 'D', '--workspace', root])).rejects.toThrow('already exists');
  });
});
