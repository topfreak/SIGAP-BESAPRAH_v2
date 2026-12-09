import React, { useState } from 'react';
import {
  Settings,
  Database,
  CheckCircle2,
  Save,
  CalendarOff,
  Download,
  UploadCloud,
  Plus,
  Trash2,
  RotateCcw,
  HardDrive,
  Clock
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getSupabaseConfig } from '../lib/supabaseClient';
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
  'sigap_mitra_contracts_v1',
  'sigap_ppk_schedule_v1',
  'sigap_national_holidays_v1',
  'sigap_session_timeout_mins'
];

export default function PengaturanPage() {
  const { currentUser, isSupabaseConfigured, sessionTimeoutMinutes, updateSessionTimeoutMinutes } = useAuth();
  const config = getSupabaseConfig();

  const [supabaseUrl, setSupabaseUrl] = useState(config.url || '');
  const [savedNotice, setSavedNotice] = useState('');

  // State Hari Libur Nasional untuk Jadwal Cair LS H+2 Hari Kerja
  const [holidays, setHolidays] = useState(() => loadNationalHolidays());
  const [newHolidayDate, setNewHolidayDate] = useState('');

  const showToast = (msg) => {
    setSavedNotice(msg);
    setTimeout(() => setSavedNotice(''), 4500);
  };

  const handleSave = (e) => {
    e.preventDefault();
    showToast('Pengaturan konfigurasi berhasil disimpan.');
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
          Aplikasi berjalan mandiri di browser menggunakan penyimpanan terstruktur lokal (siap dimigrasikan ke PostgreSQL/Supabase Self-Hosting BPS Kab. Sambas melalui <code>storageAdapter.js</code> dan <code>supabase_schema.sql</code>).
        </p>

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
              Anon Public API Key (VITE_SUPABASE_ANON_KEY)
            </label>
            <input
              type="password"
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
              className="w-full px-3.5 py-2.5 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-mono text-slate-800 focus:ring-2 focus:ring-purple-500"
            />
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow-md transition flex items-center gap-2"
          >
            <Save className="w-4 h-4 text-amber-300" />
            <span>Simpan Konfigurasi</span>
          </button>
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
