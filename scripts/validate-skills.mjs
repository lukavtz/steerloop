#!/usr/bin/env node
// Validates every skills/<name>/SKILL.md against the Agent Skills frontmatter and body rules,
// and checks stack.json against the tree.
// Usage: node scripts/validate-skills.mjs [root]

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const DEFAULT_ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const LIMITS = { name: 64, description: 1024, compatibility: 500 };
// Spec keys plus the Claude Code skills frontmatter reference fields this repo already uses.
const KEYS = [
  "name",
  "description",
  "license",
  "compatibility",
  "metadata",
  "allowed-tools",
  "argument-hint",
  "disallowed-tools",
  "context",
  "model",
  "effort",
  "user-invocable",
  "version",
];
const BODY_LIMIT = 500;
const PLACEHOLDER = /\b(TODO|TBD|FIXME|XXX)\b/g;
const HOST_PATH = /(?:[A-Za-z]:\\|\/Users\/|\/home\/)/g;
// A skill-relative path only: `**/x/references/a.md` and `../x/references/a.md` are search or foreign paths.
const REFERENCE = /(?<![\w*/-])(?:\.\/)?references\/[A-Za-z0-9._-]+\.md/g;
// A glob naming reference files, e.g. `review-*.md`, `references/review-*.md`, `*.md`.
const REFERENCE_GLOB = /[A-Za-z0-9._/*-]*\*[A-Za-z0-9._/-]*\.md/g;

function frontmatter(raw) {
  const lines = raw.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n").split("\n");
  if (lines[0]?.trim() !== "---") return null;
  const end = lines.findIndex((line, index) => index > 0 && line.trim() === "---");
  if (end < 0) return null;
  const block = lines.slice(1, end);
  return {
    data: parseBlock(block),
    keys: topKeys(block),
    body: lines.slice(end + 1).join("\n"),
    bodyLine: end + 2,
  };
}

function parseBlock(lines) {
  const out = {};
  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(/^([a-z0-9-]+):\s*(.*)$/);
    if (!match) continue;
    const key = match[1];
    const rest = match[2];
    if (rest === ">" || rest === "|") {
      const parts = [];
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) parts.push(lines[++i].trim());
      out[key] = parts.join(" ");
    } else {
      out[key] = rest.replace(/^["']|["']$/g, "").trim();
    }
  }
  return out;
}

function topKeys(lines) {
  return lines.flatMap((line, index) => {
    const match = line.match(/^([A-Za-z0-9_-]+):/);
    return match ? [{ key: match[1], line: index + 2 }] : [];
  });
}

function hits(text, pattern, firstLine) {
  return text.split("\n").flatMap((line, index) =>
    [...line.matchAll(pattern)].map((match) => ({ text: match[0], line: firstLine + index })),
  );
}

function esc(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// A file counts as mentioned when its name appears as a whole token, bare or behind `references/`.
function mentions(body, file) {
  return new RegExp(`(?:^|[^\\w.-])${esc(file)}(?![\\w.-])`).test(body);
}

// Exact mention, or a glob in the body that matches the file name or its references/ path.
function mentioned(body, file) {
  if (mentions(body, file)) return true;
  const paths = [file, `references/${file}`];
  return [...body.matchAll(REFERENCE_GLOB)].some(([glob]) => {
    const pattern = new RegExp(`^${esc(glob).replace(/\\\*/g, "[^/]*")}$`);
    return paths.some((path) => pattern.test(path));
  });
}

function bodyLines(body) {
  return body.endsWith("\n") ? body.split("\n").length - 1 : body.split("\n").length;
}

function referenceProblems(dir, body, bodyLine, skillsDir) {
  const base = join(skillsDir, dir);
  const rel = `skills/${dir}/SKILL.md`;
  const problems = [];
  for (const { text, line } of hits(body, REFERENCE, bodyLine)) {
    if (!existsSync(join(base, text))) problems.push(`${rel}:${line}: mentions ${text}, which does not exist`);
  }
  const refs = join(base, "references");
  if (!existsSync(refs)) return problems;
  const files = readdirSync(refs, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => entry.name)
    .sort();
  for (const name of files) {
    if (!mentioned(body, name)) problems.push(`${rel}: references/${name} exists but SKILL.md never mentions it`);
    const nested = readFileSync(join(refs, name), "utf8").replace(/\r\n?/g, "\n");
    for (const { text, line } of hits(nested, REFERENCE, 1)) {
      if (!mentioned(body, text.split("/").pop())) {
        problems.push(`skills/${dir}/references/${name}:${line}: nested reference ${text} is not mentioned in SKILL.md`);
      }
    }
  }
  return problems;
}

function skillProblems(dir, skillsDir) {
  const rel = `skills/${dir}/SKILL.md`;
  const file = join(skillsDir, dir, "SKILL.md");
  if (!existsSync(file)) return [`${dir}: SKILL.md is missing`];
  const meta = frontmatter(readFileSync(file, "utf8"));
  if (!meta) return [`${dir}: no frontmatter block`];
  const { data, keys, body, bodyLine } = meta;
  const problems = [];
  if (!data.name) problems.push(`${dir}: name is missing`);
  else if (data.name !== dir) problems.push(`${dir}: name "${data.name}" does not match the folder`);
  else if (!NAME.test(data.name)) problems.push(`${dir}: name must be lowercase words joined by single hyphens`);
  if (!data.description) problems.push(`${dir}: description is missing`);
  for (const [key, max] of Object.entries(LIMITS)) {
    if (data[key] && data[key].length > max) problems.push(`${dir}: ${key} is ${data[key].length} chars, limit ${max}`);
  }
  for (const { key, line } of keys) {
    if (!KEYS.includes(key)) problems.push(`${rel}:${line}: frontmatter key "${key}" is not allowed (allowed: ${KEYS.join(", ")})`);
  }
  const lines = bodyLines(body);
  if (lines > BODY_LIMIT) problems.push(`${rel}: body is ${lines} lines after frontmatter, limit ${BODY_LIMIT}`);
  for (const { text, line } of hits(body, PLACEHOLDER, bodyLine)) problems.push(`${rel}:${line}: placeholder ${text} in the body`);
  for (const { text, line } of hits(body, HOST_PATH, bodyLine)) problems.push(`${rel}:${line}: absolute host path ${text}`);
  return [...problems, ...referenceProblems(dir, body, bodyLine, skillsDir)];
}

function duplicateDescriptions(skills, skillsDir) {
  const seen = new Map();
  for (const dir of skills) {
    const file = join(skillsDir, dir, "SKILL.md");
    if (!existsSync(file)) continue;
    const description = frontmatter(readFileSync(file, "utf8"))?.data.description;
    if (!description) continue;
    seen.set(description, [...(seen.get(description) ?? []), `skills/${dir}`]);
  }
  return [...seen.values()]
    .filter((dirs) => dirs.length > 1)
    .map((dirs) => `duplicate description: ${dirs.join(", ")}`);
}

function listingProblems(skills, stack) {
  const listed = Object.keys(stack.skills ?? {});
  const missingFromStack = skills.filter((name) => !listed.includes(name)).map((n) => `stack.json: ${n} is not listed in skills`);
  const missingFromTree = listed.filter((name) => !skills.includes(name)).map((n) => `stack.json: ${n} has no skills/${n}/SKILL.md`);
  return [...missingFromStack, ...missingFromTree];
}

function profileProblems(skills, stack) {
  return Object.entries(stack.profiles ?? {}).flatMap(([profile, names]) =>
    names.filter((name) => !skills.includes(name)).map((name) => `stack.json: profile ${profile} names unknown skill ${name}`),
  );
}

function stackProblems(skills, root) {
  const file = join(root, "stack.json");
  if (!existsSync(file)) return ["stack.json is missing"];
  const stack = JSON.parse(readFileSync(file, "utf8"));
  return [...listingProblems(skills, stack), ...profileProblems(skills, stack)];
}

function main() {
  const root = process.argv[2] ? resolve(process.argv[2]) : DEFAULT_ROOT;
  const skillsDir = join(root, "skills");
  const skills = readdirSync(skillsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  const problems = [
    ...skills.flatMap((dir) => skillProblems(dir, skillsDir)),
    ...duplicateDescriptions(skills, skillsDir),
    ...stackProblems(skills, root),
  ];
  if (problems.length === 0) {
    console.log(`skills: ${skills.length} valid, stack.json consistent`);
    return 0;
  }
  for (const problem of problems) console.error(`  - ${problem}`);
  console.error(`\n${problems.length} problem(s)`);
  return 1;
}

process.exit(main());
