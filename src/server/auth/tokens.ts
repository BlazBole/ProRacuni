import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const TOKEN_BYTES = 32;

export function createOpaqueToken(): string {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

export function hashOpaqueToken(token: string, pepper: string): string {
  return createHash("sha256").update(`${pepper}:${token}`, "utf8").digest("hex");
}

export function tokensMatch(token: string, expectedHash: string, pepper: string): boolean {
  const actual = Buffer.from(hashOpaqueToken(token, pepper), "hex");
  const expected = Buffer.from(expectedHash, "hex");

  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function createSelectorVerifier(): {
  selector: string;
  verifier: string;
} {
  return {
    selector: randomBytes(12).toString("base64url"),
    verifier: createOpaqueToken(),
  };
}
