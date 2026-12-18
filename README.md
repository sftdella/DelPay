# DelPay — Smart Digital Payment

> **One Platform. Every Payment.**
> Aplikasi web **simulasi** pembayaran digital untuk UAS Pemrograman Web 2.

DelPay adalah platform pembayaran digital untuk konsumen. Pengguna dapat membayar tagihan listrik PLN, air PDAM, internet, seminar/event, biaya kuliah (SPP/UKT), serta membeli pulsa dan paket data. Pembayarannya bisa melalui Virtual Account, QRIS, atau Teller/Kasir.

> ⚠️ **Seluruh transaksi adalah SIMULASI.** Aplikasi ini tidak terhubung ke bank, QRIS, payment gateway, atau penyedia layanan mana pun. Semua nama, nomor pelanggan, nomor VA, kode QR, dan kode bayar bersifat fiktif.

---

## 1. Tujuan Aplikasi

- Menerapkan HTML5, CSS3, dan Vanilla JavaScript (ES6+) tanpa framework.
- Mengimplementasikan desain UI/UX dari Google Stitch (`reference/DelPay-UI-Reference.pdf`, 30 halaman) secara responsif.
- Membangun alur pembayaran lengkap, dari cek tagihan sampai pemilihan metode, status, dan bukti pembayaran, dengan data yang tersimpan permanen di **LocalStorage**.

## 2. Teknologi

| Bagian | Teknologi |
|---|---|
| Struktur | HTML5 semantik (Single Page Application) |
| Tampilan | CSS3 murni: custom properties (design tokens), Grid, Flexbox, media query, `@media print` |
| Logika | Vanilla JavaScript ES6+ (modul berbasis IIFE, tanpa framework/library) |
| Penyimpanan | `window.localStorage` (prefix kunci `delpay:`) |
| Font | Google Fonts **Plus Jakarta Sans** (fallback ke font sistem jika offline) |
| Ikon | SVG inline bergaya Lucide (disimpan lokal di `js/icons.js`, tidak butuh CDN) |

Tidak memakai React/Vue/Angular, Bootstrap/Tailwind, backend, maupun database server.

## 3. Struktur Folder

```text
DelPay/
├── assets/
│   ├── logo-delpay.png         # Logo asli (tidak diubah)
│   ├── logo-delpay-trim.png    # Salinan logo asli tanpa padding transparan (untuk header)
│   └── favicon.png             # Simbol "D" yang dipotong dari logo asli
├── css/
│   ├── style.css               # Design tokens, reset, app shell, topbar, bottom nav
│   ├── components.css          # Kartu, tombol, form, badge, tab, state, toast, modal, struk
│   └── responsive.css          # Tablet (≥768px), desktop (≥1024px), dan aturan cetak
├── js/
│   ├── utils.js                # Format rupiah/tanggal, escape HTML, clipboard, dll.
│   ├── icons.js                # Ikon SVG
│   ├── data.js                 # Data master & seed data simulasi
│   ├── storage.js              # Lapisan LocalStorage (CRUD, status, reset)
│   ├── ui.js                   # Komponen bersama: header, navigasi, badge, toast, dialog, QR
│   ├── router.js               # Hash router (#/path/:param?query)
│   ├── dashboard.js            # Beranda
│   ├── bills.js                # Bayar Tagihan: PLN, PDAM, Internet, Seminar/Event
│   ├── education.js            # Biaya Kuliah / SPP
│   ├── topup.js                # Pulsa & Paket Data
│   ├── payment.js              # Konfirmasi, metode (VA/QRIS/Teller), status
│   ├── transactions.js         # Riwayat, detail transaksi, bukti pembayaran
│   └── app.js                  # Bootstrap aplikasi & event global
├── reference/
│   └── DelPay-UI-Reference.pdf # Referensi desain (tidak diubah)
├── index.html
└── README.md
```

## 4. Cara Menjalankan

**Opsi A, paling mudah:** buka `index.html` langsung di Google Chrome (double-click, atau drag file ke jendela Chrome). Semua script memakai `<script>` biasa (bukan ES module), jadi aplikasi tetap berjalan lewat `file://`.

**Opsi B, dengan server lokal (disarankan saat demo):**

- VS Code: pasang ekstensi **Live Server**, klik kanan `index.html` → *Open with Live Server*.
- Atau lewat terminal di folder project:
  ```bash
  python -m http.server 5500
  ```
  lalu buka `http://localhost:5500`.

> Data LocalStorage disimpan per alamat. Data di `file://` dan di `http://localhost:5500` terpisah.

Untuk menguji tampilan mobile: Chrome DevTools (`F12`) → *Toggle device toolbar* (`Ctrl+Shift+M`) → pilih lebar **390px**, **768px**, atau **1440px**.

## 5. Daftar Fitur

### Dashboard (Beranda)
- Pengguna simulasi **Seftia Della** (avatar **SD**), konsisten di sapaan, header, dan profil.
- **Jam & tanggal WIB real-time** (contoh: *Jumat, 18 Desember 2026 • 16.30 WIB*) yang diperbarui otomatis tanpa refresh.
- Sapaan mengikuti jam WIB: 05.00–10.59 *pagi*, 11.00–14.59 *siang*, 15.00–17.59 *sore*, 18.00–04.59 *malam*.
- Kartu **Saldo DelPay (Simulasi)** dengan waktu pembaruan aktual.
- **Ringkasan bulan ini**: total transaksi, status (semua berhasil / ada yang diproses / ada yang gagal), total pengeluaran (hanya transaksi berhasil).
- **Tagihan jatuh tempo terdekat**, dihitung otomatis dari tagihan dan cicilan yang belum lunas, dengan label sisa waktu (mis. *Jatuh tempo hari ini*), dan bisa diklik.
- Quick access 5 layanan, kartu promo, 3 transaksi terbaru, dan informasi layanan.
- Notifikasi (ikon lonceng) dan menu profil berisi **Reset Data Simulasi**.

### Bayar Tagihan (PLN, PDAM, Internet, Seminar/Event)
- Hub kategori dan halaman form khusus per kategori.
- PLN **Pascabayar** dan **Token Prabayar** (pilih nominal token; nomor token terbit setelah pembayaran berhasil).
- PDAM dengan pilihan wilayah, Internet dengan pilihan penyedia.
- Validasi input, loading state (skeleton), dan hasil pengecekan lengkap: pokok, denda, admin, jatuh tempo, total.
- Kondisi: **ditemukan**, **tidak ditemukan**, **sudah lunas**, **sedang diproses**, **input tidak valid**, **wilayah/penyedia tidak cocok**, **terlambat (overdue)**.
- Label jatuh tempo dinamis: *Jatuh tempo hari ini*, *Besok*, *3 hari lagi*, *2 minggu lagi*, *1 bulan lagi*, *Terlambat 3 hari*. Tagihan terlambat tetap bisa dibayar dan diberi tanda merah; tagihan lunas tidak bisa dibayar ulang.

### Biaya Kuliah / SPP
- Cari berdasarkan **NIM** atau **nomor invoice**.
- Profil mahasiswa, program studi, fakultas, tahun akademik, total tunggakan.
- Daftar cicilan dengan checkbox **multi-pilih**, kalkulasi total otomatis, dan label sisa waktu jatuh tempo.
- Cicilan yang **lunas** atau **sedang diproses** dikunci dan tidak bisa dibayar ulang (divalidasi ulang sebelum pembayaran).
- Kondisi: NIM tidak ditemukan, invoice tidak ditemukan, semua cicilan lunas.

### Pulsa & Paket Data
- 6 provider: Telkomsel, XL, Indosat, Tri, Smartfren, Axis.
- Nomor HP menerima format `08…`, `+62…`, `62…`, maupun nomor dengan spasi/tanda hubung.
- **Deteksi operator otomatis** dari prefix, dengan peringatan bila provider yang dipilih tidak cocok dengan nomor.
- Tab **Pulsa Reguler** (nominal, masa aktif, harga) dan **Paket Data** (per provider).
- Preview transaksi dan error state nomor tidak valid (aturan: 10–13 digit, diawali 08).

### Sistem Pembayaran
1. **Konfirmasi:** rincian layanan, tanggal & waktu aktual (WIB), dan total, dengan opsi membatalkan.
2. **Metode:**
   - **Virtual Account:** bank BCA/BNI/Mandiri/BRI, nomor VA simulasi, tombol salin, instruksi, tombol "Saya Sudah Transfer".
   - **QRIS:** QR simulasi (berlabel *SIMULASI — bukan QRIS pembayaran sungguhan*), nominal, **countdown 5 menit** yang tetap berjalan meski halaman di-refresh, tombol cek status. Ada juga tombol "Simulasikan waktu habis" untuk demo.
   - **Teller/Kasir:** kode bayar `DLP-XXXX-XXXX`, tombol salin, lokasi gerai simulasi, instruksi.
3. **Status:** **Sedang Diproses → Berhasil / Gagal**.
   - "Perbarui Status" mengonfirmasi pembayaran (status menjadi **Berhasil**, tagihan/cicilan menjadi **Lunas**).
   - "Simulasikan pembayaran gagal" atau QRIS kedaluwarsa mengubah status menjadi **Gagal**.
   - "Coba Lagi" / "Ulangi Pembayaran" mengulang transaksi gagal **dengan ID yang sama**, sehingga tidak ada transaksi ganda.
4. **Bukti:** struk digital.

### Riwayat & Bukti Transaksi
- Daftar transaksi dari LocalStorage, diurutkan dari yang terbaru.
- Filter **kategori** dan **status** (tersimpan di URL), serta empty state.
- Detail transaksi untuk status berhasil, diproses, dan gagal.
- **Bukti pembayaran**: logo, status, ID, waktu, layanan, pelanggan, metode, pokok, denda, admin, total.
- Waktu transaksi satu sumber (waktu lunas, atau waktu dibuat bila belum lunas), sehingga Riwayat, Detail, Status, dan Bukti selalu menampilkan tanggal & jam yang sama.
- **Cetak struk** dengan `window.print()`. Saat dicetak hanya struk yang muncul (navigasi dan tombol disembunyikan).

## 6. Cara Menggunakan (Skenario Demo)

1. **Bayar tagihan PLN:** Beranda → *Listrik PLN* → biarkan `538410294812` → **Cek Tagihan PLN** → **Lanjutkan Pembayaran** → **Konfirmasi & Pilih Metode** → pilih bank → **Saya Sudah Transfer** → **Perbarui Status** → **Lihat Bukti Pembayaran** → **Cetak Struk**.
2. Cek ulang nomor yang sama: tagihan tampil **Sudah Lunas**.
3. **QRIS gagal lalu ulangi:** bayar tagihan event `EVT-2026-9941` → tab **QRIS** → *Simulasikan waktu habis* → status **Gagal** → **Coba Lagi** → pilih metode lain → selesaikan.
4. **SPP beberapa cicilan:** menu *Kuliah* → NIM `231011401012` → centang Cicilan 2 & 3 → total otomatis Rp 3.250.000 → bayar. Cari NIM yang sama lagi: muncul **Semua Cicilan Lunas**.
5. **Pulsa:** menu *Pulsa* → ketik `0818 0944 5512` (otomatis XL) → tab **Paket Data** → pilih paket → **Beli Paket Data**.
6. **Riwayat:** menu *Riwayat* → coba filter → buka **Detail** / **Cetak Bukti**.
7. **Reset:** klik avatar (pojok kanan atas) atau tombol di sidebar desktop → **Reset Data Simulasi**.

## 7. Data Simulasi untuk Pengujian

### Tagihan

Jatuh tempo dihitung relatif terhadap tanggal saat aplikasi dibuka (WIB), jadi tanggal yang tampil akan berbeda sesuai hari pengujian. Kolom *Kondisi* menunjukkan posisinya saat data dibuat.

| Layanan | Nomor | Pilihan | Kondisi |
|---|---|---|---|
| PLN Pascabayar | `538410294812` | — | Milik akun utama. Belum dibayar (Rp 345.000), jatuh tempo 7 hari lagi |
| PLN Pascabayar | `538410551203` | — | Terlambat 3 hari, ada denda |
| PLN Pascabayar | `53841077889` | — | Sudah lunas |
| PLN Pascabayar | `538410000000` | — | Tidak ditemukan |
| PLN Token | `14234567890` (milik akun utama), `32109876543` | Tab *Token Prabayar* | Meter aktif |
| PDAM | `8820194401` | Tirta Jaya (DKI Jakarta) | Milik akun utama. Belum dibayar, 3 hari lagi |
| PDAM | `8820194402` | Tirta Jaya (DKI Jakarta) | Sedang diproses (Teller), 2 minggu lagi |
| PDAM | `8820194403` | Tirta Jaya (DKI Jakarta) | Sudah lunas |
| PDAM | `7710023456` | Tirtawening (Bandung) | Terlambat 10 hari + denda (pilih wilayah lain → tidak ditemukan) |
| Internet | `122809114502` | IndiHome Fiber | Milik akun utama. Jatuh tempo hari ini (riwayat: 1x gagal) |
| Internet | `8800112233` | Biznet Home | Sudah lunas |
| Internet | `131100224466` | CBN Fiber | Belum dibayar, 1 bulan lagi |
| Seminar/Event | `EVT-2026-9941` | — | Milik akun utama. Menunggu bayar, besok |
| Seminar/Event | `EVT-2026-7720` | — | Menunggu bayar, 2 minggu lagi |
| Seminar/Event | `EVT-2026-1205` | — | Milik akun utama. Sudah lunas |

### Mahasiswa

| NIM | Nama | Kondisi |
|---|---|---|
| `231011401012` | Seftia Della Fiisyatir Rodhiah — Teknik Informatika, Universitas Pamulang (mahasiswa utama) | Cicilan 1 lunas, cicilan 2 (2 minggu lagi) & 3 (1 bulan lagi) belum |
| `202210301077` | Salsabila Rahma | Semua cicilan belum lunas (3 hari, 1 bulan, 2 bulan lagi) |
| `202310401045` | Rizky Pratama | Semua cicilan lunas |
| `202399990000` | — | Tidak ditemukan |

Invoice: `INV-2026-01` s.d. `INV-2026-03`, `INV-2026-11` s.d. `INV-2026-13`, `INV-2026-21` s.d. `INV-2026-23`.

### Nomor HP

`081234567890` (Telkomsel), `081809445512` (XL), `085612345678` (Indosat), `089512345678` (Tri), `088112345678` (Smartfren), `083123456789` (Axis), `0812-abc` (contoh tidak valid).

### Struktur LocalStorage

| Kunci | Isi |
|---|---|
| `delpay:user` | Profil & saldo simulasi |
| `delpay:bills` | Tagihan PLN/PDAM/Internet/Event beserta status lunas |
| `delpay:plnMeters` | Meter PLN prabayar |
| `delpay:students` | Mahasiswa & cicilan (mahasiswa utama: NIM `231011401012`) |
| `delpay:products` | Provider, nominal pulsa, paket data |
| `delpay:transactions` | Seluruh transaksi + status |
| `delpay:counter` | Penghitung ID transaksi unik (`TRX-YYYYMMDD-NNNN`) |
| `delpay:checkout` | Draft pembayaran yang sedang berjalan |
| `delpay:prefs`, `delpay:seenNotif`, `delpay:version` | Preferensi, notifikasi terbaca, versi skema (saat ini 5) |
| `delpay:dueAnchor` | Tanggal (WIB) terakhir jadwal jatuh tempo simulasi diperbarui |

Tanggal transaksi awal (seed) dibuat relatif terhadap waktu aplikasi pertama kali dibuka, supaya ringkasan "bulan ini" selalu berisi data. Tidak ada PIN atau password yang disimpan.

### Waktu & Jatuh Tempo

- Semua tanggal dan jam memakai zona **Asia/Jakarta (WIB, UTC+7)**, apa pun zona waktu perangkatnya. Format: *18 Desember 2026*, jam 24 jam *16.30 WIB*.
- `dueDate` (format `YYYY-MM-DD`) adalah sumber kebenaran. Label sisa waktu dihitung saat ditampilkan, sehingga aman terhadap pergantian bulan dan tahun.
- Jadwal tagihan simulasi ada di `Data.schedule()` (`js/data.js`), dipakai bersama oleh seed baru dan migrasi.
- Bila aplikasi dibuka lagi lebih dari 7 hari sejak jadwal terakhir, jatuh tempo tagihan/cicilan simulasi yang **belum dibayar** disesuaikan ulang agar demo tetap relevan.

### Migrasi Data Lama

Data dari versi sebelumnya (skema 3 dan 4) **tidak dihapus**. Saat aplikasi dibuka, migrasi otomatis:
- mengganti identitas akun lama menjadi *Seftia Della* (saldo tetap);
- mengganti mahasiswa utama lama (NIM `202310401128`) menjadi *Seftia Della Fiisyatir Rodhiah* (NIM `231011401012`), dengan status cicilan tetap. Bila keduanya sempat tersimpan bersamaan, datanya digabung tanpa mahasiswa atau invoice ganda. Pencarian hanya memakai NIM baru;
- mengganti nama pemilik lama pada tagihan, meter PLN, transaksi, dan draft pembayaran milik akun utama menjadi nama lengkap. Nama lama yang dikenali: *Nadia Putri*, *Nadia Putri Maharani*, *Budi Santoso*, *Siti Aminah*, dan nama tampilan singkat, tanpa peduli huruf besar/kecil, spasi ganda, atau tanda baca. Hanya field nama yang berubah, dan nama sebelumnya disimpan di `migratedFrom`;
- menyesuaikan relasi transaksi SPP lama milik mahasiswa utama (nama, NIM, program studi, universitas) ke identitas baru. ID, status, nominal, metode, dan tanggal transaksi tidak berubah, dan identitas sebelumnya disimpan di field `migratedFrom` sebagai jejak audit;
- perbaikan identitas ini idempoten dan dijalankan setiap aplikasi dibuka, jadi aman bila halaman di-refresh berkali-kali. Data tidak pernah dihapus karena perbedaan versi.
- memperbarui jatuh tempo, periode, dan tahun akademik hanya untuk tagihan/cicilan yang **belum dibayar**;
- tidak mengubah transaksi (ID, status, nominal, riwayat, tanggal), tagihan lunas, maupun cicilan lunas.

## 8. Keterbatasan

- Semua data dan pembayaran bersifat simulasi. Tidak ada transfer dana sungguhan, dan QR code tidak bisa dipindai untuk membayar.
- Status pembayaran berubah karena interaksi pengguna ("Perbarui Status" / "Simulasikan gagal"), bukan karena notifikasi dari bank.
- Saldo DelPay hanya untuk tampilan dan tidak berkurang, karena pembayaran dilakukan lewat VA/QRIS/Teller (sumber dana eksternal).
- Promo bebas biaya admin hanya informasi. Biaya admin tetap mengikuti data tagihan, sesuai desain referensi.
- Tagihan dan transaksi milik akun utama (PLN `538410294812`, meter token `14234567890`, PDAM `8820194401`, IndiHome `122809114502`, event `EVT-2026-9941`/`1205`, pulsa & paket data nomor `081234567890`) memakai nama lengkap pemilik akun, *Seftia Della Fiisyatir Rodhiah*. Nama tampilan singkat *Seftia Della* (avatar SD) hanya dipakai di sapaan dan header. Nama pelanggan dummy lain tidak diubah.
- Data hanya tersimpan di browser dan perangkat yang sama. Membersihkan data browser akan menghapusnya, lalu seed dibuat ulang otomatis.
- Satu akun simulasi saja (tanpa login/registrasi).
- Validasi berjalan di sisi klien karena tidak ada server. Sebelum transaksi dibuat, nominal dihitung ulang dari data tagihan, cicilan, nominal token, atau katalog produk, dan status transaksi hanya boleh berpindah *Diproses → Berhasil/Gagal*. Namun pengguna tetap bisa mengubah isi LocalStorage di perangkatnya sendiri, jadi ini bukan pengganti validasi server pada sistem pembayaran nyata.
- Tombol "Salin" memakai Clipboard API. Pada beberapa browser yang membatasi clipboard, akan muncul pesan untuk menyalin manual.
- Font Plus Jakarta Sans dimuat dari Google Fonts. Tanpa internet, aplikasi tetap berjalan dengan font sistem.
