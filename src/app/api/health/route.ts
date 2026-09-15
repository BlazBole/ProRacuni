export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { db } = await import("@/server/db/client");
    await db.$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", database: "ok" });
  } catch {
    return Response.json({ status: "degraded", database: "unavailable" }, { status: 503 });
  }
}
