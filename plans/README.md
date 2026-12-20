# Planes pendientes

Los planes 001–019 y 021–024, generados el 2026-08-22 contra `2d168eb`, se integraron en `main` en diciembre de 2026 y se eliminaron de esta carpeta; su historia está en `git log`. Cada plan se adaptó al código vigente, y algunas partes se descartaron con motivo en el mensaje del commit (por ejemplo, el agrupado de fuentes del 013 dejaba sin fuentes a documentos antiguos).

Contexto para quien ejecute: app privada multiusuario (React + TanStack Start/Router, Convex self-hosted + Convex Auth, Tailwind v4 + shadcn, Vitest + Playwright, Biome, Bun). Dev y producción comparten deployment Convex: nunca mutar datos reales fuera de flujos `[E2E ...]` con la cuenta dedicada.

| Plan | Título                                       | Prioridad | Estado                                                                                     |
| ---- | -------------------------------------------- | --------- | ------------------------------------------------------------------------------------------ |
| 020  | E2E smoke del área de lectura                | P3        | BLOCKED (necesita un entorno con `E2E_TEST_EMAIL` igual al `READING_INTEGRATION_OWNER_ID`) |
| 101  | DIRECCIÓN: export de datos estructurados     | P3        | TODO (decisión de producto)                                                                |
| 102  | DIRECCIÓN: telemetría de sync de lectura     | P3        | TODO (decisión de producto; depende de 020)                                                |
| 103  | DIRECCIÓN: health unificado con último sync  | P3        | TODO (decisión de producto)                                                                |
| 104  | DIRECCIÓN: highlight curado → idea revisable | P3        | TODO (decisión de producto)                                                                |

Estados: `TODO | IN PROGRESS | DONE | BLOCKED (<razón>) | REJECTED (<razón>)`.

## Findings considered and rejected

Registrados para no re-auditarlos:

- Escapes `\x` del parser Lua y ZIP64 del extractor EPUB: revisados, manejo actual suficiente.
- `RangeError` de entidades HTML numéricas: capturado por el handler de ruta.
- Hack `queueMicrotask` en galería: frágil pero funcional; no tocar sin motivo.
- Unidades mixtas de timestamp en `compareProgressSource`: camino muerto (el escáner solo produce mtimeMs).
- Heurística `value <= 1` de `formatReadingPercent`: los productores actuales guardan fracciones 0..1.
- `ideas.reviewLogs` creciendo sin límite: FALSO — acotado a 500 por `.slice(-500)` (el problema real era enviarlo al cliente, plan 013).
- `recommendation-badge.tsx` como código muerto: FALSO — lo usan obra-card, obra-status-cell y detalle.
- Imágenes sin lazy loading: FALSO — `loading="lazy"` ya presente en obra-card.
- `providers.ts` inflando bundle cliente: FALSO — solo server routes y Convex lo importan.
- Tres escuelas de data-fetching a consolidar: FALSO — patrón `useQuery(convexApi...)` convergido; `fetch()` solo para endpoints de servidor.
- Fan-in de `src/lib/utils.ts`: sano (`cn()` + formatters), no junk drawer.
- Migraciones pendientes en react-markdown/zod/tailwind/TanStack/ts-fsrs/@base-ui/react: versiones actuales, sin acción.
- SSRF por honorar `https_proxy`: convención estándar, no hallazgo.
