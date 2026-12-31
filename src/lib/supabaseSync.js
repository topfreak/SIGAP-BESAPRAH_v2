/**
 * SIGAP BESAPRAH - Engine Sinkronisasi PostgreSQL & Storage Supabase
 * Hybrid Cloud-First + Cache Lokal Aman (tidak pernah menimpa cloud saat DB belum terhidrasi).
 */
import { supabase, isSupabaseConfigured } from './supabaseClient';
import { normalizeUserSecurity, stripUserSecrets } from './security';

const TABLE_NAMES = [
  'pegawai',
  'pengajuan_spj',
  'pok_metadata',
  'pok_accounts',
  'mitra_statistik',
  'kontrak_mitra',
  'jadwal_ppk',
  'notifikasi',
  'rekon_kekurangan',
  'app_settings'
];

// ======================== MAPPERS: JS <-> PostgreSQL ========================

export function userToRow(u) {
  const norm = normalizeUserSecurity(u);
  const id = norm.username ? `usr-${norm.username.toLowerCase()}` : `usr-${norm.nip_baru}`;
  return {
    id,
    nip_baru: norm.nip_baru || '',
    nip_lama: norm.nip_lama || '',
    username: String(norm.username || norm.nip_baru || id).toLowerCase(),
    password_hash: norm.passwordHash || '',
    nama: norm.nama || '-',
    pangkat_golongan: norm.pangkat_golongan || '',
    jabatan: norm.jabatan || '',
    status_pegawai: norm.status_pegawai || 'PNS',
    role: norm.role || 'pegawai',
    jabatan_keuangan: norm.jabatan_keuangan || '',
    tim_kerja: norm.tim_kerja || '',
    email: norm.email || '',
    has_account: Boolean(norm.has_account),
    status_akun: norm.status_akun || 'Aktif',
    updated_at: new Date().toISOString()
  };
}

export function rowToUser(row) {
  if (!row) return null;
  return {
    nip_baru: row.nip_baru || '',
    nip_lama: row.nip_lama || '',
    username: row.username,
    passwordHash: row.password_hash || '',
    nama: row.nama,
    pangkat_golongan: row.pangkat_golongan || '',
    jabatan: row.jabatan || '',
    status_pegawai: row.status_pegawai || 'PNS',
    role: row.role || 'pegawai',
    jabatan_keuangan: row.jabatan_keuangan || '',
    tim_kerja: row.tim_kerja || '',
    email: row.email || '',
    has_account: Boolean(row.has_account),
    status_akun: row.status_akun || 'Aktif',
    created_at: row.created_at
  };
}

export function txToRow(tx) {
  if (!tx?.id) return null;
  return {
    id: tx.id,
    no_pengajuan: tx.no_pengajuan || tx.id,
    no_spm_spp: tx.no_spm_spp || '',
    pok_account_id: tx.pok_account_id || '',
    pok_output_nama: tx.pok_output_nama || '',
    pok_item_deskripsi: tx.pok_item_deskripsi || '',
    beban_anggaran: tx.beban_anggaran || '',
    pok_hierarchy: tx.pok_hierarchy || null,
    kategori_belanja: tx.kategori_belanja || 'Honor',
    kode_akun: tx.kode_akun || '',
    sub_jenis: tx.sub_jenis || '',
    uraian_kegiatan: tx.uraian_kegiatan || '-',
    tim_kerja: tx.tim_kerja || '',
    pj_kegiatan_nip: tx.pj_kegiatan_nip || '',
    pj_nama: tx.pj_nama || '',
    pengaju_nip: tx.pengaju_nip || '',
    pengaju_nama: tx.pengaju_nama || '',
    mekanisme_ls_gup: tx.mekanisme_ls_gup || 'BELUM_DITENTUKAN',
    jumlah_pengeluaran: Number(tx.jumlah_pengeluaran || 0),
    jumlah_potongan: Number(tx.jumlah_potongan || 0),
    jumlah_pembayaran: Number(tx.jumlah_pembayaran || 0),
    status_dokumen: tx.status_dokumen || 'Draft',
    posisi_dokumen: tx.posisi_dokumen || tx.status_dokumen || 'Draft',
    meja_berkas: tx.meja_berkas || '',
    kelengkapan_dokumen: tx.kelengkapan_dokumen || 'BELUM LENGKAP',
    tanggal_terima: tx.tanggal_terima || '',
    tanggal_mulai_kegiatan: tx.tanggal_mulai_kegiatan || '',
    tanggal_selesai_kegiatan: tx.tanggal_selesai_kegiatan || '',
    periode_bulan: tx.periode_bulan || '',
    tanggal_proses: tx.tanggal_proses || '',
    tanggal_spm: tx.tanggal_spm || '',
    estimasi_cair_tanggal: tx.estimasi_cair_tanggal || '',
    jadwal_cair_label: tx.jadwal_cair_label || '',
    tanggal_sp2d: tx.tanggal_sp2d || '',
    sudah_sinkron_bos: Boolean(tx.sudah_sinkron_bos),
    tanggal_sinkron_bos: tx.tanggal_sinkron_bos || '',
    catatan_kekurangan: tx.catatan_kekurangan || '',
    review_ppk: tx.review_ppk || '',
    review_ppspm: tx.review_ppspm || '',
    review_bdh: tx.review_bdh || '',
    personel_kegiatan: tx.personel_kegiatan || {},
    uploaded_docs: tx.uploaded_docs || {},
    doc_verify_status: tx.doc_verify_status || {},
    logs: Array.isArray(tx.logs) ? tx.logs : [],
    non_petugas_volume: Number(tx.non_petugas_volume || 1),
    non_petugas_satuan: tx.non_petugas_satuan || 'Paket',
    non_petugas_harga_satuan: Number(tx.non_petugas_harga_satuan || 0),
    updated_at: new Date().toISOString()
  };
}

export function rowToTx(row) {
  if (!row) return null;
  return {
    id: row.id,
    no_pengajuan: row.no_pengajuan,
    no_spm_spp: row.no_spm_spp || '',
    pok_account_id: row.pok_account_id || '',
    pok_output_nama: row.pok_output_nama || '',
    pok_item_deskripsi: row.pok_item_deskripsi || '',
    beban_anggaran: row.beban_anggaran || '',
    pok_hierarchy: row.pok_hierarchy || null,
    kategori_belanja: row.kategori_belanja || 'Honor',
    kode_akun: row.kode_akun || '',
    sub_jenis: row.sub_jenis || '',
    uraian_kegiatan: row.uraian_kegiatan,
    tim_kerja: row.tim_kerja || '',
    pj_kegiatan_nip: row.pj_kegiatan_nip || '',
    pj_nama: row.pj_nama || '',
    pengaju_nip: row.pengaju_nip || '',
    pengaju_nama: row.pengaju_nama || '',
    mekanisme_ls_gup: row.mekanisme_ls_gup || 'BELUM_DITENTUKAN',
    jumlah_pengeluaran: Number(row.jumlah_pengeluaran || 0),
    jumlah_potongan: Number(row.jumlah_potongan || 0),
    jumlah_pembayaran: Number(row.jumlah_pembayaran || 0),
    status_dokumen: row.status_dokumen || 'Draft',
    posisi_dokumen: row.posisi_dokumen || row.status_dokumen,
    meja_berkas: row.meja_berkas || '',
    kelengkapan_dokumen: row.kelengkapan_dokumen || 'BELUM LENGKAP',
    tanggal_terima: row.tanggal_terima || '',
    tanggal_mulai_kegiatan: row.tanggal_mulai_kegiatan || '',
    tanggal_selesai_kegiatan: row.tanggal_selesai_kegiatan || '',
    periode_bulan: row.periode_bulan || '',
    tanggal_proses: row.tanggal_proses || '',
    tanggal_spm: row.tanggal_spm || '',
    estimasi_cair_tanggal: row.estimasi_cair_tanggal || '',
    jadwal_cair_label: row.jadwal_cair_label || '',
    tanggal_sp2d: row.tanggal_sp2d || '',
    sudah_sinkron_bos: Boolean(row.sudah_sinkron_bos),
    tanggal_sinkron_bos: row.tanggal_sinkron_bos || '',
    catatan_kekurangan: row.catatan_kekurangan || '',
    review_ppk: row.review_ppk || '',
    review_ppspm: row.review_ppspm || '',
    review_bdh: row.review_bdh || '',
    personel_kegiatan: row.personel_kegiatan || {},
    uploaded_docs: row.uploaded_docs || {},
    doc_verify_status: row.doc_verify_status || {},
    logs: Array.isArray(row.logs) ? row.logs : [],
    non_petugas_volume: Number(row.non_petugas_volume || 1),
    non_petugas_satuan: row.non_petugas_satuan || 'Paket',
    non_petugas_harga_satuan: Number(row.non_petugas_harga_satuan || 0),
    created_at: row.created_at,
    updated_at: row.updated_at
  };
}

export function pokAccountToRow(acc) {
  const {
    id, programKode, programNama, kegiatanKode, kegiatanNama, outputKode, outputNama,
    komponenKode, komponenNama, subKomponenKode, subKomponen, timKerja, kodeAkun, namaAkun,
    pagu, rpdBulanan, realisasiAwal, items, ...extra
  } = acc;
  return {
    id,
    program_kode: programKode || '054.01.GG',
    program_nama: programNama || '',
    kegiatan_kode: kegiatanKode || '',
    kegiatan_nama: kegiatanNama || '',
    output_kode: outputKode || '',
    output_nama: outputNama || '',
    komponen_kode: komponenKode || '',
    komponen_nama: komponenNama || '',
    sub_komponen_kode: subKomponenKode || 'A',
    sub_komponen: subKomponen || '',
    tim_kerja: timKerja || '',
    kode_akun: kodeAkun || '',
    nama_akun: namaAkun || '',
    pagu: Number(pagu || 0),
    rpd_bulanan: Array.isArray(rpdBulanan) ? rpdBulanan : [],
    realisasi_awal: Array.isArray(realisasiAwal) ? realisasiAwal : [],
    items: Array.isArray(items) ? items : [],
    extra: extra || {},
    updated_at: new Date().toISOString()
  };
}

export function rowToPokAccount(row) {
  if (!row) return null;
  return {
    ...(row.extra || {}),
    id: row.id,
    programKode: row.program_kode || '054.01.GG',
    programNama: row.program_nama || '',
    kegiatanKode: row.kegiatan_kode || '',
    kegiatanNama: row.kegiatan_nama || '',
    outputKode: row.output_kode || '',
    outputNama: row.output_nama || '',
    komponenKode: row.komponen_kode || '',
    komponenNama: row.komponen_nama || '',
    subKomponenKode: row.sub_komponen_kode || 'A',
    subKomponen: row.sub_komponen || '',
    timKerja: row.tim_kerja || '',
    kodeAkun: row.kode_akun || '',
    namaAkun: row.nama_akun || '',
    pagu: Number(row.pagu || 0),
    rpdBulanan: Array.isArray(row.rpd_bulanan) ? row.rpd_bulanan : new Array(12).fill(0),
    realisasiAwal: Array.isArray(row.realisasi_awal) ? row.realisasi_awal : new Array(12).fill(0),
    items: Array.isArray(row.items) ? row.items : []
  };
}

export function contractToRow(c) {
  return {
    id: c.id,
    periode_bulan: c.periode_bulan || '2026-02',
    nomor_urut: Number(c.nomor_urut || 1),
    nomor_spk: c.nomor_spk || '',
    nomor_bast: c.nomor_bast || '',
    mitra_id: c.mitra_id || '',
    mitra_nama: c.mitra_nama || '',
    sobat_id: c.sobat_id || '',
    kecamatan: c.kecamatan || '',
    pok_account_id: c.pok_account_id || '',
    kegiatan_nama: c.kegiatan_nama || '',
    tim_kerja: c.tim_kerja || '',
    kode_akun: c.kode_akun || '521213',
    pj_nama: c.pj_nama || '',
    pengawas_nama: c.pengawas_nama || '',
    peran: c.peran || 'PPL',
    target_volume: c.target_volume || '',
    tanggal_mulai: c.tanggal_mulai || '',
    tanggal_selesai: c.tanggal_selesai || '',
    tanggal_spk: c.tanggal_spk || '',
    tanggal_bast: c.tanggal_bast || '',
    honor_bruto: Number(c.honor_bruto || 0),
    pph_21: Number(c.pph_21 || 0),
    honor_netto: Number(c.honor_netto ?? c.honor_bruto ?? 0),
    status_spk: c.status_spk || 'Aktif Berjalan',
    status_bast: c.status_bast || 'Belum Serah Terima',
    status_bayar: c.status_bayar || 'Dalam Proses SPJ',
    spj_id: c.spj_id || '',
    spj_ids: Array.isArray(c.spj_ids) ? c.spj_ids : [],
    daftar_tugas: Array.isArray(c.daftar_tugas) ? c.daftar_tugas : [],
    updated_at: new Date().toISOString()
  };
}

export function rowToContract(row) {
  if (!row) return null;
  return {
    id: row.id,
    periode_bulan: row.periode_bulan,
    nomor_urut: Number(row.nomor_urut || 1),
    nomor_spk: row.nomor_spk,
    nomor_bast: row.nomor_bast,
    mitra_id: row.mitra_id,
    mitra_nama: row.mitra_nama,
    sobat_id: row.sobat_id,
    kecamatan: row.kecamatan,
    pok_account_id: row.pok_account_id,
    kegiatan_nama: row.kegiatan_nama,
    tim_kerja: row.tim_kerja,
    kode_akun: row.kode_akun,
    pj_nama: row.pj_nama,
    pengawas_nama: row.pengawas_nama,
    peran: row.peran,
    target_volume: row.target_volume,
    tanggal_mulai: row.tanggal_mulai,
    tanggal_selesai: row.tanggal_selesai,
    tanggal_spk: row.tanggal_spk,
    tanggal_bast: row.tanggal_bast,
    honor_bruto: Number(row.honor_bruto || 0),
    pph_21: Number(row.pph_21 || 0),
    honor_netto: Number(row.honor_netto || 0),
    status_spk: row.status_spk,
    status_bast: row.status_bast,
    status_bayar: row.status_bayar,
    spj_id: row.spj_id,
    spj_ids: Array.isArray(row.spj_ids) ? row.spj_ids : [],
    daftar_tugas: Array.isArray(row.daftar_tugas) ? row.daftar_tugas : []
  };
}

// ======================== SYNC OPERATIONS ========================

export async function checkSupabaseConnection() {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, configured: false, tables: [], missingTables: TABLE_NAMES, error: 'Env Supabase belum dikonfigurasi.' };
  }
  const results = [];
  const missingTables = [];
  for (const tbl of TABLE_NAMES) {
    try {
      // Gunakan GET limit(1) agar PostgREST mengembalikan JSON error (PGRST205) bila tabel belum ada
      const { count, error, status } = await supabase
        .from(tbl)
        .select('*', { count: 'exact' })
        .limit(1);
      if (error || (status && status >= 400)) {
        missingTables.push(tbl);
        results.push({ table: tbl, ok: false, error: error?.message || `HTTP ${status}` });
      } else {
        results.push({ table: tbl, ok: true, count: count ?? 0 });
      }
    } catch (e) {
      missingTables.push(tbl);
      results.push({ table: tbl, ok: false, error: e.message });
    }
  }
  let storageOk = false;
  try {
    const { data, error } = await supabase.storage.getBucket('spj-documents');
    if (!error && data) {
      storageOk = true;
    } else {
      // Fallback: sebagian publishable key tidak bisa memanggil getBucket(), coba list object
      const listRes = await supabase.storage.from('spj-documents').list('', { limit: 1 });
      storageOk = !listRes.error && Array.isArray(listRes.data) && missingTables.length === 0;
    }
  } catch (e) {
    storageOk = false;
  }

  return {
    ok: missingTables.length === 0,
    configured: true,
    tables: results,
    missingTables,
    storageOk
  };
}

export async function upsertUsersCloud(userList) {
  if (!isSupabaseConfigured || !supabase || !Array.isArray(userList) || userList.length === 0) {
    return { ok: true, skipped: true };
  }
  try {
    const rows = userList.map(userToRow);
    const { error, status } = await supabase.from('pegawai').upsert(rows, { onConflict: 'id' });
    if (error || (status && status >= 400)) {
      const msg = error?.message || `HTTP ${status}`;
      console.warn('[Supabase] upsertUsers error:', msg);
      return { ok: false, error: msg };
    }
    return { ok: true, count: rows.length };
  } catch (e) {
    console.warn('[Supabase] upsertUsers ex:', e.message);
    return { ok: false, error: e.message };
  }
}

export async function deleteUserCloud(userObj) {
  if (!isSupabaseConfigured || !supabase || !userObj) return;
  try {
    const id = userObj.username ? `usr-${userObj.username.toLowerCase()}` : `usr-${userObj.nip_baru}`;
    await supabase.from('pegawai').delete().eq('id', id);
  } catch (e) { }
}

export async function fetchUsersCloud() {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase.from('pegawai').select('*').order('created_at', { ascending: false });
    if (error || !Array.isArray(data)) return null;
    return data.map(rowToUser);
  } catch (e) {
    return null;
  }
}

export async function upsertTransactionCloud(tx) {
  if (!isSupabaseConfigured || !supabase || !tx) return { ok: false, error: 'Not configured' };
  try {
    const row = txToRow(tx);
    if (!row) return { ok: false, error: 'Invalid row' };
    const { error, status } = await supabase.from('pengajuan_spj').upsert(row, { onConflict: 'id' });
    if (error || (status && status >= 400)) {
      const msg = error?.message || `HTTP ${status}`;
      console.warn('[Supabase] upsertTransaction error:', msg);
      return { ok: false, error: msg };
    }
    return { ok: true };
  } catch (e) {
    console.warn('[Supabase] upsertTransaction ex:', e.message);
    return { ok: false, error: e.message };
  }
}

export async function upsertTransactionsBatchCloud(txList) {
  if (!isSupabaseConfigured || !supabase || !Array.isArray(txList) || txList.length === 0) {
    return { ok: true, skipped: true };
  }
  try {
    const rows = txList.map(txToRow).filter(Boolean);
    for (let i = 0; i < rows.length; i += 50) {
      const { error, status } = await supabase.from('pengajuan_spj').upsert(rows.slice(i, i + 50), { onConflict: 'id' });
      if (error || (status && status >= 400)) {
        const msg = error?.message || `HTTP ${status}`;
        console.warn('[Supabase] upsertTransactionsBatch error:', msg);
        return { ok: false, error: msg };
      }
    }
    return { ok: true, count: rows.length };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export async function fetchTransactionsCloud() {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase
      .from('pengajuan_spj')
      .select('*')
      .order('created_at', { ascending: false })
      .range(0, 4999);
    if (error || !Array.isArray(data)) return null;
    return data.map(rowToTx);
  } catch (e) {
    return null;
  }
}

export async function upsertPokMetadataCloud(metadata, rpdConfirmed = {}, bosCutoffDate = '') {
  if (!isSupabaseConfigured || !supabase) return { ok: false };
  try {
    const { error, status } = await supabase.from('pok_metadata').upsert({
      id: 'active',
      metadata: metadata || {},
      rpd_confirmed: rpdConfirmed || {},
      bos_cutoff_date: bosCutoffDate || '',
      updated_at: new Date().toISOString()
    }, { onConflict: 'id' });
    if (error || (status && status >= 400)) {
      const msg = error?.message || `HTTP ${status}`;
      console.warn('[Supabase] upsertPokMetadata error:', msg);
      return { ok: false, error: msg };
    }
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export async function upsertPokAccountsCloud(accounts, replaceAll = false) {
  if (!isSupabaseConfigured || !supabase || !Array.isArray(accounts)) return { ok: true, skipped: true };
  try {
    const rows = accounts.map(pokAccountToRow);
    if (replaceAll) {
      await supabase.from('pok_accounts').delete().neq('id', '__none__');
    }
    for (let i = 0; i < rows.length; i += 100) {
      const { error, status } = await supabase.from('pok_accounts').upsert(rows.slice(i, i + 100), { onConflict: 'id' });
      if (error || (status && status >= 400)) {
        const msg = error?.message || `HTTP ${status}`;
        console.warn('[Supabase] upsertPokAccounts error:', msg);
        return { ok: false, error: msg };
      }
    }
    return { ok: true, count: rows.length };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export async function fetchPokCloud() {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const [metaRes, accRes] = await Promise.all([
      supabase.from('pok_metadata').select('*').eq('id', 'active').maybeSingle(),
      supabase.from('pok_accounts').select('*').order('id', { ascending: true }).range(0, 1999)
    ]);
    if (accRes.error) return null;
    return {
      metadataRow: metaRes.data || null,
      accounts: Array.isArray(accRes.data) ? accRes.data.map(rowToPokAccount) : []
    };
  } catch (e) {
    return null;
  }
}

export async function syncMitraListCloud(list) {
  if (!isSupabaseConfigured || !supabase || !Array.isArray(list) || list.length === 0) return { ok: true, skipped: true };
  try {
    const rows = list.map(m => {
      const sobatId = String(m.sobat_id || m.id || '').trim();
      const pkId = sobatId || String(m.id || '').trim();
      return { ...m, id: pkId, sobat_id: sobatId || pkId, updated_at: new Date().toISOString() };
    });
    for (let i = 0; i < rows.length; i += 150) {
      const { error, status } = await supabase.from('mitra_statistik').upsert(rows.slice(i, i + 150), { onConflict: 'id' });
      if (error || (status && status >= 400)) return { ok: false, error: error?.message || `HTTP ${status}` };
    }
    return { ok: true, count: rows.length };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export async function deleteMitraCloud(id) {
  if (!isSupabaseConfigured || !supabase || !id) return;
  try {
    await supabase.from('mitra_statistik').delete().eq('id', id);
  } catch (e) { }
}

export async function syncContractsCloud(list) {
  if (!isSupabaseConfigured || !supabase || !Array.isArray(list)) return { ok: true, skipped: true };
  try {
    const rows = list.map(contractToRow);
    for (let i = 0; i < rows.length; i += 100) {
      const { error, status } = await supabase.from('kontrak_mitra').upsert(rows.slice(i, i + 100), { onConflict: 'id' });
      if (error || (status && status >= 400)) return { ok: false, error: error?.message || `HTTP ${status}` };
    }
    return { ok: true, count: rows.length };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export async function deleteContractCloud(id) {
  if (!isSupabaseConfigured || !supabase || !id) return;
  try {
    await supabase.from('kontrak_mitra').delete().eq('id', id);
  } catch (e) { }
}

export async function deleteContractsBatchCloud(ids = []) {
  if (!isSupabaseConfigured || !supabase || !Array.isArray(ids) || ids.length === 0) return;
  try {
    const cleanIds = ids.filter(Boolean);
    if (cleanIds.length === 0) return;
    await supabase.from('kontrak_mitra').delete().in('id', cleanIds);
  } catch (e) { }
}

export async function syncSchedulesCloud(list) {
  if (!isSupabaseConfigured || !supabase || !Array.isArray(list)) return { ok: true, skipped: true };
  try {
    const rows = list.map(s => ({ ...s, updated_at: new Date().toISOString() }));
    if (rows.length > 0) {
      const { error, status } = await supabase.from('jadwal_ppk').upsert(rows, { onConflict: 'id' });
      if (error || (status && status >= 400)) return { ok: false, error: error?.message || `HTTP ${status}` };
    }
    return { ok: true, count: rows.length };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export async function fetchMitraDomainCloud() {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const [mRes, cRes, sRes, cfgRes, sbmRes] = await Promise.all([
      supabase.from('mitra_statistik').select('*').range(0, 4999),
      supabase.from('kontrak_mitra').select('*').range(0, 4999),
      supabase.from('jadwal_ppk').select('*').range(0, 999),
      supabase.from('app_settings').select('value').eq('key', 'spk_numbering_config').maybeSingle(),
      supabase.from('app_settings').select('value').eq('key', 'sbm_honor_config').maybeSingle()
    ]);
    if (mRes.error || cRes.error) return null;
    return {
      mitraList: mRes.data || [],
      contracts: (cRes.data || []).map(rowToContract),
      schedules: sRes.data || [],
      spkConfig: cfgRes.data?.value || null,
      sbmConfig: sbmRes.data?.value || null
    };
  } catch (e) {
    return null;
  }
}

export async function upsertNotificationCloud(notif) {
  if (!isSupabaseConfigured || !supabase || !notif?.id) return;
  try {
    const row = {
      id: notif.id,
      title: notif.title,
      message: notif.message || '',
      type: notif.type || 'info',
      category: notif.category || 'disposisi',
      target_role: Array.isArray(notif.targetRole) ? notif.targetRole : ['all'],
      target_nip: Array.isArray(notif.targetNip) ? notif.targetNip : [],
      target_names: Array.isArray(notif.targetNames) ? notif.targetNames : [],
      transaction_id: notif.transactionId || null,
      no_spm: notif.no_spm || null,
      link: notif.link || '/pengajuan-spj',
      is_read: Boolean(notif.isRead),
      read_by: Array.isArray(notif.readBy) ? notif.readBy : [],
      timestamp: notif.timestamp || new Date().toISOString()
    };
    await supabase.from('notifikasi').upsert(row, { onConflict: 'id' });
  } catch (e) { }
}

export async function upsertNotificationsBatchCloud(list) {
  if (!isSupabaseConfigured || !supabase || !Array.isArray(list) || list.length === 0) return { ok: true, skipped: true };
  try {
    const rows = list.slice(0, 100).map(notif => ({
      id: notif.id,
      title: notif.title,
      message: notif.message || '',
      type: notif.type || 'info',
      category: notif.category || 'disposisi',
      target_role: Array.isArray(notif.targetRole) ? notif.targetRole : ['all'],
      target_nip: Array.isArray(notif.targetNip) ? notif.targetNip : [],
      target_names: Array.isArray(notif.targetNames) ? notif.targetNames : [],
      transaction_id: notif.transactionId || null,
      no_spm: notif.no_spm || null,
      link: notif.link || '/pengajuan-spj',
      is_read: Boolean(notif.isRead),
      read_by: Array.isArray(notif.readBy) ? notif.readBy : [],
      timestamp: notif.timestamp || new Date().toISOString()
    }));
    const { error, status } = await supabase.from('notifikasi').upsert(rows, { onConflict: 'id' });
    if (error || (status && status >= 400)) return { ok: false, error: error?.message || `HTTP ${status}` };
    return { ok: true, count: rows.length };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export async function fetchNotificationsCloud() {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase
      .from('notifikasi')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(100);
    if (error || !Array.isArray(data)) return null;
    return data.map(r => ({
      id: r.id,
      title: r.title,
      message: r.message,
      type: r.type,
      category: r.category,
      targetRole: r.target_role || ['all'],
      targetNip: r.target_nip || [],
      targetNames: r.target_names || [],
      transactionId: r.transaction_id,
      no_spm: r.no_spm,
      link: r.link,
      isRead: Boolean(r.is_read),
      readBy: r.read_by || [],
      timestamp: r.timestamp
    }));
  } catch (e) {
    return null;
  }
}

export async function upsertAppSettingCloud(key, value) {
  if (!isSupabaseConfigured || !supabase || !key) return { ok: false };
  try {
    const { error, status } = await supabase.from('app_settings').upsert({
      key,
      value: value ?? {},
      updated_at: new Date().toISOString()
    }, { onConflict: 'key' });
    if (error || (status && status >= 400)) return { ok: false, error: error?.message || `HTTP ${status}` };
    return { ok: true };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export async function fetchAppSettingCloud(key) {
  if (!isSupabaseConfigured || !supabase || !key) return null;
  try {
    const { data, error } = await supabase.from('app_settings').select('value').eq('key', key).maybeSingle();
    if (error) return null;
    return data?.value ?? null;
  } catch (e) {
    return null;
  }
}

export async function upsertRekonCloud(rekonList) {
  if (!isSupabaseConfigured || !supabase || !Array.isArray(rekonList) || rekonList.length === 0) return { ok: true, skipped: true };
  try {
    const rows = rekonList.map(r => ({
      id: String(r.id),
      raw_data: r,
      is_selesai: Boolean(r.is_selesai),
      status: r.status || 'Belum Lengkap',
      updated_at: new Date().toISOString()
    }));
    const { error, status } = await supabase.from('rekon_kekurangan').upsert(rows, { onConflict: 'id' });
    if (error || (status && status >= 400)) return { ok: false, error: error?.message || `HTTP ${status}` };
    return { ok: true, count: rows.length };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

export async function fetchRekonCloud() {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data, error } = await supabase.from('rekon_kekurangan').select('*');
    if (error || !Array.isArray(data)) return null;
    return data.map(r => ({ ...(r.raw_data || {}), id: r.id, is_selesai: r.is_selesai, status: r.status }));
  } catch (e) {
    return null;
  }
}

/**
 * Mengunggah seluruh snapshot data lokal ke Supabase dan melaporkan hasil riil per tabel.
 */
export async function pushFullSnapshotToSupabase({
  users = [],
  transactions = [],
  rekonList = [],
  pokMetadata = null,
  pokAccounts = [],
  rpdConfirmed = {},
  bosCutoffDate = '',
  mitraList = [],
  contracts = [],
  schedules = [],
  spkConfig = null,
  sbmConfig = null,
  holidays = null,
  sessionTimeoutMinutes = 30,
  notifications = []
}) {
  if (!isSupabaseConfigured || !supabase) {
    return { ok: false, message: 'Konfigurasi .env Supabase belum terbaca (restart server dev setelah membuat file .env).' };
  }
  const steps = [];
  try {
    if (users.length > 0) {
      const r = await upsertUsersCloud(users.map(stripUserSecrets).map((u, idx) => ({ ...u, passwordHash: users[idx]?.passwordHash || '' })));
      steps.push({ table: 'pegawai', ...r });
    }
    if (transactions.length > 0) {
      const r = await upsertTransactionsBatchCloud(transactions);
      steps.push({ table: 'pengajuan_spj', ...r });
    }
    if (rekonList.length > 0) {
      const r = await upsertRekonCloud(rekonList);
      steps.push({ table: 'rekon_kekurangan', ...r });
    }
    if (pokMetadata) {
      const r = await upsertPokMetadataCloud(pokMetadata, rpdConfirmed, bosCutoffDate);
      steps.push({ table: 'pok_metadata', ...r });
    }
    if (pokAccounts.length > 0) {
      const r = await upsertPokAccountsCloud(pokAccounts, false);
      steps.push({ table: 'pok_accounts', ...r });
    }
    if (mitraList.length > 0) {
      const r = await syncMitraListCloud(mitraList);
      steps.push({ table: 'mitra_statistik', ...r });
    }
    if (contracts.length > 0) {
      const r = await syncContractsCloud(contracts);
      steps.push({ table: 'kontrak_mitra', ...r });
    }
    if (schedules.length > 0) {
      const r = await syncSchedulesCloud(schedules);
      steps.push({ table: 'jadwal_ppk', ...r });
    }
    if (spkConfig) {
      const r = await upsertAppSettingCloud('spk_numbering_config', spkConfig);
      steps.push({ table: 'app_settings', ...r });
    }
    if (sbmConfig) {
      const r = await upsertAppSettingCloud('sbm_honor_config', sbmConfig);
      steps.push({ table: 'app_settings', ...r });
    }
    if (holidays) {
      await upsertAppSettingCloud('national_holidays', holidays);
    }
    await upsertAppSettingCloud('session_timeout_minutes', sessionTimeoutMinutes);
    if (notifications.length > 0) {
      const r = await upsertNotificationsBatchCloud(notifications);
      steps.push({ table: 'notifikasi', ...r });
    }

    const failed = steps.filter(s => !s.ok);
    if (failed.length > 0) {
      const isMissingSchema = failed.some(f => String(f.error || '').includes('Could not find the table') || String(f.error || '').includes('404'));
      return {
        ok: false,
        failedTables: failed,
        missingSchema: isMissingSchema,
        message: isMissingSchema
          ? `Gagal upload: ${failed.length} tabel belum dibuat di database Supabase (${failed[0].error}). Jalankan isi file supabase_schema.sql di SQL Editor Supabase terlebih dahulu!`
          : `Sebagian tabel gagal diunggah: ${failed.map(f => `${f.table} (${f.error})`).join(', ')}`
      };
    }

    return { ok: true, steps, message: 'Seluruh data SIGAP BESAPRAH berhasil diunggah dan tersimpan di database Supabase!' };
  } catch (e) {
    return { ok: false, message: 'Gagal sinkronisasi ke Supabase: ' + e.message };
  }
}
