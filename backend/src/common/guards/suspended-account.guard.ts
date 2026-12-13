import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { IS_PUBLIC_KEY } from "@/common/decorators/public.decorator";

interface SuspendedAccountRequest {
  method?: string;
  path?: string;
  url?: string;
  user?: {
    companyStatus?: string;
  };
}

@Injectable()
export class SuspendedAccountGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context
      .switchToHttp()
      .getRequest<SuspendedAccountRequest>();
    if (request.user?.companyStatus !== "SUSPENDED") return true;

    const method = request.method?.toUpperCase();
    const path = (request.path ?? request.url ?? "")
      .split("?")[0]
      .replace(/\/+$/, "");
    const isAccountRead = method === "GET" && path.endsWith("/auth/me");
    const isBillingRead = method === "GET" && path.endsWith("/billing/status");
    const isLogout = method === "POST" && path.endsWith("/auth/logout");

    if (isAccountRead || isBillingRead || isLogout) return true;

    throw new ForbiddenException(
      "El acceso está limitado mientras el pago de la suscripción espera revisión.",
    );
  }
}
