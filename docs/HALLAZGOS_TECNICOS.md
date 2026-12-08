# HALLAZGOS TÉCNICOS

- Estado: inventario consolidado de 10 hallazgos, sin correcciones aplicadas.
- Regla: no implementar correcciones sin `AUTHORIZE_REMEDIATION` exacto.
- Certeza: `Verificado`, `Verificado estáticamente` o `Pendiente de verificación`.
- Preferencia: no marcar recomendaciones como resueltas.

## Conteos

| Prioridad | Cantidad |
|---|---:|
| `P0 — CRÍTICO: 0` | 0 |
| `P1 — ALTO: 3` | 3 |
| `P2 — MEDIO: 5` | 5 |
| `P3 — BAJO: 2` | 2 |
| Total | 10 |

## F-01 — Webhook de pagos dependiente de frontend y ruta `/api`

- Nombre del problema: construcción de URL de webhook con `FRONTEND_URL` y ruta `/api` sin rewrite confirmado.
- Prioridad: `P1 — ALTO`.
- Categoría: `Pagos/Webhooks/Integración`.
- Certeza: `Pendiente de verificación`.
- Archivos y ubicación:
  - `backend/src/modules/store/store-payments.service.ts`, `preference()` L118-L215.
  - `frontend/proxy.ts` L183-L204.
  - `frontend/vercel.json`.
- Evidencia técnica: el servicio construye `` `${base}/api/store-payments/webhooks/${attempt.integration.publicId}` `` usando `base = FRONTEND_URL`; el frontend usa `/api` para sortear CSP/refresh; no se observó rewrite en Vercel que garantice la ruta.
- Comportamiento actual: el destino del webhook depende de que el dominio del frontend enrute correctamente `/api` hacia el backend.
- Riesgo: entrega incierta del webhook de pago.
- Consecuencia en producción: pedidos pagados o reembolsos pueden quedar sin reconciliar.
- Corrección recomendada: verificar ruta real, agregar rewrite explícito o configurar URL de webhook directa al backend y validar entrega real con el proveedor.
- Complejidad estimada: Media.
- Dependencias: configuración de Vercel, `FRONTEND_URL`, credenciales/configuración del proveedor de pago, acceso a logs del proveedor.
- Método de validación: inspección de configuración de rutas, solicitud controlada al endpoint público y verificación de recepción/procesamiento del webhook.

## F-02 — Guard de suscripción con fail-open

- Nombre del problema: límites de suscripción se omiten ante valores ausentes o errores no esperados.
- Prioridad: `P1 — ALTO`.
- Categoría: `Seguridad/Cuotas/Límites`.
- Certeza: `Pendiente de verificación`.
- Archivo y ubicación: `backend/src/common/guards/subscription-limit.guard.ts` L25-L51.
- Evidencia técnica: sin `companyId` retorna `true` L29-L31; sin resource retorna `true` L38-L40; solo `ForbiddenException` se propaga L45-L48; otros errores retornan `true` L49.
- Comportamiento actual: errores transitorios o contexto incompleto permiten la solicitud.
- Riesgo: evasión involuntaria o intencional de cuotas.
- Consecuencia en producción: consumo por encima del plan, facturación/control incorrecto y posible abuso.
- Corrección recomendada: clasificar excepciones seguras y aplicar fail-closed donde un límite no pueda evaluarse.
- Complejidad estimada: Media.
- Dependencias: servicios de suscripción, semántica de límites por plan, pruebas automatizadas del guard.
- Método de validación: spec dirigida cubriendo `companyId` ausente, resource ausente, `ForbiddenException` y error inesperado.

## F-03 — Health ready devuelve 200 en estado degraded

- Nombre del problema: semántica de readiness no distingue degraded de ok para el código HTTP.
- Prioridad: `P1 — ALTO`.
- Categoría: `Observabilidad/Health/Disponibilidad`.
- Certeza: `Verificado`.
- Archivos y ubicación:
  - `backend/src/modules/health/health.service.ts` L132-L170.
  - `backend/src/modules/health/health.controller.ts` L20-L32.
- Evidencia técnica: `status = databaseCheck.status !== 'ok' ? 'unavailable' : allHealthy ? 'ok' : 'degraded'`; el controller solo devuelve `503` para `'unavailable'` y `200 OK` para los demás estados L28-L31.
- Comportamiento actual: un servicio con dependencias degradadas puede responder `200` en `/api/health/ready`.
- Riesgo: health check y monitoreo no detectan degradación parcial.
- Consecuencia en producción: tráfico puede continuar hacia instancias con dependencias degradadas.
- Corrección recomendada: definir semántica explícita y devolver estado no exitoso para `degraded`, o separar endpoints con contratos distintos y documentarlos.
- Complejidad estimada: Baja.
- Dependencias: configuración de health check de Render, expectativas de monitoreo, clientes del endpoint.
- Método de validación: test del controller para `ok`, `degraded` y `unavailable`, más verificación del health check en staging.

## F-04 — Migraciones ejecutadas en arranque

- Nombre del problema: documentación de deploy y comportamiento real de `startCommand` no coinciden.
- Prioridad: `P2 — MEDIO`.
- Categoría: `Infraestructura/Despliegue`.
- Certeza: `Verificado`.
- Archivos y ubicación:
  - `render.yaml` L8.
  - `backend/start.sh` L4-L5.
  - `DEPLOY_RENDER.md` L11-L20.
- Evidencia técnica: `startCommand: bash start.sh`; `start.sh` ejecuta `npx prisma migrate deploy`; la documentación indica que el arranque no modifica schema.
- Comportamiento actual: el proceso de arranque sí puede aplicar migraciones.
- Riesgo: despliegues que cambian DB sin que el procedimiento documentado lo refleje.
- Consecuencia en producción: pérdida de previsibilidad, ventanas de deploy inconsistentes y dificultad para rollback.
- Corrección recomendada: alinear documentación, configuración y estrategia de migraciones; definir quién las ejecuta y cuándo.
- Complejidad estimada: Baja a Media.
- Dependencias: procedimiento de release, backups, propietario de DB, configuración de Render.
- Método de validación: revisión de deploy en staging y confirmación de que schema y migraciones quedan en el estado esperado.

## F-05 — Verificación TLS de DB deshabilitada

- Nombre del problema: conexión a DB con verificación de certificado desactivada.
- Prioridad: `P2 — MEDIO`.
- Categoría: `Seguridad/TLS`.
- Certeza: `Verificado`.
- Archivos y ubicación:
  - `render.yaml` L26-L29.
  - `backend/src/config/env.ts` L86-L87 y L93.
- Evidencia técnica: `DB_SSL: true`, `DB_SSL_REJECT_UNAUTHORIZED: false`; el default de `env.ts` también es `false`.
- Comportamiento actual: TLS se usa sin rechazar certificados no verificados.
- Riesgo: pérdida de autenticación del servidor DB.
- Consecuencia en producción: exposición potencial a interceptación si la ruta de red es comprometida.
- Corrección recomendada: configurar CA confiable y habilitar verificación de certificado en todos los entornos.
- Complejidad estimada: Media.
- Dependencias: proveedor de DB, cadena de certificados, variables de entorno, entorno de staging.
- Método de validación: conexión a DB en staging con verificación activa y revisión de errores TLS.

## F-06 — CSP permite inline script y style

- Nombre del problema: CSP del backend incluye `'unsafe-inline'`.
- Prioridad: `P2 — MEDIO`.
- Categoría: `Seguridad/CSP`.
- Certeza: `Verificado`.
- Archivos y ubicación:
  - `backend/src/main.ts` L28-L46, específicamente L35-L36.
  - `frontend/proxy.ts` L204 como evidencia de CSP nonce-based en frontend.
- Evidencia técnica: `script-src` y `style-src` incluyen `'unsafe-inline'`; el frontend usa una estrategia distinta basada en nonce.
- Comportamiento actual: la política del backend es más permisiva que la del frontend.
- Riesgo: reducción de la protección contra inyección de contenido.
- Consecuencia en producción: mayor superficie para XSS si aparece una entrada no saneada.
- Corrección recomendada: eliminar `'unsafe-inline'` o documentar una excepción temporal con plan de salida y validación.
- Complejidad estimada: Baja a Media.
- Dependencias: HTML servido por backend, nonce/hashes, Swagger, frontend proxy.
- Método de validación: escaneo de cabeceras CSP y comprobación funcional de páginas/asset en staging.

## F-07 — CORS no verificable en producción

- Nombre del problema: orígenes CORS hardcoded combinados con variable de entorno sin confirmar.
- Prioridad: `P2 — MEDIO`.
- Categoría: `Seguridad/CORS/Configuración`.
- Certeza: `Pendiente de verificación`.
- Archivos y ubicación:
  - `backend/src/config/cors.ts` L8-L28.
  - `render.yaml` L41-L43.
- Evidencia técnica: orígenes hardcodeados L13-L14 más `CORS_ORIGINS`; `credentials: true`; allowedHeaders `Content-Type`, `Authorization`, `Cookie`.
- Comportamiento actual: depende del valor real de `CORS_ORIGINS` en cada entorno.
- Riesgo: orígenes no deseados permitidos o fallos de acceso legítimo por configuración incompleta.
- Consecuencia en producción: error funcional de frontend o exposición cross-origin indebida.
- Corrección recomendada: verificar valor real de `CORS_ORIGINS`, reducir orígenes a los necesarios y documentar la lista permitida.
- Complejidad estimada: Baja a Media.
- Dependencias: dominios de frontend, configuración de Render, clientes autorizados.
- Método de validación: solicitudes `OPTIONS` controladas desde orígenes permitidos y no permitidos.

## F-08 — IP auditada dependiente de proxy

- Nombre del problema: `trust proxy` y extracción de `x-forwarded-for` requieren confirmar topología.
- Prioridad: `P2 — MEDIO`.
- Categoría: `Auditoría/Red/Seguridad`.
- Certeza: `Pendiente de verificación`.
- Archivos y ubicación:
  - `backend/src/main.ts` L23.
  - `backend/src/common/interceptors/audit-context.interceptor.ts`.
- Evidencia técnica: `app.getHttpAdapter().getInstance().set('trust proxy', 1)`; el interceptor usa `x-forwarded-for.split(',')[0]?.trim()`.
- Comportamiento actual: la IP auditada se toma del primer valor del header forwardizado.
- Riesgo: IP incorrecta o influenciada por el cliente si la topología real difiere.
- Consecuencia en producción: trazas de auditoría inexactas o potencial suplantación de origen.
- Corrección recomendada: confirmar cantidad de proxies confiables y usar la IP confiable correspondiente.
- Complejidad estimada: Media.
- Dependencias: topología de Render/Vercel, proxies intermedios, formato de logs de auditoría.
- Método de validación: envío de headers representativos y comprobación de la IP registrada.

## F-09 — `updateMany` sin revisión de `count`

- Nombre del problema: actualización admin de producto puede fallar silenciosamente.
- Prioridad: `P3 — BAJO`.
- Categoría: `API/Correctitud`.
- Certeza: `Verificado`.
- Archivo y ubicación: `backend/src/modules/store/store.controller.ts` L364/EOF.
- Evidencia técnica: `@Patch('products/:id')` usa `prisma.product.updateMany(...)` e ignora `count`.
- Comportamiento actual: si no hay filas afectadas, la operación se considera exitosa.
- Riesgo: respuesta engañosa al administrador.
- Consecuencia en producción: cambios no aplicados sin señal de error.
- Corrección recomendada: revisar `count` y responder de forma apropiada cuando sea `0`.
- Complejidad estimada: Baja.
- Dependencias: contrato del endpoint admin, pruebas dirigidas.
- Método de validación: test con id inexistente y con id válido.

## F-10 — Hash de contraseña antes de validar token de reset

- Nombre del problema: trabajo criptográfico innecesario antes de validar el token de reseteo.
- Prioridad: `P3 — BAJO`.
- Categoría: `Autenticación/Rendimiento`.
- Certeza: `Verificado`.
- Archivo y ubicación: `backend/src/modules/store/store-auth.service.ts` L302-L331.
- Evidencia técnica: `resetPassword()` ejecuta `argon2.hash(input.password)` antes de validar el token.
- Comportamiento actual: tokens inválidos todavía generan coste de hash.
- Riesgo: consumo evitable de CPU.
- Consecuencia en producción: amplificación de coste ante solicitudes inválidas repetidas.
- Corrección recomendada: validar token antes de hashear la nueva contraseña.
- Complejidad estimada: Baja.
- Dependencias: flujo de reset password, pruebas dirigidas.
- Método de validación: test de token inválido verificando que no se ejecute el hash.
