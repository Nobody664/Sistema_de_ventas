# Plan de refix del commit integrado

## Objetivo

Corregir las inconsistencias detectadas en el análisis técnico y dejar explícitos en el código los contratos que deben cumplir planes, cuotas, suscripciones y avisos de vencimiento. La implementación se organiza en ramas encadenadas; cada fase se valida y se confirma en un commit antes de crear/cambiar a la rama de la fase siguiente.

## Hallazgos que atiende

1. Los precios versionados en `backend/prisma/seed.ts` no coinciden con los importes descritos en `docs/planes-configuracion-real.md`.
2. La configuración de planes necesita validación consistente para importes, límites, cuotas y listas JSON, con protección tanto en DTO/servicio como en PostgreSQL.
3. La página `/subscription` no presenta una alerta suficientemente visible para una suscripción pagada `PAST_DUE`/`EXPIRED`, aunque `/payments` sí representa esos estados y el backend genera avisos.
4. Hace falta documentar qué valores se confirman desde el repositorio y cuáles requieren consultar la base desplegada; no se debe asumir que el seed describe automáticamente los datos vivos.

## Secuencia de ramas y commits

Las ramas se encadenan desde `main` en el momento del trabajo para que cada fase incluya las anteriores:

| Fase | Rama | Alcance | Commit previsto |
|---|---|---|---|
| Plan | `refix/00-plan-commit` | Este plan y el reporte técnico previo | `docs(refix): planificar correcciones del commit integrado` |
| 1 | `refix/01-catalogo-planes` | Unificar precios del seed con el catálogo decidido y aclarar configuración/valores reales | `fix(planes): alinear catálogo versionado y documentación` |
| 2 | `refix/02-integridad-planes` | Validación DTO/servicio y constraints SQL para planes, límites y JSON | `fix(planes): validar integridad de configuración` |
| 3 | `refix/03-aviso-vencimiento-ui` | Aviso visible y enlaces a pagos/reactivación en `/subscription` según el estado de suscripción | `fix(suscripciones): mostrar vencimiento y acción de pago` |
| Cierre | Rama de fase 3 | Resumen del resultado, revisión del diff y estado final | `docs(refix): registrar cierre de fases` |

No se cambia de rama con archivos de una fase sin confirmar. El cierre se mantiene en la última rama para facilitar revisión. Este trabajo no integra automáticamente las ramas en `main`; el resultado queda listo en la rama final encadenada para una integración posterior.

## Fase 1 — Catálogo de planes y datos declarados

- Adoptar como valores versionados del catálogo los importes del documento de configuración real: FREE 0/0, START 99/1090, GROWTH 199/2300 y SCALE 399/4700.
- Actualizar seed base idempotente y documentación para distinguir valores de seed de valores efectivamente desplegados.
- Mantener los módulos/beneficios pagados que resuelve `paidPlanDefaults`; comprobar que las migraciones existentes ya cubren el backfill de planes pagados y no duplicar cambios de datos innecesarios.
- No ejecutar seed contra una base real como parte del refix. La actualización de datos de un entorno requiere un despliegue controlado y verificación de suscripciones/precios.

**Aceptación:** el seed versionado y la tabla de referencia usan el mismo precio y ciclo; queda advertido que la DB destino se consulta por separado.

## Fase 2 — Integridad de configuración en API y base de datos

- Validar listas de `features`, `modules` y `permissions` como arreglos de strings y conservar la validación de claves permitidas para módulos/permisos.
- Rechazar precios negativos, límites de usuarios/productos menores que uno y cuotas API negativas. Mantener cuotas pagadas positivas según la política existente.
- Añadir una migración PostgreSQL con constraints `CHECK` para importes no negativos, límites positivos, cuota no negativa y tipo/forma de las columnas JSON configurables.
- Hacer que la migración detecte datos incompatibles antes de imponer constraints y falle con un error claro, sin borrar ni corregir silenciosamente datos de negocio.
- Reflejar en `schema.prisma` las restricciones en notas del modelo solo si existe una representación Prisma soportada; la migración SQL sigue siendo la fuente ejecutable para `CHECK`.

**Aceptación:** las escrituras de API inválidas se rechazan antes de persistir y PostgreSQL protege también escrituras fuera de NestJS. No se cambia la política de acceso por roles.

## Fase 3 — Alerta de vencimiento en la interfaz de suscripción

- En `/subscription`, representar `PAST_DUE`, `EXPIRED` y `CANCELED` con estado comprensible; usar la fecha de fin como contexto y no mostrar un plan vencido como “próximo cobro”.
- Para `PAST_DUE`/`EXPIRED`, añadir una alerta visual destacada con acceso a `/payments` y a las opciones existentes de renovación/checkout; evitar prometer reactivación automática si el flujo requiere revisión administrativa.
- Mantener el aviso de días restantes de prueba y agregar el caso de prueba expirada sin confundirlo con una suscripción pagada vencida.
- Mantener responsive y accesible: texto además del color/icono, enlaces con nombre claro y foco visible.

**Aceptación:** el administrador puede identificar estado y fecha vencida desde `/subscription` y llegar al flujo vigente de pago; `/payments` conserva historial y estado detallado.

## Fase de cierre y verificación

- Revisar el diff por fase y la ascendencia de ramas/commits.
- Ejecutar lint/build/typecheck y validación de migración/Prisma si el entorno tiene dependencias disponibles; registrar claramente comandos y resultados. No ejecutar seed ni migraciones contra una base desplegada.
- Los valores de la base viva, el resultado de `migrate deploy` en producción y la confirmación de pago real solo se validan en sus entornos respectivos.
- Actualizar el reporte técnico cuando la implementación difiera de algún hallazgo inicial.

## Riesgos y límites

- La migración de constraints puede descubrir filas antiguas inválidas. Debe detenerse y solicitar limpieza explícita, nunca descartarlas.
- Cambiar el seed no actualiza por sí solo planes ya existentes debido al upsert actual; se necesitará decisión de datos/despliegue para las filas persistidas.
- El aviso visual no modifica la lógica de suspensión, gracia ni cobro; consume el estado que entrega el backend.

## Estado de ejecución

- Plan: confirmado en `refix/00-plan-commit`, commit `89de65f`.
- Fase 1: confirmada en `refix/01-catalogo-planes`, commit `de9c23d`. El catálogo versionado coincide ahora con los importes de referencia; no se actualizó una base viva.
- Fase 2: confirmada en `refix/02-integridad-planes`, commit `d573b6b`. Los DTO validan que `features` contenga strings y PostgreSQL rechaza valores/límites inválidos y JSON no estructurado como arreglos de strings. La migración detecta datos previos incompatibles y se detiene sin limpiarlos.
- Fase 3: confirmada en `refix/03-aviso-vencimiento-ui`, commit `aa1d8d4`. `/subscription` presenta estado de vencimiento/cancelación, fecha y enlace a `/payments`; el caso de fecha pasada se representa aunque el ciclo de backend aún no haya actualizado el estado.
- Se conservó la secuencia de ramas encadenadas. El trabajo queda en la rama final `refix/03-aviso-vencimiento-ui`; no se integró a `main`.
- No se ejecutaron tests, builds ni migraciones. Se revisó el diff y `git diff --check`; la migración aún debe validarse en un PostgreSQL compatible y desplegarse con el procedimiento normal.

## Aclaración de precios y recibos

Los importes en `Plan` son configuración editable por el superadministrador y la fuente vigente para catálogo y checkout. No deben duplicarse como tarifas en lógica de facturación ni cambiarse mediante migraciones. El seed solo usa importes iniciales al crear por primera vez un plan; su rama de actualización conserva los precios existentes y actualiza la política de capacidades. Cada solicitud y pago guarda el importe acordado como snapshot para que el historial/recibo no cambie si después el superadministrador modifica la tarifa.

## Extensión — renovación manual

Implementada en la rama `refix/04-renovacion-manual-checkout`:

- La renovación automática queda desactivada en el modelo, en altas/aprobaciones y para suscripciones existentes mediante migración.
- Los períodos son 30 días para `MONTHLY` y 12 meses calendario para `YEARLY`.
- El recibo interno se genera cinco días antes del vencimiento. `/payments`, `/subscription` y `/plan-expired` enlazan al checkout de renovación de la empresa y del ciclo correctos.
- La solicitud de renovación se distingue de primera compra y cambio de plan. La aprobación del superadministrador marca pagado el recibo interno pendiente (o crea el pago conciliado), extiende el período y reactiva la empresa.
- Los importes se leen de la configuración actual del plan editable por superadministrador. El importe de cada solicitud/pago se conserva como snapshot histórico; el seed no sobrescribe precios ya configurados.
