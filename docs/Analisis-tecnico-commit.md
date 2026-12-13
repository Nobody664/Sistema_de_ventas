# Análisis técnico del commit y la configuración de planes

Fecha de revisión: 13 de diciembre de 2026  
Base revisada: `main` en `0720687` (`fix(suscripciones): flujo de vencimiento, cobro y reactivación`), igual a `origin/main` al momento de la revisión.

## Reporte 1 — Integración de la tienda y cumplimiento de fases

### Veredicto

La integración de las diez fases de tienda sí está en la historia de `main`. El commit de merge `2797bc1` (`merge: integrar las diez fases de tienda y clientes finales`) tiene como segundo padre `9b251c3`, el tip de `mejora/tienda-fases-7-10`; la rama final incorpora por ascendencia las ramas `mejora/tienda-fases-1-3` y `mejora/tienda-fases-4-6`. La integración es verificable por el grafo de Git, no solo por el texto de la documentación.

El HEAD actual de `main` es posterior a ese merge y contiene correcciones adicionales, entre ellas `d839e4c` (planes pagados, tienda y DNI) y el commit de vencimientos/facturación. Las ramas fase siguen disponibles local y remotamente para trazabilidad. No hay cambios locales pendientes en el árbol al inicio de esta revisión.

### Fases funcionales

La tabla de fases descrita en `docs/implementacion-tienda.md` coincide con las áreas presentes en el árbol integrado: identidad/cuentas comerciales y catálogo (1–3), métodos/carrito/reservas (4–6), y pedidos/pagos/entrega (7–10). La documentación reporta validaciones automatizadas amplias (lint/builds, suites e integración de navegador/HTTP); esta revisión documental no volvió a ejecutar esas pruebas. Por ello, el merge y la presencia del código están confirmados; los resultados de pruebas citados se consideran antecedentes documentados, no una ejecución repetida aquí.

### UI/UX de tienda

El alcance declarado incluye flujos completos de comprador y administración, catálogo, carrito/cotización, opciones de entrega y pago, pedidos y seguimiento, y pruebas de navegador con vista móvil. Los commits integrados incluyen las fases de formularios, modernización visual y validación. La evidencia consultada respalda una implementación de producto extensa, aunque no se hizo una inspección visual manual en navegador durante esta auditoría.

### Límites que deben conservarse como condiciones operativas

- Migraciones aditivas deben desplegarse y Prisma debe regenerarse antes de usar el código.
- La tienda, el registro y la publicación comienzan desactivados; deben habilitarse por empresa y el módulo `storefront` debe estar incluido en el plan.
- Correo requiere SMTP real; los flujos de pagos Mercado Pago requieren credenciales y configuración del comercio.
- Las pruebas de pasarela documentadas usan proveedor controlado; no representan una compra real.
- El motor PostgreSQL embebido/PGlite no sustituye pruebas de carga/concurrencia en PostgreSQL de producción.
- El alcance explícito incluye checkout PEN, inventario central, entrega local/retiro y devolución automática total; no incluye sucursales con inventario independiente ni devoluciones parciales automáticas.

## Reporte 2 — Soporte de planes, datos y vencimiento

### Esquema Prisma

`backend/prisma/schema.prisma` sí ofrece soporte persistente para la mayor parte de los datos enumerados en `docs/planes-configuracion-real.md`:

- `Plan`: `code`, `name`, descripción, precios mensual/anual (`Decimal(10,2)`), ciclo (`BillingCycle`), límites de usuarios/productos, `features`, `modules`, `permissions`, `apiEnabled`, `apiSearchDniEnabled`, `apiQuota` e `isActive`.
- `Subscription`: empresa y plan relacionados por claves foráneas, estado enum, proveedor, ciclo, fechas de inicio/fin, renovación automática e identificador externo opcional. `@@unique([companyId])` impone una sola suscripción por empresa; hay índice para estado/fecha de fin.
- `ApiUsage`: uso por empresa y período, con unicidad empresa/período.
- El modelo también contiene pagos, comprobantes y solicitudes de cambio/checkout vinculados a suscripciones/planes.

El esquema permite guardar `modules` y `permissions` como JSON opcional; por tanto, un `null` observado en la base significa “sin configuración almacenada”, no que el esquema carezca de soporte. Los permisos por usuario también se resuelven mediante roles/guards y son un concepto distinto de `Plan.permissions`.

### Datos documentados frente a datos verificables

La tabla del documento describe valores atribuidos a la base “actual”, pero no se proporcionó una conexión/volcado de esa base y esta revisión no consultó datos vivos. No es posible certificar esos valores como vigentes desde el repositorio solamente.

Hay, además, una diferencia concreta entre el documento de valores y el seed versionado: `backend/prisma/seed.ts` define START a S/49/490, GROWTH a S/99/990 y SCALE a S/199/1990, mientras `docs/planes-configuracion-real.md` declara S/99/1090, S/199/2300 y S/399/4700. El seed base es idempotente y usa upsert, por lo que una ejecución puede llevar esos valores a los del seed; debe verificarse el estado real de la DB y decidir cuál catálogo es la fuente de verdad antes de reseedear. El seed también incluye funcionalidades y límites base, pero no configura allí `modules`, `permissions` ni cuotas DNI para cada plan. No ejecutar el seed a ciegas si se pretenden conservar los importes documentados como valores reales.

El ciclo anual está soportado (`priceYearly` y `billingCycle`), aunque los planes del documento declaran `billingCycle = MONTHLY`: ese campo no impide que una suscripción use ciclo anual.

### Observaciones de integridad de base

- `maxUsers`, `maxProducts` y `apiQuota` son `Int`, sin restricciones `CHECK` visibles en el modelo Prisma; validación de negocio debe impedir valores negativos o fuera de rango.
- `modules`, `permissions` y `features` son JSON flexible: la base no valida que tengan forma de lista de strings ni que las claves sean válidas. Esa validación corresponde a DTO/servicio.
- El esquema permite `apiEnabled = true` junto a `apiQuota = 0` o `apiSearchDniEnabled = false`; consistencia entre banderas y capacidad/cuota debe garantizarla el servicio y verificarse contra los valores desplegados.
- `Subscription.endDate` y su estado son persistidos por separado: no hay constraint que obligue a que un estado ACTIVE tenga fecha futura. El proceso de facturación/guard es quien sincroniza el ciclo de vida.
- Los valores anotados en el documento (empresas, usuarios, claves API, productos y los importes) son datos variables del entorno y deben confirmarse consultando la base desplegada; el repositorio no los prueba.

### DNI/API

El modelo tiene los tres campos indicados (`apiEnabled`, `apiSearchDniEnabled`, `apiQuota`) y hay entidades/servicios de uso. El código contiene comprobaciones de plan vigente y cuota, además de búsqueda DNI/RUC y configuración de defaults para planes pagados. Que el documento muestre las tres cuotas en cero y DNI deshabilitado puede describir una base no configurada, pero no demuestra ausencia de soporte. Para confirmar un entorno deben cotejarse sus filas `plans`, la política de planes pagados y `ApiUsage`.

### Avisos visuales y manejo de suscripción vencida

Sí existe soporte visual para comunicar vencimiento:

- `/payments` muestra estado de suscripción, fecha de próximo vencimiento, pago pendiente, historial y comprobantes. El badge contempla `PAST_DUE` (“Vencida”) y `EXPIRED` (“Expirada”), además de estados activos y de prueba.
- El módulo `/subscription` muestra el plan y las fechas; informa días restantes para período de prueba. El panel no presenta un aviso equivalente explícito para una suscripción pagada que ya venció: ese estado se ve con más claridad en `/payments`.
- El backend marca ACTIVE vencidas como `PAST_DUE`, genera notificación in-app y, tras el período de gracia configurado (cinco días en `suspendOverdue`), suspende la empresa. Hay además alertas de vencimiento/próximo vencimiento con enlace a `/subscription` para administradores y plataforma.
- Existe `/plan-expired`, pero el texto de esa página habla específicamente de prueba gratuita expirada; no es por sí solo una pantalla general para todo plan pagado vencido.

Conclusión UX: hay estado visible e historial en la página de pagos y avisos backend; conviene mejorar `/subscription` para que el administrador vea un banner de vencimiento y acceso directo a pagos/reactivación, y revisar `/plan-expired` si se reutiliza para planes pagados. La operación está soportada, pero la jerarquía de la alerta entre páginas no es uniforme.

### Recomendaciones de revisión de datos

1. Consultar las filas `plans` del entorno destino antes de tocar datos y resolver la discrepancia de precios entre seed y documento.
2. Confirmar que los planes que deben vender la tienda tengan `storefront` en `modules`/la política efectiva; la tabla documentada advierte que `modules` estaba vacío.
3. Verificar `apiEnabled`, `apiSearchDniEnabled` y `apiQuota` de cada plan contra el comportamiento y promesa comercial actual.
4. Validar estados de suscripción junto con `endDate`, pagos y estado de empresa; no basarse solo en la etiqueta del frontend.
5. Considerar constraints SQL o validación de servicio para límites/cupos y estructura de JSON si se requiere que la base rechace configuraciones inválidas.

## Alcance de esta revisión

Inspección de historial/ascendencia Git, documentación, esquema Prisma, seed, servicios de ciclo de facturación y componentes de suscripción/pagos. No se ejecutaron tests ni se consultó una base de datos viva o un navegador.

## Seguimiento del refix

El refix quedó implementado en la rama encadenada `refix/03-aviso-vencimiento-ui`:

- El seed base alinea START, GROWTH y SCALE con los importes de referencia; esto no modifica automáticamente filas de bases existentes.
- Una nueva migración añade constraints de integridad de planes y falla con mensaje explícito si encuentra filas incompatibles.
- La API valida que `features` sea un arreglo de strings; los módulos/permisos ya contaban con lista de claves permitidas.
- `/subscription` ahora comunica vencimiento, fecha y acceso a `/payments`; también indica cancelación.

No se ejecutaron suites, builds, la migración ni operaciones contra una base viva durante este refix. La nueva migración debe verificarse y desplegarse antes de depender de las constraints en producción.
