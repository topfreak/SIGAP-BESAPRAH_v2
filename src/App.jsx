import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './components/layout/MainLayout';

// Public Pages (loaded eagerly for instant first paint)
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';

// Lazy-loaded Authenticated Pages (Code Splitting)
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const DaftarSPJPage = lazy(() => import('./pages/DaftarSPJPage'));
const FormSPJPage = lazy(() => import('./pages/FormSPJPage'));
const DetailSPJPage = lazy(() => import('./pages/DetailSPJPage'));
const POKRPDPage = lazy(() => import('./pages/POKRPDPage'));
const PanduanAlurPage = lazy(() => import('./pages/PanduanAlurPage'));
const PanduanAkunPage = lazy(() => import('./pages/PanduanAkunPage'));
const KalkulatorPajakPage = lazy(() => import('./pages/KalkulatorPajakPage'));
const JadwalKegiatanPage = lazy(() => import('./pages/JadwalKegiatanPage'));
const MonitoringMitraPage = lazy(() => import('./pages/MonitoringMitraPage'));
const RekapitulasiPage = lazy(() => import('./pages/RekapitulasiPage'));
const LacakBerkasPage = lazy(() => import('./pages/LacakBerkasPage'));
const MasterPegawaiPage = lazy(() => import('./pages/MasterPegawaiPage'));
const MasterWilayahPage = lazy(() => import('./pages/MasterWilayahPage'));
const MasterAkunPage = lazy(() => import('./pages/MasterAkunPage'));
const PengaturanPage = lazy(() => import('./pages/PengaturanPage'));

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
