# AGENTS.md

Guía específica de **Library** (biblioteca personal con varios usuarios en React + TanStack Start + Convex self-hosted). Los scripts y dependencias viven en `package.json`; el formato y lint en `biome.json`; el glosario de dominio en `CONTEXT.md`.

## Seguridad de datos

- **Uso compartido con datos reales:** hay varias personas usando la app y `bun run dev` apunta al mismo deployment de Convex que producción. No mutes datos reales fuera de un pedido explícito o de flujos E2E con cuenta dedicada (`E2E_TEST_EMAIL`/`E2E_TEST_PASSWORD`) y prefijo `[E2E ...]`.
- **Migraciones seguras:** prioriza estabilidad antes de tocar `convex/schema.ts` o quitar campos/tablas.
- **Privacidad y control de acceso:** toda operación de escritura o lectura de datos de usuario en Convex o server routes debe verificar autenticación y acotarse al usuario autenticado.
- **No editar archivos generados:** `src/routeTree.gen.ts`, `convex/_generated/*` y `.output/`.

## Producto, dominio e integraciones

- **Bot de Discord:** `~/dev/alfred` es el runtime canónico para notificaciones de Discord; si la tarea toca notificaciones, revisa/edita ambos repos en conjunto.
- **Idioma:** UI y copy de producto en español (vocabulario en `CONTEXT.md`: «Obra», «Biblioteca», «En progreso»); mantén estables los enums de almacenamiento en inglés salvo migración explícita.
- **Auto-guardado en obras existentes:** no agregues botones globales de «Guardar» para campos persistidos de obras existentes (usa debounce en texto, guardado inmediato en controles discretos y muestra estado de guardado/error). Creación, borrado, búsqueda externa y aplicación explícita de metadatos externos sí requieren confirmación del usuario.
- **Rutas:** las nuevas rutas en `src/routes` usan `ssr: false` salvo necesidad explícita de SSR; mantiene la carga de datos en la ruta y mapea documentos con `obraFromDoc` (`src/lib/obras.ts`).
- **Timestamps:** usa `Date.now()`, conserva `createdAt` inmutable y actualiza `updatedAt`.

## Verificación

- Formato y lint: `bun run check` y `node scripts/check-conventions.mjs` (pruebas del check: `node --test scripts/check-conventions.test.mjs`).
- Tests unitarios: `bun run test` (caso puntual: `bun run test -- src/ruta.test.ts -t "nombre"`).
- E2E (Playwright): usa `http://localhost:3100` por defecto (`E2E_BASE_URL` solo si apuntas a otra instancia); limpia registros `[E2E ...]` y no incluyas `test-results/` ni `playwright-report/` en commits.
