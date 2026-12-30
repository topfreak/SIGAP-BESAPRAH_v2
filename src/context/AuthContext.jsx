import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { PEGAWAI_LIST, INITIAL_TRANSACTIONS, REKON_PETUGAS_LIST } from '../lib/seedData';
import {
  DEFAULT_ACTIVE_YEAR,
  FISCAL_YEAR_STORAGE_KEY,
  CUSTOM_FISCAL_YEARS_STORAGE_KEY,
  extractYear,
  getTransactionYear,
  collectAvailableYears
} from '../lib/fiscalYear';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { getDeskActionAuthority, canActOnTransaction } from '../lib/permissions';
import { hashPasswordSync, verifyPasswordSync, normalizeUserSecurity, stripUserSecrets } from '../lib/security';
import { removeStorageKeys } from '../lib/storageAdapter';
import { syncMitraAssignmentsFromSpj, resyncMitraAssignmentsFromSpj, hydrateMitraDomainFromCloud } from '../lib/mitraData';
import {
  fetchUsersCloud,
  upsertUsersCloud,
  deleteUserCloud,
  fetchTransactionsCloud,
  upsertTransactionCloud,
  upsertTransactionsBatchCloud,
  fetchRekonCloud,
  upsertRekonCloud,
  fetchAppSettingCloud,
  upsertAppSettingCloud,
  rowToTx
} from '../lib/supabaseSync';

const AuthContext = createContext();

// Matrix izin akses menu per peran (RBAC) — Menu Surat Tugas & Laporan telah dihapus
const ROLE_PERMISSIONS = {
  superadmin: ['*'], // Superadmin memiliki akses 100% tanpa batas
  kpa: [
    '/dashboard',
    '/profile',
    '/pengajuan-spj',
    '/pok-rpd',
    '/panduan-alur',
    '/panduan-akun',
    '/kalkulator-pajak',
    '/jadwal-kegiatan',
    '/monitoring-mitra',
    '/rekapitulasi',
    '/lacak',
    '/pegawai',
    '/master-wilayah'
  ],
  ppk: [
    '/dashboard',
    '/profile',
    '/pengajuan-spj',
    '/pengajuan-spj/baru',
    '/pok-rpd',
    '/panduan-alur',
    '/panduan-akun',
    '/kalkulator-pajak',
    '/jadwal-kegiatan',
    '/monitoring-mitra',
    '/rekapitulasi',
    '/lacak',
    '/pegawai'
  ],
  ppspm: [
    '/dashboard',
    '/profile',
    '/pengajuan-spj',
    '/pok-rpd',
    '/panduan-alur',
    '/panduan-akun',
    '/kalkulator-pajak',
    '/jadwal-kegiatan',
    '/monitoring-mitra',
    '/rekapitulasi',
    '/lacak'
  ],
  bendahara: [
    '/dashboard',
    '/profile',
    '/pengajuan-spj',
    '/pok-rpd',
    '/panduan-alur',
    '/panduan-akun',
    '/kalkulator-pajak',
    '/jadwal-kegiatan',
    '/monitoring-mitra',
    '/rekapitulasi',
    '/lacak'
  ],
  verifikator: [
    '/dashboard',
    '/profile',
    '/pengajuan-spj',
    '/pok-rpd',
    '/panduan-alur',
    '/panduan-akun',
    '/kalkulator-pajak',
    '/rekapitulasi',
    '/lacak'
  ],
  pj_kegiatan: [
    '/dashboard',
    '/profile',
    '/pengajuan-spj',
    '/pengajuan-spj/baru',
    '/pok-rpd',
    '/panduan-alur',
    '/panduan-akun',
    '/kalkulator-pajak',
    '/jadwal-kegiatan',
    '/monitoring-mitra',
    '/lacak'
  ],
  pegawai: [
    '/dashboard',
    '/profile',
    '/pengajuan-spj',
    '/pengajuan-spj/baru',
    '/pok-rpd',
    '/panduan-alur',
    '/panduan-akun',
    '/kalkulator-pajak',
    '/jadwal-kegiatan',
    '/monitoring-mitra',
    '/lacak'
  ]
};

// Helper untuk memastikan akun superadmin steril dari NIP, Pangkat/Gol, Jabatan Fungsional/Keuangan, dan Email
function sanitizeUser(u) {
  if (!u) return u;
  const normalized = normalizeUserSecurity(u);
  if (normalized.role === 'superadmin' || normalized.username === 'superadmin') {
    return {
      ...normalized,
      nip_baru: '',
      nip_lama: '',
      pangkat_golongan: '',
      jabatan: '',
      status_pegawai: 'Administrator Sistem',
      jabatan_keuangan: '',
      tim_kerja: '',
      email: ''
    };
  }
  return normalized;
}

export function AuthProvider({ children }) {
  // Bersihkan cache lokal SPJ/SPK/Mitra versi lama sekali jalan agar konsisten dengan reset akhir tahun & PK SOBAT ID
  const DATA_EPOCH = '2026-12-11-sobatpk-clean';
  if (typeof localStorage !== 'undefined' && localStorage.getItem('sigap_data_epoch') !== DATA_EPOCH) {
    removeStorageKeys([
      'sigap_transactions',
      'sigap_mitra_master_v1',
      'sigap_mitra_contracts_v2',
      'sigap_mitra_contracts_v1'
    ]);
    try {
      localStorage.setItem('sigap_data_epoch', DATA_EPOCH);
    } catch (e) { }
  }

  // Master users list (disimpan tanpa password plaintext di sigap_users_v9)
  const [users, setUsers] = useState(() => {
    removeStorageKeys(['sigap_users', 'sigap_users_v4', 'sigap_users_v5', 'sigap_users_v6', 'sigap_users_v7', 'sigap_users_v8']);

    const saved = localStorage.getItem('sigap_users_v9');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map(sanitizeUser);
        }
      } catch (e) {
        console.error('Error parsing sigap_users_v9:', e);
      }
    }
    return PEGAWAI_LIST.map(sanitizeUser);
  });

  // Current active logged-in user: STRICT REAL AUTH (tanpa password/hash di sigap_user)
  const SESSION_META_KEY = 'sigap_session_meta';
  const SESSION_TIMEOUT_KEY = 'sigap_session_timeout_mins';
  const ABSOLUTE_SESSION_MAX_MS = 12 * 60 * 60 * 1000; // Maksimal 12 jam sejak login

  const [sessionTimeoutMinutes, setSessionTimeoutMinutes] = useState(() => {
    try {
      const saved = localStorage.getItem(SESSION_TIMEOUT_KEY);
      if (saved !== null && !isNaN(Number(saved))) return Number(saved);
    } catch (e) { }
    return 30; // Default 30 menit idle
  });

  const [sessionExpiredReason, setSessionExpiredReason] = useState('');
  const [showTimeoutWarning, setShowTimeoutWarning] = useState(false);
  const [timeoutCountdownSec, setTimeoutCountdownSec] = useState(60);

  const [currentUser, setCurrentUser] = useState(() => {
    const saved = localStorage.getItem('sigap_user');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed && parsed.username && parsed.has_account !== false) {
          // Periksa batas masa berlaku sesi saat membuka kembali browser
          const metaRaw = localStorage.getItem(SESSION_META_KEY);
          const timeoutMinsRaw = localStorage.getItem(SESSION_TIMEOUT_KEY);
          const timeoutMins = timeoutMinsRaw !== null && !isNaN(Number(timeoutMinsRaw)) ? Number(timeoutMinsRaw) : 30;
          if (metaRaw) {
            const meta = JSON.parse(metaRaw);
            const now = Date.now();
            const isAbsoluteExpired = meta.loginAt && (now - meta.loginAt > ABSOLUTE_SESSION_MAX_MS);
            const isIdleExpired = timeoutMins > 0 && meta.lastActivity && (now - meta.lastActivity > timeoutMins * 60 * 1000);
            if (isAbsoluteExpired || isIdleExpired) {
              localStorage.removeItem('sigap_user');
              localStorage.removeItem(SESSION_META_KEY);
              return null;
            }
          }
          return stripUserSecrets(sanitizeUser(parsed));
        }
      } catch (e) {
        console.error('Error parsing sigap_user:', e);
      }
    }
    return null; // Pengguna wajib login terlebih dahulu!
  });

  const [selectedYear, setSelectedYearState] = useState(() => {
    try {
      const saved = localStorage.getItem(FISCAL_YEAR_STORAGE_KEY);
      const parsed = extractYear(saved);
      if (parsed && parsed >= DEFAULT_ACTIVE_YEAR) return parsed;
    } catch (e) { }
    return DEFAULT_ACTIVE_YEAR;
  });

  const [customYears, setCustomYears] = useState(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_FISCAL_YEARS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.map(extractYear).filter(Boolean);
        }
      }
    } catch (e) { }
    return [];
  });

  const setSelectedYear = (year) => {
    const parsed = extractYear(year);
    if (!parsed) return;
    setSelectedYearState(parsed);
    try {
      localStorage.setItem(FISCAL_YEAR_STORAGE_KEY, String(parsed));
    } catch (e) { }
  };

  const addFiscalYear = (yearInput) => {
    if (currentUser?.role !== 'superadmin') {
      return { success: false, message: 'Hanya Superadmin yang berwenang menambahkan Tahun Anggaran baru.' };
    }
    const parsed = extractYear(yearInput);
    if (!parsed || parsed < 2020 || parsed > 2099) {
      return { success: false, message: 'Masukkan tahun 4 digit yang valid (misal: 2028).' };
    }
    setCustomYears(prev => {
      const next = Array.from(new Set([...prev, parsed])).sort((a, b) => b - a);
      try {
        localStorage.setItem(CUSTOM_FISCAL_YEARS_STORAGE_KEY, JSON.stringify(next));
      } catch (e) { }
      upsertAppSettingCloud('custom_fiscal_years', next);
      return next;
    });
    setSelectedYear(parsed);
    return { success: true, year: parsed };
  };

  const [allTransactions, setAllTransactions] = useState(() => {
    const saved = localStorage.getItem('sigap_transactions');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { }
    }
    return INITIAL_TRANSACTIONS;
  });

  // Transaksi SPJ yang sudah terisolasi ketat berdasarkan Tahun Anggaran aktif
  const transactions = useMemo(() => {
    return allTransactions.filter(tx => getTransactionYear(tx) === selectedYear);
  }, [allTransactions, selectedYear]);

  // Daftar Tahun Anggaran tersedia (2027, 2026 + tahun kustom yang ditambahkan / ditemukan di data)
  const availableYears = useMemo(() => {
    let pokMeta = null;
    let pokAccs = [];
    let contracts = [];
    let schedules = [];
    try {
      const metaRaw = localStorage.getItem('sigap_pok_metadata_v2');
      if (metaRaw) pokMeta = JSON.parse(metaRaw);
      const accRaw = localStorage.getItem('sigap_pok_accounts_v2');
      if (accRaw) pokAccs = JSON.parse(accRaw);
      const cRaw = localStorage.getItem('sigap_mitra_contracts_v4') || localStorage.getItem('sigap_mitra_contracts_v3');
      if (cRaw) contracts = JSON.parse(cRaw);
      const sRaw = localStorage.getItem('sigap_ppk_schedules_v1');
      if (sRaw) schedules = JSON.parse(sRaw);
    } catch (e) { }
    return collectAvailableYears({
      transactions: allTransactions,
      pokAccounts: pokAccs,
      pokMetadata: pokMeta,
      contracts,
      schedules,
      customYears,
      selectedYear
    });
  }, [allTransactions, customYears, selectedYear]);

  const [rekonList, setRekonList] = useState(() => {
    const saved = localStorage.getItem('sigap_rekon');
    if (saved) {
      try { return JSON.parse(saved); } catch (e) { }
    }
    return REKON_PETUGAS_LIST;
  });

  // Save changes to localStorage (tanpa plaintext password)
  useEffect(() => {
    localStorage.setItem('sigap_users_v9', JSON.stringify(users.map(sanitizeUser)));
  }, [users]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem('sigap_user', JSON.stringify(stripUserSecrets(currentUser)));
    } else {
      localStorage.removeItem('sigap_user');
    }
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem('sigap_transactions', JSON.stringify(allTransactions));
  }, [allTransactions]);

  useEffect(() => {
    localStorage.setItem('sigap_rekon', JSON.stringify(rekonList));
  }, [rekonList]);

  // Hidrasi & Sinkronisasi Real-Time dari Supabase PostgreSQL
  const [cloudSyncedAt, setCloudSyncedAt] = useState(null);
  const refreshAuthFromCloud = async () => {
    if (!isSupabaseConfigured || !supabase) return false;
    try {
      const [cloudUsers, cloudTxs, cloudRekon, cloudTimeout, cloudCustomYears] = await Promise.all([
        fetchUsersCloud(),
        fetchTransactionsCloud(),
        fetchRekonCloud(),
        fetchAppSettingCloud('session_timeout_minutes'),
        fetchAppSettingCloud('custom_fiscal_years')
      ]);

      if (cloudUsers !== null) {
        if (cloudUsers.length > 0) {
          setUsers(cloudUsers.map(sanitizeUser));
        } else if (users.length > 0) {
          upsertUsersCloud(users);
        }
      }

      if (cloudTxs !== null) {
        // Cloud menjadi sumber kebenaran utama (termasuk saat 0 baris agar SPJ yang dihapus tidak muncul kembali)
        setAllTransactions(cloudTxs);
      }

      if (cloudRekon !== null) {
        if (cloudRekon.length > 0) {
          setRekonList(cloudRekon);
        } else if (rekonList.length > 0) {
          upsertRekonCloud(rekonList);
        }
      }

      if (cloudTimeout !== null && !isNaN(Number(cloudTimeout))) {
        setSessionTimeoutMinutes(Number(cloudTimeout));
      }

      if (Array.isArray(cloudCustomYears)) {
        const cleanCloudYears = cloudCustomYears.map(extractYear).filter(Boolean);
        setCustomYears(prev => {
          const merged = Array.from(new Set([...prev, ...cleanCloudYears])).sort((a, b) => b - a);
          try {
            localStorage.setItem(CUSTOM_FISCAL_YEARS_STORAGE_KEY, JSON.stringify(merged));
          } catch (e) { }
          return merged;
        });
      }

      // Hidrasi juga data Mitra, SPK/BAST bulanan, Jadwal PPK & Penomoran
      const mitraOk = await hydrateMitraDomainFromCloud();
      if (cloudUsers !== null || cloudTxs !== null || mitraOk) {
        setCloudSyncedAt(new Date().toISOString());
        return true;
      }
      return false;
    } catch (e) {
      console.warn('[AuthContext] Cloud hydration fallback lokal:', e.message);
      return false;
    }
  };

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    refreshAuthFromCloud();

    const channel = supabase
      .channel('sigap-spj-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'pengajuan_spj' },
        (payload) => {
          if (payload.eventType === 'DELETE' && payload.old?.id) {
            setAllTransactions(prev => prev.filter(t => t.id !== payload.old.id));
            return;
          }
          if (payload.new) {
            const incoming = rowToTx(payload.new);
            if (!incoming?.id) return;
            setAllTransactions(prev => {
              const idx = prev.findIndex(t => t.id === incoming.id);
              if (idx >= 0) {
                const next = [...prev];
                next[idx] = incoming;
                return next;
              }
              return [incoming, ...prev];
            });
          }
        }
      )
      .subscribe();

    return () => {
      try {
        supabase.removeChannel(channel);
      } catch (e) { }
    };
  }, []);

  // Check if current user can access a route (strictly avoids prefix leak on /pengajuan-spj/baru)
  const canAccess = (path) => {
    const cleanPath = String(path || '/').split('?')[0];
    if (!currentUser) return cleanPath === '/' || cleanPath === '/login' || cleanPath === '/lacak';
    if (cleanPath === '/profile') return true;
    const role = currentUser.role || 'pegawai';
    const allowed = ROLE_PERMISSIONS[role] || ROLE_PERMISSIONS.pegawai;
    if (allowed.includes('*')) return true; // Superadmin
    if (allowed.includes(cleanPath)) return true;
    // Allow viewing SPJ detail page (/pengajuan-spj/:id) for roles that can open /pengajuan-spj, without unlocking /pengajuan-spj/baru
    if (
      cleanPath.startsWith('/pengajuan-spj/') &&
      cleanPath !== '/pengajuan-spj/baru' &&
      allowed.includes('/pengajuan-spj')
    ) {
      return true;
    }
    return false;
  };

  // Real Login with Username and Password
  const login = (usernameInput, passwordInput) => {
    if (!usernameInput || !passwordInput) {
      return { success: false, message: 'Username dan kata sandi wajib diisi.' };
    }

    const cleanInput = usernameInput.trim().toLowerCase();
    const found = users.find(p =>
      (p.username && p.username.toLowerCase() === cleanInput) ||
      p.nip_baru === usernameInput.trim()
    );

    if (!found) {
      return { success: false, message: 'Username atau NIP tidak ditemukan dalam sistem.' };
    }

    if (!found.has_account || (!found.passwordHash && !found.password)) {
      return {
        success: false,
        message: 'Pegawai ini tidak memiliki akun login keuangan. Sesuai kebijakan, hanya pegawai dengan Jabatan Keuangan yang dibuatkan akun.'
      };
    }

    // Hash-Verified Password Validation
    if (!verifyPasswordSync(passwordInput, found)) {
      return { success: false, message: 'Kata sandi yang Anda masukkan salah.' };
    }

    const cleanUser = stripUserSecrets(sanitizeUser(found));
    const now = Date.now();
    try {
      localStorage.setItem('sigap_user', JSON.stringify(cleanUser));
      localStorage.setItem(SESSION_META_KEY, JSON.stringify({ loginAt: now, lastActivity: now }));
    } catch (e) { }
    setSessionExpiredReason('');
    setShowTimeoutWarning(false);
    setCurrentUser(cleanUser);
    return { success: true, user: cleanUser };
  };

  // User Logout
  const logout = (reason = 'manual') => {
    setCurrentUser(null);
    setShowTimeoutWarning(false);
    localStorage.removeItem('sigap_user');
    localStorage.removeItem(SESSION_META_KEY);
    if (reason === 'idle') {
      setSessionExpiredReason('Sesi Anda telah berakhir otomatis karena tidak ada aktivitas (Session Timeout). Silakan login kembali.');
    } else if (reason === 'absolute') {
      setSessionExpiredReason('Sesi login telah melampaui batas maksimal 12 jam. Demi keamanan data keuangan, silakan login kembali.');
    } else {
      setSessionExpiredReason('');
    }
  };

  const extendSession = () => {
    const now = Date.now();
    try {
      const prevRaw = localStorage.getItem(SESSION_META_KEY);
      const prev = prevRaw ? JSON.parse(prevRaw) : { loginAt: now };
      localStorage.setItem(SESSION_META_KEY, JSON.stringify({ loginAt: prev.loginAt || now, lastActivity: now }));
    } catch (e) { }
    setShowTimeoutWarning(false);
    setTimeoutCountdownSec(60);
  };

  const updateSessionTimeoutMinutes = (mins) => {
    const num = Number(mins);
    const valid = isNaN(num) || num < 0 ? 30 : num;
    setSessionTimeoutMinutes(valid);
    try {
      localStorage.setItem(SESSION_TIMEOUT_KEY, String(valid));
    } catch (e) { }
    upsertAppSettingCloud('session_timeout_minutes', valid);
    extendSession();
  };

  const clearSessionExpiredReason = () => setSessionExpiredReason('');

  // Idle Session Tracker, Absolute Timeout (12 jam), & Multi-Tab Sync
  useEffect(() => {
    if (!currentUser) {
      setShowTimeoutWarning(false);
      return;
    }

    // Pastikan metadata sesi tersedia untuk user aktif
    try {
      if (!localStorage.getItem(SESSION_META_KEY)) {
        const now = Date.now();
        localStorage.setItem(SESSION_META_KEY, JSON.stringify({ loginAt: now, lastActivity: now }));
      }
    } catch (e) { }

    let lastRecordedMove = 0;
    const recordActivity = () => {
      // Jangan mereset otomatis bila modal countdown sedang tampil — user harus klik Lanjutkan Sesi
      if (showTimeoutWarning) return;
      const now = Date.now();
      if (now - lastRecordedMove < 3000) return;
      lastRecordedMove = now;
      try {
        const raw = localStorage.getItem(SESSION_META_KEY);
        const parsed = raw ? JSON.parse(raw) : { loginAt: now };
        localStorage.setItem(SESSION_META_KEY, JSON.stringify({ loginAt: parsed.loginAt || now, lastActivity: now }));
      } catch (e) { }
    };

    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart'];
    events.forEach(ev => window.addEventListener(ev, recordActivity, { passive: true }));

    // Sinkronisasi multi-tab (logout atau timeout di 1 tab langsung berlaku ke tab lain)
    const handleStorageSync = (e) => {
      if (e.key === 'sigap_user' && !e.newValue) {
        setCurrentUser(null);
        setShowTimeoutWarning(false);
      } else if (e.key === SESSION_TIMEOUT_KEY && e.newValue !== null) {
        const val = Number(e.newValue);
        if (!isNaN(val)) setSessionTimeoutMinutes(val);
      }
    };
    window.addEventListener('storage', handleStorageSync);

    // Pengecekan interval setiap 1 detik
    const timer = setInterval(() => {
      try {
        const raw = localStorage.getItem(SESSION_META_KEY);
        if (!raw) return;
        const meta = JSON.parse(raw);
        const now = Date.now();

        if (meta.loginAt && now - meta.loginAt >= ABSOLUTE_SESSION_MAX_MS) {
          logout('absolute');
          return;
        }

        if (sessionTimeoutMinutes > 0 && meta.lastActivity) {
          const timeoutMs = sessionTimeoutMinutes * 60 * 1000;
          const warningWindowMs = Math.min(60 * 1000, Math.floor(timeoutMs / 2));
          const elapsed = now - meta.lastActivity;
          const remainingMs = timeoutMs - elapsed;

          if (remainingMs <= 0) {
            logout('idle');
          } else if (remainingMs <= warningWindowMs) {
            setShowTimeoutWarning(true);
            setTimeoutCountdownSec(Math.ceil(remainingMs / 1000));
          } else if (showTimeoutWarning) {
            setShowTimeoutWarning(false);
          }
        }
      } catch (e) { }
    }, 1000);

    return () => {
      events.forEach(ev => window.removeEventListener(ev, recordActivity));
      window.removeEventListener('storage', handleStorageSync);
      clearInterval(timer);
    };
  }, [currentUser, sessionTimeoutMinutes, showTimeoutWarning]);

  // User self change password
  const changePassword = (oldPassword, newPassword) => {
    if (!currentUser) return { success: false, message: 'Sesi pengguna tidak aktif.' };

    const targetUser = users.find(u =>
      (u.username && u.username.toLowerCase() === currentUser.username?.toLowerCase()) ||
      (u.nip_baru && u.nip_baru === currentUser.nip_baru)
    );
    if (!targetUser || !verifyPasswordSync(oldPassword, targetUser)) {
      return { success: false, message: 'Kata sandi saat ini tidak sesuai.' };
    }

    if (!newPassword || newPassword.length < 6) {
      return { success: false, message: 'Kata sandi baru minimal 6 karakter.' };
    }

    const newHash = hashPasswordSync(newPassword, targetUser.username);
    const updatedUser = { ...targetUser, passwordHash: newHash };
    setUsers(prev => prev.map(u => u.username === targetUser.username ? updatedUser : u));
    upsertUsersCloud([updatedUser]);
    return { success: true, message: 'Kata sandi berhasil diperbarui!' };
  };

  // Superadmin: Add New User Account
  const addUser = (userData) => {
    if (currentUser?.role !== 'superadmin') {
      return { success: false, message: 'Hanya Superadmin yang memiliki wewenang membuat akun baru.' };
    }

    const cleanUsername = (userData.username || '').trim().toLowerCase();
    if (!cleanUsername) {
      return { success: false, message: 'Username wajib diisi.' };
    }

    if (users.some(u => u.username?.toLowerCase() === cleanUsername)) {
      return { success: false, message: `Username "${cleanUsername}" sudah digunakan oleh akun lain.` };
    }

    if (!userData.nip_baru || !userData.nip_baru.trim()) {
      return { success: false, message: 'NIP Baru wajib diisi.' };
    }

    if (users.some(u => u.nip_baru === userData.nip_baru.trim())) {
      return { success: false, message: `NIP Baru "${userData.nip_baru}" sudah terdaftar.` };
    }

    if (!userData.nama || !userData.nama.trim()) {
      return { success: false, message: 'Nama lengkap pegawai wajib diisi.' };
    }

    if (!userData.password || userData.password.length < 6) {
      return { success: false, message: 'Kata sandi akun minimal 6 karakter.' };
    }

    const newUser = {
      nip_baru: userData.nip_baru.trim(),
      nip_lama: (userData.nip_lama || '').trim(),
      username: cleanUsername,
      passwordHash: hashPasswordSync(userData.password, cleanUsername),
      nama: userData.nama.trim(),
      pangkat_golongan: userData.pangkat_golongan || 'Pengatur Muda/II/a',
      jabatan: userData.jabatan || 'Staf Pelaksana',
      status_pegawai: userData.status_pegawai || 'PNS',
      jabatan_keuangan: userData.jabatan_keuangan || 'Ketua Tim',
      tim_kerja: userData.tim_kerja || 'Umum',
      role: userData.role || 'pj_kegiatan',
      email: userData.email?.trim() || `${cleanUsername}@bps.go.id`,
      has_account: true,
      status_akun: 'Aktif',
      created_at: new Date().toISOString()
    };

    setUsers(prev => [newUser, ...prev]);
    upsertUsersCloud([newUser]);
    return { success: true, user: newUser, message: `Akun ${newUser.nama} (${newUser.username}) berhasil ditambahkan!` };
  };

  // Superadmin: Update User Details
  const updateUser = (identifier, updates) => {
    let changedUser = null;
    const nextUsers = users.map(u => {
      const isMatch = (u.nip_baru && u.nip_baru !== '-' && u.nip_baru === identifier) ||
        (u.username && u.username === identifier) ||
        u.nip_baru === identifier;
      if (isMatch) {
        const updated = { ...u, ...updates };
        changedUser = updated;
        if (currentUser?.nip_baru === identifier || currentUser?.username === identifier) {
          setCurrentUser(updated);
        }
        return updated;
      }
      return u;
    });
    setUsers(nextUsers);
    if (changedUser) upsertUsersCloud([changedUser]);
    return { success: true, message: 'Data akun berhasil diperbarui.' };
  };

  // Superadmin: Reset Any User's Password
  const resetUserPassword = (identifier, newPassword) => {
    if (currentUser?.role !== 'superadmin') {
      return { success: false, message: 'Hanya Superadmin yang dapat mereset kata sandi pengguna lain.' };
    }

    if (!newPassword || newPassword.length < 6) {
      return { success: false, message: 'Kata sandi baru minimal 6 karakter.' };
    }

    let foundTarget = null;
    const nextUsers = users.map(u => {
      const isMatch = (u.nip_baru && u.nip_baru !== '-' && u.nip_baru === identifier) ||
        (u.username && u.username === identifier) ||
        u.nip_baru === identifier;
      if (isMatch) {
        const updated = { ...u, passwordHash: hashPasswordSync(newPassword, u.username) };
        foundTarget = updated;
        if (currentUser?.nip_baru === identifier || currentUser?.username === identifier) {
          setCurrentUser(stripUserSecrets(updated));
        }
        return updated;
      }
      return u;
    });

    if (!foundTarget) {
      return { success: false, message: 'Pengguna tersebut tidak ditemukan.' };
    }

    setUsers(nextUsers);
    upsertUsersCloud([foundTarget]);
    return { success: true, message: 'Kata sandi pengguna berhasil diubah.' };
  };

  // Superadmin: Delete User Account
  const deleteUser = (identifier) => {
    if (currentUser?.role !== 'superadmin') {
      return { success: false, message: 'Hanya Superadmin yang berwenang menghapus akun.' };
    }

    if (currentUser?.nip_baru === identifier || currentUser?.username === identifier) {
      return { success: false, message: 'Tidak dapat menghapus akun Anda sendiri yang sedang aktif digunakan.' };
    }

    const removedTarget = users.find(u =>
      (u.nip_baru && u.nip_baru !== '-' && u.nip_baru === identifier) ||
      (u.username && u.username === identifier) ||
      u.nip_baru === identifier
    );

    setUsers(prev => prev.filter(u => {
      const isMatch = (u.nip_baru && u.nip_baru !== '-' && u.nip_baru === identifier) ||
        (u.username && u.username === identifier) ||
        u.nip_baru === identifier;
      return !isMatch;
    }));
    if (removedTarget) deleteUserCloud(removedTarget);
    return { success: true, message: 'Akun pegawai berhasil dihapus dari sistem.' };
  };

  const addTransaction = (newTx) => {
    const initialLog = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toISOString(),
      actor_nama: currentUser?.nama || 'Pengaju',
      actor_nip: currentUser?.nip_baru || '-',
      actor_role: currentUser?.role || 'pegawai',
      meja_asal: 'Draf Baru',
      meja_tujuan: newTx.meja_berkas || (newTx.status_dokumen === 'Draft' ? 'Draft Pra-Kegiatan (Meja PJ)' : 'Meja PPK (Peninjauan Komitmen & SPP)'),
      status_tujuan: newTx.status_dokumen || 'Di PPK',
      catatan: newTx.catatan_kekurangan || (newTx.status_dokumen === 'Draft' ? 'Simpan Draf SPJ & Daftar Petugas Pra-Kegiatan' : 'Pengajuan berkas SPJ baru')
    };

    const resolvedYear = Number(newTx.tahun_anggaran || getTransactionYear(newTx, selectedYear) || selectedYear);
    const tx = {
      ...newTx,
      tahun_anggaran: resolvedYear,
      id: newTx.id || `spj-${Date.now()}`,
      logs: [initialLog],
      created_at: new Date().toISOString()
    };
    setAllTransactions(prev => [tx, ...prev]);
    upsertTransactionCloud(tx);
    // Sinkronkan penugasan petugas mitra ke basis data Manajemen Mitra & SPK/BAST (termasuk Draft SPJ)
    try {
      syncMitraAssignmentsFromSpj(tx);
    } catch (e) { }
    return tx;
  };

  /**
   * Mengedit data SPJ secara menyeluruh (orang/petugas, jadwal, volume, harga satuan, RPD, atau lampiran)
   * sekaligus menyinkronkan ulang Daftar Uraian Tugas SPK & BAST bulan berjalan.
   */
  const updateTransaction = (id, updatedFields, editNote = 'Pembaruan data personil, volume & nilai SPJ') => {
    const existingTx = allTransactions.find(t => t.id === id);
    if (!existingTx) return null;

    let targetMeja = updatedFields.meja_berkas || existingTx.meja_berkas;
    const targetStatus = updatedFields.status_dokumen || existingTx.status_dokumen;
    if (!updatedFields.meja_berkas) {
      if (targetStatus === 'Draft') targetMeja = 'Draft Pra-Kegiatan (Meja PJ)';
      else if (targetStatus === 'Di PPK') targetMeja = 'Meja PPK (Peninjauan Komitmen & SPP)';
      else if (targetStatus === 'Di Bendahara') targetMeja = 'Meja Bendahara (Pilih LS/GUP, Verifikasi Kuitansi & Pajak)';
      else if (targetStatus === 'Di PPSPM') targetMeja = 'Meja PPSPM (Pengujian Formal & Penerbitan SPM)';
      else if (targetStatus === 'Perlu Perbaikan') targetMeja = 'Meja PJ Kegiatan (Revisi Dokumen)';
    }

    const editLog = {
      id: `log-edit-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      timestamp: new Date().toISOString(),
      actor_nama: currentUser?.nama || 'Pengaju',
      actor_nip: currentUser?.nip_baru || '-',
      actor_role: currentUser?.role || 'pegawai',
      meja_asal: existingTx.meja_berkas || targetMeja,
      meja_tujuan: targetMeja,
      status_tujuan: targetStatus,
      catatan: editNote
    };

    const existingLogs = Array.isArray(existingTx.logs) ? existingTx.logs : [];
    const savedTx = {
      ...existingTx,
      ...updatedFields,
      meja_berkas: targetMeja,
      status_dokumen: targetStatus,
      updated_at: new Date().toISOString(),
      logs: [editLog, ...existingLogs]
    };

    setAllTransactions(prev => prev.map(t => (t.id === id ? savedTx : t)));
    upsertTransactionCloud(savedTx);
    try {
      resyncMitraAssignmentsFromSpj(savedTx);
    } catch (e) { }
    return savedTx;
  };

  const updateTransactionStatus = (id, updates) => {
    const existingTx = allTransactions.find(t => t.id === id);
    if (!existingTx) return;

    let meja = existingTx.meja_berkas;
    if (updates.status_dokumen === 'Draft') meja = 'Draft Pra-Kegiatan (Meja PJ)';
    else if (updates.status_dokumen === 'Di PPK') meja = 'Meja PPK (Peninjauan Komitmen & SPP)';
    else if (updates.status_dokumen === 'Di Bendahara') meja = 'Meja Bendahara (Pilih LS/GUP, Verifikasi Kuitansi & Pajak)';
    else if (updates.status_dokumen === 'Di PPSPM') meja = 'Meja PPSPM (Pengujian Formal & Penerbitan SPM)';
    else if (updates.status_dokumen === 'Menunggu Pencairan') meja = 'Meja Bendahara (Menunggu Pencairan Dana SPM)';
    else if (updates.status_dokumen === 'Perlu Perbaikan') meja = 'Meja PJ Kegiatan (Revisi Dokumen)';
    else if (updates.status_dokumen === 'Selesai') meja = 'Meja Arsip Keuangan (Lunas / SP2D Terbit)';

    const targetMeja = updates.meja_berkas || meja;
    const targetStatus = updates.status_dokumen || existingTx.status_dokumen;

    const transitionLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      timestamp: new Date().toISOString(),
      actor_nama: currentUser?.nama || 'Sistem',
      actor_nip: currentUser?.nip_baru || '-',
      actor_role: currentUser?.role || 'pegawai',
      meja_asal: existingTx.meja_berkas || 'Meja Sebelumnya',
      meja_tujuan: targetMeja,
      status_tujuan: targetStatus,
      catatan: updates.catatan || updates.review_ppk || updates.review_ppspm || updates.review_bdh || updates.catatan_kekurangan || 'Perpindahan meja berkas'
    };

    const existingLogs = Array.isArray(existingTx.logs) ? existingTx.logs : [];
    const updatedTxRef = {
      ...existingTx,
      ...updates,
      meja_berkas: targetMeja,
      status_dokumen: targetStatus,
      logs: [transitionLog, ...existingLogs],
      tanggal_proses: updates.status_dokumen && updates.status_dokumen !== 'Draft'
        ? (existingTx.tanggal_proses || new Date().toISOString().split('T')[0])
        : existingTx.tanggal_proses
    };

    setAllTransactions(prev => prev.map(t => (t.id === id ? updatedTxRef : t)));
    upsertTransactionCloud(updatedTxRef);

    if (updates.status_dokumen === 'Di PPK' || updates.status_dokumen === 'Selesai' || updates.status_dokumen === 'Dibatalkan') {
      try {
        resyncMitraAssignmentsFromSpj(updatedTxRef);
      } catch (e) { }
    }
  };

  const updateRekonStatus = (id, isSelesai) => {
    const nextList = rekonList.map(r => r.id === id ? { ...r, is_selesai: isSelesai, status: isSelesai ? 'Lengkap' : 'Belum Lengkap' } : r);
    setRekonList(nextList);
    upsertRekonCloud(nextList);
  };

  /**
   * Menandai seluruh SPJ yang sudah selesai (Meja Arsip) sampai tanggal cut-off
   * agar tidak terhitung ganda (double counting) setelah sinkronisasi file realisasi BOS.
   */
  const markTransactionsSyncedToBos = (cutoffDate = new Date().toISOString().split('T')[0], targetYear = selectedYear) => {
    const changed = [];
    const nextTxs = allTransactions.map(t => {
      if (getTransactionYear(t) !== Number(targetYear)) return t;
      if (t.status_dokumen !== 'Selesai') return t;
      const txDate = t.tanggal_sp2d || t.tanggal_proses || t.tanggal_terima || '';
      if (!cutoffDate || !txDate || txDate <= cutoffDate) {
        const updated = { ...t, sudah_sinkron_bos: true, tanggal_sinkron_bos: cutoffDate };
        changed.push(updated);
        return updated;
      }
      return t;
    });
    setAllTransactions(nextTxs);
    if (changed.length > 0) upsertTransactionsBatchCloud(changed);
  };

  return (
    <AuthContext.Provider value={{
      currentUser,
      login,
      logout,
      changePassword,
      addUser,
      updateUser,
      resetUserPassword,
      deleteUser,
      pegawaiList: users, // Reactive users list
      selectedYear,
      setSelectedYear,
      availableYears,
      addFiscalYear,
      allTransactions,
      transactions,
      addTransaction,
      updateTransaction,
      updateTransactionStatus,
      markTransactionsSyncedToBos,
      rekonList,
      updateRekonStatus,
      canAccess,
      getDeskActionAuthority,
      canActOnTransaction,
      isSupabaseConfigured,
      cloudSyncedAt,
      refreshAuthFromCloud,
      sessionTimeoutMinutes,
      updateSessionTimeoutMinutes,
      showTimeoutWarning,
      timeoutCountdownSec,
      extendSession,
      sessionExpiredReason,
      clearSessionExpiredReason
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
