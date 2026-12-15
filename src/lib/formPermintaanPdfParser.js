/**
 * SIGAP BESAPRAH - Parser PDF Formulir Permintaan BOS (FORM - HONOR & FORM - TRANSLOK)
 * Mengekstrak daftar peserta/mitra, volume, satuan, dan jumlah/tarif untuk diimpor
 * langsung ke tabel Petugas Lapangan pada Pengajuan SPJ.
 */
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Konfigurasi Worker PDF.js untuk Vite (hanya saat berjalan di browser)
if (typeof window !== 'undefined' && pdfjsLib?.GlobalWorkerOptions) {
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;
}

const SATUAN_MAP = {
  DOK: 'Dokumen',
  DOKUMEN: 'Dokumen',
  RUTA: 'RUTA',
  SGMN: 'Segmen',
  SEGMEN: 'Segmen',
  BS: 'Blok Sensus',
  'BLOK SENSUS': 'Blok Sensus',
  RESP: 'Responden',
  RESPONDEN: 'Responden',
  SAMPEL: 'Sampel',
  PERUSAHAAN: 'Perusahaan',
  OB: 'O-B',
  'O-B': 'O-B',
  OK: 'O-K',
  OKALI: 'O-K',
  'O-K': 'O-K',
  OP: 'O-P',
  'O-P': 'O-P',
  OJ: 'O-J',
  'O-J': 'O-J',
  OH: 'O-H',
  'O-H': 'O-H',
  OJP: 'OJP',
  PAKET: 'Paket',
  SET: 'Set',
  SETEL: 'Set',
  UNIT: 'Unit',
  EA: 'Unit',
  'U/THN': 'Unit',
  LMBR: 'Lembar',
  LBR: 'Lembar',
  BLN: 'Bulan',
  THN: 'Tahun',
  'O-TH': 'Tahun',
  KALI: 'Kali',
};

export function normalizeSatuanPdf(raw = '') {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return 'Dokumen';
  const upper = cleaned.toUpperCase();
  return SATUAN_MAP[upper] || cleaned;
}

export function normalizePersonName(name = '') {
  return String(name || '')
    .toLowerCase()
    .replace(/[.,'`’"]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseIndoInt(val) {
  if (typeof val === 'number') return isNaN(val) ? 0 : Math.round(val);
  if (!val) return 0;
  const digits = String(val).replace(/[^0-9-]/g, '');
  const n = parseInt(digits, 10);
  return isNaN(n) ? 0 : n;
}

function parseFloatQty(val) {
  if (typeof val === 'number') return val;
  if (!val) return 0;
  // Tangani format angka Indonesia atau titik ribuan sederhana
  const str = String(val).trim().replace(',', '.');
  const f = parseFloat(str.replace(/[^0-9.]/g, ''));
  return isNaN(f) ? 0 : f;
}

function extractLocationName(tujuanRaw = '') {
  return String(tujuanRaw || '')
    .replace(/^\[?\d+\]?\s*/, '')
    .trim();
}

const BULAN_INDO_MAP = {
  januari: '01',
  februari: '02',
  maret: '03',
  april: '04',
  mei: '05',
  juni: '06',
  juli: '07',
  agustus: '08',
  september: '09',
  oktober: '10',
  november: '11',
  nopember: '11',
  desember: '12',
};

function parseSingleIndoDateToIso(str = '') {
  const m = String(str || '').trim().match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})$/);
  if (!m) return '';
  const dd = m[1].padStart(2, '0');
  const mm = BULAN_INDO_MAP[m[2].toLowerCase()];
  if (!mm) return '';
  return `${m[3]}-${mm}-${dd}`;
}

export function parseIndoDateRangeToIso(rangeStr = '') {
  const parts = String(rangeStr || '').split(/\s*-\s*/).map((s) => s.trim()).filter(Boolean);
  const startIso = parseSingleIndoDateToIso(parts[0] || '');
  const endIso = parseSingleIndoDateToIso(parts[1] || parts[0] || '') || startIso;
  return { startIso, endIso };
}

function detectPeranFromJabatan(jabatan = '') {
  const upper = String(jabatan || '').toUpperCase();
  if (
    upper.includes('PML') ||
    upper.includes('PEMERIKSA') ||
    upper.includes('PENGAWAS') ||
    upper.includes('SUPERVISOR')
  ) {
    return 'PML';
  }
  return 'PPL';
}

function matchPersonToDatabase(row, mitraList = [], pegawaiList = []) {
  const pdfNip = String(row.nip || '').replace(/\s+/g, '');
  const pdfNormName = normalizePersonName(row.nama);
  const tujuanHints = (row.tujuanList || []).map((t) => normalizePersonName(extractLocationName(t)));

  // 1. Cek Pegawai Organik terlebih dahulu (berdasarkan NIP 18 digit atau nama persis)
  if (pegawaiList.length > 0) {
    const validPegawai = pegawaiList.filter((p) => Boolean(p?.nip_baru));
    const pegByNip = pdfNip ? validPegawai.find((p) => p.nip_baru === pdfNip || p.nip_lama === pdfNip) : null;
    if (pegByNip) {
      return {
        matchedType: 'pegawai',
        matchedPegawai: pegByNip,
        matchedMitra: null,
        matchReason: 'NIP Organik cocok',
      };
    }

    const pegByName = pdfNormName
      ? validPegawai.find((p) => normalizePersonName(p.nama) === pdfNormName)
      : null;
    if (pegByName) {
      return {
        matchedType: 'pegawai',
        matchedPegawai: pegByName,
        matchedMitra: null,
        matchReason: 'Nama Pegawai Organik cocok',
      };
    }
  }

  // 2. Cek Mitra Statistik
  if (mitraList.length > 0) {
    if (pdfNip) {
      const mitraById = mitraList.find(
        (m) => m.id === pdfNip || m.sobat_id === pdfNip || (m.nik && m.nik.replace(/\s+/g, '') === pdfNip)
      );
      if (mitraById) {
        return {
          matchedType: 'mitra',
          matchedMitra: mitraById,
          matchedPegawai: null,
          matchReason: mMatchLabel(mitraById, pdfNip),
        };
      }
    }

    if (pdfNormName) {
      const exactMatches = mitraList.filter((m) => normalizePersonName(m.nama) === pdfNormName);
      if (exactMatches.length === 1) {
        return {
          matchedType: 'mitra',
          matchedMitra: exactMatches[0],
          matchedPegawai: null,
          matchReason: 'Nama persis cocok',
        };
      }
      if (exactMatches.length > 1) {
        // Tie-break memakai kecamatan tujuan jika ada
        const byKec = exactMatches.find((m) =>
          tujuanHints.some((hint) => hint && normalizePersonName(m.kecamatan).includes(hint))
        );
        return {
          matchedType: 'mitra',
          matchedMitra: byKec || exactMatches[0],
          matchedPegawai: null,
          matchReason: byKec ? 'Nama & Kecamatan cocok' : `Nama cocok (${exactMatches.length} kandidat)`,
          isAmbiguous: !byKec,
        };
      }
    }
  }

  return {
    matchedType: 'unmatched',
    matchedMitra: null,
    matchedPegawai: null,
    matchReason: 'Belum ditemukan di database',
  };
}

function mMatchLabel(mitra, pdfNip) {
  if (mitra.nik && mitra.nik.replace(/\s+/g, '') === pdfNip) return 'NIK cocok';
  return 'SOBAT ID cocok';
}

/**
 * Mengelompokkan item PDF pada setiap halaman berdasarkan koordinat Y.
 */
async function extractPdfLines(dataInput, pdfModule = pdfjsLib) {
  let rawData;
  if (dataInput instanceof Uint8Array) {
    rawData = dataInput;
  } else if (dataInput instanceof ArrayBuffer) {
    rawData = new Uint8Array(dataInput);
  } else if (typeof dataInput?.arrayBuffer === 'function') {
    rawData = new Uint8Array(await dataInput.arrayBuffer());
  } else {
    throw new Error('Format file PDF tidak valid.');
  }

  const pdf = await pdfModule.getDocument({ data: rawData, verbosity: 0 }).promise;
  const allLines = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    const rawItems = textContent.items
      .filter((item) => item.str && item.str.trim())
      .map((item) => ({
        x: Math.round(item.transform[4]),
        y: item.transform[5],
        text: item.str.trim(),
        width: Math.round(item.width || 0),
      }))
      .sort((a, b) => b.y - a.y || a.x - b.x);

    // Kelompokkan item ke baris yang sama jika selisih koordinat Y <= 3px
    const groups = [];
    for (const item of rawItems) {
      const lastGroup = groups[groups.length - 1];
      if (lastGroup && Math.abs(lastGroup.y - item.y) <= 3) {
        lastGroup.items.push(item);
      } else {
        groups.push({ y: Math.round(item.y), items: [item] });
      }
    }

    for (const grp of groups) {
      const items = grp.items.sort((a, b) => a.x - b.x);
      const lineStr = items.map((i) => i.text).join(' ');
      allLines.push({ pageNum, y: grp.y, items, lineStr });
    }
  }

  return { numPages: pdf.numPages, allLines };
}

function parseHeaderMetadata(allLines) {
  const fullText = allLines.map((l) => l.lineStr).join('\n');

  let formType = 'UNKNOWN';
  if (/FORM\s*-\s*TRANSLOK/i.test(fullText) || /Lampiran Peserta Perjalanan Dinas/i.test(fullText) || /Lamanya\s*\(OH\)/i.test(fullText)) {
    formType = 'TRANSLOK';
  } else if (/FORM\s*-\s*HONOR/i.test(fullText) || /Formulir Permintaan Honor/i.test(fullText)) {
    formType = 'HONOR';
  }

  let noFp = '';
  for (let i = 0; i < allLines.length; i++) {
    const m = allLines[i].lineStr.match(/No\s*FP\s*:\s*([A-Z0-9-]+)/i);
    if (m) {
      noFp = m[1].trim();
      if (noFp.endsWith('-') && allLines[i + 1]) {
        const nextTok = allLines[i + 1].items.find((it) => it.x >= 400 && /^[A-Z0-9-]+$/i.test(it.text));
        if (nextTok) noFp += nextTok.text.trim();
      }
      break;
    }
  }

  const mNoSurat = fullText.match(/(?:No\s*Surat|Nomor)\s*:\s*([^\n]+)/i);
  const noSurat = mNoSurat ? mNoSurat[1].trim() : '';

  const mKegiatan = fullText.match(/Kegiatan\s*:\s*\(([^)]+)\)\s*([^\n]+)/i);
  const mOutput = fullText.match(/Output\s*:\s*\(([^)]+)\)\s*([^\n]+)/i);
  const mSubOutput = fullText.match(/Sub\s*Output\s*:\s*\(([^)]+)\)\s*([^\n]+)/i);
  const mKomponen = fullText.match(/Komponen\s*:\s*\(([^)]+)\)\s*([^\n]+)/i);
  const mSubKomponen = fullText.match(/Sub\s*Komponen\s*:\s*\(([^)]+)\)\s*([^\n]+)/i);
  const mAkun = fullText.match(/Group\s*Akun\s*:\s*\((\d{6})\)\s*([^\n]+)/i);
  const mVolPdf = fullText.match(/Volume\s*(?:Yang|yang)\s*(?:Digunakan|digunakan)\s*:\s*([^\n]+)/i);
  const mItemAktivitas = fullText.match(/Item aktivitas dalam POK\s*:\s*([^\n]+)/i);

  let itemKegiatan = mItemAktivitas ? mItemAktivitas[1].replace(/^\(\d+\)\s*/, '').trim() : '';
  if (!itemKegiatan && mSubKomponen) {
    itemKegiatan = mSubKomponen[2].trim();
  }

  // Ambil pagu/anggaran yang akan digunakan
  let anggaranDigunakan = 0;
  const isThousandsUnit = /\(000\s*Rp\)/i.test(fullText);
  const mAnalisisRp = fullText.match(/GG\.[^\n]*?:\s*Rp\.?\s*([\d.]+)/i);
  if (mAnalisisRp) {
    anggaranDigunakan = parseIndoInt(mAnalisisRp[1]);
  } else {
    // Cari baris tabel Penggunaan Anggaran: No "1" diikuti angka-angka
    const idxPenggunaan = allLines.findIndex((l) => /Penggunaan Anggaran/i.test(l.lineStr));
    if (idxPenggunaan >= 0) {
      for (let i = idxPenggunaan + 1; i < Math.min(idxPenggunaan + 18, allLines.length); i++) {
        const line = allLines[i];
        const first = line.items[0]?.text;
        if (first === '1' && line.items[0].x < 80) {
          const nums = line.items.slice(1).filter((it) => /^[\d.]+$/.test(it.text) && it.x >= 150);
          if (nums.length >= 4) {
            const val = parseIndoInt(nums[nums.length - 2].text);
            anggaranDigunakan = isThousandsUnit ? val * 1000 : val;
          }
          break;
        }
      }
    }
  }

  // Untuk FORM - HONOR, jika total anggaran dari header masih 0, fallback ke total peserta nanti di level caller

  return {
    formType,
    noFp,
    noSurat,
    kegiatanKode: mKegiatan?.[1] || '',
    kegiatanNama: mKegiatan?.[2]?.trim() || '',
    outputKode: mOutput?.[1] || '',
    subOutputKode: mSubOutput?.[1] || '',
    komponenKode: mKomponen?.[1] || '',
    subKomponenKode: mSubKomponen?.[1] || '',
    subKomponenNama: mSubKomponen?.[2]?.trim() || '',
    kodeAkun: mAkun?.[1] || (formType === 'TRANSLOK' ? '524113' : '521213'),
    namaAkun: mAkun?.[2]?.trim() || '',
    totalVolumePdf: mVolPdf ? mVolPdf[1].trim() : '',
    itemKegiatan,
    anggaranDigunakan,
  };
}

function isStopTableLine(lineStr = '') {
  return (
    /^Sambas\s*,/i.test(lineStr) ||
    /^Menyetujui/i.test(lineStr) ||
    /^Pejabat Pembuat Komitmen/i.test(lineStr) ||
    /^Kepala BPS/i.test(lineStr) ||
    /^Tembusan/i.test(lineStr) ||
    /^NIP\.\s*\d{10,}/i.test(lineStr) ||
    /^ANALISIS KEBUTUHAN ANGGARAN/i.test(lineStr)
  );
}

function isRepeatingHeaderLine(lineStr = '') {
  return (
    /^FORM\s*-\s*(HONOR|TRANSLOK)/i.test(lineStr) ||
    /^FORMULIR PERMINTAAN/i.test(lineStr) ||
    /^BELANJA PERJALANAN DINAS/i.test(lineStr) ||
    /^Nomor\s*:/i.test(lineStr) ||
    /^Lampiran Peserta/i.test(lineStr) ||
    (/^\(1\)\s+\(2\)\s+\(3\)/.test(lineStr)) ||
    (/\bNo\.?\b/i.test(lineStr) && /\bNama\b/i.test(lineStr) && /\bNIP\b/i.test(lineStr))
  );
}

function parseHonorRowItems(items) {
  const noItem = items[0];
  if (!noItem || !/^\d+$/.test(noItem.text) || noItem.x > 65) return null;

  const nipIdx = items.findIndex((it, idx) => idx > 0 && /^\d{10,20}$/.test(it.text.replace(/\s+/g, '')));
  if (nipIdx < 1) return null;

  const nama = items
    .slice(1, nipIdx)
    .map((i) => i.text)
    .join(' ')
    .trim();
  const nip = items[nipIdx].text.replace(/\s+/g, '');

  const tail = items.slice(nipIdx + 1);
  if (tail.length < 3) return null;

  // Dari kanan ke kiri: Jumlah (angka), Satuan (teks), Volume (angka)
  const jumlahItem = tail[tail.length - 1];
  const satuanItem = tail[tail.length - 2];
  const volumeItem = tail[tail.length - 3];

  const jumlah = parseIndoInt(jumlahItem?.text);
  const satuanRaw = satuanItem?.text || 'DOK';
  const volume = parseFloatQty(volumeItem?.text) || 1;
  const jabatan = tail
    .slice(0, Math.max(0, tail.length - 3))
    .map((i) => i.text)
    .join(' ')
    .trim();

  return {
    no: parseInt(noItem.text, 10),
    nama,
    nip,
    jabatan,
    volume,
    satuanRaw,
    satuan: normalizeSatuanPdf(satuanRaw),
    jumlah,
    harga_satuan: volume > 0 ? Math.round(jumlah / volume) : jumlah,
  };
}

function parseTranslokRowItems(items) {
  const noItem = items[0];
  if (!noItem || !/^\d+$/.test(noItem.text) || noItem.x > 65) return null;

  const nipIdx = items.findIndex((it, idx) => idx > 0 && /^\d{10,20}$/.test(it.text.replace(/\s+/g, '')));
  if (nipIdx < 1) return null;

  const nama = items
    .slice(1, nipIdx)
    .map((i) => i.text)
    .join(' ')
    .trim();
  const nip = items[nipIdx].text.replace(/\s+/g, '');

  const tail = items.slice(nipIdx + 1);
  if (tail.length < 2) return null;

  // Kolom paling kanan: Lamanya (OH)
  const lamanyaItem = tail[tail.length - 1];
  const lamanya = /^[\d.,]+$/.test(lamanyaItem?.text || '') ? parseFloatQty(lamanyaItem.text) : 1;

  const middle = tail.slice(0, tail.length - 1);
  // Tujuan biasanya diawali [kode] atau berada pada x >= 370
  let tujuanIdx = middle.findIndex((it) => /^\[\d+\]/.test(it.text) || it.x >= 380);
  if (tujuanIdx < 0 && middle.length >= 2) {
    tujuanIdx = middle.length - 1;
  }

  const tanggal =
    tujuanIdx > 0
      ? middle
          .slice(0, tujuanIdx)
          .map((i) => i.text)
          .join(' ')
          .trim()
      : '';
  const tujuan =
    tujuanIdx >= 0
      ? middle
          .slice(tujuanIdx)
          .map((i) => i.text)
          .join(' ')
          .trim()
      : middle.map((i) => i.text).join(' ').trim();

  return {
    no: parseInt(noItem.text, 10),
    nama,
    nip,
    tanggal,
    tujuan,
    lamanya: lamanya || 1,
  };
}

function buildPerTripTranslokRows(tripRows, defaultRate = 0, itemKegiatan = '') {
  const baseKegiatan = itemKegiatan || 'Transport Lokal Pendataan Lapangan';
  const rate = Number(defaultRate || 0);

  return tripRows.map((r) => {
    const { startIso, endIso } = parseIndoDateRangeToIso(r.tanggal);
    const tujuanClean = extractLocationName(r.tujuan);
    const vol = Number(r.lamanya || 1);
    const tglLabel = startIso || r.tanggal;
    return {
      no: r.no,
      nama: r.nama,
      nip: r.nip,
      jabatan: 'Petugas Perjalanan Dinas (Translok)',
      volume: vol,
      satuanRaw: 'OH',
      satuan: 'O-H',
      jumlah: vol * rate,
      harga_satuan: rate,
      tanggalRaw: r.tanggal,
      tanggalMulai: startIso,
      tanggalSelesai: endIso,
      tujuanRaw: r.tujuan,
      tujuanKecamatan: tujuanClean,
      tujuanList: r.tujuan ? [r.tujuan] : [],
      trips: [{ tanggal: r.tanggal, tujuan: r.tujuan, lamanya: vol }],
      customUraian: `${baseKegiatan}${tglLabel ? ` (${tglLabel}` : ''}${tujuanClean ? `${tglLabel ? ' — ' : ' ('}${tujuanClean}` : ''}${tglLabel || tujuanClean ? ')' : ''}`,
    };
  });
}

function aggregateTranslokRows(tripRows, defaultRate = 0, itemKegiatan = '') {
  const map = new Map();
  for (const r of tripRows) {
    const key = `${r.nip || ''}__${normalizePersonName(r.nama)}`;
    if (!map.has(key)) {
      map.set(key, {
        no: r.no,
        nama: r.nama,
        nip: r.nip,
        jabatan: 'Petugas Perjalanan Dinas (Translok)',
        volume: 0,
        satuanRaw: 'OH',
        satuan: 'O-H',
        jumlah: 0,
        harga_satuan: Number(defaultRate || 0),
        trips: [],
        tujuanList: [],
      });
    }
    const entry = map.get(key);
    entry.volume += Number(r.lamanya || 1);
    entry.trips.push({ tanggal: r.tanggal, tujuan: r.tujuan, lamanya: r.lamanya });
    if (r.tujuan && !entry.tujuanList.includes(r.tujuan)) {
      entry.tujuanList.push(r.tujuan);
    }
  }

  const aggregated = [];
  for (const entry of map.values()) {
    entry.jumlah = entry.volume * entry.harga_satuan;
    const lokasiRingkas = entry.tujuanList.map(extractLocationName).filter(Boolean).join(', ');
    const baseKegiatan = itemKegiatan || 'Transport Lokal Pendataan Lapangan';
    entry.customUraian = lokasiRingkas
      ? `${baseKegiatan} (${entry.volume} OH — ${lokasiRingkas})`
      : `${baseKegiatan} (${entry.volume} OH)`;
    aggregated.push(entry);
  }
  return aggregated;
}

/**
 * Fungsi utama parsing PDF Formulir Permintaan BOS (HONOR / TRANSLOK).
 */
export async function parseFormPermintaanPdf(
  fileOrBytes,
  { mitraList = [], pegawaiList = [], defaultRate = 0, pdfModule = pdfjsLib } = {}
) {
  const { numPages, allLines } = await extractPdfLines(fileOrBytes, pdfModule);
  const metadata = parseHeaderMetadata(allLines);

  // Temukan header tabel peserta
  const headerIdx = allLines.findIndex(
    (l) => /\bNo\.?\b/i.test(l.lineStr) && /\bNama\b/i.test(l.lineStr) && /\bNIP\b/i.test(l.lineStr)
  );

  if (headerIdx < 0) {
    throw new Error(
      'Tabel daftar peserta ("No | Nama | NIP | ...") tidak ditemukan pada file PDF ini. Pastikan file yang diunggah adalah PDF Form Honor / Form Translok resmi.'
    );
  }

  const headerLine = allLines[headerIdx].lineStr;
  const detectedMode =
    /Tanggal/i.test(headerLine) && /Lamanya/i.test(headerLine)
      ? 'TRANSLOK'
      : /Volume/i.test(headerLine) && /Jumlah/i.test(headerLine)
      ? 'HONOR'
      : metadata.formType !== 'UNKNOWN'
      ? metadata.formType
      : 'HONOR';

  metadata.formType = detectedMode;

  const rawRows = [];
  let currentRow = null;

  for (let i = headerIdx + 1; i < allLines.length; i++) {
    const { items, lineStr } = allLines[i];
    if (!items.length) continue;

    if (isStopTableLine(lineStr)) {
      // Pada TRANSLOK multi-halaman, halaman baru mungkin muncul setelah footer halaman 1 — cek apakah hanya footer tanda tangan akhir
      if (/^ANALISIS KEBUTUHAN ANGGARAN/i.test(lineStr) || /^Sambas\s*,/i.test(lineStr)) {
        break;
      }
      continue;
    }

    if (isRepeatingHeaderLine(lineStr)) {
      continue;
    }

    const parsedRow =
      detectedMode === 'TRANSLOK' ? parseTranslokRowItems(items) : parseHonorRowItems(items);

    if (parsedRow) {
      rawRows.push(parsedRow);
      currentRow = parsedRow;
    } else if (currentRow && detectedMode === 'HONOR') {
      // Baris lanjutan teks yang ter-wrap (misal nama atau jabatan 2 baris)
      const beforeNipText = items.filter((it) => it.x < 145 && it.x >= 45).map((it) => it.text).join(' ');
      const middleText = items.filter((it) => it.x >= 230 && it.x < 430).map((it) => it.text).join(' ');
      if (beforeNipText) currentRow.nama = `${currentRow.nama} ${beforeNipText}`.trim();
      if (middleText) currentRow.jabatan = `${currentRow.jabatan} ${middleText}`.trim();
    }
  }

  if (rawRows.length === 0) {
    throw new Error('Tidak ada baris peserta yang terbaca di dalam tabel PDF.');
  }

  const enrichParticipants = (rowsList, keyPrefix = 'row') =>
    rowsList.map((row, idx) => {
      const dbMatch = matchPersonToDatabase(row, mitraList, pegawaiList);
      const peran = detectPeranFromJabatan(row.jabatan);

      return {
        importKey: `pdf-${keyPrefix}-${idx}-${row.nip || row.nama}-${row.tanggalMulai || ''}`,
        no: idx + 1,
        pdfNama: row.nama,
        pdfNip: row.nip,
        jabatan: row.jabatan,
        peran,
        volume: Number(row.volume || 1),
        satuan: row.satuan || 'Dokumen',
        harga_satuan: Number(row.harga_satuan || 0),
        jumlah: Number(row.jumlah != null ? row.jumlah : Number(row.volume || 1) * Number(row.harga_satuan || 0)),
        tanggalRaw: row.tanggalRaw || '',
        tanggalMulai: row.tanggalMulai || '',
        tanggalSelesai: row.tanggalSelesai || row.tanggalMulai || '',
        tujuanKecamatan: row.tujuanKecamatan || '',
        customUraian: row.customUraian || '',
        trips: row.trips || [],
        tujuanList: row.tujuanList || [],
        selected: true,
        ...dbMatch,
      };
    });

  const participantsPerTrip =
    detectedMode === 'TRANSLOK'
      ? enrichParticipants(buildPerTripTranslokRows(rawRows, defaultRate, metadata.itemKegiatan), 'trip')
      : [];

  const participantsGrouped =
    detectedMode === 'TRANSLOK'
      ? enrichParticipants(aggregateTranslokRows(rawRows, defaultRate, metadata.itemKegiatan), 'grp')
      : enrichParticipants(rawRows, 'hnr');

  // Untuk TRANSLOK, default gunakan per tanggal/perjalanan agar tiap tanggal bisa beda nominal tanpa pembulatan
  const participants = detectedMode === 'TRANSLOK' ? participantsPerTrip : participantsGrouped;

  const totalNominal = participants.reduce(
    (sum, p) => sum + Number(p.jumlah != null ? p.jumlah : Number(p.volume || 0) * Number(p.harga_satuan || 0)),
    0
  );
  if (!metadata.anggaranDigunakan && totalNominal > 0) {
    metadata.anggaranDigunakan = totalNominal;
  }

  return {
    numPages,
    metadata,
    rawRowCount: rawRows.length,
    participants,
    participantsPerTrip,
    participantsGrouped,
    totalVolume: participants.reduce((sum, p) => sum + Number(p.volume || 0), 0),
    totalNominal,
  };
}
