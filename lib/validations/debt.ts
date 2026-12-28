import { z } from "zod";
import { DebtType } from "@/app/generated/prisma/enums";
import { MAX_MONEY_AMOUNT } from "@/lib/validations/wallet";

export const debtTypeValues = [DebtType.PAYABLE, DebtType.RECEIVABLE] as const;

export const createDebtSchema = z
  .object({
    type: z.enum(debtTypeValues, {
      message: "Pilih jenis utang atau piutang.",
    }),
    counterpartyName: z
      .string()
      .trim()
      .min(1, "Nama pihak / orang wajib diisi.")
      .max(80, "Nama pihak maksimal 80 karakter."),
    principalAmount: z
      .number({ message: "Nominal harus berupa angka." })
      .int("Nominal harus bilangan bulat.")
      .positive("Nominal wajib lebih dari Rp 0.")
      .max(MAX_MONEY_AMOUNT, "Nominal terlalu besar."),
    dueDate: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null))
      .refine((val) => val === null || /^\d{4}-\d{2}-\d{2}$/.test(val), {
        message: "Format tanggal jatuh tempo tidak valid.",
      }),
    note: z
      .string()
      .trim()
      .max(200, "Catatan maksimal 200 karakter.")
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    recordWalletMutation: z.boolean().optional().default(false),
    initialWalletId: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),
  })
  .superRefine((data, ctx) => {
    if (data.recordWalletMutation && !data.initialWalletId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["initialWalletId"],
        message: "Pilih dompet untuk mencatat mutasi saldo.",
      });
    }
  });

export const updateDebtSchema = z.object({
  counterpartyName: z
    .string()
    .trim()
    .min(1, "Nama pihak / orang wajib diisi.")
    .max(80, "Nama pihak maksimal 80 karakter."),
  principalAmount: z
    .number({ message: "Nominal harus berupa angka." })
    .int("Nominal harus bilangan bulat.")
    .positive("Nominal wajib lebih dari Rp 0.")
    .max(MAX_MONEY_AMOUNT, "Nominal terlalu besar."),
  dueDate: z
    .string()
    .optional()
    .transform((val) => (val && val.trim().length > 0 ? val.trim() : null))
    .refine((val) => val === null || /^\d{4}-\d{2}-\d{2}$/.test(val), {
      message: "Format tanggal jatuh tempo tidak valid.",
    }),
  note: z
    .string()
    .trim()
    .max(200, "Catatan maksimal 200 karakter.")
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
});

export const createDebtPaymentSchema = z
  .object({
    debtId: z.string().min(1, "Data utang/piutang tidak ditemukan."),
    amount: z
      .number({ message: "Nominal pembayaran harus berupa angka." })
      .int("Nominal pembayaran harus bilangan bulat.")
      .positive("Nominal pembayaran wajib lebih dari Rp 0.")
      .max(MAX_MONEY_AMOUNT, "Nominal pembayaran terlalu besar."),
    paidAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal pembayaran tidak valid."),
    note: z
      .string()
      .trim()
      .max(200, "Catatan maksimal 200 karakter.")
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    recordWalletMutation: z.boolean().optional().default(false),
    walletId: z
      .string()
      .optional()
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),
  })
  .superRefine((data, ctx) => {
    if (data.recordWalletMutation && !data.walletId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["walletId"],
        message: "Pilih dompet untuk mencatat mutasi saldo.",
      });
    }
  });

export type CreateDebtInput = z.input<typeof createDebtSchema>;
export type UpdateDebtInput = z.input<typeof updateDebtSchema>;
export type CreateDebtPaymentInput = z.input<typeof createDebtPaymentSchema>;
