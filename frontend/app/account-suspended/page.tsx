import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { Card } from "@/components/ui/card";
import { getServerSession } from "@/lib/session";

export default async function AccountSuspendedPage() {
  const session = await getServerSession();
  const planCode = session?.user?.planCode;
  const checkoutHref = planCode && planCode !== "FREE"
    ? `/checkout?plan=${encodeURIComponent(planCode)}&renewal=true`
    : "/checkout?renewal=true";

  return (
    <main className="flex min-h-screen items-center justify-center bg-black px-4">
      <Card className="w-full max-w-md rounded-3xl bg-white/5 backdrop-blur-xl border border-white/10 p-8 text-center shadow-2xl shadow-black/50">
        <div className="mx-auto flex size-16 items-center justify-center rounded-2xl bg-amber-500/20">
          <ShieldAlert className="size-8 text-amber-400" />
        </div>

        <h1 className="mt-6 font-display text-2xl text-white">
          Cuenta suspendida
        </h1>
        <p className="mt-3 text-sm leading-7 text-white/50">
          Tu cuenta ha sido suspendida por falta de pago. Envía el comprobante
          de renovación en checkout y espera la aprobación del superadministrador
          para recuperar el acceso.
        </p>

        <div className="mt-8 space-y-3">
          <Link
            href={checkoutHref}
            className="flex w-full items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-black transition hover:bg-white/90"
          >
            Ir al checkout y pagar
          </Link>
          <p className="text-xs text-white/40">
            Cuando el superadministrador apruebe el pago, podrás volver a iniciar
            sesión.
          </p>
        </div>
      </Card>
    </main>
  );
}
