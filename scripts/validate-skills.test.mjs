import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const VALIDATOR = join(dirname(fileURLToPath(import.meta.url)), "validate-skills.mjs");

function run(root) {
  return spawnSync(process.execPath, [VALIDATOR, root], { encoding: "utf8" });
}

function makeSkill(name, { body = "Body.", extra = "", description = `${name} fixture description` } = {}) {
  return `---\nname: ${name}\ndescription: ${description}\n${extra}---\n${body}\n`;
}

// Writes a throwaway repo root: stack.json plus skills/<name>/SKILL.md and optional references/*.md.
function fixture(t, specs) {
  const root = mkdtempSync(join(tmpdir(), "validate-skills-"));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  mkdirSync(join(root, "skills"), { recursive: true });
  const listed = Object.fromEntries(Object.keys(specs).map((name) => [name, {}]));
  writeFileSync(join(root, "stack.json"), JSON.stringify({ skills: listed }));
  for (const [name, spec] of Object.entries(specs)) {
    const dir = join(root, "skills", name);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "SKILL.md"), spec.skill);
    if (spec.references) {
      mkdirSync(join(dir, "references"), { recursive: true });
      for (const [file, text] of Object.entries(spec.references)) writeFileSync(join(dir, "references", file), text);
    }
  }
  return root;
}

function bodyOf(count) {
  return Array.from({ length: count }, (_, index) => `Line ${index + 1}.`).join("\n");
}

test("a clean fixture passes", (t) => {
  const root = fixture(t, {
    clean: {
      skill: makeSkill("clean", { body: "Read `references/guide.md` and `references/extra.md`." }),
      references: { "guide.md": "See `references/extra.md`.\n", "extra.md": "Leaf.\n" },
    },
  });
  const result = run(root);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /skills: 1 valid, stack\.json consistent/);
});

test("a 500-line body passes and 501 fails", async (t) => {
  await t.test("500 lines", (t) => {
    const root = fixture(t, { clean: { skill: makeSkill("clean", { body: bodyOf(500) }) } });
    const result = run(root);
    assert.equal(result.status, 0, result.stderr);
  });
  await t.test("501 lines", (t) => {
    const root = fixture(t, { clean: { skill: makeSkill("clean", { body: bodyOf(501) }) } });
    const result = run(root);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /skills\/clean\/SKILL\.md: body is 501 lines after frontmatter, limit 500/);
  });
});

test("a placeholder token fails", (t) => {
  const root = fixture(t, { clean: { skill: makeSkill("clean", { body: "First line.\nTODO: finish this." }) } });
  const result = run(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /skills\/clean\/SKILL\.md:6: placeholder TODO in the body/);
});

test("an absolute host path fails", async (t) => {
  for (const path of ["C:\\Users\\me", "/Users/me", "/home/me"]) {
    await t.test(path, (t) => {
      const root = fixture(t, { clean: { skill: makeSkill("clean", { body: `Open ${path} now.` }) } });
      const result = run(root);
      assert.equal(result.status, 1);
      assert.match(result.stderr, /absolute host path/);
    });
  }
});

test("an unknown frontmatter key fails", (t) => {
  const root = fixture(t, { clean: { skill: makeSkill("clean", { extra: "nonsense-key: yes\n" }) } });
  const result = run(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /skills\/clean\/SKILL\.md:4: frontmatter key "nonsense-key" is not allowed/);
});

test("harness frontmatter keys pass", (t) => {
  const extra = [
    'argument-hint: "<text>"',
    "disallowed-tools: Write",
    "context: fork",
    "model: sonnet",
    "effort: medium",
    "user-invocable: true",
    "version: 1.0.0",
    "",
  ].join("\n");
  const root = fixture(t, { clean: { skill: makeSkill("clean", { extra }) } });
  const result = run(root);
  assert.equal(result.status, 0, result.stderr);
});

test("a mentioned reference that does not exist fails", (t) => {
  const root = fixture(t, { clean: { skill: makeSkill("clean", { body: "Read `references/gone.md`." }) } });
  const result = run(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /skills\/clean\/SKILL\.md:5: mentions references\/gone\.md, which does not exist/);
});

test("an orphaned reference file fails", (t) => {
  const root = fixture(t, {
    clean: { skill: makeSkill("clean"), references: { "orphan.md": "Leaf.\n" } },
  });
  const result = run(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /skills\/clean\/SKILL\.md: references\/orphan\.md exists but SKILL\.md never mentions it/);
});

test("a glob mention covers the reference files it matches", (t) => {
  const root = fixture(t, {
    clean: {
      skill: makeSkill("clean", { body: "Read `review-*.md` before a review." }),
      references: { "review-hero.md": "Leaf.\n", "review-finish.md": "Leaf.\n" },
    },
  });
  const result = run(root);
  assert.equal(result.status, 0, result.stderr);
});

test("a nested reference that SKILL.md never mentions fails", (t) => {
  const root = fixture(t, {
    clean: {
      skill: makeSkill("clean", { body: "Read `references/a.md`." }),
      references: { "a.md": "See `references/b.md`.\n" },
    },
  });
  const result = run(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /skills\/clean\/references\/a\.md:1: nested reference references\/b\.md is not mentioned in SKILL\.md/);
});

test("two skills sharing a description fail", (t) => {
  const root = fixture(t, {
    one: { skill: makeSkill("one", { description: "Shared fixture description." }) },
    two: { skill: makeSkill("two", { description: "Shared fixture description." }) },
  });
  const result = run(root);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /duplicate description: skills\/one, skills\/two/);
});

test("a glob or foreign reference path is not a skill-relative path", (t) => {
  const root = fixture(t, {
    clean: { skill: makeSkill("clean", { body: "Search `**/other/references/missing.md` and `../other/references/gone.md`." }) },
  });
  const result = run(root);
  assert.equal(result.status, 0, result.stderr);
});
