# Library MCP

Library expone un servidor MCP en `/mcp` (Streamable HTTP, sin estado) para que agentes como Hermes consulten y actualicen la biblioteca.

## Acceso

- Autenticación: `Authorization: Bearer $LIBRARY_MCP_SECRET`. Sin secreto configurado la ruta responde `503`; con uno incorrecto, `401`.
- El servidor opera siempre como el usuario `READING_INTEGRATION_OWNER_ID`, igual que el resto de integraciones privadas. No hay forma de elegir otro usuario.
- Usa las mismas funciones de Convex que la interfaz, así que comparte sus invariantes. No requiere cambios de esquema.

## Tools

El MCP permite las mismas acciones sobre los datos que la interfaz. Al agregar una acción a la interfaz, agrega también su tool.

| Área        | Lectura                                                                                                                      | Escritura                                                                                                                                             |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Obras       | `library_list_obras`, `library_get_obra`, `library_search_metadata`, `library_list_pending_reviews`                          | `library_create_obra`, `library_update_obra`, `library_refresh_metadata`, `library_delete_obra`, `library_save_review`, `library_set_review_status`   |
| Lectura     | `library_list_annotations`, `library_get_annotation_context`, `library_list_reading_documents`, `library_list_reading_syncs` | `library_set_annotation_status`, `library_keep_all_annotations`, `library_curate_annotation`, `library_link_reading_document`, `library_sync_reading` |
| Ideas       | `library_list_ideas`, `library_read_idea`                                                                                    | `library_create_idea`, `library_update_idea`, `library_review_idea`, `library_sync_ideas`                                                             |
| Plataformas | `library_get_platforms`                                                                                                      | `library_save_platforms`, `library_sync_stremio`, `library_disconnect_stremio`                                                                        |

La única excepción es conectar Stremio: pide la contraseña de la cuenta, que no debe pasar por un agente, y solo se hace en la interfaz.

- `library_update_obra` deja igual lo que se omite y vacía lo que recibe `null`. El título, el autor, el año y la portada se guardan como datos personalizados, así que `library_refresh_metadata` no los pisa.
- `library_delete_obra` no se puede deshacer; el cliente debe pedir confirmación antes de llamarla.
- KOReader controla el progreso de las obras con un documento de lectura vinculado, y `library_update_obra` rechaza cambiarlo.

## Ideas y conflictos

La nota de Obsidian es la versión canónica. `library_update_idea` exige el `contentHash` que devolvió `library_read_idea`; si la nota cambió desde entonces, responde `conflict: true` con el contenido actual y no escribe. Todas las rutas se limitan a `100 - Knowledge/Ideas`.

## Ejecución en producción

Las rutas `OBSIDIAN_VAULT_PATH` y `READING_BOOKS_PATH` deben existir dentro del contenedor (bind mounts; ver `docker/apps/library.yml` en el repositorio `homelab`).

## Cliente

```yaml
mcp_servers:
  library:
    url: https://library.tailf8b14c.ts.net/mcp
    headers:
      Authorization: Bearer ${MCP_LIBRARY_API_KEY}
```
