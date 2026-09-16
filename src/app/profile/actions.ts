"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { db } from "@/server/db/client";
import { requireUser } from "@/server/auth/session";
import { getRequestContext } from "@/server/auth/request-context";

const profileSchema = z.object({
  displayName: z.string().trim().min(2, "Vnesite ime in priimek.").max(160, "Ime je predolgo."),
});

export async function updateProfileAction(_state: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const result = profileSchema.safeParse({ displayName: formData.get("displayName") });
  if (!result.success) return { fieldErrors: z.flattenError(result.error).fieldErrors as Record<string, string[]> };

  await db.user.update({ where: { id: user.id }, data: { displayName: result.data.displayName } });
  await db.auditEvent.create({
    data: {
      actorUserId: user.id,
      action: "ACCOUNT_PROFILE_UPDATED",
      ipHash: (await getRequestContext()).ipAddressHash,
    },
  });
  revalidatePath("/companies");
  revalidatePath("/profile");
  return { success: true, message: "Profil je posodobljen." };
}
