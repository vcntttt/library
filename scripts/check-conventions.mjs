#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const repoRoot = resolve(process.argv[2] ?? join(import.meta.dirname, ".."));
const errors = [];

// 1. No legacy .cursorrules boilerplate (Biome + TypeScript + Convex schema are source of truth)
if (existsSync(join(repoRoot, ".cursorrules"))) {
  errors.push(".cursorrules debe eliminarse: Biome, tsconfig.json y convex/schema.ts son la fuente de verdad");
}

// 2. Component files under src/components must use kebab-case (legacy Header.tsx allowlisted)
const legacyComponentNames = new Set(["Header.tsx"]);
const componentsRoot = join(repoRoot, "src", "components");
if (existsSync(componentsRoot)) {
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile() && entry.name.endsWith(".tsx") && !entry.name.endsWith(".test.tsx")) {
        if (!legacyComponentNames.has(entry.name) && !/^[a-z0-9-]+\.tsx$/.test(entry.name)) {
          errors.push(`componente debe usar kebab-case: ${relative(repoRoot, full)}`);
        }
      }
    }
  };
  walk(componentsRoot);
}

// 3. Every Convex file exporting public mutation()/action() must check auth or internal secret
const convexRoot = join(repoRoot, "convex");
if (existsSync(convexRoot)) {
  for (const entry of readdirSync(convexRoot, { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.endsWith(".ts") || entry.name.endsWith(".test.ts")) continue;
    if (entry.name === "auth.ts" || entry.name === "http.ts") continue;
    const full = join(convexRoot, entry.name);
    const text = readFileSync(full, "utf-8");
    const hasPublicWrite = /export\s+const\s+\w+\s*=\s*(?:mutation|action)\s*\(/.test(text);
    const hasAuthGuard = /getAuthUserId|requireUserId|assertInternal|verifySecret|requireOwner|requireIntegrationOwner|SECRET|secret/.test(text);
    if (hasPublicWrite && !hasAuthGuard) {
      errors.push(`convex/${entry.name}: exporta mutation/action público sin verificación de autenticación`);
    }
  }
}

// Convex rechaza el push completo si la ruta de un módulo tiene guiones u otros símbolos;
// ignora los archivos con más de un punto (tests, .d.ts).
if (existsSync(convexRoot)) {
  for (const path of readdirSync(convexRoot, { recursive: true })) {
    if (/^[^.]+\.(ts|js)$/.test(path) && !/^[\w/]+\.(ts|js)$/.test(path)) {
      errors.push(`convex/${path}: Convex solo admite letras, números y guiones bajos en las rutas de módulos`);
    }
  }
}

// 4. Temporary plans under docs/plans/ must not remain merged in repo
const plansDir = join(repoRoot, "docs", "plans");
if (existsSync(plansDir) && readdirSync(plansDir).some((f) => f.endsWith(".md"))) {
  errors.push("docs/plans/ contiene planes temporales que deben eliminarse antes de integrar");
}

// 5. No explicit `any` in src/lib/
const libRoot = join(repoRoot, "src", "lib");
if (existsSync(libRoot)) {
  const walkLib = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walkLib(full);
      } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name) && !entry.name.includes(".test.")) {
        const text = readFileSync(full, "utf-8");
        if (/:\s*any\b|\bas\s+any\b/.test(text)) {
          errors.push(`evita 'any' explícito en ${relative(repoRoot, full)}`);
        }
      }
    }
  };
  walkLib(libRoot);
}

if (errors.length > 0) {
  for (const e of errors) console.error(`check-conventions: ${e}`);
  process.exit(1);
}
console.log("check-conventions: ok");
