# AnÃ¡lisis tÃ©cnico del commit y la configuraciÃ³n de planes

Fecha de revisiÃ³n: 13 de diciembre de 2026
Base revisada: `main` en `0720687` (`fix(suscripciones): flujo de vencimiento, cobro y reactivaciÃ³n`), igual a `origin/main` al momento de la revisiÃ³n.

## Reporte 1 â€” IntegraciÃ³n de la tienda y cumplimiento de fases

### Veredicto

La integraciÃ³n de las diez fases de tienda sÃ­ estÃ¡ en la historia de `main`. El commit de merge `2797bc1` (`merge: integrar las diez fases de tienda y clientes finales`) tiene como segundo padre `9b251c3`, el tip de `mejora/tienda-fases-7-10`; la rama final incorpora por ascendencia las ramas `mejora/tienda-fases-1-3` y `mejora/tienda-fases-4-6`. La integraciÃ³n es verificable por el grafo de Git, no solo por el texto de la documentaciÃ³n.

El HEAD actual de `main` es posterior a ese merge y contiene correcciones adicionales, entre ellas `d839e4c` (planes pagados, tienda y DNI) y el commit de vencimientos/facturaciÃ³n. Las ramas fase siguen disponibles local y remotamente para trazabilidad. No hay cambios locales pendientes en el Ã¡rbol al inicio de esta revisiÃ³n.

### Fases funcionales

La tabla de fases descrita en `docs/implementacion-tienda.md` coincide con las Ã¡reas presentes en el Ã¡rbol integrado: identidad/cuentas comerciales y catÃ¡logo (1â€“3), mÃ©todos/carrito/reservas (4â€“6), y pedidos/pagos/entrega (7â€“10). La documentaciÃ³n reporta validaciones automatizadas amplias (lint/builds, suites e integraciÃ³n de navegador/HTTP); esta revisiÃ³n documental no volviÃ³ a ejecutar esas pruebas. Por ello, el merge y la presencia del cÃ³digo estÃ¡n confirmados; los resultados de pruebas citados se consideran antecedentes documentados, no una ejecuciÃ³n repetida aquÃ­.

### UI/UX de tienda

El alcance declarado incluye flujos completos de comprador y administraciÃ³n, catÃ¡logo, carrito/cotizaciÃ³n, opciones de entrega y pago, pedidos y seguimiento, y pruebas de navegador con vista mÃ³vil. Los commits integrados incluyen las fases de formularios, modernizaciÃ³n visual y validaciÃ³n. La evidencia consultada respalda una implementaciÃ³n de producto extensa, aunque no se hizo una inspecciÃ³n visual manual en navegador durante esta auditorÃ­a.

### LÃ­mites que deben conservarse como condiciones operativas

- Migraciones aditivas deben desplegarse y Prisma debe regenerarse antes de usar el cÃ³digo.
- La tienda, el registro y la publicaciÃ³n comienzan desactivados; deben habilitarse por empresa y el mÃ³dulo `storefront` debe estar incluido en el plan.
- Correo requiere SMTP real; los flujos de pagos Mercado Pago requieren credenciales y configuraciÃ³n del comercio.
- Las pruebas de pasarela documentadas usan proveedor controlado; no representan una compra real.
- El motor PostgreSQL embebido/PGlite no sustituye pruebas de carga/concurrencia en PostgreSQL de producciÃ³n.
- El alcance explÃ­cito incluye checkout PEN, inventario central, entrega local/retiro y devoluciÃ³n automÃ¡tica total; no incluye sucursales con inventario independiente ni devoluciones parciales automÃ¡ticas.

## Reporte 2 â€” Soporte de planes, datos y vencimiento

### Esquema Prisma

`backend/prisma/schema.prisma` sÃ­ ofrece soporte persistente para la mayor parte de los datos enumerados en `docs/planes-configuracion-real.md`:

- `Plan`: `code`, `name`, descripciÃ³n, precios mensual/anual (`Decimal(10,2)`), ciclo (`BillingCycle`), lÃ­mites de usuarios/productos, `features`, `modules`, `permissions`, `apiEnabled`, `apiSearchDniEnabled`, `apiQuota` e `isActive`.
- `Subscription`: empresa y plan relacionados por claves forÃ¡neas, estado enum, proveedor, ciclo, fechas de inicio/fin, renovaciÃ³n automÃ¡tica e identificador externo opcional. `@@unique([companyId])` impone una sola suscripciÃ³n por empresa; hay Ã­ndice para estado/fecha de fin.
- `ApiUsage`: uso por empresa y perÃ­odo, con unicidad empresa/perÃ­odo.
- El modelo tambiÃ©n contiene pagos, comprobantes y solicitudes de cambio/checkout vinculados a suscripciones/planes.

El esquema permite guardar `modules` y `permissions` como JSON opcional; por tanto, un `null` observado en la base significa â€œsin configuraciÃ³n almacenadaâ€, no que el esquema carezca de soporte. Los permisos por usuario tambiÃ©n se resuelven mediante roles/guards y son un concepto distinto de `Plan.permissions`.

### Datos documentados frente a datos verificables

La tabla del documento describe valores atribuidos a la base â€œactualâ€, pero no se proporcionÃ³ una conexiÃ³n/volcado de esa base y esta revisiÃ³n no consultÃ³ datos vivos. No es posible certificar esos valores como vigentes desde el repositorio solamente.

Hay, ademÃ¡s, una diferencia concreta entre el documento de valores y el seed versionado: `backend/prisma/seed.ts` define START a S/49/490, GROWTH a S/99/990 y SCALE a S/199/1990, mientras `docs/planes-configuracion-real.md` declara S/99/1090, S/199/2300 y S/399/4700. El seed base es idempotente y usa upsert, por lo que una ejecuciÃ³n puede llevar esos valores a los del seed; debe verificarse el estado real de la DB y decidir cuÃ¡l catÃ¡logo es la fuente de verdad antes de reseedear. El seed tambiÃ©n incluye funcionalidades y lÃ­mites base, pero no configura allÃ­ `modules`, `permissions` ni cuotas DNI para cada plan. No ejecutar el seed a ciegas si se pretenden conservar los importes documentados como valores reales.

El ciclo anual estÃ¡ soportado (`priceYearly` y `billingCycle`), aunque los planes del documento declaran `billingCycle = MONTHLY`: ese campo no impide que una suscripciÃ³n use ciclo anual.

### Observaciones de integridad de base

- `maxUsers`, `maxProducts` y `apiQuota` son `Int`, sin restricciones `CHECK` visibles en el modelo Prisma; validaciÃ³n de negocio debe impedir valores negativos o fuera de rango.
- `modules`, `permissions` y `features` son JSON flexible: la base no valida que tengan forma de lista de strings ni que las claves sean vÃ¡lidas. Esa validaciÃ³n corresponde a DTO/servicio.
- El esquema permite `apiEnabled = true` junto a `apiQuota = 0` o `apiSearchDniEnabled = false`; consistencia entre banderas y capacidad/cuota debe garantizarla el servicio y verificarse contra los valores desplegados.
- `Subscription.endDate` y su estado son persistidos por separado: no hay constraint que obligue a que un estado ACTIVE tenga fecha futura. El proceso de facturaciÃ³n/guard es quien sincroniza el ciclo de vida.
- Los valores anotados en el documento (empresas, usuarios, claves API, productos y los importes) son datos variables del entorno y deben confirmarse consultando la base desplegada; el repositorio no los prueba.

### DNI/API

El modelo tiene los tres campos indicados (`apiEnabled`, `apiSearchDniEnabled`, `apiQuota`) y hay entidades/servicios de uso. El cÃ³digo contiene comprobaciones de plan vigente y cuota, ademÃ¡s de bÃºsqueda DNI/RUC y configuraciÃ³n de defaults para planes pagados. Que el documento muestre las tres cuotas en cero y DNI deshabilitado puede describir una base no configurada, pero no demuestra ausencia de soporte. Para confirmar un entorno deben cotejarse sus filas `plans`, la polÃ­tica de planes pagados y `ApiUsage`.

### Avisos visuales y manejo de suscripciÃ³n vencida

SÃ­ existe soporte visual para comunicar vencimiento:

- `/payments` muestra estado de suscripciÃ³n, fecha de prÃ³ximo vencimiento, pago pendiente, historial y comprobantes. El badge contempla `PAST_DUE` (â€œVencidaâ€) y `EXPIRED` (â€œExpiradaâ€), ademÃ¡s de estados activos y de prueba.
- El mÃ³dulo `/subscription` muestra el plan y las fechas; informa dÃ­as restantes para perÃ­odo de prueba. El panel no presenta un aviso equivalente explÃ­cito para una suscripciÃ³n pagada que ya venciÃ³: ese estado se ve con mÃ¡s claridad en `/payments`.
- El backend marca ACTIVE vencidas como `PAST_DUE`, genera notificaciÃ³n in-app y, tras el perÃ­odo de gracia configurado (cinco dÃ­as en `suspendOverdue`), suspende la empresa. Hay ademÃ¡s alertas de vencimiento/prÃ³ximo vencimiento con enlace a `/subscription` para administradores y plataforma.
- Existe `/plan-expired`, pero el texto de esa pÃ¡gina habla especÃ­ficamente de prueba gratuita expirada; no es por sÃ­ solo una pantalla general para todo plan pagado vencido.

ConclusiÃ³n UX: hay estado visible e historial en la pÃ¡gina de pagos y avisos backend; conviene mejorar `/subscription` para que el administrador vea un banner de vencimiento y acceso directo a pagos/reactivaciÃ³n, y revisar `/plan-expired` si se reutiliza para planes pagados. La operaciÃ³n estÃ¡ soportada, pero la jerarquÃ­a de la alerta entre pÃ¡ginas no es uniforme.

### Recomendaciones de revisiÃ³n de datos

1. Consultar las filas `plans` del entorno destino antes de tocar datos y resolver la discrepancia de precios entre seed y documento.
2. Confirmar que los planes que deben vender la tienda tengan `storefront` en `modules`/la polÃ­tica efectiva; la tabla documentada advierte que `modules` estaba vacÃ­o.
3. Verificar `apiEnabled`, `apiSearchDniEnabled` y `apiQuota` de cada plan contra el comportamiento y promesa comercial actual.
4. Validar estados de suscripciÃ³n junto con `endDate`, pagos y estado de empresa; no basarse solo en la etiqueta del frontend.
5. Considerar constraints SQL o validaciÃ³n de servicio para lÃ­mites/cupos y estructura de JSON si se requiere que la base rechace configuraciones invÃ¡lidas.

## Alcance de esta revisiÃ³n

InspecciÃ³n de historial/ascendencia Git, documentaciÃ³n, esquema Prisma, seed, servicios de ciclo de facturaciÃ³n y componentes de suscripciÃ³n/pagos. No se ejecutaron tests ni se consultÃ³ una base de datos viva o un navegador.

## Seguimiento del refix

El refix quedÃ³ implementado en la rama encadenada `refix/03-aviso-vencimiento-ui`:

- El seed base alinea START, GROWTH y SCALE con los importes de referencia; esto no modifica automÃ¡ticamente filas de bases existentes.
- Una nueva migraciÃ³n aÃ±ade constraints de integridad de planes y falla con mensaje explÃ­cito si encuentra filas incompatibles.
- La API valida que `features` sea un arreglo de strings; los mÃ³dulos/permisos ya contaban con lista de claves permitidas.
- `/subscription` ahora comunica vencimiento, fecha y acceso a `/payments`; tambiÃ©n indica cancelaciÃ³n.

No se ejecutaron suites, builds, la migraciÃ³n ni operaciones contra una base viva durante este refix. La nueva migraciÃ³n debe verificarse y desplegarse antes de depender de las constraints en producciÃ³n.
