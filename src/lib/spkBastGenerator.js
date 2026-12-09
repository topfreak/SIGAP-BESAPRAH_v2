/**
 * SIGAP BESAPRAH - Generator Otomatis Dokumen SPK & BAST Mitra Statistik
 * Menghasilkan dokumen resmi siap cetak/PDF dan unduh Word (.doc) ber-kop BPS Kabupaten Sambas
 */

function formatTglIndo(isoStr) {
  if (!isoStr) return '....................';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return isoStr;
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
}

function formatRupiah(num) {
  return `Rp ${Number(num || 0).toLocaleString('id-ID')},-`;
}

function getKopSuratHTML() {
  return `
    <div style="border-bottom: 3px double #111; padding-bottom: 10px; margin-bottom: 18px; text-align: center;">
      <div style="font-size: 13pt; font-weight: bold; letter-spacing: 0.5px;">BADAN PUSAT STATISTIK KABUPATEN SAMBAS</div>
      <div style="font-size: 9.5pt; margin-top: 2px;">Jl. Pembangunan, Lubuk Dagang, Kec. Sambas, Kab. Sambas, Kalimantan Barat 79462</div>
      <div style="font-size: 9pt; color: #333;">Telp. (0562) 391345 | Email: bps6101@bps.go.id | Website: sambaskab.bps.go.id</div>
    </div>
  `;
}

/**
 * Membuat HTML dokumen Surat Perjanjian Kerja (SPK) Mitra Statistik
 */
export function buildSpkDocumentHTML({ contract, mitra = {}, ppkUser = {} }) {
  const ppkNama = ppkUser?.nama || 'Pejabat Pembuat Komitmen BPS Kab. Sambas';
  const ppkNip = ppkUser?.nip_baru || '....................';
  const mitraNama = contract?.mitra_nama || mitra?.nama || 'Mitra Statistik';
  const mitraNik = mitra?.nik || '-';
  const mitraSobat = contract?.sobat_id || mitra?.sobat_id || '-';
  const mitraAlamat = mitra?.alamat || `Kecamatan ${contract?.kecamatan || 'Sambas'}, Kab. Sambas`;
  const bankInfo = mitra?.no_rekening ? `${mitra.nama_bank || 'Bank'} No. Rek ${mitra.no_rekening}` : 'Rekening Mitra Terdaftar';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>SPK - ${contract?.nomor_spk || ''} - ${mitraNama}</title>
  <style>
    @page { size: A4; margin: 20mm; }
    body { font-family: "Times New Roman", Times, serif; font-size: 11pt; line-height: 1.5; color: #111; margin: 0; padding: 24px; }
    .title { text-align: center; font-weight: bold; font-size: 12pt; text-decoration: underline; margin-bottom: 2px; }
    .nomor { text-align: center; font-size: 11pt; margin-bottom: 16px; }
    table.info { width: 100%; border-collapse: collapse; margin: 8px 0 12px 0; }
    table.info td { vertical-align: top; padding: 2px 4px; }
    .pasal-title { text-align: center; font-weight: bold; margin: 14px 0 6px 0; }
    table.ttd { width: 100%; margin-top: 28px; text-align: center; }
    table.ttd td { width: 50%; vertical-align: top; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  ${getKopSuratHTML()}
  <div class="title">PERJANJIAN KERJA PETUGAS PENDATAAN LAPANGAN / MITRA STATISTIK</div>
  <div class="nomor">Nomor: ${contract?.nomor_spk || 'B-..../61010/SPK-MITRA/2026'}</div>

  <p>Pada hari ini, tanggal <strong>${formatTglIndo(contract?.tanggal_spk || contract?.tanggal_mulai)}</strong>, bertempat di Kantor Badan Pusat Statistik Kabupaten Sambas, kami yang bertanda tangan di bawah ini:</p>

  <table class="info">
    <tr><td style="width: 24px;">I.</td><td style="width: 145px;">Nama</td><td style="width: 12px;">:</td><td><strong>${ppkNama}</strong></td></tr>
    <tr><td></td><td>NIP</td><td>:</td><td>${ppkNip}</td></tr>
    <tr><td></td><td>Jabatan</td><td>:</td><td>Pejabat Pembuat Komitmen (PPK) BPS Kabupaten Sambas</td></tr>
    <tr><td></td><td>Alamat</td><td>:</td><td>Jl. Pembangunan, Lubuk Dagang, Kec. Sambas, Kab. Sambas</td></tr>
  </table>
  <p style="margin-top: 0;">Dalam hal ini bertindak untuk dan atas nama Kuasa Pengguna Anggaran BPS Kabupaten Sambas, selanjutnya disebut <strong>PIHAK KESATU</strong>.</p>

  <table class="info">
    <tr><td style="width: 24px;">II.</td><td style="width: 145px;">Nama</td><td style="width: 12px;">:</td><td><strong>${mitraNama}</strong></td></tr>
    <tr><td></td><td>SOBAT ID / NIK</td><td>:</td><td>${mitraSobat} / ${mitraNik}</td></tr>
    <tr><td></td><td>Peran Tugas</td><td>:</td><td>${contract?.peran || 'PPL'} (${contract?.tim_kerja || 'Teknis'})</td></tr>
    <tr><td></td><td>Wilayah Tugas</td><td>:</td><td>Kecamatan ${contract?.kecamatan || 'Sambas'}</td></tr>
    <tr><td></td><td>Alamat</td><td>:</td><td>${mitraAlamat}</td></tr>
  </table>
  <p style="margin-top: 0;">Selanjutnya disebut <strong>PIHAK KEDUA</strong>. Kedua belah pihak bersepakat untuk mengikatkan diri dalam Perjanjian Kerja dengan ketentuan sebagai berikut:</p>

  <div class="pasal-title">Pasal 1<br/>Ruang Lingkup &amp; Jangka Waktu Pekerjaan</div>
  <p>PIHAK KESATU memberikan tugas kepada PIHAK KEDUA untuk melaksanakan pekerjaan pendataan/pengawasan lapangan pada kegiatan <strong>${contract?.kegiatan_nama || 'Kegiatan Statistik BPS Kab. Sambas'}</strong> dengan target beban kerja sebesar <strong>${contract?.target_volume || 'Sesuai Target Kontrak'}</strong> selama periode <strong>${formatTglIndo(contract?.tanggal_mulai)}</strong> sampai dengan <strong>${formatTglIndo(contract?.tanggal_selesai)}</strong> di bawah koordinasi Penanggung Jawab (<strong>${contract?.pj_nama || '-'}</strong>) dan Pengawas (<strong>${contract?.pengawas_nama || '-'}</strong>).</p>

  <div class="pasal-title">Pasal 2<br/>Honorarium dan Mekanisme Pembayaran</div>
  <p>Atas pelaksanaan pekerjaan pada Pasal 1, PIHAK KESATU membayarkan honorarium bruto sebesar <strong>${formatRupiah(contract?.honor_bruto)}</strong> (potongan PPh 21: ${formatRupiah(contract?.pph_21)}; netto dibayarkan: <strong>${formatRupiah(contract?.honor_netto ?? contract?.honor_bruto)}</strong>) yang dibebankan pada Kode Akun <strong>${contract?.kode_akun || '521213'}</strong> ke rekening PIHAK KEDUA (${bankInfo}) setelah Berita Acara Serah Terima (BAST) ditandatangani kedua pihak.</p>

  <div class="pasal-title">Pasal 3<br/>Kerahasiaan Data &amp; Penutup</div>
  <p>PIHAK KEDUA wajib menjaga kerahasiaan data responden sesuai UU Nomor 16 Tahun 1997 tentang Statistik. Perjanjian ini dibuat rangkap 2 (dua) bermeterai cukup dan memiliki kekuatan hukum yang sama.</p>

  <table class="ttd">
    <tr>
      <td>
        <strong>PIHAK KEDUA,</strong><br/>Mitra Statistik<br/><br/><br/><br/>
        <strong><u>${mitraNama}</u></strong><br/>SOBAT ID: ${mitraSobat}
      </td>
      <td>
        Sambas, ${formatTglIndo(contract?.tanggal_spk || contract?.tanggal_mulai)}<br/>
        <strong>PIHAK KESATU,</strong><br/>Pejabat Pembuat Komitmen BPS Kab. Sambas<br/><br/><br/><br/>
        <strong><u>${ppkNama}</u></strong><br/>NIP. ${ppkNip}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Membuat HTML dokumen Berita Acara Serah Terima Hasil Pekerjaan (BAST) Mitra Statistik
 */
export function buildBastDocumentHTML({ contract, mitra = {}, ppkUser = {} }) {
  const ppkNama = ppkUser?.nama || 'Pejabat Pembuat Komitmen BPS Kab. Sambas';
  const ppkNip = ppkUser?.nip_baru || '....................';
  const mitraNama = contract?.mitra_nama || mitra?.nama || 'Mitra Statistik';
  const mitraSobat = contract?.sobat_id || mitra?.sobat_id || '-';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>BAST - ${contract?.nomor_bast || ''} - ${mitraNama}</title>
  <style>
    @page { size: A4; margin: 20mm; }
    body { font-family: "Times New Roman", Times, serif; font-size: 11pt; line-height: 1.5; color: #111; margin: 0; padding: 24px; }
    .title { text-align: center; font-weight: bold; font-size: 12pt; text-decoration: underline; margin-bottom: 2px; }
    .nomor { text-align: center; font-size: 11pt; margin-bottom: 16px; }
    table.grid { width: 100%; border-collapse: collapse; margin: 12px 0; }
    table.grid th, table.grid td { border: 1px solid #222; padding: 6px 8px; font-size: 10.5pt; }
    table.grid th { background: #f3effa; text-align: left; }
    table.ttd { width: 100%; margin-top: 28px; text-align: center; }
    table.ttd td { width: 50%; vertical-align: top; }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  ${getKopSuratHTML()}
  <div class="title">BERITA ACARA SERAH TERIMA HASIL PEKERJAAN (BAST)</div>
  <div class="nomor">Nomor: ${contract?.nomor_bast || 'B-..../61010/BAST-MITRA/2026'}</div>

  <p>Pada hari ini, tanggal <strong>${formatTglIndo(contract?.tanggal_bast || contract?.tanggal_selesai)}</strong>, berdasarkan Surat Perjanjian Kerja (SPK) Nomor <strong>${contract?.nomor_spk || '-'}</strong>, telah dilakukan pemeriksaan dan serah terima hasil pekerjaan antara:</p>

  <p>1. <strong>${mitraNama}</strong> (SOBAT ID: ${mitraSobat}, Peran: ${contract?.peran || 'PPL'}), selanjutnya disebut sebagai <strong>PIHAK YANG MENYERAHKAN</strong>.<br/>
  2. <strong>${ppkNama}</strong> (NIP. ${ppkNip}), Pejabat Pembuat Komitmen BPS Kabupaten Sambas, selanjutnya disebut sebagai <strong>PIHAK YANG MENERIMA</strong>.</p>

  <p>Hasil pekerjaan yang diserahterimakan dalam keadaan baik dan lengkap meliputi:</p>

  <table class="grid">
    <thead>
      <tr>
        <th style="width: 36px;">No</th>
        <th>Uraian Kegiatan &amp; Wilayah Tugas</th>
        <th>Volume / Target</th>
        <th>Nilai Honor Bruto</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td style="text-align: center;">1</td>
        <td>
          <strong>${contract?.kegiatan_nama || '-'}</strong><br/>
          Wilayah: Kec. ${contract?.kecamatan || 'Sambas'} | PJ: ${contract?.pj_nama || '-'} | Pengawas: ${contract?.pengawas_nama || '-'}
        </td>
        <td>${contract?.target_volume || '-'}</td>
        <td style="text-align: right;">${formatRupiah(contract?.honor_bruto)}</td>
      </tr>
    </tbody>
  </table>

  <p>Dengan ditandatanganinya Berita Acara Serah Terima ini, PIHAK YANG MENYERAHKAN dinyatakan telah menyelesaikan tugas sebagaimana tertuang dalam SPK dan berhak menerima pembayaran honorarium sesuai ketentuan peraturan perundang-undangan.</p>

  <table class="ttd">
    <tr>
      <td>
        <strong>PIHAK YANG MENYERAHKAN,</strong><br/>Mitra Statistik<br/><br/><br/><br/>
        <strong><u>${mitraNama}</u></strong><br/>SOBAT ID: ${mitraSobat}
      </td>
      <td>
        Sambas, ${formatTglIndo(contract?.tanggal_bast || contract?.tanggal_selesai)}<br/>
        <strong>PIHAK YANG MENERIMA,</strong><br/>Pejabat Pembuat Komitmen BPS Kab. Sambas<br/><br/><br/><br/>
        <strong><u>${ppkNama}</u></strong><br/>NIP. ${ppkNip}
      </td>
    </tr>
  </table>
</body>
</html>`;
}

/**
 * Membuka pratinjau cetak / simpan PDF di tab/jendela cetak
 */
export function openPrintDocumentWindow(htmlContent) {
  const win = window.open('', '_blank', 'width=900,height=720');
  if (!win) {
    alert('Mohon izinkan pop-up browser agar dokumen dapat dicetak / disimpan sebagai PDF.');
    return;
  }
  win.document.open();
  win.document.write(htmlContent);
  win.document.close();
  setTimeout(() => {
    try {
      win.focus();
      win.print();
    } catch (e) { }
  }, 300);
}

/**
 * Mengunduh dokumen sebagai file Word (.doc) agar bisa langsung diedit di MS Word
 */
export function downloadWordDocument(htmlContent, filename = 'Dokumen_Mitra.doc') {
  const blob = new Blob(['\ufeff', htmlContent], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.doc') ? filename : `${filename}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
