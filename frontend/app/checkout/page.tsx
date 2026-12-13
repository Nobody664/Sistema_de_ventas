"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useState, useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import {
  Check,
  Loader2,
  Smartphone,
  Building2,
  Upload,
  Home,
  ArrowLeft,
  CreditCard,
  Lock,
  Eye,
  EyeOff,
  User,
  Building,
  Mail,
  MapPin,
  Phone,
} from "lucide-react";
import { apiFetch, getAccessToken } from "@/lib/api";
import { compressImage } from "@/lib/image-compression";
import { useAuthStore } from "@/stores/auth.store";
import type { Plan } from "@/types/generated";

interface PaymentSettings {
  provider: string;
  isEnabled: boolean;
  qrImageBase64?: string;
  accountNumber?: string;
  accountName?: string;
  instructions?: string;
}

const paymentMethods = [
  { id: "YAPE", name: "Yape", icon: Smartphone, color: "bg-green-500" },
  { id: "PLIN", name: "Plin", icon: Smartphone, color: "bg-blue-500" },
  {
    id: "TRANSFER",
    name: "Transferencia",
    icon: Building2,
    color: "bg-gray-500",
  },
];

function CheckoutContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore((state) => state.isLoading);
  const accessToken = getAccessToken();

  const isAuthenticated = !!user?.companyId;
  const requestedPlanCode = searchParams.get("plan");
  const planCode = requestedPlanCode || "START";
  const isUpgrade = searchParams.get("upgrade") === "true";
  const isRenewal = searchParams.get("renewal") === "true";
  const requestedCycle = searchParams.get("cycle") ?? searchParams.get("billingCycle");
  const isExpiredFreeTrial =
    isAuthenticated && user?.companyStatus === "INACTIVE" && user.planCode === "FREE";
  const renewalUrl = requestedPlanCode
    ? `/checkout?plan=${encodeURIComponent(requestedPlanCode)}&renewal=true&cycle=${requestedCycle === "YEARLY" ? "YEARLY" : "MONTHLY"}`
    : "/payments";
  const [billingCycle, setBillingCycle] = useState<"MONTHLY" | "YEARLY">(
    requestedCycle === "YEARLY" ? "YEARLY" : "MONTHLY",
  );
  const [plans, setPlans] = useState<Plan[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState<string | null>(null);
  const plan = plans.find(
    (availablePlan) =>
      availablePlan.code === planCode && availablePlan.isActive,
  );
  const isPaidPlan = plan?.code !== "FREE";
  const planPrice = plan
    ? Number(billingCycle === "YEARLY" ? plan.priceYearly : plan.priceMonthly)
    : 0;
  const pricePeriod = billingCycle === "YEARLY" ? "año" : "mes";

  const [step, setStep] = useState<"summary" | "payment" | "success">(
    "summary",
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings[]>([]);
  const [selectedPayment, setSelectedPayment] = useState<string>("");
  const [enabledPayments, setEnabledPayments] = useState<string[]>([]);

  const [proofImage, setProofImage] = useState<string | null>(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [fullName, setFullName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [taxId, setTaxId] = useState("");
  const [legalName, setLegalName] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");

  useEffect(() => {
    fetchPaymentSettings();
  }, []);

  useEffect(() => {
    let isMounted = true;

    apiFetch<Plan[]>("/plans")
      .then((data) => {
        if (isMounted) setPlans(data);
      })
      .catch(() => {
        if (isMounted)
          setPlansError("No se pudieron cargar los precios del plan.");
      })
      .finally(() => {
        if (isMounted) setPlansLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const fetchPaymentSettings = async () => {
    try {
      const data = await apiFetch<PaymentSettings[]>("/payment-settings");
      setPaymentSettings(data || []);
      const enabled = (data || [])
        .filter((p: PaymentSettings) => p.isEnabled)
        .map((p: PaymentSettings) => p.provider);
      setEnabledPayments(enabled);
      if (enabled.length > 0) {
        setSelectedPayment(enabled[0]);
      }
    } catch (err) {
      console.error("Error fetching payment settings:", err);
    }
  };

  const getPaymentSettings = (provider: string) => {
    return paymentSettings.find((p) => p.provider === provider);
  };

  const handleContinueToPayment = async () => {
    if (!selectedPayment) {
      setError("Selecciona un método de pago");
      return;
    }

    if (isPaidPlan && (!isAuthenticated || !isRenewal)) {
      if (!/^\d{11}$/.test(taxId.trim())) {
        setError("Ingresa el RUC de tu empresa (11 dígitos)");
        return;
      }
      if (legalName.trim().length < 3) {
        setError("Ingresa la Razón Social de tu empresa");
        return;
      }
      if (address.trim().length < 10) {
        setError("Ingresa la dirección completa de tu empresa");
        return;
      }
      if (!phone.trim()) {
        setError("Ingresa un teléfono de contacto");
        return;
      }
    }

    setError(null);
    setStep("payment");
  };

  const handleImageUpload = async (file: File) => {
    try {
      const compressed = await compressImage(file);
      setProofImage(compressed);
    } catch {
      setError("Error al procesar la imagen");
    }
  };

  const handleSubmitPayment = async () => {
    if (!proofImage) {
      setError("Sube el comprobante de pago");
      return;
    }

    setUploadingProof(true);
    setError(null);

    try {
      const body: Record<string, unknown> = {
        planCode,
        paymentMethod: selectedPayment,
        billingCycle,
        isRenewal,
      };
      if (!isAuthenticated) {
        body.fullName = fullName;
        body.companyName = companyName;
        body.email = email;
        body.password = password;
      }
      if (isPaidPlan && (!isAuthenticated || !isRenewal)) {
        body.taxId = taxId.trim();
        body.legalName = legalName.trim();
        body.address = address.trim();
        body.phone = phone.trim();
        if (isAuthenticated) body.email = user?.email;
      }

      const response = await apiFetch<{ requestId: string; status: string }>(
        "/payments/checkout/requests",
        {
          method: "POST",
          token: accessToken,
          body: JSON.stringify(body),
        },
      );

      if (response.status === "SUBMITTED") {
        setStep("success");
        return;
      }

      const proofBody: Record<string, unknown> = {
        imageBase64: proofImage,
      };

      await apiFetch(
        `/payments/checkout/requests/${response.requestId}/proof`,
        {
          method: "POST",
          token: accessToken,
          body: JSON.stringify(proofBody),
        },
      );

      setStep("success");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al procesar el pago",
      );
    } finally {
      setUploadingProof(false);
    }
  };

  if (isLoading) {
    return (
      <main className="container flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-foreground/40" />
      </main>
    );
  }

  if (isRenewal && isAuthenticated && !requestedPlanCode) {
    return (
      <main className="container py-14">
        <div className="mx-auto max-w-md rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center">
          <h1 className="font-display text-2xl text-amber-950">
            Revisa tu recibo de renovación
          </h1>
          <p className="mt-3 text-sm text-amber-900">
            Desde la página de pagos encontrarás el plan de tu empresa y el
            importe configurado actualmente.
          </p>
          <Button className="mt-6" onClick={() => router.push("/payments")}>
            Ir a mis pagos
          </Button>
        </div>
      </main>
    );
  }

  if (plansLoading) {
    return (
      <main className="container flex h-[60vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-foreground/40" />
      </main>
    );
  }

  if (plansError || !plan) {
    return (
      <main className="container py-14">
        <div className="mx-auto max-w-md text-center">
          <h1 className="font-display text-3xl">No se pudo cargar el plan</h1>
          <p className="mt-3 text-foreground/70">
            {plansError || "El plan solicitado no existe o está inactivo."}
          </p>
          <Button className="mt-6" onClick={() => router.push("/pricing")}>
            Volver a planes
          </Button>
        </div>
      </main>
    );
  }

  if (isRenewal && !isAuthenticated) {
    return (
      <main className="container py-14">
        <div className="mx-auto max-w-md rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center">
          <h1 className="font-display text-2xl text-amber-950">
            Inicia sesión para pagar tu renovación
          </h1>
          <p className="mt-3 text-sm text-amber-900">
            El pago debe asociarse a la cuenta de la empresa para que el superadministrador pueda revisarlo y reactivarla.
          </p>
          <Button
            className="mt-6"
            onClick={() => router.push(`/sign-in?redirect=${encodeURIComponent(renewalUrl)}`)}
          >
            Ir a iniciar sesión
          </Button>
        </div>
      </main>
    );
  }

  if (step === "success") {
    return (
      <main className="container py-14">
        <div className="mx-auto max-w-md text-center">
          <div className="mx-auto mb-6 flex size-20 items-center justify-center rounded-full bg-green-100">
            <Check className="size-10 text-green-600" />
          </div>
          <h1 className="font-display text-3xl">
            {isRenewal ? "Comprobante enviado" : "Solicitud recibida"}
          </h1>
          <p className="mt-3 text-foreground/70">
            {isRenewal ? (
              <>
                El superadministrador revisará el pago de renovación del plan{" "}
                <strong>{plan.name}</strong> y reactivará la cuenta al aprobarlo.
              </>
            ) : (
              <>
                Tu solicitud de primera compra para el plan <strong>{plan.name}</strong> fue recibida. El superadministrador revisará el comprobante para activar la cuenta.
              </>
            )}
          </p>
          {(isRenewal || isExpiredFreeTrial) && (
            <p className="mt-4 text-sm text-foreground/70">
              La cuenta quedará pendiente de aprobación. Te avisaremos cuando el
              administrador resuelva la solicitud.
            </p>
          )}
          <div className="mt-8 rounded-2xl border border-blue-200 bg-blue-50 p-4 text-left">
            <p className="text-sm font-medium text-blue-900">
              La renovación no es automática. El plan empieza un período nuevo cuando el superadministrador aprueba el pago.
            </p>
          </div>
          <div className="mt-6">
            <Button onClick={() => router.push(isRenewal || isExpiredFreeTrial ? "/sign-in" : "/dashboard")} className="gap-2">
              <Home className="h-4 w-4" />
              {isRenewal || isExpiredFreeTrial ? "Volver a iniciar sesión" : "Volver al inicio"}
            </Button>
          </div>
        </div>
      </main>
    );
  }
  if (step === "payment") {
    const currentPaymentSettings = selectedPayment
      ? getPaymentSettings(selectedPayment)
      : null;

    return (
      <main className="container py-14">
        <div className="mx-auto max-w-lg">
          <button
            onClick={() => setStep("summary")}
            className="mb-4 flex items-center text-sm text-foreground/60 hover:text-foreground"
          >
            <ArrowLeft className="mr-1 h-4 w-4" />
            Volver
          </button>

          <h1 className="font-display text-3xl">Completa tu pago</h1>
          <p className="mt-2 text-foreground/60">
            Plan <strong>{plan.name}</strong> - S/ {planPrice.toFixed(2)}/
            {pricePeriod}
          </p>

          <div className="mt-8 space-y-6">
            {currentPaymentSettings && (
              <Card className="rounded-2xl bg-white p-6">
                <h3 className="font-display text-lg mb-4 flex items-center gap-2">
                  <Smartphone className="h-5 w-5" />
                  Datos de pago - {selectedPayment}
                </h3>

                {currentPaymentSettings.qrImageBase64 && (
                  <div className="mb-4">
                    <p className="text-sm text-foreground/60 mb-2">
                      Escanea el código QR:
                    </p>
                    <div className="flex justify-center">
                      <img
                        src={currentPaymentSettings.qrImageBase64}
                        alt="QR Code"
                        className="w-48 h-48 object-contain border rounded-xl"
                      />
                    </div>
                  </div>
                )}

                {currentPaymentSettings.accountNumber && (
                  <div className="space-y-2 text-sm">
                    <p>
                      <strong>Número:</strong>{" "}
                      {currentPaymentSettings.accountNumber}
                    </p>
                    {currentPaymentSettings.accountName && (
                      <p>
                        <strong>Titular:</strong>{" "}
                        {currentPaymentSettings.accountName}
                      </p>
                    )}
                  </div>
                )}

                {currentPaymentSettings.instructions && (
                  <div className="mt-4 p-3 bg-foreground/5 rounded-lg">
                    <p className="text-sm">
                      {currentPaymentSettings.instructions}
                    </p>
                  </div>
                )}

                <div className="mt-4 p-3 bg-violet-50 rounded-lg">
                  <p className="text-sm text-violet-700">
                    <strong>Monto a pagar:</strong> S/ {planPrice.toFixed(2)}
                  </p>
                </div>
              </Card>
            )}

            <Card className="rounded-2xl bg-white p-6">
              <h3 className="font-display text-lg mb-4 flex items-center gap-2">
                <Upload className="h-5 w-5" />
                Subir comprobante de pago
              </h3>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="proof-image">
                    Captura de pantalla o foto del comprobante
                  </Label>
                  <div className="mt-2">
                    <input
                      id="proof-image"
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      ref={fileInputRef}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleImageUpload(file);
                      }}
                    />

                    {proofImage ? (
                      <div className="space-y-3">
                        <img
                          src={proofImage}
                          alt="Comprobante"
                          className="w-full max-h-64 object-contain border rounded-xl"
                        />
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => {
                            setProofImage(null);
                            if (fileInputRef.current)
                              fileInputRef.current.value = "";
                          }}
                        >
                          Cambiar imagen
                        </Button>
                      </div>
                    ) : (
                      <label
                        htmlFor="proof-image"
                        className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-foreground/20 rounded-xl cursor-pointer hover:bg-foreground/5 transition"
                      >
                        <Upload className="w-8 h-8 text-foreground/40" />
                        <span className="mt-2 text-sm text-foreground/60">
                          Haz clic para subir
                        </span>
                      </label>
                    )}
                  </div>
                </div>

                {error && (
                  <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                    {error}
                  </div>
                )}

                <Button
                  className="w-full"
                  onClick={handleSubmitPayment}
                  disabled={uploadingProof || !proofImage}
                >
                  {uploadingProof ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Procesando...
                    </>
                  ) : (
                    <>
                      <Lock className="mr-2 h-4 w-4" />
                      {isRenewal
                        ? "Enviar comprobante para revisión"
                        : "Actualizar cuenta"}
                    </>
                  )}
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="container py-14">
      <div className="mx-auto max-w-md">
        <h1 className="font-display text-4xl md:text-5xl">
          {isRenewal
            ? "Pagar renovación"
            : isUpgrade
              ? "Mejorar plan"
              : "Crear cuenta"}
        </h1>
        <p className="mt-2 text-foreground/60">
          {isRenewal
            ? `Renovación manual del plan ${plan.name} - S/ ${planPrice.toFixed(2)}/${pricePeriod}`
            : isUpgrade
            ? `Upgrade al plan ${plan.name} - S/ ${planPrice.toFixed(2)}/${pricePeriod}`
            : `Seleccionaste el plan ${plan.name} - S/ ${planPrice.toFixed(2)}/${pricePeriod}`}
        </p>

        <Card className="mt-8 rounded-[34px] bg-white/85 p-6 sm:p-8">
          <div className="mb-6 rounded-2xl border border-foreground/10 bg-card p-4">
            <p className="text-sm font-semibold">Frecuencia de pago</p>
            <div className="mt-3 grid grid-cols-2 gap-2" role="group" aria-label="Frecuencia de pago">
              {(["MONTHLY", "YEARLY"] as const).map((cycle) => (
                <button
                  key={cycle}
                  type="button"
                  aria-pressed={billingCycle === cycle}
                  onClick={() => setBillingCycle(cycle)}
                  className={`min-h-11 rounded-xl border px-3 py-2 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${billingCycle === cycle ? "border-foreground bg-foreground text-background" : "border-foreground/15 hover:bg-foreground/5"}`}
                >
                  {cycle === "MONTHLY" ? "30 días" : "12 meses"}
                  <span className="mt-1 block text-xs opacity-80">
                    S/ {Number(cycle === "YEARLY" ? plan.priceYearly : plan.priceMonthly).toFixed(2)}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {isRenewal && (
            <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Renovación manual: se enviará el comprobante al superadministrador. La cuenta se activará cuando el pago sea aprobado.
            </div>
          )}

          {isAuthenticated && (isRenewal || !isPaidPlan) ? (
            <div className="mb-6 rounded-xl bg-green-50 p-4">
              <div className="flex items-center gap-2">
                <Check className="h-5 w-5 text-green-600" />
                <div>
                  <p className="font-medium text-green-800">
                    Cuenta verificada
                  </p>
                  <p className="text-sm text-green-600">
                    Plan actual: {user?.planCode || "Trial"}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="mb-6 space-y-4">
              <h3 className="font-display text-lg">
                {isAuthenticated ? "Datos para activar tu plan" : "Tus datos"}
              </h3>
              {!isAuthenticated && (
                <div className="space-y-3">
                <div>
                  <Label htmlFor="fullName">Nombre completo</Label>
                  <div className="relative mt-1">
                    <User className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/40" />
                    <Input
                      id="fullName"
                      type="text"
                      placeholder="Tu nombre"
                      className="pl-9"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="companyName">Nombre de empresa</Label>
                  <div className="relative mt-1">
                    <Building className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/40" />
                    <Input
                      id="companyName"
                      type="text"
                      placeholder="Nombre de tu empresa"
                      className="pl-9"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="email">Correo electrónico</Label>
                  <div className="relative mt-1">
                    <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/40" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="correo@ejemplo.com"
                      className="pl-9"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="password">Contraseña</Label>
                  <div className="relative mt-1">
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="Mín. 8 caracteres"
                      className="pl-9 pr-9"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <Lock className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/40" />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-foreground/40 hover:text-foreground"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
                </div>
              )}

              {isPaidPlan && (
                <div className="space-y-3">
                  <div>
                    <h4 className="font-display text-lg">
                      Datos de tu empresa
                    </h4>
                    <p className="text-xs text-foreground/60">
                      Necesarios para contratar un plan de pago
                    </p>
                  </div>
                  <div>
                    <Label htmlFor="taxId">RUC (11 dígitos)</Label>
                    <div className="relative mt-1">
                      <Building2 className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/40" />
                      <Input
                        id="taxId"
                        type="text"
                        inputMode="numeric"
                        placeholder="20123456789"
                        maxLength={11}
                        className="pl-9"
                        value={taxId}
                        onChange={(e) =>
                          setTaxId(e.target.value.replace(/\D/g, ""))
                        }
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="legalName">Razón Social</Label>
                    <div className="relative mt-1">
                      <Building className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/40" />
                      <Input
                        id="legalName"
                        type="text"
                        placeholder="Razón social de tu empresa"
                        className="pl-9"
                        value={legalName}
                        onChange={(e) => setLegalName(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="address">Dirección</Label>
                    <div className="relative mt-1">
                      <MapPin className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/40" />
                      <Input
                        id="address"
                        type="text"
                        placeholder="Av., Jr., Calle ..."
                        className="pl-9"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="phone">Teléfono</Label>
                    <div className="relative mt-1">
                      <Phone className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-foreground/40" />
                      <Input
                        id="phone"
                        type="tel"
                        placeholder="987654321"
                        className="pl-9"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-4">
            <div className="rounded-xl bg-violet-50 p-4">
              <p className="text-sm text-violet-800">
                <strong>Resumen del plan:</strong>
              </p>
              <ul className="mt-2 space-y-1 text-sm text-violet-700">
                <li>• Plan: {plan.name}</li>
                <li>
                  • Precio: S/ {planPrice.toFixed(2)}/{pricePeriod}
                </li>
                <li>
                  • Facturación:{" "}
                  {billingCycle === "YEARLY" ? "Anual" : "Mensual"}
                </li>
              </ul>
            </div>

            <div>
              <Label className="mb-3 block">Método de pago</Label>
              <div className="grid grid-cols-3 gap-2 sm:gap-3">
                {paymentMethods.map((method) => {
                  const Icon = method.icon;
                  const isEnabled = enabledPayments.includes(method.id);
                  const isSelected = selectedPayment === method.id;

                  return (
                    <button
                      key={method.id}
                      type="button"
                      disabled={!isEnabled}
                      onClick={() => setSelectedPayment(method.id)}
                      className={`
                        flex flex-col items-center justify-center rounded-xl border-2 p-3 transition sm:p-4
                        ${
                          isSelected
                            ? "border-violet-500 bg-violet-50"
                            : isEnabled
                              ? "border-foreground/10 hover:border-foreground/30"
                              : "border-foreground/5 bg-gray-50 opacity-50 cursor-not-allowed"
                        }
                      `}
                    >
                      <div className={`rounded-full p-2 ${method.color}`}>
                        <Icon className="h-5 w-5 text-white" />
                      </div>
                      <span className="mt-2 text-xs font-medium sm:text-sm">
                        {method.name}
                      </span>
                      {!isEnabled && (
                        <span className="text-xs text-red-500 mt-1">
                          No disponible
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">
                {error}
              </div>
            )}

            <Button
              type="button"
              onClick={handleContinueToPayment}
              disabled={loading || !selectedPayment}
              className="w-full rounded-xl py-4"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Procesando...
                </>
              ) : (
                <>
                  <CreditCard className="mr-2 h-4 w-4" />
                  Continuar con el pago
                </>
              )}
            </Button>
          </div>

          <p className="mt-4 text-center text-xs text-foreground/50">
            <Lock className="mr-1 inline h-3 w-3" />
            Tus datos están seguros
          </p>
        </Card>
      </div>
    </main>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <main className="container flex h-[60vh] items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-foreground/40" />
        </main>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
