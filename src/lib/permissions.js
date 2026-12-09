/**
 * SIGAP BESAPRAH - Wewenang Aksi Berdasarkan Posisi Meja Berkas & Jadwal Pencairan LS/GUP
 * Alur Standar Kedinasan:
 * PJ -> PPK -> Bendahara (Pilih LS/GUP) -> PPSPM (Terbitkan SPM) -> Pencairan (LS H+2 Hari Kerja / GUP Hari H) -> Arsip
 * BPS Kabupaten Sambas
 */

import { upsertAppSettingCloud } from './supabaseSync';

export const DESK_CONFIG = {
  Draft: {
    deskName: 'Meja PJ Kegiatan (Draf Pengajuan)',
    activeRole: 'pj_kegiatan',
    activeRoleLabel: 'Penanggung Jawab Kegiatan / Pengaju Draf',
    color: 'bg-slate-100 text-slate-800 border-slate-300'
  },
  'Di PPK': {
    deskName: 'Meja PPK (Peninjauan Komitmen & SPP)',
    activeRole: 'ppk',
    activeRoleLabel: 'Pejabat Pembuat Komitmen (PPK)',
    color: 'bg-purple-100 text-purple-900 border-purple-300'
  },
  'Di Bendahara': {
    deskName: 'Meja Bendahara (Pilih LS/GUP, Verifikasi Kuitansi & Pajak)',
    activeRole: 'bendahara',
    activeRoleLabel: 'Bendahara Pengeluaran',
    color: 'bg-amber-100 text-amber-900 border-amber-300'
  },
  'Di PPSPM': {
    deskName: 'Meja PPSPM (Pengujian Formal & Penerbitan SPM)',
    activeRole: 'ppspm',
    activeRoleLabel: 'Pejabat Penandatangan SPM (PPSPM)',
    color: 'bg-indigo-100 text-indigo-900 border-indigo-300'
  },
  'Menunggu Pencairan': {
    deskName: 'Meja Bendahara (Menunggu Pencairan Dana SPM)',
    activeRole: 'bendahara',
    activeRoleLabel: 'Bendahara Pengeluaran (Eksekusi Pencairan)',
    color: 'bg-cyan-100 text-cyan-900 border-cyan-300'
  },
  'Perlu Perbaikan': {
    deskName: 'Meja PJ Kegiatan (Revisi Dokumen Kekurangan)',
    activeRole: 'pj_kegiatan',
    activeRoleLabel: 'Penanggung Jawab Kegiatan / Pengaju',
    color: 'bg-rose-100 text-rose-900 border-rose-300'
  },
  Selesai: {
    deskName: 'Meja Arsip Keuangan (Lunas / SP2D Terbit)',
    activeRole: 'arsip',
    activeRoleLabel: 'Arsip Keuangan Selesai',
    color: 'bg-emerald-100 text-emerald-900 border-emerald-300'
  }
};

const HOLIDAY_STORAGE_KEY = 'sigap_national_holidays_v1';

export const DEFAULT_NATIONAL_HOLIDAYS = [
  // Hari Libur Nasional & Cuti Bersama Umum 2026-2027 (dapat ditambah di Pengaturan)
  '2026-01-01', '2026-01-16', '2026-02-17', '2026-03-19', '2026-03-20', '2026-03-21',
  '2026-04-03', '2026-05-01', '2026-05-14', '2026-05-27', '2026-05-31', '2026-06-01',
  '2026-06-16', '2026-08-17', '2026-08-25', '2026-12-25', '2026-12-31',
  '2027-01-01', '2027-01-05', '2027-02-06', '2027-03-10', '2027-03-11', '2027-03-26',
  '2027-05-01', '2027-05-06', '2027-05-17', '2027-06-01', '2027-08-17', '2027-12-25'
];

export function loadNationalHolidays() {
  try {
    if (typeof localStorage !== 'undefined') {
      const saved = localStorage.getItem(HOLIDAY_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    }
  } catch (e) { }
  return DEFAULT_NATIONAL_HOLIDAYS;
}

export function saveNationalHolidays(list) {
  try {
    const clean = Array.from(new Set((list || []).filter(Boolean))).sort();
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(HOLIDAY_STORAGE_KEY, JSON.stringify(clean));
    }
    upsertAppSettingCloud('national_holidays', clean);
  } catch (e) { }
}

/**
 * Tambah N hari kerja (melewati Sabtu, Minggu, dan Hari Libur Nasional) dari tanggal awal YYYY-MM-DD atau Date
 */
export function addWorkingDays(startDateInput, workingDays = 2, customHolidays = null) {
  const base = startDateInput ? new Date(startDateInput) : new Date();
  if (isNaN(base.getTime())) return new Date().toISOString().split('T')[0];

  const holidaySet = new Set(Array.isArray(customHolidays) ? customHolidays : loadNationalHolidays());
  const cursor = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  if (workingDays <= 0) {
    return formatDateISO(cursor);
  }

  let added = 0;
  while (added < workingDays) {
    cursor.setDate(cursor.getDate() + 1);
    const day = cursor.getDay(); // 0 = Minggu, 6 = Sabtu
    const iso = formatDateISO(cursor);
    if (day !== 0 && day !== 6 && !holidaySet.has(iso)) {
      added += 1;
    }
  }
  return formatDateISO(cursor);
}

export function formatDateISO(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatTanggalID(isoDate) {
  if (!isoDate) return '-';
  const parsed = new Date(isoDate);
  if (isNaN(parsed.getTime())) return isoDate;
  return parsed.toLocaleDateString('id-ID', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}

/**
 * Menghitung jadwal & aturan pencairan setelah SPM diterbitkan PPSPM:
 * - LS  : Pencairan dijadwalkan H+2 hari kerja setelah tanggal SPM diterbitkan
 * - GUP : Dapat langsung diproses cair pada Hari H saat PPSPM klik setuju (eksekusi Bendahara)
 */
export function computeDisbursementSchedule(mekanisme = 'LS', tanggalSpmInput = null) {
  const spmDate = tanggalSpmInput || formatDateISO(new Date());
  const normalizedMech = String(mekanisme || '').toUpperCase() === 'GUP' ? 'GUP' : 'LS';

  if (normalizedMech === 'GUP') {
    return {
      mekanisme: 'GUP',
      tanggalSpm: spmDate,
      estimasiCairTanggal: spmDate,
      hariKerjaOffset: 0,
      labelJadwal: 'Hari H (Langsung Siap Dicairkan Bendahara)',
      mejaText: 'Siap Dicairkan Bendahara (GUP Hari H)',
      keterangan: 'Mekanisme GUP: Dana siap dicairkan pada Hari H setelah persetujuan PPSPM sesuai eksekusi Bendahara.'
    };
  }

  const cairDate = addWorkingDays(spmDate, 2);
  return {
    mekanisme: 'LS',
    tanggalSpm: spmDate,
    estimasiCairTanggal: cairDate,
    hariKerjaOffset: 2,
    labelJadwal: `H+2 Hari Kerja (${formatTanggalID(cairDate)})`,
    mejaText: `Menunggu Pencairan LS (Jadwal H+2: ${formatTanggalID(cairDate)})`,
    keterangan: `Mekanisme LS: Pencairan KPPN dijadwalkan H+2 hari kerja setelah SPM diterbitkan (${formatTanggalID(cairDate)}).`
  };
}

/**
 * Evaluasi apakah pengguna berhak memberi aksi pada transaksi tertentu
 */
export function getDeskActionAuthority(currentUser, transaction) {
  if (!currentUser || !transaction) {
    return {
      canAct: false,
      deskName: 'Tidak Diketahui',
      reason: 'Sesi pengguna tidak aktif atau data berkas tidak ditemukan.',
      allowedActions: []
    };
  }

  const status = transaction.status_dokumen || 'Draft';
  const deskInfo = DESK_CONFIG[status] || DESK_CONFIG.Draft;
  const role = currentUser.role || 'pegawai';
  const isSuperadmin = role === 'superadmin';

  if (isSuperadmin) {
    return {
      canAct: true,
      isSuperadminOverride: true,
      deskName: deskInfo.deskName,
      activeRole: deskInfo.activeRole,
      activeRoleLabel: deskInfo.activeRoleLabel,
      reason: 'Anda memiliki akses penuh sebagai Administrator Sistem.',
      allowedActions: ['ALL']
    };
  }

  if (status === 'Selesai') {
    return {
      canAct: false,
      deskName: deskInfo.deskName,
      activeRole: deskInfo.activeRole,
      activeRoleLabel: deskInfo.activeRoleLabel,
      reason: 'Berkas telah selesai diproses (Dana Cair / SP2D Terbit) dan telah disimpan di Meja Arsip Keuangan secara permanen (Read-Only).',
      allowedActions: []
    };
  }

  switch (status) {
    case 'Draft': {
      const isOwner = currentUser.nip_baru === transaction.pj_kegiatan_nip ||
                      currentUser.nip_baru === transaction.pengaju_nip ||
                      role === 'pj_kegiatan';
      if (isOwner) {
        return {
          canAct: true,
          deskName: deskInfo.deskName,
          activeRole: 'pj_kegiatan',
          activeRoleLabel: 'PJ Kegiatan / Pengaju Draf',
          allowedActions: ['SUBMIT_TO_PPK', 'EDIT_DRAFT', 'DELETE_DRAFT']
        };
      }
      return {
        canAct: false,
        deskName: deskInfo.deskName,
        activeRole: 'pj_kegiatan',
        activeRoleLabel: 'PJ Kegiatan / Pengaju',
        reason: `Berkas masih berupa draf di Meja PJ Kegiatan (${transaction.pj_nama || 'Tim Pemohon'}). Hanya pembuat draf atau PJ Kegiatan yang dapat memproses dan mengajukan berkas ini.`
      };
    }

    case 'Di PPK': {
      if (role === 'ppk') {
        return {
          canAct: true,
          deskName: deskInfo.deskName,
          activeRole: 'ppk',
          activeRoleLabel: 'Pejabat Pembuat Komitmen (PPK)',
          allowedActions: ['APPROVE_PPK_TO_BENDAHARA', 'REQUEST_REVISION']
        };
      }
      return {
        canAct: false,
        deskName: deskInfo.deskName,
        activeRole: 'ppk',
        activeRoleLabel: 'Pejabat Pembuat Komitmen (PPK)',
        reason: `Berkas saat ini sedang ditinjau komitmennya di Meja PPK. Anda masuk sebagai ${currentUser.nama} (${role.toUpperCase()}).`
      };
    }

    case 'Di Bendahara': {
      if (role === 'bendahara') {
        return {
          canAct: true,
          deskName: deskInfo.deskName,
          activeRole: 'bendahara',
          activeRoleLabel: 'Bendahara Pengeluaran',
          allowedActions: ['SET_MECHANISM_LS_GUP', 'VERIFY_BENDAHARA_TO_PPSPM', 'RETURN_TO_PPK']
        };
      }
      return {
        canAct: false,
        deskName: deskInfo.deskName,
        activeRole: 'bendahara',
        activeRoleLabel: 'Bendahara Pengeluaran',
        reason: 'Berkas saat ini berada di Meja Bendahara untuk penentuan mekanisme pembayaran (LS/GUP), verifikasi kuitansi, dan perhitungan pajak.'
      };
    }

    case 'Di PPSPM': {
      if (role === 'ppspm' || role === 'kpa') {
        return {
          canAct: true,
          deskName: deskInfo.deskName,
          activeRole: 'ppspm',
          activeRoleLabel: 'Pejabat Penandatangan SPM (PPSPM)',
          allowedActions: ['APPROVE_PPSPM_TO_DISBURSEMENT', 'REJECT_TO_BENDAHARA']
        };
      }
      return {
        canAct: false,
        deskName: deskInfo.deskName,
        activeRole: 'ppspm',
        activeRoleLabel: 'Pejabat Penandatangan SPM (PPSPM)',
        reason: 'Berkas saat ini sedang dalam pengujian SPM di Meja PPSPM.'
      };
    }

    case 'Menunggu Pencairan': {
      if (role === 'bendahara') {
        return {
          canAct: true,
          deskName: deskInfo.deskName,
          activeRole: 'bendahara',
          activeRoleLabel: 'Bendahara Pengeluaran (Eksekusi Pencairan)',
          allowedActions: ['EXECUTE_DISBURSEMENT_TO_ARSIP', 'RETURN_TO_PPSPM']
        };
      }
      return {
        canAct: false,
        deskName: deskInfo.deskName,
        activeRole: 'bendahara',
        activeRoleLabel: 'Bendahara Pengeluaran',
        reason: `SPM sudah terbit dan berkas berada dalam antrean pencairan (${transaction.mekanisme_ls_gup || 'LS/GUP'}). Eksekusi pencairan / konfirmasi SP2D dilakukan di Meja Bendahara.`
      };
    }

    case 'Perlu Perbaikan': {
      const isOwner = currentUser.nip_baru === transaction.pj_kegiatan_nip ||
                      currentUser.nip_baru === transaction.pengaju_nip ||
                      role === 'pj_kegiatan';
      if (isOwner) {
        return {
          canAct: true,
          deskName: deskInfo.deskName,
          activeRole: 'pj_kegiatan',
          activeRoleLabel: 'PJ Kegiatan / Pengaju',
          allowedActions: ['RESUBMIT_TO_PPK', 'EDIT_ATTACHMENT']
        };
      }
      return {
        canAct: false,
        deskName: deskInfo.deskName,
        activeRole: 'pj_kegiatan',
        activeRoleLabel: 'PJ Kegiatan / Pengaju',
        reason: `Berkas dikembalikan ke Meja PJ Kegiatan (${transaction.pj_nama}) untuk perbaikan dokumen.`
      };
    }

    default:
      return {
        canAct: false,
        deskName: 'Status Tidak Dikenal',
        reason: 'Status dokumen tidak valid.'
      };
  }
}

export function canActOnTransaction(currentUser, transaction) {
  return getDeskActionAuthority(currentUser, transaction).canAct;
}
