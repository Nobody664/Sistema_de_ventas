# INFRAESTRUCTURA DE RENDER

- Estado: revisión estática de `render.yaml`, `backend/start.sh`, documentación de deploy y configuración relacionada del frontend.
- Certeza general: `Verificado estáticamente` para archivos revisados; `Pendiente de verificación` para configuración efectiva, deployments, métricas y logs de Render.
- No se realizaron cambios en Render, variables de entorno, DB ni dominios.

## Configuración revisada

| Elemento | Evidencia | Observación | Certeza |
|---|---|---|---|
| `startCommand` | `render.yaml` L8 | `bash start.sh` | `Verificado` |
| Migraciones en arranque | `backend/start.sh` L4-L5 | `npx prisma migrate deploy` | `Verificado` |
| Health check | `render.yaml` con `/api/health/ready` | Depende de semántica de readiness (`F-03`) | `Verificado` |
| TLS de DB | `render.yaml` L26-L29 | `DB_SSL_REJECT_UNAUTHORIZED: false` | `Verificado` |
| CORS | `render.yaml` L41-L43 y `backend/src/config/cors.ts` | `CORS_ORIGINS` no verificada (`F-07`) | `Pendiente de verificación` |
| Webhook de pago | `backend/src/modules/store/store-payments.service.ts` y `frontend/proxy.ts` | Ruta `/api` sin rewrite confirmado (`F-01`) | `Pendiente de verificación` |
| Proxy/IP | `backend/src/main.ts` L23 e interceptor de auditoría | Topología no confirmada (`F-08`) | `Pendiente de verificación` |

## Hallazgos de infraestructura

- `F-01` `P1 — ALTO`: URL de webhook dependiente de `FRONTEND_URL` y ruta `/api`.
- `F-03` `P1 — ALTO`: readiness con `200` en `degraded`.
- `F-04` `P2 — MEDIO`: `start.sh` aplica migraciones aunque la documentación diga lo contrario.
- `F-05` `P2 — MEDIO`: verificación TLS de DB deshabilitada.
- `F-07` `P2 — MEDIO`: CORS efectivo no verificado.
- `F-08` `P2 — MEDIO`: proxy/IP efectivo no verificado.

## No ejecutado

- No se listaron ni inspeccionaron deployments de Render.
- No se consultaron eventos de build, deploy, restart, failure u OOM.
- No se consultaron métricas de CPU/RAM/instancias/latencia/requests.
- No se consultaron logs de Render.
- No se validó el valor real de secretos ni variables de entorno.
- No se validó el routing real de dominios de Vercel/Render.

## Evidencia a recolectar en Render

- Lista de servicios, planes, regiones y estados.
- Últimos deployments con commit, estado y resultado de build.
- Eventos de los últimos 7 a 30 días, especialmente `server_failed`, `deploy_ended`, `build_ended`, `image_pull_failed` y `instance_count_changed`.
- Logs de runtime y build por deployment.
- Health check configurado y respuestas observadas.
- Métricas: `cpu_usage`, `memory_usage`, `instance_count`, `http_request_count`, `http_latency`, `bandwidth_usage`.
- Nombres de variables de entorno presentes, sin imprimir secretos.
- Confirmación de que `CORS_ORIGINS`, `FRONTEND_URL`, `DATABASE_URL`, `DB_SSL` y `DB_SSL_REJECT_UNAUTHORIZED` tienen valores coherentes por entorno.
- Configuración de dominios y rewrites para `/api`.

## Riesgo operativo actual

- Sin evidencia de incidente activo en los artefactos revisados.
- Si `/api` no enruta al backend, el flujo de pagos puede verse afectado de forma crítica (`F-01`).
- Si readiness reporta `200` en `degraded`, Render no puede tomar acción correctiva basada en health (`F-03`).
- Si las migraciones se ejecutan en arranque, un deploy puede cambiar DB sin una ventana explícita (`F-04`).
- Si `DB_SSL_REJECT_UNAUTHORIZED` permanece `false`, la conexión DB no autentica plenamente el servidor (`F-05`).

## Conclusión

- Estado: `Pendiente de verificación` para infraestructura efectiva.
- Los archivos revisados permiten documentar riesgos concretos, pero no sustituyen comprobación de deployments, logs, métricas ni configuración real.
- No se recomienda cambiar Render dentro de esta auditoría.
