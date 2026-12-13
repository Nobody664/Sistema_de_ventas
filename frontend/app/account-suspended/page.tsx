import { AlertCircle, CalendarDays, Clock3, ReceiptText } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { CheckoutRedirectButton } from "@/components/payments/checkout-redirect-button";
import { getServerSession } from "@/lib/session";
import { serverApiFetch } from "@/lib/server-api";
import type { BillingStatus } from "@/types/billing";

function formatDate(value: string | null): string {
  if (!value) return "No disponible";
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "long",
    timeZone: "America/Lima",
  }).format(new Date(value));
}

export default async function AccountSuspendedPage() {
  const session = await getServerSession();
  if (!session?.user) redirect("/sign-in");

  const isCompanyAdmin = session.user.roles.includes("COMPANY_ADMIN");
  const billingStatus = isCompanyAdmin
    ? await serverApiFetch<BillingStatus | null>(
        "/billing/status",
        session.accessToken,
        { allowEmpty: true },
      )
    : null;
  const subscription = billingStatus?.subscription;
  const billingCycle =
    subscription?.billingCycle === "YEARLY" ? "YEARLY" : "MONTHLY";
  const configuredAmount = subscription
    ? Number(
        billingCycle === "YEARLY"
          ? subscription.plan.priceYearly
          : subscription.plan.priceMonthly,
      )
    : null;
  const renewalSubmitted =
    billingStatus?.renewalRequest?.status === "SUBMITTED";
  const receiptAmount = renewalSubmitted
    ? Number(billingStatus?.renewalRequest?.amount)
    : billingStatus?.currentPending
      ? Number(billingStatus.currentPending.amount)
      : configuredAmount;
  const checkoutHref = subscription
    ? `/checkout?plan=${encodeURIComponent(subscription.plan.code)}&renewal=true&cycle=${billingCycle}`
    : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-4 py-10">
      <Card className="w-full max-w-xl rounded-3xl border border-white/10 bg-white/5 p-7 text-center shadow-2xl shadow-black/50 backdrop-blur-xl sm:p-9">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-red-500/15">
          <AlertCircle className="size-8 text-red-400" />
        </div>

        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.18em] text-red-300">
          Acceso suspendido
        </p>
        <h1 className="mt-2 font-display text-3xl text-white">
          Tu suscripción está vencida
        </h1>
        <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-white/60">
          Revisa el recibo y envía el comprobante del plan. El superadministrador
          verificará el pago antes de reactivar la cuenta.
        </p>

        {subscription && subscription.plan.code !== "FREE" && (
          <section className="mt-7 overflow-hidden rounded-2xl border border-white/15 bg-[#f8f5ee] text-left text-[#211f1b]">
            <div className="flex items-center justify-between border-b border-black/10 px-5 py-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#68635a]">
                  Boleta interna de suscripción
                </p>
                <h2 className="mt-1 font-display text-xl">{subscription.plan.name}</h2>
              </div>
              <ReceiptText className="size-6 text-[#716b60]" />
            </div>

            <div className="grid gap-4 px-5 py-4 sm:grid-cols-3">
              <div>
                <p className="text-xs text-[#716b60]">Inicio del período</p>
                <p className="mt-1 text-sm font-medium">
                  {formatDate(subscription.startDate)}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#716b60]">Período contratado</p>
                <p className="mt-1 text-sm font-medium">
                  {billingCycle === "YEARLY" ? "12 meses" : "30 días"}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#716b60]">Vencimiento</p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium">
                  <CalendarDays className="size-4" />
                  {formatDate(subscription.endDate)}
                </p>
              </div>
            </div>

            <div className="flex items-end justify-between border-t border-dashed border-black/20 px-5 py-4">
              <div>
                <p className="text-xs text-[#716b60]">Renovación manual</p>
                <p className="mt-1 text-xs text-[#716b60]">
                  Se activa tras la aprobación del pago
                </p>
              </div>
              <p className="font-display text-2xl font-semibold">
                S/ {(receiptAmount ?? 0).toFixed(2)}
              </p>
            </div>
          </section>
        )}

        {isCompanyAdmin && !subscription && (
          <p className="mt-6 rounded-xl border border-amber-400/20 bg-amber-400/10 p-4 text-sm text-amber-100">
            No encontramos una suscripción con recibo pendiente para esta
            empresa. Contacta al superadministrador para revisar el estado de la
            cuenta.
          </p>
        )}

        {renewalSubmitted ? (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-400/20 bg-amber-400/10 p-4 text-left text-sm text-amber-100">
            <Clock3 className="mt-0.5 size-5 shrink-0" />
            <div>
              <p className="font-semibold">Comprobante enviado</p>
              <p className="mt-1 text-amber-100/75">
                El superadministrador está revisando tu pago. Te avisaremos al
                correo cuando se resuelva.
              </p>
            </div>
          </div>
        ) : billingStatus?.renewalRequest?.status === "REJECTED" ? (
          <div className="mt-5 rounded-xl border border-red-400/20 bg-red-400/10 p-4 text-left text-sm text-red-100">
            <p className="font-semibold">El comprobante fue rechazado</p>
            {billingStatus.renewalRequest.reviewNotes && (
              <p className="mt-1 text-red-100/75">
                {billingStatus.renewalRequest.reviewNotes}
              </p>
            )}
          </div>
        ) : null}

        {!isCompanyAdmin && (
          <p className="mt-6 text-sm text-white/60">
            Pide al administrador de tu empresa que gestione el pago del recibo.
          </p>
        )}

        {isCompanyAdmin && checkoutHref && !renewalSubmitted && (
          <div className="mt-6">
            <CheckoutRedirectButton href={checkoutHref} label="Pagar recibo" />
          </div>
        )}

        {renewalSubmitted && (
          <Link
            href="/sign-in"
            className="mt-6 inline-flex text-sm font-medium text-white/60 underline underline-offset-4 transition hover:text-white"
          >
            Volver a iniciar sesión
          </Link>
        )}
      </Card>
    </main>
  );
}
