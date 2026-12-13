"use client";

interface CheckoutRedirectButtonProps {
  href: string;
  label?: string;
}

export function CheckoutRedirectButton({
  href,
  label = "Ir al checkout y pagar",
}: CheckoutRedirectButtonProps) {
  return (
    <button
      type="button"
      onClick={() => window.location.assign(href)}
      className="flex w-full items-center justify-center rounded-full bg-white px-6 py-3 text-sm font-semibold text-black transition hover:bg-white/90"
    >
      {label}
    </button>
  );
}
