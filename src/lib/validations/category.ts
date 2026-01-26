import { z } from "zod";

export const categoryCreateSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(50, "Name must be 50 characters or less")
    .trim()
    .regex(/^[a-zA-Z0-9\s\/\-&]+$/, "Name can only contain letters, numbers, spaces, /, -, and &"),
  nameHindi: z
    .string()
    .max(100, "Hindi name must be 100 characters or less")
    .optional(),
  icon: z
    .string()
    .max(50, "Icon name must be 50 characters or less")
    .regex(/^[a-zA-Z0-9]+$/, "Icon must be alphanumeric")
    .optional(),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a valid hex color (e.g., #ff0000)")
    .optional(),
});

export const categoryUpdateSchema = categoryCreateSchema.partial();

export type CategoryCreate = z.infer<typeof categoryCreateSchema>;
export type CategoryUpdate = z.infer<typeof categoryUpdateSchema>;
