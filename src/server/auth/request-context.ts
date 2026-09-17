import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { getServerEnvironment } from "@/server/env";

export async function getRequestContext() {
  const requestHeaders = await headers();
  const forwardedFor = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  const ipAddress = forwardedFor || requestHeaders.get("x-real-ip") || "unknown";
  const ipAddressHash = createHash("sha256")
    .update(`${getServerEnvironment().IP_HASH_PEPPER}:${ipAddress}`)
    .digest("hex");

  return {
    ipAddressHash,
    userAgent: requestHeaders.get("user-agent")?.slice(0, 500) || null,
    requestId: requestHeaders.get("x-request-id")?.slice(0, 100) || randomUUID(),
  };
}

export function hashRateLimitKey(value: string): string {
  return createHash("sha256")
    .update(`${getServerEnvironment().IP_HASH_PEPPER}:rate:${value}`)
    .digest("hex");
}
