/**
 * SIGAP BESAPRAH - Parser & Exporter RKK Website SAKTI (XLSX & PDF)
 * Mendukung:
 * 1. Import RKK SAKTI format Excel (.xlsx, .xls, .csv) termasuk kolom RPD & Realisasi 12 bulan
 * 2. Import RKK SAKTI format PDF cetak resmi (39 halaman Rincian Kertas Kerja Satker)
 * 3. Ekspor POK & RPD ke format Excel resmi BPS Kabupaten Sambas
 */

import * as XLSX from 'xlsx';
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
        items: []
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

  return {
    metadata,
    accounts,
    summary: {
      totalAccounts: accounts.length,
      totalPagu: accounts.reduce((sum, a) => sum + (a.pagu || 0), 0),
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
    const freshAccounts = incomingAccounts.map((inc) => ({
      ...inc,
      rpdBulanan: hasMonthlyRpd ? inc.rpdBulanan : distributeNewYearRpd(inc, newYearMode),
      realisasiAwal: hasMonthlyRpd ? inc.realisasiAwal : new Array(12).fill(0)
    }));
    return { accounts: freshAccounts, matchedCount: 0, newCount: freshAccounts.length };
  }

  if (hasMonthlyRpd || !Array.isArray(existingAccounts) || existingAccounts.length === 0) {
    // Tetap cocokkan ID & items dari existing bila file Excel tidak membawa items (misal Round-Trip)
    const usedIndices = new Set();
    const accountsWithItems = incomingAccounts.map((inc) => {
      const match = matchExistingPokAccount(inc, existingAccounts, usedIndices);
      if (!match) return inc;
      return {
        ...inc,
        id: match.id,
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
 * 3. EKSPOR POK & RPD 12 BULAN KE EXCEL (.xlsx) SESUAI FORMAT RESMI DINAS
 */
export function exportRkkRpdToExcel(pokAccounts, metadata) {
  const header1 = [
    'Program / Kegiatan / Output / Akun',
    'Kode Akun',
    'Uraian Belanja',
    'Tim Kerja',
    'Pagu Revisi (Rp)',
    'Total Realisasi (Rp)',
    '% Serapan',
    'Sisa Anggaran (Rp)'
  ];

  // Tambah 24 kolom bulanan (RPD & Realisasi Jan - Des)
  NAMA_BULAN.forEach(bln => {
    header1.push(`${bln} (RPD)`);
    header1.push(`${bln} (Realisasi)`);
  });

  const rows = [header1];

  pokAccounts.forEach(acc => {
    const totalRealisasi = acc.realisasiGabungan
      ? acc.realisasiGabungan.reduce((a, b) => a + b, 0)
      : acc.realisasiAwal.reduce((a, b) => a + b, 0);
    const sisa = (acc.pagu || 0) - totalRealisasi;
    const persen = acc.pagu > 0 ? ((totalRealisasi / acc.pagu) * 100).toFixed(1) + '%' : '0%';
    const subKode = acc.subKomponenKode || (acc.subKomponen ? acc.subKomponen.charAt(0) : 'A');

    const r = [
      `${acc.kegiatanKode} / ${acc.outputKode} / ${acc.komponenKode} / ${subKode}`,
      acc.kodeAkun,
      `${acc.namaAkun} (${acc.outputNama || acc.kegiatanNama})`,
      acc.timKerja,
      acc.pagu || 0,
      totalRealisasi,
      persen,
      sisa
    ];

    for (let i = 0; i < 12; i++) {
      r.push(acc.rpdBulanan?.[i] || 0);
      r.push((acc.realisasiGabungan ? acc.realisasiGabungan[i] : acc.realisasiAwal?.[i]) || 0);
    }

    rows.push(r);
  });

  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, `POK_RPD_${metadata?.tahun_anggaran || 2026}`);
  XLSX.writeFile(wb, `POK_RPD_BPS_Sambas_${metadata?.tahun_anggaran || 2026}_${new Date().toISOString().split('T')[0]}.xlsx`);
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
