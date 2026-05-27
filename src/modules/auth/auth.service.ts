import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import { PrismaService } from "@/database/prisma.service";
import { DEFAULT_AI_SETTINGS, DEFAULT_CRM_STAGES, DEFAULT_LANGUAGES } from "@/common/constants/defaults";
import { AuthenticatedUser } from "@/common/types/authenticated-request";
import { asJson, asJsonArray, asJsonObject } from "@/common/utils/prisma-json";
import { LoginDto } from "./dto/login.dto";
import { SignupDto } from "./dto/signup.dto";

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService
  ) {}

  async signup(dto: SignupDto) {
    const existingUser = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (existingUser) {
      throw new ConflictException("An account already exists for this email");
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const slug = this.slugify(dto.businessName);

    const result = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: dto.email.toLowerCase(),
          passwordHash,
          name: dto.name,
          phone: this.normalizeIndianPhone(dto.phone)
        }
      });

      const organization = await tx.organization.create({
        data: {
          name: dto.businessName,
          phone: this.normalizeIndianPhone(dto.phone),
          email: dto.email.toLowerCase()
        }
      });

      await tx.teamMember.create({
        data: {
          userId: user.id,
          organizationId: organization.id,
          role: "OWNER"
        }
      });

      const workspace = await tx.workspace.create({
        data: {
          organizationId: organization.id,
          name: dto.businessName,
          slug,
          whatsappNumber: this.normalizeIndianPhone(dto.phone),
          aiSettings: asJsonObject(DEFAULT_AI_SETTINGS),
          businessSettings: asJsonObject({
            businessName: dto.businessName,
            phone: this.normalizeIndianPhone(dto.phone),
            country: "IN"
          }),
          crmStages: asJsonArray(DEFAULT_CRM_STAGES),
          languages: DEFAULT_LANGUAGES
        }
      });

      await tx.whatsAppConnection.create({
        data: {
          workspaceId: workspace.id,
          phoneNumber: this.normalizeIndianPhone(dto.phone),
          status: "DISCONNECTED"
        }
      });

      await tx.subscription.create({
        data: {
          organizationId: organization.id,
          plan: "PRO",
          status: "TRIALING",
          usage: asJson({
            conversations: 0,
            conversationLimit: 5000,
            aiReplies: 0,
            aiReplyLimit: 10000
          })
        }
      });

      return { user, organization, workspace };
    });

    return this.authResponse({
      userId: result.user.id,
      email: result.user.email,
      organizationId: result.organization.id,
      workspaceId: result.workspace.id,
      role: "OWNER"
    });
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email.toLowerCase() } });
    if (!user?.passwordHash) {
      throw new UnauthorizedException("Invalid credentials");
    }

    const isValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!isValid) {
      throw new UnauthorizedException("Invalid credentials");
    }

    const membership = await this.prisma.teamMember.findFirst({
      where: { userId: user.id, status: "ACTIVE" },
      orderBy: { createdAt: "asc" }
    });
    if (!membership) {
      throw new UnauthorizedException("No active organization membership found");
    }

    const workspace = await this.prisma.workspace.findFirst({
      where: { organizationId: membership.organizationId },
      orderBy: { createdAt: "asc" }
    });
    if (!workspace) {
      throw new UnauthorizedException("No workspace found");
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() }
    });

    return this.authResponse({
      userId: user.id,
      email: user.email,
      organizationId: membership.organizationId,
      workspaceId: workspace.id,
      role: membership.role
    });
  }

  async me(user: AuthenticatedUser) {
    const dbUser = await this.prisma.user.findUnique({
      where: { id: user.userId },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        onboardingCompleted: true,
        memberships: {
          where: { organizationId: user.organizationId },
          select: { role: true, organization: true }
        }
      }
    });
    const workspace = await this.prisma.workspace.findUnique({ where: { id: user.workspaceId } });

    return {
      user: dbUser,
      workspace
    };
  }

  private authResponse(payload: AuthenticatedUser) {
    return {
      accessToken: this.jwt.sign(payload),
      user: payload
    };
  }

  private slugify(value: string) {
    return value
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .slice(0, 42) || "workspace";
  }

  private normalizeIndianPhone(phone: string) {
    const digits = phone.replace(/\D/g, "");
    if (digits.startsWith("91") && digits.length === 12) return `+${digits}`;
    if (digits.length === 10) return `+91${digits}`;
    return phone;
  }
}
