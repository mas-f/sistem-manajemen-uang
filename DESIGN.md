# DESIGN.md — Panduan Sistem Desain & Anti-AI-Slop

Dokumen ini adalah sumber kebenaran visual untuk aplikasi **Catatan Keuangan** (Next.js App Router, Tailwind CSS v4, shadcn/ui, light mode only, mobile-first PWA). Jika ada perbedaan token warna netral dengan `PROMPT.md`, **ikuti dokumen ini sepenuhnya**.

---

## 1. Arah Estetika & Prinsip Inti

**Karakter visual:** Presisi Swiss / Fintech modern — tegas, tenang, berfokus pada keterbacaan angka dan struktur grid, bukan ornamen. Referensi mental: buku besar digital yang lapang dan instrumen finansial profesional.

**Lima prinsip wajib:**
1. **Struktur lewat tipografi dan garis, bukan tumpukan kotak.** Utamakan ukuran font, bobot, perataan kanan angka, serta garis pemisah `1px` horizontal (`border-b`) daripada membungkus setiap blok dalam `Card`.
2. **Satu fokus dominan per layar.** Setiap halaman wajib punya satu jangkar visual jelas (mis. Total Saldo di Beranda, daftar riwayat di Riwayat) tanpa bersaing dengan dekorasi.
3. **Ruang kosong adalah fitur.** Pilih padding lega dan baris yang nyaman dibaca dibanding memadatkan banyak metrik ke satu layar.
4. **Warna hanya membawa makna finansial.** Hampir seluruh layar bersifat monokrom `slate`; warna semantik hanya muncul tipis pada nominal uang, status anggaran, dan peringatan jatuh tempo.
5. **Tenang secara bahasa dan gerak.** Nol emoji, nol copy antusias berlebihan, nol animasi memantul.

**Wordmark kerja:** Gunakan teks tipografis sederhana **`Catatan Keuangan`** (atau logo monogram geometris minimal 1 warna `slate-900` tanpa gradasi) sampai nama aplikasi final ditentukan.

---

## 2. Design Tokens

### 2.1 Palet Warna (Light Mode Saja — Skala `Slate`)
Nonaktifkan dark mode sepenuhnya (`color-scheme: light`). Jangan pernah memakai kelas `dark:` atau membuat toggle tema.

| Peran Token | Nama Tailwind | Hex | Kegunaan |
|---|---|---|---|
| Canvas halaman | `bg-slate-50` | `#F8FAFC` | Latar belakang utama seluruh halaman |
| Surface utama | `bg-white` | `#FFFFFF` | Panel, tabel, modal, sheet, sidebar, input |
| Surface halus | `bg-slate-100` | `#F1F5F9` | Hover baris, tab aktif track, skeleton, header tabel tipis |
| Border default | `border-slate-200` | `#E2E8F0` | Garis pemisah horizontal, border card/input/sidebar |
| Border tegas | `border-slate-300` | `#CBD5E1` | Hover input/button sekunder, border fokus halus |
| Teks utama | `text-slate-900` | `#0F172A` | Saldo, judul, nominal netral, tombol primer |
| Teks isi | `text-slate-700` | `#334155` | Nama transaksi, isi paragraf, sel teks tabel |
| Teks sekunder (di atas `#F8FAFC`) | `text-slate-600` | `#475569` | Label section, navigasi non-aktif, sub-judul halaman (lolos WCAG AA) |
| Teks metadata (di atas `#FFFFFF`) | `text-slate-500` | `#64748B` | Tanggal, nama dompet kecil, helper text di panel putih |
| Teks disabled / placeholder | `text-slate-400` | `#94A3B8` | Placeholder input, ikon non-aktif, label axis grafik (jangan dipakai untuk teks informasi penting) |
| Aksi primer (CTA) | `bg-slate-900` | `#0F172A` | Tombol utama (`+ Catat`, `Simpan`), hover `bg-slate-800` (`#1E293B`) |

**Aksen Semantik Tipis (harmonized untuk suhu dingin Slate):**

| Peran | Hex Teks / Ikon | Latar Tipis (opsional, jarang dipakai) | Aturan Pakai |
|---|---|---|---|
| Uang Masuk (`INCOME`) | `#047857` (`emerald-700`) | `#ECFDF5` (hanya jika status kritis perlu highlight) | Hanya pada nominal `+Rp ...` dan ikon panah tipis |
| Uang Keluar (`EXPENSE`) | `#BE123C` (`rose-700`) | `#FFF1F2` (hanya untuk banner error / lewat batas) | Hanya pada nominal `-Rp ...` dan ikon panah tipis |
| Transfer (`TRANSFER`) | `#475569` (`slate-600`) | `#F1F5F9` | Netral; jangan beri warna hijau/merah pada nilai pokok transfer |
| Peringatan (80–99% anggaran / jatuh tempo dekat) | `#B45309` (`amber-700`) | `#FFFBEB` | Tipis pada teks sisa anggaran atau bar progres |
| Danger (anggaran >= 100% / lewat jatuh tempo / hapus) | `#BE123C` (`rose-700`) | `#FFF1F2` | Hanya tombol konfirmasi hapus & status lewat batas |

*Aturan kontras:* Hindari warna terang seperti `emerald-500`, `rose-500`, atau `slate-400` untuk teks nominal/label agar rasio kontras selalu nyaman di layar HP di luar ruangan.

### 2.2 Tipografi (`Inter` + `IBM Plex Mono`)
Muat via `next/font/google` di `app/layout.tsx`:
- **Sans-serif UI:** `Inter` (`weight: ["400", "500", "600"]`, variable `--font-inter`) — untuk navigasi, judul, tombol, label, catatan, dan paragraf.
- **Monospace Finansial:** `IBM Plex Mono` (`weight: ["400", "500", "600"]`, variable `--font-ibm-plex-mono`) — **hanya** untuk nominal Rupiah, saldo, angka statistik, persentase anggaran, tanggal tabular di tabel, dan kode referensi.

**Kapan pakai `font-mono` vs `font-sans`:**
- Gunakan `font-mono tabular-nums tracking-tight` pada semua nilai uang (`Rp 12.450.000`, `+Rp 500.000`, `-Rp 42.500`), total ringkasan, angka sumbu grafik, dan input nominal.
- Gunakan `font-sans` pada seluruh kata, nama kategori, nama dompet, catatan, judul halaman, dan label tombol. **Jangan** membuat seluruh antarmuka memakai font monospace agar tidak terasa seperti terminal developer.

**Skala Tipografi:**
| Peran | Font & Weight | Ukuran / Line-height | Tracking |
|---|---|---|---|
| Saldo Utama (Hero angka Beranda) | `font-mono font-medium` | `clamp(1.875rem, 4vw, 2.5rem)` (`30–40px`) / `1.1` | `-0.03em` |
| Judul Halaman (`h1`) | `font-sans font-semibold` | `22px–24px` (`text-xl md:text-2xl`) / `1.25` | `-0.02em` |
| Sub-metrik KPI (Pemasukan/Pengeluaran) | `font-mono font-medium` | `20px–22px` (`text-xl`) / `1.2` | `-0.02em` |
| Judul Section (`h2`) | `font-sans font-semibold` | `14px` (`text-sm`) / `1.4` | `-0.01em` |
| Baris Transaksi (judul/catatan) | `font-sans font-medium` | `14px` (`text-sm`) / `1.4` | normal |
| Nominal Baris Transaksi | `font-mono font-medium` | `14px` (`text-sm`) / `1.4` | `-0.02em` |
| Label Kolom / Overline | `font-sans font-medium` | `11px–12px` (`text-xs`) / `1.3` | `0.02em` (title case atau uppercase tipis, jangan terlalu rapat) |
| Metadata sekunder | `font-sans font-normal` | `12px` (`text-xs`) / `1.4` | normal |

### 2.3 Radius, Border, Shadow & Spacing (Rata, Tegas, Lega)
- **Shadow:** **`shadow-none` secara global** pada card, tombol, badge, tabel, dan tooltip. Hierarki elevasi dibangun lewat perbedaan permukaan (`#F8FAFC` vs `#FFFFFF`) dan border `1px solid #E2E8F0`. Overlay gelap transparan halus (`bg-slate-900/20`) hanya boleh dipakai sebagai backdrop modal/sheet.
- **Border Radius:**
  - `6px` (`rounded-md`): tombol, input, select, segmented tab, tooltip, toast, badge status kecil.
  - `8px` (`rounded-lg`): container panel putih, dialog desktop, popover.
  - `12px` (`rounded-t-xl`): **khusus** sudut atas bottom sheet di layar mobile.
  - `9999px` (`rounded-full`): **hanya** untuk avatar foto profil Google, titik indikator kecil (`6px`), dan track progress bar tipis (`h-1.5`).
- **Kepadatan Lega (Spacing Rhythm):**
  - Container konten desktop: `max-w-6xl mx-auto px-6 lg:px-10 py-8 lg:py-10`
  - Padding mobile: `px-4 pt-5 pb-28` (ruang aman untuk bottom nav)
  - Jarak antar section utama: `space-y-8` (`32px`) di mobile, `space-y-10` (`40px`) di desktop
  - Padding dalam panel putih: `p-5` (`20px`) di mobile, `p-6` (`24px`) di desktop
  - Tinggi baris daftar transaksi/tabel: `min-h-[56px]` di mobile, `h-[52px]` di desktop — beri jarak bernapas antar baris
  - Tinggi minimum kontrol sentuh mobile: `44px` (`h-11` atau `min-h-11`)

### 2.4 Konfigurasi Siap Pakai `app/globals.css` (Tailwind v4)
```css
@import "tailwindcss";

:root {
  color-scheme: light;
  --background: #f8fafc;
  --foreground: #0f172a;
  --card: #ffffff;
  --card-foreground: #0f172a;
  --popover: #ffffff;
  --popover-foreground: #0f172a;
  --primary: #0f172a;
  --primary-foreground: #f8fafc;
  --secondary: #f1f5f9;
  --secondary-foreground: #0f172a;
  --muted: #f1f5f9;
  --muted-foreground: #475569;
  --accent: #f1f5f9;
  --accent-foreground: #0f172a;
  --destructive: #be123c;
  --destructive-foreground: #ffffff;
  --border: #e2e8f0;
  --input: #e2e8f0;
  --ring: #0f172a;
  --radius: 0.375rem;

  /* Token semantik finansial */
  --income: #047857;
  --expense: #be123c;
  --transfer: #475569;
  --warning: #b45309;
}

@theme inline {
  --font-sans: var(--font-inter), "Inter", ui-sans-serif, system-ui, sans-serif;
  --font-mono: var(--font-ibm-plex-mono), "IBM Plex Mono", ui-monospace, monospace;

  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-card: var(--card);
  --color-card-foreground: var(--card-foreground);
  --color-popover: var(--popover);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary: var(--primary);
  --color-primary-foreground: var(--primary-foreground);
  --color-secondary: var(--secondary);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-muted: var(--muted);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent: var(--accent);
  --color-accent-foreground: var(--accent-foreground);
  --color-destructive: var(--destructive);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-border: var(--border);
  --color-input: var(--input);
  --color-ring: var(--ring);

  --color-income: var(--income);
  --color-expense: var(--expense);
  --color-transfer: var(--transfer);
  --color-warning: var(--warning);

  --radius-sm: 0.25rem;
  --radius-md: 0.375rem;
  --radius-lg: 0.5rem;
}

html,
body {
  background-color: var(--background);
  color: var(--foreground);
  overflow-x: hidden;
  -webkit-font-smoothing: antialiased;
}

.money {
  font-family: var(--font-mono);
  font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em;
}
```

---

## 3. Aturan Komposisi & Spasial (Anti-Card-Soup)

1. **Jangan buat "Nested Borders" (kotak di dalam kotak).** Jika sebuah section berada dalam panel putih ber-border (`bg-white border border-slate-200 rounded-lg`), item di dalamnya **wajib** dipisahkan dengan garis horizontal (`divide-y divide-slate-200`), **bukan** dengan card ber-border lagi.
2. **Jangan buat deretan 4 kartu KPI simetris.** Di halaman ringkasan, tampilkan Total Saldo sebagai jangkar tipografis terbuka di atas, lalu metrik sekunder (Pemasukan, Pengeluaran, Arus Bersih) dalam **satu strip horizontal** yang dipisahkan garis vertikal tipis (`md:divide-x md:divide-slate-200`) atau `border-y border-slate-200`.
3. **Asimetri grid yang fungsional:** Di desktop (`lg:`), gunakan rasio `8/4` (`lg:grid-cols-12` dengan kolom utama `lg:col-span-8` dan rail samping `lg:col-span-4`) agar mata langsung menangkap aliran utama terlebih dahulu.
4. **Satu garis aksi per header halaman:** Kiri: judul halaman (`h1`) + konteks periode singkat (mis. `Desember 2026`). Kanan: maksimal 1 tombol primer (`+ Catat` atau `+ Tambah`) dan 1 kontrol sekunder (`< Des 2026 >` atau `Export`). Jangan menumpuk 4–5 tombol aksi di header.
5. **Alignment tabel ketat:** Teks rata kiri, status ringkas rata kiri/tengah konsisten, **seluruh kolom nominal Rupiah dan saldo wajib rata kanan (`text-right`)** beserta judul kolomnya.

---

## 4. Spesifikasi Komponen UI

### 4.1 Navigasi
- **Desktop (`>= md`):** Sidebar kiri tetap lebar `w-60` (`240px`), `bg-white border-r border-slate-200`.
  - Atas: wordmark `Catatan Keuangan` + tombol lebar penuh `+ Catat transaksi` (`bg-slate-900 text-white rounded-md h-9`).
  - Item nav (`h-9 px-3 rounded-md text-sm`): aktif memakai `bg-slate-100 text-slate-900 font-medium` (tanpa aksen warna pelangi atau strip tebal berlebih). Non-aktif memakai `text-slate-600 hover:bg-slate-50 hover:text-slate-900`.
  - Ikon Lucide `size-4 stroke-[1.5]` monokrom.
  - Bawah: garis `border-t border-slate-200`, avatar kecil `28px` + nama akun Google + tombol teks `Keluar` tenang.
- **Mobile (`< md`):**
  - Top bar tipis (`h-14 bg-white border-b border-slate-200`) hanya berisi judul halaman aktif di kiri dan pemilih bulan/aksi tunggal di kanan (tanpa hamburger ramai).
  - Bottom Navigation fixed (`bg-white border-t border-slate-200 pb-[env(safe-area-inset-bottom)]`), 5 slot rata: `Beranda`, `Riwayat`, tombol `+` persegi-lembut `rounded-md bg-slate-900 text-white h-10 w-10` (rata selaras bar, bukan tombol raksasa melayang), `Dompet`, `Lainnya`.

### 4.2 Input & Form Nominal Rupiah
- Label selalu di atas input (`text-xs font-medium text-slate-700 mb-1.5`), bukan floating label.
- Input standar: `h-11 md:h-10 bg-white border border-slate-200 rounded-md px-3 text-sm text-slate-900 focus-visible:ring-1 focus-visible:ring-slate-900 focus-visible:border-slate-900`.
- **Input Nominal Utama (Bottom Sheet / Dialog `+ Catat`):**
  - Tampilan fokus besar tanpa border kotak berisik: baris dengan prefix `Rp` (`text-slate-400 font-mono text-xl`) di kiri dan angka besar (`text-3xl font-mono font-medium tabular-nums text-slate-900`) dengan garis bawah `border-b border-slate-300 focus-within:border-slate-900`.
  - Gunakan `inputMode="numeric"` dan pemisah ribuan titik otomatis saat mengetik.
- **Tab tipe transaksi (`Keluar` | `Masuk` | `Transfer`):** Gunakan segmented control netral (`bg-slate-100 p-1 rounded-md`), item aktif `bg-white text-slate-900 rounded-[4px] border border-slate-200/80` (tanpa shadow dan tanpa warna latar merah/hijau penuh).

### 4.3 Daftar & Tabel Transaksi
- **Dikelompokkan per tanggal:** Header grup tanggal berlatar `bg-slate-50/80 border-y border-slate-200 px-4 py-2` berisi tanggal di kiri (`text-xs font-medium text-slate-600`) dan subtotal arus bersih hari itu di kanan (`font-mono text-xs tabular-nums text-slate-600`).
- **Baris transaksi:** **Jangan** beri lingkaran/kotak ikon warna-warni. Cukup 1 ikon outline kecil `size-4 text-slate-400` di kiri (opsional/halus) atau langsung teks rapi:
  - Kiri: Nama kategori (`text-sm font-medium text-slate-900`), di bawahnya meta satu baris `Dompet · Catatan singkat` (`text-xs text-slate-500 truncate`). Untuk transfer: `BCA -> GoPay` dengan catatan `Biaya admin Rp 2.500` bila ada.
  - Kanan: Nominal `font-mono text-sm font-medium tabular-nums` (`+Rp ...` hijau `#047857`, `-Rp ...` merah `#BE123C`, transfer abu `#475569`).
  - Hover desktop: `hover:bg-slate-50`. Klik baris membuka panel edit / detail.

### 4.4 Badge, Status & Progress Bar
- **Hindari badge spam:** Di daftar transaksi, **tidak perlu** menampilkan pill `EXPENSE`, `INCOME`, `BANK`, atau `E-WALLET` berwarna di setiap baris. Cukup teks polos metadata (`text-xs text-slate-500`).
- Jika status wajib ditonjolkan (mis. `Lunas`, `Lewat batas`, `Jatuh tempo`, `Nonaktif`), gunakan maksimal **1 teks kecil** `text-[11px] font-medium` dengan border tipis netral `border border-slate-200 bg-slate-50 text-slate-600 rounded-[4px] px-1.5 py-0.5` (atau teks merah `#BE123C` tanpa background tebal untuk kasus lewat batas).
- **Progress Bar Anggaran:** Track `h-1.5 rounded-full bg-slate-100`, fill tajam tanpa gradasi:
  - `< 80%`: `bg-slate-800` (netral tenang)
  - `80–99%`: `bg-amber-700` (`#B45309`)
  - `>= 100%`: `bg-rose-700` (`#BE123C`)

### 4.5 Empty State, Loading & Toast
- **Empty State:** Teks singkat tenang di tengah container dengan border dashed halus (`border border-dashed border-slate-300 rounded-lg p-10`), 1 kalimat judul (`Belum ada transaksi di bulan ini`), 1 kalimat penjelas, dan 1 tombol sekunder/primer (`Catat transaksi`). Tanpa ilustrasi SVG besar.
- **Loading Skeleton:** Blok datar `bg-slate-100 rounded-md animate-pulse` yang menyerupai bentuk baris tabel/angka asli. Jangan tampilkan spinner penuh layar