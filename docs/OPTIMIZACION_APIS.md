# OPTIMIZACIÓN DE APIS

- Estado: análisis estático; no se aplicaron cambios.
- Objetivo: reducir riesgo y coste innecesario sin optimizaciones prematuras ni impactar contratos públicos.
- Certeza general: `Verificado estáticamente` para hallazgos del código; `Pendiente de verificación` para tráfico real.
- No se ejecutaron pruebas de carga ni llamadas a servicios externos.

## Resumen por área

| Área | Observación | Impacto posible | Acción recomendada | Certeza | Validación |
|---|---|---|---|---|---|
| Webhooks de pago | URL construida con `FRONTEND_URL` y `/api` sin rewrite confirmado (`F-01`) | Reconciliación incompleta | Confirmar/enmendar ruta y validar entrega real | `Pendiente de verificación` | Solicitud controlada y revisión de logs del proveedor |
| Límites de suscripción | Fail-open en guard (`F-02`) | Evasión de cuotas | Evaluar fallos como seguros o denegar | `Pendiente de verificación` | Spec dirigida del guard |
| Comprobación de salud | `degraded` responde `200` (`F-03`) | Monitoreo ciego | Ajustar semántica HTTP de disponibilidad | `Verificado` | Prueba de controlador y comprobación de salud en entorno de preparación |
| Productos admin | `updateMany` ignora `count` (`F-09`) | No-op silencioso | Verificar afectación y responder error | `Verificado` | Test con id inexistente |
| Reset password | Hash antes de validar token (`F-10`) | CPU innecesaria | Validar token primero | `Verificado` | Test con token inválido |
| CORS | Orígenes hardcoded más env (`F-07`) | Fallos funcionales o exposición | Confirmar env y lista permitida | `Pendiente de verificación` | `OPTIONS` controladas |
| CSP/proxy | CSP backend con `unsafe-inline`, frontend con nonce (`F-06`) | Menor protección XSS | Alinear política | `Verificado` | Escaneo de cabeceras y prueba visual |

## Optimizaciones recomendadas, no aplicadas

- Webhook:
  - No debe asumirse que `/api` en el dominio del frontend enruta al backend.
  - Preferir una URL explícitamente propiedad del backend o un rewrite documentado y verificable.
  - Registrar correlación por `storeWebhookId` para repetir `APPROVE_PAYMENT` sin duplicar efectos.
- Guard de cuotas:
  - No tratar errores desconocidos como aprobación implícita.
  - Diferenciar errores de configuración de errores de negocio.
  - Añadir métrica o log acotado de evaluaciones fallidas, sin exponer secretos.
- Health:
  - Separar liveness de readiness.
  - Evitar que `degraded` se reporte como éxito si el health check de plataforma depende de esa respuesta.
- Reset password:
  - Validar existencia y vigencia del token antes de ejecutar `argon2.hash`.
  - Mantener el número de operaciones criptográficas proporcional a solicitudes válidas.
- Productos admin:
  - Usar `count` para detectar actualizaciones sin efecto.
  - No cambiar la semántica de respuesta sin revisar consumidores del endpoint.
- CORS/CSP:
  - Confirmar variables reales antes de cambios.
  - Alinear allowed origins con dominios conocidos de producción.
  - Evitar `'unsafe-inline'` cuando exista estrategia nonce/hash disponible.

## Datos de rendimiento no disponibles

- No hay métricas de Render consultadas.
- No hay serie temporal de CPU, RAM, latencia, request count ni conexiones activas.
- No hay perfiles de queries, `EXPLAIN ANALYZE`, `pg_stat_statements` ni volumen de filas.
- No hay evidencia de saturación, OOM, timeouts o errores 5xx recurrentes.
- No se deben fijar SLO/SLA de latencia o uso de recursos sin línea base real.

## Evidencia a recolectar antes de declarar mejoras

- Render: `cpu_usage`, `memory_usage`, `instance_count`, `http_request_count`, `http_latency`, `bandwidth_usage` y eventos de deploy/restart/failure.
- Backend: logs de runtime, errores agregados y trazas de requests del flujo de pago.
- DB: conexiones activas, consultas lentas, índices reales y planes de ejecución.
- Proveedor de pago: confirmación de entrega de webhooks y latencia de recepción.
- Frontend: Cabeceras CSP efectivas y comportamiento de rewrite para `/api`.

## Resultado local

- Lint/typecheck de backend y frontend pasaron.
- Tests dirigidos de `store-gateway`, `expiry-policy` y `distributor-stock` pasaron.
- Frontend `npm test` mostró TAP `ok 1` a `ok 9`.
- Estos resultados no sustituyen validación de carga ni evidencia de producción.
