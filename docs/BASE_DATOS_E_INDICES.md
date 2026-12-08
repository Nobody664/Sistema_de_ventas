# BASE DE DATOS E ÍNDICES

- Estado: revisión estática de Prisma schema y migrations; sin acceso a DB real.
- Certeza general: `Verificado estáticamente` para archivos revisados; `Pendiente de verificación` para índices reales, query plans y volumen de datos.
- No se ejecutaron migraciones.
- No se modificó `schema.prisma`, migrations ni datos.

## Evidencia revisada

- `backend/prisma/schema.prisma`.
- `backend/prisma/migrations`.
- `backend/prisma/migrations/migration_lock.toml`.
- 50 migraciones desde `20261004000001_init_baseline` hasta `20261120000000_store_inbox_index`.
- `grep` de `@@index|@index` en `backend/prisma` con include `*.prisma`: `Found 100 matches (more matches available)`.
- Specs de integración PGlite revisadas estáticamente, con cobertura de migraciones, flujo de tienda, cart, orden, pago, webhook, refund/restock, cross-tenant y headers privados; no ejecutadas en este tramo.

## Limitación crítica

- La coincidencia de patrones de índice en archivos no demuestra qué índices existen en producción.
- No se consultaron `pg_indexes`, `pg_stat_user_indexes`, `pg_stat_statements`, `EXPLAIN ANALYZE` ni conteos de filas.
- No se afirmó que falten índices.
- Cualquier conclusión sobre rendimiento de DB debe permanecer como `Pendiente de verificación` hasta revisar la DB real o un entorno representativo.

## Hallazgos relacionados

### F-04 — Migraciones en arranque

- Prioridad: `P2 — MEDIO`.
- Certeza: `Verificado`.
- Evidencia: `render.yaml` L8 usa `startCommand: bash start.sh`; `backend/start.sh` L4-L5 ejecuta `npx prisma migrate deploy`; `DEPLOY_RENDER.md` L11-L20 describe que el arranque no modifica schema.
- Riesgo: cambio de DB implícito en el arranque.
- Acción recomendada: alinear documentación, deploy y propiedad de migraciones.
- Validación: revisar deploy en staging y estado final de `prisma migrate status`.

### F-05 — TLS de DB sin verificación de certificado

- Prioridad: `P2 — MEDIO`.
- Certeza: `Verificado`.
- Evidencia: `render.yaml` L26-L29 establece `DB_SSL: true` y `DB_SSL_REJECT_UNAUTHORIZED: false`; `backend/src/config/env.ts` L86-L87 y L93 mantienen default `false`.
- Riesgo: conexión cifrada sin autenticación fuerte del servidor.
- Acción recomendada: configurar CA confiable y activar rechazo de certificados inválidos.
- Validación: conexión de staging con verificación activa.

### F-09 — `updateMany` sin revisar `count`

- Prioridad: `P3 — BAJO`.
- Certeza: `Verificado`.
- Evidencia: `backend/src/modules/store/store.controller.ts` L364/EOF usa `prisma.product.updateMany(...)` e ignora `count`.
- Riesgo: actualización administrativa sin efecto reportada como éxito.
- Acción recomendada: revisar `count` y devolver error o estado apropiado.
- Validación: test con id inexistente.

## Prácticas de DB observadas indirectamente

- El flujo de tienda usa reservas y controles de stock con criterialidad de tenant; las specs revisadas cubren rechazo de decremento directo y venta de stock expirado.
- Existe lógica de expiración y reconciliación de pagos con outbox/notificación en specs revisadas.
- No se evaluó aislamiento transaccional real bajo concurrencia de producción.

## Evidencia a recolectar

- `SELECT ... FROM pg_indexes` por tablas críticas de tienda, ventas, suscripciones e inventario.
- `pg_stat_user_indexes` para detectar índices no usados.
- `pg_stat_statements` para consultas lentas o frecuentes.
- `EXPLAIN ANALYZE` de consultas críticas con parámetros representativos.
- Conteo de filas y distribución por tenant en tablas de mayor crecimiento.
- `pg_stat_activity` y conexiones activas por aplicación.
- Tiempos de migración y estado de `prisma migrate status` en staging.

## Conclusión

- No hay evidencia para afirmar que falten índices.
- No hay evidencia para afirmar que la DB esté optimizada o libre de cuellos de botella.
- Estado: `Pendiente de verificación` para rendimiento real de DB; riesgos confirmados se limitan a `F-04`, `F-05` y `F-09`.
