import { z } from "zod";
import { CategoryType } from "@/app/generated/prisma/enums";

export const categoryTypeValues = [
  CategoryType.EXPENSE,
  CategoryType.INCOME,
] as const;

export const CATEGORY_ICON_KEYS = [
  "tag",
  "utensils",
  "car",
  "shopping-bag",
  "receipt",
  "heart-pulse",
  "film",
  "graduation-cap",
  "landmark",
  "home",
  "coffee",
  "smartphone",
  "briefcase",
  "gift",
  "laptop",
  "trending-up",
  "plus-circle",
  "wallet",
] as const;

export type CategoryIconKey = (typeof CATEGORY_ICON_KEYS)[number];

export const categoryInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama kategori wajib diisi.")
    .max(50, "Nama kategori maksimal 50 karakter."),
  type: z.enum(categoryTypeValues, {
    message: "Pilih jenis kategori yang valid.",
  }),
  icon: z
    .enum(CATEGORY_ICON_KEYS)
    .optional()
    .default("tag"),
});

export type CategoryFormInput = z.input<typeof categoryInputSchema>;
export type CategoryParsedInput = z.output<typeof categoryInputSchema>;
