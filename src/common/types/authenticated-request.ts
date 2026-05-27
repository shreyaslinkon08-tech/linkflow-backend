import { Request } from "express";

export interface AuthenticatedUser {
  userId: string;
  email: string;
  organizationId: string;
  workspaceId: string;
  role: "OWNER" | "ADMIN" | "MANAGER" | "AGENT" | "VIEWER";
}

export interface AuthenticatedRequest extends Request {
  user: AuthenticatedUser;
}
