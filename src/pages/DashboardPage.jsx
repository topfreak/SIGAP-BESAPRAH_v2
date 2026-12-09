import React, { useMemo } from 'react';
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
  Calendar
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { usePok } from '../context/PokContext';
import { loadMitraContracts, loadMitraList } from '../lib/mitraData';
import { formatTanggalID } from '../lib/permissions';
import DashboardCharts from '../components/dashboard/DashboardCharts';

export default function DashboardPage() {
  const { currentUser, transactions, canAccess } = useAuth();
  const { rekapSatker, metadata, rpdReminderStatus } = usePok();

  // Statistics
  const total = transactions.length;
  const sp2dCairList = useMemo(() => {
    return transactions.filter(t => t.status_dokumen === 'Selesai');
  }, [transactions]);

  const menungguPencairanList = useMemo(() => {
    return transactions.filter(t => t.status_dokumen === 'Menunggu Pencairan');
  }, [transactions]);

  const perluRevisi = transactions.filter(t => t.status_dokumen === 'Perlu Perbaikan').length;

  // Meja berkas counts
  const deskCounts = useMemo(() => {
    return {
      pj: transactions.filter(t => t.status_dokumen === 'Perlu Perbaikan' || t.status_dokumen === 'Draft').length,
      ppk: transactions.filter(t => t.status_dokumen === 'Di PPK').length,
      bendahara: transactions.filter(t => t.status_dokumen === 'Di Bendahara').length,
      ppspm: transactions.filter(t => t.status_dokumen === 'Di PPSPM').length,
      pencairan: menungguPencairanList.length,
      arsip: sp2dCairList.length
    };
  }, [transactions, menungguPencairanList.length, sp2dCairList.length]);

  const countMejaPJ = deskCounts.pj;
  const countMejaArsip = sp2dCairList.length;

  // Total nominal keseluruhan & Realisasi SP2D Cair
  const totalNominal = useMemo(() => {
    return transactions.reduce((sum, t) => sum + (Number(t.jumlah_pembayaran) || 0), 0);
  }, [transactions]);

  const nominalSelesai = useMemo(() => {
    return sp2dCairList.reduce((sum, t) => sum + (Number(t.jumlah_pembayaran) || 0), 0);
  }, [sp2dCairList]);

  const sp2dBreakdown = useMemo(() => {
    const lsCair = sp2dCairList.filter(t => t.mekanisme_ls_gup === 'LS').length;
    const gupCair = sp2dCairList.filter(t => t.mekanisme_ls_gup === 'GUP').length;
    const nominalPencairanAntre = menungguPencairanList.reduce((s, t) => s + (Number(t.jumlah_pembayaran) || 0), 0);
    return { lsCair, gupCair, nominalPencairanAntre };
  }, [sp2dCairList, menungguPencairanList]);

  // Mitra & SPK/BAST snapshot
  const mitraSnapshot = useMemo(() => {
    const mitra = loadMitraList();
    const contracts = loadMitraContracts();
    const bastPending = contracts.filter(c => !String(c.status_bast || '').toLowerCase().includes('selesai')).length;
    const totalHonorKontrak = contracts.reduce((s, c) => s + (Number(c.honor_bruto) || 0), 0);
    return {
      totalMitraAktif: mitra.filter(m => m.status_aktif === 'Aktif').length,
      totalKontrak: contracts.length,
      bastPending,
      totalHonorKontrak
    };
  }, []);

  const persenSelesai = total > 0 ? Math.round((countMejaArsip / total) * 100) : 0;
  const isSuperadmin = currentUser?.role === 'superadmin';

  const formatIDR = (val) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0
    }).format(val || 0);
  };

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
              {isSuperadmin
                ? ' Anda memiliki wewenang penuh untuk memantau, mengelola, dan mengonfigurasi seluruh data SPJ BPS.'
                : ' Dasbor menyajikan pemantauan berkas, realisasi SP2D cair, dan penyerapan RPD sesuai kewenangan Anda.'}
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {canAccess('/pengajuan-spj/baru') && (
              <Link
                to="/pengajuan-spj/baru"
                className="h-10 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-purple-950 font-bold text-xs shadow-md hover:shadow-lg transition-all flex items-center gap-2 transform active:scale-95"
              >
                <FilePlus2 className="w-4 h-4" />
                <span>+ Buat SPJ Baru</span>
              </Link>
            )}
            <Link
              to="/pengajuan-spj"
              className="h-10 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-xs border border-white/20 backdrop-blur-sm transition-all flex items-center gap-2 hover:border-white/40"
            >
              <FileSpreadsheet className="w-4 h-4 text-purple-200" />
              <span>Daftar SPJ</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 2. RINGKASAN METRIK KUNCI (4 KARTU UTAMA TERMASUK REALISASI SP2D CAIR) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Total Pengajuan SPJ */}
        <Link
          to="/pengajuan-spj"
          className="p-5 rounded-2xl bg-white border border-purple-100 hover:border-purple-300 shadow-xs hover:shadow-md transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Pengajuan SPJ</span>
            <div className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center group-hover:scale-110 transition">
              <FileText className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900">{total}</span>
            <span className="text-xs font-semibold text-slate-400">Berkas SPJ</span>
          </div>
          <div className="mt-2 text-[11px] text-purple-700 font-medium flex items-center gap-1">
            <span>{total - countMejaArsip} berkas masih berjalan</span>
            <ArrowRight className="w-3 h-3 opacity-0 group-hover:opacity-100 group-hover:translate-x-0.5 transition" />
          </div>
        </Link>

        {/* KPI 2: Total Nilai Anggaran SPJ */}
        <div className="p-5 rounded-2xl bg-white border border-purple-100 hover:border-purple-300 shadow-xs hover:shadow-md transition-all group">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Total Anggaran SPJ</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center group-hover:scale-110 transition">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-1.5">
            <span className="text-xl font-black text-slate-900 truncate" title={formatIDR(totalNominal)}>
              {formatIDR(totalNominal)}
            </span>
          </div>
          <div className="mt-2 text-[11px] text-slate-400 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-indigo-500" />
            <span>LS & GUP gabungan 6 tim kerja</span>
          </div>
        </div>

        {/* KPI 3: REALISASI SP2D SUDAH CAIR (JUMLAH BERKAS + NOMINAL CAIR) */}
        <Link
          to="/pengajuan-spj?tab=Selesai"
          className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50/70 via-white to-white border border-emerald-200 hover:border-emerald-400 shadow-xs hover:shadow-md transition-all group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">Realisasi SP2D Cair</span>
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
          <div className="mt-1.5 text-[11px] text-emerald-800 font-bold truncate" title={formatIDR(nominalSelesai)}>
            Cair: {formatIDR(nominalSelesai)}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            LS Cair: <strong>{sp2dBreakdown.lsCair}</strong> • GUP Cair: <strong>{sp2dBreakdown.gupCair}</strong>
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
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
              {menungguPencairanList.length > 0 ? 'Jadwal / Siap Cair SPM' : 'Perlu Perbaikan / Revisi'}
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
              ? `Antrean Cair: ${formatIDR(sp2dBreakdown.nominalPencairanAntre)} • Revisi: ${perluRevisi}`
              : perluRevisi > 0
                ? `${perluRevisi} berkas perlu dilengkapi di Meja PJ`
                : 'Semua berkas berjalan lancar'}
          </div>
        </Link>
      </div>

      {/* 2B. RINGKASAN EKSEKUTIF POK & RPD HALAMAN III DIPA (SAKTI) */}
      {canAccess('/pok-rpd') && rekapSatker && (
        <div className="p-5 rounded-3xl bg-gradient-to-r from-purple-50/90 via-white to-indigo-50/80 border border-purple-200/80 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-purple-700 to-indigo-700 text-white flex items-center justify-center shrink-0 shadow-md">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Realisasi SP2D POK & RPD Halaman III DIPA ({metadata?.tahun_anggaran || metadata?.tahunAnggaran || 2026})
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
                      : rpdReminderStatus.isCurrentConfirmed
                        ? 'bg-purple-50 text-purple-800 border-purple-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                  }`}>
                    <Bell className="w-3 h-3" />
                    <span>
                      Update RPD TW {rpdReminderStatus.nextQ.q}: H-{rpdReminderStatus.daysUntilNextWindow} ({rpdReminderStatus.nextQ.windowText})
                    </span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Pagu DIPA: <strong className="text-slate-800">{formatIDR(rekapSatker.totalPagu)}</strong> •{' '}
                Realisasi SP2D Cair DIPA: <strong className="text-emerald-700">{formatIDR(rekapSatker.totalRealisasi)} ({String(rekapSatker.persenSerapan).replace('.', ',')}%)</strong> •{' '}
                Komitmen Berjalan: <strong className="text-amber-700">{formatIDR(rekapSatker.totalOnProgress)}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-2xl bg-white border border-purple-100 text-xs">
              <Gauge className="w-4 h-4 text-purple-600" />
              <div>
                <span className="block text-[10px] text-slate-400 font-semibold leading-none">Sisa Anggaran</span>
                <span className="font-extrabold text-purple-950">{formatIDR(rekapSatker.totalSisa)}</span>
              </div>
            </div>
            <Link
              to="/pok-rpd"
              className="px-4 py-2.5 rounded-2xl bg-purple-900 hover:bg-purple-800 text-white font-bold text-xs shadow-sm flex items-center gap-1.5 transition"
            >
              <span>Kelola POK & RPD</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      )}

      {/* 2C. ANTREAN BERKAS REAL-TIME PER MEJA KERJA (6 TAHAP) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Meja PJ (Revisi/Draf)', count: deskCounts.pj, tab: 'Perlu%20Perbaikan', style: 'border-amber-200 bg-amber-50/40 text-amber-950' },
          { label: 'Meja PPK (Komitmen)', count: deskCounts.ppk, tab: 'Di%20PPK', style: 'border-purple-200 bg-purple-50/40 text-purple-950' },
          { label: 'Bendahara (LS/GUP)', count: deskCounts.bendahara, tab: 'Di%20Bendahara', style: 'border-blue-200 bg-blue-50/40 text-blue-950' },
          { label: 'Meja PPSPM (SPM)', count: deskCounts.ppspm, tab: 'Di%20PPSPM', style: 'border-indigo-200 bg-indigo-50/40 text-indigo-950' },
          { label: 'Jadwal / Siap Cair', count: deskCounts.pencairan, tab: 'Menunggu%20Pencairan', style: 'border-cyan-200 bg-cyan-50/40 text-cyan-950' },
          { label: 'SP2D Cair (Arsip)', count: deskCounts.arsip, tab: 'Selesai', style: 'border-emerald-200 bg-emerald-50/40 text-emerald-950' }
        ].map(desk => (
          <Link
            key={desk.label}
            to={`/pengajuan-spj?tab=${desk.tab}`}
            className={`p-3.5 rounded-2xl border shadow-2xs hover:shadow-md transition flex flex-col justify-between ${desk.style}`}
          >
            <span className="text-[10px] font-bold uppercase tracking-wide opacity-80 truncate">{desk.label}</span>
            <div className="mt-1.5 flex items-baseline justify-between">
              <span className="text-xl font-black">{desk.count}</span>
              <span className="text-[10px] font-bold opacity-75 flex items-center gap-0.5">
                Buka <ArrowRight className="w-3 h-3" />
              </span>
            </div>
          </Link>
        ))}
      </div>

      {/* 2D. JADWAL PENCAIRAN TERDEKAT (LS H+2 / GUP HARI H) & MITRA SPK/BAST */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Jadwal Pencairan & SP2D Terakhir Cair */}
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

            {menungguPencairanList.length === 0 && sp2dCairList.length === 0 && (
              <p className="text-xs text-slate-400 text-center py-6 italic">
                Belum ada transaksi SP2D cair atau menunggu pencairan.
              </p>
            )}
          </div>
        </div>

        {/* Ringkasan Manajemen Mitra, SPK/BAST & Jadwal PPK */}
        <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-xs flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Users2 className="w-4 h-4 text-purple-700" />
                  <span>Manajemen Mitra Statistik, SPK/BAST & Jadwal PPK</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Keterhubungan basis data mitra BPS Sambas dengan kontrak SPK/BAST dan penjadwalan kegiatan
                </p>
              </div>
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

      {/* 4. WORKLIST PRIORITAS: BERKAS DI MEJA PJ KEGIATAN YANG MEMERLUKAN PERBAIKAN */}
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
                {transactions
                  .filter(t => t.status_dokumen === 'Perlu Perbaikan')
                  .slice(0, 5)
                  .map((t) => (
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
    </div>
  );
}
