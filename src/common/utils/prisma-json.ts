import { Prisma } from "@prisma/client";

export function asJson(value: unknown): Prisma.InputJsonValue {
  return (value ?? {}) as Prisma.InputJsonValue;
}

export function asJsonArray(value: unknown): Prisma.InputJsonValue {
  return (Array.isArray(value) ? value : []) as Prisma.InputJsonValue;
}

export function asJsonObject(value: unknown): Prisma.InputJsonValue {
  return (value && typeof value === "object" && !Array.isArray(value) ? value : {}) as Prisma.InputJsonValue;
}
