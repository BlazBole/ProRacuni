"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";

const idSchema = z.string().uuid();

export async function markAllNotificationsReadAction() {
  const user = await requireUser();
  await db.notification.updateMany({ where: { userId: user.id, readAt: null, resolvedAt: null }, data: { readAt: new Date() } });
  revalidatePath("/notifications");
}

export async function markNotificationReadAction(notificationId: string) {
  const user = await requireUser();
  const parsed = idSchema.safeParse(notificationId);
  if (!parsed.success) return;
  await db.notification.updateMany({ where: { id: parsed.data, userId: user.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/notifications");
}

export async function resolveAdvanceNotificationAction(notificationId: string) {
  const user = await requireUser();
  const parsed = idSchema.safeParse(notificationId);
  if (!parsed.success) return;
  const notification = await db.notification.findFirst({
    where: { id: parsed.data, userId: user.id, type: { in: ["ADVANCE_PAYMENT_FIRST", "ADVANCE_PAYMENT_FINAL"] } },
    select: { groupKey: true, companyId: true },
  });
  if (!notification?.groupKey) return;
  const now = new Date();
  await db.$transaction([
    db.notification.updateMany({ where: { userId: user.id, groupKey: notification.groupKey }, data: { readAt: now, resolvedAt: now } }),
    db.auditEvent.create({ data: { actorUserId: user.id, companyId: notification.companyId, action: "ADVANCE_PAYMENT_REMINDER_RESOLVED", entityType: "Notification", entityId: parsed.data, metadata: { notificationGroup: notification.groupKey } } }),
  ]);
  revalidatePath("/notifications");
}
