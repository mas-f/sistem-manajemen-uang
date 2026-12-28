import { z } from "zod";
import { WalletType } from "@/app/generated/prisma/enums";

export const MAX_MONEY_AMOUNT = 1_000_000_000_000; // Rp 1 Triliun batas wajar

export const walletTypeValues = [
  WalletType.CASH,
  WalletType.BANK,
  WalletType.EWALLET,
] as const;

export const walletInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Nama dompet wajib diisi.")
    .max(60, "Nama dompet maksimal 60 karakter."),
  type: z.enum(walletTypeValues, {
    message: "Pilih jenis dompet yang valid.",
  }),
  institution: z
    .string()
    .trim()
    .max(60, "Nama institusi maksimal 60 karakter.")
    .optional()
    .transform((val) => (val && val.length > 0 ? val : null)),
  initialBalance: z
    .number({ message: "Saldo awal harus berupa angka." })
    .int("Saldo awal harus bilangan bulat.")
    .min(0, "Saldo awal tidak boleh negatif.")
    .max(MAX_MONEY_AMOUNT, "Nominal saldo awal terlalu besar."),
});

export type WalletFormInput = z.input<typeof walletInputSchema>;
export type WalletParsedInput = z.output<typeof walletInputSchema>;
