export const JAKARTA_TIMEZONE = "Asia/Jakarta";
const JAKARTA_OFFSET_MS = 7 * 60 * 60 * 1000;

/**
 * Mengambil tahun & bulan (1-12) saat ini berdasarkan zona waktu Asia/Jakarta (WIB).
 */
export function getJakartaYearMonth(reference: Date = new Date()): {
  year: number;
  month: number;
  day: number;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: JAKARTA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(reference);

  const year = Number(parts.find((p) => p.type === "year")?.value ?? 2026);
  const month = Number(parts.find((p) => p.type === "month")?.value ?? 1);
  const day = Number(parts.find((p) => p.type === "day")?.value ?? 1);

  return { year, month, day };
}

/**
 * Mengembalikan batas awal (inklusif) dan batas akhir (eksklusif) bulan tertentu
 * dalam UTC Date untuk query PostgreSQL yang akurat terhadap WIB (UTC+7).
 */
export function getJakartaMonthRange(year: number, month: number): {
  start: Date;
  end: Date;
} {
  const startUtcMs = Date.UTC(year, month - 1, 1, 0, 0, 0) - JAKARTA_OFFSET_MS;
  const endUtcMs = Date.UTC(year, month, 1, 0, 0, 0) - JAKARTA_OFFSET_MS;
  return {
    start: new Date(startUtcMs),
    end: new Date(endUtcMs),
  };
}

/**
 * Format nama bulan & tahun: "Desember 2026".
 */
export function formatJakartaMonthYear(year: number, month: number): string {
  const sample = new Date(Date.UTC(year, month - 1, 15, 12, 0, 0));
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA_TIMEZONE,
    month: "long",
    year: "numeric",
  }).format(sample);
}

/**
 * Format tanggal ringkas Indonesia: "28 Des 2026".
 */
export function formatJakartaDate(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA_TIMEZONE,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}

/**
 * Kunci tanggal YYYY-MM-DD dalam WIB untuk pengelompokan riwayat transaksi.
 */
export function getJakartaDateKey(date: Date | string): string {
  const d = typeof date === "string" ? new Date(date) : date;
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: JAKARTA_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

/**
 * Header grup tanggal: "Hari Ini", "Kemarin", atau "Sabtu, 26 Des 2026".
 */
export function formatJakartaDayHeader(
  date: Date | string,
  now: Date = new Date()
): string {
  const d = typeof date === "string" ? new Date(date) : date;
  const key = getJakartaDateKey(d);
  const todayKey = getJakartaDateKey(now);
  if (key === todayKey) return "Hari Ini";

  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if (key === getJakartaDateKey(yesterday)) return "Kemarin";

  return new Intl.DateTimeFormat("id-ID", {
    timeZone: JAKARTA_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(d);
}
