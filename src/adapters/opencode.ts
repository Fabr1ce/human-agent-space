import path from 'node:path';
import type { WorkspaceRoots } from '../core/workspace.js';
import { isDirectory } from '../core/files.js';
import { fileExists } from '../core/knowledge.js';
import { projectKnowledge } from './project-knowledge.js';
import type { AdapterProjector } from './types.js';

export const opencodeProjector: AdapterProjector = {
  id: 'opencode',
  label: 'OpenCode',
  async detect(roots: WorkspaceRoots) {
    const root = roots.repositoryRoot;
    if (!root) {
      return { configured: false, paths: [] };
    }
    const paths: string[] = [];
    if (await isDirectory(path.join(root, '.opencode'))) {
      paths.push('.opencode');
    }
    for (const name of ['opencode.json', 'opencode.jsonc']) {
      if (await fileExists(path.join(root, name))) {
        paths.push(name);
      }
    }
    return { configured: paths.length > 0, paths };
  },
  capabilities() {
    return {
      instructionRoot: '.opencode/rules',
      skillRoot: '.opencode/skills',
      pathScopedRules: false,
      nativeSkills: true,
      verified: 'partial',
    };
  },
  project: (roots: WorkspaceRoots) =>
    projectKnowledge(
      roots,
      'opencode',
      (rule) => `.opencode/rules/${rule.id}.md`,
    ),
};
