/**
 * SIGAP BESAPRAH - Basis Data Terpusat Manajemen Mitra Statistik & Kontrak SPK/BAST
 * BPS Kabupaten Sambas (428392 / 6101)
 *
 * Model kontrak terkonsolidasi per (Mitra, Bulan):
 * 1 Mitra dalam 1 Bulan memiliki 1 dokumen SPK & 1 dokumen BAST yang menghimpun
 * seluruh baris "Daftar Uraian Tugas" dari Draft/SPJ bulan berjalan.
 */
import { calculateTaxes } from './taxEngine';
import {
  fetchMitraDomainCloud,
  syncMitraListCloud,
  syncContractsCloud,
  deleteContractsBatchCloud,
  syncSchedulesCloud,
  upsertAppSettingCloud
} from './supabaseSync';

const STORAGE_KEYS = {
  mitra: 'sigap_mitra_master_v1',
  contracts: 'sigap_mitra_contracts_v2',
  legacyContracts: 'sigap_mitra_contracts_v1',
  ppkSchedule: 'sigap_ppk_schedule_v1',
  spkConfig: 'sigap_spk_numbering_config_v1'
};

export const NAMA_BULAN_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export const DEFAULT_SPK_NUMBERING_CONFIG = {
  ppk_nama: 'Firmansyah',
  ppk_nip: '',
  ppk_alamat: 'Jalan Pembangunan, Sambas',
  kode_spk: 'SPK.6101/KP.200',
  kode_bast: 'BAST.6101/KP.200',
  default_start_seq: 1,
  next_seq_by_month: {} // contoh: { '2026-02': 112 }
};

export const SATUAN_PEKERJAAN_OPTIONS = [
  'Dokumen',
  'RUTA',
  'Segmen',
  'Blok Sensus',
  'Sampel',
  'Perusahaan',
  'O-B',
  'O-K',
  'O-J'
];

export const INITIAL_MITRA_LIST = [
  {
    id: 'mtr-001',
    sobat_id: '610124000101',
    nama: 'Muhlis',
    nik: '6101041205920001',
    npwp: '09.421.118.2-702.000',
    pekerjaan: 'Wiraswasta',
    kecamatan: 'Jawai',
    desa: 'Sarang Burung Kolam',
    alamat: 'Dusun Parit Tengah RT 03/RW 01, Desa Sarang Burung Kolam, Kecamatan Jawai',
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
    pekerjaan: 'Wiraswasta',
    kecamatan: 'Teluk Keramat',
    desa: 'Sekura',
    alamat: 'Jalan Pembangunan No. 14, Desa Sekura, Kecamatan Teluk Keramat',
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
    pekerjaan: 'Wiraswasta',
    kecamatan: 'Teluk Keramat',
    desa: 'Lela',
    alamat: 'Dusun Timur RT 02/RW 02, Desa Lela, Kecamatan Teluk Keramat',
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
    pekerjaan: 'Wiraswasta',
    kecamatan: 'Selakau',
    desa: 'Sungai Nyirih',
    alamat: 'Jalan Raya Selakau KM 4, Desa Sungai Nyirih, Kecamatan Selakau',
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
    pekerjaan: 'Wiraswasta',
    kecamatan: 'Galing',
    desa: 'Tempapan Hulu',
    alamat: 'Dusun Karya RT 01/RW 01, Desa Tempapan Hulu, Kecamatan Galing',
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
    pekerjaan: 'Wiraswasta',
    kecamatan: 'Subah',
    desa: 'Balai Gemuruh',
    alamat: 'Jalan Raya Subah RT 04, Desa Balai Gemuruh, Kecamatan Subah',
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
    pekerjaan: 'Wiraswasta',
    kecamatan: 'Tebas',
    desa: 'Makrampai',
    alamat: 'Jalan H. Said, Desa Makrampai, Kecamatan Tebas',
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
    pekerjaan: 'Wiraswasta',
    kecamatan: 'Tebas',
    desa: 'Sejiram',
    alamat: 'Dusun Permai RT 02, Desa Sejiram, Kecamatan Tebas',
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
    pekerjaan: 'Wiraswasta',
    kecamatan: 'Sajingan Besar',
    desa: 'Kaliau',
    alamat: 'Jalan Lintas Aruk KM 12, Desa Kaliau, Kecamatan Sajingan Besar',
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
    pekerjaan: 'Wiraswasta',
    kecamatan: 'Paloh',
    desa: 'Liku',
    alamat: 'Dusun Bakau, Desa Liku, Kecamatan Paloh',
    no_hp: '081257889911',
    nama_bank: 'BRI',
    no_rekening: '482201009912501',
    posisi_default: 'PML',
    pendidikan: 'S1',
    status_aktif: 'Aktif'
  },
  {
    id: 'mtr-011',
    sobat_id: '610124000112',
    nama: 'Dedy Adyan',
    nik: '6101031204910005',
    npwp: '09.421.994.3-702.000',
    pekerjaan: 'Wiraswasta',
    kecamatan: 'Tebas',
    desa: 'Tebas Sungai',
    alamat: 'Dusun Tanjung Sari, Desa Tebas Sungai, Kecamatan Tebas',
    no_hp: '085245990112',
    nama_bank: 'BRI',
    no_rekening: '482001018872509',
    posisi_default: 'PPL',
    pendidikan: 'S1',
    status_aktif: 'Aktif'
  }
];

export const INITIAL_MITRA_CONTRACTS = [
  {
    id: 'spk-2026-feb-0112',
    periode_bulan: '2026-02',
    nomor_urut: 112,
    nomor_spk: '0112/SPK.6101/KP.200/02/2026',
    nomor_bast: '0112/BAST.6101/KP.200/02/2026',
    mitra_id: 'mtr-011',
    mitra_nama: 'Dedy Adyan',
    sobat_id: '610124000112',
    kecamatan: 'Tebas',
    pok_account_id: '2903.BMA.009-005-A-521213-0',
    kegiatan_nama: 'Pendataan HP, HPJ, Identifikasi Komoditas Utama, Susenas Maret & KSA Padi Februari 2026',
    tim_kerja: 'Distribusi',
    kode_akun: '521213',
    pj_nama: 'Samsuri Sp, S.E.',
    pengawas_nama: 'Firmansyah',
    peran: 'PPL / PML',
    target_volume: '57 Target (Dokumen / RUTA / Segmen)',
    tanggal_mulai: '2026-02-01',
    tanggal_selesai: '2026-02-27',
    tanggal_spk: '2026-02-02',
    tanggal_bast: '2026-02-27',
    honor_bruto: 2970000,
    pph_21: 0,
    honor_netto: 2970000,
    status_spk: 'Ditandatangani PPK',
    status_bast: 'Selesai & Serah Terima',
    status_bayar: 'Sudah Ditransfer CMS',
    spj_id: '',
    spj_ids: [],
    daftar_tugas: [
      {
        id: 'tgs-feb-1',
        source_spj_id: '',
        uraian_tugas: 'Pencacahan Survei Harga Produsen Sektor Industri Pengolahan dan Sektor Pertambangan dan Penggalian (HP) Februari 2026',
        peran: 'PPL',
        jangka_waktu: '1-15 Februari 2026',
        tanggal_mulai: '2026-02-01',
        tanggal_selesai: '2026-02-15',
        volume: 4,
        satuan: 'Dokumen',
        harga_satuan: 48000,
        nilai_perjanjian: 192000,
        beban_anggaran: '054.01.GG.2903.BMA.009.005.A.521213',
        kode_akun: '521213',
        pj_nama: 'Samsuri Sp, S.E.',
        tim_kerja: 'Distribusi',
        keterangan: ''
      },
      {
        id: 'tgs-feb-2',
        source_spj_id: '',
        uraian_tugas: 'Pencacahan Survei Harga Produsen Sektor Jasa (HPJ) Februari 2026',
        peran: 'PPL',
        jangka_waktu: '1-15 Februari 2026',
        tanggal_mulai: '2026-02-01',
        tanggal_selesai: '2026-02-15',
        volume: 1,
        satuan: 'Dokumen',
        harga_satuan: 48000,
        nilai_perjanjian: 48000,
        beban_anggaran: '054.01.GG.2903.BMA.009.005.A.521213',
        kode_akun: '521213',
        pj_nama: 'Samsuri Sp, S.E.',
        tim_kerja: 'Distribusi',
        keterangan: ''
      },
      {
        id: 'tgs-feb-3',
        source_spj_id: '',
        uraian_tugas: 'Pencacahan Survei Harga Produsen Identifikasi Komoditas Utama',
        peran: 'PPL',
        jangka_waktu: '1-15 Februari 2026',
        tanggal_mulai: '2026-02-01',
        tanggal_selesai: '2026-02-15',
        volume: 5,
        satuan: 'Dokumen',
        harga_satuan: 48000,
        nilai_perjanjian: 240000,
        beban_anggaran: '054.01.GG.2903.BMA.009.005.A.521213',
        kode_akun: '521213',
        pj_nama: 'Samsuri Sp, S.E.',
        tim_kerja: 'Distribusi',
        keterangan: ''
      },
      {
        id: 'tgs-feb-4',
        source_spj_id: '',
        uraian_tugas: 'Pemeriksaan Lapangan Survei Sosial Ekonomi Nasional (Susenas Maret) 2026',
        peran: 'PML',
        jangka_waktu: '1 - 22 Februari 2026',
        tanggal_mulai: '2026-02-01',
        tanggal_selesai: '2026-02-22',
        volume: 40,
        satuan: 'RUTA',
        harga_satuan: 43000,
        nilai_perjanjian: 1720000,
        beban_anggaran: '054.01.GG.2906.BMA.006.005.A.521213',
        kode_akun: '521213',
        pj_nama: 'Nuri Hayana, S.Si.',
        tim_kerja: 'Sosial',
        keterangan: ''
      },
      {
        id: 'tgs-feb-5',
        source_spj_id: '',
        uraian_tugas: 'Pencacahan KSA Padi Bulan Februari 2026',
        peran: 'PPL',
        jangka_waktu: '21 - 28 Februari 2026',
        tanggal_mulai: '2026-02-21',
        tanggal_selesai: '2026-02-28',
        volume: 7,
        satuan: 'Segmen',
        harga_satuan: 110000,
        nilai_perjanjian: 770000,
        beban_anggaran: '054.01.GG.2910.BMA.007.005.A.521213',
        kode_akun: '521213',
        pj_nama: 'Diva Maharani Basuki, S.Tr.Stat.',
        tim_kerja: 'Produksi',
        keterangan: ''
      }
    ]
  },
  {
    id: 'spk-2026-001',
    periode_bulan: '2026-12',
    nomor_urut: 41,
    nomor_spk: '0041/SPK.6101/KP.200/12/2026',
    nomor_bast: '0041/BAST.6101/KP.200/12/2026',
    mitra_id: 'mtr-001',
    mitra_nama: 'Muhlis',
    sobat_id: '610124000101',
    kecamatan: 'Jawai',
    pok_account_id: '2904.BMA.006-052-A-521213-0',
    kegiatan_nama: 'Pendataan Susenas Desember 2026 (VKOMSTRAT / Sosial)',
    tim_kerja: 'Sosial',
    kode_akun: '521213',
    pj_nama: 'Supardi, S.Mn.',
    pengawas_nama: 'Nji Huang (PML)',
    peran: 'PPL',
    target_volume: '10 Dokumen',
    tanggal_mulai: '2026-12-01',
    tanggal_selesai: '2026-12-20',
    tanggal_spk: '2026-12-01',
    tanggal_bast: '2026-12-21',
    honor_bruto: 1750000,
    pph_21: 0,
    honor_netto: 1750000,
    status_spk: 'Ditandatangani PPK',
    status_bast: 'Selesai & Serah Terima',
    status_bayar: 'Sudah Ditransfer CMS',
    spj_id: 'spj-001',
    spj_ids: ['spj-001'],
    daftar_tugas: [
      {
        id: 'tgs-dec-1',
        source_spj_id: 'spj-001',
        uraian_tugas: 'Pendataan Susenas Desember 2026 (VKOMSTRAT / Sosial)',
        peran: 'PPL',
        jangka_waktu: '1 - 20 Desember 2026',
        tanggal_mulai: '2026-12-01',
        tanggal_selesai: '2026-12-20',
        volume: 10,
        satuan: 'Dokumen',
        harga_satuan: 175000,
        nilai_perjanjian: 1750000,
        beban_anggaran: '054.01.GG.2904.BMA.006.052.A.521213',
        kode_akun: '521213',
        pj_nama: 'Supardi, S.Mn.',
        tim_kerja: 'Sosial',
        keterangan: ''
      }
    ]
  },
  {
    id: 'spk-2026-002',
    periode_bulan: '2026-12',
    nomor_urut: 42,
    nomor_spk: '0042/SPK.6101/KP.200/12/2026',
    nomor_bast: '0042/BAST.6101/KP.200/12/2026',
    mitra_id: 'mtr-002',
    mitra_nama: 'Nji Huang',
    sobat_id: '610124000102',
    kecamatan: 'Teluk Keramat',
    pok_account_id: '2904.BMA.006-052-A-521213-0',
    kegiatan_nama: 'Pemeriksaan Lapangan Pendataan Susenas / Komstrat Desember 2026',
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
    spj_id: '',
    spj_ids: [],
    daftar_tugas: [
      {
        id: 'tgs-dec-2',
        source_spj_id: '',
        uraian_tugas: 'Pemeriksaan Lapangan Pendataan Susenas / Komstrat Desember 2026',
        peran: 'PML',
        jangka_waktu: '2 - 22 Desember 2026',
        tanggal_mulai: '2026-12-02',
        tanggal_selesai: '2026-12-22',
        volume: 4,
        satuan: 'Blok Sensus',
        harga_satuan: 525000,
        nilai_perjanjian: 2100000,
        beban_anggaran: '054.01.GG.2904.BMA.006.052.A.521213',
        kode_akun: '521213',
        pj_nama: 'Supardi, S.Mn.',
        tim_kerja: 'Sosial',
        keterangan: ''
      }
    ]
  },
  {
    id: 'spk-2026-003',
    periode_bulan: '2026-12',
    nomor_urut: 45,
    nomor_spk: '0045/SPK.6101/KP.200/12/2026',
    nomor_bast: '0045/BAST.6101/KP.200/12/2026',
    mitra_id: 'mtr-005',
    mitra_nama: 'Windra',
    sobat_id: '610124000105',
    kecamatan: 'Galing',
    pok_account_id: '2905.BMA.004-052-A-521213-0',
    kegiatan_nama: 'Pencacahan Survei Ubinan & KSA Padi Subround III Desember 2026',
    tim_kerja: 'Produksi',
    kode_akun: '521213',
    pj_nama: 'Diva Maharani Basuki, S.Tr.Stat.',
    pengawas_nama: 'Diva Maharani Basuki, S.Tr.Stat.',
    peran: 'PPL',
    target_volume: '8 Segmen',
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
    spj_id: '',
    spj_ids: [],
    daftar_tugas: [
      {
        id: 'tgs-dec-3',
        source_spj_id: '',
        uraian_tugas: 'Pencacahan Survei Ubinan & KSA Padi Subround III Desember 2026',
        peran: 'PPL',
        jangka_waktu: '5 - 28 Desember 2026',
        tanggal_mulai: '2026-12-05',
        tanggal_selesai: '2026-12-28',
        volume: 8,
        satuan: 'Segmen',
        harga_satuan: 218750,
        nilai_perjanjian: 1750000,
        beban_anggaran: '054.01.GG.2905.BMA.004.052.A.521213',
        kode_akun: '521213',
        pj_nama: 'Diva Maharani Basuki, S.Tr.Stat.',
        tim_kerja: 'Produksi',
        keterangan: ''
      }
    ]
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

export function formatPeriodeBulanLabel(periodeBulan) {
  if (!periodeBulan || !/^\d{4}-\d{2}$/.test(periodeBulan)) return periodeBulan || '-';
  const [yr, mo] = periodeBulan.split('-');
  const idx = parseInt(mo, 10) - 1;
  return `${NAMA_BULAN_ID[idx] || mo} ${yr}`;
}

export function formatJangkaWaktuIndo(startIso, endIso) {
  if (!startIso && !endIso) return '-';
  if (!startIso) return endIso;
  if (!endIso || startIso === endIso) {
    const d = new Date(`${startIso}T00:00:00`);
    if (isNaN(d.getTime())) return startIso;
    return `${d.getDate()} ${NAMA_BULAN_ID[d.getMonth()]} ${d.getFullYear()}`;
  }
  const s = new Date(`${startIso}T00:00:00`);
  const e = new Date(`${endIso}T00:00:00`);
  if (isNaN(s.getTime()) || isNaN(e.getTime())) return `${startIso} s.d. ${endIso}`;
  if (s.getFullYear() === e.getFullYear() && s.getMonth() === e.getMonth()) {
    return `${s.getDate()} - ${e.getDate()} ${NAMA_BULAN_ID[e.getMonth()]} ${e.getFullYear()}`;
  }
  if (s.getFullYear() === e.getFullYear()) {
    return `${s.getDate()} ${NAMA_BULAN_ID[s.getMonth()]} - ${e.getDate()} ${NAMA_BULAN_ID[e.getMonth()]} ${e.getFullYear()}`;
  }
  return `${s.getDate()} ${NAMA_BULAN_ID[s.getMonth()]} ${s.getFullYear()} - ${e.getDate()} ${NAMA_BULAN_ID[e.getMonth()]} ${e.getFullYear()}`;
}

export function formatBebanAnggaranFromPok(pokAccount) {
  if (!pokAccount) return '054.01.GG.2903.BMA.009.005.A.521213';
  if (pokAccount.bebanAnggaran) return pokAccount.bebanAnggaran;
  const prog = pokAccount.programKode || '054.01.GG';
  const out = pokAccount.outputKode || (pokAccount.kegiatanKode ? `${pokAccount.kegiatanKode}.BMA.001` : '2903.BMA.009');
  const komp = pokAccount.komponenKode || '052';
  const sub = pokAccount.subKomponenKode || 'A';
  const akun = pokAccount.kodeAkun || '521213';
  return `${prog}.${out}.${komp}.${sub}.${akun}`;
}

export function loadSpkNumberingConfig() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.spkConfig);
    if (saved) {
      return { ...DEFAULT_SPK_NUMBERING_CONFIG, ...JSON.parse(saved) };
    }
  } catch (e) { }
  return { ...DEFAULT_SPK_NUMBERING_CONFIG };
}

export function saveSpkNumberingConfig(cfg, pushCloud = true) {
  const merged = { ...DEFAULT_SPK_NUMBERING_CONFIG, ...cfg };
  try {
    localStorage.setItem(STORAGE_KEYS.spkConfig, JSON.stringify(merged));
  } catch (e) { }
  if (pushCloud) {
    upsertAppSettingCloud('spk_numbering_config', merged);
  }
}

export function formatSpkNumber(seq, periodeBulan, cfg = loadSpkNumberingConfig()) {
  const [yr, mo] = (periodeBulan || '2026-02').split('-');
  const seqStr = String(Number(seq || 1)).padStart(4, '0');
  const kode = cfg?.kode_spk || 'SPK.6101/KP.200';
  return `${seqStr}/${kode}/${mo || '02'}/${yr || '2026'}`;
}

export function formatBastNumber(seq, periodeBulan, cfg = loadSpkNumberingConfig()) {
  const [yr, mo] = (periodeBulan || '2026-02').split('-');
  const seqStr = String(Number(seq || 1)).padStart(4, '0');
  const kode = cfg?.kode_bast || 'BAST.6101/KP.200';
  return `${seqStr}/${kode}/${mo || '02'}/${yr || '2026'}`;
}

/**
 * Normalisasi kontrak agar selalu memiliki `periode_bulan`, `daftar_tugas[]`, serta total agregat konsisten.
 */
export function normalizeContract(c, mitraMaster = []) {
  if (!c) return c;
  const periode = c.periode_bulan || (c.tanggal_mulai || c.tanggal_spk || '2026-12').slice(0, 7);
  const matchedMitra = mitraMaster.find(m => m.id === c.mitra_id || m.nama === c.mitra_nama);

  let daftarTugas = Array.isArray(c.daftar_tugas) && c.daftar_tugas.length > 0
    ? c.daftar_tugas.map((t, idx) => {
        const vol = Number(t.volume || 1);
        const hrg = Number(t.harga_satuan || 0);
        const nil = t.nilai_perjanjian != null ? Number(t.nilai_perjanjian) : vol * hrg;
        return {
          id: t.id || `tgs-${c.id || Date.now()}-${idx}`,
          source_spj_id: t.source_spj_id ?? (c.spj_id || ''),
          uraian_tugas: t.uraian_tugas || c.kegiatan_nama || 'Pendataan Lapangan',
          peran: t.peran || c.peran || 'PPL',
          jangka_waktu: t.jangka_waktu || formatJangkaWaktuIndo(t.tanggal_mulai || c.tanggal_mulai, t.tanggal_selesai || c.tanggal_selesai),
          tanggal_mulai: t.tanggal_mulai || c.tanggal_mulai || `${periode}-01`,
          tanggal_selesai: t.tanggal_selesai || c.tanggal_selesai || `${periode}-27`,
          volume: vol,
          satuan: t.satuan || 'Dokumen',
          harga_satuan: hrg,
          nilai_perjanjian: nil,
          beban_anggaran: t.beban_anggaran || `054.01.GG.${c.pok_account_id ? c.pok_account_id.replace(/-/g, '.').replace(/\.0$/, '') : `2903.BMA.009.005.A.${c.kode_akun || '521213'}`}`,
          kode_akun: t.kode_akun || c.kode_akun || '521213',
          pj_nama: t.pj_nama || c.pj_nama || '-',
          tim_kerja: t.tim_kerja || c.tim_kerja || '-',
          keterangan: t.keterangan || ''
        };
      })
    : [
        {
          id: `tgs-${c.id || Date.now()}-0`,
          source_spj_id: c.spj_id || '',
          uraian_tugas: c.kegiatan_nama || 'Kegiatan Statistik BPS Kab. Sambas',
          peran: c.peran || 'PPL',
          jangka_waktu: formatJangkaWaktuIndo(c.tanggal_mulai, c.tanggal_selesai),
          tanggal_mulai: c.tanggal_mulai || `${periode}-01`,
          tanggal_selesai: c.tanggal_selesai || `${periode}-27`,
          volume: Number(c.volume || 1),
          satuan: c.satuan || (String(c.target_volume || '').replace(/^[0-9.,\s]+/, '').trim() || 'Dokumen'),
          harga_satuan: Number(c.harga_satuan || c.honor_bruto || 0),
          nilai_perjanjian: Number(c.honor_bruto || 0),
          beban_anggaran: c.beban_anggaran || `054.01.GG.${c.kode_akun === '521213' ? '2904.BMA.006.052.A.521213' : `2904.BMA.006.052.A.${c.kode_akun || '521213'}`}`,
          kode_akun: c.kode_akun || '521213',
          pj_nama: c.pj_nama || '-',
          tim_kerja: c.tim_kerja || '-',
          keterangan: ''
        }
      ];

  const totalBruto = daftarTugas.reduce((acc, t) => acc + Number(t.nilai_perjanjian || 0), 0);
  const taxCalc = calculateTaxes({
    kodeAkun: daftarTugas[0]?.kode_akun || c.kode_akun || '521213',
    kategori: 'Honor',
    nominal: totalBruto,
    isMitraNonPns: true,
    hasNPWP: Boolean(matchedMitra?.npwp)
  });

  const uniqueRoles = [...new Set(daftarTugas.map(t => t.peran).filter(Boolean))];
  const uniqueSpjs = [...new Set(daftarTugas.map(t => t.source_spj_id).filter(Boolean))];
  const minStart = daftarTugas.map(t => t.tanggal_mulai).filter(Boolean).sort()[0] || c.tanggal_mulai || `${periode}-01`;
  const maxEnd = daftarTugas.map(t => t.tanggal_selesai).filter(Boolean).sort().slice(-1)[0] || c.tanggal_selesai || `${periode}-27`;

  const ringkasKegiatan =
    daftarTugas.length === 1
      ? daftarTugas[0].uraian_tugas
      : `${daftarTugas[0].uraian_tugas} (+${daftarTugas.length - 1} tugas lainnya)`;

  const totalVolSummary =
    daftarTugas.length === 1
      ? `${daftarTugas[0].volume} ${daftarTugas[0].satuan}`
      : `${daftarTugas.length} Uraian Tugas`;

  return {
    ...c,
    mitra_id: matchedMitra?.id || c.mitra_id,
    periode_bulan: periode,
    mitra_nama: matchedMitra?.nama || c.mitra_nama || 'Mitra Statistik',
    sobat_id: matchedMitra?.sobat_id || c.sobat_id || '-',
    kecamatan: matchedMitra?.kecamatan || c.kecamatan || 'Sambas',
    daftar_tugas: daftarTugas,
    kegiatan_nama: c.kegiatan_nama_custom || ringkasKegiatan,
    peran: uniqueRoles.join(' / ') || c.peran || 'PPL',
    target_volume: totalVolSummary,
    tanggal_mulai: minStart,
    tanggal_selesai: maxEnd,
    spj_id: uniqueSpjs[0] || c.spj_id || '',
    spj_ids: uniqueSpjs,
    status_spk: c.status_spk || 'Menunggu TTD PPK',
    status_bast: c.status_bast || 'Belum Serah Terima',
    status_bayar: c.status_bayar || 'Dalam Proses SPJ',
    honor_bruto: totalBruto,
    pph_21: taxCalc.pph21 || taxCalc.totalPotongan || 0,
    honor_netto: taxCalc.netto
  };
}

/**
 * Menentukan identitas unik pemilik kontrak (Mitra) secara konsisten dari id, sobat_id, atau nama ternormalisasi.
 */
export function resolveMitraIdentity(entity = {}, mitraMaster = []) {
  const normNama = String(entity.mitra_nama || entity.nama || '').trim().toLowerCase();
  const cleanSobat = String(entity.sobat_id || '').trim();
  const matchedMitra = mitraMaster.find(m =>
    (entity.mitra_id && m.id === entity.mitra_id) ||
    (cleanSobat && cleanSobat !== '-' && m.sobat_id === cleanSobat) ||
    (normNama && String(m.nama || '').trim().toLowerCase() === normNama)
  );

  if (matchedMitra) {
    return { matchedMitra, personKey: `id:${matchedMitra.id}` };
  }
  if (cleanSobat && cleanSobat !== '-') {
    return { matchedMitra: null, personKey: `sobat:${cleanSobat}` };
  }
  if (normNama) {
    return { matchedMitra: null, personKey: `nama:${normNama}` };
  }
  return { matchedMitra: null, personKey: `raw:${entity.mitra_id || entity.id || 'unknown'}` };
}

/**
 * Menggabungkan seluruh kontrak milik orang yang sama pada bulan yang sama menjadi 1 SPK & 1 BAST terpadu
 * beserta seluruh rincian `daftar_tugas`. Mengembalikan `{ consolidated, removedIds }`.
 */
export function consolidateContractsByPersonMonth(list = [], mitraMaster = null) {
  const master = Array.isArray(mitraMaster) ? mitraMaster : loadMitraList();
  const normalizedList = (Array.isArray(list) ? list : [])
    .filter(Boolean)
    .map(c => normalizeContract(c, master));

  const groups = new Map();
  normalizedList.forEach((c) => {
    const { personKey } = resolveMitraIdentity(c, master);
    const periode = c.periode_bulan || (c.tanggal_mulai || c.tanggal_spk || '2026-12').slice(0, 7);
    const groupKey = `${periode}::${personKey}`;
    if (!groups.has(groupKey)) groups.set(groupKey, []);
    groups.get(groupKey).push(c);
  });

  const spkRank = (status) => {
    const s = String(status || '').toLowerCase();
    if (s.includes('ditandatangani')) return 3;
    if (s.includes('aktif')) return 2;
    return 1;
  };
  const bastRank = (status) => {
    const s = String(status || '').toLowerCase();
    if (s.includes('selesai')) return 3;
    if (s.includes('menunggu pemeriksaan')) return 2;
    return 1;
  };
  const payRank = (status) => (String(status || '').includes('Sudah') ? 2 : 1);

  const consolidated = [];
  const removedIds = [];

  groups.forEach((group) => {
    if (group.length === 1) {
      consolidated.push(group[0]);
      return;
    }

    // Pilih kontrak utama (prioritas sudah TTD PPK / nomor urut terkecil yang valid)
    const sorted = [...group].sort((a, b) => {
      const rankDiff = spkRank(b.status_spk) - spkRank(a.status_spk);
      if (rankDiff !== 0) return rankDiff;
      const seqA = Number(a.nomor_urut || 999999);
      const seqB = Number(b.nomor_urut || 999999);
      if (seqA !== seqB) return seqA - seqB;
      return String(a.id || '').localeCompare(String(b.id || ''));
    });

    const primary = sorted[0];
    const mergedTasks = [];
    const seenTaskKeys = new Set();

    group.forEach((item) => {
      if (item.id !== primary.id) removedIds.push(item.id);
      (item.daftar_tugas || []).forEach((t) => {
        const spjKey = String(t.source_spj_id || '').trim();
        const dedupKey = spjKey
          ? `spj:${spjKey}::${String(t.peran || '').trim()}::${String(t.uraian_tugas || '').trim().toLowerCase()}`
          : `manual:${String(t.uraian_tugas || '').trim().toLowerCase()}::${String(t.peran || '').trim()}::${String(t.jangka_waktu || '').trim()}::${Number(t.volume || 0)}::${Number(t.nilai_perjanjian || 0)}`;
        if (seenTaskKeys.has(dedupKey)) return;
        seenTaskKeys.add(dedupKey);
        mergedTasks.push(t);
      });
    });

    const bestSpk = [...group].sort((a, b) => spkRank(b.status_spk) - spkRank(a.status_spk))[0];
    const bestBast = [...group].sort((a, b) => bastRank(b.status_bast) - bastRank(a.status_bast))[0];
    const bestPay = [...group].sort((a, b) => payRank(b.status_bayar) - payRank(a.status_bayar))[0];
    const allSpjIds = [...new Set(group.flatMap(g => [g.spj_id, ...(g.spj_ids || [])]).filter(Boolean))];

    consolidated.push(
      normalizeContract(
        {
          ...primary,
          daftar_tugas: mergedTasks,
          spj_id: allSpjIds[0] || primary.spj_id || '',
          spj_ids: allSpjIds,
          status_spk: bestSpk?.status_spk || primary.status_spk,
          status_bast: bestBast?.status_bast || primary.status_bast,
          status_bayar: bestPay?.status_bayar || primary.status_bayar
        },
        master
      )
    );
  });

  return { consolidated, removedIds };
}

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

export function saveMitraList(list, pushCloud = true) {
  try {
    localStorage.setItem(STORAGE_KEYS.mitra, JSON.stringify(list));
  } catch (e) { }
  if (pushCloud && Array.isArray(list)) {
    syncMitraListCloud(list);
  }
}

export function loadMitraContracts() {
  const mitraMaster = loadMitraList();
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.contracts);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        const { consolidated, removedIds } = consolidateContractsByPersonMonth(parsed, mitraMaster);
        if (removedIds.length > 0) {
          try {
            localStorage.setItem(STORAGE_KEYS.contracts, JSON.stringify(consolidated));
          } catch (e) { }
        }
        return consolidated;
      }
    }
    const legacy = localStorage.getItem(STORAGE_KEYS.legacyContracts);
    if (legacy) {
      const parsedLegacy = JSON.parse(legacy);
      if (Array.isArray(parsedLegacy) && parsedLegacy.length > 0) {
        return consolidateContractsByPersonMonth(parsedLegacy, mitraMaster).consolidated;
      }
    }
  } catch (e) { }
  return consolidateContractsByPersonMonth(INITIAL_MITRA_CONTRACTS, mitraMaster).consolidated;
}

export function saveMitraContracts(list, pushCloud = true, explicitRemovedIds = []) {
  const mitraMaster = loadMitraList();
  const { consolidated, removedIds } = consolidateContractsByPersonMonth(list || [], mitraMaster);
  const allRemoved = [...new Set([...removedIds, ...(explicitRemovedIds || [])].filter(Boolean))];
  try {
    localStorage.setItem(STORAGE_KEYS.contracts, JSON.stringify(consolidated));
  } catch (e) { }
  if (pushCloud) {
    if (consolidated.length > 0) syncContractsCloud(consolidated);
    if (allRemoved.length > 0) deleteContractsBatchCloud(allRemoved);
  }
  return consolidated;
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

export function savePpkSchedules(list, pushCloud = true) {
  try {
    localStorage.setItem(STORAGE_KEYS.ppkSchedule, JSON.stringify(list));
  } catch (e) { }
  if (pushCloud && Array.isArray(list)) {
    syncSchedulesCloud(list);
  }
}

/**
 * Menghidrasi data Mitra, Kontrak SPK/BAST, Jadwal PPK & Pengaturan Penomoran dari Supabase.
 * Jika tabel Supabase sudah ada namun masih kosong (0 baris), dorong seed lokal sekali jalan.
 */
export async function hydrateMitraDomainFromCloud() {
  try {
    const cloud = await fetchMitraDomainCloud();
    if (!cloud) return false;

    if (cloud.mitraList.length > 0) {
      saveMitraList(cloud.mitraList, false);
    } else {
      const localM = loadMitraList();
      if (localM.length > 0) await syncMitraListCloud(localM);
    }

    if (cloud.contracts.length > 0) {
      const { consolidated, removedIds } = consolidateContractsByPersonMonth(cloud.contracts, loadMitraList());
      saveMitraContracts(consolidated, removedIds.length > 0, removedIds);
    } else {
      const localC = loadMitraContracts();
      if (localC.length > 0) await syncContractsCloud(localC);
    }

    if (cloud.schedules.length > 0) {
      savePpkSchedules(cloud.schedules, false);
    } else {
      const localS = loadPpkSchedules();
      if (localS.length > 0) await syncSchedulesCloud(localS);
    }

    if (cloud.spkConfig) {
      saveSpkNumberingConfig(cloud.spkConfig, false);
    } else {
      await upsertAppSettingCloud('spk_numbering_config', loadSpkNumberingConfig());
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('sigap-mitra-synced'));
    }
    return true;
  } catch (e) {
    return false;
  }
}

/**
 * Memperbarui satu kontrak secara spesifik (dipakai oleh PPK di Manajemen Mitra).
 */
export function updateContractById(contractId, updates) {
  const contracts = loadMitraContracts();
  const mitraMaster = loadMitraList();
  const updatedList = contracts.map(c => {
    if (c.id !== contractId) return c;
    return normalizeContract({ ...c, ...updates }, mitraMaster);
  });
  return saveMitraContracts(updatedList);
}

/**
 * Menerapkan penomoran urut resmi & tanggal SPK/BAST untuk seluruh kontrak di bulan tertentu oleh PPK.
 */
export function applyMonthlyNumbering(periodeBulan, startSeq = 1, tanggalSpk = '', tanggalBast = '') {
  const cfg = loadSpkNumberingConfig();
  const contracts = loadMitraContracts();
  let seqCursor = Math.max(1, Number(startSeq || 1));

  // Urutkan kontrak pada bulan terpilih berdasarkan nomor_urut atau nama mitra
  const targetIndices = contracts
    .map((c, idx) => ({ c, idx }))
    .filter(item => item.c.periode_bulan === periodeBulan)
    .sort((a, b) => (a.c.mitra_nama || '').localeCompare(b.c.mitra_nama || ''));

  targetIndices.forEach(({ idx }) => {
    const currentSeq = seqCursor++;
    contracts[idx] = {
      ...contracts[idx],
      nomor_urut: currentSeq,
      nomor_spk: formatSpkNumber(currentSeq, periodeBulan, cfg),
      nomor_bast: formatBastNumber(currentSeq, periodeBulan, cfg),
      ...(tanggalSpk ? { tanggal_spk: tanggalSpk } : {}),
      ...(tanggalBast ? { tanggal_bast: tanggalBast } : {})
    };
  });

  saveSpkNumberingConfig({
    ...cfg,
    next_seq_by_month: {
      ...(cfg.next_seq_by_month || {}),
      [periodeBulan]: seqCursor
    }
  });

  return saveMitraContracts(contracts);
}

/**
 * Menyinkronkan / menyegarkan Daftar Uraian Tugas SPK & BAST bulan berjalan dari Draft atau SPJ aktif.
 * Aturan konsolidasi: 1 Mitra dalam 1 Bulan = 1 Kontrak SPK & BAST yang memuat semua `daftar_tugas` dari SPJ/Draft terkait.
 */
export function syncMitraAssignmentsFromSpj(spjTx) {
  if (!spjTx?.id) return loadMitraContracts();
  const existing = loadMitraContracts();
  const mitraMaster = loadMitraList();
  const cfg = loadSpkNumberingConfig();

  const removedIds = [];
  // 1. Bersihkan entri tugas lama yang berasal dari spjTx.id agar mendukung mode Edit SPJ secara bersih
  let cleaned = existing
    .map(contract => {
      const remainingTasks = (contract.daftar_tugas || []).filter(t => t.source_spj_id !== spjTx.id);
      if (remainingTasks.length === 0) {
        // Jika kontrak memang murni dibuat otomatis dari SPJ ini, hapus kontrak kosongnya
        const hadOnlyThisSpj = (contract.daftar_tugas || []).length > 0 && (contract.daftar_tugas || []).every(t => t.source_spj_id === spjTx.id);
        if (hadOnlyThisSpj || contract.spj_id === spjTx.id) {
          removedIds.push(contract.id);
          return null;
        }
      }
      return { ...contract, daftar_tugas: remainingTasks };
    })
    .filter(Boolean);

  if (spjTx.status_dokumen === 'Dibatalkan') {
    return saveMitraContracts(cleaned, true, removedIds);
  }

  const petugasList = spjTx?.personel_kegiatan?.petugas_lapangan || [];
  const mitraPetugas = petugasList.filter(p => p.isMitra || p.tipe_petugas === 'Mitra' || Boolean(p.mitra_id));
  if (mitraPetugas.length === 0) {
    return saveMitraContracts(cleaned, true, removedIds);
  }

  const startDate = spjTx.tanggal_mulai_kegiatan || spjTx.tanggal_terima || new Date().toISOString().split('T')[0];
  const endDate = spjTx.tanggal_selesai_kegiatan || startDate;
  const periodeBulan = spjTx.periode_bulan || startDate.slice(0, 7);
  const roleDefault = spjTx.personel_kegiatan?.jenis_peran_petugas || 'PPL';
  const bebanAnggaran = spjTx.beban_anggaran || (spjTx.pok_account_id
    ? `054.01.GG.${spjTx.pok_account_id.replace(/-/g, '.').replace(/\.0$/, '')}`
    : `054.01.GG.2903.BMA.009.005.A.${spjTx.kode_akun || '521213'}`);

  const endOfMonthDate = (() => {
    const [yr, mo] = periodeBulan.split('-').map(Number);
    if (!yr || !mo) return endDate;
    const lastDay = new Date(yr, mo, 0).getDate();
    return `${periodeBulan}-${String(lastDay).padStart(2, '0')}`;
  })();

  let monthMaxSeq = Math.max(
    Number(cfg.next_seq_by_month?.[periodeBulan] || cfg.default_start_seq || 1),
    cleaned
      .filter(c => c.periode_bulan === periodeBulan)
      .reduce((mx, c) => Math.max(mx, Number(c.nomor_urut || 0) + 1), 1)
  );

  mitraPetugas.forEach((p, idx) => {
    const { matchedMitra: matchedProfile, personKey: targetPersonKey } = resolveMitraIdentity(p, mitraMaster);
    const mitraId = matchedProfile?.id || p.mitra_id || `mtr-${p.nama}`;
    const peranItem = p.peran_kegiatan || roleDefault || 'PPL';
    const prefixVerba = peranItem === 'PML' ? 'Pemeriksaan Lapangan' : 'Pencacahan';
    const baseJudul = spjTx.uraian_kegiatan || 'Kegiatan Statistik BPS Kabupaten Sambas';
    const defaultUraian = /^(Pencacahan|Pemeriksaan|Pengawasan)/i.test(baseJudul)
      ? baseJudul
      : `${prefixVerba} ${baseJudul}`;

    const vol = Number(p.volume || 1);
    const sat = p.satuan || 'Dokumen';
    const hrg = Number(p.harga_satuan || (Number(p.nominal_honor || 0) / Math.max(1, vol)));
    const nil = Number(p.nominal_honor || vol * hrg);

    const newTask = {
      id: `tgs-${spjTx.id}-${idx}-${Date.now()}`,
      source_spj_id: spjTx.id,
      uraian_tugas: p.uraian_tugas || defaultUraian,
      peran: peranItem,
      jangka_waktu: formatJangkaWaktuIndo(startDate, endDate),
      tanggal_mulai: startDate,
      tanggal_selesai: endDate,
      volume: vol,
      satuan: sat,
      harga_satuan: hrg,
      nilai_perjanjian: nil,
      beban_anggaran: bebanAnggaran,
      kode_akun: spjTx.kode_akun || '521213',
      pj_nama: spjTx.pj_nama || '-',
      tim_kerja: spjTx.tim_kerja || '-',
      keterangan: spjTx.status_dokumen === 'Draft' ? 'Sumber: Draft SPJ' : ''
    };

    const existingContractIdx = cleaned.findIndex(c => {
      if (c.periode_bulan !== periodeBulan) return false;
      const { personKey } = resolveMitraIdentity(c, mitraMaster);
      return personKey === targetPersonKey;
    });

    if (existingContractIdx >= 0) {
      const target = cleaned[existingContractIdx];
      cleaned[existingContractIdx] = {
        ...target,
        mitra_id: mitraId,
        daftar_tugas: [...(target.daftar_tugas || []), newTask]
      };
    } else {
      const seqNum = monthMaxSeq++;
      const statusBayar = spjTx.status_dokumen === 'Selesai'
        ? 'Sudah Ditransfer CMS'
        : spjTx.status_dokumen === 'Draft'
        ? 'Terjadwal (Draft SPJ)'
        : 'Dalam Proses SPJ';

      cleaned.unshift({
        id: `spk-${periodeBulan}-${mitraId}-${Date.now()}-${idx}`,
        periode_bulan: periodeBulan,
        nomor_urut: seqNum,
        nomor_spk: formatSpkNumber(seqNum, periodeBulan, cfg),
        nomor_bast: formatBastNumber(seqNum, periodeBulan, cfg),
        mitra_id: mitraId,
        mitra_nama: matchedProfile?.nama || p.nama || 'Mitra Statistik',
        sobat_id: matchedProfile?.sobat_id || p.sobat_id || '-',
        kecamatan: matchedProfile?.kecamatan || p.kecamatan || 'Sambas',
        pok_account_id: spjTx.pok_account_id || '',
        tim_kerja: spjTx.tim_kerja || '-',
        kode_akun: spjTx.kode_akun || '521213',
        pj_nama: spjTx.pj_nama || '-',
        pengawas_nama: cfg.ppk_nama || spjTx.pj_nama || '-',
        tanggal_mulai: startDate,
        tanggal_selesai: endDate,
        tanggal_spk: `${periodeBulan}-02`,
        tanggal_bast: endOfMonthDate,
        status_spk: spjTx.status_dokumen === 'Draft' ? 'Draf Pra-Kegiatan' : 'Aktif Berjalan',
        status_bast: 'Belum Serah Terima',
        status_bayar: statusBayar,
        spj_id: spjTx.id,
        daftar_tugas: [newTask]
      });
    }
  });

  saveSpkNumberingConfig({
    ...cfg,
    next_seq_by_month: {
      ...(cfg.next_seq_by_month || {}),
      [periodeBulan]: monthMaxSeq
    }
  });

  return saveMitraContracts(cleaned, true, removedIds);
}

export const resyncMitraAssignmentsFromSpj = syncMitraAssignmentsFromSpj;
