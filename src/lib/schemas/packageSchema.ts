import { z } from "zod";

export const packageSchema = z.object({
  _id: z.string(),
  name: z.string().trim().min(1, "Name is required"),
  price: z
    .string()
    .trim()
    .min(1, "Price is required")
    .regex(/^[0-9]+(\.[0-9]+)?$/, "Price must be a number"),
  numberOfSessions: z
    .string()
    .trim()
    .min(1, "Sessions is required")
    .regex(/^[0-9]+$/, "Sessions must be a number"),
  expiryPeriod: z
    .string()
    .trim()
    .min(1, "Expiry Period is required")
    .regex(/^[0-9]+$/, "Expiry Period must be a number"),
  category: z.string().trim().min(1, "Category is required"),
  notes: z.string().trim().optional().default(""),
  // Only sent for packages that include open gym
  openGymInvitations: z
    .string()
    .trim()
    .regex(/^[0-9]{1,3}$/, "Invitations must be a number from 0 to 999")
    .optional(),
  coachId: z.string().trim().optional().nullable(),
  // Default [] so PT packages (often with no opensClasses) still validate on edit
  opensClasses: z.array(z.string()).default([]),
  classRestrictions: z
    .array(
      z.object({
        cid: z.string(),
        limit: z.coerce.number().int().positive(),
      })
    )
    .optional()
    .default([]),
}).refine(
  (data) => {
    if (data.category === "PERSONAL_TRAINING") {
      return !!data.coachId && data.coachId.trim().length > 0;
    }
    return true;
  },
  {
    message: "A coach must be assigned to personal training packages",
    path: ["coachId"],
  }
);
