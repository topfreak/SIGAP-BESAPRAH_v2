t\# Dokumentasi Arsitektur & Alur Kerja: Integrasi SIGAP BESAPRAH dengan BOS & SAKTI (Model Penyederhanaan / Solusi 2)

> **Satuan Kerja:** BPS Kabupaten Sambas (`428392`)  
> **Lingkup Dokumen:** Penjelasan lengkap arsitektur sinkronisasi POK, RPD, Realisasi SP2D, serta pengendalian berkas SPJ antara **SIGAP BESAPRAH**, **BOS (Back Office Selindo)**, dan **SAKTI Kemenkeu**.

---

## 1. Latar Belakang Masalah: Mengapa Terjadi Risiko "Database Ganda"?

Dalam operasional pengelolaan anggaran APBN di BPS Kabupaten, ada tiga ruang kerja yang berjalan:

1. **SAKTI (Kemenkeu):** Pencatatan resmi DIPA/POK, penerbitan SPP/SPM/SP2D, dan laporan keuangan negara.
2. **BOS / Back Office Selindo (BPS RI):** Manajemen anggaran, POK, RPD, honorarium, gaji, serta realisasi internal BPS yang terpusat.
3. **SIGAP BESAPRAH (Aplikasi Lokal Satker):** Pengawalan berkas pengajuan SPJ (*Meja PJ → PPK → Bendahara → PPSPM → Arsip*), unggah & pemeriksaan berkas scan digital, antrean komitmen belanja sebelum masuk SAKTI, serta penyusunan jadwal RPD tim kerja.

Jika SIGAP BESAPRAH mencoba menyalin semua fungsi pembukuan pencairan secara terpisah tanpa pembagian peran yang jelas, akan muncul **3 masalah utama**:

- **Selisih Realisasi:** Belanja rutin seperti **Gaji PNS/PPPK, Tukin, Listrik, Air, dan Internet** langsung diproses di GPP/BOS/SAKTI tanpa melewati pengajuan SPJ honor tim kerja.
- **Keterlambatan Pembaruan Revisi:** Jika ada revisi DIPA/POK atau blokir (`*`) di SAKTI lalu SIGAP tidak ikut diperbarui, sisa pagu bisa keliru.
- **Penghitungan Ganda (*Double Counting*):** Pengajuan SPJ yang sudah cair di BOS/SAKTI berisiko terhitung dua kali jika dijumlahkan bersamaan dengan laporan realisasi BOS.

---

## 2. Evaluasi Jalur Integrasi API (MonSAKTI & BOS) untuk BPS Kabupaten

| Jalur Integrasi | Kelayakan untuk BPS Kabupaten | Kendala Utama |
| :--- | :--- | :--- |
| **API MonSAKTI (DJPb Kemenkeu)** | Sulit diajukan sendiri di level Kabupaten | Permohonan interkoneksi API MonSAKTI ditujukan ke Direktorat SITP DJPb Kemenkeu melalui unit pengelola TIK tingkat Kementerian/Lembaga (Eselon I / BPS Pusat) serta mensyaratkan server database khusus, DBA, dan pernyataan keamanan server. |
| **Tarik Data Otomatis dari BOS (`backoffice.bps.go.id`)** | Perlu izin resmi & jalur internal dari BPS RI / Provinsi | BOS berjalan di jaringan privat/VPN internal BPS tanpa portal API terbuka untuk aplikasi lokal satker. *Auto-login* atau *scraping* di balik autentikasi SSO/VPN tidak aman dan melanggar tata kelola TI instansi. |
| **Sinkronisasi Berkas Ekspor Resmi + Penyederhanaan Peran (Solusi 1 + 2)** | **100% Layak & Langsung Bisa Dijalankan Hari Ini** | Operator/Bendahara sudah punya akses legal mengekspor RKK SAKTI & Excel POK/RPD/Realisasi dari BOS tanpa menunggu izin API pusat. |

> **Catatan Jalur Jangka Panjang (Solusi 3):** Koordinasi resmi tetap dapat dilakukan secara bertahap melalui Tim TI BPS Provinsi Kalimantan Barat dan Direktorat Sistem Informasi Statistik (SIS) BPS RI untuk menanyakan ketersediaan layanan *API read-only* khusus satker (`428392`) di dalam jaringan VPN BPS.

---

## 3. Penjelasan Lengkap Model Penyederhanaan (Solusi 2)

Inti dari **Solusi 2** adalah **tidak memaksa SIGAP BESAPRAH menjadi kembaran database BOS/SAKTI**, melainkan memposisikannya sebagai **Pengawal Berkas & Kuota Anggaran Pra-BOS/SAKTI**.

### 3.1 Diagram Alur Kerja Terpadu

```mermaid
flowchart LR
    A["Tim Kerja / Staf"] -->|"1. Cek Sisa Pagu & Ajukan SPJ + Upload Scan Berkas"| B["SIGAP BESAPRAH\n(Meja PJ -> PPK -> Bendahara -> PPSPM)"]
    B -->|"2. Berkas Lulus & Sah\n(Siap Input BOS/SAKTI)"| C["BOS & SAKTI\n(SPP -> SPM -> SP2D + Gaji/Tagihan Rutin)"]
    C -->|"3. Ekspor Excel POK / RPD / Realisasi\n(Mingguan atau Saat Revisi)"| D["Sinkronisasi ke SIGAP\n(/pok-rpd Import + Rekonsiliasi)"]
    D -->|"4. Update Pagu & Realisasi SP2D Resmi"| B
```

### 3.2 Pembagian Kepemilikan Data (*Single Source of Truth*)

Dengan pemisahan berikut, **tidak pernah ada dua sistem yang saling bertabrakan**:

| Jenis Data | Pemilik Sah (Sumber Patokan) | Perlakuan di Sistem Lawannya |
| :--- | :--- | :--- |
| **Pagu DIPA, Kode Akun, Blokir (`*`), & Rincian Item POK** | **SAKTI / BOS** | Di SIGAP bersifat **baca saja** — hanya diperbarui lewat unggah file RKK SAKTI atau Excel BOS terbaru. |
| **Realisasi Cair Resmi (SP2D), Gaji, Tukin, Listrik, Air, Internet** | **BOS / SAKTI** | Di SIGAP disinkronkan berkala dari file ekspor BOS/SAKTI. Pengeluaran rutin kantor **tidak perlu dibuatkan pengajuan SPJ fiktif di SIGAP**. |
| **Pengajuan SPJ Kegiatan, Scan Bukti Fisik, & Pemeriksaan 5 Meja** | **SIGAP BESAPRAH** | Menjaga kualitas berkas sebelum diinput ke BOS/SAKTI dan menyimpan arsip digital kuitansi/daftar hadir. |
| **Antrean Komitmen Berjalan (*On-Progress*)** | **SIGAP BESAPRAH** | Mengunci sementara kuota pagu untuk berkas yang sedang diperiksa PPK/Bendahara/PPSPM sebelum SPM dibuat di SAKTI. |
| **Perencanaan Jadwal RPD per Tim Kerja (Jan–Des)** | **SIGAP BESAPRAH** *(disusun bersama PPK)* | Operator SAKTI tinggal menyalin rekap per Jenis Belanja/Kegiatan ke Halaman III DIPA di SAKTI. |

### 3.3 Rumus Pengawasan Sisa Pagu yang Akurat

$$\text{Sisa Pagu Aman} = \text{Pagu Resmi (BOS/SAKTI)} - \text{Realisasi Cair SP2D (BOS/SAKTI)} - \text{Antrean SPJ Berjalan (SIGAP)}$$

---

## 4. Simulasi Nyata Cara Kerja (Menghindari Hitung Ganda)

Misalkan akun **`521213` — Honor Output Kegiatan (Sakernas)** memiliki Pagu **Rp 10.000.000**.

1. **Minggu 1 — Pengajuan di SIGAP:**
   - Tim Sosial mengajukan SPJ Honor Tahap I senilai **Rp 4.000.000** dan mengunggah scan SK serta daftar nominatif.
   - Status di SIGAP:
     - Pagu BOS/SAKTI: `Rp 10.000.000`
     - Realisasi Cair BOS: `Rp 0`
     - **Antrean di SIGAP (`Meja PPK`)**: `Rp 4.000.000`
     - **Sisa Pagu Aman**: **`Rp 6.000.000`**
   - *Fungsi kontrol:* Bila staf lain mencoba mengajukan SPJ Rp 7.000.000 pada akun yang sama, SIGAP langsung memberi **peringatan melebihi sisa pagu bebas** karena Rp 4.000.000 sedang diproses PPK.

2. **Minggu 1 (Akhir) — Selesai Verifikasi SIGAP → Input ke BOS & SAKTI:**
   - PPK membuka file scan langsung di aplikasi (*Viewer Dokumen*), menandai berkas **Sah & Lengkap**, lalu berkas disetujui Bendahara dan PPSPM.
   - Operator memproses SPP/SPM di SAKTI & mencatatnya di BOS. Di SIGAP, status berkas dipindah ke **Meja Arsip (`Selesai / Masuk BOS`)**.

3. **Minggu 2 — Terbit SP2D & Sinkronisasi Mingguan BOS (±30 detik):**
   - Bendahara mengunduh file Excel POK/Realisasi terbaru dari **BOS** (yang kini sudah mencatat realisasi `Rp 4.000.000` untuk Honor Sakernas, sekaligus realisasi Gaji PNS/PPPK di akun `51xxxx`) lalu mengunggahnya ke SIGAP (`/pok-rpd`).
   - **Cara mencegah *double counting*:**
     - Angka **Realisasi Cair** di SIGAP diperbarui mengikuti nilai persis dari file BOS (`Rp 4.000.000`).
     - Berkas SPJ Rp 4.000.000 yang sudah berstatus **`Selesai / Sudah Tersinkron BOS`** **tidak ditambahkan lagi** ke total realisasi — berkas tersebut tetap tersimpan aman sebagai **arsip digital pemeriksaan PPK**.

---

## 5. Alur untuk Tahun Anggaran Baru (T.A. 2027) & Masalah Halaman III DIPA

Karena **RKK SAKTI** tidak memiliki rincian per bulan Januari–Desember dan **Halaman III DIPA** di SAKTI tidak diekspor sebagai rincian akun 6 digit, alur tahun anggaran baru yang disarankan adalah **dari Tim Kerja → SIGAP → SAKTI**:

1. **Awal Tahun 2027:** Admin mengunggah **1 file RKK SAKTI** (PDF/XLSX) ke SIGAP dengan mode **Tahun Anggaran Baru (Mulai Kosong)** agar data 2026 tidak terbawa.
2. **Penjadwalan RPD di SIGAP:** Masing-masing Tim Kerja/PPK mengatur bulan penarikan kegiatannya di SIGAP (belanja rutin/gaji dibagi 12 bulan; survei mengikuti jadwal lapangan).
3. **Salin ke SAKTI:** SIGAP merekap total rencana per Kegiatan, Jenis Belanja (`51 / 52 / 53`), dan Bulan/Triwulan sehingga Operator SAKTI cukup menyalin angkanya saat pengisian/pemutakhiran **Halaman III DIPA** di SAKTI.
4. **Revisi Tengah Tahun:** Saat ada revisi POK di SAKTI, cukup unggah ulang **RKK SAKTI terbaru**. Fitur **Smart Merge** mempertahankan jadwal RPD & realisasi Jan–Des yang sudah berjalan dan hanya menyesuaikan selisih pagu revisinya.

---

## 6. SOP Sederhana di BPS Kabupaten Sambas

| Periode | Pelaksana | Aktivitas Singkat | Estimasi Waktu |
| :--- | :--- | :--- | :--- |
| **Harian (Saat Ada Pengajuan)** | Tim Kerja, PPK, Bendahara, PPSPM | Ajukan SPJ dengan memilih akun POK, unggah dokumen PDF/foto, verifikasi di Viewer In-App, dan teruskan meja hingga Arsip. | Sesuai ritme SPJ harian |
| **Mingguan (mis. Setiap Jumat Sore)** | Bendahara / Operator SAKTI | Ekspor 1 file POK/Realisasi terbaru dari **BOS**, unggah ke menu `/pok-rpd` SIGAP agar realisasi SP2D & gaji selalu cocok dengan BOS/SAKTI. | ±30 detik |
| **Insidental (Saat Ada Revisi POK/DIPA)** | PPK / Operator | Unggah file **RKK SAKTI (.pdf / .xlsx)** terbaru ke `/pok-rpd`, tinjau perubahan pagu (*Smart Merge*), dan cek apakah ada antrean SPJ yang terdampak pemotongan pagu. | ±1 menit |
| **Awal Tahun / Awal Triwulan** | PPK & Tim Kerja | Susun/mutakhirkan jadwal RPD di SIGAP lalu salin rekap triwulanan ke Halaman III DIPA SAKTI. | Saat rapat RPD |

---

## 7. Status Implementasi di Kode SIGAP BESAPRAH Saat Ini vs Rencana Penyempurnaan

Berikut pemetaan jujur antara fitur yang **sudah berjalan** di codebase saat ini dan **penyesuaian lanjutan** bila ingin menerapkan **Solusi 2** secara penuh:

### Sudah Berjalan di Sistem Saat Ini
- **Matriks POK & RPD 12 Bulan + IKPA:** [POKRPDPage.jsx](file:///d:/bps/v2/src/pages/POKRPDPage.jsx) dan [pokRpdData.js](file:///d:/bps/v2/src/lib/pokRpdData.js) (memuat penuh **231 akun** dan data RPD & Realisasi Jan–Des 2026).
- **Parser RKK SAKTI (PDF & XLSX) + Smart Merge + Ekspor Excel:** [rkkSaktiParser.js](file:///d:/bps/v2/src/lib/rkkSaktiParser.js) (mendukung file 12 bulan maupun RKK murni SAKTI tanpa menghapus RPD Jan–Des yang sudah berjalan).
- **Kontrol Sisa Pagu Real-Time & Unggah Berkas Asli:** [FormSPJPage.jsx](file:///d:/bps/v2/src/pages/FormSPJPage.jsx) dan [documentVault.js](file:///d:/bps/v2/src/lib/documentVault.js) (menyimpan berkas ke IndexedDB browser).
- **Pemeriksaan Berkas Digital In-App (PPK/Bendahara/PPSPM):** [DetailSPJPage.jsx](file:///d:/bps/v2/src/pages/DetailSPJPage.jsx) dan [DocumentViewerModal.jsx](file:///d:/bps/v2/src/components/common/DocumentViewerModal.jsx).

### Penyesuaian yang Disarankan untuk Menyempurnakan Solusi 2
1. **Penanda Cut-Off / Flag Sinkronisasi BOS di [PokContext.jsx](file:///d:/bps/v2/src/context/PokContext.jsx):**
   Saat ini transaksi berstatus `Selesai` masih dijumlahkan di atas `realisasiAwal`. Untuk Solusi 2 murni, perlu ditambahkan flag `sudah_sinkron_bos` (atau tanggal *cut-off* unggah BOS) agar transaksi lama yang sudah masuk laporan BOS mingguan tidak terhitung ganda (*double counting*).
2. **Layar Pratinjau Perubahan (*Diff Audit*) & Peringatan Bentrok Pagu di [POKRPDPage.jsx](file:///d:/bps/v2/src/pages/POKRPDPage.jsx):**
   Menampilkan daftar akun yang pagunya naik, turun, diblokir (`*`), atau terancam *over-budget* terhadap antrean SPJ berjalan sebelum tombol **Terapkan** diklik.
3. **Mode Tahun Anggaran Baru (2027) & Round-Trip Template Excel RPD di [rkkSaktiParser.js](file:///d:/bps/v2/src/lib/rkkSaktiParser.js):**
   Menambahkan opsi memulai tahun baru tanpa mewarisi jadwal 2026, pilihan pembagian RPD awal (*Kosong / Bagi Rata 12 Bulan / Rutin*), serta dukungan mengimpor balik file hasil tombol *Download Excel RPD*.
4. **Tab Rekap Halaman III DIPA:**
   Menampilkan ringkasan otomatis per Kegiatan × Jenis Belanja (`51 / 52 / 53`) × Triwulan agar Operator SAKTI mudah menyalin ke formulir Halaman III DIPA di SAKTI.
