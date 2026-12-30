/**
 * Utilities for strict fiscal year (Tahun Anggaran) isolation across
 * SPJ transactions, POK/RPD budgets, SPK/BAST contracts, and PPK schedules.
 */

export const DEFAULT_FISCAL_YEARS = [2027, 2026];
export const DEFAULT_ACTIVE_YEAR = 2026;
export const FISCAL_YEAR_STORAGE_KEY = 'sigap_selected_tahun_anggaran_v1';
export const CUSTOM_FISCAL_YEARS_STORAGE_KEY = 'sigap_custom_fiscal_years_v1';

/**
 * Extract a 4-digit year (2000-2099) from numbers, ISO dates, YYYY-MM strings,
 * or freeform IDs/text (e.g. "2026-11", "2026-11-15", "SPJ-2027-001").
 */
export function extractYear(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value === 'number' && Number.isInteger(value) && value >= 2000 && value <= 2099) {
    return value;
  }
  const str = String(value).trim();
  if (!str) return null;

  // Match leading YYYY or YYYY-MM or YYYY-MM-DD first
  const leadingMatch = str.match(/^(20\d{2})(?:[-/]\d{1,2}(?:[-/]\d{1,2})?)?/);
  if (leadingMatch) {
    return Number(leadingMatch[1]);
  }

  // Fallback: match any 4-digit year token (2000..2099)
  const tokenMatch = str.match(/\b(20\d{2})\b/);
  if (tokenMatch) {
    return Number(tokenMatch[1]);
  }

  return null;
}

/**
 * Resolve fiscal year of an SPJ transaction.
 * Priority: explicit tahun_anggaran -> tanggal_mulai_kegiatan -> tanggal_selesai_kegiatan ->
 * periode_bulan -> tanggal_pengajuan -> tanggal_terima -> tanggal_sp2d -> tanggal_spm ->
 * tanggal_proses -> created_at -> nomor_urut/id -> fallbackYear.
 */
export function getTransactionYear(tx, fallbackYear = DEFAULT_ACTIVE_YEAR) {
  if (!tx || typeof tx !== 'object') return fallbackYear;
  return (
    extractYear(tx.tahun_anggaran) ||
    extractYear(tx.tanggal_mulai_kegiatan) ||
    extractYear(tx.tanggal_selesai_kegiatan) ||
    extractYear(tx.periode_bulan) ||
    extractYear(tx.tanggal_pengajuan) ||
    extractYear(tx.tanggal_terima) ||
    extractYear(tx.tanggal_sp2d) ||
    extractYear(tx.tanggal_spm) ||
    extractYear(tx.tanggal_proses) ||
    extractYear(tx.created_at) ||
    extractYear(tx.nomor_urut) ||
    extractYear(tx.id) ||
    fallbackYear
  );
}

/**
 * Resolve fiscal year of a Mitra SPK/BAST contract.
 */
export function getContractYear(contract, fallbackYear = DEFAULT_ACTIVE_YEAR) {
  if (!contract || typeof contract !== 'object') return fallbackYear;
  return (
    extractYear(contract.tahun_anggaran) ||
    extractYear(contract.periode_bulan) ||
    extractYear(contract.tanggal_spk) ||
    extractYear(contract.tanggal_mulai) ||
    extractYear(contract.tanggal_selesai) ||
    extractYear(contract.tanggal_bast) ||
    fallbackYear
  );
}

/**
 * Resolve fiscal year of a PPK monthly schedule entry.
 */
export function getScheduleYear(schedule, fallbackYear = DEFAULT_ACTIVE_YEAR) {
  if (!schedule || typeof schedule !== 'object') return fallbackYear;
  return (
    extractYear(schedule.tahun_anggaran) ||
    extractYear(schedule.periode_bulan) ||
    extractYear(schedule.tanggal) ||
    extractYear(schedule.tanggal_mulai) ||
    extractYear(schedule.tanggal_selesai) ||
    fallbackYear
  );
}

/**
 * Resolve fiscal year of a POK account record.
 * Legacy POK accounts imported before multi-year support default to 2026.
 */
export function getPokAccountYear(account, fallbackYear = DEFAULT_ACTIVE_YEAR) {
  if (!account || typeof account !== 'object') return fallbackYear;
  if (account.tahun_anggaran) {
    const parsed = extractYear(account.tahun_anggaran);
    if (parsed) return parsed;
  }
  const idMatch = String(account.id || '').match(/^(20\d{2})::/);
  if (idMatch) {
    return Number(idMatch[1]);
  }
  return fallbackYear;
}

/**
 * Collect sorted descending list of available fiscal years from defaults + stored records.
 */
export function collectAvailableYears({
  transactions = [],
  pokAccounts = [],
  pokMetadata = null,
  contracts = [],
  schedules = [],
  customYears = [],
  selectedYear = DEFAULT_ACTIVE_YEAR,
} = {}) {
  const yearSet = new Set(DEFAULT_FISCAL_YEARS);

  for (const cy of customYears || []) {
    const parsedCy = extractYear(cy);
    if (parsedCy) yearSet.add(parsedCy);
  }

  for (const tx of transactions || []) {
    const y = getTransactionYear(tx, null);
    if (y) yearSet.add(y);
  }
  for (const acc of pokAccounts || []) {
    const y = getPokAccountYear(acc, null);
    if (y) yearSet.add(y);
  }
  if (pokMetadata?.by_year && typeof pokMetadata.by_year === 'object') {
    for (const k of Object.keys(pokMetadata.by_year)) {
      const y = extractYear(k);
      if (y) yearSet.add(y);
    }
  }
  if (pokMetadata?.tahun_anggaran) {
    const y = extractYear(pokMetadata.tahun_anggaran);
    if (y) yearSet.add(y);
  }
  for (const c of contracts || []) {
    const y = getContractYear(c, null);
    if (y) yearSet.add(y);
  }
  for (const s of schedules || []) {
    const y = getScheduleYear(s, null);
    if (y) yearSet.add(y);
  }

  if (selectedYear) {
    const parsedSel = extractYear(selectedYear);
    if (parsedSel && parsedSel >= DEFAULT_ACTIVE_YEAR) {
      yearSet.add(parsedSel);
    }
  }

  return Array.from(yearSet).sort((a, b) => b - a);
}
