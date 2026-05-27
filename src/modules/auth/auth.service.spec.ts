import { UnauthorizedException } from "@nestjs/common";
import * as bcrypt from "bcryptjs";
import { AuthService } from "./auth.service";

describe("AuthService", () => {
  const jwt = { sign: jest.fn(() => "token") };
  const prisma = {
    user: {
      findUnique: jest.fn(),
      update: jest.fn()
    },
    teamMember: { findFirst: jest.fn() },
    workspace: { findFirst: jest.fn() }
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("rejects missing users during login", async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    const service = new AuthService(prisma as any, jwt as any);

    await expect(service.login({ email: "owner@example.com", password: "secret123" })).rejects.toBeInstanceOf(
      UnauthorizedException
    );
  });

  it("returns a scoped JWT for valid credentials", async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: "user_1",
      email: "owner@example.com",
      passwordHash: await bcrypt.hash("secret123", 4)
    });
    prisma.teamMember.findFirst.mockResolvedValue({ organizationId: "org_1", role: "OWNER" });
    prisma.workspace.findFirst.mockResolvedValue({ id: "workspace_1" });
    prisma.user.update.mockResolvedValue({});

    const service = new AuthService(prisma as any, jwt as any);
    const result = await service.login({ email: "owner@example.com", password: "secret123" });

    expect(result.accessToken).toBe("token");
    expect(jwt.sign).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: "org_1", workspaceId: "workspace_1", role: "OWNER" })
    );
  });
});
