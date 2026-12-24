# AGENTS.md

**Library** (biblioteca personal compartida; React + TanStack Start + Convex self-hosted). Scripts en `package.json`, vocabulario en `CONTEXT.md`.

## Invariantes críticos

- **Datos reales compartidos:** `bun run dev` apunta al mismo deployment de Convex que producción. No mutes datos reales fuera de pedido explícito o flujos E2E con cuenta dedicada (`E2E_TEST_EMAIL`/`E2E_TEST_PASSWORD`) y prefijo `[E2E ...]`. Prioriza migraciones seguras en `convex/schema.ts`.
- **Acceso:** toda lectura/escritura de usuario en Convex o server routes verifica autenticación y se acota al usuario autenticado.
- **No editar generados:** `src/routeTree.gen.ts`, `convex/_generated/*`, `.output/`.
- **Producto:** UI en español (enums de almacenamiento estables en inglés); ediciones de obras existentes guardan automáticamente (sin botón global «Guardar»); creación, borrado y búsqueda/aplicación externa sí piden confirmación. Notificaciones Discord viven en `~/dev/alfred`. Nuevas rutas usan `ssr: false` salvo necesidad explícita; usa `Date.now()` (`createdAt` inmutable, actualiza `updatedAt`).

## Permisos

- **Sin preguntar:** commits, push a `main` y a cualquier rama, PR, merge y despliegue, con el cambio terminado y verificado.
- **Con confirmación:** force push y borrar datos.

## Verificación

- `bun run check` (Biome + `scripts/check-conventions.mjs`), `bun run test`, E2E en `http://localhost:3100` sin versionar `test-results/` ni `playwright-report/`.
