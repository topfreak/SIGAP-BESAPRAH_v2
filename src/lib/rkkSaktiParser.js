/**
 * SIGAP BESAPRAH - Parser & Exporter RKK Website SAKTI (XLSX & PDF)
 * Mendukung:
 * 1. Import RKK SAKTI format Excel (.xlsx, .xls, .csv) termasuk kolom RPD & Realisasi 12 bulan
 * 2. Import RKK SAKTI format PDF cetak resmi (39 halaman Rincian Kertas Kerja Satker)
 * 3. Ekspor POK & RPD ke format Excel resmi BPS Kabupaten Sambas
 */

import XLSX from 'xlsx-js-style';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { detectTimKerjaByKegiatan, NAMA_BULAN } from './pokRpdData';

// Konfigurasi Worker PDF.js untuk Vite
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

// Clean numeric strings (handles commas/dots/spaces)
function parseNum(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : Math.round(val);
  if (!val) return 0;
  const str = String(val).replace(/[^0-9-]/g, '');
  const n = parseInt(str, 10);
  return isNaN(n) ? 0 : n;
}

// Clean float volume
function parseFloatSafe(val) {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  const cleaned = String(val).replace(/,/g, '').replace(/[^0-9.]/g, '');
  const f = parseFloat(cleaned);
  return isNaN(f) ? 0 : f;
}

/**
 * Normalisasi RPD default jika file import hanya RKK murni (tanpa kolom bulanan):
 * Mengalokasikan pagu pada bulan yang masih berjalan/tersisa atau merata secara proporsional.
 */
function buildDefaultMonthlyRpd(pagu, realisasiAwal = null) {
  const arr = new Array(12).fill(0);
  if (!pagu || pagu <= 0) return arr;
  // Letakkan pada bulan aktif atau distribusi proporsional triwulan IV sebagai default awal
  arr[10] = Math.round(pagu * 0.5); // Nov
  arr[11] = pagu - arr[10];           // Des
  return arr;
}

/**
 * 1. PARSER EXCEL / CSV RKK SAKTI
 */
export async function parseRkkExcel(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

  let metadata = {
    tahun_anggaran: 2026,
    kemen_lemb: '(054) BADAN PUSAT STATISTIK',
    unit_org: '(01) Badan Pusat Statistik',
    satker_kode: '428392',
    satker_nama: 'BADAN PUSAT STATISTIK KAB. SAMBAS',
    lokasi: 'KAB. SAMBAS',
    sumber_import: `Import Excel SAKTI (${file.name})`,
    tanggal_import: new Date().toISOString().split('T')[0]
  };

  // Cari kolom bulan jika format RPD 12 bulan tersedia (baik format BOS/SAKTI maupun hasil Export SIGAP)
  let hasMonthlyColumns = false;
  let monthStartCol = -1;
  let paguCol = -1;
  let isSigapExportFormat = false;
  let headerRowIdx = -1;

  for (let r = 0; r < Math.min(10, rows.length); r++) {
    const row = rows[r].map(c => String(c || '').trim());
    const janIdx = row.findIndex(c => c.toLowerCase() === 'januari' || c.toLowerCase().startsWith('januari ('));
    if (janIdx !== -1) {
      hasMonthlyColumns = true;
      monthStartCol = janIdx;
      headerRowIdx = r;
    }
    const pIdx = row.findIndex(c => c.toLowerCase().includes('pagu'));
    if (pIdx !== -1 && paguCol === -1) {
      paguCol = pIdx;
    }
    if (row[0]?.toLowerCase().includes('program / kegiatan / output') && row[1]?.toLowerCase() === 'kode akun') {
      isSigapExportFormat = true;
    }
  }

  // Fallback jika header Pagu di kolom indeks 9 atau 4
  if (paguCol === -1) paguCol = 9;

  // Penanganan langsung untuk file Round-Trip hasil "Download Excel RPD" dari SIGAP BESAPRAH
  if (isSigapExportFormat && hasMonthlyColumns) {
    const roundTripAccounts = [];
    for (let i = Math.max(1, headerRowIdx + 1); i < rows.length; i++) {
      const row = rows[i];
      if (!row || row.length === 0) continue;
      const kodeAkun = String(row[1] || '').trim();
      if (!/^5\d{5}$/.test(kodeAkun)) continue;

      const pathParts = String(row[0] || '').split('/').map(s => s.trim());
      const kegiatanKode = pathParts[0] || '';
      const outputKode = pathParts[1] || '';
      const komponenKode = pathParts[2] || '000';
      const subKomponenKode = pathParts[3] || 'A';

      const rawUraian = String(row[2] || '').trim();
      const uraianMatch = rawUraian.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
      const namaAkun = uraianMatch ? uraianMatch[1].trim() : (rawUraian || `Akun ${kodeAkun}`);
      const outputNama = uraianMatch ? uraianMatch[2].trim() : rawUraian;
      const timKerja = String(row[3] || '').trim() || detectTimKerjaByKegiatan(kegiatanKode, `${namaAkun} ${outputNama}`);
      const rowPagu = parseNum(row[paguCol]);

      const rpdBulanan = new Array(12).fill(0);
      const realisasiAwal = new Array(12).fill(0);
      for (let mIdx = 0; mIdx < 12; mIdx++) {
        rpdBulanan[mIdx] = parseNum(row[monthStartCol + mIdx * 2]);
        realisasiAwal[mIdx] = parseNum(row[monthStartCol + mIdx * 2 + 1]);
      }

      roundTripAccounts.push({
        id: `${outputKode || kegiatanKode}-${komponenKode}-${subKomponenKode}-${kodeAkun}-${roundTripAccounts.length}`,
        programKode: kegiatanKode === '2886' ? '054.01.WA' : '054.01.GG',
        programNama: kegiatanKode === '2886' ? 'Program Dukungan Manajemen' : 'Program Penyediaan dan Pelayanan Informasi Statistik',
        kegiatanKode,
        kegiatanNama: outputNama,
        outputKode,
        outputNama,
        komponenKode,
        komponenNama: `Komponen ${komponenKode}`,
        subKomponenKode,
        subKomponen: `${subKomponenKode} - TANPA SUB KOMPONEN`,
        timKerja,
        kodeAkun,
        namaAkun,
        sumberDana: 'RM',
        pagu: rowPagu,
        rpdBulanan,
        realisasiAwal,
        items: []
      });
    }

    metadata.sumber_import = `Upload Balik Excel RPD (${file.name})`;
    return {
      metadata,
      accounts: roundTripAccounts,
      summary: {
        totalAccounts: roundTripAccounts.length,
        totalPagu: roundTripAccounts.reduce((sum, a) => sum + (a.pagu || 0), 0),
        hasMonthlyRpd: true,
        isRoundTripExport: true
      }
    };
  }

  const accounts = [];
  let ctx = {
    programKode: '054.01.GG',
    programNama: 'Program Penyediaan dan Pelayanan Informasi Statistik',
    kegiatanKode: '',
    kegiatanNama: '',
    outputKode: '',
    outputNama: '',
    komponenKode: '',
    komponenNama: '',
    subKomponenKode: 'A',
    subKomponen: 'A - TANPA SUB KOMPONEN',
    currentAccount: null
  };

  const reProgram = /^\d{3}\.\d{2}\.[A-Z0-9]{2}$/;
  const reKegiatan = /^\d{4}$/;
  const reOutput = /^\d{4}\.[A-Z]{3}\.[A-Z0-9]{3}$/;
  const reKomponen = /^\d{3}$/;
  const reSubKomp = /^[A-Z]$/;
  const reAkun = /^5\d{5}$/;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0) continue;

    // Hentikan pembacaan jika mencapai blok footer ringkasan JUMLAH / Catatan di bawah tabel
    const hasJumlahCol = row.some((cell, idx) => idx >= 10 && idx <= 16 && String(cell || '').trim().toUpperCase() === 'JUMLAH');
    const col1Str = String(row[1] || '').trim().toLowerCase();
    if (hasJumlahCol || col1Str.startsWith('catatan')) {
      ctx.currentAccount = null;
      break;
    }

    // Deteksi kode di kolom 0 atau kolom 1
    let col0 = String(row[0] || '').trim();
    let col1 = String(row[1] || '').trim();
    let code = col0 || col1;

    // Cari uraian di kolom teks pertama setelah kode (biasanya col 3 atau col 1)
    let uraian = '';
    for (let c = 1; c < Math.min(6, row.length); c++) {
      const cellStr = String(row[c] || '').trim();
      if (cellStr && !reAkun.test(cellStr) && cellStr !== '-') {
        uraian = cellStr;
        break;
      }
    }

    // Ambil pagu (termasuk fallback jika kolom Jumlah Biaya bergeser ke col 10 di halaman akhir SAKTI)
    let rowPagu = parseNum(row[paguCol]) || parseNum(row[paguCol + 1]);
    if (rowPagu === 0 && paguCol === 9) {
      // Coba cari nilai angka besar di kolom 7..11
      for (let c = 5; c < Math.min(12, row.length); c++) {
        const val = parseNum(row[c]);
        if (val >= 1000 && c !== 7) { // c=7 sering harga satuan
          rowPagu = val;
          break;
        }
      }
    }

    if (reProgram.test(code)) {
      ctx.programKode = code;
      ctx.programNama = uraian || ctx.programNama;
      ctx.currentAccount = null;
    } else if (reKegiatan.test(code)) {
      ctx.kegiatanKode = code;
      ctx.kegiatanNama = uraian;
      ctx.currentAccount = null;
    } else if (reOutput.test(code)) {
      ctx.outputKode = code;
      ctx.outputNama = uraian;
      ctx.currentAccount = null;
    } else if (reKomponen.test(code)) {
      ctx.komponenKode = code;
      ctx.komponenNama = uraian;
      ctx.currentAccount = null;
    } else if (reSubKomp.test(code)) {
      ctx.subKomponenKode = code;
      ctx.subKomponen = `${code} - ${uraian || 'SUB KOMPONEN'}`;
      ctx.currentAccount = null;
    } else if (reAkun.test(code) || (col1 && reAkun.test(col1))) {
      const kodeAkun = reAkun.test(code) ? code : col1;
      const namaAkun = String(row[3] || row[2] || uraian || `Akun ${kodeAkun}`).trim().replace(/'$/, '');

      let rpdBulanan = new Array(12).fill(0);
      let realisasiAwal = new Array(12).fill(0);

      if (hasMonthlyColumns && monthStartCol !== -1) {
        for (let mIdx = 0; mIdx < 12; mIdx++) {
          rpdBulanan[mIdx] = parseNum(row[monthStartCol + mIdx * 2]);
          realisasiAwal[mIdx] = parseNum(row[monthStartCol + mIdx * 2 + 1]);
        }
      } else {
        rpdBulanan = buildDefaultMonthlyRpd(rowPagu);
      }

      const accId = `${ctx.outputKode || ctx.kegiatanKode}-${ctx.komponenKode || '000'}-${ctx.subKomponenKode || 'A'}-${kodeAkun}-${accounts.length}`;
      const newAcc = {
        id: accId,
        programKode: ctx.programKode,
        programNama: ctx.programNama,
        kegiatanKode: ctx.kegiatanKode,
        kegiatanNama: ctx.kegiatanNama,
        outputKode: ctx.outputKode,
        outputNama: ctx.outputNama,
        komponenKode: ctx.komponenKode,
        komponenNama: ctx.komponenNama,
        subKomponenKode: ctx.subKomponenKode || 'A',
        subKomponen: ctx.subKomponen,
        timKerja: detectTimKerjaByKegiatan(ctx.kegiatanKode, `${ctx.kegiatanNama} ${ctx.outputNama}`),
        kodeAkun,
        namaAkun,
        sumberDana: 'RM',
        pagu: rowPagu,
        rpdBulanan,
        realisasiAwal,
        items: [],
        _akunSheetRowIdx: i,
        _itemRpdSums: new Array(12).fill(0),
        _itemRealSums: new Array(12).fill(0),
        _hasItemMonthly: false
      };

      accounts.push(newAcc);
      ctx.currentAccount = newAcc;
    } else if (ctx.currentAccount) {
      // Baris rincian item (volume / satuan / harga satuan)
      const col3 = String(row[3] || '').trim();
      const itemDesc = String(row[4] || '').trim() || (col3 !== '-' ? col3 : '');
      const volRaw = String(row[6] || '').trim();
      const harga = parseNum(row[7]);
      const jumlah = parseNum(row[paguCol]) || parseNum(row[paguCol + 1]) || parseNum(row[8]);

      if (hasMonthlyColumns && monthStartCol !== -1) {
        for (let mIdx = 0; mIdx < 12; mIdx++) {
          const itemRpd = parseNum(row[monthStartCol + mIdx * 2]);
          const itemReal = parseNum(row[monthStartCol + mIdx * 2 + 1]);
          if (itemRpd !== 0 || itemReal !== 0) {
            ctx.currentAccount._hasItemMonthly = true;
          }
          ctx.currentAccount._itemRpdSums[mIdx] += itemRpd;
          ctx.currentAccount._itemRealSums[mIdx] += itemReal;
        }
      }

      if (itemDesc && !itemDesc.toLowerCase().includes('kppn') && !itemDesc.toLowerCase().includes('lokasi') && (jumlah > 0 || harga > 0)) {
        const volMatch = volRaw.match(/^([\d.,]+)\s*(.*)$/);
        ctx.currentAccount.items.push({
          deskripsi: itemDesc,
          volume: volMatch ? parseFloatSafe(volMatch[1]) : 1,
          satuan: volMatch && volMatch[2] ? volMatch[2] : 'Paket',
          hargaSatuan: harga || jumlah,
          jumlah: jumlah || rowPagu
        });
      }
    }
  }

  // Gunakan penjumlahan item bila sel akun berisi rumus SUM(...) dan memiliki rincian item
  // (memastikan file yang diedit di item maupun belum di-recalculate tetap terbaca akurat),
  // sementara jika user mengetik angka langsung menimpa rumus di baris akun (!cell.f), pakai angka akun.
  const finalizedAccounts = accounts.map((acc) => {
    if (hasMonthlyColumns && monthStartCol !== -1 && acc.items.length > 0) {
      for (let mIdx = 0; mIdx < 12; mIdx++) {
        const rpdCell = sheet[XLSX.utils.encode_cell({ r: acc._akunSheetRowIdx, c: monthStartCol + mIdx * 2 })];
        const realCell = sheet[XLSX.utils.encode_cell({ r: acc._akunSheetRowIdx, c: monthStartCol + mIdx * 2 + 1 })];
        if (rpdCell?.f && /^sum\(/i.test(String(rpdCell.f).trim())) {
          acc.rpdBulanan[mIdx] = acc._itemRpdSums[mIdx];
        }
        if (realCell?.f && /^sum\(/i.test(String(realCell.f).trim())) {
          acc.realisasiAwal[mIdx] = acc._itemRealSums[mIdx];
        }
      }
    }
    const { _akunSheetRowIdx, _itemRpdSums, _itemRealSums, _hasItemMonthly, ...cleanAcc } = acc;
    return cleanAcc;
  });

  return {
    metadata,
    accounts: finalizedAccounts,
    summary: {
      totalAccounts: finalizedAccounts.length,
      totalPagu: finalizedAccounts.reduce((sum, a) => sum + (a.pagu || 0), 0),
      hasMonthlyRpd: hasMonthlyColumns
    }
  };
}

/**
 * 2. PARSER PDF RKK SAKTI RESMI (Menangani dokumen RKK 39 halaman SAKTI)
 */
export async function parseRkkPdf(file) {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;

  let allLines = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    // Kelompokkan item teks berdasarkan koordinat Y (toleransi 3px)
    const rowsByY = {};
    for (const item of textContent.items) {
      const text = item.str;
      if (!text || !text.trim()) continue;
      const y = Math.round(item.transform[5] / 3) * 3;
      const x = Math.round(item.transform[4]);
      if (!rowsByY[y]) rowsByY[y] = [];
      rowsByY[y].push({ x, text: text.trim() });
    }

    // Urutkan Y dari atas ke bawah (koordinat PDF Y membesar ke atas)
    const sortedYs = Object.keys(rowsByY).map(Number).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const items = rowsByY[y].sort((a, b) => a.x - b.x);
      const lineStr = items.map(i => i.text).join(' ');
      allLines.push({ lineStr, items });
    }
  }

  let metadata = {
    tahun_anggaran: 2026,
    kemen_lemb: '(054) BADAN PUSAT STATISTIK',
    unit_org: '(01) Badan Pusat Statistik',
    satker_kode: '428392',
    satker_nama: 'BADAN PUSAT STATISTIK KAB. SAMBAS',
    lokasi: 'KAB. SAMBAS',
    sumber_import: `Import PDF RKK SAKTI (${file.name}, ${pdf.numPages} Hal)`,
    tanggal_import: new Date().toISOString().split('T')[0]
  };

  // Cari Alokasi Satker & Tahun dari header PDF
  for (const { lineStr } of allLines.slice(0, 25)) {
    const mAlokasi = lineStr.match(/ALOKASI\s*[:\s]*Rp\.?\s*([\d.,]+)/i);
    if (mAlokasi) metadata.alokasi_pdf = parseNum(mAlokasi[1]);
    const mTahun = lineStr.match(/T\.A\.\s*(\d{4})/i);
    if (mTahun) metadata.tahun_anggaran = parseInt(mTahun[1], 10);
  }

  const accounts = [];
  let ctxPdf = {
    programKode: '054.01.GG',
    programNama: 'Program Penyediaan dan Pelayanan Informasi Statistik',
    kegiatanKode: '',
    kegiatanNama: '',
    outputKode: '',
    outputNama: '',
    komponenKode: '',
    komponenNama: '',
    subKomponenKode: 'A',
    subKomponen: 'A - TANPA SUB KOMPONEN',
    currentAccount: null
  };

  const reProgram = /^(\d{3}\.\d{2}\.[A-Z0-9]{2})\s+(.+?)\s+([\d,]+)$/;
  const reKegiatan = /^(\d{4})\s+(.+?)\s+([\d,]+)$/;
  const reOutput = /^(\d{4}\.[A-Z]{3}\.[A-Z0-9]{3})\s+(.+?)(?:\s+([\d,]+))?$/;
  const reKomponen = /^(\d{3})\s+([A-Za-z].+?)\s+([\d,]+)(?:\s+[UP])?$/;
  const reAkun = /^(5\d{5})\s+(.+?)\s+([\d,]+)(?:\s+9)?(?:\s+RM)?$/;
  const reAkunAlt = /\b(5\d{5})\b\s+([A-Za-z\s(),/-]+?)\s+([\d,]{4,})/;

  for (const { lineStr, items } of allLines) {
    // Skip header / footer halaman
    if (
      lineStr.includes('RINCIAN KERTAS KERJA') ||
      lineStr.includes('PERHITUNGAN TAHUN') ||
      lineStr.includes('KEMEN/LEMB') ||
      lineStr.includes('(KPPN.') ||
      lineStr.startsWith('Halaman :')
    ) {
      continue;
    }

    const firstToken = items[0]?.text || '';

    // 1. Cek Program
    if (/^\d{3}\.\d{2}\.[A-Z0-9]{2}$/.test(firstToken)) {
      ctxPdf.programKode = firstToken;
      ctxPdf.programNama = items.slice(1, -1).map(i => i.text).join(' ') || ctxPdf.programNama;
      continue;
    }

    // 2. Cek Output RO (misal 2896.BMA.004)
    if (/^\d{4}\.[A-Z]{3}\.[A-Z0-9]{3}$/.test(firstToken)) {
      ctxPdf.outputKode = firstToken;
      ctxPdf.outputNama = items.slice(1).filter(i => !/^[\d,]+$/.test(i.text)).map(i => i.text).join(' ');
      continue;
    }

    // 3. Cek Kegiatan 4 digit (misal 2902)
    if (/^\d{4}$/.test(firstToken)) {
      ctxPdf.kegiatanKode = firstToken;
      ctxPdf.kegiatanNama = items.slice(1).filter(i => !/^[\d,]+$/.test(i.text)).map(i => i.text).join(' ');
      continue;
    }

    // 4. Cek Komponen 3 digit (misal 051, 005, 530)
    if (/^\d{3}$/.test(firstToken) && items.length >= 2) {
      ctxPdf.komponenKode = firstToken;
      ctxPdf.komponenNama = items.slice(1).filter(i => !/^[\d,]+$/.test(i.text) && i.text !== 'U' && i.text !== 'P').map(i => i.text).join(' ');
      continue;
    }

    // 4B. Cek SubKomponen 1 huruf (misal A, B, C)
    if (/^[A-Z]$/.test(firstToken) && items.length >= 2) {
      const subName = items.slice(1).filter(i => !/^[\d,]+$/.test(i.text)).map(i => i.text).join(' ');
      ctxPdf.subKomponenKode = firstToken;
      ctxPdf.subKomponen = `${firstToken} - ${subName || 'SUB KOMPONEN'}`;
      continue;
    }

    // 5. Cek Akun 6 digit (5xxxxx)
    let matchedAkun = null;
    let akunNama = '';
    let akunPagu = 0;

    if (/^5\d{5}$/.test(firstToken)) {
      matchedAkun = firstToken;
      // Cari nominal di sebelah kanan (angka dengan koma ribuan >= 1000)
      const numItems = items.filter(i => /^[\d,]+$/.test(i.text) && parseNum(i.text) >= 1000);
      akunPagu = numItems.length > 0 ? parseNum(numItems[numItems.length - 1].text) : 0;
      akunNama = items
        .slice(1)
        .filter(i => i.text !== 'RM' && i.text !== '9' && !/^[\d,]+$/.test(i.text))
        .map(i => i.text)
        .join(' ');
    } else {
      const mAlt = lineStr.match(reAkunAlt);
      if (mAlt) {
        matchedAkun = mAlt[1];
        akunNama = mAlt[2].trim();
        akunPagu = parseNum(mAlt[3]);
      }
    }

    if (matchedAkun) {
      const accId = `${ctxPdf.outputKode || ctxPdf.kegiatanKode}-${ctxPdf.komponenKode || '000'}-${ctxPdf.subKomponenKode || 'A'}-${matchedAkun}-${accounts.length}`;
      const newAcc = {
        id: accId,
        programKode: ctxPdf.programKode,
        programNama: ctxPdf.programNama,
        kegiatanKode: ctxPdf.kegiatanKode,
        kegiatanNama: ctxPdf.kegiatanNama,
        outputKode: ctxPdf.outputKode,
        outputNama: ctxPdf.outputNama,
        komponenKode: ctxPdf.komponenKode,
        komponenNama: ctxPdf.komponenNama,
        subKomponenKode: ctxPdf.subKomponenKode || 'A',
        subKomponen: ctxPdf.subKomponen,
        timKerja: detectTimKerjaByKegiatan(ctxPdf.kegiatanKode, `${ctxPdf.kegiatanNama} ${ctxPdf.outputNama}`),
        kodeAkun: matchedAkun,
        namaAkun: akunNama || `Belanja Akun ${matchedAkun}`,
        sumberDana: 'RM',
        pagu: akunPagu,
        rpdBulanan: buildDefaultMonthlyRpd(akunPagu),
        realisasiAwal: new Array(12).fill(0),
        items: []
      };
      accounts.push(newAcc);
      ctxPdf.currentAccount = newAcc;
      continue;
    }

    // 6. Cek baris detail item (diawali '-' atau memiliki pola Volume + Satuan + Harga + Jumlah)
    if (ctxPdf.currentAccount) {
      const itemMatch = lineStr.match(/^[-]?\s*(.+?)\s+(\d+(?:\.\d+)?)\s+([A-Za-z/-]+)\s+([\d,]+)\s+([\d,]+)(?:\s+\*)?$/);
      if (itemMatch) {
        ctxPdf.currentAccount.items.push({
          deskripsi: itemMatch[1].replace(/^-\s*/, '').trim(),
          volume: parseFloat(itemMatch[2]) || 1,
          satuan: itemMatch[3],
          hargaSatuan: parseNum(itemMatch[4]),
          jumlah: parseNum(itemMatch[5])
        });
      }
    }
  }

  return {
    metadata,
    accounts,
    summary: {
      totalAccounts: accounts.length,
      totalPagu: accounts.reduce((sum, a) => sum + (a.pagu || 0), 0),
      hasMonthlyRpd: false,
      pdfPages: pdf.numPages
    }
  };
}

/**
 * Pembagian RPD awal untuk Tahun Anggaran Baru (ketika file RKK belum memiliki jadwal bulan).
 */
export function distributeNewYearRpd(acc, mode = 'empty') {
  const pagu = Number(acc?.pagu) || 0;
  const arr = new Array(12).fill(0);
  if (pagu <= 0 || mode === 'empty') return arr;

  const isRoutine = String(acc?.kodeAkun || '').startsWith('51') ||
    acc?.outputKode === '2886.EBA.994' ||
    String(acc?.kegiatanKode || '') === '2886';

  if (mode === 'equal12' || (mode === 'routine_auto' && isRoutine)) {
    const base = Math.floor(pagu / 12);
    for (let i = 0; i < 11; i++) arr[i] = base;
    arr[11] = pagu - base * 11;
    return arr;
  }

  return arr; // 'routine_auto' untuk kegiatan teknis dibiarkan Rp 0 agar dijadwalkan Tim Kerja
}

function matchExistingPokAccount(inc, existingAccounts, usedIndices) {
  const subInc = inc.subKomponenKode || (inc.subKomponen ? inc.subKomponen.charAt(0) : 'A');

  let idx = existingAccounts.findIndex((ex, i) =>
    !usedIndices.has(i) &&
    ex.outputKode === inc.outputKode &&
    ex.komponenKode === inc.komponenKode &&
    (ex.subKomponenKode || (ex.subKomponen ? ex.subKomponen.charAt(0) : 'A')) === subInc &&
    ex.kodeAkun === inc.kodeAkun
  );

  if (idx === -1) {
    idx = existingAccounts.findIndex((ex, i) =>
      !usedIndices.has(i) &&
      ex.outputKode === inc.outputKode &&
      ex.komponenKode === inc.komponenKode &&
      ex.kodeAkun === inc.kodeAkun
    );
  }

  if (idx === -1) {
    idx = existingAccounts.findIndex((ex, i) =>
      !usedIndices.has(i) &&
      ex.kegiatanKode === inc.kegiatanKode &&
      ex.komponenKode === inc.komponenKode &&
      ex.kodeAkun === inc.kodeAkun
    );
  }

  if (idx !== -1) {
    usedIndices.add(idx);
    return existingAccounts[idx];
  }
  return null;
}

/**
 * SMART MERGE & MODE TAHUN BARU:
 * - Jika isNewFiscalYear = true: mulai bersih dari nol, realisasi 0, jadwal RPD sesuai newYearMode.
 * - Jika file tidak memuat kolom Jan-Des: pertahankan jadwal RPD & realisasi Jan-Des akun cocok.
 */
export function mergeImportedPokAccounts(incomingAccounts, existingAccounts = [], options = {}) {
  const opts = typeof options === 'boolean' ? { hasMonthlyRpd: options } : (options || {});
  const { hasMonthlyRpd = false, isNewFiscalYear = false, newYearMode = 'empty' } = opts;

  if (!Array.isArray(incomingAccounts) || incomingAccounts.length === 0) {
    return { accounts: [], matchedCount: 0, newCount: 0 };
  }

  if (isNewFiscalYear) {
    const hasNonZeroMonthly = incomingAccounts.some(
      (inc) =>
        inc.rpdBulanan?.some((v) => Number(v) > 0) ||
        inc.realisasiAwal?.some((v) => Number(v) > 0)
    );
    const freshAccounts = incomingAccounts.map((inc) => ({
      ...inc,
      rpdBulanan: (hasMonthlyRpd && hasNonZeroMonthly) ? inc.rpdBulanan : distributeNewYearRpd(inc, newYearMode),
      realisasiAwal: (hasMonthlyRpd && hasNonZeroMonthly) ? inc.realisasiAwal : new Array(12).fill(0)
    }));
    return { accounts: freshAccounts, matchedCount: 0, newCount: freshAccounts.length };
  }

  if (hasMonthlyRpd || !Array.isArray(existingAccounts) || existingAccounts.length === 0) {
    // Tetap cocokkan ID, timKerja & items dari existing bila file Excel tidak membawanya
    const usedIndices = new Set();
    const accountsWithItems = incomingAccounts.map((inc) => {
      const match = matchExistingPokAccount(inc, existingAccounts, usedIndices);
      if (!match) return inc;
      return {
        ...inc,
        id: match.id,
        timKerja: match.timKerja || inc.timKerja,
        items: (inc.items && inc.items.length > 0) ? inc.items : (match.items || [])
      };
    });
    return {
      accounts: accountsWithItems,
      matchedCount: incomingAccounts.length,
      newCount: 0
    };
  }

  const usedIndices = new Set();
  let matchedCount = 0;
  let newCount = 0;

  const mergedAccounts = incomingAccounts.map((inc) => {
    const match = matchExistingPokAccount(inc, existingAccounts, usedIndices);
    if (!match) {
      newCount++;
      return inc;
    }

    matchedCount++;
    const preservedReal = [...(match.realisasiAwal || new Array(12).fill(0))];
    const preservedRpd = [...(match.rpdBulanan || new Array(12).fill(0))];

    const currentRpdTotal = preservedRpd.reduce((a, b) => a + b, 0);
    let delta = (inc.pagu || 0) - currentRpdTotal;

    if (delta > 0) {
      preservedRpd[11] = (preservedRpd[11] || 0) + delta;
    } else if (delta < 0) {
      let toCut = Math.abs(delta);
      for (let mIdx = 11; mIdx >= 0 && toCut > 0; mIdx--) {
        const floorVal = preservedReal[mIdx] || 0;
        const reducible = Math.max(0, (preservedRpd[mIdx] || 0) - floorVal);
        const cut = Math.min(reducible, toCut);
        preservedRpd[mIdx] -= cut;
        toCut -= cut;
      }
      for (let mIdx = 11; mIdx >= 0 && toCut > 0; mIdx--) {
        const cut = Math.min(preservedRpd[mIdx] || 0, toCut);
        preservedRpd[mIdx] -= cut;
        toCut -= cut;
      }
    }

    return {
      ...inc,
      id: match.id,
      rpdBulanan: preservedRpd,
      realisasiAwal: preservedReal
    };
  });

  return { accounts: mergedAccounts, matchedCount, newCount };
}

/**
 * DIFF AUDIT: Bandingkan file import vs data POK aktif sebelum diterapkan
 * untuk mendeteksi pagu naik, turun, akun baru/terhapus, dan bentrok antrean SPJ.
 */
export function analyzePokImportDiff(incomingAccounts = [], currentPokAccounts = []) {
  const usedIndices = new Set();
  const increased = [];
  const decreased = [];
  const added = [];
  const conflicts = [];
  let unchangedCount = 0;

  incomingAccounts.forEach((inc) => {
    const match = matchExistingPokAccount(inc, currentPokAccounts, usedIndices);
    if (!match) {
      added.push(inc);
      return;
    }

    const oldPagu = Number(match.pagu) || 0;
    const newPagu = Number(inc.pagu) || 0;
    const delta = newPagu - oldPagu;

    if (delta > 0) {
      increased.push({ ...inc, oldPagu, newPagu, delta });
    } else if (delta < 0) {
      decreased.push({ ...inc, oldPagu, newPagu, delta });
    } else {
      unchangedCount++;
    }

    // Cek bentrok terhadap total realisasi + komitmen antrean SPJ berjalan
    const committed = (Number(match.totalRealisasi) || 0) + (Number(match.komitmenOnProgress) || 0);
    if (newPagu < committed) {
      conflicts.push({
        ...inc,
        oldPagu,
        newPagu,
        committed,
        shortfall: committed - newPagu
      });
    }
  });

  const removed = currentPokAccounts.filter((_, i) => !usedIndices.has(i));
  const oldTotalPagu = currentPokAccounts.reduce((s, a) => s + (a.pagu || 0), 0);
  const newTotalPagu = incomingAccounts.reduce((s, a) => s + (a.pagu || 0), 0);

  return {
    increased,
    decreased,
    added,
    removed,
    conflicts,
    unchangedCount,
    oldTotalPagu,
    newTotalPagu,
    totalDeltaPagu: newTotalPagu - oldTotalPagu
  };
}

/**
 * Bangun ekspresi SUM Excel aman (mendukung list baris non-berurutan & range berurutan)
 */
function buildExcelSumExpr(colIdx, rowNums) {
  if (!rowNums || rowNums.length === 0) return '0';
  const col = XLSX.utils.encode_col(colIdx);
  const first = rowNums[0];
  const last = rowNums[rowNums.length - 1];
  const isContiguous = rowNums.length > 1 && (last - first + 1 === rowNums.length) &&
    rowNums.every((r, idx) => r === first + idx);
  if (isContiguous) return `SUM(${col}${first}:${col}${last})`;
  if (rowNums.length <= 25) return `SUM(${rowNums.map((r) => `${col}${r}`).join(',')})`;

  const chunks = [];
  for (let i = 0; i < rowNums.length; i += 25) {
    const slice = rowNums.slice(i, i + 25);
    chunks.push(`SUM(${slice.map((r) => `${col}${r}`).join(',')})`);
  }
  return chunks.join('+');
}

/**
 * Distribusikan nilai bulanan akun secara proporsional ke daftar item detailnya
 * agar penjumlahan baris item di Excel persis sama dengan nilai akun sampai ke rupiah.
 */
function allocateMonthlyAcrossItems(monthlyArr, items) {
  const count = items.length;
  const perItem = Array.from({ length: count }, () => new Array(12).fill(0));
  if (count === 0) return perItem;

  const weights = items.map((it) => Math.max(0, Number(it.jumlah) || 0));
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  for (let m = 0; m < 12; m++) {
    const val = Math.round(Number(monthlyArr?.[m]) || 0);
    if (val === 0) continue;
    if (totalWeight <= 0) {
      perItem[0][m] = val;
      continue;
    }
    let allocated = 0;
    for (let k = 0; k < count - 1; k++) {
      const part = Math.round((val * weights[k]) / totalWeight);
      perItem[k][m] = part;
      allocated += part;
    }
    perItem[count - 1][m] = val - allocated;
  }
  return perItem;
}

/**
 * 3. EKSPOR POK & RPD 12 BULAN KE EXCEL (.xlsx) SESUAI FORMAT RKK_MULTIYEAR_SATKER
 * Kolom ringkas (tanpa kolom kosong/duplikat s.d. Periode/%/SISA ANGGARAN),
 * warna blok, font Arial non-bold/non-underline sesuai contoh kantor, rumus Excel lengkap,
 * dan siap di-import kembali lewat tombol Import RKK SAKTI (PDF / XLSX).
 */
export function exportRkkRpdToExcel(pokAccounts, metadata) {
  const ws = {};
  const merges = [];
  let maxRow = 3;
  // Kolom kompak:
  // A-C(0-2)=Kode, D(3)=" - ", E-F(4-5)=Uraian, G(6)=Vol, H-I(7-8)=Harga Satuan, J(9)=Pagu Revisi,
  // K(10)=Kontrol (Sum Jan-Des RPD), L(11)=Sisa (J-K), M..AJ(12..35)=Januari..Desember (RPD & Realisasi), AK(36)=Cek
  const COL_KONTROL = 10;
  const COL_SISA = 11;
  const COL_MONTH_START = 12;
  const COL_CHECK = 36;
  const MAX_COL = COL_CHECK;

  const THIN_BORDER = {
    top: { style: 'thin', color: { rgb: 'CBD5E1' } },
    bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
    left: { style: 'thin', color: { rgb: 'CBD5E1' } },
    right: { style: 'thin', color: { rgb: 'CBD5E1' } }
  };
  const HEADER_BORDER = {
    top: { style: 'thin', color: { rgb: '475569' } },
    bottom: { style: 'thin', color: { rgb: '475569' } },
    left: { style: 'thin', color: { rgb: '475569' } },
    right: { style: 'thin', color: { rgb: '475569' } }
  };
  const JUMLAH_BORDER = {
    top: { style: 'thin', color: { rgb: '000000' } },
    bottom: { style: 'double', color: { rgb: '000000' } },
    left: { style: 'thin', color: { rgb: 'CBD5E1' } },
    right: { style: 'thin', color: { rgb: 'CBD5E1' } }
  };
  const TOP_THICK_BORDER = {
    top: { style: 'thick', color: { rgb: '000000' } },
    bottom: { style: 'thin', color: { rgb: '475569' } },
    left: { style: 'thin', color: { rgb: '475569' } },
    right: { style: 'thin', color: { rgb: '475569' } }
  };

  const makeStyle = ({
    bg = null,
    fg = '000000',
    bold = false,
    italic = false,
    underline = false,
    sz = 8,
    h = 'left',
    v = 'center',
    border = THIN_BORDER,
    numFmt = null
  } = {}) => {
    const font = { name: 'Arial', sz, bold, color: { rgb: fg } };
    if (italic) font.italic = true;
    if (underline) font.underline = true;
    const s = {
      font,
      alignment: { horizontal: h, vertical: v },
      border
    };
    if (bg) {
      s.fill = { patternType: 'solid', fgColor: { rgb: bg } };
    }
    if (numFmt) {
      s.numFmt = numFmt;
    }
    return s;
  };

  const setCell = (row1, col0, cellSpec) => {
    if (row1 > maxRow) maxRow = row1;
    const addr = XLSX.utils.encode_cell({ r: row1 - 1, c: col0 });
    ws[addr] = cellSpec;
  };
  const setCellStyle = (row1, col0, styleObj) => {
    if (row1 > maxRow) maxRow = row1;
    const addr = XLSX.utils.encode_cell({ r: row1 - 1, c: col0 });
    if (!ws[addr]) {
      ws[addr] = { t: 's', v: '', s: styleObj };
    } else {
      ws[addr].s = styleObj;
    }
  };
  const fillStyleRange = (row1, cStart, cEnd, styleObj) => {
    for (let c = cStart; c <= cEnd; c++) {
      setCellStyle(row1, c, styleObj);
    }
  };
  const setStr = (row1, col0, val, s = null) =>
    setCell(row1, col0, s ? { t: 's', v: String(val ?? ''), s } : { t: 's', v: String(val ?? '') });
  const setNum = (row1, col0, val, z = '#,##0', s = null) =>
    setCell(row1, col0, s ? { t: 'n', v: Number(val) || 0, z, s } : { t: 'n', v: Number(val) || 0, z });
  const setFormula = (row1, col0, formula, cachedVal, z = '#,##0', s = null) =>
    setCell(
      row1,
      col0,
      s ? { t: 'n', f: formula, v: Number(cachedVal) || 0, z, s } : { t: 'n', f: formula, v: Number(cachedVal) || 0, z }
    );
  const setStrFormula = (row1, col0, formula, cachedStr, s = null) =>
    setCell(
      row1,
      col0,
      s ? { t: 's', f: formula, v: String(cachedStr ?? ''), s } : { t: 's', f: formula, v: String(cachedStr ?? '') }
    );
  const addMerge = (r1Start, c0Start, r1End, c0End) => {
    merges.push({
      s: { r: r1Start - 1, c: c0Start },
      e: { r: r1End - 1, c: c0End }
    });
  };

  const sumArr = (arr) => (arr || []).reduce((s, v) => s + (Number(v) || 0), 0);

  // Pasang rumus Kontrol (K = SUM 12 bulan RPD) dan Sisa (L = J - K)
  const applyRowRollups = (row1, paguVal, rpdArr) => {
    const totalRpd = sumArr(rpdArr);
    const rpdCols = Array.from({ length: 12 }, (_, m) => `${XLSX.utils.encode_col(COL_MONTH_START + m * 2)}${row1}`);
    setFormula(row1, COL_KONTROL, `SUM(${rpdCols.join(',')})`, totalRpd, '#,##0'); // K: Kontrol Jan-Des
    setFormula(row1, COL_SISA, `J${row1}-K${row1}`, paguVal - totalRpd, '#,##0'); // L: Sisa RPD vs Pagu
  };

  // Warna blok, bold, underline, & font sesuai format RKK_MULTIYEAR_SATKER
  const styleHierarchyRow = (
    row1,
    {
      leftFg = '000000',
      leftBold = false,
      leftItalic = false,
      leftUnderline = false,
      blockBg = null,
      blockBold = false,
      isItemRow = false,
      isKroOrLokasi = false
    }
  ) => {
    fillStyleRange(
      row1,
      0,
      2,
      makeStyle({ fg: leftFg, bold: leftBold, italic: leftItalic, underline: leftUnderline, sz: 8, h: 'left' })
    );
    fillStyleRange(
      row1,
      3,
      5,
      makeStyle({ fg: leftFg, bold: leftBold, italic: leftItalic, underline: leftUnderline, sz: 8, h: 'left' })
    );
    setCellStyle(
      row1,
      6,
      makeStyle({
        fg: isKroOrLokasi && leftFg === 'B10301' ? 'B10301' : leftFg,
        bold: leftBold,
        italic: leftItalic,
        underline: leftUnderline,
        sz: 8,
        h: 'center'
      })
    );
    fillStyleRange(
      row1,
      7,
      8,
      makeStyle({ fg: leftFg, bold: leftBold, italic: leftItalic, sz: 8, h: 'right', numFmt: isItemRow ? '#,##0' : null })
    );
    setCellStyle(
      row1,
      9,
      makeStyle({ fg: leftFg, bold: leftBold || blockBold, italic: leftItalic, underline: leftUnderline, sz: 8, h: 'right', numFmt: '#,##0' })
    );

    // Kolom K-L (Kontrol & Sisa): emas #FFD965 (atau warna blok hierarki RO/Komp/SubKomp)
    const klBg = blockBg || 'FFD965';
    fillStyleRange(row1, COL_KONTROL, COL_SISA, makeStyle({ bg: klBg, fg: '000000', bold: blockBold, sz: 8, h: 'right', numFmt: '#,##0' }));

    // Kolom M-AJ (12 bulan RPD & Realisasi): berwarna sesuai level hierarki, atau putih pada item/program/kegiatan/KRO
    const monthStyle = makeStyle({
      bg: isItemRow ? null : blockBg,
      fg: '000000',
      bold: blockBold,
      sz: 8,
      h: 'right',
      numFmt: '#,##0'
    });
    fillStyleRange(row1, COL_MONTH_START, COL_MONTH_START + 23, monthStyle);
  };

  // --- HEADER BARIS 1-3 (Format RKK_MULTIYEAR_SATKER ringkas) ---
  const h1BlueStyle = makeStyle({ bg: '0099CC', fg: '000000', bold: true, sz: 9, h: 'center', border: HEADER_BORDER });
  const goldHeaderStyle = makeStyle({ bg: 'FFD965', fg: '000000', bold: true, sz: 9, h: 'center', border: HEADER_BORDER });
  const goldSubHeaderStyle = makeStyle({ bg: 'FFD965', fg: '000000', bold: true, sz: 8, h: 'center', border: HEADER_BORDER });
  const greenHeaderLeft = makeStyle({ bg: '92D050', fg: '000000', bold: true, sz: 9, h: 'center', border: HEADER_BORDER });
  const greenHeaderNum = makeStyle({ bg: '92D050', fg: '000000', bold: true, sz: 9, h: 'right', border: HEADER_BORDER, numFmt: '#,##0' });
  const aquaMonthHeader = makeStyle({ bg: '00FFFF', fg: '000000', bold: true, sz: 9, h: 'center', border: HEADER_BORDER });
  const monthSubHeaderStyle = makeStyle({ bg: 'F8FAFC', fg: '000000', bold: true, sz: 8, h: 'center', v: 'center', border: HEADER_BORDER });

  setStr(1, 0, ' ', makeStyle({ fg: '0C0C5E', bold: true, sz: 8, h: 'left' }));
  setStr(1, 1, 'Uraian');
  addMerge(1, 1, 1, 5); // B1:F1
  addMerge(1, COL_KONTROL, 1, COL_SISA); // K1:L1 Sum Jan-Des
  setStr(1, 9, 'Pagu Revisi');
  setStr(1, COL_KONTROL, 'Sum Jan-Des');
  fillStyleRange(1, 1, 9, h1BlueStyle);
  fillStyleRange(1, COL_KONTROL, COL_SISA, goldHeaderStyle);

  setStr(2, 1, 'JUMLAH SELURUHNYA');
  addMerge(2, 1, 2, 5); // B2:F2
  setStr(2, COL_KONTROL, 'Kontrol');
  setStr(2, COL_SISA, 'Sisa');
  fillStyleRange(2, 1, 8, greenHeaderLeft);
  fillStyleRange(2, COL_KONTROL, COL_SISA, goldHeaderStyle);

  fillStyleRange(3, 1, 9, makeStyle({ bg: 'F8FAFC', bold: true, sz: 8, border: HEADER_BORDER }));
  fillStyleRange(3, COL_KONTROL, COL_SISA, goldSubHeaderStyle);

  for (let m = 0; m < 12; m++) {
    const rpdCol = COL_MONTH_START + m * 2;
    const realCol = rpdCol + 1;
    setStr(2, rpdCol, NAMA_BULAN[m]);
    addMerge(2, rpdCol, 2, realCol);
    fillStyleRange(2, rpdCol, realCol, aquaMonthHeader);
    setStr(3, rpdCol, 'RPD', monthSubHeaderStyle);
    setStr(3, realCol, 'Realisasi', monthSubHeaderStyle);
  }

  // --- BANGUN POHON HIERARKI (Program -> Kegiatan -> KRO -> RO -> Komponen -> SubKomponen -> Akun) ---
  const getOrCreate = (map, key, factory) => {
    if (!map.has(key)) map.set(key, factory());
    return map.get(key);
  };

  const programMap = new Map();
  (pokAccounts || []).forEach((acc) => {
    const progKode = acc.programKode || '054.01.GG';
    const progNode = getOrCreate(programMap, progKode, () => ({
      kode: progKode,
      nama: acc.programNama || 'Program Penyediaan dan Pelayanan Informasi Statistik',
      children: new Map()
    }));

    const kegKode = acc.kegiatanKode || '0000';
    const kegNode = getOrCreate(progNode.children, kegKode, () => ({
      kode: kegKode,
      nama: acc.kegiatanNama || `Kegiatan ${kegKode}`,
      children: new Map()
    }));

    const roKode = acc.outputKode || `${kegKode}.XXX.000`;
    const kroParts = roKode.split('.');
    const kroKode = kroParts.length >= 2 ? `${kroParts[0]}.${kroParts[1]}` : roKode;
    const kroNode = getOrCreate(kegNode.children, kroKode, () => ({
      kode: kroKode,
      nama: acc.kroNama || acc.outputNama || kroKode,
      children: new Map()
    }));

    const roNode = getOrCreate(kroNode.children, roKode, () => ({
      kode: roKode,
      nama: acc.outputNama || roKode,
      children: new Map()
    }));

    const kompKode = acc.komponenKode || '000';
    const kompNode = getOrCreate(roNode.children, kompKode, () => ({
      kode: kompKode,
      nama: acc.komponenNama || `Komponen ${kompKode}`,
      children: new Map()
    }));

    const subKode = acc.subKomponenKode || (acc.subKomponen ? acc.subKomponen.charAt(0) : 'A') || 'A';
    const rawSubNama = String(acc.subKomponen || '').replace(/^[A-Z]\s*-\s*/i, '').trim() || 'TANPA SUB KOMPONEN';
    const subNode = getOrCreate(kompNode.children, subKode, () => ({
      kode: subKode,
      nama: rawSubNama,
      accounts: []
    }));

    subNode.accounts.push(acc);
  });

  // --- CETAK BARIS HIERARKI & AKUN MULAI BARIS 4 ---
  let curRow = 4;
  const programRows = [];
  const programTotals = [];
  const roRows = [];
  let gajiCompRow = null;
  let gajiCompData = null;

  for (const progNode of programMap.values()) {
    const progRow = curRow++;
    setStr(progRow, 0, progNode.kode);
    addMerge(progRow, 0, progRow, 2);
    setStr(progRow, 3, progNode.nama);
    addMerge(progRow, 3, progRow, 5);

    const kegRows = [];
    let progPagu = 0;
    const progRpd = new Array(12).fill(0);
    const progReal = new Array(12).fill(0);

    for (const kegNode of progNode.children.values()) {
      const kegRow = curRow++;
      setStr(kegRow, 0, kegNode.kode);
      addMerge(kegRow, 0, kegRow, 2);
      setStr(kegRow, 3, kegNode.nama);
      addMerge(kegRow, 3, kegRow, 5);

      const kroRows = [];
      let kegPagu = 0;
      const kegRpd = new Array(12).fill(0);
      const kegReal = new Array(12).fill(0);

      for (const kroNode of kegNode.children.values()) {
        const kroRow = curRow++;
        setStr(kroRow, 0, kroNode.kode);
        addMerge(kroRow, 0, kroRow, 2);
        setStr(kroRow, 3, kroNode.nama);
        addMerge(kroRow, 3, kroRow, 5);

        // Baris Lokasi persis di bawah KRO seperti file RKK SAKTI
        const lokRow = curRow++;
        setStr(lokRow, 3, `Lokasi : ${metadata?.lokasi || 'KAB. SAMBAS'}`);
        addMerge(lokRow, 3, lokRow, 5);

        const kroRoRows = [];
        let kroPagu = 0;
        const kroRpd = new Array(12).fill(0);
        const kroReal = new Array(12).fill(0);

        for (const roNode of kroNode.children.values()) {
          const roRow = curRow++;
          setStr(roRow, 0, roNode.kode);
          addMerge(roRow, 0, roRow, 2);
          setStr(roRow, 3, roNode.nama);
          addMerge(roRow, 3, roRow, 5);

          const kompRows = [];
          let roPagu = 0;
          const roRpd = new Array(12).fill(0);
          const roReal = new Array(12).fill(0);

          for (const kompNode of roNode.children.values()) {
            const kompRow = curRow++;
            setStr(kompRow, 0, kompNode.kode);
            addMerge(kompRow, 0, kompRow, 2);
            setStr(kompRow, 3, kompNode.nama);
            addMerge(kompRow, 3, kompRow, 5);

            const subRows = [];
            let kompPagu = 0;
            const kompRpd = new Array(12).fill(0);
            const kompReal = new Array(12).fill(0);
            let kompHasBelanjaPegawai = false;

            for (const subNode of kompNode.children.values()) {
              const subRow = curRow++;
              setStr(subRow, 0, subNode.kode);
              addMerge(subRow, 0, subRow, 2);
              setStr(subRow, 3, subNode.nama);
              addMerge(subRow, 3, subRow, 5);

              const akunRows = [];
              let subPagu = 0;
              const subRpd = new Array(12).fill(0);
              const subReal = new Array(12).fill(0);

              for (const acc of subNode.accounts) {
                if (String(acc.kodeAkun || '').startsWith('51')) {
                  kompHasBelanjaPegawai = true;
                }
                const akunRow = curRow++;
                setStr(akunRow, 0, acc.kodeAkun);
                addMerge(akunRow, 0, akunRow, 2);
                setStr(akunRow, 3, acc.namaAkun || `Akun ${acc.kodeAkun}`);
                addMerge(akunRow, 3, akunRow, 5);

                const accPagu = Math.round(Number(acc.pagu) || 0);
                const accRpd = Array.from({ length: 12 }, (_, m) => Math.round(Number(acc.rpdBulanan?.[m]) || 0));
                const accReal = Array.from({ length: 12 }, (_, m) =>
                  Math.round(Number(acc.realisasiGabungan ? acc.realisasiGabungan[m] : acc.realisasiAwal?.[m]) || 0)
                );

                const rawItems = (acc.items && acc.items.length > 0)
                  ? acc.items
                  : [{ deskripsi: acc.namaAkun || `Akun ${acc.kodeAkun}`, volume: 1, satuan: 'Paket', hargaSatuan: accPagu, jumlah: accPagu }];

                const itemRpdMatrix = allocateMonthlyAcrossItems(accRpd, rawItems);
                const itemRealMatrix = allocateMonthlyAcrossItems(accReal, rawItems);
                const itemRows = [];
                let itemsPaguSum = 0;

                rawItems.forEach((item, itemIdx) => {
                  const itemRow = curRow++;
                  const vol = Number(item.volume || 1);
                  const volText = `${Number.isInteger(vol) ? `${vol}.0` : vol} ${item.satuan || 'Paket'}`;
                  const itemJumlah = Math.round(Number(item.jumlah ?? (item.hargaSatuan || 0) * vol) || 0);
                  const itemHarga = Math.round(Number(item.hargaSatuan) || itemJumlah);
                  itemsPaguSum += itemJumlah;

                  setStr(itemRow, 3, '  - ');
                  setStr(itemRow, 4, item.deskripsi || acc.namaAkun);
                  addMerge(itemRow, 4, itemRow, 5); // E:F
                  setStr(itemRow, 6, volText);
                  setNum(itemRow, 7, itemHarga, '#,##0');
                  addMerge(itemRow, 7, itemRow, 8); // H:I
                  setNum(itemRow, 9, itemJumlah, '#,##0');

                  for (let m = 0; m < 12; m++) {
                    setNum(itemRow, COL_MONTH_START + m * 2, itemRpdMatrix[itemIdx][m], '#,##0');
                    setNum(itemRow, COL_MONTH_START + m * 2 + 1, itemRealMatrix[itemIdx][m], '#,##0');
                  }
                  applyRowRollups(itemRow, itemJumlah, itemRpdMatrix[itemIdx], itemRealMatrix[itemIdx]);
                  itemRows.push(itemRow);
                });

                // Pagu & RPD/Realisasi baris Akun menjumlahkan seluruh item detailnya
                if (itemsPaguSum === accPagu && itemRows.length > 0) {
                  setFormula(akunRow, 9, buildExcelSumExpr(9, itemRows), accPagu, '#,##0');
                } else {
                  setNum(akunRow, 9, accPagu, '#,##0');
                }
                for (let m = 0; m < 12; m++) {
                  setFormula(akunRow, COL_MONTH_START + m * 2, buildExcelSumExpr(COL_MONTH_START + m * 2, itemRows), accRpd[m], '#,##0');
                  setFormula(akunRow, COL_MONTH_START + m * 2 + 1, buildExcelSumExpr(COL_MONTH_START + m * 2 + 1, itemRows), accReal[m], '#,##0');
                }
                applyRowRollups(akunRow, accPagu, accRpd);
                itemRows.forEach((ir) => {
                  styleHierarchyRow(ir, { isItemRow: true });
                });
                styleHierarchyRow(akunRow, { blockBg: 'FFD965', leftBold: true, blockBold: true });

                akunRows.push(akunRow);
                subPagu += accPagu;
                for (let m = 0; m < 12; m++) {
                  subRpd[m] += accRpd[m];
                  subReal[m] += accReal[m];
                }
              }

              setFormula(subRow, 9, buildExcelSumExpr(9, akunRows), subPagu, '#,##0');
              for (let m = 0; m < 12; m++) {
                setFormula(subRow, COL_MONTH_START + m * 2, buildExcelSumExpr(COL_MONTH_START + m * 2, akunRows), subRpd[m], '#,##0');
                setFormula(subRow, COL_MONTH_START + m * 2 + 1, buildExcelSumExpr(COL_MONTH_START + m * 2 + 1, akunRows), subReal[m], '#,##0');
              }
              applyRowRollups(subRow, subPagu, subRpd);
              styleHierarchyRow(subRow, { blockBg: 'D9EAD3' });

              subRows.push(subRow);
              kompPagu += subPagu;
              for (let m = 0; m < 12; m++) {
                kompRpd[m] += subRpd[m];
                kompReal[m] += subReal[m];
              }
            }

            setFormula(kompRow, 9, buildExcelSumExpr(9, subRows), kompPagu, '#,##0');
            for (let m = 0; m < 12; m++) {
              setFormula(kompRow, COL_MONTH_START + m * 2, buildExcelSumExpr(COL_MONTH_START + m * 2, subRows), kompRpd[m], '#,##0');
              setFormula(kompRow, COL_MONTH_START + m * 2 + 1, buildExcelSumExpr(COL_MONTH_START + m * 2 + 1, subRows), kompReal[m], '#,##0');
            }
            applyRowRollups(kompRow, kompPagu, kompRpd);
            styleHierarchyRow(kompRow, { blockBg: 'D0E0E3', leftBold: true, blockBold: true });

            if ((kompNode.kode === '001' || kompHasBelanjaPegawai) && !gajiCompRow) {
              gajiCompRow = kompRow;
              gajiCompData = { pagu: kompPagu, rpd: [...kompRpd], real: [...kompReal] };
            }

            kompRows.push(kompRow);
            roPagu += kompPagu;
            for (let m = 0; m < 12; m++) {
              roRpd[m] += kompRpd[m];
              roReal[m] += kompReal[m];
            }
          }

          setFormula(roRow, 9, buildExcelSumExpr(9, kompRows), roPagu, '#,##0');
          for (let m = 0; m < 12; m++) {
            setFormula(roRow, COL_MONTH_START + m * 2, buildExcelSumExpr(COL_MONTH_START + m * 2, kompRows), roRpd[m], '#,##0');
            setFormula(roRow, COL_MONTH_START + m * 2 + 1, buildExcelSumExpr(COL_MONTH_START + m * 2 + 1, kompRows), roReal[m], '#,##0');
          }
          applyRowRollups(roRow, roPagu, roRpd);
          styleHierarchyRow(roRow, { blockBg: '00FFFF', leftBold: true, blockBold: true });

          roRows.push(roRow);
          kroRoRows.push(roRow);
          kroPagu += roPagu;
          for (let m = 0; m < 12; m++) {
            kroRpd[m] += roRpd[m];
            kroReal[m] += roReal[m];
          }
        }

        setFormula(kroRow, 9, buildExcelSumExpr(9, kroRoRows), kroPagu, '#,##0');
        applyRowRollups(kroRow, kroPagu, kroRpd);
        styleHierarchyRow(kroRow, { leftFg: 'B10301', leftBold: true, leftUnderline: true, isKroOrLokasi: true });
        styleHierarchyRow(lokRow, { leftFg: '000000', leftItalic: true, isKroOrLokasi: true });

        kroRows.push(kroRow);
        kegPagu += kroPagu;
        for (let m = 0; m < 12; m++) {
          kegRpd[m] += kroRpd[m];
          kegReal[m] += kroReal[m];
        }
      }

      setFormula(kegRow, 9, buildExcelSumExpr(9, kroRows), kegPagu, '#,##0');
      applyRowRollups(kegRow, kegPagu, kegRpd);
      styleHierarchyRow(kegRow, { leftFg: '0000FF', leftBold: true });

      kegRows.push(kegRow);
      progPagu += kegPagu;
      for (let m = 0; m < 12; m++) {
        progRpd[m] += kegRpd[m];
        progReal[m] += kegReal[m];
      }
    }

    setFormula(progRow, 9, buildExcelSumExpr(9, kegRows), progPagu, '#,##0');
    applyRowRollups(progRow, progPagu, progRpd);
    styleHierarchyRow(progRow, { leftFg: '0C0C5E', leftBold: true });

    programRows.push(progRow);
    programTotals.push({ pagu: progPagu, rpd: progRpd, real: progReal });
  }

  // --- HITUNG GRAND TOTAL & ISI BARIS 2 (JUMLAH SELURUHNYA) ---
  const grandPagu = programTotals.reduce((s, p) => s + p.pagu, 0);
  const grandRpd = new Array(12).fill(0);
  const grandReal = new Array(12).fill(0);
  programTotals.forEach((p) => {
    for (let m = 0; m < 12; m++) {
      grandRpd[m] += p.rpd[m];
      grandReal[m] += p.real[m];
    }
  });

  setFormula(2, 9, buildExcelSumExpr(9, programRows), grandPagu, '#,##0', greenHeaderNum); // J2

  // --- BLOK RINGKASAN BAWAH (JUMLAH, PERSENTASE, DEVIASI, KUMULATIF, TRIWULAN I-IV) ---
  if (roRows.length > 0) {
    curRow += 1; // 1 baris pemisah
    const totalRow = curRow++;
    const pctRow = curRow++;
    const devRow = curRow++;
    const kumRpdRow = curRow++;
    const kumRealRow = curRow++;

    const noteTitleStyle = makeStyle({ fg: '000000', bold: true, underline: true, sz: 8, h: 'left', border: {} });
    const noteStyle = makeStyle({ fg: '000000', sz: 8, h: 'left', border: {} });
    const jumlahTitleStyle = makeStyle({ bg: 'E2E8F0', fg: '000000', bold: true, sz: 8, h: 'center', border: JUMLAH_BORDER });
    const jumlahValStyle = makeStyle({ bg: 'F8FAFC', fg: '000000', bold: true, sz: 8, h: 'right', border: JUMLAH_BORDER, numFmt: '#,##0' });
    const blackLabelStyle = makeStyle({ bg: '000000', fg: 'FFFFFF', bold: true, sz: 8, h: 'left', border: HEADER_BORDER });
    const pctValStyle = makeStyle({ fg: '000000', bold: false, sz: 8, h: 'right', border: THIN_BORDER, numFmt: '0.00%' });
    const twBlackTopStyle = makeStyle({ bg: '000000', fg: 'FFFFFF', bold: true, sz: 8, h: 'right', border: TOP_THICK_BORDER });
    const twBlackLabelStyle = makeStyle({ bg: '000000', fg: 'FFFFFF', bold: true, sz: 8, h: 'right', border: HEADER_BORDER });
    const twTotalValStyle = makeStyle({ bg: 'EFEFEF', fg: '000000', bold: true, sz: 8, h: 'right', border: TOP_THICK_BORDER, numFmt: '#,##0' });
    const twGrayPctStyle = makeStyle({ bg: 'EFEFEF', fg: '000000', bold: true, sz: 8, h: 'right', border: HEADER_BORDER, numFmt: '0.00%' });
    const twCheckValStyle = makeStyle({ fg: '000000', bold: true, sz: 8, h: 'right', border: THIN_BORDER, numFmt: '#,##0' });

    setStr(totalRow, 1, 'Catatan :', noteTitleStyle);
    setStr(totalRow, 2, '1. U = Komponen Utama', noteStyle);
    setStr(totalRow, COL_SISA, 'JUMLAH', jumlahTitleStyle);
    setStr(pctRow, 2, '2. P = Komponen Penunjang', noteStyle);
    setStr(kumRpdRow, 2, '3. * = Blokir', noteStyle);

    // Rumus total RPD setahun
    const totalRpdCols = Array.from({ length: 12 }, (_, m) => `${XLSX.utils.encode_col(COL_MONTH_START + m * 2)}${totalRow}`);
    const grandRpdTotal = sumArr(grandRpd);
    const kontrolL = XLSX.utils.encode_col(COL_KONTROL);

    let runKumRpd = 0;
    let runKumReal = 0;

    for (let m = 0; m < 12; m++) {
      const rpdColIdx = COL_MONTH_START + m * 2;
      const realColIdx = rpdColIdx + 1;
      const rpdL = XLSX.utils.encode_col(rpdColIdx);
      const realL = XLSX.utils.encode_col(realColIdx);

      // Baris JUMLAH (jumlah semua RO)
      setFormula(totalRow, rpdColIdx, buildExcelSumExpr(rpdColIdx, roRows), grandRpd[m], '#,##0', jumlahValStyle);
      setFormula(totalRow, realColIdx, buildExcelSumExpr(realColIdx, roRows), grandReal[m], '#,##0', jumlahValStyle);

      // Baris Persentase Realisasi
      const pctBulan = grandRpd[m] > 0 ? grandReal[m] / grandRpd[m] : 0;
      setStr(pctRow, rpdColIdx, 'Persentase Realisasi', blackLabelStyle);
      setFormula(pctRow, realColIdx, `IF(${rpdL}${totalRow}>0,${realL}${totalRow}/${rpdL}${totalRow},0)`, pctBulan, '0.00%', pctValStyle);

      // Baris Deviasi
      setStrFormula(devRow, rpdColIdx, `"Deviasi "&${rpdL}2`, `Deviasi ${NAMA_BULAN[m]}`, blackLabelStyle);
      setFormula(devRow, realColIdx, `1-${realL}${pctRow}`, 1 - pctBulan, '0.00%', pctValStyle);

      // Baris Kumulatif RPD
      runKumRpd += grandPagu > 0 ? grandRpd[m] / grandPagu : 0;
      setStr(kumRpdRow, rpdColIdx, 'Kumulatif RPD', blackLabelStyle);
      if (m === 0) {
        setFormula(kumRpdRow, realColIdx, `IF($J$2>0,${rpdL}${totalRow}/$J$2,0)`, runKumRpd, '0.00%', pctValStyle);
      } else {
        const prevRealL = XLSX.utils.encode_col(COL_MONTH_START + 1 + (m - 1) * 2);
        setFormula(kumRpdRow, realColIdx, `IF($J$2>0,${prevRealL}${kumRpdRow}+${rpdL}${totalRow}/$J$2,0)`, runKumRpd, '0.00%', pctValStyle);
      }

      // Baris Kumulatif Realisasi
      runKumReal += grandPagu > 0 ? grandReal[m] / grandPagu : 0;
      setStr(kumRealRow, rpdColIdx, 'Kumulatif Realisasi', blackLabelStyle);
      if (m === 0) {
        setFormula(kumRealRow, realColIdx, `IF($J$2>0,${realL}${totalRow}/$J$2,0)`, runKumReal, '0.00%', pctValStyle);
      } else {
        const prevRealL = XLSX.utils.encode_col(COL_MONTH_START + 1 + (m - 1) * 2);
        setFormula(kumRealRow, realColIdx, `IF($J$2>0,${prevRealL}${kumRealRow}+${realL}${totalRow}/$J$2,0)`, runKumReal, '0.00%', pctValStyle);
      }
    }

    // Cek sisa Pagu vs Total RPD Setahun di kolom akhir AK
    setFormula(kumRpdRow, COL_CHECK, `J2-SUM(${totalRpdCols.join(',')})`, grandPagu - grandRpdTotal, '#,##0', twCheckValStyle);

    // Ringkasan Triwulan (TW I - TW IV)
    const twTotalRow = curRow++;
    const twPctRow = curRow++;
    const twDevRow = curRow++;
    const twKumRpdRow = curRow++;
    const twKumPegRpdRow = gajiCompRow ? curRow++ : null;
    const twKumBrgRpdRow = gajiCompRow ? curRow++ : null;
    const twKumRealRow = curRow++;
    const twKumPegRealRow = gajiCompRow ? curRow++ : null;
    const twKumBrgRealRow = gajiCompRow ? curRow++ : null;

    const twLabels = ['TW I', 'TW II', 'TW III', 'TW IV'];
    const gajiTotalRpd = gajiCompData ? sumArr(gajiCompData.rpd) : 0;
    const nonGajiPagu = grandPagu - gajiTotalRpd;

    let runPegRpd = 0;
    let runPegReal = 0;
    let runBrgRpd = 0;
    let runBrgReal = 0;
    let runTwKumRpd = 0;
    let runTwKumReal = 0;

    const setTwLabelCell = (r, cStart, cEnd, text, isFirstRow = false) => {
      const st = isFirstRow ? twBlackTopStyle : twBlackLabelStyle;
      setStr(r, cStart, text, st);
      addMerge(r, cStart, r, cEnd);
      fillStyleRange(r, cStart, cEnd, st);
    };

    for (let tw = 0; tw < 4; tw++) {
      const mStart = tw * 3;
      const mEnd = mStart + 2;
      const labelColIdx = COL_MONTH_START + mStart * 2;
      const valColIdx = COL_MONTH_START + 1 + mEnd * 2;
      const labelEndIdx = valColIdx - 1;
      const valColL = XLSX.utils.encode_col(valColIdx);

      const twRpdCols = [0, 1, 2].map((k) => `${XLSX.utils.encode_col(COL_MONTH_START + (mStart + k) * 2)}${totalRow}`);
      const twRealCols = [0, 1, 2].map((k) => `${XLSX.utils.encode_col(COL_MONTH_START + 1 + (mStart + k) * 2)}${totalRow}`);

      const twRpdSum = [0, 1, 2].reduce((s, k) => s + grandRpd[mStart + k], 0);
      const twRealSum = [0, 1, 2].reduce((s, k) => s + grandReal[mStart + k], 0);
      const twPctVal = twRpdSum > 0 ? twRealSum / twRpdSum : 0;

      setTwLabelCell(twTotalRow, labelColIdx, labelEndIdx, `Total Realisasi ${twLabels[tw]}`, true);
      setFormula(twTotalRow, valColIdx, `SUM(${twRealCols.join(',')})`, twRealSum, '#,##0', twTotalValStyle);

      setTwLabelCell(twPctRow, labelColIdx, labelEndIdx, `Persentase Realisasi ${twLabels[tw]}`);
      setFormula(
        twPctRow,
        valColIdx,
        `IF(SUM(${twRpdCols.join(',')})>0,${valColL}${twTotalRow}/SUM(${twRpdCols.join(',')}),0)`,
        twPctVal,
        '0.00%',
        twGrayPctStyle
      );

      setTwLabelCell(twDevRow, labelColIdx, labelEndIdx, `Deviasi ${twLabels[tw]}`);
      setFormula(twDevRow, valColIdx, `1-${valColL}${twPctRow}`, 1 - twPctVal, '0.00%', twGrayPctStyle);

      runTwKumRpd += grandPagu > 0 ? twRpdSum / grandPagu : 0;
      setTwLabelCell(twKumRpdRow, labelColIdx, labelEndIdx, `Kumulatif RPD ${twLabels[tw]}`);
      setFormula(twKumRpdRow, valColIdx, `${valColL}${kumRpdRow}`, runTwKumRpd, '0.00%', twGrayPctStyle);

      runTwKumReal += grandPagu > 0 ? twRealSum / grandPagu : 0;
      setTwLabelCell(twKumRealRow, labelColIdx, labelEndIdx, `Kumulatif Realisasi ${twLabels[tw]}`);
      setFormula(twKumRealRow, valColIdx, `${valColL}${kumRealRow}`, runTwKumReal, '0.00%', twGrayPctStyle);

      if (gajiCompRow && gajiCompData) {
        const pegRpdCols = [0, 1, 2].map((k) => `${XLSX.utils.encode_col(COL_MONTH_START + (mStart + k) * 2)}${gajiCompRow}`);
        const pegRealCols = [0, 1, 2].map((k) => `${XLSX.utils.encode_col(COL_MONTH_START + 1 + (mStart + k) * 2)}${gajiCompRow}`);
        const pegRpdSum = [0, 1, 2].reduce((s, k) => s + gajiCompData.rpd[mStart + k], 0);
        const pegRealSum = [0, 1, 2].reduce((s, k) => s + gajiCompData.real[mStart + k], 0);
        const prevValColL = tw > 0 ? XLSX.utils.encode_col(COL_MONTH_START + 1 + (mStart - 1) * 2) : null;

        runPegRpd += gajiTotalRpd > 0 ? pegRpdSum / gajiTotalRpd : 0;
        runPegReal += gajiTotalRpd > 0 ? pegRealSum / gajiTotalRpd : 0;
        runBrgRpd += nonGajiPagu > 0 ? (twRpdSum - pegRpdSum) / nonGajiPagu : 0;
        runBrgReal += nonGajiPagu > 0 ? (twRealSum - pegRealSum) / nonGajiPagu : 0;

        setTwLabelCell(twKumPegRpdRow, labelColIdx, labelEndIdx, `Kumulatif RPD Belanja Pegawai ${twLabels[tw]}`);
        setFormula(
          twKumPegRpdRow,
          valColIdx,
          prevValColL
            ? `IF($${kontrolL}${gajiCompRow}>0,${prevValColL}${twKumPegRpdRow}+SUM(${pegRpdCols.join(',')})/$${kontrolL}${gajiCompRow},0)`
            : `IF($${kontrolL}${gajiCompRow}>0,SUM(${pegRpdCols.join(',')})/$${kontrolL}${gajiCompRow},0)`,
          runPegRpd,
          '0.00%',
          twGrayPctStyle
        );

        setTwLabelCell(twKumBrgRpdRow, labelColIdx, labelEndIdx, `Kumulatif RPD Belanja Barang ${twLabels[tw]}`);
        setFormula(
          twKumBrgRpdRow,
          valColIdx,
          prevValColL
            ? `IF(($J$2-$${kontrolL}${gajiCompRow})>0,${prevValColL}${twKumBrgRpdRow}+(SUM(${twRpdCols.join(',')})-SUM(${pegRpdCols.join(',')}))/($J$2-$${kontrolL}${gajiCompRow}),0)`
            : `IF(($J$2-$${kontrolL}${gajiCompRow})>0,(SUM(${twRpdCols.join(',')})-SUM(${pegRpdCols.join(',')}))/($J$2-$${kontrolL}${gajiCompRow}),0)`,
          runBrgRpd,
          '0.00%',
          twGrayPctStyle
        );

        setTwLabelCell(twKumPegRealRow, labelColIdx, labelEndIdx, `Kumulatif Realisasi Belanja Pegawai ${twLabels[tw]}`);
        setFormula(
          twKumPegRealRow,
          valColIdx,
          prevValColL
            ? `IF($${kontrolL}${gajiCompRow}>0,${prevValColL}${twKumPegRealRow}+SUM(${pegRealCols.join(',')})/$${kontrolL}${gajiCompRow},0)`
            : `IF($${kontrolL}${gajiCompRow}>0,SUM(${pegRealCols.join(',')})/$${kontrolL}${gajiCompRow},0)`,
          runPegReal,
          '0.00%',
          twGrayPctStyle
        );

        setTwLabelCell(twKumBrgRealRow, labelColIdx, labelEndIdx, `Kumulatif Realisasi Belanja Barang ${twLabels[tw]}`);
        setFormula(
          twKumBrgRealRow,
          valColIdx,
          prevValColL
            ? `IF(($J$2-$${kontrolL}${gajiCompRow})>0,${prevValColL}${twKumBrgRealRow}+(SUM(${twRealCols.join(',')})-SUM(${pegRealCols.join(',')}))/($J$2-$${kontrolL}${gajiCompRow}),0)`
            : `IF(($J$2-$${kontrolL}${gajiCompRow})>0,(SUM(${twRealCols.join(',')})-SUM(${pegRealCols.join(',')}))/($J$2-$${kontrolL}${gajiCompRow}),0)`,
          runBrgReal,
          '0.00%',
          twGrayPctStyle
        );
      }
    }
  }

  // Tetapkan rentang worksheet, merge, & lebar kolom
  ws['!ref'] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: maxRow - 1, c: MAX_COL } });
  ws['!merges'] = merges;
  const cols = new Array(MAX_COL + 1).fill(null).map((_, idx) => {
    if (idx === 0) return { wch: 3 };  // A
    if (idx === 1) return { wch: 7 };  // B
    if (idx === 2) return { wch: 6 };  // C
    if (idx === 3) return { wch: 5 };  // D " - "
    if (idx === 4) return { wch: 24 }; // E Uraian 1
    if (idx === 5) return { wch: 18 }; // F Uraian 2
    if (idx === 6) return { wch: 14 }; // G Volume
    if (idx <= 8) return { wch: 8 };   // H-I Harga Satuan
    if (idx === 9) return { wch: 16 }; // J Pagu Revisi
    if (idx === COL_KONTROL) return { wch: 15 }; // K Kontrol
    if (idx === COL_SISA) return { wch: 14 };    // L Sisa
    if (idx === COL_CHECK) return { wch: 14 };   // AK Cek
    return { wch: 13 };                 // M-AJ RPD & Realisasi
  });
  ws['!cols'] = cols;

  const wb = XLSX.utils.book_new();
  const tahun = metadata?.tahun_anggaran || 2026;
  XLSX.utils.book_append_sheet(wb, ws, 'RKK_MULTIYEAR_SATKER');
  XLSX.writeFile(wb, `RPD_Januari-Desember_${tahun}_${new Date().toISOString().split('T')[0]}.xlsx`);
  return wb;
}

/**
 * 4. EKSPOR REKAP HALAMAN III DIPA (KEGIATAN x JENIS BELANJA 51/52/53 x TRIWULAN)
 */
export function exportHalaman3DipaToExcel(hal3Rows, metadata) {
  const header = [
    'Program',
    'Kegiatan',
    'Jenis Belanja',
    'Pagu Revisi (Rp)',
    'TW I (RPD)',
    'TW I (Realisasi)',
    'TW II (RPD)',
    'TW II (Realisasi)',
    'TW III (RPD)',
    'TW III (Realisasi)',
    'TW IV (RPD)',
    'TW IV (Realisasi)',
    ...NAMA_BULAN.map(b => `${b} (RPD)`)
  ];

  const rows = [header];
  hal3Rows.forEach(item => {
    rows.push([
      item.programKode,
      `${item.kegiatanKode} — ${item.kegiatanNama}`,
      `${item.jenisKode} (${item.jenisNama})`,
      item.pagu,
      item.twRpd[0], item.twReal[0],
      item.twRpd[1], item.twReal[1],
      item.twRpd[2], item.twReal[2],
      item.twRpd[3], item.twReal[3],
      ...item.rpdBulanan
    ]);
  });

  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap_Hal_III_DIPA');
  XLSX.writeFile(wb, `Rekap_Halaman_III_DIPA_BPS_Sambas_${metadata?.tahun_anggaran || 2026}.xlsx`);
}
