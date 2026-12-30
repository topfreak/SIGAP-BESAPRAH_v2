import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plus,
  ShieldCheck,
  Clock,
  FileText,
  Coins,
  Briefcase,
  CheckCircle2,
  X,
  Trash2,
  ExternalLink,
  Users2,
  Pencil
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePok } from '../context/PokContext';
import { TIM_KERJA_LIST } from '../lib/seedData';
import { loadMitraContracts, loadPpkSchedules, savePpkSchedules, formatPeriodeBulanLabel } from '../lib/mitraData';
import { getContractYear, getScheduleYear } from '../lib/fiscalYear';
import { NAMA_BULAN } from '../lib/pokRpdData';

const HARI_MINGGU = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

const CATEGORY_STYLES = {
  draft_spj: {
    label: 'Draft SPJ & Petugas',
    pill: 'bg-violet-100 text-violet-950 border-violet-300',
    dot: 'bg-violet-600'
  },
  spk_kontrak: {
    label: 'Batas SPK / BAST Mitra',
    pill: 'bg-indigo-100 text-indigo-900 border-indigo-200',
    dot: 'bg-indigo-600'
  },
  verifikasi_ppk: {
    label: 'Verifikasi Komitmen PPK',
    pill: 'bg-purple-100 text-purple-900 border-purple-200',
    dot: 'bg-purple-700'
  },
  pencairan_dana: {
    label: 'Jadwal Cair LS/GUP',
    pill: 'bg-cyan-100 text-cyan-900 border-cyan-200',
    dot: 'bg-cyan-600'
  },
  jadwal_rpd: {
    label: 'Jadwal RPD & Triwulan',
    pill: 'bg-amber-100 text-amber-900 border-amber-200',
    dot: 'bg-amber-600'
  },
  kegiatan_umum: {
    label: 'Jadwal Kegiatan Survei',
    pill: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    dot: 'bg-emerald-600'
  }
};

export default function JadwalKegiatanPage() {
  const { currentUser, transactions, selectedYear } = useAuth();
  const { pokAccounts, rpdReminderStatus } = usePok();

  const today = new Date();
  const getDefaultDateForYear = (yr) => (yr === today.getFullYear() ? today.toISOString().split('T')[0] : `${yr}-01-01`);
  const [viewYear, setViewYear] = useState(selectedYear || today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getFullYear() === selectedYear ? today.getMonth() : 0); // 0-11
  const [selectedDateISO, setSelectedDateISO] = useState(() => getDefaultDateForYear(selectedYear || today.getFullYear()));
  const [filterCategory, setFilterCategory] = useState('Semua');

  const [ppkSchedules, setPpkSchedules] = useState(() => loadPpkSchedules());
  const [showAddModal, setShowAddModal] = useState(false);
  const [newAgenda, setNewAgenda] = useState({
    tanggal: getDefaultDateForYear(selectedYear || today.getFullYear()),
    judul: '',
    kategori: 'Verifikasi Komitmen PPK',
    tim_kerja: 'Umum',
    catatan: ''
  });

  useEffect(() => {
    setViewYear(selectedYear);
    if (selectedYear === today.getFullYear()) {
      setViewMonth(today.getMonth());
      setSelectedDateISO(today.toISOString().split('T')[0]);
    } else {
      setViewMonth(0);
      setSelectedDateISO(`${selectedYear}-01-01`);
    }
  }, [selectedYear]);

  const isFirstScheduleMount = useRef(true);
  const [cloudTick, setCloudTick] = useState(0);

  useEffect(() => {
    if (isFirstScheduleMount.current) {
      isFirstScheduleMount.current = false;
      return;
    }
    savePpkSchedules(ppkSchedules, true);
  }, [ppkSchedules]);

  useEffect(() => {
    const handleCloudSynced = () => {
      setPpkSchedules(loadPpkSchedules());
      setCloudTick(c => c + 1);
    };
    window.addEventListener('sigap-mitra-synced', handleCloudSynced);
    return () => window.removeEventListener('sigap-mitra-synced', handleCloudSynced);
  }, []);

  const role = currentUser?.role || 'pegawai';
  const isPpkMode = role === 'ppk' || role === 'superadmin';

  // Gabungkan semua agenda nyata dari Kontrak Mitra, Antrean SPJ, Pencairan LS/GUP, Target RPD, dan Jadwal Manual PPK (terisolasi per Tahun Anggaran)
  const allEvents = useMemo(() => {
    const events = [];
    const contracts = loadMitraContracts().filter(c => getContractYear(c) === selectedYear);

    // 1. Batas Waktu Kontrak SPK & BAST Mitra (Terkonsolidasi Per Bulan)
    contracts.forEach(c => {
      const taskCount = Array.isArray(c.daftar_tugas) ? c.daftar_tugas.length : 1;
      const monthLabel = formatPeriodeBulanLabel(c.periode_bulan);
      if (c.tanggal_mulai) {
        events.push({
          id: `spk-start-${c.id}`,
          tanggal: c.tanggal_mulai,
          judul: `Mulai SPK (${monthLabel}): ${c.mitra_nama}`,
          deskripsi: `${taskCount} Uraian Tugas (${c.peran}) • No. ${c.nomor_spk}`,
          category: 'spk_kontrak',
          tim: c.tim_kerja,
          periodeBulan: c.periode_bulan,
          link: `/monitoring-mitra?bulan=${c.periode_bulan || ''}`
        });
      }
      if (c.tanggal_selesai) {
        events.push({
          id: `spk-end-${c.id}`,
          tanggal: c.tanggal_selesai,
          judul: `Batas BAST (${monthLabel}): ${c.mitra_nama}`,
          deskripsi: `${taskCount} Uraian Tugas • Status BAST: ${c.status_bast}`,
          category: 'spk_kontrak',
          tim: c.tim_kerja,
          periodeBulan: c.periode_bulan,
          link: `/monitoring-mitra?bulan=${c.periode_bulan || ''}`
        });
      }
    });

    // 2. Draft SPJ Pra-Kegiatan + Daftar Petugas Terlibat, SPJ di PPK & Jadwal Pencairan LS/GUP
    transactions.forEach(tx => {
      const petugas = tx.personel_kegiatan?.petugas_lapangan || [];
      const peranLabel = tx.personel_kegiatan?.jenis_peran_petugas || '';
      const startIso = tx.tanggal_mulai_kegiatan || tx.tanggal_terima || today.toISOString().split('T')[0];
      const periodeBulan = tx.periode_bulan || startIso.slice(0, 7);

      if (tx.status_dokumen === 'Draft' || tx.status_dokumen === 'Perlu Perbaikan' || petugas.length > 0) {
        const isDraftOrRev = tx.status_dokumen === 'Draft' || tx.status_dokumen === 'Perlu Perbaikan';
        events.push({
          id: `spj-plan-${tx.id}`,
          tanggal: startIso,
          judul: `${tx.status_dokumen === 'Draft' ? '[Draft SPJ]' : `[${tx.status_dokumen}]`} ${tx.uraian_kegiatan}`,
          deskripsi: `PJ: ${tx.pj_nama || '-'}${peranLabel ? ` • Peran: ${peranLabel}` : ''} • ${petugas.length} petugas terlibat (Rp ${Number(tx.jumlah_pengeluaran || 0).toLocaleString('id-ID')})`,
          category: isDraftOrRev ? 'draft_spj' : 'kegiatan_umum',
          tim: tx.tim_kerja,
          txId: tx.id,
          periodeBulan,
          pjNama: tx.pj_nama,
          peranLabel,
          petugasList: petugas,
          link: `/pengajuan-spj/${tx.id}`,
          editLink: `/pengajuan-spj/baru?edit=${tx.id}`,
          spkLink: `/monitoring-mitra?bulan=${periodeBulan}`
        });
      }

      if (tx.status_dokumen === 'Di PPK') {
        events.push({
          id: `ppk-tx-${tx.id}`,
          tanggal: tx.tanggal_terima || today.toISOString().split('T')[0],
          judul: `Verifikasi Komitmen PPK: ${tx.no_spm_spp || tx.no_pengajuan}`,
          deskripsi: `${tx.uraian_kegiatan} • Tim ${tx.tim_kerja} (Rp ${Number(tx.jumlah_pengeluaran || 0).toLocaleString('id-ID')})`,
          category: 'verifikasi_ppk',
          tim: tx.tim_kerja,
          txId: tx.id,
          petugasList: petugas,
          link: `/pengajuan-spj/${tx.id}`
        });
      }
      if (tx.status_dokumen === 'Menunggu Pencairan' || tx.estimasi_cair_tanggal) {
        const tglCair = tx.estimasi_cair_tanggal || tx.tanggal_sp2d || tx.tanggal_proses;
        if (tglCair) {
          events.push({
            id: `cair-${tx.id}`,
            tanggal: tglCair,
            judul: `Cair ${tx.mekanisme_ls_gup || 'SPM'}: ${tx.no_spm_spp || tx.no_pengajuan}`,
            deskripsi: `${tx.uraian_kegiatan} • Rp ${Number(tx.jumlah_pembayaran || 0).toLocaleString('id-ID')} (${tx.status_dokumen})`,
            category: 'pencairan_dana',
            tim: tx.tim_kerja,
            link: `/pengajuan-spj/${tx.id}`
          });
        }
      }
    });

    // 3. Agenda Bulanan Khusus PPK (Manual + RPD Milestone — terisolasi per Tahun Anggaran)
    ppkSchedules
      .filter(s => getScheduleYear(s) === selectedYear)
      .forEach(s => {
        events.push({
          id: s.id,
          tanggal: s.tanggal,
          judul: s.judul,
          deskripsi: s.catatan || s.kategori,
          category: s.kategori === 'Jadwal RPD' ? 'jadwal_rpd' : 'verifikasi_ppk',
          tim: s.tim_kerja,
          isManual: true
        });
      });

    // 4. Target RPD Bulanan Aktif (tanggal 10 setiap bulan yang memiliki rencana penarikan)
    const rpdMonthTotal = pokAccounts.reduce((sum, acc) => sum + Number(acc.rpdBulanan?.[viewMonth] || 0), 0);
    if (rpdMonthTotal > 0 && viewYear === selectedYear) {
      const mStr = String(viewMonth + 1).padStart(2, '0');
      events.push({
        id: `rpd-target-${viewYear}-${viewMonth}`,
        tanggal: `${viewYear}-${mStr}-10`,
        judul: `Target Penarikan RPD ${NAMA_BULAN[viewMonth]}`,
        deskripsi: `Total rencana penarikan dana satker bulan ${NAMA_BULAN[viewMonth]}: Rp ${rpdMonthTotal.toLocaleString('id-ID')}`,
        category: 'jadwal_rpd',
        tim: 'Semua Tim',
        link: '/pok-rpd'
      });
    }

    // 5. Jendela Update RPD 3-Bulanan
    if (rpdReminderStatus?.currentQ?.windowStart && viewYear === selectedYear && pokAccounts.length > 0) {
      const qMonth = String(rpdReminderStatus.currentQ.windowStart).padStart(2, '0');
      events.push({
        id: `rpd-q-${rpdReminderStatus.currentQuarterKey}`,
        tanggal: `${viewYear}-${qMonth}-05`,
        judul: `Pemutakhiran RPD ${rpdReminderStatus.currentQ.label}`,
        deskripsi: `Jendela revisi Halaman III DIPA SAKTI (${rpdReminderStatus.currentQ.windowLabel})`,
        category: 'jadwal_rpd',
        tim: 'PPK & Ketua Tim',
        link: '/pok-rpd'
      });
    }

    return events;
  }, [transactions, pokAccounts, ppkSchedules, viewMonth, viewYear, rpdReminderStatus, cloudTick, selectedYear]);

  const filteredEvents = useMemo(() => {
    if (filterCategory === 'Semua') return allEvents;
    return allEvents.filter(e => e.category === filterCategory);
  }, [allEvents, filterCategory]);

  // Kalender Grid Calculation
  const calendarDays = useMemo(() => {
    const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells = [];

    for (let i = 0; i < firstDayOfMonth; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const dayEvents = filteredEvents.filter(e => e.tanggal === iso);
      cells.push({ day, iso, events: dayEvents });
    }
    return cells;
  }, [viewYear, viewMonth, filteredEvents]);

  const monthEvents = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    return filteredEvents
      .filter(e => e.tanggal.startsWith(prefix))
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  }, [filteredEvents, viewYear, viewMonth]);

  const selectedDayEvents = useMemo(() => {
    return filteredEvents.filter(e => e.tanggal === selectedDateISO);
  }, [filteredEvents, selectedDateISO]);

  // Ringkasan khusus PPK untuk bulan yang dilihat
  const ppkMonthMetrics = useMemo(() => {
    const prefix = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-`;
    const spkBulanIni = allEvents.filter(e => e.category === 'spk_kontrak' && e.tanggal.startsWith(prefix)).length;
    const antreanPpk = transactions.filter(t => t.status_dokumen === 'Di PPK').length;
    const cairBulanIni = allEvents.filter(e => e.category === 'pencairan_dana' && e.tanggal.startsWith(prefix)).length;
    const rpdBulanIni = pokAccounts.reduce((s, a) => s + Number(a.rpdBulanan?.[viewMonth] || 0), 0);
    return { spkBulanIni, antreanPpk, cairBulanIni, rpdBulanIni };
  }, [allEvents, transactions, pokAccounts, viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear(y => y - 1);
    } else {
      setViewMonth(m => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear(y => y + 1);
    } else {
      setViewMonth(m => m + 1);
    }
  };

  const handleAddAgenda = (e) => {
    e.preventDefault();
    if (!newAgenda.judul.trim()) return;
    const item = {
      id: `ppk-sch-${Date.now()}`,
      ...newAgenda
    };
    setPpkSchedules(prev => [item, ...prev]);
    setSelectedDateISO(newAgenda.tanggal);
    setShowAddModal(false);
    setNewAgenda({
      tanggal: selectedDateISO,
      judul: '',
      kategori: 'Verifikasi Komitmen PPK',
      tim_kerja: 'Umum',
      catatan: ''
    });
  };

  const handleDeleteManualAgenda = (id) => {
    setPpkSchedules(prev => prev.filter(s => s.id !== id));
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto font-sans">
      {/* Header */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#250b52] via-[#3b127c] to-[#521b9d] text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-purple-200 text-[10px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
            <span>{isPpkMode ? 'MODE KHUSUS PPK • JADWAL KOMITMEN, SPK & RPD BULANAN' : 'KALENDER KEGIATAN TERPADU BPS KAB. SAMBAS'}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2.5">
            <CalendarIcon className="w-6 h-6 text-amber-300" />
            <span>{isPpkMode ? 'Jadwal Kegiatan Bulanan PPK' : 'Kalender Kegiatan & Pencairan'} (T.A. {selectedYear})</span>
          </h1>
          <p className="text-xs text-purple-200 max-w-2xl">
            Pantau linimasa pelaksanaan kegiatan, batas waktu kontrak SPK/BAST mitra, antrean verifikasi PPK, target RPD bulanan, serta jadwal pencairan LS H+2 & GUP Hari H.
          </p>
        </div>

        {isPpkMode && (
          <button
            type="button"
            onClick={() => {
              setNewAgenda(p => ({ ...p, tanggal: selectedDateISO }));
              setShowAddModal(true);
            }}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-purple-950 font-extrabold text-xs shadow-md transition flex items-center gap-1.5 self-start lg:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>+ Tambah Jadwal Komitmen PPK</span>
          </button>
        )}
      </div>

      {/* Ringkasan Bulanan Khusus PPK */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-purple-100 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold uppercase">
            <span>Agenda SPK / BAST ({NAMA_BULAN[viewMonth]})</span>
            <Briefcase className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-black text-indigo-950">{ppkMonthMetrics.spkBulanIni} Jadwal</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Mulai & jatuh tempo kontrak mitra</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-purple-100 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold uppercase">
            <span>Antrean Verifikasi PPK</span>
            <Clock className="w-4 h-4 text-purple-700" />
          </div>
          <p className="mt-2 text-2xl font-black text-purple-950">{ppkMonthMetrics.antreanPpk} Berkas</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Menunggu peninjauan komitmen</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-purple-100 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold uppercase">
            <span>Jadwal Cair LS/GUP</span>
            <FileText className="w-4 h-4 text-cyan-700" />
          </div>
          <p className="mt-2 text-2xl font-black text-cyan-900">{ppkMonthMetrics.cairBulanIni} SPJ</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Terjadwal pada bulan terpilih</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-purple-100 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold uppercase">
            <span>Target RPD {NAMA_BULAN[viewMonth]}</span>
            <Coins className="w-4 h-4 text-amber-600" />
          </div>
          <p className="mt-2 text-lg font-black text-slate-900 font-mono truncate">
            Rp {ppkMonthMetrics.rpdBulanIni.toLocaleString('id-ID')}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Total rencana penarikan dana</p>
        </div>
      </div>

      {/* Filter Kategori + Navigasi Bulan */}
      <div className="p-4 rounded-2xl bg-white border border-purple-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrevMonth}
            className="p-2 rounded-xl border border-purple-200 hover:bg-purple-50 text-purple-900"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <h2 className="text-base font-black text-slate-900 min-w-[170px] text-center">
            {NAMA_BULAN[viewMonth]} {viewYear}
          </h2>
          <button
            type="button"
            onClick={handleNextMonth}
            className="p-2 rounded-xl border border-purple-200 hover:bg-purple-50 text-purple-900"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              const now = new Date();
              setViewYear(now.getFullYear());
              setViewMonth(now.getMonth());
              setSelectedDateISO(now.toISOString().split('T')[0]);
            }}
            className="ml-2 px-3 py-1.5 rounded-xl bg-purple-100 text-purple-900 font-bold text-xs hover:bg-purple-200"
          >
            Hari Ini
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilterCategory('Semua')}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition ${
              filterCategory === 'Semua' ? 'bg-purple-800 text-white' : 'bg-slate-100 text-slate-700 hover:bg-purple-50'
            }`}
          >
            Semua
          </button>
          {Object.entries(CATEGORY_STYLES)
            .filter(([k]) => k !== 'kegiatan_umum')
            .map(([key, cfg]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilterCategory(key)}
                className={`px-3 py-1.5 rounded-xl text-[11px] font-bold transition flex items-center gap-1.5 ${
                  filterCategory === key ? 'bg-purple-800 text-white' : 'bg-slate-100 text-slate-700 hover:bg-purple-50'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
                <span>{cfg.label}</span>
              </button>
            ))}
        </div>
      </div>

      {/* Grid Kalender Bulanan + Panel Detail Harian */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-3xl border border-purple-100 shadow-sm p-4 sm:p-5">
          <div className="grid grid-cols-7 gap-1.5 text-center text-[11px] font-extrabold text-slate-500 uppercase pb-2 border-b border-purple-50">
            {HARI_MINGGU.map(h => (
              <div key={h} className="py-1">{h}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1.5 pt-2">
            {calendarDays.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="min-h-[82px] rounded-xl bg-slate-50/40" />;
              }
              const isSelected = cell.iso === selectedDateISO;
              const isToday = cell.iso === today.toISOString().split('T')[0];

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDateISO(cell.iso)}
                  className={`min-h-[82px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition ${
                    isSelected
                      ? 'bg-purple-50 border-purple-600 ring-2 ring-purple-300'
                      : isToday
                        ? 'bg-amber-50/60 border-amber-300'
                        : 'bg-white border-purple-100 hover:border-purple-300'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className={`text-xs font-extrabold ${
                      isSelected ? 'text-purple-900' : isToday ? 'text-amber-900' : 'text-slate-700'
                    }`}>
                      {cell.day}
                    </span>
                    {cell.events.length > 0 && (
                      <span className="px-1.5 py-0.2 rounded-full bg-purple-700 text-white text-[9px] font-bold">
                        {cell.events.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-0.5 w-full mt-1">
                    {cell.events.slice(0, 2).map(ev => {
                      const st = CATEGORY_STYLES[ev.category] || CATEGORY_STYLES.verifikasi_ppk;
                      return (
                        <div
                          key={ev.id}
                          className={`text-[9px] font-bold px-1 py-0.5 rounded border truncate ${st.pill}`}
                          title={ev.judul}
                        >
                          {ev.judul}
                        </div>
                      );
                    })}
                    {cell.events.length > 2 && (
                      <div className="text-[9px] font-semibold text-purple-700 pl-0.5">
                        +{cell.events.length - 2} lainnya
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Panel Kanan: Detail Tanggal Dipilih + Daftar Agenda Bulan Ini */}
        <div className="space-y-4">
          <div className="bg-white rounded-3xl border border-purple-100 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-purple-50 pb-2.5">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Agenda Tanggal</h3>
                <p className="text-xs font-mono font-bold text-purple-700">{selectedDateISO}</p>
              </div>
              {isPpkMode && (
                <button
                  type="button"
                  onClick={() => {
                    setNewAgenda(p => ({ ...p, tanggal: selectedDateISO }));
                    setShowAddModal(true);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-900 text-[11px] font-bold"
                >
                  + Agenda
                </button>
              )}
            </div>

            {selectedDayEvents.length === 0 ? (
              <p className="text-xs text-slate-400 italic py-4 text-center">
                Tidak ada jadwal khusus pada tanggal ini.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {selectedDayEvents.map(ev => {
                  const st = CATEGORY_STYLES[ev.category] || CATEGORY_STYLES.verifikasi_ppk;
                  return (
                    <div key={ev.id} className="p-3 rounded-2xl bg-purple-50/40 border border-purple-100 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold border ${st.pill}`}>
                          {st.label}
                        </span>
                        {ev.isManual && isPpkMode && (
                          <button
                            type="button"
                            onClick={() => handleDeleteManualAgenda(ev.id)}
                            className="text-rose-600 hover:text-rose-800"
                            title="Hapus agenda"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs font-extrabold text-slate-900">{ev.judul}</p>
                      <p className="text-[11px] text-slate-600 leading-snug">{ev.deskripsi}</p>
                      {Array.isArray(ev.petugasList) && ev.petugasList.length > 0 && (
                        <div className="pt-1.5 mt-1 border-t border-purple-100/80 space-y-1">
                          <span className="text-[10px] font-bold text-purple-900 flex items-center gap-1">
                            <Users2 className="w-3 h-3" />
                            <span>Petugas Terlibat ({ev.petugasList.length}):</span>
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {ev.petugasList.map((pt, i) => (
                              <span
                                key={pt.uid || i}
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                  pt.isMitra
                                    ? 'bg-purple-100 text-purple-900 border-purple-200'
                                    : 'bg-indigo-100 text-indigo-900 border-indigo-200'
                                }`}
                              >
                                {pt.nama} ({pt.peran_kegiatan || 'Petugas'} • {pt.volume || 1} {pt.satuan || 'Dok'})
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
                        <span className="text-[10px] font-semibold text-slate-500">Tim: {ev.tim || '-'}</span>
                        <div className="flex items-center gap-2">
                          {ev.spkLink && (
                            <Link
                              to={ev.spkLink}
                              className="text-[10px] font-bold text-indigo-700 hover:underline"
                            >
                              SPK/BAST
                            </Link>
                          )}
                          {ev.editLink && (
                            <Link
                              to={ev.editLink}
                              className="text-[10px] font-bold text-amber-700 hover:underline inline-flex items-center gap-0.5"
                            >
                              <Pencil className="w-2.5 h-2.5" />
                              <span>Edit SPJ</span>
                            </Link>
                          )}
                          {ev.link && (
                            <Link
                              to={ev.link}
                              className="text-[10px] font-bold text-purple-700 hover:underline inline-flex items-center gap-1"
                            >
                              <span>Buka</span>
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Daftar Ringkas Bulan Ini */}
          <div className="bg-white rounded-3xl border border-purple-100 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-extrabold text-slate-900 border-b border-purple-50 pb-2">
              Linimasa {NAMA_BULAN[viewMonth]} ({monthEvents.length} Agenda)
            </h3>
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {monthEvents.map(ev => {
                const st = CATEGORY_STYLES[ev.category] || CATEGORY_STYLES.verifikasi_ppk;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => setSelectedDateISO(ev.tanggal)}
                    className="w-full text-left p-2.5 rounded-xl border border-purple-50 hover:bg-purple-50/50 transition flex items-start gap-2.5"
                  >
                    <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${st.dot}`} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[10px] font-mono font-bold text-purple-800">{ev.tanggal}</span>
                        <span className="text-[9px] text-slate-400 truncate">{ev.tim}</span>
                      </div>
                      <p className="text-xs font-bold text-slate-800 truncate">{ev.judul}</p>
                    </div>
                  </button>
                );
              })}
              {monthEvents.length === 0 && (
                <p className="text-xs text-slate-400 italic text-center py-4">
                  Belum ada agenda pada bulan ini.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modal Tambah Agenda Khusus PPK */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-purple-200 w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-purple-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                Tambah Jadwal Kegiatan / Komitmen PPK
              </h3>
              <button onClick={() => setShowAddModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddAgenda} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tanggal Agenda *</label>
                  <input
                    type="date"
                    required
                    value={newAgenda.tanggal}
                    onChange={(e) => setNewAgenda(p => ({ ...p, tanggal: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Kategori Jadwal</label>
                  <select
                    value={newAgenda.kategori}
                    onChange={(e) => setNewAgenda(p => ({ ...p, kategori: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  >
                    <option value="Verifikasi Komitmen PPK">Verifikasi Komitmen PPK</option>
                    <option value="Jadwal RPD">Jadwal RPD</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Judul Agenda / Batas Kontrak *</label>
                <input
                  required
                  value={newAgenda.judul}
                  onChange={(e) => setNewAgenda(p => ({ ...p, judul: e.target.value }))}
                  placeholder="Contoh: Batas Pemeriksaan SPK & Komitmen Pengolahan"
                  className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                />
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Tim Kerja Terkait</label>
                <select
                  value={newAgenda.tim_kerja}
                  onChange={(e) => setNewAgenda(p => ({ ...p, tim_kerja: e.target.value }))}
                  className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                >
                  {TIM_KERJA_LIST.map(t => (
                    <option key={t.id} value={t.id}>{t.nama}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Catatan PPK</label>
                <textarea
                  rows={2}
                  value={newAgenda.catatan}
                  onChange={(e) => setNewAgenda(p => ({ ...p, catatan: e.target.value }))}
                  className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-purple-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold shadow-md"
                >
                  Simpan ke Jadwal PPK
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
