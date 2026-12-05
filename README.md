# BukuBon (Buku Kasbon Warung Digital)

> **"Catat dan tagih utang kasbon pelanggan dalam hitungan detik, tanpa buku hilang dan tanpa rasa canggung."**

BukuBon adalah aplikasi web kasbon digital *mobile-first* (desain optimal pada lebar 360px) dan *offline-first* yang dirancang khusus untuk pemilik warung kelontong, warung makan, dan toko kecil di Indonesia. Aplikasi ini berfokus tunggal pada manajemen piutang kasbon pelanggan (*receivables*).

---

## 📱 Fitur Utama (MVP Scope)

1. **Onboarding Cepat (Maks 3 Langkah)**
   - Pendaftaran nama warung, pengaturan jatuh tempo bawaan (default 7 hari), dan batas kasbon standar toko (opsional).
   - Dapat dilewati (*skippable*) langsung ke beranda dengan nilai bawaan.

2. **Manajemen Pelanggan**
   - Tambah & ubah pelanggan (Nama wajib, nomor WhatsApp opsional dengan pemformatan otomatis internasional `0812...` -> `+62812...`).
   - Pencegahan nomor WhatsApp duplikat dalam satu warung.
   - Dukungan batas kasbon kustom per pelanggan (*override*).
   - Dukungan persetujuan kirim pesan (*consent*) dan opsi berhenti (*opt-out*) sesuai regulasi UU Pelindungan Data Pribadi (UU PDP).

3. **Pencatatan Utang Cepat (Under 10 Detik / 2 Ketukan)**
   - Pelanggan -> Nominal -> Simpan.
   - Papan angka (*numeric input*) dengan chip cepat (+Rp5.000, +Rp10.000, +Rp20.000, +Rp50.000, +Rp100.000).
   - Jatuh tempo terisi otomatis (H+7 hari) dan dapat diubah.
   - Catatan keterangan barang belanjaan dan upload foto nota/bon fisik.
   - **Peringatan Batas Kasbon**: jika penambahan utang melebihi batas, dialog peringatan interaktif muncul dengan tombol *"Lanjutkan"* atau *"Batal"* (memperingatkan, tidak memblokir).
   - Opsi langsung kirim bukti catatan via WhatsApp setelah kasbon disimpan.
   - Notifikasi snackbar dengan tombol **Batal (Undo)** instan.

4. **Pencatatan Pembayaran & Alokasi FIFO (First-In, First-Out)**
   - Pembayaran sebagian (*partial*) atau pelunasan penuh (*full payment* dengan 1-tap "Bayar Lunas").
   - Metode: Tunai, Transfer, atau QRIS.
   - Pembayaran dialokasikan otomatis ke utang paling lama terlebih dahulu (**FIFO**) menggunakan entitas `PaymentAllocation`.
   - Menolak *overpayment* (pembayaran melebihi sisa utang) dengan pesan kesalahan yang jelas dan manusiawi.
   - Saat saldo mencapai Rp0, pelanggan ditandai berstatus **Lunas**, dan pengingat terjadwal otomatis dihentikan.
   - Notifikasi snackbar dengan tombol **Batal (Undo)** instan.

5. **Koreksi & Pembatalan (Non-Destructive Void)**
   - Tidak pernah menghapus data secara permanen (*hard delete*).
   - Pembatalan transaksi utang atau pembayaran membuat transaksi pembalik dan mencatat jejak audit (*AuditLog*) lengkap (siapa, kapan, objek, nilai lama, nilai baru, alasan).

6. **Pengingat WhatsApp (Reminders)**
   - **Mode Kirim Manual**: Tombol "Tagih WA" langsung membuka aplikasi WhatsApp via tautan `wa.me` dengan pesan sopan siap kirim, lalu mencatatnya ke riwayat.
   - **Penjadwal Pengingat Otomatis**:
     * Jadwal bertingkat: H-1 (Ramah), Hari H (Jatuh tempo), dan H+3 (Tegas).
     * Jendela jam kirim sopan: **08:00 - 19:00 WIB**.
     * Batasan: Maksimal 1 pesan per pelanggan per hari, maksimal 4 pesan per catatan utang.
     * Otomatis berhenti jika utang lunas atau pelanggan telah memilih *opt-out*.
     * Simulator pengiriman otomatis dengan adapter `MockWhatsAppAdapter` yang mencatat status terkirim di riwayat.
     * Setiap pesan menyertakan instruksi berhenti: *"Ketik STOP untuk berhenti menerima pengingat ini."*

7. **Konfirmasi Utang oleh Pelanggan**
   - Status catatan utang: `Belum dikonfirmasi`, `Dikonfirmasi`, atau `Disanggah`.
   - Pemilik warung dapat melihat alasan sanggahan langsung dari profil pelanggan.

8. **Portal Pelanggan Publik (`#/p/:token`)**
   - Halaman ringan tanpa login yang diakses pelanggan lewat WhatsApp.
   - Menampilkan nama warung, saldo, riwayat belanja, dan nota.
   - Tombol interaktif **"Benar"** dan **"Tidak Sesuai"** (dengan formulir alasan sanggahan).
   - Token acak 128-bit unik per pelanggan. Pemilik dapat memperbarui (*regenerate*) token kapan saja untuk mencabut akses lama.

9. **Beranda & Dasbor Piutang**
   - Total Piutang belum lunas.
   - Jumlah dan nominal utang jatuh tempo hari ini dan utang telat (*overdue*).
   - **Top 5 Pelanggan Paling Telat** dengan tunggakan terlama sebagai prioritas penagihan.
   - Filter cepat (Hanya Bersaldo vs Semua, Utang Telat, Jatuh Tempo Hari Ini) dan pencarian nama/nomor WA instan.

10. **Data Contoh Realistis (Seed Data)**
    - Tombol *"Muat Data Contoh"* di menu Pengaturan menyediakan 8 profil pelanggan Indonesia dengan status bervariasi: Telat menahun, Jatuh tempo hari ini, Belum jatuh tempo, Lunas, Disanggah, Over-limit kasbon, Tanpa WhatsApp, dan Pelanggan yang telah Opt-Out.

---

## 🛠️ Arsitektur & Teknologi

- **Frontend:** React 18, TypeScript, Tailwind CSS, shadcn/ui primitives, Lucide React icons.
- **Design system:** Shared shadcn-based Button, Input, Select, Textarea, Card, and Badge components; bespoke navigation, dashboard, and quick-entry layouts remain purpose-built where that better serves the workflow.
- **Tampilan Responsif:** Layout desktop dan navigasi mobile menyesuaikan ukuran layar secara otomatis tanpa tombol pergantian mode.
- **Build Tool:** Vite 6.
- **Penyimpanan Offline-first:** IndexedDB via [Dexie.js](https://dexie.org/). Berjalan 100% tanpa internet.
- **Testing:** [Vitest](https://vitest.dev/) (32 unit & integration tests covering balance, FIFO, debt status, reminder scheduler, phone formatter, and end-to-end journey).
- **PWA:** Manifest PWA (`manifest.json`) dengan ikon aplikasi BukuBon, meta tags, dan service worker yang menyimpan app shell serta aset statis agar aplikasi dapat dibuka kembali saat offline. Data transaksi tetap disimpan lokal di IndexedDB.

### Struktur Folder

```
src/
├── data/
│   ├── models.ts               # Tipe data & entitas TypeScript
│   ├── db.ts                   # Definisi skema Dexie IndexedDB
│   ├── seedData.ts             # 8 data pelanggan contoh realistis
│   └── repositories/           # Repositori terisolasi (Store, Customer, Debt, Payment, Reminder, Audit)
├── features/
│   ├── logic/
│   │   ├── balanceCalculator.ts# Perhitungan saldo & evaluasi batas kredit
│   │   ├── fifoAllocator.ts    # Alokasi pembayaran FIFO & proteksi overpayment
│   │   ├── debtStatus.ts       # Status utang (Belum jatuh tempo, Jatuh tempo, Telat, Lunas)
│   │   ├── reminderScheduler.ts# Aturan jadwal, jendela waktu, & template pesan sopan
│   │   ├── phoneFormatter.ts   # Pemformat nomor HP Indonesia (+62)
│   │   ├── moneyFormatter.ts   # Pemformat integer Rupiah (Rp25.000)
│   │   └── __tests__/          # Rangkaian unit test dan pengujian alur end-to-end
│   └── adapters/
│       └── whatsappAdapter.ts  # Abstraksi IWhatsAppAdapter, deep link wa.me, & Mock Adapter
├── ui/
│   ├── components/             # Header, BottomNav, StatusBadge, QuickAmountChips, ConfirmModal, Snackbar
│   └── screens/                # Onboarding, Home, CustomerList, CustomerDetail, CustomerForm, RecordDebt, RecordPayment, Reminders, Settings, CustomerPortal
├── App.tsx                     # Routing & state controller
├── main.tsx                    # React DOM root mounting
└── index.css                   # Tailwind base & utilities
```

---

## 🚀 Petunjuk Menjalankan Aplikasi

### Kebutuhan Sistem
- Node.js versi 18 ke atas (Direkomendasikan v20+)
- npm versi 9 ke atas

### 1. Instalasi Dependensi
```bash
npm install
```

### 2. Menjalankan Aplikasi Lokal (Development Server)
```bash
npm run dev
```
Buka browser pada alamat yang ditampilkan (biasanya `http://localhost:5173`).

### 3. Menjalankan Unit Test & Integration Test
```bash
npm test
```
Seluruh 32 unit test (perhitungan saldo, alokasi FIFO, status jatuh tempo, penjadwalan pesan, format nomor, dan alur end-to-end) akan dieksekusi menggunakan Vitest.

### 4. Build untuk Produksi
```bash
npm run build
```
Hasil kompilasi dan bundel statis akan berada pada direktori `dist/`.

---

## 🔍 Ringkasan Implementasi: Real vs Mock vs Backend Ready

| Modul | Status Implementasi Saat Ini | Kesiapan untuk Backend Mendatang (PostgreSQL + Node.js) |
|---|---|---|
| **Data Storage** | Berjalan penuh secara lokal menggunakan IndexedDB (Dexie). Data tersimpan permanen di peramban pengguna. | Seluruh pemanggilan data diisolasi ke dalam layer Repository (`customerRepository`, `debtRepository`, dll.). Ketika REST API backend siap, fungsi repositori cukup diubah memanggil `fetch('/v1/...')` tanpa perlu mengubah antarmuka UI. |
| **Kirim WA Manual** | **100% Nyata**. Menggunakan protokol resmi `https://wa.me/628...?text=...` yang membuka aplikasi WhatsApp pengguna dengan pesan sopan dan link portal. | Tidak memerlukan backend, tetap dapat digunakan selamanya sebagai alternatif hemat biaya. |
| **Kirim WA Otomatis** | **Disimulasikan** menggunakan `MockWhatsAppAdapter` dengan scheduler dan aturan bisnis lengkap (jam kirim 08-19 WIB, batasan pesan, opt-out). | Antarmuka `IWhatsAppAdapter` sudah dirancang standar. Di backend, fungsi ini dapat dihubungkan ke penyedia resmi (BSP) seperti WhatsApp Business Cloud API, Twilio, Infobip, atau Qiscus. |
| **Portal Pelanggan** | **Berfungsi Lokal** via URL Hash `#/p/:token`. Pelanggan dapat menekan Benar/Sanggah, dan perubahan langsung tersimpan ke IndexedDB. | Disertai komentar penanda `[TODO Backend]`. Pada versi produksi, endpoint `GET /p/:token` dan `POST /p/:token/confirm` akan disajikan oleh server backend Node.js yang membaca basis data PostgreSQL toko. |
| **Jejak Audit (AuditLog)** | **100% Nyata** tersimpan lokal. Transaksi pembatalan (*void*) tidak menghapus data, melainkan membuat entri log jejak audit lengkap. | Siap disinkronisasi ke tabel `audit_logs` di PostgreSQL. |
