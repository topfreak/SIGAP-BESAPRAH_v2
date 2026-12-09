import React, { useState, useMemo, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  FileText,
  Clock,
  XCircle,
  Printer,
  Calendar,
  ShieldCheck,
  MapPin,
  Lock,
  Crown,
  History,
  Send,
  RotateCcw,
  UserCheck,
  Eye,
  UploadCloud,
  Users2,
  Banknote,
  ExternalLink,
  ClipboardCheck,
  X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { KODE_AKUN_LIST, getSyaratDokumenByAkun } from '../lib/seedData';
import { getDeskActionAuthority, computeDisbursementSchedule, formatTanggalID } from '../lib/permissions';
import { documentVault, formatFileSize } from '../lib/documentVault';
import DocumentViewerModal from '../components/common/DocumentViewerModal';

export default function DetailSPJPage() {
  const { id } = useParams();
  const { transactions, updateTransactionStatus, currentUser } = useAuth();
  const { addNotification } = useNotification();

  const transaction = transactions.find(t => t.id === id) || transactions[0];
  const akun = KODE_AKUN_LIST.find(a => a.kode === transaction?.kode_akun) || {
    kode: transaction?.kode_akun || '-',
    nama: transaction?.kategori_belanja || 'Akun Belanja RKK'
  };

  const syaratList = useMemo(() => {
    return getSyaratDokumenByAkun(transaction?.kode_akun, transaction?.sub_jenis);
  }, [transaction?.kode_akun, transaction?.sub_jenis]);

  const [reviewNote, setReviewNote] = useState('');
  const [successNotice, setSuccessNotice] = useState('');
  const [checkedDocs, setCheckedDocs] = useState({});
  const [previewDoc, setPreviewDoc] = useState(null);
  const [docVerifyMap, setDocVerifyMap] = useState(() => transaction?.doc_verify_status || {});

  // In-app Popup States (Tanpa alert / prompt bawaan browser)
  const [showVerifyPopup, setShowVerifyPopup] = useState(false);
  const [rejectModal, setRejectModal] = useState({ isOpen: false, docName: '', reason: '' });
  const [popupNotice, setPopupNotice] = useState(null); // { title, message, tone: 'warning'|'error'|'info' }

  const showInAppNotice = (title, message, tone = 'warning') => {
    setPopupNotice({ title, message, tone });
  };

  // Pilihan Mekanisme Pembayaran pada Meja Bendahara
  const [selectedMekanisme, setSelectedMekanisme] = useState(() => {
    const cur = transaction?.mekanisme_ls_gup;
    return cur === 'LS' || cur === 'GUP' ? cur : '';
  });

  useEffect(() => {
    setDocVerifyMap(transaction?.doc_verify_status || {});
    const cur = transaction?.mekanisme_ls_gup;
    setSelectedMekanisme(cur === 'LS' || cur === 'GUP' ? cur : '');
  }, [transaction?.id, transaction?.doc_verify_status, transaction?.mekanisme_ls_gup]);

  const canVerifyDocs = ['superadmin', 'ppk', 'bendahara', 'ppspm', 'kpa'].includes(currentUser?.role);
  const canReuploadDocs = ['Draft', 'Perlu Perbaikan'].includes(transaction?.status_dokumen) || currentUser?.role === 'superadmin';

  const handleReuploadDoc = async (docName, e) => {
    const file = e.target.files?.[0];
    if (!file || !transaction?.id) return;
    if (file.size > 25 * 1024 * 1024) {
      showInAppNotice('Ukuran File Terlalu Besar', 'Ukuran file maksimal adalah 25 MB per dokumen.', 'error');
      e.target.value = '';
      return;
    }
    try {
      const fileId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      await documentVault.saveFile(fileId, file);
      const fileMeta = {
        fileId,
        fileName: file.name,
        fileSize: file.size,
        fileType: file.type || 'application/pdf',
        uploadedAt: new Date().toLocaleDateString('id-ID', {
          day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit'
        })
      };
      const nextDocs = { ...(transaction.uploaded_docs || {}), [docName]: fileMeta };
      const nextVerifyMap = { ...docVerifyMap };
      delete nextVerifyMap[docName];
      setDocVerifyMap(nextVerifyMap);
      updateTransactionStatus(transaction.id, {
        uploaded_docs: nextDocs,
        doc_verify_status: nextVerifyMap,
        catatan: `Dokumen perbaikan diunggah ulang: ${docName} (${file.name})`
      });
      setSuccessNotice(`Dokumen "${docName}" berhasil diperbarui (${file.name}).`);
    } catch (err) {
      console.error('Gagal mengganti file di DetailSPJ:', err);
      showInAppNotice('Gagal Menyimpan File', 'Gagal menyimpan berkas perbaikan ke sistem.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  const handleVerifyDoc = (docName, status, reason = '') => {
    const nextMap = {
      ...docVerifyMap,
      [docName]: status
        ? {
            status,
            reason,
            verifiedBy: currentUser?.nama || 'Verifikator',
            verifiedRole: currentUser?.role || 'verifikator',
            verifiedAt: new Date().toLocaleDateString('id-ID')
          }
        : undefined
    };
    if (!status) delete nextMap[docName];

    setDocVerifyMap(nextMap);
    if (status === 'sah') {
      setCheckedDocs(prev => ({ ...prev, [docName]: true }));
    } else if (status === 'ditolak') {
      setCheckedDocs(prev => ({ ...prev, [docName]: false }));
      if (reason) {
        setReviewNote(prev => (prev ? `${prev}\n• Dokumen [${docName}] ditolak: ${reason}` : `Dokumen [${docName}] ditolak: ${reason}`));
      }
    }
    if (updateTransactionStatus && transaction?.id) {
      updateTransactionStatus(transaction.id, { doc_verify_status: nextMap });
    }
  };

  if (!transaction) {
    return (
      <div className="p-12 text-center">
        <p className="text-slate-500">Pengajuan SPJ tidak ditemukan.</p>
        <Link to="/pengajuan-spj" className="text-purple-700 font-bold mt-2 inline-block">
          ← Kembali ke Daftar SPJ
        </Link>
      </div>
    );
  }

  const authority = getDeskActionAuthority(currentUser, transaction);

  const toggleDoc = (doc) => {
    const current = docVerifyMap[doc]?.status === 'sah' || checkedDocs[doc];
    if (canVerifyDocs) {
      handleVerifyDoc(doc, current ? null : 'sah');
    } else {
      setCheckedDocs(prev => ({ ...prev, [doc]: !prev[doc] }));
    }
  };

  const verifiedSahCount = syaratList.filter(
    s => docVerifyMap[s]?.status === 'sah' || checkedDocs[s] || transaction.kelengkapan_dokumen === 'LENGKAP'
  ).length;
  const rejectedCount = syaratList.filter(s => docVerifyMap[s]?.status === 'ditolak').length;

  const noSpm = transaction.no_spm_spp || transaction.no_pengajuan || 'SPJ';

  const ensureNoRejectedDocs = (actionLabel = 'meneruskan berkas') => {
    if (rejectedCount > 0) {
      showInAppNotice(
        'Pengesahan Berkas Ditahan',
        `Tidak dapat ${actionLabel}: masih ada ${rejectedCount} dokumen syarat berstatus "Tidak Sesuai / Ditolak". Kembalikan ke Meja PJ untuk revisi atau sahkan dokumen tersebut melalui popup verifikasi.`,
        'error'
      );
      return false;
    }
    return true;
  };

  const handleMarkAllDocsSah = () => {
    const nextMap = { ...docVerifyMap };
    const nextChecked = { ...checkedDocs };
    syaratList.forEach((syarat) => {
      nextMap[syarat] = {
        status: 'sah',
        reason: '',
        verifiedBy: currentUser?.nama || 'Verifikator',
        verifiedRole: currentUser?.role || 'verifikator',
        verifiedAt: new Date().toLocaleDateString('id-ID')
      };
      nextChecked[syarat] = true;
    });
    setDocVerifyMap(nextMap);
    setCheckedDocs(nextChecked);
    if (updateTransactionStatus && transaction?.id) {
      updateTransactionStatus(transaction.id, { doc_verify_status: nextMap });
    }
  };

  // Actions per Desk
  const handleApprovePPK = () => {
    if (!ensureNoRejectedDocs('menyetujui di Meja PPK')) return;
    updateTransactionStatus(transaction.id, {
      status_dokumen: 'Di Bendahara',
      posisi_dokumen: 'Di Bendahara',
      meja_berkas: 'Meja Bendahara (Pilih LS/GUP, Verifikasi Kuitansi & Pajak)',
      review_ppk: reviewNote ? `Disetujui PPK: ${reviewNote}` : 'Komitmen & dokumen disetujui PPK, diteruskan ke Meja Bendahara'
    });

    addNotification({
      title: 'Berkas Masuk ke Meja Bendahara',
      message: `Berkas No. ${noSpm} (${transaction.uraian_kegiatan}) disetujui PPK. Bendahara silakan tentukan mekanisme LS/GUP & verifikasi pajak.`,
      type: 'info',
      category: 'disposisi',
      targetRole: ['bendahara', 'superadmin'],
      no_spm: noSpm,
      transactionId: transaction.id,
      link: `/pengajuan-spj/${transaction.id}`
    });

    setSuccessNotice('Dokumen berhasil disetujui PPK dan diteruskan ke Meja Bendahara.');
    setReviewNote('');
    setTimeout(() => setSuccessNotice(''), 4000);
  };

  const handleMintaPerbaikanPPK = () => {
    if (!reviewNote.trim()) {
      showInAppNotice('Catatan Kekurangan Diperlukan', 'Mohon tuliskan catatan kekurangan dokumen pada kolom Catatan Verifikasi sebelum mengembalikan ke Meja PJ.');
      return;
    }
    updateTransactionStatus(transaction.id, {
      status_dokumen: 'Perlu Perbaikan',
      posisi_dokumen: 'Perlu Revisi',
      meja_berkas: 'Meja PJ Kegiatan (Revisi Dokumen)',
      catatan_kekurangan: reviewNote,
      review_ppk: `Perlu Perbaikan: ${reviewNote}`
    });

    addNotification({
      title: 'Perbaikan Berkas SPJ Diperlukan',
      message: `PPK mengembalikan berkas No. ${noSpm} ke Meja PJ: "${reviewNote}".`,
      type: 'warning',
      category: 'revisi',
      targetRole: ['pegawai', 'pj_kegiatan', 'superadmin'],
      targetNip: [transaction.pj_kegiatan_nip],
      no_spm: noSpm,
      transactionId: transaction.id,
      link: `/pengajuan-spj/${transaction.id}`
    });

    setSuccessNotice('Dokumen berhasil dikembalikan ke Meja PJ Kegiatan untuk perbaikan.');
    setReviewNote('');
    setTimeout(() => setSuccessNotice(''), 4000);
  };

  const handleApproveBendahara = () => {
    if (!ensureNoRejectedDocs('melanjutkan ke Meja PPSPM')) return;
    if (!selectedMekanisme || !['LS', 'GUP'].includes(selectedMekanisme)) {
      showInAppNotice('Pilih Mekanisme Pembayaran', 'Bendahara wajib menentukan mekanisme pembayaran terlebih dahulu (LS atau GUP) sebelum meneruskan ke Meja PPSPM.');
      return;
    }

    updateTransactionStatus(transaction.id, {
      mekanisme_ls_gup: selectedMekanisme,
      status_dokumen: 'Di PPSPM',
      posisi_dokumen: 'Di PPSPM',
      meja_berkas: 'Meja PPSPM (Pengujian Formal & Penerbitan SPM)',
      review_bdh: reviewNote
        ? `Mekanisme ${selectedMekanisme} ditetapkan Bendahara. ${reviewNote}`
        : `Mekanisme ${selectedMekanisme} ditetapkan, kuitansi & pajak diverifikasi Bendahara -> diteruskan ke Meja PPSPM`
    });

    addNotification({
      title: `Pengujian SPM (${selectedMekanisme}) di Meja PPSPM`,
      message: `Bendahara menetapkan mekanisme ${selectedMekanisme} & memverifikasi pajak berkas No. ${noSpm}. Siap diuji di Meja PPSPM.`,
      type: 'info',
      category: 'disposisi',
      targetRole: ['ppspm', 'kpa', 'superadmin'],
      no_spm: noSpm,
      transactionId: transaction.id,
      link: `/pengajuan-spj/${transaction.id}`
    });

    setSuccessNotice(`Mekanisme pembayaran (${selectedMekanisme}) ditetapkan Bendahara & berkas diteruskan ke Meja PPSPM.`);
    setReviewNote('');
    setTimeout(() => setSuccessNotice(''), 4000);
  };

  const handleMintaPerbaikanBendahara = () => {
    if (!reviewNote.trim()) {
      showInAppNotice('Catatan Kekurangan Diperlukan', 'Mohon tuliskan catatan kekurangan kuitansi atau perhitungan pajak sebelum mengembalikan ke Meja PJ.');
      return;
    }
    updateTransactionStatus(transaction.id, {
      status_dokumen: 'Perlu Perbaikan',
      posisi_dokumen: 'Perlu Revisi',
      meja_berkas: 'Meja PJ Kegiatan (Revisi Dokumen)',
      catatan_kekurangan: `Catatan Bendahara: ${reviewNote}`,
      review_bdh: `Perlu Perbaikan: ${reviewNote}`
    });

    addNotification({
      title: 'Perbaikan Kuitansi / Pajak di Meja PJ',
      message: `Bendahara meminta perbaikan kuitansi/pajak berkas No. ${noSpm}: "${reviewNote}".`,
      type: 'warning',
      category: 'revisi',
      targetRole: ['pegawai', 'pj_kegiatan', 'superadmin'],
      targetNip: [transaction.pj_kegiatan_nip],
      no_spm: noSpm,
      transactionId: transaction.id,
      link: `/pengajuan-spj/${transaction.id}`
    });

    setSuccessNotice('Dokumen dikembalikan ke Meja PJ Kegiatan untuk perbaikan kuitansi/pajak.');
    setReviewNote('');
    setTimeout(() => setSuccessNotice(''), 4000);
  };

  // PPSPM klik Setuju -> SPM Terbit -> Masuk fase Pencairan (LS: H+2 Hari Kerja | GUP: Hari H eksekusi Bendahara)
  const handleApprovePPSPM = () => {
    if (!ensureNoRejectedDocs('menerbitkan SPM di Meja PPSPM')) return;
    const todayISO = new Date().toISOString().split('T')[0];
    const mech = transaction.mekanisme_ls_gup === 'GUP' ? 'GUP' : 'LS';
    const sched = computeDisbursementSchedule(mech, todayISO);

    updateTransactionStatus(transaction.id, {
      status_dokumen: 'Menunggu Pencairan',
      posisi_dokumen: 'Menunggu Pencairan',
      meja_berkas: sched.mejaText,
      kelengkapan_dokumen: 'LENGKAP',
      tanggal_spm: sched.tanggalSpm,
      estimasi_cair_tanggal: sched.estimasiCairTanggal,
      jadwal_cair_label: sched.labelJadwal,
      review_ppspm: reviewNote
        ? `SPM Disetujui PPSPM (${mech}): ${reviewNote}. ${sched.keterangan}`
        : `SPM resmi diterbitkan PPSPM (${mech}). ${sched.keterangan}`
    });

    addNotification({
      title: mech === 'GUP'
        ? `SPM GUP Disetujui — Siap Dicairkan Hari Ini (Hari H)`
        : `SPM LS Terbit — Jadwal Pencairan H+2 (${formatTanggalID(sched.estimasiCairTanggal)})`,
      message: `PPSPM menerbitkan SPM No. ${noSpm} (${mech}). ${sched.keterangan}`,
      type: mech === 'GUP' ? 'success' : 'info',
      category: 'pencairan',
      targetRole: ['bendahara', 'ppk', 'kpa', 'superadmin'],
      no_spm: noSpm,
      transactionId: transaction.id,
      link: `/pengajuan-spj/${transaction.id}`
    });

    setSuccessNotice(`SPM resmi diterbitkan PPSPM (${mech}). ${sched.keterangan}`);
    setReviewNote('');
    setTimeout(() => setSuccessNotice(''), 5000);
  };

  const handleTolakPPSPM = () => {
    updateTransactionStatus(transaction.id, {
      status_dokumen: 'Di Bendahara',
      posisi_dokumen: 'Di Bendahara',
      meja_berkas: 'Meja Bendahara (Pilih LS/GUP, Verifikasi Kuitansi & Pajak)',
      review_ppspm: reviewNote ? `Ditolak PPSPM: ${reviewNote}` : 'SPM belum memenuhi syarat pengujian, dikembalikan ke Bendahara'
    });

    addNotification({
      title: 'SPM Dikembalikan ke Meja Bendahara',
      message: `PPSPM mengembalikan berkas No. ${noSpm} ke Bendahara: "${reviewNote}".`,
      type: 'warning',
      category: 'disposisi',
      targetRole: ['bendahara', 'superadmin'],
      no_spm: noSpm,
      transactionId: transaction.id,
      link: `/pengajuan-spj/${transaction.id}`
    });

    setSuccessNotice('SPM ditolak dan dokumen dikembalikan ke Meja Bendahara.');
    setReviewNote('');
    setTimeout(() => setSuccessNotice(''), 4000);
  };

  // Eksekusi Pencairan Dana di Meja Bendahara -> Selesai / SP2D Terbit
  const handleExecuteDisbursement = () => {
    const todayISO = new Date().toISOString().split('T')[0];
    const mech = transaction.mekanisme_ls_gup || 'LS';

    updateTransactionStatus(transaction.id, {
      status_dokumen: 'Selesai',
      posisi_dokumen: 'Selesai',
      meja_berkas: 'Meja Arsip Keuangan (Lunas / SP2D Terbit)',
      kelengkapan_dokumen: 'LENGKAP',
      tanggal_sp2d: todayISO,
      review_bdh: reviewNote
        ? `Dana dicairkan Bendahara (${mech}): ${reviewNote}`
        : `Pencairan dana (${mech}) berhasil dieksekusi pada ${todayISO}`
    });

    addNotification({
      title: `Dana Cair & Berkas Lunas (${mech})`,
      message: `Berkas No. ${noSpm} senilai Rp ${Number(transaction.jumlah_pembayaran || 0).toLocaleString('id-ID')} resmi dicairkan dan masuk realisasi RPD.`,
      type: 'success',
      category: 'pencairan',
      targetRole: ['all'],
      no_spm: noSpm,
      transactionId: transaction.id,
      link: `/pengajuan-spj/${transaction.id}`
    });

    setSuccessNotice('Pencairan dana dikonfirmasi selesai! Berkas dipindahkan ke Meja Arsip & Realisasi RPD otomatis terhitung.');
    setReviewNote('');
    setTimeout(() => setSuccessNotice(''), 5000);
  };

  const handleAjukanUlangPJ = () => {
    updateTransactionStatus(transaction.id, {
      status_dokumen: 'Di PPK',
      posisi_dokumen: 'Di PPK',
      meja_berkas: 'Meja PPK (Peninjauan Komitmen & SPP)',
      catatan_kekurangan: '',
      review_ppk: reviewNote ? `Perbaikan dari PJ: ${reviewNote}` : 'Dokumen perbaikan telah diunggah oleh PJ'
    });

    addNotification({
      title: 'Perbaikan SPJ Dikirim Kembali ke PPK',
      message: `PJ Kegiatan mengunggah perbaikan berkas No. ${noSpm} ke Meja PPK.`,
      type: 'info',
      category: 'disposisi',
      targetRole: ['ppk', 'superadmin'],
      no_spm: noSpm,
      transactionId: transaction.id,
      link: `/pengajuan-spj/${transaction.id}`
    });

    setSuccessNotice('Dokumen berhasil diajukan ke Meja PPK.');
    setReviewNote('');
    setTimeout(() => setSuccessNotice(''), 4000);
  };

  // Timeline 6 Tahap
  const timelineSteps = [
    { key: 'Draft', label: '1. Draf PJ' },
    { key: 'Di PPK', label: '2. Meja PPK' },
    { key: 'Di Bendahara', label: '3. Meja Bendahara' },
    { key: 'Di PPSPM', label: '4. Meja PPSPM' },
    { key: 'Menunggu Pencairan', label: '5. Jadwal / Cair SPM' },
    { key: 'Selesai', label: '6. Arsip (Cair)' }
  ];

  const getStepStatus = (stepKey) => {
    const order = ['Draft', 'Di PPK', 'Di Bendahara', 'Di PPSPM', 'Menunggu Pencairan', 'Selesai'];
    const currentIdx = order.indexOf(transaction.status_dokumen === 'Perlu Perbaikan' ? 'Draft' : transaction.status_dokumen);
    const targetIdx = order.indexOf(stepKey);

    if (transaction.status_dokumen === 'Perlu Perbaikan' && stepKey === 'Draft') return 'active';
    if (transaction.status_dokumen === stepKey) return 'active';
    if (targetIdx < currentIdx || transaction.status_dokumen === 'Selesai') return 'completed';
    return 'pending';
  };

  const personel = transaction.personel_kegiatan || null;
  const isMechanismSet = transaction.mekanisme_ls_gup === 'LS' || transaction.mekanisme_ls_gup === 'GUP';

  return (
    <div className="space-y-6 max-w-5xl mx-auto font-sans">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <Link
          to="/pengajuan-spj"
          className="inline-flex items-center gap-1.5 text-xs text-purple-700 hover:text-purple-900 font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Daftar SPJ</span>
        </Link>

        <button
          onClick={() => window.print()}
          className="px-3.5 py-1.5 rounded-xl border border-purple-200 text-purple-900 bg-white hover:bg-purple-50 font-bold text-xs flex items-center gap-1.5 shadow-2xs self-start"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Cetak Lembar Kontrol</span>
        </button>
      </div>

      {/* Success Banner */}
      {successNotice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 animate-in slide-in-from-top">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
          <span className="font-semibold">{successNotice}</span>
        </div>
      )}

      {/* Main Card Header */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#250b52] via-[#38117a] to-[#4c1d95] text-white shadow-xl space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-mono font-bold bg-amber-400 text-purple-950 px-2 py-0.5 rounded-md">
                {transaction.no_spm_spp || transaction.no_pengajuan}
              </span>
              <span className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-md ${
                isMechanismSet ? 'bg-white/15 text-emerald-200' : 'bg-white/10 text-purple-200'
              }`}>
                {isMechanismSet ? transaction.mekanisme_ls_gup : 'Mekanisme: Menunggu Bendahara'}
              </span>
              <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-md bg-purple-400/20 text-amber-300">
                MAK: {transaction.kode_akun}{transaction.sub_jenis ? ` • ${transaction.sub_jenis}` : ''}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-1">
              {transaction.uraian_kegiatan}
            </h1>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-[11px] text-purple-200">Jumlah Netto Pembayaran</p>
            <p className="text-2xl font-black text-amber-300 font-mono mt-0.5">
              Rp {Number(transaction.jumlah_pembayaran || 0).toLocaleString('id-ID')}
            </p>
          </div>
        </div>

        {/* Visual Custody Chain Timeline (6 Langkah) */}
        <div className="pt-4 border-t border-purple-800/60">
          <p className="text-[10px] font-bold text-purple-300 uppercase tracking-wider mb-2.5">
            Rantai Penjagaan Posisi Meja Berkas (Chain of Custody):
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
            {timelineSteps.map(step => {
              const status = getStepStatus(step.key);
              return (
                <div
                  key={step.key}
                  className={`p-2 rounded-xl border text-center text-xs transition ${status === 'active'
                      ? 'bg-amber-400 text-purple-950 border-amber-300 font-extrabold shadow-md'
                      : status === 'completed'
                        ? 'bg-emerald-900/60 text-emerald-200 border-emerald-500/40 font-semibold'
                        : 'bg-white/5 text-purple-400 border-purple-800/60'
                    }`}
                >
                  <div className="text-[10px] truncate">{step.label}</div>
                  <div className="text-[9px] mt-0.5 uppercase tracking-wide opacity-80">
                    {status === 'active' ? '● Aktif' : status === 'completed' ? '✓ Selesai' : 'Terkunci'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Meta Bar */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-3 text-xs text-purple-200">
          <div className="flex flex-wrap items-center gap-4">
            <span className="flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-amber-300" />
              <span>Posisi Meja: <strong>{transaction.meja_berkas || authority.deskName}</strong></span>
            </span>
            <span className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-purple-300" />
              <span>Diterima: {transaction.tanggal_terima}</span>
            </span>
            {transaction.estimasi_cair_tanggal && (
              <span className="flex items-center gap-1.5 text-amber-200 font-bold">
                <Clock className="w-3.5 h-3.5" />
                <span>Jadwal Cair ({transaction.mekanisme_ls_gup}): {formatTanggalID(transaction.estimasi_cair_tanggal)}</span>
              </span>
            )}
          </div>

          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${transaction.kelengkapan_dokumen === 'LENGKAP'
              ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
              : 'bg-rose-500/20 text-rose-200 border-rose-400/40'
            }`}>
            {transaction.kelengkapan_dokumen}
          </span>
        </div>
      </div>

      {/* Kartu Susunan Personel Pelaksana Kegiatan (PJ, Pengawas, Mitra/Petugas) */}
      <div className="p-5 rounded-3xl bg-white border border-purple-100 shadow-2xs space-y-3 text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-purple-50 pb-2.5">
          <div className="flex items-center gap-2">
            <Users2 className="w-4 h-4 text-purple-700" />
            <h3 className="text-sm font-extrabold text-slate-900">Susunan Personel Terintegrasi dalam Kegiatan Ini</h3>
          </div>
          <Link
            to="/monitoring-mitra"
            className="text-[11px] font-bold text-purple-700 hover:underline inline-flex items-center gap-1"
          >
            <span>Buka Manajemen Mitra & Generate SPK/BAST</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="p-3 rounded-2xl bg-purple-50/50 border border-purple-100">
            <span className="text-[10px] font-bold uppercase text-purple-800 block">Penanggung Jawab (PJ)</span>
            <p className="font-extrabold text-slate-900 mt-0.5">{transaction.pj_nama}</p>
            <p className="text-[10px] font-mono text-slate-500">NIP: {transaction.pj_kegiatan_nip || '-'} • Tim {transaction.tim_kerja}</p>
          </div>
          <div className="p-3 rounded-2xl bg-indigo-50/50 border border-indigo-100">
            <span className="text-[10px] font-bold uppercase text-indigo-800 block">Pengawas / Koordinator</span>
            <p className="font-extrabold text-slate-900 mt-0.5">{personel?.pengawas?.nama || transaction.pj_nama}</p>
            <p className="text-[10px] text-slate-500">Penginput Draf: {transaction.pengaju_nama || transaction.pj_nama}</p>
          </div>
          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] font-bold uppercase text-slate-600 block">Petugas Lapangan / Pelaksana</span>
            <p className="font-extrabold text-slate-900 mt-0.5">
              {personel?.petugas_lapangan?.length > 0
                ? `${personel.petugas_lapangan.length} Petugas Terdaftar`
                : 'Tidak ada rincian petugas tambahan'}
            </p>
            {personel?.petugas_lapangan?.length > 0 && (
              <p className="text-[10px] text-slate-600 truncate mt-0.5">
                {personel.petugas_lapangan.map(p => `${p.nama} (${p.kecamatan})`).join(', ')}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* PANEL PENGESAHAN & PENGALIHAN MEJA BERKAS */}
      {/* ===================================================================== */}
      <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-purple-50 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-purple-700" />
            <h3 className="text-sm font-extrabold text-slate-900">
              Panel Pengesahan & Pengalihan Meja Berkas
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canVerifyDocs && (
              <button
                type="button"
                onClick={() => setShowVerifyPopup(true)}
                className="px-3 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-xs transition"
              >
                <ClipboardCheck className="w-3.5 h-3.5 text-amber-300" />
                <span>Verifikasi Berkas SPJ (Popup)</span>
              </button>
            )}
            {authority.isSuperadminOverride && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 flex items-center gap-1">
                <Crown className="w-3 h-3 text-amber-700" />
                <span>Mode Superadmin</span>
              </span>
            )}
            <span className="text-[11px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-md">
              Posisi: {authority.deskName}
            </span>
          </div>
        </div>

        {!authority.canAct ? (
          <div className="p-4 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-950 space-y-2">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-200/80 text-amber-900 flex items-center justify-center flex-shrink-0 mt-0.5">
                <Lock className="w-5 h-5 text-amber-800" />
              </div>
              <div className="space-y-1">
                <h4 className="font-extrabold text-xs text-amber-900">
                  Wewenang Aksi Terkunci: Berkas Sedang Berada di Meja Lain
                </h4>
                <p className="text-xs text-amber-800 leading-relaxed">{authority.reason}</p>
                <p className="text-[11px] text-amber-700/80">
                  Akun aktif Anda: <strong>{currentUser?.nama}</strong> (<span className="uppercase font-mono font-bold">{currentUser?.role}</span>)
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="space-y-4 animate-in fade-in">
            {/* KHUSUS MEJA BENDAHARA: PILIH MEKANISME PEMBAYARAN (LS / GUP) */}
            {transaction.status_dokumen === 'Di Bendahara' && (
              <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
                    <Banknote className="w-4 h-4 text-amber-700" />
                    <span>Penentuan Mekanisme Pembayaran oleh Bendahara (Wajib)</span>
                  </h4>
                  <span className="text-[10px] font-bold text-amber-800">
                    Menentukan jadwal pencairan setelah SPM terbit
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <button
                    type="button"
                    onClick={() => setSelectedMekanisme('LS')}
                    className={`p-3 rounded-xl border text-left transition ${
                      selectedMekanisme === 'LS'
                        ? 'bg-blue-600 text-white border-blue-700 shadow-sm'
                        : 'bg-white text-slate-800 border-amber-200 hover:border-blue-400'
                    }`}
                  >
                    <div className="font-extrabold">LS — Langsung (KPPN ke Rekening Penerima)</div>
                    <div className={`text-[10px] mt-0.5 ${selectedMekanisme === 'LS' ? 'text-blue-100' : 'text-slate-500'}`}>
                      Jadwal Pencairan: <strong>H+2 hari kerja</strong> setelah tanggal penerbitan SPM oleh PPSPM.
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedMekanisme('GUP')}
                    className={`p-3 rounded-xl border text-left transition ${
                      selectedMekanisme === 'GUP'
                        ? 'bg-emerald-600 text-white border-emerald-700 shadow-sm'
                        : 'bg-white text-slate-800 border-amber-200 hover:border-emerald-400'
                    }`}
                  >
                    <div className="font-extrabold">GUP — Ganti Uang Persediaan (Kas Bendahara)</div>
                    <div className={`text-[10px] mt-0.5 ${selectedMekanisme === 'GUP' ? 'text-emerald-100' : 'text-slate-500'}`}>
                      Jadwal Pencairan: <strong>Langsung Hari H</strong> saat PPSPM klik setuju, sesuai eksekusi Bendahara.
                    </div>
                  </button>
                </div>
              </div>
            )}

            {/* KHUSUS MEJA PENCAIRAN (SETELAH SPM TERBIT) */}
            {transaction.status_dokumen === 'Menunggu Pencairan' && (
              <div className={`p-4 rounded-2xl border space-y-2 text-xs ${
                transaction.mekanisme_ls_gup === 'GUP'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                  : 'bg-cyan-50 border-cyan-200 text-cyan-950'
              }`}>
                <div className="font-extrabold flex items-center gap-2">
                  <Banknote className="w-4 h-4" />
                  <span>
                    {transaction.mekanisme_ls_gup === 'GUP'
                      ? 'Mekanisme GUP: Siap Dieksekusi Cair Hari H oleh Bendahara'
                      : `Mekanisme LS: Jadwal Pencairan H+2 Hari Kerja (${formatTanggalID(transaction.estimasi_cair_tanggal)})`}
                  </span>
                </div>
                <p className="text-[11px] opacity-90">
                  Tanggal SPM Diterbitkan PPSPM: <strong className="font-mono">{transaction.tanggal_spm || transaction.tanggal_proses}</strong>.
                  Klik tombol eksekusi di bawah ketika dana sudah dicairkan / SP2D terbit agar berkas masuk Arsip & realisasi RPD terhitung.
                </p>
              </div>
            )}

            {/* Peringatan otomatis jika ada dokumen syarat yang ditolak */}
            {rejectedCount > 0 && ['Di PPK', 'Di Bendahara', 'Di PPSPM'].includes(transaction.status_dokumen) && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex items-center gap-2 font-semibold">
                <XCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  Terdapat <strong>{rejectedCount} dokumen syarat</strong> berstatus <em>Tidak Sesuai / Ditolak</em>. Berkas tertahan untuk disetujui maju — silakan kembalikan ke Meja PJ (Minta Revisi) atau perbarui status pemeriksaannya.
                </span>
              </div>
            )}

            {/* Review Note Input */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Catatan Verifikasi / Disposisi:
              </label>
              <textarea
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
                placeholder="Tuliskan catatan verifikasi, nomor SPM/SP2D, atau alasan revisi dokumen..."
                rows={2}
                className="w-full px-4 py-2 bg-purple-50/40 border border-purple-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
            </div>

            {/* Tombol Aksi Spesifik Meja */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {transaction.status_dokumen === 'Di PPK' && (
                <>
                  <button
                    onClick={handleApprovePPK}
                    className="px-5 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs flex items-center gap-2 shadow-md transition"
                  >
                    <CheckCircle2 className="w-4 h-4 text-amber-300" />
                    <span>Setujui Sebagai PPK (Teruskan ke Meja Bendahara)</span>
                  </button>
                  <button
                    onClick={handleMintaPerbaikanPPK}
                    className="px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs flex items-center gap-1.5 border border-amber-200"
                  >
                    <AlertCircle className="w-4 h-4 text-amber-700" />
                    <span>Kembalikan ke Meja PJ (Minta Revisi)</span>
                  </button>
                </>
              )}

              {transaction.status_dokumen === 'Di Bendahara' && (
                <>
                  <button
                    onClick={handleApproveBendahara}
                    className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs flex items-center gap-2 shadow-md transition"
                  >
                    <CheckCircle2 className="w-4 h-4 text-amber-200" />
                    <span>Simpan Mekanisme ({selectedMekanisme || 'Pilih LS/GUP'}) & Kirim ke Meja PPSPM</span>
                  </button>
                  <button
                    onClick={handleMintaPerbaikanBendahara}
                    className="px-4 py-2.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-xs flex items-center gap-1.5 border border-amber-200"
                  >
                    <AlertCircle className="w-4 h-4 text-amber-700" />
                    <span>Kembalikan ke Meja PJ (Revisi Kuitansi/Pajak)</span>
                  </button>
                </>
              )}

              {transaction.status_dokumen === 'Di PPSPM' && (
                <>
                  <button
                    onClick={handleApprovePPSPM}
                    className="px-6 py-2.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-extrabold text-xs flex items-center gap-2 shadow-md transition"
                  >
                    <FileText className="w-4 h-4 text-indigo-200" />
                    <span>
                      {transaction.mekanisme_ls_gup === 'GUP'
                        ? 'Setujui & Terbitkan SPM (GUP Langsung Siap Cair Hari H)'
                        : 'Setujui & Terbitkan SPM (Jadwal Cair LS H+2 Hari Kerja)'}
                    </span>
                  </button>
                  <button
                    onClick={handleTolakPPSPM}
                    className="px-4 py-2.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-900 font-bold text-xs flex items-center gap-1.5 border border-rose-200"
                  >
                    <RotateCcw className="w-4 h-4 text-rose-700" />
                    <span>Tolak & Kembalikan ke Meja Bendahara</span>
                  </button>
                </>
              )}

              {transaction.status_dokumen === 'Menunggu Pencairan' && (
                <button
                  onClick={handleExecuteDisbursement}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs flex items-center gap-2 shadow-md transition"
                >
                  <Banknote className="w-4 h-4 text-amber-300" />
                  <span>
                    {transaction.mekanisme_ls_gup === 'GUP'
                      ? 'Eksekusi Pencairan Dana GUP (Hari H) → Lunas'
                      : 'Konfirmasi SP2D / Pencairan LS Selesai → Arsip'}
                  </span>
                </button>
              )}

              {(transaction.status_dokumen === 'Perlu Perbaikan' || transaction.status_dokumen === 'Draft') && (
                <button
                  onClick={handleAjukanUlangPJ}
                  className="px-6 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs flex items-center gap-2 shadow-md transition"
                >
                  <Send className="w-4 h-4 text-amber-300" />
                  <span>Ajukan Dokumen ke Meja PPK</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Rincian Finansial & Checklist Verifikasi Dokumen */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-slate-800 border-b border-purple-50 pb-2">
            Rincian Nilai & Jadwal Pencairan
          </h3>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1">
              <span className="text-slate-500">Jumlah Pengeluaran Bruto</span>
              <span className="font-mono font-bold text-slate-900">
                Rp {Number(transaction.jumlah_pengeluaran || 0).toLocaleString('id-ID')}
              </span>
            </div>
            <div className="flex justify-between py-1 text-rose-600">
              <span>Jumlah Potongan Pajak</span>
              <span className="font-mono font-bold">
                - Rp {Number(transaction.jumlah_potongan || 0).toLocaleString('id-ID')}
              </span>
            </div>
            <div className="flex justify-between py-2 border-t border-purple-100 font-extrabold text-sm text-purple-950">
              <span>Jumlah Pembayaran Netto</span>
              <span className="font-mono text-emerald-700">
                Rp {Number(transaction.jumlah_pembayaran || 0).toLocaleString('id-ID')}
              </span>
            </div>
            <div className="pt-2 border-t border-purple-50 space-y-1 text-[11px] text-slate-600">
              <div className="flex justify-between">
                <span>Mekanisme Pembayaran:</span>
                <strong className="text-purple-900">{isMechanismSet ? transaction.mekanisme_ls_gup : 'Belum Dipilih Bendahara'}</strong>
              </div>
              {transaction.tanggal_spm && (
                <div className="flex justify-between">
                  <span>Tanggal Terbit SPM:</span>
                  <strong className="font-mono">{transaction.tanggal_spm}</strong>
                </div>
              )}
              {transaction.estimasi_cair_tanggal && (
                <div className="flex justify-between">
                  <span>Jadwal Estimasi Cair:</span>
                  <strong className="text-cyan-800">{transaction.jadwal_cair_label || formatTanggalID(transaction.estimasi_cair_tanggal)}</strong>
                </div>
              )}
              {transaction.tanggal_sp2d && (
                <div className="flex justify-between">
                  <span>Tanggal SP2D / Cair Final:</span>
                  <strong className="font-mono text-emerald-700">{transaction.tanggal_sp2d}</strong>
                </div>
              )}
            </div>
          </div>

          {transaction.catatan_kekurangan && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs mt-3">
              <strong>Catatan Kekurangan Dokumen:</strong>
              <p className="mt-0.5">{transaction.catatan_kekurangan}</p>
            </div>
          )}
        </div>

        {/* Checklist & Fungsi Verifikasi Pemeriksaan Kesesuaian Dokumen */}
        <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-3">
          <div className="border-b border-purple-50 pb-2.5 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                Checklist & Verifikasi Dokumen ({akun.kode})
              </h3>
              <p className="text-[10px] text-slate-500 mt-0.5">
                Progres pemeriksaan: <strong className="text-emerald-700">{verifiedSahCount}/{syaratList.length} Sah</strong>
                {rejectedCount > 0 && <span className="text-rose-600 font-bold ml-2">• {rejectedCount} Ditolak</span>}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1.5 shrink-0">
              <span className="text-[10px] text-purple-700 font-semibold text-right max-w-[170px] truncate">{akun.nama}</span>
              {canVerifyDocs && (
                <button
                  type="button"
                  onClick={() => setShowVerifyPopup(true)}
                  className="px-2.5 py-1 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-900 text-[10px] font-extrabold inline-flex items-center gap-1 transition"
                >
                  <ClipboardCheck className="w-3 h-3" />
                  <span>Buka Popup Verifikasi</span>
                </button>
              )}
            </div>
          </div>

          <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
            {syaratList.map((syarat, idx) => {
              const uploadedMeta = transaction.uploaded_docs?.[syarat];
              const verifyEntry = docVerifyMap[syarat];
              const isChecked = verifyEntry?.status === 'sah' || checkedDocs[syarat] || transaction.kelengkapan_dokumen === 'LENGKAP';
              const isRejected = verifyEntry?.status === 'ditolak';

              return (
                <div
                  key={idx}
                  className={`flex flex-col gap-2 p-2.5 rounded-xl border text-xs transition ${isRejected
                      ? 'bg-red-50/70 border-red-200'
                      : isChecked
                        ? 'bg-emerald-50/50 border-emerald-200'
                        : 'bg-slate-50/50 border-purple-50 hover:bg-purple-50/40'
                    }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <label className="flex items-start gap-2.5 cursor-pointer flex-1 min-w-0">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleDoc(syarat)}
                        className="mt-0.5 rounded text-purple-600 focus:ring-purple-400 shrink-0"
                      />
                      <div className="min-w-0">
                        <span className={`block leading-snug ${isRejected ? 'text-red-800 font-bold' : isChecked ? 'font-semibold text-purple-950' : 'text-slate-700'}`}>
                          {idx + 1}. {syarat}
                        </span>
                        {uploadedMeta ? (
                          <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-medium mt-0.5 truncate max-w-full">
                            <UploadCloud className="w-3 h-3 shrink-0" />
                            <span className="truncate">{uploadedMeta.fileName} ({formatFileSize(uploadedMeta.fileSize)})</span>
                          </span>
                        ) : (
                          <span className="block text-[10px] text-slate-400 mt-0.5 italic">Belum ada file digital terlampir</span>
                        )}
                        {verifyEntry?.status === 'sah' && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[9px] font-bold">
                            ✓ Terverifikasi Sesuai ({verifyEntry.verifiedBy})
                          </span>
                        )}
                        {isRejected && (
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded bg-red-100 text-red-700 text-[10px] font-bold">
                            ✕ Tidak Sesuai: {verifyEntry.reason || 'Perlu perbaikan'}
                          </span>
                        )}
                      </div>
                    </label>

                    <div className="flex items-center gap-1 shrink-0">
                      {canVerifyDocs && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleVerifyDoc(syarat, verifyEntry?.status === 'sah' ? null : 'sah')}
                            title="Tandai Sesuai / Sah"
                            className={`p-1.5 rounded-lg border text-[10px] font-bold transition ${
                              verifyEntry?.status === 'sah'
                                ? 'bg-emerald-600 text-white border-emerald-700'
                                : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setRejectModal({
                                isOpen: true,
                                docName: syarat,
                                reason: verifyEntry?.reason || 'Dokumen tidak sesuai / belum lengkap'
                              })
                            }
                            title="Tandai Tidak Sesuai / Tolak"
                            className={`p-1.5 rounded-lg border text-[10px] font-bold transition ${
                              isRejected
                                ? 'bg-rose-600 text-white border-rose-700'
                                : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                            }`}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {uploadedMeta && (
                        <button
                          type="button"
                          onClick={() => setPreviewDoc({ docName: syarat, ...uploadedMeta })}
                          className="px-2 py-1.5 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold text-[10px] flex items-center gap-1 transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Cek</span>
                        </button>
                      )}
                      {canReuploadDocs && (
                        <label className="px-2 py-1.5 rounded-lg bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold text-[10px] flex items-center gap-1 cursor-pointer transition">
                          <UploadCloud className="w-3.5 h-3.5" />
                          <span>{uploadedMeta ? 'Ganti' : 'Unggah'}</span>
                          <input
                            type="file"
                            accept=".pdf,image/*,.xlsx,.xls"
                            className="hidden"
                            onChange={(e) => handleReuploadDoc(syarat, e)}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Riwayat Audit Trail */}
      <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-3">
        <h3 className="text-sm font-bold text-slate-800 border-b border-purple-50 pb-2 flex items-center gap-2">
          <History className="w-4 h-4 text-purple-700" />
          <span>Riwayat Jejak Disposisi Meja (Audit Trail)</span>
        </h3>

        {transaction.logs && transaction.logs.length > 0 ? (
          <div className="space-y-3 pt-1">
            {transaction.logs.map((log, idx) => (
              <div key={log.id || idx} className="p-3 bg-purple-50/40 border border-purple-100 rounded-2xl flex items-start justify-between text-xs gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-purple-950">{log.actor_nama}</span>
                    <span className="text-[10px] bg-purple-100 text-purple-800 px-1.5 py-0.2 rounded font-mono font-semibold">
                      {log.actor_role?.toUpperCase()}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Memindahkan berkas ke: <strong className="text-purple-900">{log.meja_tujuan}</strong>
                  </p>
                  {log.catatan && (
                    <p className="text-[11px] text-slate-500 italic mt-0.5">"{log.catatan}"</p>
                  )}
                </div>
                <div className="text-[10px] text-slate-400 font-mono whitespace-nowrap">
                  {new Date(log.timestamp).toLocaleDateString('id-ID', { hour: '2-digit', minute: '2-digit' })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="p-4 text-center text-xs text-slate-400 italic">
            Belum ada perpindahan meja lebih lanjut tercatat untuk berkas ini.
          </div>
        )}
      </div>

      <DocumentViewerModal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        docInfo={previewDoc}
        canVerify={canVerifyDocs}
        verifyStatus={previewDoc ? docVerifyMap[previewDoc.docName]?.status : null}
        onVerifyChange={handleVerifyDoc}
      />

      {/* POPUP 1: POPUP VERIFIKASI BERKAS SPJ TERPUSAT (TANPA DIALOG BROWSER) */}
      {showVerifyPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-6">
          <div className="bg-white rounded-3xl shadow-2xl border border-purple-200 w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-gradient-to-r from-[#250b52] to-[#4c1d95] text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[10px] font-bold text-amber-300 uppercase">
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  <span>Popup Pemeriksaan Kelengkapan Berkas SPJ</span>
                </div>
                <h3 className="text-base font-extrabold truncate mt-0.5">
                  [{noSpm}] {transaction.uraian_kegiatan}
                </h3>
                <p className="text-[11px] text-purple-200 truncate">
                  MAK {transaction.kode_akun} • PJ: {transaction.pj_nama} • Terverifikasi Sah: {verifiedSahCount}/{syaratList.length}
                  {rejectedCount > 0 ? ` • ${rejectedCount} Ditolak` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowVerifyPopup(false)}
                className="p-2 rounded-xl bg-white/10 hover:bg-rose-500 text-white transition shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Progress & Quick Mark All */}
            <div className="px-6 py-3 bg-purple-50/70 border-b border-purple-100 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex-1 min-w-[200px] space-y-1">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                  <span>Progres Pemeriksaan Dokumen ({verifiedSahCount}/{syaratList.length} Sah)</span>
                  <span className="text-purple-800 font-mono">
                    {syaratList.length > 0 ? Math.round((verifiedSahCount / syaratList.length) * 100) : 0}%
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-purple-100 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{ width: `${syaratList.length > 0 ? Math.round((verifiedSahCount / syaratList.length) * 100) : 0}%` }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleMarkAllDocsSah}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center gap-1.5 shadow-xs transition"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Tandai Semua Syarat Sesuai</span>
              </button>
            </div>

            {/* Daftar Dokumen di Dalam Popup */}
            <div className="flex-1 overflow-y-auto p-6 space-y-2.5">
              {syaratList.map((syarat, idx) => {
                const uploadedMeta = transaction.uploaded_docs?.[syarat];
                const verifyEntry = docVerifyMap[syarat];
                const isSah = verifyEntry?.status === 'sah' || checkedDocs[syarat] || transaction.kelengkapan_dokumen === 'LENGKAP';
                const isRejected = verifyEntry?.status === 'ditolak';

                return (
                  <div
                    key={idx}
                    className={`p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs transition ${
                      isRejected
                        ? 'bg-rose-50/70 border-rose-200'
                        : isSah
                          ? 'bg-emerald-50/50 border-emerald-200'
                          : 'bg-white border-purple-100'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className={`font-bold ${isRejected ? 'text-rose-900' : 'text-slate-900'}`}>
                        {idx + 1}. {syarat}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                        {uploadedMeta ? `File terlampir: ${uploadedMeta.fileName} (${formatFileSize(uploadedMeta.fileSize)})` : 'Belum ada file digital terlampir (periksa fisik / minta unggah)'}
                      </p>
                      {verifyEntry?.status === 'sah' && (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          ✓ Sah oleh {verifyEntry.verifiedBy}
                        </span>
                      )}
                      {isRejected && (
                        <span className="inline-block mt-1 px-2 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                          ✕ Ditolak: {verifyEntry.reason}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {uploadedMeta && (
                        <button
                          type="button"
                          onClick={() => setPreviewDoc({ docName: syarat, ...uploadedMeta })}
                          className="px-2.5 py-1.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold text-[11px] flex items-center gap-1"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Lihat File</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleVerifyDoc(syarat, verifyEntry?.status === 'sah' ? null : 'sah')}
                        className={`px-3 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1 border transition ${
                          verifyEntry?.status === 'sah'
                            ? 'bg-emerald-600 text-white border-emerald-700'
                            : 'bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Sesuai</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setRejectModal({
                            isOpen: true,
                            docName: syarat,
                            reason: verifyEntry?.reason || 'Dokumen tidak sesuai / belum lengkap'
                          })
                        }
                        className={`px-3 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1 border transition ${
                          isRejected
                            ? 'bg-rose-600 text-white border-rose-700'
                            : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                        }`}
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        <span>Tolak</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Footer Popup Verifikasi */}
            <div className="px-6 py-4 bg-slate-50 border-t border-purple-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <span className="text-slate-600 font-medium">
                {rejectedCount > 0
                  ? `Perhatian: ${rejectedCount} dokumen ditolak — silakan kembalikan ke PJ untuk perbaikan.`
                  : 'Hasil verifikasi otomatis tersimpan pada jejak berkas SPJ.'}
              </span>
              <div className="flex items-center gap-2 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={() => setShowVerifyPopup(false)}
                  className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow-sm"
                >
                  Selesai & Tutup Popup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* POPUP 2: MODAL PENOLAKAN DOKUMEN IN-APP (MENGGANTIKAN WINDOW.PROMPT) */}
      {rejectModal.isOpen && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-rose-200 w-full max-w-md p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between gap-3 border-b border-rose-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <XCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Tandai Dokumen Tidak Sesuai</h3>
                  <p className="text-[11px] text-slate-500 line-clamp-1">{rejectModal.docName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRejectModal({ isOpen: false, docName: '', reason: '' })}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <p className="text-[11px] font-bold text-slate-600">Pilih alasan cepat atau tulis catatan khusus:</p>
              <div className="flex flex-wrap gap-1.5">
                {[
                  'Lampiran belum ditandatangani / stempel',
                  'Nominal kuitansi tidak sesuai',
                  'Bukti potong pajak / faktur belum ada',
                  'File belum diunggah / hasil scan buram'
                ].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectModal(prev => ({ ...prev, reason: preset }))}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 text-[10px] font-semibold transition"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <textarea
                rows={3}
                value={rejectModal.reason}
                onChange={(e) => setRejectModal(prev => ({ ...prev, reason: e.target.value }))}
                placeholder="Tuliskan alasan penolakan atau perbaikan yang harus dilakukan PJ..."
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-rose-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-rose-400"
                autoFocus
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setRejectModal({ isOpen: false, docName: '', reason: '' })}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  const finalReason = rejectModal.reason.trim() || 'Dokumen tidak sesuai / perlu perbaikan';
                  handleVerifyDoc(rejectModal.docName, 'ditolak', finalReason);
                  setRejectModal({ isOpen: false, docName: '', reason: '' });
                }}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm"
              >
                Simpan Penolakan Dokumen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* POPUP 3: MODAL PERINGATAN / VALIDASI IN-APP (MENGGANTIKAN WINDOW.ALERT) */}
      {popupNotice && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-amber-200 w-full max-w-md p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                popupNotice.tone === 'error' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
              }`}>
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-slate-900">{popupNotice.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{popupNotice.message}</p>
              </div>
            </div>
            <div className="flex justify-end pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setPopupNotice(null)}
                className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow-sm"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
