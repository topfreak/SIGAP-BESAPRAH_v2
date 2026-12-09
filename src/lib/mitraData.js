/**
 * SIGAP BESAPRAH - Basis Data Terpusat Manajemen Mitra Statistik & Kontrak SPK/BAST
 * BPS Kabupaten Sambas (428392)
 */
import { calculateTaxes } from './taxEngine';

const STORAGE_KEYS = {
  mitra: 'sigap_mitra_master_v1',
  contracts: 'sigap_mitra_contracts_v1',
  ppkSchedule: 'sigap_ppk_schedule_v1'
};

export const INITIAL_MITRA_LIST = [
  {
    id: 'mtr-001',
    sobat_id: '610124000101',
    nama: 'Muhlis',
    nik: '6101041205920001',
    npwp: '09.421.118.2-702.000',
    kecamatan: 'Jawai',
    desa: 'Sarang Burung Kolam',
    alamat: 'Dusun Parit Tengah RT 03/RW 01, Kec. Jawai',
    no_hp: '085245110201',
    nama_bank: 'Bank Kalbar',
    no_rekening: '2011048291',
    posisi_default: 'PPL',
    pendidikan: 'S1',
    status_aktif: 'Aktif'
  },
  {
    id: 'mtr-002',
    sobat_id: '610124000102',
    nama: 'Nji Huang',
    nik: '6101051908950003',
    npwp: '09.421.339.4-702.000',
    kecamatan: 'Teluk Keramat',
    desa: 'Sekura',
    alamat: 'Jl. Pembangunan No. 14, Sekura, Kec. Teluk Keramat',
    no_hp: '085348220192',
    nama_bank: 'BRI',
    no_rekening: '482001012948531',
    posisi_default: 'PML',
    pendidikan: 'S1',
    status_aktif: 'Aktif'
  },
  {
    id: 'mtr-003',
    sobat_id: '610124000103',
    nama: 'Efri',
    nik: '6101050402900002',
    npwp: '',
    kecamatan: 'Teluk Keramat',
    desa: 'Lela',
    alamat: 'Dusun Timur RT 02/RW 02, Kec. Teluk Keramat',
    no_hp: '085252091844',
    nama_bank: 'Bank Kalbar',
    no_rekening: '2011059283',
    posisi_default: 'PPL',
    pendidikan: 'SLTA',
    status_aktif: 'Aktif'
  },
  {
    id: 'mtr-004',
    sobat_id: '610124000104',
    nama: 'Karmin',
    nik: '6101072211890001',
    npwp: '09.421.882.1-702.000',
    kecamatan: 'Selakau',
    desa: 'Sungai Nyirih',
    alamat: 'Jl. Raya Selakau KM 4, Kec. Selakau',
    no_hp: '081345887712',
    nama_bank: 'BRI',
    no_rekening: '482101003921504',
    posisi_default: 'PPL',
    pendidikan: 'D3',
    status_aktif: 'Aktif'
  },
  {
    id: 'mtr-005',
    sobat_id: '610124000105',
    nama: 'Windra',
    nik: '6101091504960002',
    npwp: '',
    kecamatan: 'Galing',
    desa: 'Tempapan Hulu',
    alamat: 'Dusun Karya RT 01/RW 01, Kec. Galing',
    no_hp: '085654002218',
    nama_bank: 'Bank Kalbar',
    no_rekening: '2011099210',
    posisi_default: 'PPL',
    pendidikan: 'S1',
    status_aktif: 'Aktif'
  },
  {
    id: 'mtr-006',
    sobat_id: '610124000106',
    nama: 'Esti Lestari',
    nik: '6101125007970001',
    npwp: '09.422.104.5-702.000',
    kecamatan: 'Subah',
    desa: 'Balai Gemuruh',
    alamat: 'Jl. Raya Subah RT 04, Kec. Subah',
    no_hp: '082155901120',
    nama_bank: 'Mandiri',
    no_rekening: '1460009182734',
    posisi_default: 'PML',
    pendidikan: 'S1',
    status_aktif: 'Aktif'
  },
  {
    id: 'mtr-007',
    sobat_id: '610124000107',
    nama: 'Jumadi',
    nik: '6101031003910004',
    npwp: '',
    kecamatan: 'Tebas',
    desa: 'Makrampai',
    alamat: 'Jl. H. Said, Tebas, Kec. Tebas',
    no_hp: '085249001190',
    nama_bank: 'Bank Kalbar',
    no_rekening: '2011034419',
    posisi_default: 'PPL',
    pendidikan: 'SLTA',
    status_aktif: 'Aktif'
  },
  {
    id: 'mtr-008',
    sobat_id: '610124000108',
    nama: 'Mega Lisantri',
    nik: '6101036108940001',
    npwp: '',
    kecamatan: 'Tebas',
    desa: 'Sejiram',
    alamat: 'Dusun Permai RT 02, Kec. Tebas',
    no_hp: '085388712230',
    nama_bank: 'BRI',
    no_rekening: '482001022109538',
    posisi_default: 'PPL',
    pendidikan: 'S1',
    status_aktif: 'Aktif'
  },
  {
    id: 'mtr-009',
    sobat_id: '610124000109',
    nama: 'Guspiana',
    nik: '6101175406930001',
    npwp: '',
    kecamatan: 'Sajingan Besar',
    desa: 'Kaliau',
    alamat: 'Jl. Lintas Aruk KM 12, Kec. Sajingan Besar',
    no_hp: '085250918273',
    nama_bank: 'Bank Kalbar',
    no_rekening: '2011172819',
    posisi_default: 'PPL',
    pendidikan: 'SLTA',
    status_aktif: 'Aktif'
  },
  {
    id: 'mtr-010',
    sobat_id: '610124000110',
    nama: 'Sabransyah',
    nik: '6101081409880002',
    npwp: '09.421.712.9-702.000',
    kecamatan: 'Paloh',
    desa: 'Liku',
    alamat: 'Dusun Bakau, Kec. Paloh',
    no_hp: '081257889911',
    nama_bank: 'BRI',
    no_rekening: '482201009912501',
    posisi_default: 'PML',
    pendidikan: 'S1',
    status_aktif: 'Aktif'
  }
];

export const INITIAL_MITRA_CONTRACTS = [
  {
    id: 'spk-2026-001',
    nomor_spk: 'B-041/61010/SPK-MITRA/III/2026',
    nomor_bast: 'B-088/61010/BAST-MITRA/III/2026',
    mitra_id: 'mtr-001',
    mitra_nama: 'Muhlis',
    sobat_id: '610124000101',
    kecamatan: 'Jawai',
    pok_account_id: '2904.BMA.006-052-A-521213-0',
    kegiatan_nama: 'Pendataan Susenas Maret 2026 (VKOMSTRAT / Sosial)',
    tim_kerja: 'Sosial',
    kode_akun: '521213',
    pj_nama: 'Supardi, S.Mn.',
    pengawas_nama: 'Nji Huang (PML)',
    peran: 'PPL',
    target_volume: '10 Dokumen / Ruta',
    tanggal_mulai: '2026-12-01',
    tanggal_selesai: '2026-12-20',
    tanggal_spk: '2026-11-30',
    tanggal_bast: '2026-12-21',
    honor_bruto: 1750000,
    pph_21: 0,
    honor_netto: 1750000,
    status_spk: 'Ditandatangani PPK',
    status_bast: 'Selesai & Serah Terima',
    status_bayar: 'Sudah Ditransfer CMS',
    spj_id: 'spj-001'
  },
  {
    id: 'spk-2026-002',
    nomor_spk: 'B-042/61010/SPK-MITRA/III/2026',
    nomor_bast: 'B-089/61010/BAST-MITRA/III/2026',
    mitra_id: 'mtr-002',
    mitra_nama: 'Nji Huang',
    sobat_id: '610124000102',
    kecamatan: 'Teluk Keramat',
    pok_account_id: '2904.BMA.006-052-A-521213-0',
    kegiatan_nama: 'Pengawasan Pendataan Lapangan Susenas / Komstrat 2026',
    tim_kerja: 'Sosial',
    kode_akun: '521213',
    pj_nama: 'Supardi, S.Mn.',
    pengawas_nama: 'Alifah Zalfa Azizah, S.Tr.Stat.',
    peran: 'PML',
    target_volume: '4 Blok Sensus',
    tanggal_mulai: '2026-12-02',
    tanggal_selesai: '2026-12-22',
    tanggal_spk: '2026-12-01',
    tanggal_bast: '2026-12-23',
    honor_bruto: 2100000,
    pph_21: 0,
    honor_netto: 2100000,
    status_spk: 'Ditandatangani PPK',
    status_bast: 'Menunggu Pemeriksaan BAST',
    status_bayar: 'Proses Verifikasi PPK',
    spj_id: ''
  },
  {
    id: 'spk-2026-003',
    nomor_spk: 'B-045/61010/SPK-MITRA/XII/2026',
    nomor_bast: 'B-092/61010/BAST-MITRA/XII/2026',
    mitra_id: 'mtr-005',
    mitra_nama: 'Windra',
    sobat_id: '610124000105',
    kecamatan: 'Galing',
    pok_account_id: '2905.BMA.004-052-A-521213-0',
    kegiatan_nama: 'Survei Ubinan & KSA Padi Subround III 2026',
    tim_kerja: 'Produksi',
    kode_akun: '521213',
    pj_nama: 'Diva Maharani Basuki, S.Tr.Stat.',
    pengawas_nama: 'Diva Maharani Basuki, S.Tr.Stat.',
    peran: 'PPL',
    target_volume: '8 Sampel Ubinan',
    tanggal_mulai: '2026-12-05',
    tanggal_selesai: '2026-12-28',
    tanggal_spk: '2026-12-04',
    tanggal_bast: '2026-12-29',
    honor_bruto: 1750000,
    pph_21: 0,
    honor_netto: 1750000,
    status_spk: 'Aktif Berjalan',
    status_bast: 'Belum Serah Terima',
    status_bayar: 'Menunggu Verifikasi Visum & BAST',
    spj_id: ''
  }
];

export const INITIAL_PPK_SCHEDULES = [
  {
    id: 'ppk-sch-1',
    tanggal: '2026-12-10',
    judul: 'Batas Akhir Pemeriksaan Komitmen & SPK Pendataan Desember',
    kategori: 'Verifikasi Komitmen PPK',
    tim_kerja: 'Sosial',
    catatan: 'Pastikan seluruh SPK mitra bulan Desember ditandatangani PPK sebelum tanggal 10.'
  },
  {
    id: 'ppk-sch-2',
    tanggal: '2026-12-15',
    judul: 'Batas Penarikan RPD Triwulan IV & Revisi Halaman III DIPA',
    kategori: 'Jadwal RPD',
    tim_kerja: 'Umum',
    catatan: 'Sinkronisasi realisasi akhir tahun dengan target Halaman III DIPA SAKTI.'
  }
];

export function loadMitraList() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.mitra);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) { }
  return INITIAL_MITRA_LIST;
}

export function saveMitraList(list) {
  try {
    localStorage.setItem(STORAGE_KEYS.mitra, JSON.stringify(list));
  } catch (e) { }
}

export function loadMitraContracts() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.contracts);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) { }
  return INITIAL_MITRA_CONTRACTS;
}

export function saveMitraContracts(list) {
  try {
    localStorage.setItem(STORAGE_KEYS.contracts, JSON.stringify(list));
  } catch (e) { }
}

export function loadPpkSchedules() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.ppkSchedule);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) { }
  return INITIAL_PPK_SCHEDULES;
}

export function savePpkSchedules(list) {
  try {
    localStorage.setItem(STORAGE_KEYS.ppkSchedule, JSON.stringify(list));
  } catch (e) { }
}

/**
 * Menambahkan/memperbarui kontrak penugasan mitra secara otomatis ketika SPJ dibuat
 */
export function syncMitraAssignmentsFromSpj(spjTx) {
  const petugas = spjTx?.personel_kegiatan?.petugas_lapangan || [];
  if (!Array.isArray(petugas) || petugas.length === 0) return;

  const existing = loadMitraContracts();
  const mitraMaster = loadMitraList();
  const newEntries = [];

  petugas.forEach((p, idx) => {
    if (!p.isMitra && !p.mitra_id) return;
    const alreadyExists = existing.some(c => c.spj_id === spjTx.id && (c.mitra_id === p.mitra_id || c.mitra_nama === p.nama));
    if (alreadyExists) return;

    const now = new Date();
    const blnRomawi = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][now.getMonth()];
    const tahun = now.getFullYear();
    const seq = String(existing.length + newEntries.length + 1).padStart(3, '0');
    const honor = Number(p.nominal_honor || 0);
    const matchedProfile = mitraMaster.find(m => m.id === p.mitra_id || m.nama === p.nama);
    const taxCalc = calculateTaxes({
      kodeAkun: spjTx.kode_akun || '521213',
      kategori: 'Honor',
      nominal: honor,
      isMitraNonPns: true,
      hasNPWP: Boolean(matchedProfile?.npwp)
    });

    newEntries.push({
      id: `spk-${Date.now()}-${idx}`,
      nomor_spk: `B-${seq}/61010/SPK-MITRA/${blnRomawi}/${tahun}`,
      nomor_bast: `B-${seq}/61010/BAST-MITRA/${blnRomawi}/${tahun}`,
      mitra_id: p.mitra_id || p.id || matchedProfile?.id || '',
      mitra_nama: p.nama,
      sobat_id: p.sobat_id || matchedProfile?.sobat_id || '-',
      kecamatan: p.kecamatan || matchedProfile?.kecamatan || 'Kab. Sambas',
      pok_account_id: spjTx.pok_account_id || '',
      kegiatan_nama: spjTx.uraian_kegiatan,
      tim_kerja: spjTx.tim_kerja || '-',
      kode_akun: spjTx.kode_akun || '521213',
      pj_nama: spjTx.pj_nama || '-',
      pengawas_nama: spjTx.personel_kegiatan?.pengawas?.nama || spjTx.pj_nama || '-',
      peran: p.peran_kegiatan || 'PPL',
      target_volume: p.target_volume || 'Sesuai Target Lapangan',
      tanggal_mulai: spjTx.tanggal_mulai_kegiatan || spjTx.tanggal_terima || new Date().toISOString().split('T')[0],
      tanggal_selesai: spjTx.tanggal_selesai_kegiatan || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      tanggal_spk: spjTx.tanggal_terima || new Date().toISOString().split('T')[0],
      tanggal_bast: spjTx.tanggal_selesai_kegiatan || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      honor_bruto: taxCalc.bruto,
      pph_21: taxCalc.pph21 || taxCalc.totalPotongan || 0,
      honor_netto: taxCalc.netto,
      status_spk: 'Aktif Berjalan',
      status_bast: 'Menunggu Penyelesaian',
      status_bayar: 'Dalam Proses SPJ',
      spj_id: spjTx.id
    });
  });

  if (newEntries.length > 0) {
    saveMitraContracts([...newEntries, ...existing]);
  }
}
