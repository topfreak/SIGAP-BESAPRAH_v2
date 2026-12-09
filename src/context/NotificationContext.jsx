import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { usePok } from './PokContext';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import {
  fetchNotificationsCloud,
  upsertNotificationCloud,
  upsertNotificationsBatchCloud
} from '../lib/supabaseSync';

const NotificationContext = createContext();

// Seed notifikasi awal yang realistis dan kontekstual dengan alur 5 meja SPJ BPS Sambas
const INITIAL_NOTIFICATIONS = [
  {
    id: 'notif-001',
    title: 'Berkas Siap Diverifikasi di Meja Bendahara',
    message: 'SPM No. 00042A (Honor Petugas Lapangan Susenas) telah disetujui PPK dan siap untuk verifikasi kuitansi serta potongan PPh.',
    type: 'info', // info | warning | success | alert
    category: 'disposisi',
    targetRole: ['bendahara', 'superadmin'],
    targetNip: ['199304152015032002'], // Fitria W.
    transactionId: 'spj-001',
    no_spm: '00042A',
    link: '/pengajuan-spj/spj-001',
    timestamp: new Date(Date.now() - 25 * 60 * 1000).toISOString(), // 25 menit yang lalu
    isRead: false
  },
  {
    id: 'notif-002',
    title: 'Catatan Perbaikan Dokumen SPJ',
    message: 'Berkas No. 00068A (Survei HP Januari 2026) dikembalikan ke Meja PJ: "Form Permintaan & SK KPA belum terlampir lengkap".',
    type: 'warning',
    category: 'revisi',
    targetRole: ['superadmin'],
    targetNip: ['198406102011012028'], // Nuri Hayana
    targetNames: ['Nuri Hayana, S.Si.'],
    transactionId: 'spj-003',
    no_spm: '00068A',
    link: '/pengajuan-spj/spj-003',
    timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(), // 2 jam yang lalu
    isRead: false
  },
  {
    id: 'notif-003',
    title: 'Pengajuan SPJ Baru di Meja PPK',
    message: 'PJ Kegiatan Tim Distribusi mengajukan SPJ baru No. 00070A (HPT Januari 2026) senilai Rp 2.850.000 menunggu persetujuan komitmen.',
    type: 'info',
    category: 'disposisi',
    targetRole: ['ppk', 'superadmin'],
    targetNip: ['198602142008011002'], // Adi Rakhmat
    transactionId: 'spj-005',
    no_spm: '00070A',
    link: '/pengajuan-spj/spj-005',
    timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString(), // 4 jam yang lalu
    isRead: false
  },
  {
    id: 'notif-004',
    title: 'Pengujian Formal SPM di Meja PPSPM',
    message: 'Berkas No. 00120T (Translok Petugas Pendataan PES) telah diverifikasi Bendahara dan masuk ke Meja PPSPM untuk pengujian SPM.',
    type: 'info',
    category: 'disposisi',
    targetRole: ['ppspm', 'kpa', 'superadmin'],
    targetNip: ['198005122002121001'], // Solikhin / KPA
    transactionId: 'spj-008',
    no_spm: '00120T',
    link: '/pengajuan-spj/spj-008',
    timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000).toISOString(), // 6 jam yang lalu
    isRead: true
  },
  {
    id: 'notif-005',
    title: 'Dana SP2D Telah Terbit & Cair (Arsip)',
    message: 'Selamat! Pembayaran SPJ No. 00001A senilai Rp 37.681.800 telah selesai diproses dan berkas fisik tersimpan di Meja Arsip Keuangan.',
    type: 'success',
    category: 'pencairan',
    targetRole: ['all'],
    transactionId: 'spj-002',
    no_spm: '00001A',
    link: '/pengajuan-spj/spj-002',
    timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(), // 1 hari yang lalu
    isRead: true
  }
];

export function NotificationProvider({ children }) {
  const { currentUser, transactions } = useAuth();
  const { rpdReminderStatus } = usePok();

  // Load notifikasi tersimpan atau gunakan initial
  const [notifications, setNotifications] = useState(() => {
    try {
      const saved = localStorage.getItem('sigap_local_notifications_v1');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      console.error('Gagal memuat notifikasi dari localStorage:', e);
    }
    return INITIAL_NOTIFICATIONS;
  });

  // State untuk Toast interaktif (muncul sementara di pojok layar)
  const [activeToasts, setActiveToasts] = useState([]);

  // Simpan ke localStorage saat ada perubahan
  useEffect(() => {
    try {
      localStorage.setItem('sigap_local_notifications_v1', JSON.stringify(notifications));
    } catch (e) {
      console.error('Gagal menyimpan notifikasi ke localStorage:', e);
    }
  }, [notifications]);

  // Hidrasi & Realtime listener Notifikasi dari Supabase
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let active = true;
    fetchNotificationsCloud().then(cloudList => {
      if (!active || cloudList === null) return;
      if (cloudList.length > 0) {
        setNotifications(cloudList);
      } else if (notifications.length > 0) {
        upsertNotificationsBatchCloud(notifications);
      }
    });

    const channel = supabase
      .channel('sigap-notif-realtime')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notifikasi' },
        (payload) => {
          const r = payload.new;
          if (!r?.id) return;
          const mapped = {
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
          };
          setNotifications(prev => (prev.some(n => n.id === mapped.id) ? prev : [mapped, ...prev]));
        }
      )
      .subscribe();

    return () => {
      active = false;
      try {
        supabase.removeChannel(channel);
      } catch (e) { }
    };
  }, []);

  // Otomatis buat/perbarui pengingat pemutakhiran RPD 3-bulanan di Lonceng Notifikasi
  useEffect(() => {
    if (!currentUser || !rpdReminderStatus) return;

    const targetRoles = ['superadmin', 'kpa', 'ppk', 'ppspm', 'bendahara', 'pj_kegiatan'];
    const reminderId = `notif-rpd-3bln-${rpdReminderStatus.alertTargetKey}`;

    if (rpdReminderStatus.phase === 'done') {
      // Tandai sudah dibaca jika triwulan berjalan sudah dikonfirmasi selesai update
      setNotifications(prev => {
        const doneId = `notif-rpd-3bln-${rpdReminderStatus.currentQuarterKey}`;
        let changed = false;
        const next = prev.map(n => {
          if (n.id === doneId && !n.isRead) {
            changed = true;
            return { ...n, isRead: true };
          }
          return n;
        });
        return changed ? next : prev;
      });
      return;
    }

    const notifType = rpdReminderStatus.phase === 'open' ? 'alert' : 'warning';
    setNotifications(prev => {
      const existing = prev.find(n => n.id === reminderId);
      if (existing) {
        if (existing.title === rpdReminderStatus.headline && existing.message === rpdReminderStatus.detail) {
          return prev;
        }
        return prev.map(n => n.id === reminderId ? { ...n, title: rpdReminderStatus.headline, message: rpdReminderStatus.detail, type: notifType } : n);
      }

      const newReminderNotif = {
        id: reminderId,
        title: `🗓️ ${rpdReminderStatus.headline}`,
        message: rpdReminderStatus.detail,
        type: notifType,
        category: 'rpd_reminder',
        targetRole: targetRoles,
        no_spm: 'RPD-3BLN',
        link: '/pok-rpd',
        timestamp: new Date().toISOString(),
        isRead: false
      };
      return [newReminderNotif, ...prev];
    });
  }, [currentUser, rpdReminderStatus]);

  // Tambahkan Toast baru dengan auto-dismiss 5 detik
  const triggerToast = useCallback((toastData) => {
    const toastId = 'toast-' + Date.now() + '-' + Math.random().toString(36).substr(2, 4);
    const newToast = {
      id: toastId,
      ...toastData,
      createdAt: Date.now()
    };

    setActiveToasts(prev => [newToast, ...prev.slice(0, 3)]); // Maksimal 4 toast bersamaan

    setTimeout(() => {
      setActiveToasts(prev => prev.filter(t => t.id !== toastId));
    }, 5500);
  }, []);

  const dismissToast = useCallback((toastId) => {
    setActiveToasts(prev => prev.filter(t => t.id !== toastId));
  }, []);

  // Helper penentuan apakah notifikasi ditujukan ke pengguna tertentu
  const isNotificationForUser = useCallback((n, user) => {
    if (!user || !n) return false;
    if (user.role === 'superadmin') return true;
    if (n.targetRole?.includes('all')) return true;

    const matchNip = Array.isArray(n.targetNip) && user.nip_baru && n.targetNip.includes(user.nip_baru);
    if (matchNip) return true;

    const userNameLower = String(user.nama || '').trim().toLowerCase();
    const matchExactName = Array.isArray(n.targetNames) && userNameLower &&
      n.targetNames.some(tn => String(tn || '').trim().toLowerCase() === userNameLower);
    if (matchExactName) return true;

    if (Array.isArray(n.targetRole) && n.targetRole.includes(user.role)) {
      return true;
    }

    // Fallback untuk notifikasi revisi lama yang hanya menyimpan nama di pesan tanpa targetNip/targetNames
    if (n.category === 'revisi' && n.message && user.nama && !n.targetNip?.length && !n.targetNames?.length) {
      return n.message.toLowerCase().includes(user.nama.toLowerCase().split(' ')[0]);
    }
    return false;
  }, []);

  // Fungsi menambah notifikasi baru ke sistem
  const addNotification = useCallback(({
    title,
    message,
    type = 'info',
    category = 'disposisi',
    targetRole = ['all'],
    targetNip = [],
    targetNames = [],
    transactionId = null,
    no_spm = null,
    link = '/pengajuan-spj'
  }) => {
    const newNotif = {
      id: 'notif-' + Date.now() + '-' + Math.random().toString(36).substr(2, 5),
      title,
      message,
      type,
      category,
      targetRole,
      targetNip,
      targetNames,
      transactionId,
      no_spm,
      link,
      timestamp: new Date().toISOString(),
      isRead: false
    };

    setNotifications(prev => [newNotif, ...prev]);
    upsertNotificationCloud(newNotif);

    // Tampilkan toast pop-up HANYA jika relevan dengan user yang sedang aktif saat ini
    if (!currentUser || isNotificationForUser(newNotif, currentUser)) {
      triggerToast({
        title,
        message,
        type,
        link,
        no_spm
      });
    }

    return newNotif;
  }, [triggerToast, currentUser, isNotificationForUser]);

  // Tandai notifikasi spesifik sebagai sudah dibaca
  const markAsRead = useCallback((notifId) => {
    let targetObj = null;
    setNotifications(prev => prev.map(n => {
      if (n.id === notifId) {
        targetObj = { ...n, isRead: true };
        return targetObj;
      }
      return n;
    }));
    if (targetObj) upsertNotificationCloud(targetObj);
  }, []);

  // Tandai semua notifikasi relevan user sebagai sudah dibaca
  const markAllAsRead = useCallback(() => {
    if (!currentUser) return;
    const changed = [];
    setNotifications(prev => prev.map(n => {
      if (isNotificationForUser(n, currentUser) && !n.isRead) {
        const up = { ...n, isRead: true };
        changed.push(up);
        return up;
      }
      return n;
    }));
    if (changed.length > 0) upsertNotificationsBatchCloud(changed);
  }, [currentUser, isNotificationForUser]);

  // Hapus notifikasi
  const deleteNotification = useCallback((notifId) => {
    setNotifications(prev => prev.filter(n => n.id !== notifId));
    if (isSupabaseConfigured && supabase) {
      supabase.from('notifikasi').delete().eq('id', notifId).then(() => {});
    }
  }, []);

  // Bersihkan semua notifikasi
  const clearAllNotifications = useCallback(() => {
    setNotifications([]);
  }, []);

  // Filter notifikasi yang berhak dilihat oleh currentUser
  const userNotifications = useMemo(() => {
    if (!currentUser) return [];
    return notifications.filter(n => isNotificationForUser(n, currentUser));
  }, [notifications, currentUser, isNotificationForUser]);

  // Hitung jumlah notifikasi yang belum dibaca (unread count)
  const unreadCount = useMemo(() => {
    return userNotifications.filter(n => !n.isRead).length;
  }, [userNotifications]);

  // Simulasi notifikasi cepat (berguna untuk pengujian langsung oleh pengguna)
  const simulateIncomingNotification = useCallback(() => {
    const roles = ['bendahara', 'ppk', 'ppspm', 'pegawai'];
    const randomRole = roles[Math.floor(Math.random() * roles.length)];
    const randomSPM = `00${Math.floor(100 + Math.random() * 900)}A`;

    addNotification({
      title: `⚡ Simulasi: Berkas Baru Masuk ke Meja SPJ`,
      message: `Berkas SPM No. ${randomSPM} baru saja diteruskan dan siap diproses oleh penanggung jawab terkait.`,
      type: 'info',
      category: 'disposisi',
      targetRole: ['all'],
      no_spm: randomSPM,
      link: '/pengajuan-spj'
    });
  }, [addNotification]);

  const value = {
    notifications: userNotifications,
    rawNotifications: notifications,
    unreadCount,
    activeToasts,
    addNotification,
    markAsRead,
    markAllAsRead,
    deleteNotification,
    clearAllNotifications,
    dismissToast,
    triggerToast,
    simulateIncomingNotification
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return context;
}
