import { Injectable } from "@nestjs/common";
import { PrismaService } from "@/database/prisma.service";

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  current(organizationId: string) {
    return this.prisma.organization.findUnique({
      where: { id: organizationId },
      include: {
        members: { include: { user: { select: { id: true, email: true, name: true } } } },
        subscriptions: { orderBy: { createdAt: "desc" }, take: 1 }
      }
    });
  }
}
