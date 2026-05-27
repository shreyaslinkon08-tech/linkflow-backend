import { Injectable } from "@nestjs/common";
import { asJsonObject } from "@/common/utils/prisma-json";
import { PrismaService } from "@/database/prisma.service";

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  list(organizationId: string, workspaceId: string) {
    return this.prisma.notification.findMany({
      where: { organizationId, OR: [{ workspaceId }, { workspaceId: null }] },
      orderBy: { createdAt: "desc" },
      take: 50
    });
  }

  create(input: {
    organizationId: string;
    workspaceId?: string;
    type: string;
    title: string;
    body: string;
    metadata?: unknown;
  }) {
    return this.prisma.notification.create({
      data: {
        organizationId: input.organizationId,
        workspaceId: input.workspaceId,
        type: input.type,
        title: input.title,
        body: input.body,
        metadata: asJsonObject(input.metadata ?? {})
      }
    });
  }
}
