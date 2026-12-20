import path from 'node:path';
import matter from 'gray-matter';
import { listAdapters, parseAdapterId } from '../adapters/registry.js';
import { createFileIfAbsent } from './files.js';
import { fileExists } from './knowledge.js';
import { formatValidationErrors, validateDocument } from './validation.js';
import type { WorkspaceRoots } from './workspace.js';

export interface ScaffoldResult {
  kind: 'rule' | 'skill';
  name: string;
  path: string;
  created: boolean;
  content: string;
}

interface CommonOptions {
  description: string;
  global?: boolean;
  dryRun?: boolean;
}

export interface NewRuleOptions extends CommonOptions {
  id: string;
  globs?: string[];
}

export interface NewSkillOptions extends CommonOptions {
  name: string;
  compatibility?: string[];
}

/** Creates a valid rule template. Never overwrites an existing file. */
export async function createRule(roots: WorkspaceRoots, options: NewRuleOptions): Promise<ScaffoldResult> {
  const id = options.id.startsWith('rule-') ? options.id : `rule-${options.id}`;
  const frontmatter = {
    schema_version: 1,
    id,
    description: options.description.trim(),
    scope: options.global ? 'global' : 'project',
    priority: 0,
    globs: options.globs ?? [],
    author: 'human',
  };
  const root = destination(roots, options.global);
  return write('rule', id, path.join(root, 'rules', `${id}.md`), frontmatter, 'Write the rule here.', options);
}

/** Creates a valid skill template. Never overwrites an existing file. */
export async function createSkill(roots: WorkspaceRoots, options: NewSkillOptions): Promise<ScaffoldResult> {
  const frontmatter = {
    schema_version: 1,
    name: options.name,
    description: options.description.trim(),
    version: '1.0.0',
    compatibility: options.compatibility?.length
      ? options.compatibility.map((agent) => parseAdapterId(agent))
      : listAdapters().map((adapter) => adapter.id),
    tags: [],
    author: 'human',
  };
  const root = destination(roots, options.global);
  return write(
    'skill',
    options.name,
    path.join(root, 'skills', options.name, 'SKILL.md'),
    frontmatter,
    'Describe when to use this skill and the steps to follow.',
    options,
  );
}

function destination(roots: WorkspaceRoots, global: boolean | undefined): string {
  const root = global ? roots.globalRoot : roots.projectRoot;
  if (!root) {
    throw new Error('No project .has workspace found. Run `has init` first, pass --workspace, or use --global.');
  }
  return root;
}

async function write(
  kind: 'rule' | 'skill',
  name: string,
  target: string,
  frontmatter: Record<string, unknown>,
  body: string,
  options: CommonOptions,
): Promise<ScaffoldResult> {
  const validation = validateDocument(kind, frontmatter);
  if (!validation.valid) {
    throw new Error(`Invalid ${kind}: ${formatValidationErrors(validation.errors)}`);
  }
  const content = matter.stringify(`${body}\n`, frontmatter);
  const exists = `${target} already exists; HAS never overwrites it`;
  if (options.dryRun) {
    if (await fileExists(target)) {
      throw new Error(exists);
    }
    return { kind, name, path: target, created: false, content };
  }
  if (!(await createFileIfAbsent(target, content))) {
    throw new Error(exists);
  }
  return { kind, name, path: target, created: true, content };
}
