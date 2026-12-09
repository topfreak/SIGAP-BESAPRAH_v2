import React from 'react';
import { Outlet, Navigate, useLocation, Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import Sidebar from './Sidebar';
import Topbar from './Topbar';
import ToastContainer from '../common/ToastContainer';
import { useAuth } from '../../context/AuthContext';

export default function MainLayout() {
  const { currentUser, canAccess } = useAuth();
  const location = useLocation();

  // Proteksi Akses: Jika belum login, arahkan ke halaman login
  if (!currentUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  const isRouteAllowed = canAccess(location.pathname);

  return (
    <div className="flex min-h-screen bg-[#FAF9FF] relative">
      {/* Sidebar Nav */}
      <Sidebar />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Topbar />
        <main className="flex-1 p-6 md:p-8 max-w-7xl w-full mx-auto animate-in fade-in duration-150">
          {isRouteAllowed ? (
            <Outlet />
          ) : (
            <div className="max-w-xl mx-auto mt-12 p-8 rounded-3xl bg-white border border-rose-200 shadow-sm text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-extrabold text-slate-900">
                Akses Halaman Dibatasi
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Akun Anda (<strong>{currentUser.nama}</strong> • Role{' '}
                <span className="font-mono font-bold uppercase text-purple-800">{currentUser.role}</span>)
                tidak memiliki hak akses untuk membuka menu{' '}
                <code className="bg-slate-100 px-1.5 py-0.5 rounded">{location.pathname}</code> sesuai matriks kewenangan SIGAP BESAPRAH.
              </p>
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold shadow-md transition"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali ke Dasbor</span>
              </Link>
            </div>
          )}
        </main>
      </div>

      {/* In-App Floating Toast Notification Center */}
      <ToastContainer />
    </div>
  );
}
