# Análisis y refix del flujo de cuentas suspendidas

## Alcance

Esta entrega completa el pago de renovación cuando vence una suscripción y la empresa llega a `SUSPENDED`. La subrama es `fix/cuenta-suspendida-flujo-renovacion`.

## Flujo y hallazgos

1. `BillingService.markPastDue()` cambia la suscripción y la empresa a `PAST_DUE` al vencer el período.
2. `BillingService.suspendOverdue()` cambia la empresa a `SUSPENDED` después de cinco días de mora. La suscripción conserva su estado `PAST_DUE`.
3. Antes del refix, `AuthService.authenticateUser()` rechazaba cualquier empresa `SUSPENDED`. Sin sesión, el cliente no podía consultar su recibo; el checkout de renovación tampoco acepta solicitudes anónimas porque debe vincular el pago a la suscripción y a la empresa correctas.
4. `TenantGuard` bloqueaba también `GET /billing/status` para empresas suspendidas. Aunque la API de facturación ya entregaba el plan, ciclo, vencimiento, cargos pendientes e historial, la pantalla no podía consultarla.
5. `/account-suspended` solo presentaba un aviso y un enlace a checkout, sin datos del recibo ni estado de una solicitud enviada.
6. El checkout crea o reutiliza una solicitud vinculada a la empresa, carga el comprobante y la deja `SUBMITTED`. El outbox emite `CHECKOUT_SUBMITTED`, notifica a superadministradores y envía correo al titular. Al aprobar, el servicio reactiva la empresa, extiende la suscripción, registra el pago aprobado y comunica el resultado.

## Condiciones y datos del cobro

| Etapa | Condición y datos usados |
| --- | --- |
| Acceso de recuperación | Se permite iniciar sesión si las credenciales y membresía son válidas y la empresa está suspendida por una suscripción `PAST_DUE` o `EXPIRED`. Una suspensión sin una suscripción vencida continúa bloqueando el login. |
| Consulta del recibo | Solo `COMPANY_ADMIN` consulta `GET /billing/status`. Para empresas `SUSPENDED`, `TenantGuard` permite únicamente ese `GET`; el resto de rutas de tenant conserva el bloqueo. |
| Importe | Se calcula desde el precio vigente del `Plan` para el ciclo de la suscripción. El ciclo y fecha de vencimiento provienen de `Subscription`. Una solicitud ya enviada muestra el importe snapshot guardado en `CheckoutRequest`. |
| Inicio de checkout | La URL incluye `plan`, `renewal=true` y `cycle`. El frontend envía `planCode`, `paymentMethod`, `billingCycle` e `isRenewal`; el controlador preserva el DTO y obtiene `companyId` del JWT, no del formulario. Solo `COMPANY_ADMIN` puede crear la solicitud o subir el comprobante. |
| Validación de renovación | `CheckoutRequestsService` exige una suscripción de la misma empresa y plan. Acepta estados vencidos/cancelados o vencimiento dentro de los cinco días. La solicitud se clasifica `SUBSCRIPTION_RENEWAL`, separada de la primera compra. |
| Envío del comprobante | Se almacena la imagen y la fecha del pago, se cambia la solicitud de `DRAFT` a `SUBMITTED` y se encola el evento para revisión y notificación. La solicitud requiere sesión autenticada. |
| Aprobación | El superadministrador revisa la solicitud. La aprobación reactiva la empresa y registra la renovación según el ciclo aprobado; el rechazo conserva el motivo para que se pueda corregir y reenviar. |

Los precios del plan siguen siendo configuración editable del superadministrador. El recibo vencido muestra el precio configurado vigente; solicitudes enviadas y pagos aprobados conservan sus importes históricos.

## Cambios aplicados

- El login muestra un aviso rojo para cuentas suspendidas por mora y un enlace breve: **Pagar recibo**. Las credenciales se verifican y se habilita una sesión solo si la suscripción está `PAST_DUE` o `EXPIRED`, permitiendo continuar al área de recuperación. Una suspensión que no corresponde a una suscripción vencida sigue bloqueando el login.
- `/account-suspended` carga el estado de facturación y muestra un recibo interno con plan, ciclo, importe, vencimiento y situación de revisión. Si el usuario no es administrador de la empresa, se le indica que solicite el pago al administrador.
- La sesión suspendida tiene una allowlist privada: lectura de `/auth/me`, `GET /billing/status` y cierre de sesión. `SuspendedAccountGuard` rechaza las demás rutas privadas. Las rutas públicas de checkout siguen requiriendo una sesión válida para renovar, y el servicio vincula la solicitud al `companyId` autenticado.
- El checkout distingue el envío de renovación, confirma que la cuenta queda pendiente de aprobación, indica que se notificará al usuario y ofrece volver al login.
- Se conserva el recorrido diferenciado entre primera compra y renovación. Las migraciones de base de datos no cambian en esta fase.

## Verificación esperada

1. Una cuenta `ACTIVE` inicia sesión y sigue entrando al dashboard normal.
2. Una cuenta con empresa `SUSPENDED` y suscripción `PAST_DUE` inicia sesión, ve el aviso rojo y puede abrir **Pagar recibo**.
3. La página suspendida muestra el importe del ciclo actual y el vencimiento obtenido del backend.
4. El checkout envía ciclo, plan e indicador de renovación con la sesión de la empresa; un usuario sin sesión no puede crear una renovación anónima.
5. Al enviar el comprobante, la solicitud aparece para el superadministrador y queda pendiente; la pantalla confirma la revisión, la notificación y el retorno al login.
6. Una vez aprobado, el siguiente inicio de sesión reconoce el estado reactivado y permite volver al sistema.

