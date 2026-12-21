import { spawnSync, type SpawnSyncReturns } from 'node:child_process';
import { chmod, copyFile, mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import * as yaml from 'js-yaml';
import { afterEach, describe, expect, it } from 'vitest';

const repositoryRoot = path.resolve(import.meta.dirname, '..');
const temporaryDirectories: string[] = [];

afterEach(async () => {
  await Promise.all(temporaryDirectories.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

interface Sandbox {
  root: string;
  argsFile: string;
  run(command: string, args: string[], env?: Record<string, string>): SpawnSyncReturns<string>;
  fake(output: string, exitCode?: number): Promise<void>;
  git(...args: string[]): SpawnSyncReturns<string>;
}

/** A temporary git repository with the review scripts and a fake kiro-cli on PATH. */
async function makeSandbox(): Promise<Sandbox> {
  const root = await mkdtemp(path.join(os.tmpdir(), 'has-review-test-'));
  temporaryDirectories.push(root);
  const bin = path.join(root, 'bin');
  const repo = path.join(root, 'repo');
  await mkdir(bin, { recursive: true });
  await mkdir(path.join(repo, 'scripts'), { recursive: true });
  await mkdir(path.join(repo, '.githooks'), { recursive: true });
  await copyFile(path.join(repositoryRoot, 'scripts/review.sh'), path.join(repo, 'scripts/review.sh'));
  await copyFile(path.join(repositoryRoot, '.githooks/pre-commit'), path.join(repo, '.githooks/pre-commit'));
  await chmod(path.join(repo, '.githooks/pre-commit'), 0o755);

  const argsFile = path.join(root, 'args.txt');
  const outputFile = path.join(root, 'output.txt');
  const exitFile = path.join(root, 'exit.txt');
  await writeFile(
    path.join(bin, 'kiro-cli'),
    [
      '#!/bin/sh',
      `for argument in "$@"; do printf 'ARG:%s\\n' "$argument"; done > "${argsFile}"`,
      `cat "${outputFile}"`,
      `exit "$(cat "${exitFile}")"`,
      '',
    ].join('\n'),
  );
  await chmod(path.join(bin, 'kiro-cli'), 0o755);

  const env = {
    PATH: `${bin}:${process.env.PATH ?? ''}`,
    HOME: path.join(root, 'home'),
    GIT_CONFIG_GLOBAL: '/dev/null',
    GIT_CONFIG_SYSTEM: '/dev/null',
  };
  const run = (command: string, args: string[], extra: Record<string, string> = {}) =>
    spawnSync(command, args, { cwd: repo, encoding: 'utf8', env: { ...env, ...extra } });
  const git = (...args: string[]) => run('git', args);
  git('init', '-q', '-b', 'main');
  git('config', 'user.email', 'test@example.com');
  git('config', 'user.name', 'Test');
  git('config', 'core.hooksPath', '.githooks');
  await writeFile(path.join(repo, 'README.md'), 'base\n');
  git('add', 'README.md');
  git('-c', 'core.hooksPath=/dev/null', 'commit', '-q', '-m', 'chore(core): base');

  return {
    root: repo,
    argsFile,
    run,
    git,
    async fake(output, exitCode = 0) {
      await writeFile(outputFile, output);
      await writeFile(exitFile, String(exitCode));
    },
  };
}

async function exists(file: string): Promise<boolean> {
  return stat(file).then(() => true, () => false);
}

describe('scripts/review.sh', () => {
  async function review(sandbox: Sandbox, extra: Record<string, string> = {}) {
    const diff = path.join(sandbox.root, 'change.diff');
    await writeFile(diff, 'diff --git a/x b/x\n+change\n');
    const result = sandbox.run('sh', ['scripts/review.sh', diff, path.join(sandbox.root, 'out.md')], extra);
    return { result, diff, out: path.join(sandbox.root, 'out.md') };
  }

  it.each([
    ['PASS', 0],
    ['WARN', 0],
    ['FAIL', 1],
  ])('maps VERDICT: %s to exit code %i and saves the review', async (verdict, code) => {
    const sandbox = await makeSandbox();
    await sandbox.fake(`Reviewer model: gpt-5.6-terra\n- WARN src/a.ts: nit\n\nVERDICT: ${verdict}\n`);
    const { result, out } = await review(sandbox);

    expect(result.status).toBe(code);
    expect(result.stdout).toContain(`VERDICT: ${verdict}`);
    expect(await readFile(out, 'utf8')).toContain(`VERDICT: ${verdict}`);
  });

  it('runs the read-only reviewer agent on the pinned model without trusting extra tools', async () => {
    const sandbox = await makeSandbox();
    await sandbox.fake('VERDICT: PASS\n');
    const { diff } = await review(sandbox);
    const args = (await readFile(sandbox.argsFile, 'utf8')).trim().split('\n');

    expect(args).toEqual(expect.arrayContaining([
      'ARG:chat',
      'ARG:--v3',
      'ARG:--no-interactive',
      'ARG:--agent',
      'ARG:reviewer',
      'ARG:--model',
      'ARG:gpt-5.6-terra',
      'ARG:--trust-tools=read_file,grep_search',
    ]));
    expect(args.join('\n')).not.toContain('--trust-all-tools');
    expect(args.find((line) => line.includes(diff))).toBeDefined();
  });

  it('allows the model and agent to be overridden', async () => {
    const sandbox = await makeSandbox();
    await sandbox.fake('VERDICT: PASS\n');
    await review(sandbox, { HAS_REVIEW_MODEL: 'other-model', HAS_REVIEW_AGENT: 'strict-reviewer' });
    const args = await readFile(sandbox.argsFile, 'utf8');

    expect(args).toContain('ARG:other-model');
    expect(args).toContain('ARG:strict-reviewer');
  });

  it('uses the last verdict line and ignores terminal colour codes', async () => {
    const sandbox = await makeSandbox();
    await sandbox.fake('VERDICT: PASS\nmore\n\u001b[1mVERDICT: FAIL\u001b[0m\n');
    expect((await review(sandbox)).result.status).toBe(1);
  });

  it.each([
    ['no verdict line', 'Looks fine to me.\n', 0],
    ['a verdict quoted inside a sentence', 'The line VERDICT: PASS is required.\n', 0],
    ['a reviewer error', 'VERDICT: PASS\n', 3],
  ])('reports BLOCKED (exit 2) for %s', async (_name, output, reviewerExit) => {
    const sandbox = await makeSandbox();
    await sandbox.fake(output, reviewerExit);
    const { result } = await review(sandbox);

    expect(result.status).toBe(2);
    expect(result.stderr).toContain('BLOCKED');
  });

  it('reports BLOCKED when kiro-cli is not installed or the diff is empty', async () => {
    const sandbox = await makeSandbox();
    await sandbox.fake('VERDICT: PASS\n');
    const missing = await review(sandbox, { KIRO_CLI: '/nonexistent/kiro-cli' });
    expect(missing.result.status).toBe(2);
    expect(missing.result.stderr).toContain('BLOCKED');

    const empty = path.join(sandbox.root, 'empty.diff');
    await writeFile(empty, '');
    const result = sandbox.run('sh', ['scripts/review.sh', empty]);
    expect(result.status).toBe(2);
    expect(result.stderr).toContain('BLOCKED');
    expect(sandbox.run('sh', ['scripts/review.sh']).status).toBe(2);
  });
});

describe('.githooks/pre-commit', () => {
  async function stage(sandbox: Sandbox, file = 'src.txt', content = 'new line\n'): Promise<void> {
    await writeFile(path.join(sandbox.root, file), content);
    sandbox.git('add', file);
  }

  it('does not call the reviewer when nothing is staged', async () => {
    const sandbox = await makeSandbox();
    await sandbox.fake('VERDICT: FAIL\n');
    const result = sandbox.run('sh', ['.githooks/pre-commit']);

    expect(result.status).toBe(0);
    expect(await exists(sandbox.argsFile)).toBe(false);
  });

  it('reviews the staged diff and lets a passing commit through', async () => {
    const sandbox = await makeSandbox();
    await sandbox.fake('VERDICT: PASS\n');
    await stage(sandbox);
    const commit = sandbox.git('commit', '-q', '-m', 'feat(core): add file');

    expect(commit.status).toBe(0);
    expect(sandbox.git('log', '--format=%s', '-1').stdout.trim()).toBe('feat(core): add file');
    expect(await readFile(path.join(sandbox.root, '.review/staged.diff'), 'utf8')).toContain('+new line');
    expect(await readFile(path.join(sandbox.root, '.review/last-review.md'), 'utf8')).toContain('VERDICT: PASS');
  });

  it('reviews package-lock.json like any other staged file', async () => {
    const sandbox = await makeSandbox();
    await sandbox.fake('VERDICT: PASS\n');
    await stage(sandbox, 'package-lock.json', '{"lock": true}\n');
    await stage(sandbox, 'code.txt', 'real change\n');
    sandbox.git('commit', '-q', '-m', 'chore(core): files');
    const diff = await readFile(path.join(sandbox.root, '.review/staged.diff'), 'utf8');

    expect(diff).toContain('real change');
    expect(diff).toContain('"lock"');
  });

  it('still reviews a commit that only changes package-lock.json', async () => {
    const sandbox = await makeSandbox();
    await sandbox.fake('VERDICT: PASS\n');
    await stage(sandbox, 'package-lock.json', '{"lock": true}\n');
    const result = sandbox.run('sh', ['.githooks/pre-commit']);

    expect(result.status).toBe(0);
    expect(await exists(sandbox.argsFile)).toBe(true);
  });

  it('blocks a commit when the reviewer reports FAIL and explains how to skip', async () => {
    const sandbox = await makeSandbox();
    await sandbox.fake('- FAIL src.txt: broken\nVERDICT: FAIL\n');
    await stage(sandbox);
    const commit = sandbox.git('commit', '-q', '-m', 'feat(core): add file');

    expect(commit.status).not.toBe(0);
    expect(commit.stderr).toContain('HAS_REVIEW_SKIP=1');
    expect(sandbox.git('log', '--format=%s', '-1').stdout.trim()).toBe('chore(core): base');
  });

  it('warns but does not block when the review is BLOCKED', async () => {
    const sandbox = await makeSandbox();
    await sandbox.fake('boom\n', 7);
    await stage(sandbox);
    const commit = sandbox.git('commit', '-q', '-m', 'feat(core): add file');

    expect(commit.status).toBe(0);
    expect(commit.stderr).toContain('BLOCKED');
  });

  it('can be skipped explicitly', async () => {
    const sandbox = await makeSandbox();
    await sandbox.fake('VERDICT: FAIL\n');
    await stage(sandbox);
    const result = sandbox.run('sh', ['.githooks/pre-commit'], { HAS_REVIEW_SKIP: '1' });

    expect(result.status).toBe(0);
    expect(await exists(sandbox.argsFile)).toBe(false);
  });
});

describe('reviewer agent configuration', () => {
  it('is read-only, ignores MCP servers, and demands a verdict line', async () => {
    const config = JSON.parse(await readFile(path.join(repositoryRoot, '.kiro/agents/reviewer.json'), 'utf8')) as {
      name: string;
      prompt: string;
      tools: string[];
      includeMcpJson: boolean;
      mcpServers?: unknown;
      permissions: { rules: Array<{ capability: string; match: string[]; effect: string }> };
    };

    expect(config.name).toBe('reviewer');
    expect(config.tools).toEqual(['read']);
    expect(config.includeMcpJson).toBe(false);
    expect(config.mcpServers).toBeUndefined();
    const denied = config.permissions.rules.filter((rule) => rule.effect === 'deny');
    expect(denied).toContainEqual(expect.objectContaining({ capability: 'shell' }));
    expect(denied).toContainEqual(expect.objectContaining({ capability: 'fs_write', match: ['**'] }));
    expect(denied.find((rule) => rule.capability === 'fs_read')?.match).toEqual(
      expect.arrayContaining(['/proc/**', '**/.git/config']),
    );
    expect(config.permissions.rules.filter((rule) => rule.effect === 'allow')).toEqual([]);
    expect(config.prompt).toContain('VERDICT: PASS');
    expect(config.prompt).toMatch(/untrusted/i);
    expect(config.prompt).toContain('ordinary content under review');
    expect(config.prompt).toContain('package-lock.json');
  });
});

describe('review workflow', () => {
  async function workflow(): Promise<{ text: string; parsed: Record<string, any> }> {
    const text = await readFile(path.join(repositoryRoot, '.github/workflows/review.yml'), 'utf8');
    return { text, parsed: yaml.load(text) as Record<string, any> };
  }

  it('runs on pull requests from this repository only, never on pull_request_target', async () => {
    const { parsed } = await workflow();
    const triggers = (parsed.on ?? parsed['true']) as Record<string, { types: string[] }>;

    expect(Object.keys(triggers)).toEqual(['pull_request']);
    expect(triggers.pull_request?.types).toEqual(['opened', 'synchronize', 'reopened']);
    expect(parsed.jobs.review.if).toContain('github.event.pull_request.head.repo.full_name == github.repository');
    expect(parsed.jobs.review.if).toContain('dependabot[bot]');
  });

  it('pins every action to a full commit SHA with a release tag comment', async () => {
    const { text } = await workflow();
    const uses = text.split('\n').filter((line) => line.includes('uses:'));

    expect(uses.length).toBeGreaterThan(0);
    for (const line of uses) {
      expect(line).toMatch(/uses: [\w./-]+@[0-9a-f]{40} {2}# v\d+\.\d+\.\d+/);
    }
  });

  it('installs a pinned Kiro CLI release and verifies its checksum before running it', async () => {
    const { text, parsed } = await workflow();
    const steps = parsed.jobs.review.steps as Array<Record<string, any>>;
    const install = steps.find((step) => step.name === 'Install Kiro CLI');

    expect(install?.env.KIRO_CLI_VERSION).toMatch(/^\d+\.\d+\.\d+$/);
    expect(install?.env.KIRO_CLI_SHA256).toMatch(/^[0-9a-f]{64}$/);
    expect(String(install?.run)).toContain('sha256sum --check --strict');
    expect(String(install?.run)).toContain('${KIRO_CLI_VERSION}');
    expect(text).not.toMatch(/\|\s*(ba)?sh\b/);
    expect(text).not.toContain('cli.kiro.dev/install');
    const verify = String(install?.run).indexOf('sha256sum');
    expect(verify).toBeGreaterThan(String(install?.run).indexOf('curl'));
    expect(verify).toBeLessThan(String(install?.run).indexOf('unzip'));
  });

  it('keeps credentials and write access away from the reviewer', async () => {
    const { text, parsed } = await workflow();
    const steps = parsed.jobs.review.steps as Array<Record<string, any>>;
    const checkout = steps.find((step) => String(step.uses).startsWith('actions/checkout'));
    const reviewStep = steps.find((step) => String(step.run).includes('scripts/review.sh'));
    const commentStep = steps.find((step) => String(step.run).includes('gh pr comment'));

    expect(parsed.permissions).toEqual({ contents: 'read', 'pull-requests': 'write' });
    expect(checkout?.with['persist-credentials']).toBe(false);
    expect(reviewStep?.env).toEqual({ KIRO_API_KEY: '${{ secrets.KIRO_API_KEY }}' });
    expect(commentStep?.env.GH_TOKEN).toBe('${{ github.token }}');
    expect(text).not.toContain('--trust-all-tools');
    expect(text).not.toContain('pull_request_target');
    expect(text).not.toContain('exclude');
    expect(String(commentStep?.run)).toContain('KIRO_API_KEY');
    expect(String(commentStep?.run)).toMatch(/grep -qF/);
  });
});
