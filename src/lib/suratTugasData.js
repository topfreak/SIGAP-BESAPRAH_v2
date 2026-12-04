/**
 * SIGAP BESAPRAH - Dataset & Penyimpanan Bersama Surat Tugas
 * Menghubungkan halaman Manajemen Surat Tugas dengan Wizard Pengajuan SPJ Perjadin.
 */

import { readStorageJson, writeStorageJson } from './storageAdapter';

const ST_STORAGE_KEY = 'sigap_surat_tugas_v1';

export const INITIAL_SURAT_TUGAS = [
  {
    id: 'ST-01',
    nomor_st: 'B-042/6101/VS.300/2026',
    kegiatan: 'Supervisi Lapangan Pendataan Sakernas Februari',
    tujuan: 'Kecamatan Tebas & Jawai',
    petugas: 'Fauzan Azim, SST',
    tim_kerja: 'Sosial',
    kode_akun_saran: '524113',
    estimasi_biaya: 510000,
    tanggal_mulai: '2026-02-10',
    tanggal_selesai: '2026-02-12',
    status: 'Disetujui',
    statusColor: 'bg-emerald-100 text-emerald-800'
  },
  {
    id: 'ST-02',
    nomor_st: 'B-055/6101/VS.350/2026',
    kegiatan: 'Pemeriksaan Lapangan Listing Indeks Komstrat',
    tujuan: 'Kecamatan Paloh & Teluk Keramat',
    petugas: 'Firmansyah, S.Si',
    tim_kerja: 'Produksi',
    kode_akun_saran: '524113',
    estimasi_biaya: 680000,
    tanggal_mulai: '2026-03-01',
    tanggal_selesai: '2026-03-03',
    status: 'Disetujui',
    statusColor: 'bg-emerald-100 text-emerald-800'
  },
  {
    id: 'ST-03',
    nomor_st: 'B-088/6101/VS.400/2026',
    kegiatan: 'Pendataan Survei Harga Perdesaan (HD)',
    tujuan: 'Kecamatan Sambas & Sejangkung',
    petugas: 'Nuri Hayana, S.Si.',
    tim_kerja: 'Distribusi',
    kode_akun_saran: '524113',
    estimasi_biaya: 340000,
    tanggal_mulai: '2026-04-05',
    tanggal_selesai: '2026-04-06',
    status: 'Menunggu TTD KPA',
    statusColor: 'bg-amber-100 text-amber-900'
  },
  {
    id: 'ST-04',
    nomor_st: 'B-114/6101/VS.500/2026',
    kegiatan: 'Perjalanan Dinas Konsultasi & Rekonsiliasi PDRB ke BPS Provinsi Kalbar',
    tujuan: 'Kota Pontianak (BPS Provinsi Kalimantan Barat)',
    petugas: 'Dhimas Yuzi Pratama, S.ST',
    tim_kerja: 'Nerwilis',
    kode_akun_saran: '524111',
    estimasi_biaya: 3545000,
    tanggal_mulai: '2026-11-18',
    tanggal_selesai: '2026-11-20',
    status: 'Disetujui',
    statusColor: 'bg-emerald-100 text-emerald-800'
  }
];

export function loadSuratTugasList() {
  const saved = readStorageJson(ST_STORAGE_KEY, null);
  if (Array.isArray(saved) && saved.length > 0) return saved;
  return INITIAL_SURAT_TUGAS;
}

export function saveSuratTugasList(list) {
  return writeStorageJson(ST_STORAGE_KEY, list);
}
