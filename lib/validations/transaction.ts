import { z } from "zod";
import { TransactionType } from "@/app/generated/prisma/enums";
import { MAX_MONEY_AMOUNT } from "@/lib/validations/wallet";

export const transactionTypeValues = [
  TransactionType.EXPENSE,
  TransactionType.INCOME,
  TransactionType.TRANSFER,
] as const;

export const transactionInputSchema = z
  .object({
    type: z.enum(transactionTypeValues, {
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
    occurredAt: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal tidak valid."),
    note: z
      .string()
      .trim()
      .max(200, "Catatan maksimal 200 karakter.")
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null)),
    receiptUrl: z
      .string()
      .trim()
      .max(500, "URL bukti transaksi terlalu panjang.")
      .optional()
      .transform((val) => (val && val.length > 0 ? val : null))
      .refine(
        (val) => val === null || val.startsWith("https://"),
        "URL bukti transaksi tidak valid."
      ),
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
    } else {
      if (!data.categoryId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["categoryId"],
          message: "Pilih kategori transaksi.",
        });
      }
    }
  });

export type TransactionFormInput = z.input<typeof transactionInputSchema>;
export type TransactionParsedInput = z.output<typeof transactionInputSchema>;
