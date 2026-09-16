import { z } from "zod";

export const passwordSchema = z.string()
  .min(12, "Geslo mora imeti najmanj 12 znakov.")
  .max(128, "Geslo je predolgo.")
  .regex(/[a-zčšž]/, "Geslo mora vsebovati malo črko.")
  .regex(/[A-ZČŠŽ]/, "Geslo mora vsebovati veliko črko.")
  .regex(/[0-9]/, "Geslo mora vsebovati številko.");

export const confirmedPasswordSchema = z.object({
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((value) => value.password === value.confirmPassword, {
  path: ["confirmPassword"],
  message: "Gesli se ne ujemata.",
});
