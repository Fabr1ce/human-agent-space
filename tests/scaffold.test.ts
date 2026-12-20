import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createRule, createSkill } from '../src/core/scaffold.js';
import { listRules, listSkills } from '../src/core/knowledge.js';
import { resolveWorkspace } from '../src/core/workspace.js';

const directories: string[] = [];

async function project() {
  const root = await mkdtemp(path.join(os.tmpdir(), 'has-scaffold-test-'));
  directories.push(root);
  await mkdir(path.join(root, '.has'), { recursive: true });
  await writeFile(path.join(root, '.has', 'config.yaml'), 'schema_version: 1\n');
  return { root, roots: resolveWorkspace(root, path.join(root, 'home'), root) };
}

afterEach(async () => {
  await Promise.all(directories.splice(0).map((d) => rm(d, { recursive: true, force: true })));
});

describe('createRule', () => {
  it('writes a valid project rule that HAS can list, adding the rule- prefix', async () => {
    const { root, roots } = await project();
    const result = await createRule(roots, { id: 'versions', description: 'Prefer latest versions', globs: ['src/**'] });
    expect(result).toMatchObject({ kind: 'rule', name: 'rule-versions', created: true });
    expect(result.path).toBe(path.join(root, '.has', 'rules', 'rule-versions.md'));
    const rules = await listRules(roots);
    expect(rules.map((rule) => [rule.id, rule.scope, rule.globs])).toEqual([['rule-versions', 'project', ['src/**']]]);
  });

  it('writes a global rule under the global root', async () => {
    const { roots } = await project();
    const result = await createRule(roots, { id: 'rule-g', description: 'Global', global: true });
    expect(result.path).toBe(path.join(roots.globalRoot, 'rules', 'rule-g.md'));
    expect(await readFile(result.path, 'utf8')).toContain('scope: global');
  });

  it('previews with dryRun and writes nothing', async () => {
    const { roots } = await project();
    const result = await createRule(roots, { id: 'dry', description: 'Dry', dryRun: true });
    expect(result.created).toBe(false);
    expect(result.content).toContain('id: rule-dry');
    await expect(readFile(result.path, 'utf8')).rejects.toThrow();
  });

  it('never overwrites an existing rule', async () => {
    const { roots } = await project();
    await createRule(roots, { id: 'keep', description: 'First' });
    await expect(createRule(roots, { id: 'keep', description: 'Second' })).rejects.toThrow('already exists');
    const text = await readFile(path.join(roots.projectRoot!, 'rules', 'rule-keep.md'), 'utf8');
    expect(text).toContain('First');
  });

  it('fails a dry run when the file already exists', async () => {
    const { roots } = await project();
    await createRule(roots, { id: 'here', description: 'Here' });
    await expect(createRule(roots, { id: 'here', description: 'Here', dryRun: true })).rejects.toThrow('already exists');
  });

  it('rejects invalid ids and empty descriptions', async () => {
    const { roots } = await project();
    await expect(createRule(roots, { id: '../x', description: 'Bad' })).rejects.toThrow();
    await expect(createRule(roots, { id: 'ok', description: '  ' })).rejects.toThrow();
  });

  it('requires a project workspace unless global', async () => {
    const roots = { globalRoot: '/nowhere/.has', projectRoot: null, localRoot: '/nowhere/.l', repositoryRoot: null };
    await expect(createRule(roots, { id: 'x', description: 'X' })).rejects.toThrow('No project .has workspace');
  });
});

describe('createSkill', () => {
  it('writes a valid skill that HAS can list, defaulting compatibility to all adapters', async () => {
    const { root, roots } = await project();
    const result = await createSkill(roots, { name: 'release-notes', description: 'Write release notes' });
    expect(result.path).toBe(path.join(root, '.has', 'skills', 'release-notes', 'SKILL.md'));
    const skills = await listSkills(roots);
    expect(skills).toHaveLength(1);
    expect(skills[0]?.compatibility).toEqual(expect.arrayContaining(['kiro', 'copilot', 'claude-code']));
  });

  it('accepts explicit compatibility and never overwrites', async () => {
    const { roots } = await project();
    await createSkill(roots, { name: 'one', description: 'One', compatibility: ['kiro'] });
    expect(await readFile(path.join(roots.projectRoot!, 'skills', 'one', 'SKILL.md'), 'utf8')).toContain('- kiro');
    await expect(createSkill(roots, { name: 'one', description: 'Again' })).rejects.toThrow('already exists');
  });

  it('rejects unknown agents in compatibility', async () => {
    const { roots } = await project();
    await expect(createSkill(roots, { name: 'x', description: 'X', compatibility: ['kiroo'] })).rejects.toThrow('Unknown agent');
  });

  it('writes a global skill under the global root', async () => {
    const { roots } = await project();
    const result = await createSkill(roots, { name: 'g', description: 'G', global: true });
    expect(result.path).toBe(path.join(roots.globalRoot, 'skills', 'g', 'SKILL.md'));
  });

  it('rejects names that are not lowercase-hyphen', async () => {
    await expect(createSkill((await project()).roots, { name: '../x', description: 'X' })).rejects.toThrow();
    const { roots } = await project();
    await expect(createSkill(roots, { name: 'Bad Name', description: 'X' })).rejects.toThrow();
  });
});
