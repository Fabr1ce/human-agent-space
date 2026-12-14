// End-to-end smoke test: runs the built CLI against a throwaway project.
// Run `npm run build` first. Exits non-zero on the first failed expectation.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const cli = resolve(dirname(fileURLToPath(import.meta.url)), "../dist/bin/has.js");
const project = await mkdtemp(join(tmpdir(), "has-smoke-"));
const home = await mkdtemp(join(tmpdir(), "has-smoke-home-"));
const env = { ...process.env, HOME: home, USERPROFILE: home };

function has(...args) {
  return execFileSync(process.execPath, [cli, ...args, "--workspace", project], {
    env,
    encoding: "utf8",
  });
}

function expect(condition, message) {
  if (!condition) {
    throw new Error(`Smoke test failed: ${message}`);
  }
}

try {
  has("init");
  expect(existsSync(join(project, ".has", "config.yaml")), "init creates config.yaml");

  await mkdir(join(project, ".has", "rules"), { recursive: true });
  await writeFile(
    join(project, ".has", "rules", "rule-smoke.md"),
    "---\nschema_version: 1\nid: rule-smoke\ndescription: Smoke rule\nscope: project\npriority: 1\nglobs: []\nauthor: human\n---\nKeep it simple.\n",
  );
  expect(has("rules", "list").includes("rule-smoke"), "rules list shows the new rule");

  const dryRun = has("sync", "--dry-run", "--agent", "kiro");
  expect(dryRun.includes("rule-smoke"), "dry-run plans the rule");
  expect(!existsSync(join(project, ".kiro")), "dry-run writes nothing");

  has("sync", "--agent", "kiro");
  const generated = await readFile(join(project, ".kiro", "steering", "rule-smoke.md"), "utf8");
  expect(generated.includes("Keep it simple."), "sync writes the Kiro steering file");
  has("sync", "--check", "--agent", "kiro");
  console.log("Smoke test passed.");
} finally {
  await rm(project, { recursive: true, force: true });
  await rm(home, { recursive: true, force: true });
}
