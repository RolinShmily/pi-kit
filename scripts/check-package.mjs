import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const manifest = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

assert.equal(manifest.name, "@rol1n/pi-kit");
assert.match(manifest.version, /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/, "Expected a release version in package.json");
assert.equal(manifest.type, "module");
assert.equal(manifest.license, "MIT");
assert.ok(manifest.keywords.includes("pi-package"), "Missing pi-package discovery keyword");
assert.ok(Array.isArray(manifest.files), "Expected a files allowlist");

// Validate the hand-maintained manifest; never generate or rewrite it.
// Extensions are flat directories at the package root; bundled prompt templates and
// skills live inside the extension that ships them.
const extensions = readdirSync(root, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(root, entry.name, "index.ts")))
  .map((entry) => entry.name)
  .sort();
assert.ok(extensions.length > 0, "No extension directories found at the package root");
assert.deepEqual(
  [...manifest.pi.extensions].sort(),
  extensions.map((name) => `./${name}/index.ts`),
  "pi.extensions must declare every extension entry exactly once",
);
for (const name of extensions) {
  assert.ok(existsSync(join(root, name, "README.md")), `Missing ${name}/README.md`);
  assert.ok(manifest.files.includes(name), `files must include the complete ${name} directory`);
}

// Layout guard: resources are bundled with their owning extension, not in parallel roots.
for (const retired of ["extensions", "prompts", "skills"]) {
  assert.ok(!existsSync(join(root, retired)), `Resource root ${retired}/ must be bundled inside its owning extension`);
}

// Prompt templates and skills are contributed by extensions through
// `resources_discover`, so they follow the extension allowlist instead of living in
// manifest-declared resource roots. The manifest must not declare them again.
const promptsDir = join(root, "prompt-snipaste", "prompts");
assert.deepEqual(manifest.pi.prompts, [], "pi.prompts must stay empty: prompt-snipaste contributes its templates at runtime");
assert.ok(existsSync(promptsDir), "Missing prompt-snipaste/prompts");

const skillsDir = join(root, "multi-harness", "skills");
assert.deepEqual(manifest.pi.skills, [], "pi.skills must stay empty: multi-harness and subagent contribute the skill at runtime");
assert.ok(existsSync(skillsDir), "Missing multi-harness/skills");

const skills = readdirSync(skillsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && existsSync(join(skillsDir, entry.name, "SKILL.md")))
  .map((entry) => entry.name);
assert.ok(skills.length > 0, "Expected at least one skill directory containing SKILL.md");

// Guard the runtime wiring: the resource directories are useless without it.
for (const [extension, marker] of [
  ["prompt-snipaste", "registerPromptResources(pi)"],
  ["multi-harness", "registerSkillResources(pi)"],
  ["subagent", "registerSkillResources(pi)"],
]) {
  assert.ok(existsSync(join(root, extension, "resources.ts")), `Missing ${extension}/resources.ts`);
  assert.ok(
    readFileSync(join(root, extension, "index.ts"), "utf8").includes(marker),
    `${extension}/index.ts must call ${marker} so bundled resources load with the extension`,
  );
}

assert.deepEqual(manifest.pi.themes, []);
for (const name of ["@earendil-works/pi-ai", "@earendil-works/pi-agent-core", "@earendil-works/pi-coding-agent", "@earendil-works/pi-tui", "typebox"]) {
  assert.equal(manifest.peerDependencies[name], "*", `${name} must remain a host-provided peer`);
  assert.ok(!manifest.dependencies?.[name], `Do not install a separate copy of ${name}`);
}
for (const exclusion of ["!**/test/**", "!**/tests/**", "!**/*.{test,spec}.{ts,js,mjs,cjs}", "!**/.env", "!**/.env.*"]) {
  assert.ok(manifest.files.includes(exclusion), `Missing package exclusion: ${exclusion}`);
}
for (const path of ["LICENSE", "README.md", "README_zh.md", "CHANGELOG.md", "CONTRIBUTING.md", "AGENTS.md", "scripts/check-package.mjs"]) {
  assert.ok(existsSync(join(root, path)), `Missing ${path}`);
}
for (const path of ["docs", "CONTRIBUTING.md", "AGENTS.md"]) {
  assert.ok(manifest.files.includes(path), `files must include ${path}`);
}
for (const doc of ["architecture", "development", "design", "reference"]) {
  assert.ok(existsSync(join(root, "docs", `${doc}.md`)), `Missing docs/${doc}.md`);
}

const promptCount = readdirSync(promptsDir).filter((name) => name.endsWith(".md")).length;
console.log(`Checked ${manifest.name}@${manifest.version}: ${extensions.length} extensions, ${promptCount} prompts, ${skills.length} skill${skills.length === 1 ? "" : "s"}.`);
