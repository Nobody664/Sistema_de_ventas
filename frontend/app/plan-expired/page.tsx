import { AlertCircle, ArrowRight } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "@/components/ui/card";
import { getServerSession } from "@/lib/session";
import { serverApiFetch } from "@/lib/server-api";
import type { BillingStatus } from "@/types/billing";

export default async function PlanExpiredPage() {
  const session = await getServerSession();
  if (!session?.user) redirect("/sign-in");

  const billingStatus = session.user.roles.includes("COMPANY_ADMIN")
    ? await serverApiFetch<BillingStatus>(
        "/billing/status",
        session.accessToken,
        { allowEmpty: true },
      )
    : null;
  const subscription = billingStatus?.subscription;
  const canRenewSubscription =
    subscription !== undefined && subscription.plan.code !== "FREE";
  const checkoutHref = canRenewSubscription && subscription
    ? `/checkout?plan=${encodeURIComponent(subscription.plan.code)}&renewal=true&cycle=${subscription.billingCycle}`
    : "/pricing";

  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-4">
      <Card className="w-full max-w-md rounded-3xl bg-white/5 backdrop-blur-xl border border-white/10 p-8 text-center shadow-2xl shadow-black/50">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-red-500/20">
          <AlertCircle className="size-8 text-red-400" />
        </div>

        <h1 className="mt-6 font-display text-2xl text-white">
          {canRenewSubscription ? "Tu plan ha vencido" : "Tu período de acceso terminó"}
        </h1>
        <p className="mt-3 text-sm leading-7 text-white/50">
          {canRenewSubscription && subscription
            ? `El período de tu plan ${subscription.plan.name} terminó. La renovación es manual: envía el pago desde checkout y el superadministrador revisará el comprobante para reactivar tu cuenta.`
            : "Tu período de acceso terminó. Consulta los planes disponibles para continuar usando el sistema."}
        </p>

        <div className="mt-8 space-y-3">
          <Link
            href={checkoutHref}
            className="flex w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-black transition hover:bg-white/90"
          >
            {canRenewSubscription ? "Pagar recibo en checkout" : "Ver planes disponibles"}
            <ArrowRight className="size-4" />
          </Link>

          <Link
            href="/sign-in"
            className="block text-sm text-white/40 transition hover:text-white/60"
          >
            Volver a iniciar sesión
          </Link>
        </div>
      </Card>
    </main>
  );
}
