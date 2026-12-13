import { BillingCycle } from "@prisma/client";

export function subscriptionEndDate(start: Date, cycle: BillingCycle): Date {
  if (cycle === "MONTHLY") {
    return new Date(start.getTime() + 30 * 24 * 60 * 60 * 1000);
  }

  const end = new Date(start);
  const day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + 12);
  const lastDay = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0),
  ).getUTCDate();
  end.setUTCDate(Math.min(day, lastDay));
  return end;
}
