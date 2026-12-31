import React, { useState, useEffect } from 'react';
import {
  Settings,
  Database,
  CheckCircle2,
  CalendarOff,
  Download,
  UploadCloud,
  Plus,
  Trash2,
  RotateCcw,
  HardDrive,
  Clock,
  RefreshCw,
  Loader2,
  XCircle,
  Copy,
  AlertTriangle
} from 'lucide-react';
import supabaseSchemaSql from '../../supabase_schema.sql?raw';
import { useAuth } from '../context/AuthContext';
import { usePok } from '../context/PokContext';
import { useNotification } from '../context/NotificationContext';
import { getSupabaseConfig } from '../lib/supabaseClient';
import {
  checkSupabaseConnection,
  pushFullSnapshotToSupabase
} from '../lib/supabaseSync';
import {
  loadMitraList,
  loadMitraContracts,
  loadPpkSchedules,
  loadSpkNumberingConfig,
  loadSbmConfig,
  saveSbmConfig,
  DEFAULT_SBM_CONFIG
} from '../lib/mitraData';
import {
  loadNationalHolidays,
  saveNationalHolidays,
  DEFAULT_NATIONAL_HOLIDAYS
} from '../lib/permissions';

const BACKUP_STORAGE_KEYS = [
  'sigap_pok_metadata_v2',
  'sigap_pok_accounts_v2',
  'sigap_rpd_confirmed_v1',
  'sigap_bos_cutoff_v1',
  'sigap_transactions',
  'sigap_users_v9',
  'sigap_rekon',
  'sigap_mitra_master_v1',
  'sigap_mitra_contracts_v2',
  'sigap_mitra_contracts_v1',
  'sigap_ppk_schedule_v1',
  'sigap_spk_numbering_config_v1',
  'sigap_sbm_honor_config_v1',
  'sigap_national_holidays_v1',
  'sigap_session_timeout_mins'
];

export default function PengaturanPage() {
  const {
    currentUser,
    isSupabaseConfigured,
    cloudSyncedAt,
    refreshAuthFromCloud,
    pegawaiList,
    allTransactions,
    transactions,
    rekonList,
    sessionTimeoutMinutes,
    updateSessionTimeoutMinutes
  } = useAuth();
  const {
    metadata: pokMetadata,
    metadataStore,
    allPokAccounts,
    pokAccounts,
    rpdConfirmedMap,
    bosSyncCutoffDate,
    refreshPokFromCloud
  } = usePok();
  const { rawNotifications } = useNotification();
  const config = getSupabaseConfig();

  const [supabaseUrl, setSupabaseUrl] = useState(config.url || '');
  const [savedNotice, setSavedNotice] = useState('');
  const [diagResult, setDiagResult] = useState(null);
  const [cloudFeedback, setCloudFeedback] = useState(null); // { tone: 'success'|'error'|'warning', text }
  const [isCheckingCloud, setIsCheckingCloud] = useState(false);
  const [isPushingCloud, setIsPushingCloud] = useState(false);
  const [isPullingCloud, setIsPullingCloud] = useState(false);

  // State Hari Libur Nasional untuk Jadwal Cair LS H+2 Hari Kerja
  const [holidays, setHolidays] = useState(() => loadNationalHolidays());
  const [newHolidayDate, setNewHolidayDate] = useState('');

  // State Batas SBM Honorarium Bulanan (PPL/PML/Pengolahan) & Maksimal Translok per 1 Kali
  const [sbmForm, setSbmForm] = useState(() => loadSbmConfig());

  const handleSaveSbmLimit = (e) => {
    e.preventDefault();
    const saved = saveSbmConfig(sbmForm);
    setSbmForm(saved);
    setSavedNotice(
      `Batas SBM diperbarui (PPL Rp ${saved.sbm_ppl.toLocaleString('id-ID')}, PML Rp ${saved.sbm_pml.toLocaleString('id-ID')}, Pengolahan Rp ${saved.sbm_pengolahan.toLocaleString('id-ID')}, Maks Translok Rp ${saved.maks_translok_per_kali.toLocaleString('id-ID')}/kali).`
    );
    setTimeout(() => setSavedNotice(''), 4500);
  };

  const showToast = (msg) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(''), 4500);
  };

  const handleSave = (e) => {
    e.preventDefault();
    showToast('Pengaturan konfigurasi berhasil disimpan.');
  };

  const handleTestSupabase = async () => {
    setIsCheckingCloud(true);
    try {
      const res = await checkSupabaseConnection();
      setDiagResult(res);
      if (res.ok) {
        setCloudFeedback({ tone: 'success', text: 'Koneksi Supabase berhasil dan seluruh 10 tabel skema v2 siap digunakan!' });
      } else if (!res.configured) {
        setCloudFeedback({ tone: 'error', text: 'Variabel .env Supabase belum terbaca. Jika baru membuat .env, restart terminal Vite (npm run dev).' });
      } else {
        setCloudFeedback({
          tone: 'error',
          text: `Terhubung ke Supabase, namun ${res.missingTables.length} tabel belum dibuat. Jalankan skrip supabase_schema.sql di menu SQL Editor Dashboard Supabase Anda.`
        });
      }
      return res;
    } finally {
      setIsCheckingCloud(false);
    }
  };

  useEffect(() => {
    if (isSupabaseConfigured) {
      handleTestSupabase();
    }
  }, [isSupabaseConfigured]);

  const handleCopySqlSchema = async () => {
    try {
      await navigator.clipboard.writeText(supabaseSchemaSql);
      setCloudFeedback({
        tone: 'success',
        text: 'Skrip lengkap supabase_schema.sql berhasil disalin ke clipboard! Buka Dashboard Supabase → SQL Editor → Paste → klik Run.'
      });
    } catch (err) {
      setCloudFeedback({
        tone: 'warning',
        text: 'Gagal menyalin otomatis dari browser. Silakan buka file d:\\bps\\v2\\supabase_schema.sql lalu salin seluruh isinya.'
      });
    }
  };

  const handlePushSnapshotToSupabase = async () => {
    setIsPushingCloud(true);
    try {
      const res = await pushFullSnapshotToSupabase({
        users: pegawaiList,
        transactions: allTransactions || transactions,
        rekonList,
        pokMetadata: metadataStore || pokMetadata,
        pokAccounts: allPokAccounts || pokAccounts,
        rpdConfirmed: rpdConfirmedMap,
        bosCutoffDate: bosSyncCutoffDate,
        mitraList: loadMitraList(),
        contracts: loadMitraContracts(),
        schedules: loadPpkSchedules(),
        spkConfig: loadSpkNumberingConfig(),
        sbmConfig: loadSbmConfig(),
        holidays: loadNationalHolidays(),
        sessionTimeoutMinutes,
        notifications: rawNotifications
      });
      setCloudFeedback({ tone: res.ok ? 'success' : 'error', text: res.message });
      showToast(res.message);
      const checkRes = await checkSupabaseConnection();
      setDiagResult(checkRes);
    } finally {
      setIsPushingCloud(false);
    }
  };

  const handlePullFromSupabase = async () => {
    setIsPullingCloud(true);
    try {
      const [aOk, pOk] = await Promise.all([
        refreshAuthFromCloud?.(),
        refreshPokFromCloud?.()
      ]);
      if (aOk || pOk) {
        setCloudFeedback({ tone: 'success', text: 'Data terbaru dari database Supabase berhasil ditarik ke perangkat ini!' });
      } else {
        setCloudFeedback({ tone: 'error', text: 'Gagal menarik data Supabase. Pastikan skema SQL sudah dijalankan di Dashboard Supabase.' });
      }
      const checkRes = await checkSupabaseConnection();
      setDiagResult(checkRes);
    } finally {
      setIsPullingCloud(false);
    }
  };

  const handleAddHoliday = (e) => {
    e.preventDefault();
    if (!newHolidayDate) return;
    if (holidays.includes(newHolidayDate)) {
      showToast(`Tanggal ${newHolidayDate} sudah tercatat di daftar hari libur.`);
      return;
    }
    const updated = [...holidays, newHolidayDate].sort();
    setHolidays(updated);
    saveNationalHolidays(updated);
    setNewHolidayDate('');
    showToast(`Hari libur nasional ${newHolidayDate} berhasil ditambahkan (otomatis dilewati hitungan LS H+2).`);
  };

  const handleRemoveHoliday = (dateStr) => {
    const updated = holidays.filter(d => d !== dateStr);
    setHolidays(updated);
    saveNationalHolidays(updated);
    showToast(`Tanggal ${dateStr} dihapus dari daftar hari libur nasional.`);
  };

  const handleResetHolidays = () => {
    setHolidays(DEFAULT_NATIONAL_HOLIDAYS);
    saveNationalHolidays(DEFAULT_NATIONAL_HOLIDAYS);
    showToast('Daftar Hari Libur Nasional dikembalikan ke kalender default 2026–2027.');
  };

  // Backup Snapshot JSON seluruh data lokal
  const handleExportBackupJson = () => {
    const snapshotData = {};
    BACKUP_STORAGE_KEYS.forEach(k => {
      try {
        const val = localStorage.getItem(k);
        if (val !== null) snapshotData[k] = val;
      } catch (e) { }
    });

    const payload = {
      app: 'SIGAP BESAPRAH BPS Kab. Sambas',
      exportedAt: new Date().toISOString(),
      exportedBy: currentUser?.nama || 'Superadmin',
      keysCount: Object.keys(snapshotData).length,
      data: snapshotData
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Backup_SIGAP_BESAPRAH_${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`Backup JSON berhasil diunduh (${payload.keysCount} grup data sistem).`);
  };

  // Restore Snapshot JSON
  const handleRestoreBackupJson = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed.data !== 'object') {
        alert('Format file backup JSON tidak valid.');
        return;
      }
      if (!window.confirm('Restore backup akan menimpa data lokal saat ini (RPD, SPJ, Mitra, Kontrak SPK/BAST, Akun). Lanjutkan?')) {
        return;
      }
      Object.entries(parsed.data).forEach(([key, value]) => {
        if (BACKUP_STORAGE_KEYS.includes(key) && typeof value === 'string') {
          localStorage.setItem(key, value);
        }
      });
      alert('Data backup berhasil dipulihkan! Halaman akan dimuat ulang agar seluruh modul tersinkron.');
      window.location.reload();
    } catch (err) {
      alert('Gagal membaca file backup JSON: ' + err.message);
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
          <Settings className="w-7 h-7 text-purple-700" />
          <span>Pengaturan Sistem, Kalender Libur & Backup</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Manajemen database, hari libur nasional untuk perhitungan LS H+2, serta backup & restore data lokal BPS Kabupaten Sambas
        </p>
      </div>

      {savedNotice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {/* 0. Pengaturan Keamanan Sesi & Auto-Logout (Session Timeout) */}
      <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-purple-50 pb-3">
          <div className="flex items-center gap-2.5">
            <Clock className="w-5 h-5 text-purple-700" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Keamanan Sesi Login (Session Timeout)</h2>
              <p className="text-[11px] text-slate-500">Keluar otomatis jika akun ditinggal tanpa aktivitas untuk melindungi data keuangan pejabat (plus batas sesi maksimal 12 jam)</p>
            </div>
          </div>
          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold self-start sm:self-auto ${
            sessionTimeoutMinutes > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
          }`}>
            {sessionTimeoutMinutes > 0 ? `Aktif (${sessionTimeoutMinutes} Menit)` : 'Idle Timeout Nonaktif'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {[
            { val: 15, label: '15 Menit (Ketat — ala SAKTI)' },
            { val: 30, label: '30 Menit (Standar Rekomendasi)' },
            { val: 60, label: '60 Menit (Longgar)' },
            { val: 0, label: 'Nonaktifkan Idle Timeout' }
          ].map(opt => (
            <button
              key={opt.val}
              type="button"
              onClick={() => {
                updateSessionTimeoutMinutes(opt.val);
                showToast(
                  opt.val > 0
                    ? `Session timeout diatur ke ${opt.val} menit tanpa aktivitas (peringatan popup muncul 60 detik sebelum keluar).`
                    : 'Idle session timeout dinonaktifkan sementara (batas maksimal sesi 12 jam tetap aktif).'
                );
              }}
              className={`px-3.5 py-2 rounded-xl font-bold border transition ${
                sessionTimeoutMinutes === opt.val
                  ? 'bg-purple-800 text-white border-purple-900 shadow-xs'
                  : 'bg-purple-50/50 text-purple-900 border-purple-200 hover:bg-purple-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. Backup & Restore Data Sistem JSON */}
      <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-purple-50 pb-3">
          <div className="flex items-center gap-2.5">
            <HardDrive className="w-5 h-5 text-purple-700" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Backup & Restore Snapshot Data Lokal (.json)</h2>
              <p className="text-[11px] text-slate-500">Amankan seluruh data POK/RPD, SPJ, Mitra Statistik, SPK/BAST, dan Jadwal PPK sebelum pindah perangkat atau server kantor</p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportBackupJson}
            className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md transition flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>Download Backup Data (.json)</span>
          </button>

          <label className="px-5 py-2.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-950 font-bold text-xs border border-purple-200 transition flex items-center gap-2 cursor-pointer">
            <UploadCloud className="w-4 h-4 text-purple-700" />
            <span>Restore dari File Backup (.json)</span>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleRestoreBackupJson}
            />
          </label>
        </div>
      </div>

      {/* 2. Kalender Hari Libur Nasional (untuk Hitungan LS H+2 Hari Kerja) */}
      <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-purple-50 pb-3">
          <div className="flex items-center gap-2.5">
            <CalendarOff className="w-5 h-5 text-purple-700" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">Hari Libur Nasional & Cuti Bersama (Hitungan LS H+2 Hari Kerja)</h2>
              <p className="text-[11px] text-slate-500">Tanggal di bawah ini otomatis dilewati (bersama Sabtu & Minggu) saat menghitung jadwal cair mekanisme LS</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleResetHolidays}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 self-start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default</span>
          </button>
        </div>

        <form onSubmit={handleAddHoliday} className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            value={newHolidayDate}
            onChange={(e) => setNewHolidayDate(e.target.value)}
            required
            className="px-3.5 py-2 bg-purple-50/40 border border-purple-200 rounded-xl font-mono text-xs"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs flex items-center gap-1.5"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Tambah Tanggal Merah</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto pt-1">
          {holidays.map(d => (
            <span
              key={d}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-900 font-mono text-[11px] font-bold"
            >
              <span>{d}</span>
              <button
                type="button"
                onClick={() => handleRemoveHoliday(d)}
                className="text-rose-500 hover:text-rose-800"
                title="Hapus tanggal libur"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      </div>

      {/* 2B. Batas SBM Honorarium Bulanan & Maksimal Translok */}
      <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-purple-50 pb-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Batas SBM Honorarium Bulanan &amp; Maksimal Translok</h2>
            <p className="text-[11px] text-slate-500">
              Peringatan otomatis muncul bila total honorarium 1 orang/bulan (tanpa Translok) melebihi SBM per jenis petugas atau tarif Translok 1 kali perjalanan melebihi batas maksimal.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const saved = saveSbmConfig({ ...DEFAULT_SBM_CONFIG });
              setSbmForm(saved);
              setSavedNotice('Batas SBM dikembalikan ke standar default (PPL/PML Rp 3.481.000, Pengolahan Rp 3.220.000, Translok Rp 170.000/kali).');
              setTimeout(() => setSavedNotice(''), 4000);
            }}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-bold flex items-center gap-1 self-start"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Default SBM</span>
          </button>
        </div>

        <form onSubmit={handleSaveSbmLimit} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-3 rounded-2xl bg-purple-50/40 border border-purple-200">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Petugas Pendataan Lapangan (PPL)</label>
              <input
                type="number"
                min="0"
                step="1000"
                value={sbmForm.sbm_ppl}
                onChange={(e) => setSbmForm((p) => ({ ...p, sbm_ppl: Number(e.target.value) }))}
                required
                className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-mono text-xs font-extrabold text-purple-950"
              />
              <span className="text-[10px] text-slate-500 mt-1 block">Per orang / bulan (Default: Rp 3.481.000)</span>
            </div>

            <div className="p-3 rounded-2xl bg-purple-50/40 border border-purple-200">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Petugas Pemeriksa Lapangan (PML)</label>
              <input
                type="number"
                min="0"
                step="1000"
                value={sbmForm.sbm_pml}
                onChange={(e) => setSbmForm((p) => ({ ...p, sbm_pml: Number(e.target.value) }))}
                required
                className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-mono text-xs font-extrabold text-purple-950"
              />
              <span className="text-[10px] text-slate-500 mt-1 block">Per orang / bulan (Default: Rp 3.481.000)</span>
            </div>

            <div className="p-3 rounded-2xl bg-purple-50/40 border border-purple-200">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Petugas Pengolahan</label>
              <input
                type="number"
                min="0"
                step="1000"
                value={sbmForm.sbm_pengolahan}
                onChange={(e) => setSbmForm((p) => ({ ...p, sbm_pengolahan: Number(e.target.value) }))}
                required
                className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-mono text-xs font-extrabold text-purple-950"
              />
              <span className="text-[10px] text-slate-500 mt-1 block">Per orang / bulan (Default: Rp 3.220.000)</span>
            </div>

            <div className="p-3 rounded-2xl bg-cyan-50/50 border border-cyan-200">
              <label className="block text-[11px] font-bold text-cyan-950 mb-1">Maksimal Translok (1 Kali)</label>
              <input
                type="number"
                min="0"
                step="1000"
                value={sbmForm.maks_translok_per_kali}
                onChange={(e) => setSbmForm((p) => ({ ...p, maks_translok_per_kali: Number(e.target.value) }))}
                required
                className="w-full px-3 py-2 bg-white border border-cyan-300 rounded-xl font-mono text-xs font-extrabold text-cyan-950"
              />
              <span className="text-[10px] text-cyan-800 mt-1 block">Per 1 kali perjalanan (Default: Rp 170.000)</span>
            </div>
          </div>

          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs"
          >
            Simpan Pengaturan SBM
          </button>
        </form>
      </div>

      {/* 3. Status Koneksi Supabase / Database Kantor */}
      <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-purple-50 pb-3">
          <div className="flex items-center gap-2.5">
            <Database className="w-5 h-5 text-purple-700" />
            <h2 className="text-sm font-bold text-slate-900">Status Koneksi Database & Cloud Sync</h2>
          </div>
          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
            isSupabaseConfigured
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-purple-100 text-purple-800'
          }`}>
            {isSupabaseConfigured ? 'Supabase Terhubung' : 'Mode Lokal / Self-Host Ready'}
          </span>
        </div>

        <p className="text-xs text-slate-600 leading-relaxed">
          {isSupabaseConfigured
            ? `Terhubung aktif ke cloud PostgreSQL & Storage Supabase (${config.url}). Seluruh perubahan SPJ, POK/RPD, Mitra/SPK/BAST, dan berkas upload otomatis disinkronkan lintas perangkat dengan cache lokal sebagai cadangan.`
            : 'Aplikasi berjalan mandiri di browser menggunakan penyimpanan terstruktur lokal (siap dimigrasikan ke PostgreSQL/Supabase melalui storageAdapter.js dan supabase_schema.sql).'}
        </p>

        {cloudSyncedAt && (
          <p className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-xl">
            Terakhir disinkronkan dari Cloud: {new Date(cloudSyncedAt).toLocaleString('id-ID')}
          </p>
        )}

        {/* Kontrol Sinkronisasi & Diagnostik Skema Supabase */}
        <div className="p-4 rounded-2xl bg-purple-50/60 border border-purple-200 space-y-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={isCheckingCloud}
              onClick={handleTestSupabase}
              className="px-4 py-2 rounded-xl bg-purple-800 hover:bg-purple-900 text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-60 transition"
            >
              {isCheckingCloud ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5 text-amber-300" />}
              <span>Uji Koneksi &amp; Cek Tabel SQL</span>
            </button>

            <button
              type="button"
              disabled={!isSupabaseConfigured || isPushingCloud}
              onClick={handlePushSnapshotToSupabase}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 transition"
            >
              {isPushingCloud ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
              <span>Upload Data Lokal ke Supabase</span>
            </button>

            <button
              type="button"
              disabled={!isSupabaseConfigured || isPullingCloud}
              onClick={handlePullFromSupabase}
              className="px-4 py-2 rounded-xl bg-white hover:bg-purple-100 text-purple-900 border border-purple-200 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50 transition"
            >
              {isPullingCloud ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>Tarik Data dari Supabase</span>
            </button>

            <button
              type="button"
              onClick={handleCopySqlSchema}
              className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-purple-950 font-extrabold text-xs flex items-center gap-1.5 transition"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Salin Skrip SQL (supabase_schema.sql)</span>
            </button>
          </div>

          {cloudFeedback && (
            <div className={`p-3 rounded-xl border text-xs font-bold flex items-start gap-2 ${
              cloudFeedback.tone === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : cloudFeedback.tone === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-950'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}>
              {cloudFeedback.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span>{cloudFeedback.text}</span>
            </div>
          )}

          {diagResult && (
            <div className="space-y-2 pt-2 border-t border-purple-200/70">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold text-slate-900">
                  Hasil Pemeriksaan Tabel &amp; Storage Supabase:
                </span>
                <span className={`font-bold ${diagResult.storageOk ? 'text-emerald-700' : 'text-rose-700'}`}>
                  Bucket Storage (spj-documents): {diagResult.storageOk ? '✓ Aktif' : '✕ Belum tersedia'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                {diagResult.tables?.map(t => (
                  <div
                    key={t.table}
                    className={`p-2 rounded-xl border font-mono ${
                      t.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-rose-50 border-rose-200 text-rose-900'
                    }`}
                  >
                    <div className="flex items-center gap-1 font-bold truncate">
                      {t.ok ? <CheckCircle2 className="w-3 h-3 shrink-0 text-emerald-600" /> : <XCircle className="w-3 h-3 shrink-0 text-rose-600" />}
                      <span className="truncate">{t.table}</span>
                    </div>
                    <div className="text-[10px] opacity-80 mt-0.5">
                      {t.ok ? `${t.count} baris` : 'Belum ada tabel'}
                    </div>
                  </div>
                ))}
              </div>
              {diagResult.missingTables?.length > 0 && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-900 space-y-1">
                  <p className="font-extrabold">Langkah Wajib (Hanya 1 Kali): Buat Tabel di Supabase</p>
                  <p>
                    1. Klik tombol kuning <strong>&ldquo;Salin Skrip SQL (supabase_schema.sql)&rdquo;</strong> di atas.<br />
                    2. Buka Dashboard Supabase proyek Anda → menu <strong>SQL Editor</strong> → klik <strong>New query</strong> → Paste (Ctrl+V) → klik <strong>Run</strong>.<br />
                    3. Kembali ke halaman ini, klik <strong>&ldquo;Uji Koneksi &amp; Cek Tabel SQL&rdquo;</strong> lalu <strong>&ldquo;Upload Data Lokal ke Supabase&rdquo;</strong>.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        <form onSubmit={handleSave} className="space-y-4 pt-2">
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Supabase / PostgREST Project URL (VITE_SUPABASE_URL)
            </label>
            <input
              type="text"
              value={supabaseUrl}
              onChange={(e) => setSupabaseUrl(e.target.value)}
              placeholder="https://your-project.supabase.co atau URL server kantor"
              className="w-full px-3.5 py-2.5 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-mono text-slate-800 focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Publishable / Anon API Key (dari .env)
            </label>
            <input
              type="password"
              readOnly
              value={config.hasKey ? '********************************' : ''}
              placeholder="Diatur melalui file .env lokal"
              className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono text-slate-700"
            />
          </div>
        </form>
      </div>

      {/* 4. Profil User Aktif */}
      <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-3">
        <h2 className="text-sm font-bold text-slate-900 border-b border-purple-50 pb-2">
          Profil Akun Aktif
        </h2>
        {currentUser?.role === 'superadmin' ? (
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-slate-400">Nama Akun:</span>
              <p className="font-bold text-slate-800">{currentUser?.nama}</p>
            </div>
            <div>
              <span className="text-slate-400">Username Login:</span>
              <p className="font-mono font-bold text-purple-700">@{currentUser?.username}</p>
            </div>
            <div>
              <span className="text-slate-400">Peran Sistem:</span>
              <p className="font-bold text-purple-700 uppercase">SUPERADMIN (Akses Penuh)</p>
            </div>
            <div>
              <span className="text-slate-400">Status Akun:</span>
              <p className="font-semibold text-emerald-700">Administrator Pengelola Sistem BPS Sambas</p>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 text-xs">
            <div>
              <span className="text-slate-400">Nama Lengkap:</span>
              <p className="font-bold text-slate-800">{currentUser?.nama}</p>
            </div>
            <div>
              <span className="text-slate-400">NIP Baru:</span>
              <p className="font-mono font-bold text-slate-800">{currentUser?.nip_baru || '-'}</p>
            </div>
            <div>
              <span className="text-slate-400">Pangkat & Golongan:</span>
              <p className="text-slate-700">{currentUser?.pangkat_golongan || '-'}</p>
            </div>
            <div>
              <span className="text-slate-400">Peran Sistem:</span>
              <p className="font-bold text-purple-700 uppercase">{currentUser?.role}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
