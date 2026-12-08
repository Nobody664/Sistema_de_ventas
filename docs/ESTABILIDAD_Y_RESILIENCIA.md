# ESTABILIDAD Y RESILIENCIA

- Estado: revisión estática y de pruebas locales; sin evidencia de incidente activo en producción.
- Certeza general: `Verificado` para hallazgos de código/config; `Pendiente de verificación` para comportamiento real en producción.
- No se aplicaron correcciones.

## Resumen

- El sistema cuenta con controles protectores relevantes en pagos, webhooks, auth de tienda, cross-tenant, precios, stock expirado y respuestas privadas.
- Existen riesgos de resiliencia en readiness, fail-open de cuotas, ruta de webhook, migraciones en arranque, TLS de DB, CORS, proxy/IP y coste de hash en reset password.
- No se encontró evidencia documental de incidente activo; la ausencia de evidencia no certifica estabilidad productiva.

## Modos de fallo evaluados

| Modo de fallo | Hallazgo | Evidencia | Consecuencia | Certeza |
|---|---|---|---|---|
| Webhook no llega al backend | `F-01` | URL con `FRONTEND_URL` y `/api`, sin rewrite confirmado | Pagos/reembolsos no reconciliados | `Pendiente de verificación` |
| Cuota no evaluada por error | `F-02` | Guard retorna `true` en contexto incompleto o error inesperado | Evasión de límites | `Pendiente de verificación` |
| Degradación no visible | `F-03` | `/api/health/ready` responde `200` en `degraded` | Tráfico continúa hacia instancia degradada | `Verificado` |
| DB cambiada durante arranque | `F-04` | `start.sh` ejecuta `migrate deploy` | Deploy menos predecible | `Verificado` |
| DB sin verificación TLS | `F-05` | `DB_SSL_REJECT_UNAUTHORIZED: false` | Riesgo de interceptación | `Verificado` |
| CSP permisiva | `F-06` | `'unsafe-inline'` en script/style | Mayor superficie XSS | `Verificado` |
| CORS efectivo desconocido | `F-07` | env y orígenes hardcoded | Fallos o exposición cross-origin | `Pendiente de verificación` |
| Auditoría de IP inexacta | `F-08` | `trust proxy: 1` y `x-forwarded-for` | Trazas incorrectas | `Pendiente de verificación` |
| Actualización admin sin efecto | `F-09` | `updateMany` sin `count` | Cambios no aplicados silenciosamente | `Verificado` |
| CPU evitable en reset inválido | `F-10` | hash antes de validar token | Coste innecesario | `Verificado` |

## Controles protectores

- `storeWebhookId`, `storeRedirect` y `gatewayRecord` para correlación y seguridad de integración.
- `APPROVE_PAYMENT` repetido sin duplicar efectos.
- Refund con restock.
- Aislamiento de auth de tienda.
- Cross-account controlado con `404`.
- Respuestas privadas con `no-store`.
- Cart quote rechaza precios del browser.
- Venta de stock expirado bloqueada.
- Lint/typecheck y tests dirigidos pasaron localmente.

## Validaciones locales

- Backend `npm run lint`: sin errores reportados.
- Frontend `npm run lint`: sin errores reportados.
- Frontend `npm test`: TAP `ok 1` a `ok 9`.
- `store-gateway.spec.ts`: 2/2 passing.
- `expiry-policy.spec.ts`: 6/6 passing.
- `distributor-stock.helper.spec.ts`: 6/6 passing.
- Specs de integración PGlite fueron revisadas estáticamente, no ejecutadas en este tramo.

## No verificado

- Render events, restarts, OOM, health checks y logs de producción.
- Latencia, error rate, saturación y concurrencia real.
- Entrega real de webhooks de MercadoPago.
- Envío real de emails por Resend.
- Configuración real de `CORS_ORIGINS`.
- índice real de DB, query plans y volumen de datos.
- Topología de proxies y valor confiable de IP de cliente.

## Recomendaciones de resiliencia, no aplicadas

1. Confirmar y asegurar la ruta de webhook antes de cualquier release de pagos.
2. Hacer fail-closed el guard de suscripción ante errores no seguros.
3. Ajustar readiness para exponer degradación.
4. Alinear ejecución de migraciones con el procedimiento de deploy.
5. Habilitar verificación TLS de DB.
6. Revisar CSP sin romper Swagger ni frontend.
7. Verificar CORS y proxy en staging antes de producción.
8. Re-ejecutar tests dirigidos y comprobar health check de Render.

## Conclusión

- Estado: `Pendiente de verificación` para producción.
- Riesgos confirmados por código/config están documentados; no se observó evidencia de incidente activo ni fallo masivo en los artefactos revisados.
- No se debe declarar estabilidad productiva sin métricas, logs y verificaciones finales.
