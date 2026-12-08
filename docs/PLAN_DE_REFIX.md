# PLAN DE REFIX

- Estado: plan propuesto, no ejecutado.
- Regla: no aplicar correcciones sin `AUTHORIZE_REMEDIATION` exacto.
- Alcance: corregir los 10 hallazgos documentados en `HALLAZGOS_TECNICOS.md`, manteniendo cambios mínimos y verificables.
- Nota: este plan no modifica código, configuración, DB, Render ni entornos.

## Orden recomendado

1. Verificar ruta de webhook y `CORS_ORIGINS` (`F-01`, `F-07`).
2. Corregir fail-open de cuotas y semántica de readiness (`F-02`, `F-03`).
3. Confirmar proxy confiable e IP auditada (`F-08`).
4. Alinear ejecución de migraciones (`F-04`).
5. Habilitar verificación TLS de DB (`F-05`).
6. Revisar CSP (`F-06`).
7. Atender hallazgos bajos de API y autenticación (`F-09`, `F-10`).
8. Re-ejecutar lint, tests dirigidos y verificaciones de despliegue.

## Matriz de corrección

| Paso | ID | Acción propuesta | Criterio de aceptación | Complejidad | Dependencias | Validación |
|---:|---|---|---|---|---|---|
| 1 | `F-01` | Confirmar si `/api/store-payments/webhooks/:publicId` enruta al backend; si no, definir rewrite o URL directa | Webhook de prueba recibido y correlacionado sin duplicar efectos | Media | Vercel/Render, `FRONTEND_URL`, proveedor de pago | Solicitud controlada y logs del proveedor |
| 1 | `F-07` | Confirmar `CORS_ORIGINS` real y reducir orígenes a los necesarios | `OPTIONS` permitido solo para orígenes esperados | Baja a Media | Render, dominios frontend, clientes | Pruebas `OPTIONS` |
| 2 | `F-02` | Eliminar aprobación implícita en contexto incompleto y errores no seguros | Spec cubre companyId/resource ausentes y error inesperado | Media | Subscription service, contrato de límites | Test unitario dirigido |
| 2 | `F-03` | Definir respuesta HTTP coherente para `degraded` | `ok`, `degraded` y `unavailable` tienen contrato documentado y testado | Baja | Health check de Render, monitoreo | Test de controller y staging |
| 3 | `F-08` | Confirmar número de proxies y seleccionar IP confiable | IP auditada coincide con evidencia de red en staging | Media | Render/Vercel, proxies, formato de logs | Headers representativos |
| 4 | `F-04` | Alinear `start.sh`, `render.yaml` y documentación de migraciones | No existe contradicción entre doc y ejecución; `migrate status` consistente | Baja a Media | Release owner, backups, DB | Deploy de staging |
| 5 | `F-05` | Activar verificación de certificado con CA confiable | Conexión DB exitosa con verificación activa | Media | Proveedor DB, CA, variables de entorno | Staging TLS check |
| 6 | `F-06` | Sustituir `'unsafe-inline'` por nonce/hash o documentar excepción temporal | CSP efectiva sin `'unsafe-inline'` o excepción aprobada y monitorizada | Baja a Media | Backend HTML, Swagger, frontend proxy | Escaneo de cabeceras y prueba funcional |
| 7 | `F-09` | Revisar `count` de `updateMany` | id inexistente produce respuesta de no actualización | Baja | Contrato admin, tests | Test dirigido |
| 7 | `F-10` | Validar token antes de `argon2.hash` | Token inválido no ejecuta hash | Baja | Flujo reset password, tests | Test dirigido |

## Precondiciones

- Autorización explícita con `AUTHORIZE_REMEDIATION`.
- Identificación de entorno de staging.
- Backup o punto de restauración si hay cambios de DB/migraciones.
- propietario claro para Render, DB, frontend/proxy y proveedor de pago.
- Evidencia base de logs/métricas antes de cambios, cuando aplique.
- No aplicar cambios directamente en producción sin validación previa.

## Ejecución segura sugerida

1. Crear rama de trabajo separada.
2. Aplicar un grupo pequeño de cambios por paso.
3. Ejecutar lint/typecheck y tests dirigidos correspondientes.
4. Desplegar en staging.
5. Validar criterios de aceptación y recolectar evidencia.
6. Revisar rollback antes de promover.
7. Desplegar en producción solo con autorización y ventana acordada.
8. Monitorizar métricas, logs y errores después del deploy.

## Rollback

- `F-01`/`F-07`: restaurar configuración previa de ruta/CORS y revertir deploy de configuración.
- `F-02`/`F-03`/`F-09`/`F-10`: revertir commit y re-desplegar versión anterior.
- `F-04`: restaurar documentación/config de arranque; no revertir migraciones ya aplicadas sin procedimiento de DB.
- `F-05`: restaurar variables de entorno previas si la CA falla, documentando excepción temporal.
- `F-06`: restaurar CSP previa solo si la corrección rompe funcionalidad crítica.
- `F-08`: restaurar configuración de proxy/IP si la topología real contradice la suposición.

## Verificación final

- Backend `npm run lint` y frontend `npm run lint` sin errores.
- Frontend `npm test` con TAP estable.
- Specs dirigidas de `store-gateway`, `expiry-policy`, `distributor-stock` y nuevas specs de los hallazgos corregidos.
- Health check de staging con `ok`, `degraded` y `unavailable` según contrato.
- `OPTIONS` CORS desde orígenes permitidos y no permitidos.
- Webhook de pago controlado recibido y reconciliado.
- Conexión DB con TLS verificado.
- Revisión de logs/métricas posteriores al deploy.
- Checklist de preproducción completado con evidencia adjunta.

## Conclusión

- No se aplicó ninguna corrección durante la auditoría.
- El plan está listo para ejecutarse solo tras autorización explícita y validación en staging.
