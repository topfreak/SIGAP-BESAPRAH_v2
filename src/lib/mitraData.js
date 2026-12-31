/**
 * SIGAP BESAPRAH - Basis Data Terpusat Manajemen Mitra Statistik & Kontrak SPK/BAST
 * BPS Kabupaten Sambas (428392 / 6101)
 *
 * Model kontrak terkonsolidasi per (Mitra, Bulan):
 * 1 Mitra dalam 1 Bulan memiliki 1 dokumen SPK & 1 dokumen BAST yang menghimpun
 * seluruh baris "Daftar Uraian Tugas" dari Draft/SPJ bulan berjalan.
 */
import { calculateTaxes } from './taxEngine';
import INITIAL_MITRA_LIST_DATA from './data/initialMitraList.json';
import INITIAL_MITRA_CONTRACTS_DATA from './data/initialContracts.json';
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
  spkConfig: 'sigap_spk_numbering_config_v1',
  sbmConfig: 'sigap_sbm_honor_config_v1'
};

export const DEFAULT_SBM_CONFIG = {
  sbm_ppl: 3481000,               // Maksimal SBM Petugas Pendataan Lapangan (PPL) / bulan
  sbm_pml: 3481000,               // Maksimal SBM Petugas Pemeriksa Lapangan (PML) / bulan
  sbm_pengolahan: 3220000,        // Maksimal SBM Petugas Pengolahan / bulan
  maks_translok_per_kali: 170000, // Maksimal Transport Lokal per 1 kali perjalanan
  batas_honor_bulanan: 3481000    // Fallback kompatibilitas
};

export const NAMA_BULAN_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export const DEFAULT_SPK_NUMBERING_CONFIG = {
  ppk_nama: 'Dhimas Yuzi Alfarizzi, S.Tr.Stat.',
  ppk_nip: '200006272022011006',
  ppk_alamat: 'Jalan Pembangunan, Sambas',
  kode_spk: 'SPK.6101/KP.200',
  kode_bast: 'BAST.6101/KP.200',
  default_start_seq: 1,
  ppk_by_month: {}, // contoh: { '2026-01': { nama: 'Firmansyah, S.Si', nip: '198507042010031003' } }
  next_seq_by_month: {}
};

export const SATUAN_METADATA_LIST = [
  { value: 'Dokumen', label: 'Dokumen (DOK)', desc: 'Dokumen kuesioner / output honor' },
  { value: 'O-H', label: 'O-H (Orang Hari)', desc: 'Transport lokal / perjalanan dinas harian' },
  { value: 'O-K', label: 'O-K / OKali (Orang Kegiatan)', desc: 'Satuan honor/transport per kegiatan' },
  { value: 'O-P', label: 'O-P (Orang Paket / Perjalanan)', desc: 'Honor atau perjalanan paket kegiatan' },
  { value: 'O-B', label: 'O-B (Orang Bulan)', desc: 'Honorarium atau upah bulanan' },
  { value: 'OJP', label: 'OJP (Orang Jam Pelajaran)', desc: 'Honor pengajar / instruktur pelatihan' },
  { value: 'O-J', label: 'O-J (Orang Jam)', desc: 'Honor narasumber / moderator per jam' },
  { value: 'RUTA', label: 'RUTA (Rumah Tangga)', desc: 'Unit sampel survei rumah tangga' },
  { value: 'Segmen', label: 'Segmen (SGMN)', desc: 'Sampel kerangka area / blok KSA' },
  { value: 'Blok Sensus', label: 'Blok Sensus (BS)', desc: 'Wilayah tugas pencacahan / pemetaan' },
  { value: 'Responden', label: 'Responden (RESP)', desc: 'Unit responden wawancara/survei' },
  { value: 'Sampel', label: 'Sampel', desc: 'Unit sampel usaha / survei khusus' },
  { value: 'Perusahaan', label: 'Perusahaan', desc: 'Unit direktori / pencacahan perusahaan' },
  { value: 'Paket', label: 'Paket (PAKET)', desc: 'Pengadaan barang / meeting / jasa paket' },
  { value: 'Set', label: 'Set / Setel', desc: 'Kelengkapan ATK / seragam / perlengkapan' },
  { value: 'Unit', label: 'Unit / Buah (EA)', desc: 'Barang modal / peralatan / perangkat' },
  { value: 'Lembar', label: 'Lembar (LMBR)', desc: 'Cetakan / fotokopi / naskah dokumen' },
  { value: 'Bulan', label: 'Bulan (BLN)', desc: 'Langganan daya jasa / sewa bulanan' },
  { value: 'Tahun', label: 'Tahun (THN)', desc: 'Pemeliharaan / kontrak / langganan tahunan' },
  { value: 'Kali', label: 'Kali', desc: 'Frekuensi penyelenggaraan kegiatan / pengiriman' },
];

export const SATUAN_PEKERJAAN_OPTIONS = SATUAN_METADATA_LIST.map((s) => s.value);

export const INITIAL_MITRA_LIST = INITIAL_MITRA_LIST_DATA;

export const INITIAL_MITRA_CONTRACTS = INITIAL_MITRA_CONTRACTS_DATA;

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
      const parsed = JSON.parse(saved);
      return {
        ...DEFAULT_SPK_NUMBERING_CONFIG,
        ...parsed,
        ppk_by_month: { ...(DEFAULT_SPK_NUMBERING_CONFIG.ppk_by_month || {}), ...(parsed.ppk_by_month || {}) },
        next_seq_by_month: { ...(DEFAULT_SPK_NUMBERING_CONFIG.next_seq_by_month || {}), ...(parsed.next_seq_by_month || {}) }
      };
    }
  } catch (e) { }
  return { ...DEFAULT_SPK_NUMBERING_CONFIG };
}

export function saveSpkNumberingConfig(cfg, pushCloud = true) {
  const merged = {
    ...DEFAULT_SPK_NUMBERING_CONFIG,
    ...cfg,
    ppk_by_month: { ...(cfg?.ppk_by_month || {}) },
    next_seq_by_month: { ...(DEFAULT_SPK_NUMBERING_CONFIG.next_seq_by_month || {}), ...(cfg?.next_seq_by_month || {}) }
  };
  try {
    localStorage.setItem(STORAGE_KEYS.spkConfig, JSON.stringify(merged));
  } catch (e) { }
  if (pushCloud) {
    upsertAppSettingCloud('spk_numbering_config', merged);
  }
}

export function loadSbmConfig() {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.sbmConfig);
    if (saved) {
      const parsed = JSON.parse(saved);
      const ppl = Number(parsed?.sbm_ppl ?? parsed?.batas_honor_bulanan ?? DEFAULT_SBM_CONFIG.sbm_ppl);
      const pml = Number(parsed?.sbm_pml ?? parsed?.batas_honor_bulanan ?? DEFAULT_SBM_CONFIG.sbm_pml);
      const pengolahan = Number(parsed?.sbm_pengolahan ?? DEFAULT_SBM_CONFIG.sbm_pengolahan);
      const translok = Number(parsed?.maks_translok_per_kali ?? DEFAULT_SBM_CONFIG.maks_translok_per_kali);
      return {
        ...DEFAULT_SBM_CONFIG,
        ...parsed,
        sbm_ppl: (!isNaN(ppl) && ppl > 0) ? ppl : DEFAULT_SBM_CONFIG.sbm_ppl,
        sbm_pml: (!isNaN(pml) && pml > 0) ? pml : DEFAULT_SBM_CONFIG.sbm_pml,
        sbm_pengolahan: (!isNaN(pengolahan) && pengolahan > 0) ? pengolahan : DEFAULT_SBM_CONFIG.sbm_pengolahan,
        maks_translok_per_kali: (!isNaN(translok) && translok > 0) ? translok : DEFAULT_SBM_CONFIG.maks_translok_per_kali,
        batas_honor_bulanan: (!isNaN(ppl) && ppl > 0) ? ppl : DEFAULT_SBM_CONFIG.sbm_ppl
      };
    }
  } catch (e) { }
  return { ...DEFAULT_SBM_CONFIG };
}

export function saveSbmConfig(cfg, pushCloud = true) {
  const sbm_ppl = Math.max(0, Number(cfg?.sbm_ppl ?? cfg?.batas_honor_bulanan ?? DEFAULT_SBM_CONFIG.sbm_ppl) || DEFAULT_SBM_CONFIG.sbm_ppl);
  const sbm_pml = Math.max(0, Number(cfg?.sbm_pml ?? cfg?.batas_honor_bulanan ?? DEFAULT_SBM_CONFIG.sbm_pml) || DEFAULT_SBM_CONFIG.sbm_pml);
  const sbm_pengolahan = Math.max(0, Number(cfg?.sbm_pengolahan ?? DEFAULT_SBM_CONFIG.sbm_pengolahan) || DEFAULT_SBM_CONFIG.sbm_pengolahan);
  const maks_translok_per_kali = Math.max(0, Number(cfg?.maks_translok_per_kali ?? DEFAULT_SBM_CONFIG.maks_translok_per_kali) || DEFAULT_SBM_CONFIG.maks_translok_per_kali);
  const merged = {
    ...DEFAULT_SBM_CONFIG,
    ...cfg,
    sbm_ppl,
    sbm_pml,
    sbm_pengolahan,
    maks_translok_per_kali,
    batas_honor_bulanan: Math.max(sbm_ppl, sbm_pml)
  };
  try {
    localStorage.setItem(STORAGE_KEYS.sbmConfig, JSON.stringify(merged));
  } catch (e) { }
  if (pushCloud) {
    upsertAppSettingCloud('sbm_honor_config', merged);
  }
  return merged;
}

/**
 * Normalisasi peran tugas ke kategori SBM: 'PPL' | 'PML' | 'PENGOLAHAN'.
 */
export function normalizePeranSbm(peranRaw = '', uraian = '') {
  const roleStr = String(peranRaw || '').toUpperCase();
  const uraianStr = String(uraian || '').toUpperCase();
  if (/PENGOLAH|ENTRI|CODING|EDITING|OPERATOR/.test(roleStr)) return 'PENGOLAHAN';
  if (/PML|PEMERIKSA|PENGAWAS|SUPERVISOR/.test(roleStr)) return 'PML';
  if (/PENGOLAHAN DATA|ENTRI DATA|CODING\s*\/?\s*EDITING/.test(uraianStr)) return 'PENGOLAHAN';
  return 'PPL';
}

export function getSbmLimitByRole(role = 'PPL', sbmCfg = loadSbmConfig()) {
  const r = normalizePeranSbm(role);
  if (r === 'PENGOLAHAN') return Number(sbmCfg?.sbm_pengolahan || DEFAULT_SBM_CONFIG.sbm_pengolahan);
  if (r === 'PML') return Number(sbmCfg?.sbm_pml || DEFAULT_SBM_CONFIG.sbm_pml);
  return Number(sbmCfg?.sbm_ppl || DEFAULT_SBM_CONFIG.sbm_ppl);
}

/**
 * Evaluasi status batas SBM bulanan per orang berdasarkan rincian honor PPL, PML, dan Pengolahan.
 */
export function evaluateSbmHonorStatus({ totalPpl = 0, totalPml = 0, totalPengolahan = 0 } = {}, sbmCfg = loadSbmConfig()) {
  const limitPpl = Number(sbmCfg?.sbm_ppl || DEFAULT_SBM_CONFIG.sbm_ppl);
  const limitPml = Number(sbmCfg?.sbm_pml || DEFAULT_SBM_CONFIG.sbm_pml);
  const limitPengolahan = Number(sbmCfg?.sbm_pengolahan || DEFAULT_SBM_CONFIG.sbm_pengolahan);
  const limitLapangan = Math.max(limitPpl, limitPml);

  const totalLapangan = Number(totalPpl || 0) + Number(totalPml || 0);
  const totalOlah = Number(totalPengolahan || 0);
  const totalAll = totalLapangan + totalOlah;

  const hasLapangan = totalLapangan > 0;
  const appliedLimit = hasLapangan ? limitLapangan : limitPengolahan;
  const exceedsOverall = totalAll > appliedLimit;
  const exceedsPengolahan = totalOlah > limitPengolahan;
  const isOver = exceedsOverall || exceedsPengolahan;

  const effectiveLimit = (!exceedsOverall && exceedsPengolahan) ? limitPengolahan : appliedLimit;
  const effectiveTotal = (!exceedsOverall && exceedsPengolahan) ? totalOlah : totalAll;

  let roleLabel = 'PPL';
  if (totalOlah > 0 && !hasLapangan) roleLabel = 'Petugas Pengolahan';
  else if (totalPml > 0 && totalPpl === 0 && totalOlah === 0) roleLabel = 'PML';
  else if (hasLapangan && totalOlah > 0) roleLabel = 'Lapangan + Pengolahan';
  else if (totalPml > 0 && totalPpl > 0) roleLabel = 'PPL & PML';

  return {
    totalAll,
    totalPpl: Number(totalPpl || 0),
    totalPml: Number(totalPml || 0),
    totalPengolahan: totalOlah,
    appliedLimit: effectiveLimit,
    roleLabel,
    isOver,
    excess: isOver ? Math.max(0, effectiveTotal - effectiveLimit) : 0
  };
}

/**
 * Menghitung tarif translok per 1 kali perjalanan untuk pengecekan batas maksimal (default Rp 170.000/kali).
 */
export function getTranslokRatePerTrip(item = {}) {
  const vol = Math.max(1, Number(item.volume || 1));
  const hrg = Number(item.harga_satuan || 0);
  const tot = Number(item.nominal_honor != null ? item.nominal_honor : (item.jumlah != null ? item.jumlah : vol * hrg));
  const avg = vol > 0 ? tot / vol : tot;
  return Math.max(hrg, avg);
}

/**
 * Menentukan apakah sebuah SPJ atau item tugas termasuk Transportasi Lokal / Perjalanan Dinas (524xxx).
 * Translok TIDAK masuk ke SPK dan BAST, hanya Honor yang masuk ke SPK/BAST.
 */
export function isTranslokSpjOrTask(item = {}) {
  if (!item) return false;
  const kode = String(item.kode_akun || item.kodeAkun || '').trim();
  const kat = String(item.kategori_belanja || item.kategori || '').toLowerCase();
  const sub = String(item.sub_jenis || '').toLowerCase();
  return (
    kode.startsWith('524') ||
    kat === 'transport' ||
    /translok|transport\s*lokal|perjalanan\s*dinas/.test(sub)
  );
}

/**
 * Menentukan apakah sebuah SPJ/tugas berhak masuk SPK & BAST (khusus Honorarium, bukan Translok).
 */
export function isHonorEligibleForSpkBast(item = {}) {
  if (!item || isTranslokSpjOrTask(item)) return false;
  const kode = String(item.kode_akun || item.kodeAkun || '').trim();
  const kat = String(item.kategori_belanja || item.kategori || '').toLowerCase();
  const sub = String(item.sub_jenis || '').toLowerCase();
  return kode.startsWith('521') || kat === 'honor' || sub.includes('honor');
}

/**
 * Menghitung akumulasi Honorarium Bruto per orang pada suatu periode bulan (`YYYY-MM`).
 * Sesuai ketentuan, hanya Honorarium (5212xx/Honor) tanpa Translok yang dihitung ke batas SBM.
 */
export function computeMonthlyHonorByPerson({
  transactions = [],
  periodeBulan = '',
  excludeTxId = null,
  mitraMaster = []
} = {}) {
  const map = new Map();
  const targetPeriode = String(periodeBulan || '').slice(0, 7);
  if (!targetPeriode) return map;

  (transactions || []).forEach((tx) => {
    if (!tx || tx.id === excludeTxId || tx.status_dokumen === 'Dibatalkan') return;
    if (isTranslokSpjOrTask(tx)) return;
    if (!isHonorEligibleForSpkBast(tx)) return;

    const txPeriode = String(
      tx.periode_bulan ||
      tx.tanggal_mulai_kegiatan ||
      tx.tanggal_terima ||
      ''
    ).slice(0, 7);
    if (txPeriode !== targetPeriode) return;

    const list = tx.personel_kegiatan?.petugas_lapangan || [];
    list.forEach((p) => {
      const isMitra = Boolean(p.isMitra || p.tipe_petugas === 'Mitra' || p.mitra_id);
      const personKey = isMitra
        ? resolveMitraIdentity(p, mitraMaster).personKey
        : `peg:${String(p.nip || p.nama || '').trim().toLowerCase()}`;
      const honor = Number(
        p.nominal_honor != null
          ? p.nominal_honor
          : Number(p.volume || 0) * Number(p.harga_satuan || 0)
      );
      if (honor <= 0) return;

      const cur = map.get(personKey) || {
        personKey,
        nama: p.nama || '-',
        isMitra,
        total: 0,
        totalPpl: 0,
        totalPml: 0,
        totalPengolahan: 0,
        spjList: []
      };
      const peranNorm = normalizePeranSbm(
        p.peran_kegiatan || tx.personel_kegiatan?.jenis_peran_petugas,
        p.uraian_tugas || tx.uraian_kegiatan
      );
      cur.total += honor;
      if (peranNorm === 'PENGOLAHAN') cur.totalPengolahan += honor;
      else if (peranNorm === 'PML') cur.totalPml += honor;
      else cur.totalPpl += honor;
      cur.spjList.push({
        id: tx.id,
        no_pengajuan: tx.no_pengajuan || tx.no_spm_spp || tx.id,
        uraian: tx.uraian_kegiatan || '-',
        peran: peranNorm,
        nominal: honor
      });
      map.set(personKey, cur);
    });
  });

  return map;
}

/**
 * Menentukan Pejabat Pembuat Komitmen (PPK) untuk suatu periode bulan (`YYYY-MM`).
 * Prioritas: pemetaan `ppk_by_month[periode]` -> override kontrak -> PPK default/aktif.
 */
export function resolvePpkForPeriod(
  periodeBulan,
  cfg = loadSpkNumberingConfig(),
  fallbackUser = null,
  contractOverrideNama = ''
) {
  const monthKey = String(periodeBulan || '').slice(0, 7);
  const byMonthEntry = monthKey && cfg?.ppk_by_month ? cfg.ppk_by_month[monthKey] : null;
  if (byMonthEntry) {
    const nama = typeof byMonthEntry === 'string'
      ? byMonthEntry.trim()
      : String(byMonthEntry.nama || '').trim();
    const nip = typeof byMonthEntry === 'object'
      ? String(byMonthEntry.nip || '').trim()
      : '';
    if (nama) {
      return { nama, nip, source: 'monthly' };
    }
  }
  const cleanOverride = String(contractOverrideNama || '').trim();
  if (cleanOverride && cleanOverride !== '-') {
    return { nama: cleanOverride, nip: '', source: 'contract' };
  }
  return {
    nama: cfg?.ppk_nama || fallbackUser?.nama || 'Dhimas Yuzi Alfarizzi, S.Tr.Stat.',
    nip: cfg?.ppk_nip || fallbackUser?.nip_baru || '',
    source: 'default'
  };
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
  const { matchedMitra } = resolveMitraIdentity(c, mitraMaster);

  let daftarTugas = Array.isArray(c.daftar_tugas) && c.daftar_tugas.length > 0
    ? c.daftar_tugas.map((t, idx) => {
        const vol = t.volume != null ? Number(t.volume) : 1;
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
  // Prioritas ketat: cocokkan ID terlebih dahulu, lalu SOBAT ID, baru nama (menghindari bentrok mitra bernama sama)
  let matchedMitra = null;
  if (entity.mitra_id) {
    matchedMitra = mitraMaster.find(m => m.id === entity.mitra_id) || null;
  }
  if (!matchedMitra && cleanSobat && cleanSobat !== '-') {
    matchedMitra = mitraMaster.find(m => m.sobat_id === cleanSobat) || null;
  }
  if (!matchedMitra && normNama) {
    matchedMitra = mitraMaster.find(m => String(m.nama || '').trim().toLowerCase() === normNama) || null;
  }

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
  const removedTranslokIds = [];
  const normalizedList = (Array.isArray(list) ? list : [])
    .filter(Boolean)
    .map((raw) => {
      const c = normalizeContract(raw, master);
      // Translok (524xxx) tidak masuk ke SPK dan BAST: bersihkan tugas translok bila ada sisa data lama
      const honorTasks = (c.daftar_tugas || []).filter((t) => !isTranslokSpjOrTask(t));
      if (honorTasks.length === 0) {
        if (isTranslokSpjOrTask(c) || (c.daftar_tugas || []).some((t) => isTranslokSpjOrTask(t))) {
          if (c.id) removedTranslokIds.push(c.id);
          return null;
        }
        return c;
      }
      if (honorTasks.length !== (c.daftar_tugas || []).length) {
        return normalizeContract({ ...c, daftar_tugas: honorTasks, kode_akun: honorTasks[0]?.kode_akun || '521213' }, master);
      }
      return c;
    })
    .filter(Boolean);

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
  const removedIds = [...removedTranslokIds];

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
      // Cloud kosong = tidak ada kontrak aktif; pastikan cache lokal ikut bersih agar data lama tidak ter-upload ulang
      saveMitraContracts([], false);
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

    if (cloud.sbmConfig) {
      saveSbmConfig(cloud.sbmConfig, false);
    } else {
      await upsertAppSettingCloud('sbm_honor_config', loadSbmConfig());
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

  const resolvedPpk = resolvePpkForPeriod(periodeBulan, cfg);
  targetIndices.forEach(({ idx }) => {
    const currentSeq = seqCursor++;
    contracts[idx] = {
      ...contracts[idx],
      nomor_urut: currentSeq,
      nomor_spk: formatSpkNumber(currentSeq, periodeBulan, cfg),
      nomor_bast: formatBastNumber(currentSeq, periodeBulan, cfg),
      pengawas_nama: resolvedPpk.nama,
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

  if (spjTx.status_dokumen === 'Dibatalkan' || !isHonorEligibleForSpkBast(spjTx)) {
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
    const mitraId = matchedProfile?.id || p.sobat_id || p.mitra_id || `mtr-${p.nama}`;
    const peranItem = p.peran_kegiatan || roleDefault || 'PPL';
    const prefixVerba = peranItem === 'PML' ? 'Pemeriksaan Lapangan' : peranItem === 'PENGOLAHAN' ? 'Pengolahan Data' : 'Pencacahan';
    const baseJudul = spjTx.uraian_kegiatan || 'Kegiatan Statistik BPS Kabupaten Sambas';
    const defaultUraian = /^(Pencacahan|Pemeriksaan|Pengawasan)/i.test(baseJudul)
      ? baseJudul
      : `${prefixVerba} ${baseJudul}`;

    const vol = Number(p.volume || 1);
    const sat = p.satuan || 'Dokumen';
    const hrg = Number(p.harga_satuan || (Number(p.nominal_honor || 0) / Math.max(1, vol)));
    const nil = Number(p.nominal_honor != null ? p.nominal_honor : vol * hrg);
    const itemStart = p.tanggal_perjalanan || startDate;
    const itemEnd = p.tanggal_perjalanan_selesai || p.tanggal_perjalanan || endDate;

    const newTask = {
      id: `tgs-${spjTx.id}-${idx}-${Date.now()}`,
      source_spj_id: spjTx.id,
      uraian_tugas: p.uraian_tugas || defaultUraian,
      peran: peranItem,
      jangka_waktu: formatJangkaWaktuIndo(itemStart, itemEnd),
      tanggal_mulai: itemStart,
      tanggal_selesai: itemEnd,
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
        pengawas_nama: resolvePpkForPeriod(periodeBulan, cfg).nama || spjTx.pj_nama || '-',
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
