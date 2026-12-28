import { z } from "zod";
import { MAX_MONEY_AMOUNT } from "@/lib/validations/wallet";

export const budgetInputSchema = z.object({
  categoryId: z.string().min(1, "Pilih kategori pengeluaran."),
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
  limitAmount: z
    .number({ message: "Batas anggaran harus berupa angka." })
    .int("Batas anggaran harus bilangan bulat.")
    .positive("Batas anggaran wajib lebih dari Rp 0.")
    .max(MAX_MONEY_AMOUNT, "Nominal batas anggaran terlalu besar."),
});

export const copyBudgetSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
});

export type BudgetFormInput = z.input<typeof budgetInputSchema>;
export type BudgetParsedInput = z.output<typeof budgetInputSchema>;
