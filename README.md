# Library

Aplicación web privada multiusuario para llevar el registro y la reflexión de libros, películas, series, anime y manga.
Privado por defecto, enfocado en el pensamiento más que en el consumo.

## Que es esto?

Library es una aplicación web personal para registrar y reflexionar sobre obras culturales:

- Libros
- Películas
- Series
- Anime
- Manga

No es una red social: no hay feeds, recomendaciones, algoritmos ni perfiles públicos.

## Principios base

- Privado por defecto
- Modelo unificado (una sola entidad: "Obra" con distintos tipos)
- Reflexión sobre métricas (las notas importan mas que los números)
- Uso rápido (registrar algo no debe generar fricción)
- Texto libre como base para notas y reflexión

Nota: la app ahora corre sobre Convex self-hosted con Convex Auth. El foco sigue siendo privacidad, control de acceso y backend propio.

## Funcionalidades (concepto + prototipo)

### Obras

Cada elemento es una Obra, con un tipo:

- libro
- película
- serie
- anime
- manga

Campos comunes:

- Estado: pendiente, en_progreso, terminado, abandonado
- Valoración (1-5)
- Etiquetas/temas
- Fechas de inicio y termino

### Progreso (según tipo)

- Libros: paginas leídas / total
- Series/Anime: episodios vistos
- Manga: capítulos leídos
- Películas: fecha de visualización

### Notas

- Notas libres por obra
- Citas/highlights y reflexiones personales
- Pensado para exportar/importar fácilmente

Estado actual: el modelo ya contempla `notes`/`review`, pero la UI todavía es básica. La idea es desarrollar la capa de "pensamiento" encima del CRUD existente.

## Interfaz (concepto)

- Dashboard: en progreso, recientes, backlog
- Biblioteca: tabla tipo Notion con filtros y columnas ordenables
- Detalle de obra: metadatos, controles de progreso, editor de texto

## Stack (este repo)

- React + TanStack Router (file-based en `src/routes`)
- Vite
- TanStack Start server routes para endpoints internos/metadata
- Convex self-hosted (database, functions, crons)
- Convex Auth (auth)
- Tailwind CSS + shadcn/ui
- Vitest (tests)
- Biome (lint/format)

## Privacidad y acceso

- La app es privada: requiere login.
- Auth: Convex Auth con email/password.
- Cada usuario ve solo sus datos por scoping en funciones Convex.

> **⚠️ Dev y prod comparten deployment Convex: nunca mutar datos reales fuera de flujos E2E.**

## Desarrollo local

Instalar deps:

```bash
bun install
```

Levantar la app:

```bash
bun run dev
```

`bun run dev` ahora:

- sincroniza `convex/*` con el deployment via `convex dev`
- regenera `convex/_generated/*`
- arranca Vite en `http://localhost:3000`

Dev y prod apuntan al mismo deployment Convex self-hosted. Las mutaciones locales afectan datos reales.

### Variables de entorno

Configurar en `.env.local` o copiar desde `.env.example`:

- `VITE_CONVEX_URL`
- `CONVEX_SELF_HOSTED_URL`
- `CONVEX_SELF_HOSTED_ADMIN_KEY` (solo local/CI, nunca en git)
- `CONVEX_SITE_URL`
- `VITE_SITE_URL`
- `TMDB_API_KEY`
- `ALFRED_NOTIFY_SECRET`
- `ALFRED_NOTIFY_URL`
- `READING_BOOKS_PATH` (ruta absoluta a la carpeta `Books` sincronizada con
  KOReader en el servidor)
- `OBSIDIAN_VAULT_PATH` (ruta absoluta al vault de Obsidian sincronizado en el
  servidor)
- `READING_INTEGRATION_OWNER_ID` (ID de usuario Convex autorizado para acceder
  a las rutas privadas de lectura y al vault)
- `READING_SYNC_MAX_FILES` (opcional, máximo de libros inspeccionados por
  sincronización; por defecto 500)
- `READING_SYNC_SECRET` (secreto del job externo que llama al sync automático)
- `READING_SYNC_URL` (opcional, URL pública de Library para `reading:sync`)
- `LIBRARY_MCP_SECRET` (token Bearer del servidor MCP en `/mcp`; sin él la ruta responde 503)
- `ALFRED_NOTIFY_USER_EMAIL` (email del único usuario cuyas obras se envían a Alfred)
- `SIGNUP_INVITE_CODE` (código obligatorio para crear una cuenta; sin esta variable el registro queda cerrado)

## Scripts

```bash
bun run dev
bun run dev:web
bun run web:dev
bun run build
bun run preview
bun run test
bun run test:e2e
bun run test:e2e:headed
bun run test:e2e:ui
bun run test:e2e:debug
bun run test:e2e:install
bun run format
bun run lint
bun run check
bun run typecheck
bun run convex:dev
bun run convex:push
bun run reading:sync
bun run secrets:import
bun run secrets:check
bun run secrets:audit
bun run secrets:export
bun run secrets:publish
```

Convex Auth requiere `JWT_PRIVATE_KEY` y `JWKS` configuradas como variables del deployment Convex. No son variables del frontend ni del contenedor web de Library. Se configuran en tu instancia/deployment Convex self-hosted, por ejemplo con `convex env set` o desde la administración de tu self-host.

El sync automático no usa un temporizador dentro del runtime web. En producción lo dispara cada cinco minutos el timer `library-reading-sync` del repositorio homelab, que llama a `POST /api/internal/reading/sync` con `READING_SYNC_SECRET`. `bun run reading:sync` hace la misma llamada a mano.

## Producción

Un push a `main` despliega: GitHub Actions (`.github/workflows/deploy.yml`) publica las funciones de Convex, construye la imagen y la entrega a Caburgua, donde corre como contenedor de `docker/apps/library.yml` en el repositorio homelab. La imagen no corre migraciones al arrancar.

El contenedor necesita estas variables:

- `VITE_CONVEX_URL`
- `CONVEX_SELF_HOSTED_URL`
- `CONVEX_SELF_HOSTED_ADMIN_KEY`
- `CONVEX_SITE_URL`
- `VITE_SITE_URL`
- `TMDB_API_KEY`
- `ALFRED_NOTIFY_SECRET`
- `ALFRED_NOTIFY_URL`
- `READING_BOOKS_PATH`
- `OBSIDIAN_VAULT_PATH`
- `READING_INTEGRATION_OWNER_ID`
- `READING_SYNC_MAX_FILES` (opcional)
- `READING_SYNC_SECRET`
- `READING_SYNC_URL` (opcional)
- `LIBRARY_MCP_SECRET`
- `ALFRED_NOTIFY_USER_EMAIL` (email del único usuario cuyas obras se envían a Alfred)
- `SIGNUP_INVITE_CODE` (código obligatorio para crear una cuenta)

### Verificación E2E en navegador

Playwright se usa para verificar flujos críticos en un navegador real. Las
pruebas autenticadas requieren una cuenta dedicada de E2E; no uses una cuenta
personal porque el entorno local puede apuntar al Convex self-hosted con datos
reales.

Variables locales:

```bash
E2E_TEST_EMAIL=
E2E_TEST_PASSWORD=
E2E_BASE_URL=http://localhost:3100
```

Instalar Chromium:

```bash
bun run test:e2e:install
```

Ejecutar la suite:

```bash
bun run test:e2e
```

Para inspección visual o debugging:

```bash
bun run test:e2e:headed
bun run test:e2e:debug
```

Los datos creados por la suite usan prefijo `[E2E ...]` y se limpian desde la
UI. Si falla una prueba, revisa `playwright-report/` y los artefactos de
captura/traza retenidos por Playwright.

Variables viejas para eliminar del deploy:

- `DATABASE_URL`
- `BETTER_AUTH_SECRET`
- `BETTER_AUTH_URL`
- `MANGA_RELEASE_WORKER_INTERVAL_MS`

## Filosofía de datos (dirección)

- La base de datos guarda estructura
- El texto libre guarda pensamiento
- Datos exportables, respaldables y legibles por humanos (sin lock-in)
- El contenido de las ideas vive en Markdown; Convex guarda su índice y agenda
  FSRS.

Export/import estructurado sigue siendo una posibilidad futura, pero la migración actual empezó con datos limpios en Convex.

## No-objetivos

- Funciones sociales
- Recomendaciones automáticas
- Publicidad
- Trackers/analítica

## Estado

Aplicación web privada multiusuario en evolución constante; varias personas la usan a diario.

Estado actual de trabajo:

- `manga` es el tipo priorizado para uso diario, con el flujo de alta, detalle, progreso y notificaciones pulido.
- La integración de lectura KOReader está completa: sync automático, editor contextual EPUB y reseñas pendientes.
- La documentación de contexto del proyecto vive en [docs/project-context.md](docs/project-context.md).

## Roadmap (corto)

Hecho:

- Endurecer flujo de alta/login en Convex Auth (registro cerrado con código de invitación vía `SIGNUP_INVITE_CODE`)
- Progreso editable (current/total) y fechas (inicio/término): hoja de edición con guardado automático
- UI de notas y review: notas y citas por obra, ciclo de reseñas pendiente/completada/saltada

Pendiente:

- Etiquetas/filtros mas potentes
- Export/import de datos estructurados
