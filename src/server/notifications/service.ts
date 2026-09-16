import "server-only";

import { db } from "@/server/db/client";
import {
  getAdvanceReminderStages,
  getLjubljanaDateParts,
  getPreviousMonth,
  getVatAlertStage,
  monthKey,
  slovenianMonthName,
} from "@/domain/notifications/policy";

const invoiceStatuses = ["ISSUED", "PARTIALLY_PAID", "PAID", "OVERDUE"] as const;

const euro = new Intl.NumberFormat("sl-SI", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 2,
});

type NotificationDraft = {
  companyId: string;
  type: "ADVANCE_PAYMENT_FIRST" | "ADVANCE_PAYMENT_FINAL" | "VAT_APPROACHING" | "VAT_NEXT_YEAR_THRESHOLD" | "VAT_IMMEDIATE_THRESHOLD";
  severity: "INFO" | "WARNING" | "CRITICAL";
  dedupeKey: string;
  groupKey?: string;
  title: string;
  message: string;
  href: string;
};

async function upsertNotification(userId: string, draft: NotificationDraft) {
  await db.notification.upsert({
    where: { userId_dedupeKey: { userId, dedupeKey: draft.dedupeKey } },
    create: { userId, ...draft },
    update: {
      severity: draft.severity,
      title: draft.title,
      message: draft.message,
      href: draft.href,
      groupKey: draft.groupKey,
    },
  });
}

export async function syncNotificationsForUser(userId: string, now = new Date()) {
  const current = getLjubljanaDateParts(now);
  const memberships = await db.companyMembership.findMany({
    where: { userId },
    select: {
      company: {
        select: {
          id: true,
          name: true,
          isVatRegistered: true,
          advancePaymentReminderEnabled: true,
          vatMonitoringEnabled: true,
        },
      },
    },
  });

  for (const { company } of memberships) {
    if (company.advancePaymentReminderEnabled) {
      const period = monthKey(current);
      const groupKey = `advance:${company.id}:${period}`;
      const resolved = await db.notification.findFirst({
        where: { userId, groupKey, resolvedAt: { not: null } },
        select: { id: true },
      });

      if (!resolved) {
        const previousMonth = getPreviousMonth(current.year, current.month);
        const obligation = `${slovenianMonthName(previousMonth.month)} ${previousMonth.year}`;
        for (const stage of getAdvanceReminderStages(current.day)) {
          const final = stage === "FINAL";
          await upsertNotification(userId, {
            companyId: company.id,
            type: final ? "ADVANCE_PAYMENT_FINAL" : "ADVANCE_PAYMENT_FIRST",
            severity: final ? "CRITICAL" : "WARNING",
            dedupeKey: `${groupKey}:${stage.toLowerCase()}`,
            groupKey,
            title: final ? `Zadnji opomnik za akontacijo · ${company.name}` : `Opomnik za akontacijo · ${company.name}`,
            message: `${final ? "Rok se približuje." : "Pripravite plačilo."} Akontacijo za ${obligation} je treba plačati najpozneje do 20. v tem mesecu.`,
            href: `/companies/${company.id}`,
          });
        }
      }
    }

    if (company.vatMonitoringEnabled && !company.isVatRegistered) {
      const turnoverResult = await db.invoice.aggregate({
        where: {
          companyId: company.id,
          issueDate: {
            gte: new Date(Date.UTC(current.year, 0, 1)),
            lt: new Date(Date.UTC(current.year + 1, 0, 1)),
          },
          status: { in: [...invoiceStatuses] },
        },
        _sum: { total: true },
      });
      const turnover = Number(turnoverResult._sum.total ?? 0);
      const stage = getVatAlertStage(turnover);
      if (stage) {
        const common = {
          companyId: company.id,
          dedupeKey: `vat:${company.id}:${current.year}:${stage.toLowerCase()}`,
          groupKey: `vat:${company.id}:${current.year}`,
          href: `/companies/${company.id}/invoices?year=${current.year}`,
        };
        const formatted = euro.format(turnover);
        if (stage === "APPROACHING") {
          await upsertNotification(userId, {
            ...common,
            type: "VAT_APPROACHING",
            severity: "WARNING",
            title: `Približevanje DDV meji · ${company.name}`,
            message: `Ocenjeni promet iz izdanih računov v letu ${current.year} je ${formatted}. Preverite promet, ker se podjetje približuje meji 60.000 €.`,
          });
        } else if (stage === "NEXT_YEAR") {
          await upsertNotification(userId, {
            ...common,
            type: "VAT_NEXT_YEAR_THRESHOLD",
            severity: "CRITICAL",
            title: `Presežena meja 60.000 € · ${company.name}`,
            message: `Ocenjeni promet v letu ${current.year} je ${formatted}. Če ne preseže 66.000 €, je treba pravočasno urediti identifikacijo za DDV s prvim dnem naslednjega koledarskega leta.`,
          });
        } else {
          await upsertNotification(userId, {
            ...common,
            type: "VAT_IMMEDIATE_THRESHOLD",
            severity: "CRITICAL",
            title: `Presežena meja 66.000 € · ${company.name}`,
            message: `Ocenjeni promet v letu ${current.year} je ${formatted}. Preverite obvezno identifikacijo za DDV že za mesec, v katerem je bila meja presežena.`,
          });
        }
      }
    }
  }
}

export async function getNotificationInbox(userId: string, take = 50) {
  await syncNotificationsForUser(userId);
  const [notifications, unreadCount] = await Promise.all([
    db.notification.findMany({
      where: { userId },
      orderBy: [{ resolvedAt: { sort: "asc", nulls: "first" } }, { occurredAt: "desc" }],
      take,
      select: {
        id: true,
        type: true,
        severity: true,
        title: true,
        message: true,
        href: true,
        occurredAt: true,
        readAt: true,
        resolvedAt: true,
        company: { select: { name: true } },
      },
    }),
    db.notification.count({ where: { userId, readAt: null, resolvedAt: null } }),
  ]);

  return {
    unreadCount,
    notifications: notifications.map((notification) => ({
      ...notification,
      occurredAt: notification.occurredAt.toISOString(),
      readAt: notification.readAt?.toISOString() ?? null,
      resolvedAt: notification.resolvedAt?.toISOString() ?? null,
    })),
  };
}

export type NotificationInbox = Awaited<ReturnType<typeof getNotificationInbox>>;
