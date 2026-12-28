import { z } from "zod";
import {
  RecurrenceFrequency,
  TransactionType,
} from "@/app/generated/prisma/enums";
import { MAX_MONEY_AMOUNT } from "@/lib/validations/wallet";

export const recurrenceFrequencyValues = [
  RecurrenceFrequency.DAILY,
  RecurrenceFrequency.WEEKLY,
  RecurrenceFrequency.MONTHLY,
  RecurrenceFrequency.YEARLY,
] as const;

export const recurringTransactionTypeValues = [
  TransactionType.EXPENSE,
  TransactionType.INCOME,
  TransactionType.TRANSFER,
] as const;

export const recurringRuleInputSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, "Nama jadwal wajib diisi.")
      .max(80, "Nama jadwal maksimal 80 karakter."),
    type: z.enum(recurringTransactionTypeValues, {
      message: "Pilih jenis transaksi yang valid.",
    }),
    amount: z
      .number({ message: "Nominal harus berupa angka." })
      .int("Nominal harus bilangan bulat.")
      .positive("Nominal wajib lebih dari Rp 0.")
      .max(MAX_MONEY_AMOUNT, "Nominal terlalu besar."),
    adminFee: z
      .number({ message: "Biaya admin harus berupa angka." })
      .int("Biaya admin harus bilangan bulat.")
      .min(0, "Biaya admin tidak boleh negatif.")
      .max(MAX_MONEY_AMOUNT, "Biaya admin terlalu besar.")
      .optional()
      .default(0),
    walletId: z.string().min(1, "Pilih dompet terlebih dahulu."),
    destinationWalletId: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),
    categoryId: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),
    frequency: z.enum(recurrenceFrequencyValues, {
      message: "Pilih frekuensi pengulangan.",
    }),
    interval: z
      .number({ message: "Interval harus berupa angka." })
      .int("Interval harus bilangan bulat.")
      .min(1, "Interval minimal 1.")
      .max(365, "Interval maksimal 365.")
      .optional()
      .default(1),
    startDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal mulai tidak valid."),
    endDate: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null))
      .refine((val) => val === null || /^\d{4}-\d{2}-\d{2}$/.test(val), {
        message: "Format tanggal berakhir tidak valid.",
      }),
    note: z
      .string()
      .trim()
      .max(200, "Catatan maksimal 200 karakter.")
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
  })
  .superRefine((data, ctx) => {
    if (data.type === TransactionType.TRANSFER) {
      if (!data.destinationWalletId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["destinationWalletId"],
          message: "Pilih dompet tujuan transfer.",
        });
      } else if (data.destinationWalletId === data.walletId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["destinationWalletId"],
          message: "Dompet tujuan harus berbeda dari dompet asal.",
        });
      }
    } else if (!data.categoryId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["categoryId"],
        message: "Pilih kategori transaksi.",
      });
    }

    if (data.endDate && data.endDate < data.startDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endDate"],
        message: "Tanggal berakhir tidak boleh sebelum tanggal mulai.",
      });
    }
  });

export type RecurringRuleFormInput = z.input<typeof recurringRuleInputSchema>;
export type RecurringRuleParsedInput = z.output<
  typeof recurringRuleInputSchema
>;
