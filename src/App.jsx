import React, { Suspense, lazy, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './components/layout/MainLayout';

// Public Pages (loaded eagerly for instant first paint)
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';

// Helper agar halaman lazy-load otomatis muat ulang 1x jika hash chunk berubah setelah deploy Vercel baru
function lazyWithRetry(importer) {
  return lazy(() =>
    importer().catch((err) => {
      const key = 'sigap_chunk_reloaded';
      if (typeof window !== 'undefined' && !sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        window.location.reload();
        return new Promise(() => {});
      }
      throw err;
    })
  );
}

// Lazy-loaded Authenticated Pages (Code Splitting)
const DashboardPage = lazyWithRetry(() => import('./pages/DashboardPage'));
const ProfilePage = lazyWithRetry(() => import('./pages/ProfilePage'));
const DaftarSPJPage = lazyWithRetry(() => import('./pages/DaftarSPJPage'));
const FormSPJPage = lazyWithRetry(() => import('./pages/FormSPJPage'));
const DetailSPJPage = lazyWithRetry(() => import('./pages/DetailSPJPage'));
const POKRPDPage = lazyWithRetry(() => import('./pages/POKRPDPage'));
const PanduanAlurPage = lazyWithRetry(() => import('./pages/PanduanAlurPage'));
const PanduanAkunPage = lazyWithRetry(() => import('./pages/PanduanAkunPage'));
const KalkulatorPajakPage = lazyWithRetry(() => import('./pages/KalkulatorPajakPage'));
const JadwalKegiatanPage = lazyWithRetry(() => import('./pages/JadwalKegiatanPage'));
const MonitoringMitraPage = lazyWithRetry(() => import('./pages/MonitoringMitraPage'));
const RekapitulasiPage = lazyWithRetry(() => import('./pages/RekapitulasiPage'));
const LacakBerkasPage = lazyWithRetry(() => import('./pages/LacakBerkasPage'));
const MasterPegawaiPage = lazyWithRetry(() => import('./pages/MasterPegawaiPage'));
const MasterWilayahPage = lazyWithRetry(() => import('./pages/MasterWilayahPage'));
const MasterAkunPage = lazyWithRetry(() => import('./pages/MasterAkunPage'));
const PengaturanPage = lazyWithRetry(() => import('./pages/PengaturanPage'));

function PageLoader() {
  return (
    <div className="flex items-center justify-center min-h-[320px] text-xs font-bold text-purple-700">
      <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-purple-50 border border-purple-100 shadow-2xs">
        <span className="w-2.5 h-2.5 rounded-full bg-purple-600 animate-ping" />
        <span>Memuat modul SIGAP BESAPRAH...</span>
      </div>
    </div>
  );
}

export default function App() {
  useEffect(() => {
    try {
      sessionStorage.removeItem('sigap_chunk_reloaded');
    } catch {
      // Abaikan jika sessionStorage tidak tersedia
    }
  }, []);

  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        {/* Public Pages */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />

        {/* Main Authenticated Layout with Sidebar and Topbar */}
        <Route element={<MainLayout />}>
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/profile" element={<ProfilePage />} />

          {/* Administrasi & SPJ */}
          <Route path="/pengajuan-spj" element={<DaftarSPJPage />} />
          <Route path="/pengajuan-spj/baru" element={<FormSPJPage />} />
          <Route path="/pengajuan-spj/:id" element={<DetailSPJPage />} />
          <Route path="/pok-rpd" element={<POKRPDPage />} />
          <Route path="/panduan-alur" element={<PanduanAlurPage />} />
          <Route path="/panduan-akun" element={<PanduanAkunPage />} />
          <Route path="/kalkulator-pajak" element={<KalkulatorPajakPage />} />

          {/* Kalender & Jadwal Kegiatan PPK */}
          <Route path="/jadwal-kegiatan" element={<JadwalKegiatanPage />} />
          <Route path="/kalender-perjadin" element={<Navigate to="/jadwal-kegiatan" replace />} />

          {/* Pengalihan aman untuk modul lama yang telah dihapus */}
          <Route path="/matriks-perjadin" element={<Navigate to="/dashboard" replace />} />
          <Route path="/surat-tugas" element={<Navigate to="/dashboard" replace />} />
          <Route path="/laporan-perjadin" element={<Navigate to="/dashboard" replace />} />

          {/* Mitra, Monitoring & Laporan */}
          <Route path="/monitoring-mitra" element={<MonitoringMitraPage />} />
          <Route path="/rekapitulasi" element={<RekapitulasiPage />} />
          <Route path="/lacak" element={<LacakBerkasPage />} />

          {/* Master Data & Sistem */}
          <Route path="/pegawai" element={<MasterPegawaiPage />} />
          <Route path="/master-wilayah" element={<MasterWilayahPage />} />
          <Route path="/master-akun" element={<MasterAkunPage />} />
          <Route path="/pengaturan" element={<PengaturanPage />} />
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
