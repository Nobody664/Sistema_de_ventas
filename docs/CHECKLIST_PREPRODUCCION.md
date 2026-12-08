# CHECKLIST DE PREPRODUCCIÓN

- Estado general: `Pendiente de verificación`.
- No certificable como production-clean solo con evidencia estática.
- No se encontró evidencia documental de incidente activo en producción.
- No se aplicaron correcciones ni cambios de configuración.

## Criterios obligatorios

| Ítem | Hallazgo | Estado | Evidencia requerida |
|---|---|---|---|
| Ruta de webhook de pago confirmada hasta backend | `F-01` | `[ ]` Pendiente | Rewrite o URL directa verificada, webhook de prueba correlacionado |
| Guard de suscripción no fail-open | `F-02` | `[ ]` Pendiente | Spec con caso de error inesperado y contexto incompleto |
| Readiness distingue `degraded` de `ok` | `F-03` | `[ ]` Pendiente | Test de controller y health check en staging |
| Documentación y ejecución de migraciones alineadas | `F-04` | `[ ]` Pendiente | `render.yaml`, `start.sh`, `DEPLOY_RENDER.md` y `migrate status` |
| Verificación TLS de DB activada | `F-05` | `[ ]` Pendiente | Conexión de staging con CA confiable |
| CSP revisada y funcionalidad verificada | `F-06` | `[ ]` Pendiente | Cabeceras CSP y prueba visual funcional |
| CORS efectivo verificado | `F-07` | `[ ]` Pendiente | `OPTIONS` desde orígenes permitidos/no permitidos |
| Proxy e IP auditada confirmados | `F-08` | `[ ]` Pendiente | Headers representativos y logs de auditoría |
| `updateMany` revisa `count` | `F-09` | `[ ]` Pendiente | Test con id inexistente |
| Reset password valida token antes de hash | `F-10` | `[ ]` Pendiente | Test de token inválido sin ejecución de hash |

## Evidencia local ya disponible

| Verificación | Resultado | Certeza |
|---|---|---|
| Backend `npm run lint` | `tsc --noEmit`, sin errores reportados | `Verificado estáticamente` |
| Frontend `npm run lint` | `tsc --noEmit`, sin errores reportados | `Verificado estáticamente` |
| Frontend `npm test` | TAP `ok 1` a `ok 9` visible | `Verificado localmente` |
| `store-gateway.spec.ts` | `# tests 2`, `# pass 2`, `# fail 0`, `EXIT=0` | `Verificado localmente` |
| `expiry-policy.spec.ts` | `# tests 6`, `# pass 6`, `# fail 0`, `EXIT=0` | `Verificado localmente` |
| `distributor-stock.helper.spec.ts` | `# tests 6`, `# pass 6`, `# fail 0`, `EXIT=0` | `Verificado localmente` |
| Specs de integración PGlite | Revisadas estáticamente, no ejecutadas en este tramo | `Verificado estáticamente` |

## Pendiente de entorno

- `[ ]` Revisar deployments de Render: commit, estado, build y URLs.
- `[ ]` Revisar eventos de Render: fallos, restarts, OOM, cambios de instancias.
- `[ ]` Revisar logs de runtime y build por deployment.
- `[ ]` Capturar métricas de CPU, RAM, instancias, requests, latencia y ancho de banda.
- `[ ]` Verificar ausencia de errores 5xx y warnings repetidos.
- `[ ]` Confirmar que no hay secretos en logs ni valores de entorno expuestos.
- `[ ]` Confirmar nombres y coherencia de variables de entorno sin imprimir secretos.
- `[ ]` Verificar estado de `prisma migrate status` en staging.
- `[ ]` Revisar índices reales, query plans y conexiones activas en DB.
- `[ ]` Verificar entrega real de webhooks de MercadoPago.
- `[ ]` Verificar envío real de emails por Resend.
- `[ ]` Confirmar rewrites de frontend para `/api`.
- `[ ]` Confirmar health check de Render contra `/api/health/ready`.
- `[ ]` No ejecutar pruebas de carga masivas sin autorización.

## Evidencia a adjuntar

- Salida de lint/typecheck de backend y frontend.
- Salida de tests dirigidos y frontend `npm test`.
- Captura o salida de `OPTIONS` CORS.
- Evidencia de webhook recibido y reconciliado.
- Resultado de health check para `ok`, `degraded` y `unavailable`.
- Salida de `migrate status` y resultado de deploy en staging.
- Evidencia de conexión DB con TLS verificado.
- Cabeceras CSP efectivas.
- Logs/métricas de Render posteriores al deploy.
- Consulta de índices y planes de DB representativos.
- Evidencia de corrección de cada `F-01` a `F-10`.

## Estado final sugerido

- Marcar como apto para producción solo cuando:
  - los 10 criterios obligatorios estén verificados,
  - no queden riesgos P1 abiertos,
  - exista evidencia de staging para cambios de infraestructura,
  - se haya completado monitoreo posterior al deploy,
  - `PLAN_DE_REFIX.md` indique claramente qué correcciones fueron autorizadas y ejecutadas.

## Conclusión

- El checklist permanece incompleto a la espera de verificación final.
- No se debe declarar preparación para producción únicamente con base en lint, tests locales y lectura de archivos.
