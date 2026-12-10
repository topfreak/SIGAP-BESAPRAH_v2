/**
 * SIGAP BESAPRAH - Generator Otomatis Dokumen Resmi SPK (5 Halaman + Lampiran) & BAST
 * Mengacu pada format resmi BPS Kabupaten Sambas (Ref: 0112/SPK.6101/KP.200/02/2026 & BAST)
 */
import { resolvePpkForPeriod } from './mitraData';

const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

function angkaKeKata(n) {
  const num = Math.floor(Math.abs(Number(n || 0)));
  if (num === 0) return 'nol';
  const satuan = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
  const convert = (val) => {
    if (val < 12) return satuan[val];
    if (val < 20) return `${satuan[val - 10]} belas`;
    if (val < 100) return `${satuan[Math.floor(val / 10)]} puluh ${convert(val % 10)}`.trim();
    if (val < 200) return `seratus ${convert(val - 100)}`.trim();
    if (val < 1000) return `${satuan[Math.floor(val / 100)]} ratus ${convert(val % 100)}`.trim();
    if (val < 2000) return `seribu ${convert(val - 1000)}`.trim();
    if (val < 1000000) return `${convert(Math.floor(val / 1000))} ribu ${convert(val % 1000)}`.trim();
    if (val < 1000000000) return `${convert(Math.floor(val / 1000000))} juta ${convert(val % 1000000)}`.trim();
    return `${convert(Math.floor(val / 1000000000))} miliar ${convert(val % 1000000000)}`.trim();
  };
  return convert(num).replace(/\s+/g, ' ').trim();
}

function titleCase(str) {
  return String(str || '')
    .split(' ')
    .filter(Boolean)
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function terbilangRupiah(angka) {
  const val = Math.round(Number(angka || 0));
  if (val <= 0) return 'Nol Rupiah';
  return `${titleCase(angkaKeKata(val))} Rupiah`;
}

function parseDatePartsIndo(isoStr) {
  if (!isoStr) {
    return {
      hari: '........',
      tanggalKata: '........',
      bulan: '........',
      tahunKata: 'Dua Ribu Dua Puluh Enam',
      tahunAngka: '2026',
      tanggalSingkat: '....................',
      tanggalLengkap: '....................'
    };
  }
  const cleanIso = String(isoStr).slice(0, 10);
  const d = new Date(`${cleanIso}T00:00:00`);
  if (isNaN(d.getTime())) {
    return {
      hari: '',
      tanggalKata: cleanIso,
      bulan: '',
      tahunKata: '',
      tahunAngka: '2026',
      tanggalSingkat: cleanIso,
      tanggalLengkap: cleanIso
    };
  }
  const hari = HARI_ID[d.getDay()];
  const tgl = d.getDate();
  const bulan = BULAN_ID[d.getMonth()];
  const tahun = d.getFullYear();
  return {
    hari,
    tanggalKata: angkaKeKata(tgl),
    bulan,
    tahunKata: titleCase(angkaKeKata(tahun)),
    tahunAngka: String(tahun),
    tanggalSingkat: `${String(tgl).padStart(2, '0')} ${bulan} ${tahun}`,
    tanggalLengkap: `${tgl} ${bulan} ${tahun}`
  };
}

function formatRupiahNoSpace(num) {
  return `Rp${Number(num || 0).toLocaleString('id-ID')},-`;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function prepareContractDocContext({ contract, mitra = {}, ppkConfig = {}, ppkUser = {} }) {
  const tahun = (contract?.periode_bulan || contract?.tanggal_spk || contract?.tanggal_bast || '2026-02').slice(0, 4) || '2026';
  const periodeBulan = contract?.periode_bulan || (contract?.tanggal_spk || contract?.tanggal_mulai || '').slice(0, 7);
  const resolvedPpk = resolvePpkForPeriod(periodeBulan, ppkConfig, ppkUser, contract?.pengawas_nama);
  const ppkNama = resolvedPpk.nama || 'Dhimas Yuzi Alfarizzi, S.Tr.Stat.';
  const ppkAlamat = ppkConfig?.ppk_alamat || 'Jalan Pembangunan, Sambas';

  const mitraNama = contract?.mitra_nama || mitra?.nama || 'Mitra Statistik';
  const mitraPekerjaan = mitra?.pekerjaan || 'Wiraswasta';
  const mitraAlamat = mitra?.alamat
    || `Desa ${mitra?.desa || '-'}, Kecamatan ${contract?.kecamatan || mitra?.kecamatan || 'Sambas'}`;

  const tglSpk = parseDatePartsIndo(contract?.tanggal_spk || contract?.tanggal_mulai);
  const tglAkhir = parseDatePartsIndo(contract?.tanggal_bast || contract?.tanggal_selesai);
  const tglBast = parseDatePartsIndo(contract?.tanggal_bast || contract?.tanggal_selesai);

  const tugasList = Array.isArray(contract?.daftar_tugas) && contract.daftar_tugas.length > 0
    ? contract.daftar_tugas
    : [{
        uraian_tugas: contract?.kegiatan_nama || `Pendataan Survei/Sensus Tahun ${tahun}`,
        jangka_waktu: contract?.tanggal_mulai ? `${contract.tanggal_mulai} - ${contract.tanggal_selesai || ''}` : '-',
        volume: contract?.volume || 1,
        satuan: contract?.satuan || 'Dokumen',
        harga_satuan: contract?.harga_satuan || contract?.honor_bruto || 0,
        nilai_perjanjian: contract?.honor_bruto || 0,
        beban_anggaran: `054.01.GG.2903.BMA.009.005.A.${contract?.kode_akun || '521213'}`,
        keterangan: ''
      }];

  const totalNilai = tugasList.reduce(
    (sum, t) => sum + Number(t.nilai_perjanjian || (Number(t.volume || 0) * Number(t.harga_satuan || 0))),
    0
  );

  return { tahun, ppkNama, ppkAlamat, mitraNama, mitraPekerjaan, mitraAlamat, tglSpk, tglAkhir, tglBast, tugasList, totalNilai };
}

function buildSpkBodyMarkup(ctx, contract) {
  const { tahun, ppkNama, ppkAlamat, mitraNama, mitraPekerjaan, mitraAlamat, tglSpk, tglAkhir, tugasList, totalNilai } = ctx;

  const lampiranRowsHTML = tugasList.map((t, idx) => {
    const nilai = Number(t.nilai_perjanjian || (Number(t.volume || 0) * Number(t.harga_satuan || 0)));
    return `
      <tr>
        <td style="text-align: center; vertical-align: top;">${idx + 1}.</td>
        <td style="vertical-align: top;">${escapeHtml(t.uraian_tugas)}</td>
        <td style="vertical-align: top;">${escapeHtml(t.jangka_waktu || '-')}</td>
        <td style="text-align: center; vertical-align: top;">${Number(t.volume || 0).toLocaleString('id-ID')}</td>
        <td style="text-align: center; vertical-align: top;">${escapeHtml(t.satuan || 'Dokumen')}</td>
        <td style="text-align: right; vertical-align: top; white-space: nowrap;">${formatRupiahNoSpace(t.harga_satuan)}</td>
        <td style="text-align: right; vertical-align: top; white-space: nowrap;">${formatRupiahNoSpace(nilai)}</td>
        <td style="vertical-align: top; word-break: break-word;">${escapeHtml(t.beban_anggaran || '-')}</td>
      </tr>
    `;
  }).join('');

  return `
  <div class="spk-header">
    PERJANJIAN KERJA<br/>
    PETUGAS PENDATAAN LAPANGAN KEGIATAN SURVEI/SENSUS<br/>
    TAHUN ${escapeHtml(tahun)}<br/>
    PADA BADAN PUSAT STATISTIK KABUPATEN SAMBAS<br/>
    NOMOR: ${escapeHtml(contract?.nomor_spk || '0001/SPK.6101/KP.200/02/2026')}
  </div>

  <p class="justify">Pada hari ini ${escapeHtml(tglSpk.hari)}, tanggal ${escapeHtml(tglSpk.tanggalKata)}, bulan ${escapeHtml(tglSpk.bulan)}, tahun ${escapeHtml(tglSpk.tahunKata)} bertempat di Sambas, yang bertanda tangan di bawah ini:</p>

  <table class="parties">
    <tr>
      <td style="width: 24px;">1.</td>
      <td style="width: 155px;">${escapeHtml(ppkNama)}</td>
      <td style="width: 14px;">:</td>
      <td>Pejabat Pembuat Komitmen Badan Pusat Statistik Kabupaten Sambas berkedudukan di ${escapeHtml(ppkAlamat)} bertindak untuk dan atas nama Badan Pusat Statistik Kabupaten Sambas, selanjutnya disebut sebagai <strong>PIHAK PERTAMA</strong></td>
    </tr>
    <tr>
      <td>2.</td>
      <td>${escapeHtml(mitraNama)}</td>
      <td>:</td>
      <td>${escapeHtml(mitraPekerjaan)}, berkedudukan di ${escapeHtml(mitraAlamat)}, bertindak untuk dan atas nama diri sendiri, selanjutnya disebut <strong>PIHAK KEDUA</strong></td>
    </tr>
  </table>

  <p class="justify">bahwa <strong>PIHAK PERTAMA</strong> dan <strong>PIHAK KEDUA</strong> yang secara bersama-sama disebut <strong>PARA PIHAK</strong>, sepakat untuk mengikatkan diri dalam Perjanjian Kerja Petugas Pendataan Lapangan Kegiatan Survei/Sensus Tahun ${escapeHtml(tahun)} pada Badan Pusat Statistik Kabupaten Sambas Nomor: ${escapeHtml(contract?.nomor_spk || '-')}, yang selanjutnya disebut Perjanjian, dengan ketentuan-ketentuan sebagai berikut:</p>

  <div class="pasal-title">Pasal 1</div>
  <p class="justify"><strong>PIHAK PERTAMA</strong> memberikan pekerjaan kepada <strong>PIHAK KEDUA</strong> dan <strong>PIHAK KEDUA</strong> menerima pekerjaan dari <strong>PIHAK PERTAMA</strong> sebagai Petugas Pendataan Lapangan Kegiatan Survei/Sensus Tahun ${escapeHtml(tahun)} pada Badan Pusat Statistik Kabupaten Sambas, dengan lingkup pekerjaan yang ditetapkan oleh <strong>PIHAK PERTAMA</strong>.</p>

  <div class="pasal-title">Pasal 2</div>
  <p class="justify">Ruang lingkup pekerjaan dalam Perjanjian ini mengacu pada wilayah kerja dan beban kerja sebagaimana tertuang dalam lampiran Perjanjian. Pedoman Petugas Pendataan Lapangan Kegiatan Survei/Sensus Tahun ${escapeHtml(tahun)}, dan ketentuan-ketentuan lainnya yang ditetapkan oleh <strong>PIHAK PERTAMA</strong>.</p>

  <div class="pasal-title">Pasal 3</div>
  <p class="justify">Jangka Waktu Perjanjian terhitung sejak ditandatangani sampai dengan tanggal ${escapeHtml(tglAkhir.tanggalLengkap)}.</p>

  <div class="pasal-title">Pasal 4</div>
  <ol class="ayat">
    <li><strong>PIHAK KEDUA</strong> berkewajiban melaksanakan seluruh pekerjaan yang diberikan oleh <strong>PIHAK PERTAMA</strong> sesuai ruang lingkup pekerjaan sebagaimana dimaksud dalam Pasal 2, di wilayah kerja masing-masing merujuk pada ketentuan pemerintah.</li>
    <li><strong>PIHAK KEDUA</strong> untuk waktu yang tidak terbatas dan/atau tidak terikat kepada masa berlakunya Perjanjian ini, menjamin untuk memberlakukan sebagai rahasia setiap data/informasi yang diterima atau diperolehnya dari <strong>PIHAK PERTAMA</strong>, serta menjamin bahwa keterangan demikian hanya dipergunakan untuk melaksanakan tujuan menurut Perjanjian ini.</li>
  </ol>

  <div class="pasal-title">Pasal 5</div>
  <ol class="ayat">
    <li><strong>PIHAK KEDUA</strong> apabila melakukan peminjaman dokumen/data/aset milik <strong>PIHAK PERTAMA</strong>, wajib menjaga dan menggunakan sesuai dengan tujuan perjanjian dan mengembalikan dalam keadaan utuh sama dengan saat peminjaman, serta dilarang menggandakan, menyalin, menunjukkan, dan/atau mendokumentasikan dalam bentuk foto atau bentuk apapun untuk kepentingan pribadi ataupun kepentingan lain yang tidak berkaitan dengan tujuan perjanjian ini.</li>
    <li><strong>PIHAK KEDUA</strong> dilarang memberikan dokumen/data/aset milik <strong>PIHAK PERTAMA</strong> yang berada dalam penguasaan <strong>PIHAK KEDUA</strong>, baik secara langsung maupun tidak langsung, termasuk memberikan akses kepada pihak lain untuk menggunakan, menyalin, memfotokopi, menunjukkan, dan/atau mendokumentasikan dalam bentuk foto atau bentuk apapun, sehingga informasi diketahui oleh pihak lain untuk tujuan apapun.</li>
  </ol>

  <div class="pasal-title">Pasal 6</div>
  <ol class="ayat">
    <li><strong>PIHAK KEDUA</strong> berhak untuk mendapatkan honorarium dari <strong>PIHAK PERTAMA</strong> seperti yang terlampir pada lampiran Perjanjian untuk pekerjaan sebagaimana dimaksud dalam Pasal 2, termasuk biaya pajak, bea meterai dan jasa pelayanan keuangan.</li>
    <li>Honorarium sebagaimana dimaksud pada ayat (1) dibayarkan oleh <strong>PIHAK PERTAMA</strong> kepada <strong>PIHAK KEDUA</strong> setelah menyelesaikan seluruh pekerjaan yang ditargetkan sebagaimana tercantum dalam Lampiran Perjanjian, dituangkan dalam Berita Acara Serah Terima Hasil Pekerjaan, dan diserahkan paling lambat tanggal ${escapeHtml(tglAkhir.tanggalLengkap)}.</li>
  </ol>

  <div class="pasal-title">Pasal 7</div>
  <ol class="ayat">
    <li>Pembayaran honorarium sebagaimana dimaksud dalam Pasal 6 dilakukan setelah <strong>PIHAK KEDUA</strong> menyelesaikan dan menyerahkan hasil pekerjaan sebagaimana dimaksud dalam Pasal 2 kepada <strong>PIHAK PERTAMA</strong>.</li>
    <li>Pembayaran sebagaimana dimaksud pada ayat (1) dilakukan oleh <strong>PIHAK PERTAMA</strong> kepada <strong>PIHAK KEDUA</strong> sesuai dengan ketentuan peraturan perundang-undangan.</li>
  </ol>

  <div class="pasal-title">Pasal 8</div>
  <ol class="ayat">
    <li><strong>PIHAK PERTAMA</strong> secara berjenjang melakukan pemeriksaan dan evaluasi atas target penyelesaian dan kualitas hasil pekerjaan yang dilaksanakan oleh <strong>PIHAK KEDUA</strong>.</li>
    <li>Hasil pemeriksaan dan evaluasi sebagaimana dimaksud pada ayat (1) menjadi dasar pembayaran honorarium <strong>PIHAK KEDUA</strong> oleh <strong>PIHAK PERTAMA</strong> sebagaimana dimaksud dalam Pasal 6 ayat (2), yang dituangkan dalam Berita Acara Serah Terima Hasil Pekerjaan yang ditandatangani oleh <strong>PARA PIHAK</strong>.</li>
  </ol>

  <div class="pasal-title">Pasal 9</div>
  <p class="justify"><strong>PIHAK PERTAMA</strong> dapat memutuskan Perjanjian ini secara sepihak sewaktu-waktu dalam hal <strong>PIHAK KEDUA</strong> tidak dapat melaksanakan kewajibannya sebagaimana di maksud dalam Pasal 4, dengan menerbitkan Surat Pemutusan Perjanjian Kerja.</p>

  <div class="pasal-title">Pasal 10</div>
  <ol class="ayat">
    <li>Apabila <strong>PIHAK KEDUA</strong> mengundurkan diri pada saat/setelah pelaksanaan pekerjaan lapangan dengan tidak menyelesaikan pekerjaan yang menjadi tanggung jawabnya, maka wajib membayar ganti rugi kepada <strong>PIHAK PERTAMA</strong> sebesar seperti yang terlampir pada lampiran Perjanjian untuk pekerjaan.</li>
    <li>Dikecualikan tidak membayar ganti rugi sebagaimana dimaksud pada ayat (1) kepada <strong>PIHAK PERTAMA</strong>, apabila <strong>PIHAK KEDUA</strong> meninggal dunia, mengundurkan diri karena sakit dengan keterangan rawat inap, kecelakaan dengan keterangan kepolisian, dan/atau telah diberikan Surat Pemutusan Perjanjian Kerja dari <strong>PIHAK PERTAMA</strong>.</li>
    <li>Dalam hal terjadi peristiwa sebagaimana dimaksud pada ayat (2), <strong>PIHAK PERTAMA</strong> membayarkan honorarium kepada <strong>PIHAK KEDUA</strong> secara proporsional sesuai pekerjaan yang telah dilaksanakan.</li>
  </ol>

  <div class="pasal-title">Pasal 11</div>
  <ol class="ayat">
    <li>Apabila terjadi keadaan kahar, yang meliputi bencana alam dan bencana sosial, <strong>PIHAK KEDUA</strong> memberitahukan kepada <strong>PIHAK PERTAMA</strong> dalam waktu paling lambat 7 (tujuh) hari sejak mengetahui atas kejadian keadaan kahar dengan menyertakan bukti.</li>
    <li>Pada saat terjadi keadaan kahar, pelaksanaan pekerjaan oleh <strong>PIHAK KEDUA</strong> dihentikan sementara dan dilanjutkan kembali setelah keadaan kahar berakhir, namun apabila akibat keadaan kahar tidak memungkinkan dilanjutkan/diselesaikannya pelaksanaan pekerjaan, <strong>PIHAK KEDUA</strong> berhak menerima honorarium secara proporsional sesuai pekerjaan yang telah dilaksanakan.</li>
  </ol>

  <div class="pasal-title">Pasal 12</div>
  <p class="justify">Hal-hal yang belum diatur dalam Perjanjian ini atau segala perubahan terhadap Perjanjian ini diatur lebih lanjut oleh <strong>PARA PIHAK</strong> dalam perjanjian tambahan/adendum dan merupakan bagian tidak terpisahkan dari Perjanjian ini.</p>

  <div class="pasal-title">Pasal 13</div>
  <ol class="ayat">
    <li>Segala perselisihan atau perbedaan pendapat yang mungkin timbul sebagai akibat dari Perjanjian ini, diselesaikan secara musyawarah untuk mufakat oleh <strong>PARA PIHAK</strong>.</li>
    <li>Apabila musyawarah untuk mufakat sebagaimana dimaksud pada ayat (1) tidak berhasil, maka <strong>PARA PIHAK</strong> sepakat untuk menyelesaikan perselisihan dengan memilih kedudukan/domisili hukum di Kepaniteraan Pengadilan Negeri Sambas.</li>
    <li>Selama perselisihan dalam proses penyelesaian pengadilan, <strong>PIHAK PERTAMA</strong> dan <strong>PIHAK KEDUA</strong> wajib tetap melaksanakan kewajiban masing-masing berdasarkan Perjanjian ini.</li>
  </ol>

  <p class="justify" style="margin-top: 14px;">Demikian Perjanjian ini dibuat dan ditandatangani oleh <strong>PARA PIHAK</strong> dalam 2 (dua) rangkap asli bermeterai cukup, tanpa paksaan dari <strong>PIHAK</strong> manapun dan untuk dilaksanakan oleh <strong>PARA PIHAK</strong>.</p>

  <table class="ttd">
    <tr>
      <td>
        <strong>PIHAK KEDUA,</strong><br/>
        <div style="display: inline-block; width: 120px; text-align: left; padding: 14px 0 18px 0;">
          <div class="meterai-box">METERAI</div>
        </div><br/>
        ${escapeHtml(mitraNama)}
      </td>
      <td>
        <strong>PIHAK PERTAMA,</strong><br/>
        <div style="height: 54px;"></div>
        ${escapeHtml(ppkNama)}
      </td>
    </tr>
  </table>

  <div class="lampiran-page">
    <div class="lampiran-head">
      LAMPIRAN<br/>
      PERJANJIAN KERJA PETUGAS PENDATAAN LAPANGAN KEGIATAN SURVEI/SENSUS TAHUN ${escapeHtml(tahun)}<br/>
      PADA BADAN PUSAT STATISTIK KABUPATEN SAMBAS<br/>
      NOMOR: ${escapeHtml(contract?.nomor_spk || '-')}
    </div>

    <div class="lampiran-title">
      DAFTAR URAIAN TUGAS, JANGKA WAKTU, TARGET PEKERJAAN, NILAI PERJANJIAN,<br/>
      DAN BEBAN ANGGARAN
    </div>

    <table class="lampiran-grid">
      <thead>
        <tr>
          <th rowspan="2" style="width: 34px;">No</th>
          <th rowspan="2" style="width: 26%;">Uraian Tugas</th>
          <th rowspan="2" style="width: 14%;">Jangka Waktu</th>
          <th colspan="2">Target Pekerjaan</th>
          <th rowspan="2" style="width: 11%;">Harga Satuan</th>
          <th rowspan="2" style="width: 12%;">Nilai Perjanjian</th>
          <th rowspan="2" style="width: 19%;">Beban Anggaran</th>
        </tr>
        <tr>
          <th style="width: 7%;">Volume</th>
          <th style="width: 9%;">Satuan</th>
        </tr>
        <tr class="col-num">
          <th>(1)</th>
          <th>(2)</th>
          <th>(3)</th>
          <th>(4)</th>
          <th>(5)</th>
          <th>(6)</th>
          <th>(7)</th>
          <th>(8)</th>
        </tr>
      </thead>
      <tbody>
        ${lampiranRowsHTML}
        <tr>
          <td colspan="6" style="text-align: center; font-style: italic;">
            Terbilang : ${escapeHtml(terbilangRupiah(totalNilai))}
          </td>
          <td style="text-align: right; white-space: nowrap;">
            ${formatRupiahNoSpace(totalNilai)}
          </td>
          <td></td>
        </tr>
      </tbody>
    </table>
  </div>`;
}

function buildBastBodyMarkup(ctx, contract) {
  const { tahun, ppkNama, ppkAlamat, mitraNama, mitraAlamat, tglSpk, tglBast, tugasList } = ctx;

  const rowsHTML = tugasList.map((t, idx) => `
    <tr>
      <td style="text-align: center; vertical-align: top;">${idx + 1}.</td>
      <td style="vertical-align: top;">${escapeHtml(t.uraian_tugas)}</td>
      <td style="text-align: center; vertical-align: top;">${Number(t.volume || 0).toLocaleString('id-ID')}</td>
      <td style="text-align: center; vertical-align: top;">${escapeHtml(t.satuan || 'Dokumen')}</td>
      <td style="vertical-align: top;">${escapeHtml(t.keterangan || '')}</td>
    </tr>
  `).join('');

  return `
  <div class="bast-header">
    <strong>BERITA ACARA SERAH TERIMA PEKERJAAN</strong><br/>
    HASIL PENDATAAN KEGIATAN SURVEI/SENSUS TAHUN ${escapeHtml(tahun)}<br/>
    BPS KABUPATEN SAMBAS<br/>
    Nomor : ${escapeHtml(contract?.nomor_bast || '0001/BAST.6101/KP.200/02/2026')}
  </div>

  <p class="justify indent">Pada hari ini ${escapeHtml(tglBast.hari)}, tanggal ${escapeHtml(tglBast.tanggalKata)}, bulan ${escapeHtml(tglBast.bulan)}, tahun ${escapeHtml(tglBast.tahunKata)} bertempat di Kantor BPS Kabupaten Sambas, dengan alamat ${escapeHtml(ppkAlamat)}, yang bertanda tangan di bawah ini:</p>

  <table class="parties-bast">
    <tr>
      <td style="width: 22px;">1.</td>
      <td style="width: 90px;">Nama</td>
      <td style="width: 14px;">:</td>
      <td><strong>${escapeHtml(ppkNama)}</strong></td>
    </tr>
    <tr>
      <td></td>
      <td>Jabatan</td>
      <td>:</td>
      <td>Pejabat Pembuat Komitmen Badan Pusat Statistik Kabupaten Sambas</td>
    </tr>
    <tr>
      <td></td>
      <td>Alamat</td>
      <td>:</td>
      <td>${escapeHtml(ppkAlamat)}, yang selanjutnya disebut sebagai <strong>PIHAK PERTAMA</strong></td>
    </tr>
    <tr><td colspan="4" style="height: 8px;"></td></tr>
    <tr>
      <td>2.</td>
      <td>Nama</td>
      <td>:</td>
      <td><strong>${escapeHtml(mitraNama)}</strong></td>
    </tr>
    <tr>
      <td></td>
      <td>Jabatan</td>
      <td>:</td>
      <td>Mitra Statistik BPS Kabupaten Sambas</td>
    </tr>
    <tr>
      <td></td>
      <td>Alamat</td>
      <td>:</td>
      <td>${escapeHtml(mitraAlamat)}, yang selanjutnya disebut sebagai <strong>PIHAK KEDUA</strong></td>
    </tr>
  </table>

  <p class="justify indent">Berdasarkan Surat Perintah Kerja (SPK) Nomor : ${escapeHtml(contract?.nomor_spk || '-')}, tanggal ${escapeHtml(tglSpk.tanggalSingkat)}, bersama ini <strong>PIHAK KEDUA</strong> telah menyerahkan pekerjaan hasil kegiatan survei/sensus Tahun ${escapeHtml(tahun)} kepada <strong>PIHAK PERTAMA</strong>, dengan rincian sebagai berikut:</p>

  <p class="indent" style="margin-bottom: 6px;">a. Hasil pekerjaan:</p>

  <table class="grid">
    <thead>
      <tr>
        <th style="width: 42px;">No.</th>
        <th>Kegiatan</th>
        <th style="width: 74px;">Jumlah</th>
        <th style="width: 96px;">Satuan</th>
        <th style="width: 110px;">Keterangan</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHTML}
    </tbody>
  </table>

  <div class="bast-closing">
    <table class="bast-point-b">
      <tr>
        <td style="width: 22px; vertical-align: top;">b.</td>
        <td class="justify">Hasil pekerjaan sebagaimana tersebut pada huruf a telah diperiksa dan diterima kelengkapannya oleh PIHAK PERTAMA.</td>
      </tr>
    </table>

    <p class="justify indent" style="margin-top: 8px;">Demikian Berita Acara ini dibuat untuk dipergunakan sebagaimana mestinya.</p>

    <table class="ttd">
      <tr>
        <td>
          <strong>PIHAK KEDUA,</strong><br/>
          Petugas<br/>
          <div style="height: 62px;"></div>
          ${escapeHtml(mitraNama)}
        </td>
        <td>
          <strong>PIHAK PERTAMA,</strong><br/>
          Pejabat Pembuat Komitmen,<br/>
          BPS Kabupaten Sambas<br/>
          <div style="height: 44px;"></div>
          ${escapeHtml(ppkNama)}
        </td>
      </tr>
    </table>
  </div>`;
}

const SHARED_DOCUMENT_STYLES = `
  @page { size: A4 portrait; margin: 22mm 22mm 20mm 22mm; @top-center { content: "- " counter(page) " -"; font-family: "Bookman Old Style", "Times New Roman", Times, serif; font-size: 10pt; } }
  @page :first { @top-center { content: none; } }
  @page lampiran { size: A4 landscape; margin: 16mm 18mm 16mm 18mm; @top-center { content: none; } }
  @page bast { size: A4 portrait; margin: 22mm 22mm 20mm 22mm; @top-center { content: none; } }
  body { font-family: "Bookman Old Style", "Times New Roman", Times, serif; font-size: 10.5pt; line-height: 1.45; color: #111; margin: 0; padding: 24px 32px; background: #fff; }
  .spk-header { text-align: center; font-weight: bold; font-size: 11pt; line-height: 1.35; margin-bottom: 18px; }
  .bast-header { text-align: center; font-size: 11pt; line-height: 1.35; margin-bottom: 18px; border-bottom: 1px solid #111; padding-bottom: 6px; }
  .justify { text-align: justify; }
  .indent { text-indent: 32px; }
  table.parties { width: 100%; border-collapse: collapse; margin: 10px 0 12px 0; }
  table.parties td { vertical-align: top; padding: 3px 4px; text-align: justify; }
  table.parties-bast { width: calc(100% - 28px); margin: 8px 0 14px 28px; border-collapse: collapse; }
  table.parties-bast td { vertical-align: top; padding: 2px 4px; text-align: justify; }
  .pasal-title { text-align: center; font-weight: bold; margin: 14px 0 6px 0; page-break-after: avoid; }
  ol.ayat { margin: 0; padding-left: 22px; }
  ol.ayat li { margin-bottom: 5px; text-align: justify; padding-left: 4px; }
  table.ttd { width: 100%; margin-top: 26px; page-break-inside: avoid; }
  table.ttd td { width: 50%; vertical-align: top; text-align: center; }
  .meterai-box { display: inline-block; border: 1px solid #111; padding: 3px 10px; font-size: 7.5pt; letter-spacing: 0.4px; }
  .lampiran-page { page: lampiran; page-break-before: always; padding-top: 4px; }
  .lampiran-head { font-size: 10.5pt; line-height: 1.35; margin-bottom: 12px; }
  .lampiran-title { text-align: center; font-weight: bold; font-size: 10.5pt; margin: 10px 0 12px 0; }
  table.lampiran-grid { width: 100%; border-collapse: collapse; font-size: 9.5pt; line-height: 1.35; }
  table.lampiran-grid th, table.lampiran-grid td { border: 1px solid #111; padding: 6px 7px; }
  table.lampiran-grid th { text-align: center; font-weight: normal; background: #fff; }
  .col-num th { font-size: 9pt; padding: 3px 6px; }
  table.grid { width: calc(100% - 24px); margin: 8px 0 16px 24px; border-collapse: collapse; font-size: 10pt; }
  table.grid th, table.grid td { border: 1px solid #111; padding: 5px 8px; }
  table.grid th { text-align: center; font-weight: normal; background: #fff; }
  table.bast-point-b { width: calc(100% - 24px); margin: 10px 0 6px 24px; border-collapse: collapse; }
  .bast-closing { page-break-inside: avoid; }
  .bast-page { page: bast; page-break-before: always; padding-top: 4px; }
  .bast-standalone { page: bast; }
  .screen-divider { display: block; margin: 36px 0 24px 0; border-top: 2px dashed #9333ea; padding-top: 8px; font-family: system-ui, sans-serif; font-size: 10px; font-weight: 700; color: #6b21a8; text-transform: uppercase; letter-spacing: 0.06em; }
  @media print {
    body { padding: 0; }
    .screen-divider { display: none; }
  }
`;

/**
 * Membangun HTML SPK Resmi (5 Halaman: Pasal 1-13 + Halaman 5 LAMPIRAN Daftar Uraian Tugas)
 */
export function buildSpkDocumentHTML({ contract, mitra = {}, ppkConfig = {}, ppkUser = {} }) {
  const ctx = prepareContractDocContext({ contract, mitra, ppkConfig, ppkUser });
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>SPK - ${escapeHtml(contract?.nomor_spk || '')} - ${escapeHtml(ctx.mitraNama)}</title>
  <style>${SHARED_DOCUMENT_STYLES}</style>
</head>
<body>
  ${buildSpkBodyMarkup(ctx, contract)}
</body>
</html>`;
}

/**
 * Membangun HTML BAST Resmi sesuai format BPS Kabupaten Sambas
 */
export function buildBastDocumentHTML({ contract, mitra = {}, ppkConfig = {}, ppkUser = {} }) {
  const ctx = prepareContractDocContext({ contract, mitra, ppkConfig, ppkUser });
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>BAST - ${escapeHtml(contract?.nomor_bast || '')} - ${escapeHtml(ctx.mitraNama)}</title>
  <style>${SHARED_DOCUMENT_STYLES}</style>
</head>
<body>
  <div class="bast-standalone">
    ${buildBastBodyMarkup(ctx, contract)}
  </div>
</body>
</html>`;
}

/**
 * Membangun HTML Gabungan 1 Berkas Utuh: SPK (Pasal 1-13) + Lampiran Semua Kegiatan + BAST
 * Untuk 1 Mitra dalam 1 Bulan yang menghimpun seluruh kegiatan menjadi satu kesatuan.
 */
export function buildSpkBastCombinedHTML({ contract, mitra = {}, ppkConfig = {}, ppkUser = {} }) {
  const ctx = prepareContractDocContext({ contract, mitra, ppkConfig, ppkUser });
  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>SPK & BAST - ${escapeHtml(ctx.mitraNama)} - ${escapeHtml(contract?.periode_bulan || '')}</title>
  <style>${SHARED_DOCUMENT_STYLES}</style>
</head>
<body>
  ${buildSpkBodyMarkup(ctx, contract)}
  <div class="bast-page">
    <div class="screen-divider">Bagian BAST — Berita Acara Serah Terima Pekerjaan (${ctx.tugasList.length} Kegiatan)</div>
    ${buildBastBodyMarkup(ctx, contract)}
  </div>
</body>
</html>`;
}

/**
 * Membuka pratinjau cetak / simpan PDF di tab/jendela cetak
 */
export function openPrintDocumentWindow(htmlContent) {
  const win = window.open('', '_blank', 'width=980,height=740');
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
