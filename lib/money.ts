const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const numberFormatter = new Intl.NumberFormat("id-ID", {
  maximumFractionDigits: 0,
});

export type MoneyInput = bigint | number | string;

/**
 * Konversi aman BigInt / number / string ke BigInt untuk operasi finansial.
 */
export function toBigInt(value: MoneyInput): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return BigInt(0);
    return BigInt(Math.trunc(value));
  }
  const cleaned = value.replace(/[^0-9-]/g, "");
  if (!cleaned || cleaned === "-") return BigInt(0);
  return BigInt(cleaned);
}

/**
 * Konversi BigInt ke number aman untuk serialisasi Server -> Client Component.
 * Untuk nilai Rupiah harian (< 9 kuadriliun), aman di dalam Number.MAX_SAFE_INTEGER.
 */
export function serializeMoney(value: bigint): number {
  return Number(value);
}

/**
 * Format nominal ke format Rupiah standar Indonesia tanpa desimal: "Rp 1.250.000".
 */
export function formatRupiah(value: MoneyInput): string {
  const num = typeof value === "bigint" ? Number(value) : Number(toBigInt(value));
  const isNegative = num < 0;
  const formatted = idrFormatter.format(Math.abs(num)).replace(/\u00a0/g, " ");
  return isNegative ? `-${formatted}` : formatted;
}

/**
 * Format nominal bertanda untuk baris transaksi: "+Rp 500.000" atau "-Rp 42.500".
 */
export function formatSignedRupiah(
  value: MoneyInput,
  type: "INCOME" | "EXPENSE" | "TRANSFER"
): string {
  const abs = Math.abs(
    typeof value === "bigint" ? Number(value) : Number(toBigInt(value))
  );
  const formatted = idrFormatter.format(abs).replace(/\u00a0/g, " ");
  if (type === "INCOME") return `+${formatted}`;
  if (type === "EXPENSE") return `-${formatted}`;
  return formatted;
}

/**
 * Format angka dengan pemisah ribuan titik untuk input form: "1.500.000".
 */
export function formatNumericInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return numberFormatter.format(Number(digits));
}

/**
 * Parse string input form berpemisah ribuan ke integer bersih.
 */
export function parseNumericInput(raw: string): number {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return 0;
  return Number.parseInt(digits, 10);
}
