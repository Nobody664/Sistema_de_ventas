# RENDIMIENTO CPU Y RAM

- Estado: análisis estático sin métricas de Render ni pruebas de carga.
- Certeza general: `Verificado estáticamente` para factores de código; `Pendiente de verificación` para consumo real de CPU/RAM.
- No se ejecutaron load tests.
- No se consultaron métricas de CPU, memoria, instancias, latencia ni request count.

## Factores estáticos que pueden influir

| Factor | Evidencia | Impacto potencial | Certeza |
|---|---|---|---|
| Hash Argon2 antes de validar token (`F-10`) | `backend/src/modules/store/store-auth.service.ts` L302-L331 | CPU evitable en reset tokens inválidos | `Verificado` |
| Guard de límites con errores fail-open (`F-02`) | `subscription-limit.guard.ts` L25-L51 | Coste y riesgo de cuotas no evaluadas correctamente | `Pendiente de verificación` |
| Webhook con ruta dudosa (`F-01`) | `store-payments.service.ts` L118-L215, `frontend/proxy.ts` L183-L204 | Reintentos/errores de integración no cuantificados | `Pendiente de verificación` |
| Health `degraded` como `200` (`F-03`) | `health.service.ts` L132-L170, `health.controller.ts` L20-L32 | Instancias degradadas pueden seguir recibiendo tráfico | `Verificado` |
| Migraciones en arranque (`F-04`) | `render.yaml` L8, `backend/start.sh` L4-L5 | Coste de arranque y ventanas de deploy | `Verificado` |
| CSP con `unsafe-inline` (`F-06`) | `backend/src/main.ts` L35-L36 | More related to seguridad que a CPU/RAM | `Verificado` |

## Lo que no se puede afirmar

- No se puede afirmar que CPU o RAM estén dentro de límites.
- No se puede afirmar que haya memory leak, presión de GC u OOM.
- No se puede estimar p95/p99 de latencia.
- No se puede estimar throughput seguro por instancia.
- No se puede definir tamaño de instancia, autoscaling ni concurrency sin línea base.

## Evidencia requerida de Render

- `cpu_usage` con agregación `AVG` y `MAX`.
- `memory_usage`.
- `instance_count`.
- `http_request_count`, preferiblemente agregado por `statusCode` y `host`.
- `http_latency`, al menos p95 y p99.
- `bandwidth_usage`.
- Eventos de `server_failed`, `deploy_ended`, `build_ended`, `instance_count_changed` y `server_restarted`.
- Logs de runtime por deployment, con foco en errores, timeouts y warnings repetidos.
- Ventana recomendada: al menos 7 días representativos, ampliando a 30 días si el tráfico es estacional.

## Evidencia requerida de DB y colas

- Active connections por aplicación.
- Consultas lentas y frecuentes.
- Query plans de flujos críticos: checkout, webhook,Stock, ventas y suscripciones.
- Profundidad y tasa de fallo de colas BullMQ, si aplica.
- Reintentos de webhook y emails.

## Método de validación propuesto, no ejecutado

1. Capturar línea base de CPU/RAM/latencia/requests en staging o producción autorizada.
2. Correlacionar picos con deploys, eventos de Render y logs de runtime.
3. Repetir los flujos críticos con volumen representativo, sin pruebas de carga masivas no autorizadas.
4. Comparar antes/después solo después de aplicar correcciones autorizadas.
5. Documentar umbrales derivados de observación real, no estimados.

## Conclusión

- Estado actual: `Pendiente de verificación`.
- Existen indicios estáticos de coste evitable, especialmente `F-10` y arranque con migraciones, pero no hay evidencia de que CPU/RAM sean un problema operativo activo.
- No se debe tomar ninguna decisión de escalado hasta que haya métricas disponibles.
