import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { IS_PUBLIC_KEY } from "../decorators/public.decorator";
import { PrismaService } from "@/database/prisma/prisma.service";

@Injectable()
export class TenantGuard implements CanActivate {
  private readonly logger = new Logger(TenantGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user as
      | { companyId?: string | null; roles?: string[]; companyStatus?: string }
      | undefined;

    if (user?.companyId) {
      request.tenantId = user.companyId;
    }

    const isGlobalAdmin =
      user?.roles?.includes("SUPER_ADMIN") ||
      user?.roles?.includes("SUPPORT_ADMIN");

    if (isGlobalAdmin) {
      if (!user?.companyId) {
        throw new ForbiddenException(
          "Tenant context is required for this resource.",
        );
      }
      return true;
    }

    if (!user?.companyId) {
      throw new ForbiddenException(
        "Tenant context is required for this resource.",
      );
    }

    let companyStatus = user.companyStatus;

    if (!companyStatus && user.companyId) {
      const company = await this.prisma.company.findUnique({
        where: { id: user.companyId },
        select: { status: true },
      });
      companyStatus = company?.status;
    }

    const BLOCKED_MESSAGES: Record<string, string> = {
      SUSPENDED: "Tu cuenta ha sido suspendida. Contacta al administrador.",
      INACTIVE:
        "Tu período de prueba ha expirado. Adquiere un plan para continuar.",
      PAST_DUE:
        "Tu suscripción está vencida. Realiza el pago para reactivar tu cuenta.",
    };

    const blockedMessage = BLOCKED_MESSAGES[companyStatus ?? ""];
    const suspendedBillingRead =
      (companyStatus === "SUSPENDED" || companyStatus === "INACTIVE") &&
      request.method === "GET" &&
      (request.path ?? request.url ?? "").split("?")[0].endsWith("/billing/status");
    if (
      blockedMessage &&
      !suspendedBillingRead &&
      !(companyStatus === "PAST_DUE" && this.isPastDueAllowed(request))
    ) {
      throw new ForbiddenException(blockedMessage);
    }

    request.tenantId = user.companyId as string;
    return true;
  }

  private isPastDueAllowed(request: { method?: string; path?: string; url?: string }): boolean {
    if (request.method === "GET") {
      return true;
    }

    const path = request.path ?? request.url ?? "";
    return ["/subscriptions", "/payments", "/billing"].some((allowed) => path.includes(allowed));
  }
}
