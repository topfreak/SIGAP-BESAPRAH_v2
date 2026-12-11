/**
 * SIGAP BESAPRAH - Dataset Resmi Lengkap RKK SAKTI & RPD BPS Kabupaten Sambas T.A. 2026
 * Satker: (428392) BADAN PUSAT STATISTIK KAB. SAMBAS
 * Total Akun Belanja: 223 akun (Januari - Desember 2026)
 * Total Pagu: Rp 15.154.593.000
 */

import INITIAL_POK_ACCOUNTS_DATA from './data/initialPokAccounts.json';

export const NAMA_BULAN = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export const NAMA_BULAN_SINGKAT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agt', 'Sep', 'Okt', 'Nov', 'Des'
];

export const INITIAL_RKK_METADATA = {
  tahun_anggaran: 2026,
  kemen_lemb: '(054) BADAN PUSAT STATISTIK',
  unit_org: '(01) Badan Pusat Statistik',
  satker_kode: '428392',
  satker_nama: 'BADAN PUSAT STATISTIK KAB. SAMBAS',
  lokasi: 'KAB. SAMBAS',
  kppn: 'KPPN.093-Singkawang',
  kpa_nama: 'SOLIKHIN',
  kpa_nip: '197908271999121001',
  sumber_import: 'RINCIAN KERTAS KERJA SATKER T.A. 2026 (223 Akun, 30 Nov 2026)',
  tanggal_import: '2026-12-11'
};

export const INITIAL_POK_ACCOUNTS = INITIAL_POK_ACCOUNTS_DATA;

/**
 * Helper pemetaan kategori Tim Kerja otomatis berdasarkan kode kegiatan SAKTI
 */
export function detectTimKerjaByKegiatan(kegiatanKode, text = '') {
  const k = String(kegiatanKode || '');
  const t = String(text || '').toLowerCase();

  if (k === '2886') return 'Umum';
  if (k === '2896' || k === '2898' || k === '2899') return 'Nerwilis';
  if (k === '2897' || k === '2900' || k === '2901') return 'IPDS';
  if (k === '2902' || k === '2903' || k === '2908') return 'Distribusi';
  if (k === '2904' || k === '2909' || k === '2910' || k === '8130' || k === '8131') return 'Produksi';
  if (k === '2905' || k === '2906' || k === '2907') return 'Sosial';

  if (t.includes('susenas') || t.includes('sakernas') || t.includes('podes') || t.includes('sosial')) return 'Sosial';
  if (t.includes('se2026') || t.includes('sensus ekonomi') || t.includes('harga') || t.includes('jasa') || t.includes('distribusi')) return 'Distribusi';
  if (t.includes('ksa') || t.includes('ubinan') || t.includes('pertanian') || t.includes('industri') || t.includes('produksi')) return 'Produksi';
  if (t.includes('neraca') || t.includes('pdrb') || t.includes('sklnp')) return 'Nerwilis';
  if (t.includes('infrastruktur') || t.includes('sektoral') || t.includes('diseminasi') || t.includes('big data')) return 'IPDS';

  return 'Umum';
}
