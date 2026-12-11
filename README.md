# KeuanganKu — Aplikasi Pencatat Keuangan & Wishlist (PWA)

Aplikasi web **Progressive Web App (PWA)** berdesain *mobile-first* yang berjalan **100% offline-first** di HP (menyimpan seluruh data dan foto secara lokal menggunakan **IndexedDB** + **Service Worker**).

## Fitur Utama

1. **Pencatatan Pengeluaran & Tag Impulsif Wajib**
   - Input nominal (Rupiah), kategori (`Makan`, `Transport`, `Hiburan`, `Tagihan`, `Lainnya`), tanggal, dan catatan.
   - **Wajib pilih sebelum simpan**: **Kebutuhan (Non-Impulsif)** atau **Pembelian Impulsif** (tanpa pilihan default agar pengguna sadar sebelum mencatat).
   - Edit & hapus riwayat transaksi, plus filter per tipe dan kategori.

2. **Dashboard & Rekapan Perbandingan**
   - Ringkasan total pengeluaran **Hari Ini**, **Minggu Ini**, dan **Bulan Ini**.
   - Grafik Donut SVG & persentase perbandingan **Impulsif vs Kebutuhan** (filter Hari / Minggu / Bulan / Semua).
   - Rincian pengeluaran terbesar berdasarkan kategori.

3. **Sistem Wishlist & Pemantauan Tabungan**
   - Tambah barang impian (nama, harga target, foto lokal opsional atau ikon preset).
   - Setor / tambah tabungan khusus per barang wishlist beserta riwayat setorannya.
   - Progress bar visual (`%`) dan sisa nominal yang dibutuhkan hingga target tercapai.

4. **Backup & Restore Data Lokal**
   - Ekspor dan impor seluruh data ke file `.json` melalui menu Pengaturan.

---

## Cara Menjalankan di Komputer (Lokal)

Anda bisa langsung menjalankan aplikasi dengan dua cara:
1. **Klik ganda `index.html`**: Langsung berjalan di browser (data tersimpan di penyimpanan browser lokal).
2. **Klik ganda `jalankan-lokal.bat`**: Menjalankan server lokal di `http://127.0.0.1:8765/` (direkomendasikan jika ingin menguji fitur instalasi PWA dan Service Worker offline di PC).

---

## Cara Upload ke GitHub & Pasang di HP

Aplikasi ini dibuat dengan HTML/CSS/JS statis murni tanpa langkah build, sehingga bisa langsung di-host di **GitHub Pages**.

### 1. Upload ke GitHub
1. Buat repository baru di GitHub (misalnya `AplikasiKeuanganKu`).
2. Upload seluruh file aplikasi (`index.html`, `styles.css`, `manifest.webmanifest`, `sw.js`, `*.js`, `*.png`, `icon.svg`) langsung ke root branch `main`.
3. Buka tab **Settings &rarr; Pages** pada repository GitHub Anda.
4. Pada **Source**, pilih **Deploy from a branch**, lalu pilih branch `main` dan folder `/ (root)`, lalu klik **Save**.
5. Tunggu 1–2 menit hingga tautan `https://<username>.github.io/AplikasiKeuanganKu/` aktif.

### 2. Instal ke HP (Menjadi Aplikasi Standalone)
- **Android (Google Chrome):**
  1. Buka tautan GitHub Pages Anda di Chrome.
  2. Ketuk tombol **Instal** di pojok kanan atas aplikasi, atau ketuk menu `⋮` di Chrome lalu pilih **Instal aplikasi** / **Tambahkan ke layar utama**.
- **iPhone (Safari):**
  1. Buka tautan GitHub Pages Anda di Safari.
  2. Ketuk ikon **Bagikan (Share)** lalu pilih **Tambah ke Layar Utama (Add to Home Screen)**.

Setelah terpasang, aplikasi dapat dibuka langsung dari layar utama HP dan tetap berfungsi penuh meskipun tanpa koneksi internet.
