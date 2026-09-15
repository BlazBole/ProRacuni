import { readFile } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { z } from "zod";
import { db } from "@/server/db/client";
import { getCurrentUser } from "@/server/auth/session";
import { getServerEnvironment } from "@/server/env";

export async function GET(_request: Request, { params }: RouteContext<"/api/documents/[documentId]">) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const { documentId } = await params;
  if (!z.string().uuid().safeParse(documentId).success) return new Response("Not found", { status: 404 });
  const document = await db.document.findFirst({ where: { id: documentId, company: { memberships: { some: { userId: user.id } } } }, select: { storageKey: true, mimeType: true, fileName: true, sha256: true } });
  if (!document) return new Response("Not found", { status: 404 });
  const root = resolve(getServerEnvironment().FILE_STORAGE_PATH);
  const path = resolve(root, document.storageKey);
  if (!path.startsWith(`${root}${sep}`)) return new Response("Not found", { status: 404 });
  try {
    const data = await readFile(path);
    return new Response(data, { headers: { "Content-Type": document.mimeType, "Content-Disposition": `inline; filename="${document.fileName.replace(/["\r\n]/g, "")}"`, "Cache-Control": "private, max-age=300", ETag: `"${document.sha256}"`, "X-Content-Type-Options": "nosniff" } });
  } catch { return new Response("Not found", { status: 404 }); }
}
