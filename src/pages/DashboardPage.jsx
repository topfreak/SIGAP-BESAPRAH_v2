import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FileSpreadsheet,
  FilePlus2,
  CheckCircle2,
  AlertCircle,
  TrendingUp,
  FileText,
  ShieldCheck,
  ArrowRight,
  ExternalLink,
  Crown,
  Layers,
  Gauge,
  Bell,
  Banknote,
  Clock,
  Users2,
  Calendar,
  HelpCircle,
  X,
  PieChart
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePok } from '../context/PokContext';
import { loadMitraContracts, loadMitraList } from '../lib/mitraData';
import { getContractYear } from '../lib/fiscalYear';
import { formatTanggalID } from '../lib/permissions';
import DashboardCharts from '../components/dashboard/DashboardCharts';

export default function DashboardPage() {
  const { currentUser, transactions, canAccess, selectedYear } = useAuth();
  const { pokAccounts, rekapSatker, metadata, rpdReminderStatus } = usePok();

  // Interaktivitas Dashboard
  const [kpiNominalMode, setKpiNominalMode] = useState('netto'); // 'netto' | 'bruto'
  const [danaTab, setDanaTab] = useState('asal'); // 'asal' | 'kelompok' | 'status'
  const [showDanaInfoModal, setShowDanaInfoModal] = useState(false);

  // Statistics
  const total = transactions.length;
  const sp2dCairList = useMemo(() => transactions.filter(t => t.status_dokumen === 'Selesai'), [transactions]);
  const menungguPencairanList = useMemo(() => transactions.filter(t => t.status_dokumen === 'Menunggu Pencairan'), [transactions]);
  const perluRevisiList = useMemo(() => transactions.filter(t => t.status_dokumen === 'Perlu Perbaikan'), [transactions]);
  const perluRevisi = perluRevisiList.length;

  // Rincian Nilai SPJ SIGAP (Bruto, Pajak, Netto)
  const spjTotals = useMemo(() => {
    const sumField = (list, field) => list.reduce((s, t) => s + (Number(t[field]) || 0), 0);
    return {
      allBruto: sumField(transactions, 'jumlah_pengeluaran'),
      allPajak: sumField(transactions, 'jumlah_potongan'),
      allNetto: sumField(transactions, 'jumlah_pembayaran'),
      cairBruto: sumField(sp2dCairList, 'jumlah_pengeluaran'),
      cairPajak: sumField(sp2dCairList, 'jumlah_potongan'),
      cairNetto: sumField(sp2dCairList, 'jumlah_pembayaran'),
      lsCairCount: sp2dCairList.filter(t => t.mekanisme_ls_gup === 'LS').length,
      gupCairCount: sp2dCairList.filter(t => t.mekanisme_ls_gup === 'GUP').length,
      nominalPencairanAntre: sumField(menungguPencairanList, 'jumlah_pembayaran')
    };
  }, [transactions, sp2dCairList, menungguPencairanList]);

  // Rincian Per Status Meja Kerja (Jumlah + Nominal Bruto/Netto + Mekanisme)
  const statusRows = useMemo(() => {
    const defs = [
      {
        key: 'Perlu Perbaikan',
        label: 'Meja PJ (Perlu Revisi / Draf)',
        tab: 'Perlu%20Perbaikan',
        badge: 'bg-amber-100 text-amber-900 border-amber-200',
        cardStyle: 'border-amber-200 bg-amber-50/40 text-amber-950',
        filterFn: t => t.status_dokumen === 'Perlu Perbaikan' || t.status_dokumen === 'Draft'
      },
      {
        key: 'Di PPK',
        label: 'Meja PPK (Komitmen)',
        tab: 'Di%20PPK',
        badge: 'bg-purple-100 text-purple-900 border-purple-200',
        cardStyle: 'border-purple-200 bg-purple-50/40 text-purple-950',
        filterFn: t => t.status_dokumen === 'Di PPK'
      },
      {
        key: 'Di Bendahara',
        label: 'Bendahara (LS/GUP & Pajak)',
        tab: 'Di%20Bendahara',
        badge: 'bg-blue-100 text-blue-900 border-blue-200',
        cardStyle: 'border-blue-200 bg-blue-50/40 text-blue-950',
        filterFn: t => t.status_dokumen === 'Di Bendahara'
      },
      {
        key: 'Di PPSPM',
        label: 'Meja PPSPM (Uji SPM)',
        tab: 'Di%20PPSPM',
        badge: 'bg-indigo-100 text-indigo-900 border-indigo-200',
        cardStyle: 'border-indigo-200 bg-indigo-50/40 text-indigo-950',
        filterFn: t => t.status_dokumen === 'Di PPSPM'
      },
      {
        key: 'Menunggu Pencairan',
        label: 'Jadwal / Siap Cair SPM',
        tab: 'Menunggu%20Pencairan',
        badge: 'bg-cyan-100 text-cyan-900 border-cyan-200',
        cardStyle: 'border-cyan-200 bg-cyan-50/40 text-cyan-950',
        filterFn: t => t.status_dokumen === 'Menunggu Pencairan'
      },
      {
        key: 'Selesai',
        label: 'SP2D Cair (Meja Arsip)',
        tab: 'Selesai',
        badge: 'bg-emerald-100 text-emerald-900 border-emerald-200',
        cardStyle: 'border-emerald-200 bg-emerald-50/40 text-emerald-950',
        filterFn: t => t.status_dokumen === 'Selesai'
      }
    ];

    return defs.map(d => {
      const items = transactions.filter(d.filterFn);
      const bruto = items.reduce((s, t) => s + (Number(t.jumlah_pengeluaran) || 0), 0);
      const pajak = items.reduce((s, t) => s + (Number(t.jumlah_potongan) || 0), 0);
      const netto = items.reduce((s, t) => s + (Number(t.jumlah_pembayaran) || 0), 0);
      const ls = items.filter(t => t.mekanisme_ls_gup === 'LS').length;
      const gup = items.filter(t => t.mekanisme_ls_gup === 'GUP').length;
      const unset = items.filter(t => !['LS', 'GUP'].includes(t.mekanisme_ls_gup)).length;
      return { ...d, count: items.length, bruto, pajak, netto, ls, gup, unset };
    });
  }, [transactions]);

  // Mitra & SPK/BAST snapshot (terisolasi per Tahun Anggaran aktif)
  const mitraSnapshot = useMemo(() => {
    const mitra = loadMitraList();
    const allContracts = loadMitraContracts();
    const contracts = allContracts.filter(c => getContractYear(c) === selectedYear);
    const bastPending = contracts.filter(c => !String(c.status_bast || '').toLowerCase().includes('selesai')).length;
    const totalHonorKontrak = contracts.reduce((s, c) => s + (Number(c.honor_bruto) || 0), 0);
    return {
      totalMitraAktif: mitra.filter(m => m.status_aktif === 'Aktif').length,
      totalKontrak: contracts.length,
      bastPending,
      totalHonorKontrak
    };
  }, [selectedYear]);

  const countMejaArsip = sp2dCairList.length;
  const countMejaPJ = statusRows[0]?.count || 0;
  const persenSelesai = total > 0 ? Math.round((countMejaArsip / total) * 100) : 0;
  const isSuperadmin = currentUser?.role === 'superadmin';

  const formatIDR = (val) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(val || 0);
  };

  // Persentase Bar DIPA
  const dipaBreakdown = useMemo(() => {
    const pagu = rekapSatker?.totalPagu || 1;
    const baseline = rekapSatker?.totalRealisasiBaseline || 0;
    const spjCair = rekapSatker?.totalRealisasiSpjSigap || 0;
    const onProgress = rekapSatker?.totalOnProgress || 0;
    const sisaBersih = Math.max(0, (rekapSatker?.totalSisa || 0) - onProgress);
    const pct = (v) => Math.round((v / pagu) * 1000) / 10;
    return {
      pagu,
      baseline,
      spjCair,
      onProgress,
      sisaBersih,
      pctBaseline: pct(baseline),
      pctSpjCair: pct(spjCair),
      pctOnProgress: pct(onProgress),
      pctSisaBersih: pct(sisaBersih)
    };
  }, [rekapSatker]);

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* 1. WELCOME & ACTION BANNER */}
      <div className="p-6 md:p-8 rounded-3xl bg-gradient-to-r from-[#22094c] via-[#35106e] to-[#551884] text-white shadow-xl relative overflow-hidden">
        <div className="absolute -right-12 -top-12 w-64 h-64 rounded-full bg-white/5 blur-2xl pointer-events-none" />
        <div className="absolute right-32 -bottom-16 w-48 h-48 rounded-full bg-purple-400/10 blur-xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-purple-200 text-xs font-semibold backdrop-blur-md border border-white/10">
              <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
              <span>SIGAP BESAPRAH • BPS KABUPATEN SAMBAS</span>
            </div>

            <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight flex items-center gap-2.5">
              <span>Selamat Datang, {currentUser?.nama}!</span>
              {isSuperadmin && <Crown className="w-6 h-6 text-amber-300 flex-shrink-0" title="Superadmin" />}
            </h1>

            <p className="text-xs text-purple-200/90 max-w-2xl leading-relaxed">
              Hak Akses: <strong className="text-amber-300 uppercase tracking-wide">{currentUser?.role}</strong>
              {currentUser?.jabatan ? ` — ${currentUser.jabatan}` : isSuperadmin ? ' — Administrator Sistem' : ''}.
              Dasbor memisahkan secara jelas <strong>Realisasi SPJ di Aplikasi SIGAP</strong> dan <strong>Total Serapan DIPA {pokAccounts?.length || 0} Akun RKK SAKTI</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {canAccess('/pengajuan-spj/baru') && (
              <Link
                to="/pengajuan-spj/baru"
                className="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-purple-950 font-bold text-xs shadow-md hover:shadow-lg transition-all flex items-center gap-2"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>+ Buat SPJ Baru</span>
              </Link>
            )}
            <Link
              to="/pengajuan-spj"
              className="h-10 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs border border-white/20 backdrop-blur-sm transition-all flex items-center gap-2"
            >
              <FileSpreadsheet className="w-4 h-4 text-purple-200" />
              <span>Daftar SPJ</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. KPI LINGKUP BERKAS SPJ APLIKASI SIGAP (DENGAN TOGGLE NETTO / BRUTO) */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-extrabold uppercase tracking-wider text-purple-950">
              Ringkasan Berkas SPJ yang Dikelola di SIGAP BESAPRAH
            </span>
            <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[10px] font-bold">
              Khusus Berkas SPJ Aplikasi
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="inline-flex items-center bg-white border border-purple-200 rounded-xl p-0.5 text-[11px] font-bold">
              <button
                type="button"
                onClick={() => setKpiNominalMode('netto')}
                className={`px-2.5 py-1 rounded-lg transition ${
                  kpiNominalMode === 'netto' ? 'bg-purple-800 text-white' : 'text-slate-600 hover:bg-purple-50'
                }`}
              >
                Nilai Netto (Terima)
              </button>
              <button
                type="button"
                onClick={() => setKpiNominalMode('bruto')}
                className={`px-2.5 py-1 rounded-lg transition ${
                  kpiNominalMode === 'bruto' ? 'bg-purple-800 text-white' : 'text-slate-600 hover:bg-purple-50'
                }`}
              >
                Nilai Bruto (Pagu)
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowDanaInfoModal(true)}
              className="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 border border-amber-200 text-[11px] font-bold inline-flex items-center gap-1 transition"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-700" />
              <span>Penjelasan Sumber Dana</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* KPI 1: Total Pengajuan SPJ */}
          <Link
            to="/pengajuan-spj"
            className="p-5 rounded-2xl bg-white border border-purple-100 hover:border-purple-300 shadow-xs hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Total Berkas SPJ SIGAP</span>
              <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center group-hover:scale-110 transition">
                <FileText className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">{total}</span>
              <span className="text-xs font-semibold text-slate-400">Berkas SPJ</span>
            </div>
            <div className="mt-2 text-[11px] text-purple-700 font-medium flex items-center justify-between">
              <span>{total - countMejaArsip} berjalan • {countMejaArsip} selesai</span>
              <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 transition" />
            </div>
          </Link>

          {/* KPI 2: Total Nilai SPJ SIGAP */}
          <div className="p-5 rounded-2xl bg-white border border-purple-100 hover:border-purple-300 shadow-xs hover:shadow-md transition-all">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Nilai SPJ ({kpiNominalMode === 'netto' ? 'Netto' : 'Bruto'})
              </span>
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <TrendingUp className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-1.5">
              <span className="text-xl font-black text-slate-900 truncate">
                {formatIDR(kpiNominalMode === 'netto' ? spjTotals.allNetto : spjTotals.allBruto)}
              </span>
            </div>
            <div className="mt-2 text-[11px] text-slate-500 truncate">
              {kpiNominalMode === 'netto'
                ? `Bruto: ${formatIDR(spjTotals.allBruto)} • Pajak: ${formatIDR(spjTotals.allPajak)}`
                : `Netto Diterima: ${formatIDR(spjTotals.allNetto)} • Pajak: ${formatIDR(spjTotals.allPajak)}`}
            </div>
          </div>

          {/* KPI 3: SPJ Cair via SIGAP (SP2D Selesai) */}
          <Link
            to="/pengajuan-spj?tab=Selesai"
            className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50/70 via-white to-white border border-emerald-200 hover:border-emerald-400 shadow-xs hover:shadow-md transition-all group"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">SPJ Cair (SP2D SIGAP)</span>
              <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center group-hover:scale-110 transition">
                <CheckCircle2 className="w-4 h-4" />
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-emerald-950">{countMejaArsip} SP2D</span>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-200">
                {persenSelesai}% Cair
              </span>
            </div>
            <div className="mt-1.5 text-[11px] text-emerald-800 font-bold truncate">
              {kpiNominalMode === 'netto' ? 'Netto' : 'Bruto'} Cair: {formatIDR(kpiNominalMode === 'netto' ? spjTotals.cairNetto : spjTotals.cairBruto)}
            </div>
            <div className="text-[10px] text-slate-500 mt-0.5">
              LS Cair: <strong>{spjTotals.lsCairCount}</strong> • GUP Cair: <strong>{spjTotals.gupCairCount}</strong> (Hanya SPJ Aplikasi)
            </div>
          </Link>

          {/* KPI 4: Siap / Antre Pencairan vs Revisi */}
          <Link
            to={menungguPencairanList.length > 0 ? '/pengajuan-spj?tab=Menunggu%20Pencairan' : '/pengajuan-spj?tab=Perlu%20Perbaikan'}
            className={`p-5 rounded-2xl border shadow-xs hover:shadow-md transition-all group ${
              perluRevisi > 0
                ? 'bg-amber-50/50 border-amber-200 hover:border-amber-400'
                : 'bg-cyan-50/40 border-cyan-200 hover:border-cyan-400'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                {menungguPencairanList.length > 0 ? 'Siap / Jadwal Cair SPM' : 'Perlu Perbaikan / Revisi'}
              </span>
              <div className={`w-9 h-9 rounded-xl flex items-center justify-center group-hover:scale-110 transition ${
                menungguPencairanList.length > 0 ? 'bg-cyan-100 text-cyan-800' : perluRevisi > 0 ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'
              }`}>
                {menungguPencairanList.length > 0 ? <Banknote className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              </div>
            </div>
            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {menungguPencairanList.length > 0 ? menungguPencairanList.length : countMejaPJ}
              </span>
              <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                menungguPencairanList.length > 0
                  ? 'bg-cyan-100 text-cyan-900 border border-cyan-200'
                  : 'bg-amber-100/80 text-amber-900 border border-amber-200'
              }`}>
                {menungguPencairanList.length > 0 ? 'SPM Terbit' : 'Meja PJ'}
              </span>
            </div>
            <div className="mt-2 text-[11px] text-slate-600 font-semibold truncate">
              {menungguPencairanList.length > 0
                ? `Antrean Cair: ${formatIDR(spjTotals.nominalPencairanAntre)} • Revisi: ${perluRevisi}`
                : perluRevisi > 0
                  ? `${perluRevisi} berkas perlu dilengkapi di Meja PJ`
                  : 'Semua berkas berjalan lancar'}
            </div>
          </Link>
        </div>
      </div>

      {/* 2B. BEDAH INTERAKTIF POSISI DANA DIPA KESELURUHAN SATKER & STATUS SPJ */}
      {canAccess('/pok-rpd') && rekapSatker && (
        <div className="p-5 sm:p-6 rounded-3xl bg-white border border-purple-200/80 shadow-xs space-y-5">
          {/* Header Panel DIPA */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-purple-100 pb-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-700 to-indigo-700 text-white flex items-center justify-center shrink-0 shadow-md">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                    Total Serapan DIPA Satker Keseluruhan ({pokAccounts?.length || 0} Akun RKK SAKTI + SPJ)
                  </h3>
                  <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                    rekapSatker.avgDeviasiIkpa <= 5
                      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                      : rekapSatker.avgDeviasiIkpa <= 10
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-red-50 text-red-700 border-red-200'
                  }`}>
                    Deviasi IKPA: {String(rekapSatker.avgDeviasiIkpa).replace('.', ',')}% ({rekapSatker.statusIkpa})
                  </span>
                  {rpdReminderStatus && (
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border inline-flex items-center gap-1 ${
                      rpdReminderStatus.phase === 'open'
                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}>
                      <Bell className="w-3 h-3" />
                      <span>Update RPD TW {rpdReminderStatus.nextQ.q}: H-{rpdReminderStatus.daysUntilNextWindow}</span>
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  Angka DIPA menggabungkan <strong>Gaji & Belanja SAKTI/BOS ({pokAccounts?.length || 0} Akun, nilai Bruto)</strong> ditambah <strong>SPJ baru SIGAP yang sudah cair SP2D</strong>.
                </p>
              </div>
            </div>

            <Link
              to="/pok-rpd"
              className="px-4 py-2.5 rounded-2xl bg-purple-900 hover:bg-purple-800 text-white font-bold text-xs shadow-sm inline-flex items-center gap-1.5 transition self-start lg:self-auto shrink-0"
            >
              <span>Kelola POK & RPD</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Switcher Tab Interaktif */}
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'asal', label: '1. Asal Dana & Komposisi DIPA (Rp 15,19 M)' },
              { id: 'kelompok', label: '2. Rincian Per Jenis Belanja DIPA (51 Pegawai, 52 Barang, 53 Modal)' },
              { id: 'status', label: '3. Rincian Status & Mekanisme Berkas SPJ SIGAP' }
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setDanaTab(tab.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                  danaTab === tab.id
                    ? 'bg-purple-800 text-white shadow-xs'
                    : 'bg-purple-50 text-purple-900 hover:bg-purple-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* TAB 1: ASAL DANA & KOMPOSISI DIPA */}
          {danaTab === 'asal' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              {/* Visual Stacked Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs font-bold text-slate-700">
                  <span>Komposisi Pagu DIPA T.A. {metadata?.tahun_anggaran || selectedYear}: <strong className="font-mono">{formatIDR(dipaBreakdown.pagu)}</strong></span>
                  <span className="text-emerald-700 font-extrabold">Total Cair: {String(rekapSatker.persenSerapan).replace('.', ',')}%</span>
                </div>
                <div className="w-full h-4 rounded-full bg-slate-100 overflow-hidden flex border border-slate-200">
                  <div
                    className="bg-emerald-600 h-full transition-all"
                    style={{ width: `${dipaBreakdown.pctBaseline}%` }}
                    title={`Realisasi Baseline SAKTI/BOS: ${formatIDR(dipaBreakdown.baseline)}`}
                  />
                  <div
                    className="bg-teal-400 h-full transition-all"
                    style={{ width: `${dipaBreakdown.pctSpjCair}%` }}
                    title={`SPJ Cair via SIGAP: ${formatIDR(dipaBreakdown.spjCair)}`}
                  />
                  <div
                    className="bg-amber-400 h-full transition-all"
                    style={{ width: `${dipaBreakdown.pctOnProgress}%` }}
                    title={`Komitmen Berjalan di Meja Verifikasi: ${formatIDR(dipaBreakdown.onProgress)}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-extrabold text-emerald-950">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 shrink-0" />
                    <span>Cair Baseline SAKTI / BOS</span>
                  </div>
                  <p className="text-base font-black font-mono text-emerald-900">{formatIDR(dipaBreakdown.baseline)}</p>
                  <p className="text-[10px] text-emerald-800 leading-snug">
                    {dipaBreakdown.pctBaseline}% dari Pagu — Gaji PNS (51), rutin kantor & realisasi SAKTI sebelum/luar input SPJ SIGAP.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-teal-50/70 border border-teal-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-extrabold text-teal-950">
                    <span className="w-2.5 h-2.5 rounded-full bg-teal-400 shrink-0" />
                    <span>Cair SP2D via SPJ SIGAP</span>
                  </div>
                  <p className="text-base font-black font-mono text-teal-900">{formatIDR(dipaBreakdown.spjCair)}</p>
                  <p className="text-[10px] text-teal-800 leading-snug">
                    Nilai <strong>Bruto</strong> {countMejaArsip} berkas SPJ berstatus <em>Selesai</em> di aplikasi (belum terpotong pajak & belum cut-off BOS).
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-extrabold text-amber-950">
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
                    <span>Komitmen SPJ Berjalan</span>
                  </div>
                  <p className="text-base font-black font-mono text-amber-900">{formatIDR(dipaBreakdown.onProgress)}</p>
                  <p className="text-[10px] text-amber-800 leading-snug">
                    {dipaBreakdown.pctOnProgress}% — Dana berkas yang masih di Meja Revisi, PPK, Bendahara, PPSPM, atau Jadwal Cair.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-extrabold text-slate-900">
                    <Gauge className="w-3.5 h-3.5 text-purple-700 shrink-0" />
                    <span>Sisa Anggaran DIPA</span>
                  </div>
                  <p className="text-base font-black font-mono text-purple-950">{formatIDR(rekapSatker.totalSisa)}</p>
                  <p className="text-[10px] text-slate-600 leading-snug">
                    Bebas setelah komitmen antre: <strong className="font-mono">{formatIDR(dipaBreakdown.sisaBersih)}</strong>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: RINCIAN PER KELOMPOK BELANJA DIPA (51, 52, 53) */}
          {danaTab === 'kelompok' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-in fade-in duration-150">
              {(rekapSatker.kelompokBelanja || []).map(k => (
                <div key={k.kode} className="p-4 rounded-2xl bg-purple-50/40 border border-purple-100 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-extrabold px-2 py-0.5 rounded bg-purple-900 text-white text-[11px]">
                      Akun {k.kode}xxxx
                    </span>
                    <span className="text-[10px] font-bold text-purple-800">{k.akunCount} Akun</span>
                  </div>
                  <h4 className="font-extrabold text-slate-900 leading-snug">{k.nama}</h4>
                  <div className="space-y-1 text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Pagu RKK:</span>
                      <strong className="font-mono text-slate-900">{formatIDR(k.pagu)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Realisasi Cair ({k.persen}%):</span>
                      <strong className="font-mono text-emerald-700">{formatIDR(k.realisasi)}</strong>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Komitmen Antre:</span>
                      <strong className="font-mono text-amber-700">{formatIDR(k.onProgress)}</strong>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-purple-100">
                      <span className="text-slate-600 font-bold">Sisa Pagu:</span>
                      <strong className="font-mono text-purple-950">{formatIDR(k.sisa)}</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: RINCIAN STATUS & MEKANISME SPJ DI APLIKASI SIGAP */}
          {danaTab === 'status' && (
            <div className="overflow-x-auto animate-in fade-in duration-150">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-purple-50 text-purple-950 font-bold uppercase text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3 rounded-l-xl">Posisi / Status Berkas</th>
                    <th className="py-2.5 px-3 text-center">Jumlah</th>
                    <th className="py-2.5 px-3 text-center">Mekanisme (LS / GUP)</th>
                    <th className="py-2.5 px-3 text-right">Nilai Bruto</th>
                    <th className="py-2.5 px-3 text-right">Potongan Pajak</th>
                    <th className="py-2.5 px-3 text-right">Nilai Netto</th>
                    <th className="py-2.5 px-3 rounded-r-xl text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-50">
                  {statusRows.map(r => (
                    <tr key={r.key} className="hover:bg-purple-50/40">
                      <td className="py-2.5 px-3 font-bold">
                        <span className={`inline-block px-2.5 py-0.5 rounded-lg border text-[11px] ${r.badge}`}>
                          {r.label}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-black text-slate-900">{r.count}</td>
                      <td className="py-2.5 px-3 text-center text-[11px] text-slate-600">
                        LS: <strong>{r.ls}</strong> • GUP: <strong>{r.gup}</strong>
                        {r.unset > 0 ? <span className="text-amber-700 font-semibold"> • Belum dipilih: {r.unset}</span> : ''}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">{formatIDR(r.bruto)}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-rose-600">{formatIDR(r.pajak)}</td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">{formatIDR(r.netto)}</td>
                      <td className="py-2.5 px-3 text-right">
                        <Link
                          to={`/pengajuan-spj?tab=${r.tab}`}
                          className="text-[11px] font-bold text-purple-700 hover:underline"
                        >
                          Lihat →
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* 2C. ANTREAN BERKAS REAL-TIME PER MEJA KERJA (JUMLAH + NOMINAL PER MEJA) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {statusRows.map(desk => (
          <Link
            key={desk.key}
            to={`/pengajuan-spj?tab=${desk.tab}`}
            className={`p-3.5 rounded-2xl border shadow-2xs hover:shadow-md transition flex flex-col justify-between ${desk.cardStyle}`}
          >
            <span className="text-[10px] font-bold uppercase tracking-wide opacity-80 truncate">{desk.label}</span>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="text-xl font-black">{desk.count}</span>
              <span className="text-[10px] font-bold opacity-75 flex items-center gap-0.5">
                Buka <ArrowRight className="w-3 h-3" />
              </span>
            </div>
            <div className="mt-1 text-[10px] font-mono font-bold opacity-85 truncate">
              {formatIDR(kpiNominalMode === 'netto' ? desk.netto : desk.bruto)}
            </div>
          </Link>
        ))}
      </div>

      {/* 2D. JADWAL PENCAIRAN TERDEKAT (LS H+2 / GUP HARI H) & MITRA SPK/BAST */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Banknote className="w-4 h-4 text-cyan-700" />
                <span>Jadwal Pencairan SPM & Realisasi SP2D Terkini</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Pantau SPM yang terjadwal cair (LS H+2 hari kerja / GUP Hari H) dan SP2D terbaru
              </p>
            </div>
            <Link
              to="/pengajuan-spj?tab=Selesai"
              className="text-xs font-bold text-purple-700 hover:underline flex items-center gap-1 shrink-0"
            >
              <span>Lihat Arsip SP2D</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {menungguPencairanList.map(t => (
              <Link
                key={t.id}
                to={`/pengajuan-spj/${t.id}`}
                className="p-3 rounded-2xl bg-cyan-50/60 border border-cyan-200 hover:border-cyan-400 flex items-center justify-between gap-3 text-xs transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-extrabold text-cyan-950">{t.no_spm_spp || t.no_pengajuan}</span>
                    <span className={`px-2 py-0.2 rounded text-[10px] font-extrabold ${
                      t.mekanisme_ls_gup === 'GUP' ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'
                    }`}>
                      {t.mekanisme_ls_gup === 'GUP' ? 'GUP • Hari H' : 'LS • H+2 HK'}
                    </span>
                  </div>
                  <p className="font-bold text-slate-800 truncate mt-0.5">{t.uraian_kegiatan}</p>
                  <p className="text-[10px] text-cyan-900 flex items-center gap-1 mt-0.5">
                    <Clock className="w-3 h-3" />
                    <span>Estimasi Cair: <strong>{formatTanggalID(t.estimasi_cair_tanggal)}</strong></span>
                  </p>
                </div>
                <div className="text-right font-mono font-extrabold text-slate-900 shrink-0">
                  {formatIDR(t.jumlah_pembayaran)}
                </div>
              </Link>
            ))}

            {sp2dCairList.slice(0, 4).map(t => (
              <Link
                key={t.id}
                to={`/pengajuan-spj/${t.id}`}
                className="p-3 rounded-2xl bg-emerald-50/40 border border-emerald-100 hover:border-emerald-300 flex items-center justify-between gap-3 text-xs transition"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-emerald-950">{t.no_spm_spp || t.no_pengajuan}</span>
                    <span className="px-2 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                      SP2D Cair • {t.mekanisme_ls_gup}
                    </span>
                  </div>
                  <p className="font-semibold text-slate-800 truncate mt-0.5">{t.uraian_kegiatan}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    Tanggal SP2D: <span className="font-mono">{t.tanggal_sp2d || t.tanggal_proses || '-'}</span> • Tim {t.tim_kerja}
                  </p>
                </div>
                <div className="text-right font-mono font-bold text-emerald-700 shrink-0">
                  {formatIDR(t.jumlah_pembayaran)}
                </div>
              </Link>
            ))}
          </div>
        </div>

        <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="border-b border-slate-100 pb-3">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <Users2 className="w-4 h-4 text-purple-700" />
                <span>Manajemen Mitra Statistik, SPK/BAST & Jadwal PPK</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Keterhubungan basis data mitra BPS Sambas dengan kontrak SPK/BAST dan penjadwalan kegiatan
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-purple-50/60 border border-purple-100">
                <span className="text-[10px] font-bold uppercase text-purple-800 block">Mitra Aktif Terdaftar</span>
                <p className="text-xl font-black text-purple-950 mt-1">{mitraSnapshot.totalMitraAktif} Orang</p>
                <span className="text-[10px] text-slate-500">Siap ditugaskan di Form SPJ</span>
              </div>
              <div className="p-3.5 rounded-2xl bg-indigo-50/60 border border-indigo-100">
                <span className="text-[10px] font-bold uppercase text-indigo-800 block">Kontrak SPK / BAST</span>
                <p className="text-xl font-black text-indigo-950 mt-1">{mitraSnapshot.totalKontrak} Kontrak</p>
                <span className="text-[10px] text-amber-700 font-semibold">
                  {mitraSnapshot.bastPending} BAST menunggu selesai
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
              <span className="text-slate-600 font-semibold">Akumulasi Nilai Kontrak Mitra</span>
              <span className="font-mono font-black text-slate-900">{formatIDR(mitraSnapshot.totalHonorKontrak)}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {canAccess('/monitoring-mitra') && (
              <Link
                to="/monitoring-mitra"
                className="flex-1 px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs text-center flex items-center justify-center gap-1.5 transition"
              >
                <Users2 className="w-4 h-4" />
                <span>Kelola Mitra & Generate SPK/BAST</span>
              </Link>
            )}
            {canAccess('/jadwal-kegiatan') && (
              <Link
                to="/jadwal-kegiatan"
                className="flex-1 px-4 py-2.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-950 font-bold text-xs text-center flex items-center justify-center gap-1.5 transition"
              >
                <Calendar className="w-4 h-4 text-purple-700" />
                <span>{currentUser?.role === 'ppk' ? 'Buka Jadwal Bulanan PPK' : 'Kalender Kegiatan'}</span>
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* 3. PUSAT GRAFIK & ANALISIS TERPADU */}
      <DashboardCharts transactions={transactions} />

      {/* 4. WORKLIST PRIORITAS: BERKAS REVISI */}
      <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 mb-4 border-b border-slate-100 gap-3">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
              <span className="p-1 rounded-lg bg-amber-100 text-amber-800">
                <AlertCircle className="w-4 h-4" />
              </span>
              <span>Prioritas Tindak Lanjut: Berkas Revisi di Meja PJ Kegiatan</span>
              <span className="text-xs font-bold text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300">
                {perluRevisi} Berkas
              </span>
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Daftar berkas SPJ yang dikembalikan untuk dilengkapi atau diperbaiki oleh penanggung jawab kegiatan
            </p>
          </div>

          <Link
            to="/pengajuan-spj?tab=Perlu%20Perbaikan"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-900 font-bold text-xs transition border border-purple-200 self-start sm:self-auto"
          >
            <span>Buka Semua Revisi</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </Link>
        </div>

        {perluRevisi === 0 ? (
          <div className="py-10 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h4 className="font-extrabold text-sm text-slate-800">Tidak Ada Berkas yang Tertunda</h4>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              Semua berkas SPJ sedang berjalan lancar di meja PPK, Bendahara, atau PPSPM tanpa ada catatan kekurangan.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs table-fixed">
              <thead className="bg-purple-50/70 text-purple-900 font-bold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-3 px-3.5 w-[16%] rounded-l-xl">No. SPM / SPP</th>
                  <th className="py-3 px-3.5 w-[34%]">Uraian Kegiatan</th>
                  <th className="py-3 px-3.5 w-[18%]">PJ Kegiatan</th>
                  <th className="py-3 px-3.5 w-[20%]">Catatan Kekurangan</th>
                  <th className="py-3 px-3.5 w-[12%] rounded-r-xl text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-50">
                {perluRevisiList.slice(0, 5).map((t) => (
                  <tr key={t.id} className="hover:bg-purple-50/30 transition">
                    <td className="py-3.5 px-3.5 font-mono font-bold text-purple-950 truncate">
                      {t.no_spm_spp || t.no_pengajuan}
                    </td>
                    <td className="py-3.5 px-3.5 font-semibold text-slate-800 truncate" title={t.uraian_kegiatan}>
                      {t.uraian_kegiatan}
                    </td>
                    <td className="py-3.5 px-3.5 text-slate-600 truncate">
                      <span className="font-medium text-slate-800">{t.pj_nama}</span>
                      <span className="block text-[10px] text-purple-700 font-medium">Tim {t.tim_kerja || '-'}</span>
                    </td>
                    <td className="py-3.5 px-3.5 text-amber-900 font-medium truncate" title={t.catatan_kekurangan}>
                      <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-50 text-amber-900 border border-amber-200 text-[11px] max-w-full truncate">
                        <span className="truncate">{t.catatan_kekurangan || 'Belum ada catatan detail'}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-3.5 text-right">
                      <Link
                        to={`/pengajuan-spj/${t.id}`}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold text-xs shadow-2xs transition"
                      >
                        <span>Perbaiki</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* POPUP PENJELASAN PERBEDAAN DANA SPJ SIGAP VS REALISASI DIPA SAKTI */}
      {showDanaInfoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-purple-200 w-full max-w-2xl p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between gap-3 border-b border-purple-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-purple-100 text-purple-800 flex items-center justify-center">
                  <PieChart className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">Penjelasan Sumber Dana & Status Realisasi</h3>
                  <p className="text-[11px] text-slate-500">Perbedaan angka antara Kartu SPJ Aplikasi SIGAP vs Kartu Total DIPA Satker</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowDanaInfoModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1">
                <p className="font-extrabold text-emerald-950">
                  1. Kartu "SPJ Cair (SP2D SIGAP)" — {countMejaArsip} Berkas ({formatIDR(spjTotals.cairNetto)} Netto / {formatIDR(spjTotals.cairBruto)} Bruto)
                </p>
                <p className="text-slate-700 leading-relaxed">
                  Hanya menghitung berkas SPJ kegiatan yang <strong>diinput & diproses melalui SIGAP BESAPRAH</strong> dengan status final <strong>Selesai (SP2D Terbit)</strong>. Angka utama menampilkan nilai Netto (diterima petugas/rekanan) atau Bruto sesuai pilihan toggle Anda.
                </p>
              </div>

              <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-1">
                <p className="font-extrabold text-purple-950">
                  2. Kartu "Total Serapan DIPA Keseluruhan ({pokAccounts?.length || 0} Akun)" — {formatIDR(rekapSatker?.totalRealisasi)} ({String(rekapSatker?.persenSerapan).replace('.', ',')}%)
                </p>
                <p className="text-slate-700 leading-relaxed">
                  Menggabungkan seluruh realisasi bruto anggaran BPS Kab. Sambas dari <strong>Baseline SAKTI/BOS ({formatIDR(dipaBreakdown.baseline)})</strong>—termasuk belanja gaji PNS (51xxxx), langganan daya/jasa, dan transaksi sebelumnya di SAKTI—<strong>ditambah</strong> SPJ SIGAP yang baru cair ({formatIDR(dipaBreakdown.spjCair)} bruto).
                </p>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowDanaInfoModal(false)}
                className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow-sm"
              >
                Tutup Penjelasan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
