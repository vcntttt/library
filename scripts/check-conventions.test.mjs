import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

const script = resolve(import.meta.dirname, "check-conventions.mjs");

function runCheck(dir) {
  return spawnSync(process.execPath, [script, dir], { encoding: "utf-8" });
}

function makeBase() {
  const dir = mkdtempSync(join(tmpdir(), "library-check-"));
  mkdirSync(join(dir, "src", "components"), { recursive: true });
  mkdirSync(join(dir, "convex"), { recursive: true });
  writeFileSync(join(dir, "src", "components", "obra-card.tsx"), "export function ObraCard() {}\n");
  writeFileSync(
    join(dir, "convex", "items.ts"),
    'import { getAuthUserId } from "@convex-dev/auth/server";\nexport const save = mutation({ handler: async (ctx) => { await getAuthUserId(ctx); } });\n'
  );
  return dir;
}

test("passes on valid layout", () => {
  const dir = makeBase();
  try {
    const res = runCheck(dir);
    assert.equal(res.status, 0, res.stderr);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("rejects .cursorrules", () => {
  const dir = makeBase();
  try {
    writeFileSync(join(dir, ".cursorrules"), "stale\n");
    const res = runCheck(dir);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /\.cursorrules/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("rejects PascalCase new component filename", () => {
  const dir = makeBase();
  try {
    writeFileSync(join(dir, "src", "components", "NewCard.tsx"), "export {};\n");
    const res = runCheck(dir);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /kebab-case/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("rejects unauthenticated public convex mutation", () => {
  const dir = makeBase();
  try {
    writeFileSync(join(dir, "convex", "open.ts"), "export const nuke = mutation({ handler: async () => {} });\n");
    const res = runCheck(dir);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /sin verificación de autenticación/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("rejects leftover plans in docs/plans/", () => {
  const dir = makeBase();
  try {
    mkdirSync(join(dir, "docs", "plans"), { recursive: true });
    writeFileSync(join(dir, "docs", "plans", "old-plan.md"), "# Plan\n");
    const res = runCheck(dir);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /docs\/plans\//);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("rejects explicit any in src/lib/", () => {
  const dir = makeBase();
  try {
    mkdirSync(join(dir, "src", "lib"), { recursive: true });
    writeFileSync(join(dir, "src", "lib", "bad.ts"), "export const x: any = 1;\n");
    const res = runCheck(dir);
    assert.notEqual(res.status, 0);
    assert.match(res.stderr, /evita 'any'/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
