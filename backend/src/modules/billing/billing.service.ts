import { Injectable, Logger } from "@nestjs/common";
import { Cron, CronExpression } from "@nestjs/schedule";
import { PrismaService } from "@/database/prisma/prisma.service";
import { NotificationsService } from "@/modules/notifications/notifications.service";
import { EmailService } from "@/modules/email/email.service";
import {
  NotificationType,
  NotificationChannel,
} from "@/modules/notifications/notifications.service";

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly emailService: EmailService,
  ) {}

  @Cron(CronExpression.EVERY_DAY_AT_6AM)
  async processBillingCycle() {
    this.logger.log("Running billing cycle...");
    const results = {
      pendingPaymentsCreated: 0,
      markedPastDue: 0,
      suspended: 0,
      expiredTrials: 0,
      trialRemindersSent: 0,
    };

    results.pendingPaymentsCreated = await this.createPendingPayments();
    results.markedPastDue = await this.markPastDue();
    results.suspended = await this.suspendOverdue();
    results.expiredTrials = await this.processExpiredTrials();
    results.trialRemindersSent = await this.notifyExpiringTrials();

    this.logger.log(`Billing cycle complete: ${JSON.stringify(results)}`);
    return results;
  }

  private async createPendingPayments(): Promise<number> {
    const now = new Date();
    const fiveDaysFromNow = new Date(now.getTime() + 5 * 24 * 60 * 60 * 1000);

    const expiringSubscriptions = await this.prisma.subscription.findMany({
      where: {
        status: "ACTIVE",
        endDate: { lte: fiveDaysFromNow, gte: now },
      },
      include: {
        plan: true,
        company: {
          include: {
            memberships: {
              where: { role: "COMPANY_ADMIN" },
              include: { user: true },
            },
          },
        },
      },
    });

    let count = 0;
    for (const sub of expiringSubscriptions) {
      const existingPending = await this.prisma.payment.findFirst({
        where: {
          subscriptionId: sub.id,
          status: "PENDING",
        },
      });
      if (existingPending) continue;

      const amount =
        sub.billingCycle === "YEARLY"
          ? sub.plan.priceYearly
          : sub.plan.priceMonthly;
      const amountLabel = amount.toString();

      await this.prisma.payment.create({
        data: {
          subscriptionId: sub.id,
          amount,
          currency: "PEN",
          status: "PENDING",
          provider: sub.provider,
          providerPayload: {
            kind: "BILLING_RENEWAL",
            planId: sub.planId,
            billingCycle: sub.billingCycle,
          },
        },
      });

      const admin = sub.company.memberships[0]?.user;
      if (admin) {
        const daysLeft = Math.ceil(
          (sub.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
        );
        await this.notificationsService.create({
          userId: admin.id,
          companyId: sub.companyId,
          type: "PAYMENT" as NotificationType,
          channel: "IN_APP" as NotificationChannel,
          title: "Pago próximo a vencer",
          message: `Tu plan ${sub.plan.name} vence en ${daysLeft} día(s). La renovación es manual: paga S/ ${amountLabel} para solicitar la reactivación.`,
        });

          await this.emailService.sendEmailDirect({
            to: admin.email,
            subject: `Recibo de suscripción - ${sub.company.name}`,
            template: "subscription-invoice" as never,
            data: {
              companyName: sub.company.name,
              planName: sub.plan.name,
              amount: Number(amount).toFixed(2),
              currency: "PEN",
              periodEnd: sub.endDate.toLocaleDateString("es-PE"),
              message: `Tu plan ${sub.plan.name} vence el ${sub.endDate.toLocaleDateString("es-PE")}. La renovación es manual; paga S/ ${amountLabel} para que el superadministrador revise y reactive la cuenta.`,
            },
          });
      }

      count++;
    }

    return count;
  }

  private async markPastDue(): Promise<number> {
    const now = new Date();

    const expired = await this.prisma.subscription.findMany({
      where: {
        status: "ACTIVE",
        endDate: { lt: now },
      },
      include: {
        plan: true,
        company: {
          include: {
            memberships: {
              where: { role: "COMPANY_ADMIN" },
              include: { user: true },
            },
          },
        },
      },
    });

    let count = 0;
    for (const sub of expired) {
      const amountLabel = (
        sub.billingCycle === "YEARLY"
          ? sub.plan.priceYearly
          : sub.plan.priceMonthly
      ).toString();
      await this.prisma.$transaction(async (tx) => {
        await tx.subscription.update({
          where: { id: sub.id },
          data: { status: "PAST_DUE" },
        });
        await tx.company.update({
          where: { id: sub.companyId },
          data: { status: "PAST_DUE" },
        });
      });

      const admin = sub.company.memberships[0]?.user;
      if (admin) {
        await this.notificationsService.create({
          userId: admin.id,
          companyId: sub.companyId,
          type: "PAYMENT" as NotificationType,
          channel: "IN_APP" as NotificationChannel,
          title: "Suscripción vencida",
          message: `Tu suscripción al plan ${sub.plan.name} venció. Paga S/ ${amountLabel} desde checkout para que el superadministrador revise el pago y reactive la cuenta.`,
        });
      }

      count++;
    }

    return count;
  }

  private async suspendOverdue(): Promise<number> {
    const now = new Date();
    const fiveDaysAgo = new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000);

    const overdue = await this.prisma.subscription.findMany({
      where: {
        status: "PAST_DUE",
        endDate: { lt: fiveDaysAgo },
      },
      include: {
        company: {
          include: {
            memberships: {
              where: { role: "COMPANY_ADMIN" },
              include: { user: true },
            },
          },
        },
      },
    });

    let count = 0;
    for (const sub of overdue) {
      await this.prisma.$transaction(async (tx) => {
        await tx.company.update({
          where: { id: sub.companyId },
          data: { status: "SUSPENDED" },
        });
      });

      const admin = sub.company.memberships[0]?.user;
      if (admin) {
        await this.notificationsService.create({
          userId: admin.id,
          companyId: sub.companyId,
          type: "SYSTEM" as NotificationType,
          channel: "IN_APP" as NotificationChannel,
          title: "Cuenta suspendida",
          message:
            "Tu cuenta ha sido suspendida por falta de pago. Contacta a soporte para reactivarla.",
        });
      }

      count++;
    }

    return count;
  }

  private async processExpiredTrials(): Promise<number> {
    const now = new Date();

    const expiredTrials = await this.prisma.subscription.findMany({
      where: {
        status: "TRIALING",
        endDate: { lt: now },
      },
      include: {
        plan: true,
        company: {
          include: {
            memberships: {
              where: { role: "COMPANY_ADMIN" },
              include: { user: true },
            },
          },
        },
      },
    });

    let count = 0;
    for (const sub of expiredTrials) {
      await this.prisma.$transaction(async (tx) => {
        await tx.subscription.update({
          where: { id: sub.id },
          data: { status: "EXPIRED" },
        });
        await tx.company.update({
          where: { id: sub.companyId },
          data: { status: "INACTIVE" },
        });
      });

      const admin = sub.company.memberships[0]?.user;
      if (admin) {
        await this.notificationsService.create({
          userId: admin.id,
          companyId: sub.companyId,
          type: "SYSTEM" as NotificationType,
          channel: "IN_APP" as NotificationChannel,
          title: "Período de prueba expirado",
          message: `Tu período de prueba del plan ${sub.plan.name} ha expirado. Adquiere un plan para continuar usando el sistema.`,
        });

        await this.emailService.sendEmailDirect({
          to: admin.email,
          subject: "Tu período de prueba ha expirado",
          template: "welcome" as never,
          data: {
            companyName: sub.company.name,
            planName: sub.plan.name,
            message: `Tu período de prueba del plan "${sub.plan.name}" ha expirado. Adquiere un plan para continuar usando el sistema.`,
          },
        });
      }

      count++;
    }

    return count;
  }

  private async notifyExpiringTrials(): Promise<number> {
    const now = new Date();
    const threeDaysFromNow = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);

    const expiringTrials = await this.prisma.subscription.findMany({
      where: {
        status: "TRIALING",
        endDate: { gte: now, lte: threeDaysFromNow },
      },
      include: {
        plan: true,
        company: {
          include: {
            memberships: {
              where: { role: "COMPANY_ADMIN" },
              include: { user: true },
            },
          },
        },
      },
    });

    let count = 0;
    for (const sub of expiringTrials) {
      const daysLeft = Math.ceil(
        (sub.endDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24),
      );
      const admin = sub.company.memberships[0]?.user;
      if (!admin) continue;

      if (daysLeft <= 1) {
        await this.notificationsService.create({
          userId: admin.id,
          companyId: sub.companyId,
          type: "TRIAL_EXPIRING_SOON",
          channel: "IN_APP",
          title: "¡Tu prueba gratis vence mañana!",
          message: `Tu plan ${sub.plan.name} expira en menos de 24 horas. Suscríbete a un plan para no perder el acceso.`,
        });

        await this.emailService.sendEmailDirect({
          to: admin.email,
          subject: "Tu prueba gratis vence mañana",
          template: "welcome" as never,
          data: {
            companyName: sub.company.name,
            planName: sub.plan.name,
            message: `Tu plan ${sub.plan.name} expira en menos de 24 horas. Ingresa a tu panel y suscríbete a un plan para continuar.`,
          },
        });
      } else {
        await this.notificationsService.create({
          userId: admin.id,
          companyId: sub.companyId,
          type: "TRIAL_EXPIRING_SOON",
          channel: "IN_APP",
          title: `Tu prueba gratis termina en ${daysLeft} día(s)`,
          message: `Tu plan ${sub.plan.name} expirará el ${sub.endDate.toLocaleDateString("es-PE")}. Suscríbete a un plan para no perder tu información.`,
        });

        await this.emailService.sendEmailDirect({
          to: admin.email,
          subject: `Tu prueba gratis termina en ${daysLeft} día(s)`,
          template: "welcome" as never,
          data: {
            companyName: sub.company.name,
            planName: sub.plan.name,
            message: `Tu plan ${sub.plan.name} expirará el ${sub.endDate.toLocaleDateString("es-PE")}. Ingresa a tu panel y suscríbete a un plan para continuar usando el sistema.`,
          },
        });
      }

      count++;
    }

    return count;
  }

  async getBillingStatus(companyId: string) {
    const subscription = await this.prisma.subscription.findFirst({
      where: { companyId },
      include: {
        plan: true,
        payments: {
          orderBy: { createdAt: "desc" },
          take: 12,
        },
        paymentProofs: {
          orderBy: { createdAt: "desc" },
          take: 12,
          select: { paymentId: true, status: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    if (!subscription) return null;

    const renewalRequest = await this.prisma.checkoutRequest.findFirst({
      where: {
        subscriptionId: subscription.id,
        requestKind: "SUBSCRIPTION_RENEWAL",
        status: { in: ["DRAFT", "SUBMITTED", "REJECTED"] },
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        status: true,
        amount: true,
        billingCycle: true,
        submittedAt: true,
        reviewNotes: true,
      },
    });

    const currentPending = subscription.payments.find(
      (p) => p.status === "PENDING",
    );
    const lastPayment = subscription.payments.find(
      (p) => p.status === "SUCCEEDED",
    );
    const proofFor = (paymentId: string) =>
      subscription.paymentProofs.find((proof) => proof.paymentId === paymentId);
    const pendingProof = currentPending
      ? proofFor(currentPending.id)
      : undefined;

    return {
      subscription: {
        id: subscription.id,
        status: subscription.status,
        plan: subscription.plan,
        startDate: subscription.startDate,
        endDate: subscription.endDate,
        autoRenew: subscription.autoRenew,
        billingCycle: subscription.billingCycle,
      },
      renewalRequest,
      currentPending: currentPending
        ? {
            id: currentPending.id,
            amount:
              subscription.billingCycle === "YEARLY"
                ? subscription.plan.priceYearly.toString()
                : subscription.plan.priceMonthly.toString(),
            dueDate: subscription.endDate?.toISOString() ?? null,
            status: currentPending.status,
            hasProof: !!pendingProof,
            proofStatus: pendingProof?.status ?? null,
          }
        : null,
      lastPayment: lastPayment
        ? {
            id: lastPayment.id,
            amount: lastPayment.amount.toString(),
            paidAt: lastPayment.paidAt,
            status: lastPayment.status,
          }
        : null,
      recentPayments: subscription.payments.slice(0, 6).map((p) => ({
        id: p.id,
        amount:
          p.status === "PENDING"
            ? (subscription.billingCycle === "YEARLY"
                ? subscription.plan.priceYearly
                : subscription.plan.priceMonthly
              ).toString()
            : p.amount.toString(),
        status: p.status,
        dueDate:
          p.status === "PENDING"
            ? (subscription.endDate?.toISOString() ?? null)
            : null,
        paidAt: p.paidAt,
        createdAt: p.createdAt,
        hasProof: !!proofFor(p.id),
        proofStatus: proofFor(p.id)?.status ?? null,
      })),
    };
  }
}
