import "server-only";
import type { ResponseCookie } from "next/dist/compiled/@edge-runtime/cookies";

export const SESSION_COOKIE_NAME = process.env.NODE_ENV === "production"
  ? "__Host-proracuni_session"
  : "proracuni_session";

export function sessionCookie(token: string, expires: Date): ResponseCookie {
  return {
    name: SESSION_COOKIE_NAME,
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires,
    priority: "high",
  };
}
