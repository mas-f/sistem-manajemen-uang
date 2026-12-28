# Prompt Pengembangan: Aplikasi Pencatatan Keuangan Pribadi (Next.js + Neon + Vercel)

## 1. Peran & Tujuan Proyek
Kamu adalah Senior Full-Stack Engineer dan UI/UX Engineer yang membangun aplikasi **Pencatatan Keuangan Pribadi** (multi-user, tiap akun Google memiliki data dan dompet yang terisolasi penuh).

Fungsi utama aplikasi:
- Mencatat uang **masuk**, **keluar**, dan **transfer** lintas **Cash (Tunai)**, **Rekening Bank**, dan **E-Wallet**.
- Mengelola **kategori** dan **batas anggaran (budgeting) bulanan**.
- Mencatat **utang, piutang** (beserta cicilan/pelunasan), dan **transaksi berulang**.
- Menyediakan **dashboard ringkas**, **grafik sederhana**, dan **export CSV/PDF**.
- Nyaman dibuka dari **HP (mobile-first + PWA)** dengan desain **sangat bersih, tenang, light mode saja, dan minim warna**.
- **Bahasa antarmuka:** Bahasa Indonesia seluruhnya, format mata uang **Rupiah (IDR)**, zona waktu default **Asia/Jakarta (WIB)**.

---

## 2. Aturan Eksekusi Agent (Wajib Dipatuhi)
Kerjakan proyek ini secara **bertahap (step-by-step)** dengan disiplin:
1. **Inspeksi dulu:** Di awal, periksa isi folder proyek, `package.json`, versi Next.js/Prisma/Tailwind/Auth.js yang terpasang, dan konfigurasi yang sudah ada. Jangan menimpa konfigurasi yang sudah benar tanpa alasan.
2. **Kompatibilitas versi:** Sesuaikan sintaks konfigurasi dengan versi library yang benar-benar terpasang di `package.json` (contoh: perbedaan konfigurasi Prisma 6 vs Prisma 7, atau konvensi `middleware.ts` vs `proxy.ts` di Next.js terbaru). Jika memulai dari repo kosong, gunakan versi stabil terbaru yang kompatibel dengan Vercel + Neon.
3. **Eksekusi per fase:** Selesaikan **satu tahap sampai jalan dan terverifikasi** sebelum lanjut ke tahap berikutnya. Prioritaskan **Tahap 1 (MVP inti)** agar bisa langsung dipakai lebih dulu.
4. **Checkpoint verifikasi:** Di setiap akhir tahap, jalankan:
   - `npx tsc --noEmit` (cek tipe TypeScript)
   - `npm run lint`
   - `npm run build` (jika relevan untuk cek kompilasi App Router & Auth/Prisma)
   Laporkan ringkas file yang diubah, cara tes manual, dan risiko/catatan jika ada. **Berhenti dan minta konfirmasi saya sebelum lanjut ke tahap berikutnya.**
5. **Kode bersih & modular:** Pisahkan UI, validasi Zod, Server Actions / Route Handlers, query database, dan helper format uang/tanggal. Jangan taruh query Prisma langsung di Client Components.
6. **Tidak ada secret di kode:** Semua kredensial wajib lewat environment variable dan siapkan `.env.example` yang lengkap.

---

## 3. Tech Stack
- **Framework:** Next.js (App Router) + React + TypeScript (`strict: true`)
- **Database:** PostgreSQL di **Neon** (kompatibel Vercel serverless)
- **ORM:** **Prisma** (gunakan pooled connection `DATABASE_URL` untuk runtime dan direct connection `DIRECT_URL` untuk migrasi)
- **Autentikasi:** **Auth.js (NextAuth v5)** dengan **Google OAuth** + Prisma Adapter (`@auth/prisma-adapter`)
  - Pisahkan konfigurasi edge-safe (`auth.config.ts`, tanpa Prisma adapter) dan konfigurasi lengkap (`auth.ts`, dengan Prisma adapter) agar proteksi route tetap aman di runtime Vercel.
  - Gunakan strategi session yang paling stabil untuk App Router + middleware/proxy di Vercel (misalnya JWT session dengan callback `session.user.id` yang disinkronkan dari database adapter).
- **Validasi:** **Zod** (dipakai bersama untuk form client dan validasi wajib di server)
- **Styling & Komponen:** **Tailwind CSS v4** + **shadcn/ui** + **Lucide React** (ikon outline tipis `strokeWidth={1.5}` atau `1.75`)
- **Grafik:** **Recharts** via komponen **shadcn/ui Charts** (simpel, responsif, tanpa gradasi ramai)
- **Export:**
  - **CSV:** generator server/client UTF-8 dengan BOM (`\uFEFF`) agar rapi dibuka di Excel
  - **PDF:** halaman cetak bersih (`@media print`) atau library ringan seperti `jspdf` + `jspdf-autotable` (hindari Puppeteer/Chromium berat agar aman di Vercel serverless)
- **Hosting & Deployment:** **Vercel** (terintegrasi dengan Neon PostgreSQL)
- **PWA:** `app/manifest.ts` bawaan Next.js + ikon `192x192` & `512x512` + meta viewport mobile

### Daftar Environment Variables (`.env.example`)
```env
# Neon PostgreSQL
DATABASE_URL="postgresql://USER:PASSWORD@HOST-pooler.REGION.aws.neon.tech/DBNAME?sslmode=require"
DIRECT_URL="postgresql://USER:PASSWORD@HOST.REGION.aws.neon.tech/DBNAME?sslmode=require"

# Auth.js v5
AUTH_SECRET="generate-dengan-openssl-rand-base64-32"
AUTH_URL="http://localhost:3000"
AUTH_TRUST_HOST="true"

# Google OAuth (Redirect URI: {BASE_URL}/api/auth/callback/google)
AUTH_GOOGLE_ID=""
AUTH_GOOGLE_SECRET=""

# Optional: Cron endpoint untuk transaksi berulang harian
CRON_SECRET="generate-random-secret"
```

---

## 4. Panduan Desain UI/UX (Wajib Konsisten)
**Konsep visual:** tenang, lapang, fungsional, editorial-minimalis (terinspirasi aplikasi keuangan modern yang fokus pada angka dan keterbacaan, bukan ornamen).

### Aturan Warna (Light Mode Saja)
- **Nonaktifkan dark mode sepenuhnya:** tetapkan `color-scheme: light`, jangan tambahkan toggle tema, dan abaikan `prefers-color-scheme: dark`.
- **Palet Netral:**
  - Latar utama halaman: `#FAFAFA` (`bg-neutral-50`)
  - Permukaan kartu/panel/modal: `#FFFFFF` (`bg-white`)
  - Border/divider halus: `#E5E7EB` (`border-neutral-200`)
  - Teks utama & nominal netral: `#111827` (`text-neutral-900`)
  - Teks sekunder/label: `#6B7280` (`text-neutral-500`)
  - Tombol aksi utama (CTA): `#111827` teks putih (`bg-neutral-900 text-white hover:bg-neutral-800`)
  - Tombol sekunder: putih dengan border tipis netral
- **Aksen Tipis Khusus Nominal (jangan dipakai untuk background kartu mencolok):**
  - Uang Masuk: hijau tenang `#15803D` (`text-emerald-700`) — hanya pada teks nominal `+Rp ...` dan ikon panah tipis
  - Uang Keluar: merah bata tenang `#B91C1C` (`text-rose-700`) — hanya pada teks nominal `-Rp ...` dan ikon panah tipis
  - Transfer antar dompet: abu-slate `#475569` (`text-slate-600`)
  - Progress bar anggaran: netral abu gelap saat aman (`< 80%`), amber tipis/gelap (`#B45309`) saat mendekati batas (`80–99%`), merah bata (`#B91C1C`) saat lewat batas (`>= 100%`)
- **Hal yang DILARANG di UI:**
  - Gradient warna-warni, neon, glow, atau glassmorphism berlebihan
  - Pie/donut chart pelangi (gunakan maksimal 2–3 warna netral/muted atau bar list horizontal monokrom)
  - Lingkaran ikon warna-warni per kategori (cukup ikon outline netral `text-neutral-500` atau badge abu tipis `bg-neutral-100`)
  - Terlalu banyak card warna solid atau bayangan tebal (utamakan `border` 1px tipis dengan `shadow-none` atau `shadow-xs` sangat halus)

### Tipografi & Format Angka
- Gunakan font bersih (`Inter` atau `Geist` via `next/font/google`).
- **Wajib** pasang class `tabular-nums` pada **semua** nominal uang, saldo, dan angka tabel agar sejajar vertikal.
- Format Rupiah: `Rp 1.250.000` (tanpa desimal `,00`, pakai `Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 })`).
- Format tanggal ringkas Indonesia: `28 Des 2026` (atau header grup hari: `Hari Ini`, `Kemarin`, `Sabtu, 26 Des 2026`).
- Input nominal uang di form wajib ramah HP: `inputMode="numeric"`, auto-format pemisah ribuan titik (`1.500.000`) saat mengetik, namun disimpan sebagai integer bersih ke server.

### Navigasi Responsif (Mobile-First)
- **Mobile (`< md`):**
  - **Bottom Navigation Bar** tetap di bawah (dengan `pb-safe` / safe-area inset) maksimal 5 item ringkas: `Beranda`, `Riwayat`, tombol tengah `+ Catat` (membuka drawer/sheet cepat), `Dompet`, `Lainnya` (Anggaran, Utang/Piutang, Berulang, Laporan, Profil).
  - Tinggi area sentuh tombol minimal `44px`.
  - Form tambah/edit transaksi muncul sebagai **Bottom Sheet / Drawer** di mobile dan **Dialog** rapi di desktop.
- **Desktop (`>= md`):**
  - Sidebar kiri ramping & bersih (`w-60`, `bg-white`, `border-r border-neutral-200`) berisi: Beranda, Riwayat, Dompet, Anggaran, Utang & Piutang, Berulang, Laporan, plus profil user & Logout di bawah.
  - Konten utama `max-w-5xl` atau `max-w-6xl` dengan whitespace lega.

---

## 5. Rancangan Data Model & Invariant Keuangan (Prisma)
Rancang skema PostgreSQL yang rapi, terindeks, dan **aman dari selisih saldo (balance drift)**.

### Prinsip Penyimpanan Uang (Wajib)
- **Jangan pernah memakai `Float` atau `Double` untuk uang.**
- Gunakan **`BigInt`** di PostgreSQL untuk semua nominal Rupiah (integer utuh, mis. `50000` untuk `Rp 50.000`).
- Buat helper serialization terpusat (mis. `src/lib/money.ts`) untuk mengonversi `BigInt <-> number/string` dengan aman saat mengirim data dari Server Component/API ke Client Component (mencegah error `Do not know how to serialize a BigInt`).

### Entity Inti yang Dibutuhkan
1. **Model Auth.js (`User`, `Account`, `Session`, `VerificationToken`):** standar `@auth/prisma-adapter`, ditambah relasi ke semua model keuangan user (`onDelete: Cascade`).
2. **`Wallet` (Dompet / Sumber Dana):**
   - `id`, `userId`, `name` (mis. "Dompet Tunai", "BCA", "GoPay"), `type` (`CASH` | `BANK` | `EWALLET`), `institution` (opsional, mis. "BCA", "Mandiri", "DANA", "OVO", "ShopeePay"), `initialBalance` (`BigInt`, default `0`), `isArchived` (`Boolean`, default `false` — jangan hard-delete dompet yang sudah punya transaksi), `sortOrder` (`Int`), `createdAt`, `updatedAt`.
   - **Cara hitung saldo (Single Source of Truth):**
     - `Saldo Dompet = initialBalance + sum(INCOME ke dompet) - sum(EXPENSE dari dompet) - sum(TRANSFER keluar: amount + adminFee) + sum(TRANSFER masuk: amount)`.
     - Hitung lewat fungsi agregasi server (`getWalletsWithBalances(userId)`) memakai index `[userId, walletId, occurredAt]` dan `[userId, destinationWalletId, occurredAt]`. Dengan cara ini, edit/hapus transaksi atau transfer **tidak mungkin** membuat saldo tidak sinkron.
3. **`Category` (Kategori):**
   - `id`, `userId`, `name`, `type` (`INCOME` | `EXPENSE`), `icon` (string nama ikon Lucide, netral), `isArchived` (`Boolean`), `isDefault` (`Boolean`), `createdAt`.
   - `@@unique([userId, name, type])`
   - Saat user login pertama kali (jika jumlah kategori user `0`), jalankan fungsi idempoten **seed kategori default** (mis. Masuk: Gaji, Bonus, Freelance, Investasi, Lainnya; Keluar: Makan & Minum, Transportasi, Belanja, Tagihan & Utilitas, Kesehatan, Hiburan, Pendidikan, Biaya Admin, Lainnya). User bebas menambah/mengubah/mengarsipkan kategori miliknya sendiri.
4. **`Transaction` (Catatan Arus Kas):**
   - `id`, `userId`, `type` (`INCOME` | `EXPENSE` | `TRANSFER`), `amount` (`BigInt`, wajib `> 0`), `adminFee` (`BigInt`, default `0`, hanya untuk `TRANSFER` seperti biaya top-up/BI-FAST), `walletId` (sumber/tujuan utama), `destinationWalletId` (nullable, wajib jika `TRANSFER`, dan harus `!= walletId`), `categoryId` (nullable untuk `TRANSFER`, wajib untuk `INCOME`/`EXPENSE` dan tipenya harus cocok dengan `type`), `note` (`String?`), `occurredAt` (`DateTime`), `recurringRuleId` (`String?`), `recurringOccurrenceDate` (`DateTime?`), `debtPaymentId` (`String?`, opsional untuk link pembayaran utang/piutang), `excludeFromStats` (`Boolean`, default `false` — berguna agar perpindahan pokok utang/piutang tidak merusak laporan pemasukan/pengeluaran bulanan bila user memilih demikian), `createdAt`, `updatedAt`.
   - Index penting: `@@index([userId, occurredAt(sort: Desc)])`, `@@index([userId, walletId, occurredAt])`, `@@index([userId, destinationWalletId, occurredAt])`, `@@index([userId, categoryId, occurredAt])`.
   - Constraint idempoten transaksi berulang: `@@unique([recurringRuleId, recurringOccurrenceDate])` (di PostgreSQL aman untuk nilai `NULL` ganda).
   - **Aturan pelaporan transfer:** Nilai pokok `TRANSFER` **tidak boleh** dihitung sebagai Pemasukan maupun Pengeluaran di ringkasan bulanan/grafik. Jika `adminFee > 0`, potong saldo dompet asal sebesar `amount + adminFee`, tambah dompet tujuan sebesar `amount`, dan tampilkan/hitung `adminFee` sebagai komponen biaya keluar (jelaskan konsistensi angka ini di UI agar user tidak bingung).
5. **`MonthlyBudget` (Batas Anggaran Bulanan):**
   - `id`, `userId`, `categoryId` (harus kategori `EXPENSE`), `year` (`Int`), `month` (`Int`, `1–12`), `limitAmount` (`BigInt`, `> 0`), `createdAt`, `updatedAt`.
   - `@@unique([userId, categoryId, year, month])`.
   - Mendukung aksi cepat **"Salin anggaran dari bulan lalu"**.
   - Realisasi anggaran dihitung dinamis dari agregasi `EXPENSE` (`excludeFromStats = false`) kategori tersebut pada rentang tanggal bulan terkait di zona waktu `Asia/Jakarta`.
6. **`Debt` & `DebtPayment` (Utang & Piutang):**
   - `Debt`: `id`, `userId`, `type` (`PAYABLE` = saya berutang, `RECEIVABLE` = orang lain berutang ke saya), `counterpartyName` (nama orang/pihak), `principalAmount` (`BigInt`, `> 0`), `dueDate` (`DateTime?`), `note` (`String?`), `status` (`ACTIVE` | `SETTLED`), `initialWalletId` (`String?`, opsional jika saat mencatat ingin langsung memengaruhi saldo dompet), `createdAt`, `updatedAt`.
   - `DebtPayment`: `id`, `userId`, `debtId`, `amount` (`BigInt`, `> 0`), `walletId` (`String?`, opsional jika cicilan memengaruhi saldo dompet), `paidAt` (`DateTime`), `note` (`String?`), `createdAt`.
   - Validasi dalam `prisma.$transaction`: total cicilan tidak boleh melebihi sisa utang/piutang. Jika total terbayar `>= principalAmount`, ubah status otomatis menjadi `SETTLED`; jika pembayaran dihapus, evaluasi ulang status kembali ke `ACTIVE`.
   - Jika user menghubungkan pembayaran/pencatatan awal ke dompet, buat/hapus `Transaction` terkait secara atomik dengan `excludeFromStats: true` (beri penjelasan singkat di UI bahwa ini mutasi saldo utang/piutang, bukan pemasukan/pengeluaran rutin).
7. **`RecurringRule` (Transaksi Berulang):**
   - `id`, `userId`, `title`, `type` (`INCOME` | `EXPENSE` | `TRANSFER`), `amount` (`BigInt`, `> 0`), `adminFee` (`BigInt`, default `0`), `walletId`, `destinationWalletId` (`String?`), `categoryId` (`String?`), `frequency` (`DAILY` | `WEEKLY` | `MONTHLY` | `YEARLY`), `interval` (`Int`, default `1`), `startDate` (`DateTime`), `nextRunDate` (`DateTime`), `endDate` (`DateTime?`), `isActive` (`Boolean`, default `true`), `note` (`String?`), `createdAt`, `updatedAt`.
   - **Mekanisme eksekusi ramah Vercel:**
     - Buat fungsi idempoten `syncDueRecurringRules(userId)` yang dipanggil saat user membuka Dashboard/Riwayat (dengan batas aman mis. maksimal 12 kemunculan per rule per sync agar tidak membeku jika lama tidak dibuka), memakai `prisma.$transaction` dan `recurringOccurrenceDate` unik agar tidak pernah terjadi duplikasi. - Tambahkan juga endpoint opsional `GET /api/cron/recurring` yang dilindungi `Authorization: Bearer ${process.env.CRON_SECRET}` (cocok dijadwalkan harian lewat Vercel Cron jika dibutuhkan).

---

## 6. Roadmap Implementasi Bertahap (Wajib Diikuti Berurutan)

### Tahap 0 — Audit, Fondasi & Konfigurasi Proyek
- Periksa struktur repo & dependensi. Install paket yang belum ada (Prisma, Auth.js v5 + Prisma Adapter, Zod, Lucide, Recharts/shadcn Charts, komponen shadcn/ui dasar: `button`, `card`, `input`, `label`, `select`, `dialog`, `sheet`, `drawer`, `table`, `badge`, `tabs`, `skeleton`, `sonner`, `dropdown-menu`, `separator`, `progress`, `alert-dialog`, `popover`, `calendar`).
- Siapkan `app/globals.css` (Tailwind v4 + palet netral light mode only + `tabular-nums`), font `Inter`/`Geist`, `.env.example`, helper `src/lib/money.ts` (format Rupiah, parsing input numeric, serialization `BigInt`), `src/lib/date.ts` (helper timezone `Asia/Jakarta` dan rentang bulan), dan `src/lib/prisma.ts` (singleton PrismaClient aman untuk serverless/dev hot reload).
- Verifikasi: `tsc`, `lint`. Minta konfirmasi sebelum Tahap 1.

### Tahap 1 — MVP Inti (Auth Google + Dompet + Saldo + Masuk/Keluar + Transfer)
*Target: Aplikasi langsung fungsional untuk pemakaian harian.*
- **Autentikasi:** Halaman `/login` sangat bersih (nama aplikasi, 1 kalimat deskripsi, tombol tunggal "Lanjutkan dengan Google", tanpa ilustrasi ramai). Proteksi semua halaman aplikasi agar hanya bisa diakses saat sudah login. Jalankan seed kategori default otomatis secara idempoten saat login pertama.
- **Dompet (`/dompet`):** CRUD & arsip dompet (`Cash`, `Rekening`, `E-Wallet`), input saldo awal, tampilkan saldo real-time tiap dompet & total saldo bersih, dikelompokkan rapi per jenis dompet. Tambah empty-state ramah untuk user baru (ajak buat dompet pertama).
- **Kategori (pengaturan kategori dasar di `/pengaturan/kategori` atau tab di Lainnya):** CRUD & arsip kategori masuk/keluar sendiri.
- **Transaksi Masuk, Keluar & Transfer (`/riwayat` + tombol cepat `+ Catat`):**
  - Form cepat (Bottom Sheet di mobile, Dialog di desktop) dengan tab `Keluar` (default karena paling sering), `Masuk`, `Transfer`.
  - Di tab `Transfer`, sediakan field **Biaya Admin (opsional, Rp 0 default)**.
  - Riwayat transaksi dikelompokkan per tanggal, mendukung **edit**, **hapus** (dengan konfirmasi), **pencarian catatan**, dan **filter** (bulan, tipe, dompet, kategori), plus pagination / tombol muat lebih banyak.
- **Beranda MVP (`/`):** Tampilkan Total Saldo, ringkasan Pemasukan & Pengeluaran bulan ini (tanpa pokok transfer), daftar saldo tiap dompet ringkas, dan 5–10 transaksi terbaru.
- Verifikasi: `tsc`, `lint`, `build`. Pastikan skenario berikut lolos review: buat dompet Cash/BCA/GoPay → catat masuk/keluar → transfer dengan biaya admin → edit nominal → hapus transaksi → saldo selalu akurat dan dua akun Google berbeda tidak bisa saling melihat data. Minta konfirmasi sebelum Tahap 2.

### Tahap 2 — Batas Anggaran (Budgeting) Bulanan
- Halaman `/anggaran` dengan pemilih bulan (`< Des 2026 >`).
- Daftar anggaran per kategori pengeluaran dengan progress bar tipis netral/terbatas warna (hijau/netral aman, amber mendekati batas, merah bata lewat batas), nominal terpakai, sisa anggaran, dan total anggaran bulan ini.
- CRUD anggaran + fitur **"Salin dari bulan lalu"**.
- Tampilkan ringkasan singkat anggaran yang mendekati/melewati batas di Beranda (hanya jika ada, supaya Beranda tetap bersih).
- Verifikasi: `tsc`, `lint`, `build`. Minta konfirmasi sebelum Tahap 3.

### Tahap 3 — Utang, Piutang & Transaksi Berulang
- **Utang & Piutang (`/utang-piutang`):** Tab `Utang Saya` dan `Piutang`, status `Aktif` / `Lunas`, tanggal jatuh tempo (highlight halus jika lewat jatuh tempo), progress cicilan, catat cicilan/pelunasan parsial maupun penuh, serta opsi centang *"Catat sebagai mutasi saldo dompet"* (membuat `Transaction` terkait dengan `excludeFromStats: true` secara atomik).
- **Transaksi Berulang (`/berulang`):** CRUD jadwal harian/mingguan/bulanan/tahunan (untuk Masuk, Keluar, maupun Transfer), tombol aktif/nonaktif (pause), lihat jadwal berikutnya, dan tombol *"Jalankan Sekarang"* (opsional untuk uji cepat). Integrasikan `syncDueRecurringRules(userId)` yang idempoten serta route handler `/api/cron/recurring` berproteksi `CRON_SECRET`.
- Verifikasi: `tsc`, `lint`, `build`. Minta konfirmasi sebelum Tahap 4.

### Tahap 4 — Dashboard Ringkas, Grafik Simpel & Export CSV/PDF
- Sempurnakan **Beranda (`/`)** dan buat halaman **Laporan (`/laporan`)** dengan filter periode (bulan ini, 3 bulan, 6 bulan, 12 bulan, atau rentang kustom):
  - **Grafik 1 — Arus Kas Bulanan:** Bar chart / grouped bar sederhana (Recharts + shadcn Charts) Pemasukan vs Pengeluaran, warna muted (`#15803D` / `#B91C1C` opacity lembut atau netral charcoal vs abu), tooltip format Rupiah rapi.
  - **Grafik 2 — Pengeluaran per Kategori:** Horizontal bar list sederhana (bukan pie chart pelangi), urutan terbesar ke terkecil, lengkap dengan nominal Rupiah dan persentase tipis di kanan.
  - **Grafik 3 — Tren Saldo / Net Cashflow** (opsional ringkas jika ruang nyaman dan tetap bersih).
- **Export CSV (`/api/export/csv`):**
  - Ikuti filter periode/dompet/tipe/kategori.
  - Pakai header `Content-Type: text/csv; charset=utf-8` dan `Content-Disposition: attachment; filename="..."` serta BOM `\uFEFF`.
  - **Keamanan CSV Formula Injection:** sanitasi sel teks (seperti catatan/nama) yang diawali `=`, `+`, `-`, `@`, `\t`, atau `\r` agar aman dibuka di Excel/Sheets.
- **Export PDF (Laporan Cetak / Download):**
  - Buat tombol download PDF laporan ringkas (header periode, nama user, ringkasan masuk/keluar/selisih/saldo, rincian per kategori, dan tabel transaksi) memakai `jspdf` + `jspdf-autotable` atau halaman `/laporan/cetak` dengan CSS `@media print` yang rapi. Pastikan tampil bersih monokrom saat dicetak A4.
- Verifikasi: `tsc`, `lint`, `build`. Minta konfirmasi sebelum Tahap 5.

### Tahap 5 — PWA, Audit Keamanan & Kesiapan Deploy Vercel + Neon
- Tambahkan `app/manifest.ts`, ikon PWA sederhana monokrom (`192x192`, `512x512`, `apple-icon`), meta `theme-color: #fafafa`, dan petunjuk *Tambahkan ke Layar Utama* yang tidak mengganggu.
- **Aturan keamanan PWA:** Jangan menyimpan response API privat atau data saldo/transaksi pengguna di cache Service Worker yang berisiko menampilkan data lama atau bocor di perangkat bersama. Jika menggunakan service worker, batasi hanya untuk aset statis / halaman fallback offline netral.
- **Audit Keamanan & Kualitas Akhir:**
  - Cek seluruh Server Actions & API Route: pastikan `auth()` dicek paling awal, `userId` **selalu** dari session (tidak pernah dipercaya dari payload client), dan semua relasi (`walletId`, `destinationWalletId`, `categoryId`, `debtId`) diverifikasi milik `session.user.id`.
  - Pastikan semua input angka divalidasi `> 0`, batas wajar, dan tidak ada `NaN` / negatif liar.
  - Pastikan semua halaman penting punya `loading.tsx` / skeleton halus, empty state informatif, toast feedback (`sonner`), dan pesan error berbahasa Indonesia yang ramah.
  - Pastikan tidak ada error hydration, warning `BigInt`, atau layout horizontal scroll di layar HP lebar `360px–390px`.
- Tulis `README.md` ringkas berisi langkah setup **Neon PostgreSQL**, **Google Cloud OAuth** (beserta contoh Redirect URI lokal & Vercel), migrasi Prisma untuk production, dan checklist deploy ke **Vercel** (termasuk env var & optional cron).

---

## 7. Standar Kode & Keamanan Wajib
- **Zero Cross-User Leak:** Setiap query `findMany`, `findFirst`, `update`, `delete`, dan `aggregate` wajib menyertakan filter `userId: session.user.id`. Untuk `update`/`delete`, verifikasi kepemilikan dulu (atau gunakan `deleteMany`/`updateMany` dengan `where: { id, userId }` dan cek `count`).
- **Boundary Zona Waktu:** Perhitungan awal/akhir bulan untuk filter transaksi, dashboard, anggaran, dan laporan wajib konsisten di `Asia/Jakarta` (hindari bug pergeseran tanggal jam `00:00–06:59 WIB` akibat perbandingan UTC mentah).
- **Empty State & Error Handling:** Jangan membiarkan user menemui layar kosong atau crash. Jika belum ada dompet saat user menekan `+ Catat`, arahkan langsung dengan tombol *"Buat dompet pertama dulu"*.

---

## 8. Tugas Pertamamu Sekarang
Mulailah dengan **memeriksa isi workspace dan file konfigurasi saat ini**. Setelah itu, tampilkan ringkasan singkat:
1. Kondisi repo & versi paket yang terdeteksi (atau rencana paket jika repo masih kosong).
2. Daftar file yang akan dibuat/diubah di **Tahap 0**.
3. Langsung kerjakan **Tahap 0**, jalankan verifikasi (`tsc` & `lint`), lalu laporkan hasilnya dan tunggu konfirmasi saya sebelum masuk ke **Tahap 1 (MVP Inti)**.