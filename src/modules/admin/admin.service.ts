import { Injectable } from "@nestjs/common";
import { PrismaService } from "@/database/prisma.service";

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  async overview() {
    const [users, organizations, workflows, aiLogs] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.organization.count(),
      this.prisma.workflow.count(),
      this.prisma.aiLog.count()
    ]);

    return {
      users,
      organizations,
      workflows,
      aiLogs,
      abusePrevention: {
        rateLimiting: "enabled",
        webhookValidation: "enabled"
      }
    };
  }
}
