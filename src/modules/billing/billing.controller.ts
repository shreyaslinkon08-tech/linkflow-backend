import { Controller, Get } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "@/common/decorators/current-user.decorator";
import { AuthenticatedUser } from "@/common/types/authenticated-request";
import { BillingService } from "./billing.service";

@ApiTags("billing")
@ApiBearerAuth()
@Controller("billing")
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Get("usage")
  usage(@CurrentUser() user: AuthenticatedUser) {
    return this.billing.usage(user.organizationId, user.workspaceId);
  }

  @Get("invoices")
  invoices(@CurrentUser() user: AuthenticatedUser) {
    return this.billing.invoices(user.organizationId);
  }
}
