import React, { useState, useMemo, useEffect } from 'react';
import {
  Users2,
  FileText,
  FileCheck2,
  Plus,
  Search,
  Printer,
  Download,
  Edit3,
  Trash2,
  CheckCircle2,
  Eye,
  X,
  CreditCard,
  MapPin,
  Briefcase,
  Coins,
  ShieldCheck,
  UploadCloud,
  FileSpreadsheet
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useAuth } from '../context/AuthContext';
import { usePok } from '../context/PokContext';
import { KECAMATAN_SAMBAS, TIM_KERJA_LIST } from '../lib/seedData';
import {
  loadMitraList,
  saveMitraList,
  loadMitraContracts,
  saveMitraContracts
} from '../lib/mitraData';
import {
  buildSpkDocumentHTML,
  buildBastDocumentHTML,
  openPrintDocumentWindow,
  downloadWordDocument
} from '../lib/spkBastGenerator';
import { calculateTaxes } from '../lib/taxEngine';

export default function MonitoringMitraPage() {
  const { currentUser, pegawaiList } = useAuth();
  const { pokAccounts } = usePok();

  const [activeTab, setActiveTab] = useState('kontrak'); // 'kontrak' | 'database'
  const [mitraList, setMitraList] = useState(() => loadMitraList());
  const [contracts, setContracts] = useState(() => loadMitraContracts());
  const [searchQuery, setSearchQuery] = useState('');
  const [filterKecamatan, setFilterKecamatan] = useState('Semua');
  const [notice, setNotice] = useState('');

  // Modal states
  const [showMitraModal, setShowMitraModal] = useState(false);
  const [editingMitra, setEditingMitra] = useState(null);
  const [mitraForm, setMitraForm] = useState({
    sobat_id: '',
    nama: '',
    nik: '',
    npwp: '',
    kecamatan: 'Sambas',
    desa: '',
    alamat: '',
    no_hp: '',
    nama_bank: 'Bank Kalbar',
    no_rekening: '',
    posisi_default: 'PPL',
    pendidikan: 'S1',
    status_aktif: 'Aktif'
  });

  const [showContractModal, setShowContractModal] = useState(false);
  const [contractForm, setContractForm] = useState({
    mitra_id: '',
    pok_account_id: '',
    kegiatan_nama: '',
    tim_kerja: 'Sosial',
    kode_akun: '521213',
    pj_nama: '',
    pengawas_nama: '',
    peran: 'PPL',
    target_volume: '10 Dokumen / Ruta',
    tanggal_mulai: new Date().toISOString().split('T')[0],
    tanggal_selesai: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    honor_bruto: 1750000
  });

  const [previewModal, setPreviewModal] = useState(null); // { kind: 'SPK'|'BAST', contract, mitra, html }

  // Persist changes
  useEffect(() => {
    saveMitraList(mitraList);
  }, [mitraList]);

  useEffect(() => {
    saveMitraContracts(contracts);
  }, [contracts]);

  const role = currentUser?.role || 'pegawai';
  const canManageMitra = ['superadmin', 'ppk', 'pj_kegiatan', 'pegawai'].includes(role);
  const canVerifyPayment = ['superadmin', 'bendahara', 'ppk'].includes(role);
  const canApproveSpkBast = ['superadmin', 'ppk'].includes(role);

  const ppkUser = useMemo(() => {
    return pegawaiList.find(p => p.role === 'ppk') || {
      nama: 'Pejabat Pembuat Komitmen BPS Kab. Sambas',
      nip_baru: '-'
    };
  }, [pegawaiList]);

  const showToast = (msg) => {
    setNotice(msg);
    setTimeout(() => setNotice(''), 4000);
  };

  // Filtered Contracts
  const filteredContracts = useMemo(() => {
    return contracts.filter(c => {
      if (filterKecamatan !== 'Semua' && c.kecamatan !== filterKecamatan) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          c.mitra_nama?.toLowerCase().includes(q) ||
          c.kegiatan_nama?.toLowerCase().includes(q) ||
          c.nomor_spk?.toLowerCase().includes(q) ||
          c.nomor_bast?.toLowerCase().includes(q) ||
          c.kecamatan?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [contracts, filterKecamatan, searchQuery]);

  // Filtered Mitra
  const filteredMitra = useMemo(() => {
    return mitraList.filter(m => {
      if (filterKecamatan !== 'Semua' && m.kecamatan !== filterKecamatan) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        return (
          m.nama?.toLowerCase().includes(q) ||
          m.sobat_id?.toLowerCase().includes(q) ||
          m.nik?.toLowerCase().includes(q) ||
          m.kecamatan?.toLowerCase().includes(q) ||
          m.desa?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [mitraList, filterKecamatan, searchQuery]);

  // KPI Metrics
  const kpi = useMemo(() => {
    const totalMitraAktif = mitraList.filter(m => m.status_aktif === 'Aktif').length;
    const totalKontrak = contracts.length;
    const totalBastSelesai = contracts.filter(c => String(c.status_bast || '').toLowerCase().includes('selesai')).length;
    const totalHonorBruto = contracts.reduce((s, c) => s + Number(c.honor_bruto || 0), 0);
    return { totalMitraAktif, totalKontrak, totalBastSelesai, totalHonorBruto };
  }, [mitraList, contracts]);

  // Open Mitra Form
  const handleOpenAddMitra = () => {
    setEditingMitra(null);
    setMitraForm({
      sobat_id: `610124${String(Math.floor(100000 + Math.random() * 899999))}`,
      nama: '',
      nik: '',
      npwp: '',
      kecamatan: 'Sambas',
      desa: '',
      alamat: '',
      no_hp: '',
      nama_bank: 'Bank Kalbar',
      no_rekening: '',
      posisi_default: 'PPL',
      pendidikan: 'S1',
      status_aktif: 'Aktif'
    });
    setShowMitraModal(true);
  };

  const handleOpenEditMitra = (m) => {
    setEditingMitra(m);
    setMitraForm({ ...m });
    setShowMitraModal(true);
  };

  const handleSaveMitra = (e) => {
    e.preventDefault();
    if (!mitraForm.nama.trim()) return;
    if (editingMitra) {
      setMitraList(prev => prev.map(m => (m.id === editingMitra.id ? { ...mitraForm, id: m.id } : m)));
      showToast(`Profil mitra "${mitraForm.nama}" berhasil diperbarui.`);
    } else {
      const created = { ...mitraForm, id: `mtr-${Date.now()}` };
      setMitraList(prev => [created, ...prev]);
      showToast(`Mitra baru "${mitraForm.nama}" berhasil ditambahkan ke database BPS Sambas.`);
    }
    setShowMitraModal(false);
  };

  const handleDeleteMitra = (m) => {
    if (!window.confirm(`Hapus mitra "${m.nama}" dari basis data?`)) return;
    setMitraList(prev => prev.filter(item => item.id !== m.id));
    showToast(`Mitra "${m.nama}" telah dihapus.`);
  };

  // Open Create Contract SPK/BAST Modal
  const handleOpenContractModal = () => {
    const firstMitra = mitraList[0];
    const honorPok = pokAccounts.find(a => a.kodeAkun === '521213') || pokAccounts[0];
    setContractForm({
      mitra_id: firstMitra?.id || '',
      pok_account_id: honorPok?.id || '',
      kegiatan_nama: honorPok ? `${honorPok.outputNama} — ${honorPok.items?.[0]?.deskripsi || honorPok.namaAkun}` : '',
      tim_kerja: honorPok?.timKerja || 'Sosial',
      kode_akun: honorPok?.kodeAkun || '521213',
      pj_nama: pegawaiList.find(p => p.role === 'pj_kegiatan')?.nama || currentUser?.nama || '',
      pengawas_nama: currentUser?.nama || '',
      peran: firstMitra?.posisi_default || 'PPL',
      target_volume: '10 Dokumen / Ruta',
      tanggal_mulai: new Date().toISOString().split('T')[0],
      tanggal_selesai: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      honor_bruto: 1750000
    });
    setShowContractModal(true);
  };

  const handleCreateContract = (e) => {
    e.preventDefault();
    const mitra = mitraList.find(m => m.id === contractForm.mitra_id);
    if (!mitra) {
      alert('Silakan pilih Mitra Statistik terlebih dahulu.');
      return;
    }

    const now = new Date();
    const blnRomawi = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'][now.getMonth()];
    const tahun = now.getFullYear();
    const seq = String(contracts.length + 1).padStart(3, '0');

    const taxCalc = calculateTaxes({
      kodeAkun: contractForm.kode_akun || '521213',
      kategori: 'Honor',
      nominal: Number(contractForm.honor_bruto || 0),
      isMitraNonPns: true,
      hasNPWP: Boolean(mitra.npwp)
    });

    const newContract = {
      id: `spk-${Date.now()}`,
      nomor_spk: `B-${seq}/61010/SPK-MITRA/${blnRomawi}/${tahun}`,
      nomor_bast: `B-${seq}/61010/BAST-MITRA/${blnRomawi}/${tahun}`,
      mitra_id: mitra.id,
      mitra_nama: mitra.nama,
      sobat_id: mitra.sobat_id,
      kecamatan: mitra.kecamatan,
      pok_account_id: contractForm.pok_account_id,
      kegiatan_nama: contractForm.kegiatan_nama.trim() || 'Kegiatan Survei/Sensus BPS Kab. Sambas',
      tim_kerja: contractForm.tim_kerja,
      kode_akun: contractForm.kode_akun || '521213',
      pj_nama: contractForm.pj_nama,
      pengawas_nama: contractForm.pengawas_nama,
      peran: contractForm.peran,
      target_volume: contractForm.target_volume,
      tanggal_mulai: contractForm.tanggal_mulai,
      tanggal_selesai: contractForm.tanggal_selesai,
      tanggal_spk: contractForm.tanggal_mulai,
      tanggal_bast: contractForm.tanggal_selesai,
      honor_bruto: taxCalc.bruto,
      pph_21: taxCalc.totalPotongan,
      honor_netto: taxCalc.netto,
      status_spk: canApproveSpkBast ? 'Ditandatangani PPK' : 'Menunggu TTD PPK',
      status_bast: 'Belum Serah Terima',
      status_bayar: 'Menunggu Verifikasi Visum & BAST',
      spj_id: ''
    };

    setContracts(prev => [newContract, ...prev]);
    setShowContractModal(false);
    showToast(`SPK & BAST otomatis (${newContract.nomor_spk}) untuk ${mitra.nama} berhasil dibuat.`);
  };

  // Document Preview / Print / Word
  const handlePreviewDoc = (kind, contract) => {
    const mitra = mitraList.find(m => m.id === contract.mitra_id || m.nama === contract.mitra_nama) || {};
    const html =
      kind === 'SPK'
        ? buildSpkDocumentHTML({ contract, mitra, ppkUser })
        : buildBastDocumentHTML({ contract, mitra, ppkUser });
    setPreviewModal({ kind, contract, mitra, html });
  };

  const handleToggleBastStatus = (contractId) => {
    setContracts(prev =>
      prev.map(c => {
        if (c.id !== contractId) return c;
        const isDone = String(c.status_bast || '').toLowerCase().includes('selesai');
        return {
          ...c,
          status_spk: 'Ditandatangani PPK',
          status_bast: isDone ? 'Menunggu Pemeriksaan BAST' : 'Selesai & Serah Terima'
        };
      })
    );
    showToast('Status SPK / BAST kontrak mitra berhasil diperbarui.');
  };

  const handleMarkCmsPaid = (contractId) => {
    setContracts(prev =>
      prev.map(c => {
        if (c.id !== contractId) return c;
        const isPaid = String(c.status_bayar || '').includes('Sudah Ditransfer');
        return {
          ...c,
          status_bayar: isPaid ? 'Menunggu Verifikasi Visum & BAST' : 'Sudah Ditransfer CMS'
        };
      })
    );
    showToast('Status pembayaran honor CMS mitra diperbarui.');
  };

  const getMitraAssignmentStats = (mitra) => {
    const related = contracts.filter(c => c.mitra_id === mitra.id || c.mitra_nama === mitra.nama);
    const totalHonor = related.reduce((s, c) => s + Number(c.honor_bruto || 0), 0);
    return { count: related.length, totalHonor };
  };

  // Download Template Excel Mitra SOBAT
  const handleDownloadMitraTemplate = () => {
    const rows = [
      {
        'SOBAT ID': '610124000999',
        'Nama Lengkap': 'Contoh Mitra Statistik',
        'NIK': '6101010101950001',
        'NPWP': '09.421.000.1-702.000',
        'Kecamatan': 'Sambas',
        'Desa': 'Lubuk Dagang',
        'Alamat': 'Jl. Pembangunan RT 01, Kec. Sambas',
        'No HP': '085200001111',
        'Nama Bank': 'Bank Kalbar',
        'No Rekening': '2011000999',
        'Posisi Default': 'PPL',
        'Pendidikan': 'S1',
        'Status Aktif': 'Aktif'
      }
    ];
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template_Mitra');
    XLSX.writeFile(wb, 'Template_Import_Mitra_BPS_Sambas.xlsx');
  };

  // Import Excel Massal Daftar Mitra SOBAT
  const handleImportMitraExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });

      if (!Array.isArray(rawRows) || rawRows.length === 0) {
        alert('File Excel kosong atau format kolom tidak terbaca.');
        return;
      }

      const pickField = (row, keys) => {
        const entry = Object.entries(row).find(([k]) =>
          keys.some(alias => k.toLowerCase().replace(/[^a-z0-9]/g, '').includes(alias))
        );
        return entry ? String(entry[1] ?? '').trim() : '';
      };

      let addedCount = 0;
      let updatedCount = 0;

      setMitraList(prev => {
        const nextList = [...prev];
        rawRows.forEach((row, idx) => {
          const nama = pickField(row, ['namalengkap', 'nama']);
          if (!nama) return;

          const sobatId = pickField(row, ['sobatid', 'idsobat', 'sobat']);
          const nik = pickField(row, ['nik']);
          const kecamatan = pickField(row, ['kecamatan', 'kec']) || 'Sambas';

          const payload = {
            sobat_id: sobatId || `610124${String(Date.now() + idx).slice(-6)}`,
            nama,
            nik,
            npwp: pickField(row, ['npwp']),
            kecamatan,
            desa: pickField(row, ['desa', 'kelurahan']),
            alamat: pickField(row, ['alamat']),
            no_hp: pickField(row, ['nohp', 'hp', 'telp', 'wa']),
            nama_bank: pickField(row, ['namabank', 'bank']) || 'Bank Kalbar',
            no_rekening: pickField(row, ['norekening', 'rekening', 'norek']),
            posisi_default: pickField(row, ['posisidefault', 'posisi', 'peran']) || 'PPL',
            pendidikan: pickField(row, ['pendidikan']) || 'S1',
            status_aktif: pickField(row, ['statusaktif', 'status']) || 'Aktif'
          };

          const existingIdx = nextList.findIndex(
            m => (sobatId && m.sobat_id === sobatId) || (nik && m.nik === nik) || (m.nama.toLowerCase() === nama.toLowerCase() && m.kecamatan.toLowerCase() === kecamatan.toLowerCase())
          );

          if (existingIdx >= 0) {
            nextList[existingIdx] = { ...nextList[existingIdx], ...payload };
            updatedCount += 1;
          } else {
            nextList.unshift({ id: `mtr-${Date.now()}-${idx}`, ...payload });
            addedCount += 1;
          }
        });
        return nextList;
      });

      setActiveTab('database');
      showToast(`Import Excel selesai: ${addedCount} mitra baru ditambahkan, ${updatedCount} profil diperbarui.`);
    } catch (err) {
      alert('Gagal membaca file Excel Mitra: ' + err.message);
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto font-sans">
      {/* Header */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#250b52] via-[#3b127c] to-[#521b9d] text-white shadow-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-purple-200 text-[10px] font-bold">
            <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
            <span>BASIS DATA TERPUSAT MITRA & OTOMATISASI SPK / BAST</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Users2 className="w-6 h-6 text-amber-300" />
            <span>Manajemen Mitra Statistik & Dokumen SPK / BAST</span>
          </h1>
          <p className="text-xs text-purple-200 max-w-2xl">
            Kelola profil mitra BPS Kabupaten Sambas, riwayat penugasan survei, honorarium & PPh 21, serta generate dokumen SPK & BAST siap cetak otomatis.
          </p>
        </div>

        {canManageMitra && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleOpenContractModal}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-purple-950 font-extrabold text-xs shadow-md transition flex items-center gap-1.5"
            >
              <FileText className="w-4 h-4" />
              <span>+ Buat Kontrak SPK / BAST</span>
            </button>
            <button
              type="button"
              onClick={handleOpenAddMitra}
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs border border-white/20 transition flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              <span>+ Tambah Mitra</span>
            </button>
            <label className="px-4 py-2.5 rounded-xl bg-emerald-500/90 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition flex items-center gap-1.5 cursor-pointer">
              <UploadCloud className="w-4 h-4" />
              <span>Import Excel Mitra</span>
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                className="hidden"
                onChange={handleImportMitraExcel}
              />
            </label>
            <button
              type="button"
              onClick={handleDownloadMitraTemplate}
              className="px-3 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-purple-100 font-semibold text-xs border border-white/15 transition flex items-center gap-1.5"
              title="Unduh template Excel format SOBAT Mitra BPS Sambas"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-300" />
              <span>Template</span>
            </button>
          </div>
        )}
      </div>

      {/* Notice Banner */}
      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-purple-100 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold uppercase">
            <span>Mitra Aktif Terdaftar</span>
            <Users2 className="w-4 h-4 text-purple-700" />
          </div>
          <p className="mt-2 text-2xl font-black text-slate-900">{kpi.totalMitraAktif} Orang</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Dari {mitraList.length} mitra di database</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-purple-100 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold uppercase">
            <span>Penugasan / SPK</span>
            <Briefcase className="w-4 h-4 text-indigo-700" />
          </div>
          <p className="mt-2 text-2xl font-black text-indigo-950">{kpi.totalKontrak} Kontrak</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Terhubung ke kegiatan RKK/SPJ</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-purple-100 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold uppercase">
            <span>BAST Selesai</span>
            <FileCheck2 className="w-4 h-4 text-emerald-700" />
          </div>
          <p className="mt-2 text-2xl font-black text-emerald-800">{kpi.totalBastSelesai} Berkas</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Siap dilampirkan pada SPJ 521213</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-purple-100 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold uppercase">
            <span>Total Honor Mitra</span>
            <Coins className="w-4 h-4 text-amber-600" />
          </div>
          <p className="mt-2 text-xl font-black text-purple-950 font-mono truncate">
            Rp {kpi.totalHonorBruto.toLocaleString('id-ID')}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Akumulasi kontrak terdaftar</p>
        </div>
      </div>

      {/* Tabs + Search Bar */}
      <div className="p-4 rounded-2xl bg-white border border-purple-100 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('kontrak')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
              activeTab === 'kontrak'
                ? 'bg-purple-800 text-white shadow-xs'
                : 'bg-purple-50 text-purple-900 hover:bg-purple-100'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Penugasan, SPK & BAST ({contracts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('database')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
              activeTab === 'database'
                ? 'bg-purple-800 text-white shadow-xs'
                : 'bg-purple-50 text-purple-900 hover:bg-purple-100'
            }`}
          >
            <Users2 className="w-3.5 h-3.5" />
            <span>Database Profil Mitra ({mitraList.length})</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-3.5 h-3.5 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama mitra, SOBAT ID, No. SPK..."
              className="w-full pl-8 pr-3 py-2 bg-purple-50/40 border border-purple-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
          </div>

          <select
            value={filterKecamatan}
            onChange={(e) => setFilterKecamatan(e.target.value)}
            className="px-3 py-2 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-400"
          >
            <option value="Semua">Semua Kecamatan</option>
            {KECAMATAN_SAMBAS.map(kec => (
              <option key={kec} value={kec}>{kec}</option>
            ))}
          </select>
        </div>
      </div>

      {/* TAB 1: KONTRAK PENUGASAN, SPK & BAST OTOMATIS */}
      {activeTab === 'kontrak' && (
        <div className="bg-white rounded-3xl border border-purple-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#2E1065] text-purple-100 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">Mitra & Wilayah</th>
                  <th className="py-3.5 px-4">Kegiatan & Penugasan</th>
                  <th className="py-3.5 px-4">No. SPK / BAST</th>
                  <th className="py-3.5 px-4 text-right">Honor Bruto / Netto</th>
                  <th className="py-3.5 px-4 text-center">Status BAST & CMS</th>
                  <th className="py-3.5 px-4 text-center">Generate Dokumen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-50">
                {filteredContracts.map((c) => (
                  <tr key={c.id} className="hover:bg-purple-50/40 transition">
                    <td className="py-3.5 px-4 align-top">
                      <div className="font-extrabold text-slate-900">{c.mitra_nama}</div>
                      <div className="text-[10px] font-mono text-purple-700">SOBAT: {c.sobat_id || '-'}</div>
                      <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                        <MapPin className="w-3 h-3 text-purple-500" />
                        <span>Kec. {c.kecamatan} • <strong>{c.peran}</strong></span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top max-w-xs">
                      <div className="font-bold text-purple-950 leading-snug">{c.kegiatan_nama}</div>
                      <div className="text-[10px] text-slate-500 mt-1">
                        Periode: <span className="font-mono">{c.tanggal_mulai}</span> s.d. <span className="font-mono">{c.tanggal_selesai}</span>
                      </div>
                      <div className="text-[10px] text-slate-500">
                        PJ: <strong>{c.pj_nama}</strong> • Target: {c.target_volume}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top font-mono text-[10px] space-y-1">
                      <div className="px-2 py-0.5 rounded bg-purple-50 border border-purple-100 text-purple-900 font-bold">
                        SPK: {c.nomor_spk}
                      </div>
                      <div className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-100 text-indigo-900 font-bold">
                        BAST: {c.nomor_bast}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-right font-mono">
                      <div className="font-bold text-slate-800">Rp {Number(c.honor_bruto || 0).toLocaleString('id-ID')}</div>
                      <div className="text-[10px] text-emerald-700 font-extrabold">
                        Netto: Rp {Number(c.honor_netto ?? c.honor_bruto ?? 0).toLocaleString('id-ID')}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top text-center space-y-1.5">
                      <div>
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          String(c.status_bast || '').toLowerCase().includes('selesai')
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}>
                          {c.status_bast}
                        </span>
                      </div>
                      <div>
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          String(c.status_bayar || '').includes('Sudah')
                            ? 'bg-blue-100 text-blue-900'
                            : 'bg-slate-100 text-slate-700'
                        }`}>
                          {c.status_bayar}
                        </span>
                      </div>
                      <div className="flex items-center justify-center gap-1 pt-0.5">
                        {canApproveSpkBast && (
                          <button
                            type="button"
                            onClick={() => handleToggleBastStatus(c.id)}
                            className="text-[10px] font-bold text-purple-700 hover:underline"
                          >
                            {String(c.status_bast || '').toLowerCase().includes('selesai') ? 'Buka BAST' : 'Sahkan BAST'}
                          </button>
                        )}
                        {canVerifyPayment && (
                          <button
                            type="button"
                            onClick={() => handleMarkCmsPaid(c.id)}
                            className="text-[10px] font-bold text-emerald-700 hover:underline ml-1"
                          >
                            {String(c.status_bayar || '').includes('Sudah') ? 'Batal CMS' : 'Tandai Cair CMS'}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 align-top">
                      <div className="flex flex-col gap-1.5 items-center">
                        <button
                          type="button"
                          onClick={() => handlePreviewDoc('SPK', c)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-purple-700 hover:bg-purple-800 text-white font-bold text-[10px] flex items-center justify-center gap-1 transition"
                        >
                          <Eye className="w-3 h-3" />
                          <span>Generate SPK</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePreviewDoc('BAST', c)}
                          className="w-full px-2.5 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-[10px] flex items-center justify-center gap-1 transition"
                        >
                          <FileCheck2 className="w-3 h-3" />
                          <span>Generate BAST</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredContracts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      Belum ada kontrak penugasan mitra sesuai filter pencarian.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: DATABASE PROFIL MITRA STATISTIK */}
      {activeTab === 'database' && (
        <div className="bg-white rounded-3xl border border-purple-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#2E1065] text-purple-100 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-3.5 px-4">Identitas Mitra</th>
                  <th className="py-3.5 px-4">NIK / NPWP</th>
                  <th className="py-3.5 px-4">Wilayah Domisili</th>
                  <th className="py-3.5 px-4">Rekening Bank</th>
                  <th className="py-3.5 px-4 text-center">Riwayat Tugas</th>
                  <th className="py-3.5 px-4 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-50">
                {filteredMitra.map((m) => {
                  const stats = getMitraAssignmentStats(m);
                  return (
                    <tr key={m.id} className="hover:bg-purple-50/40 transition">
                      <td className="py-3.5 px-4">
                        <div className="font-extrabold text-slate-900 flex items-center gap-2">
                          <span>{m.nama}</span>
                          <span className="px-1.5 py-0.2 rounded bg-purple-100 text-purple-900 text-[10px] font-bold">
                            {m.posisi_default}
                          </span>
                        </div>
                        <div className="text-[10px] font-mono text-purple-700 mt-0.5">
                          SOBAT ID: {m.sobat_id || '-'} • HP: {m.no_hp || '-'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-[10px] text-slate-700">
                        <div>NIK: {m.nik || '-'}</div>
                        <div className={m.npwp ? 'text-emerald-700 font-bold' : 'text-slate-400'}>
                          NPWP: {m.npwp || 'Non-NPWP'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-800">Kec. {m.kecamatan}</div>
                        <div className="text-[10px] text-slate-500">Desa {m.desa || '-'}</div>
                      </td>
                      <td className="py-3.5 px-4 text-[11px]">
                        <div className="font-bold text-slate-800 flex items-center gap-1">
                          <CreditCard className="w-3.5 h-3.5 text-purple-600" />
                          <span>{m.nama_bank || '-'}</span>
                        </div>
                        <div className="font-mono text-[10px] text-slate-600">{m.no_rekening || '-'}</div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <span className="inline-block px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-900 font-bold text-[10px]">
                          {stats.count} Kegiatan
                        </span>
                        <div className="text-[10px] font-mono text-slate-500 mt-0.5">
                          Rp {stats.totalHonor.toLocaleString('id-ID')}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        {canManageMitra ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEditMitra(m)}
                              className="p-1.5 rounded-lg bg-purple-50 hover:bg-purple-100 text-purple-800 transition"
                              title="Edit Profil Mitra"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteMitra(m)}
                              className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 transition"
                              title="Hapus Mitra"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400">Read-Only</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL TAMBAH / EDIT PROFIL MITRA */}
      {showMitraModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-purple-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-purple-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                {editingMitra ? 'Edit Profil Mitra Statistik' : 'Tambah Mitra Statistik Baru'}
              </h3>
              <button onClick={() => setShowMitraModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMitra} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Nama Lengkap Mitra *</label>
                  <input
                    required
                    value={mitraForm.nama}
                    onChange={(e) => setMitraForm(p => ({ ...p, nama: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">SOBAT ID</label>
                  <input
                    value={mitraForm.sobat_id}
                    onChange={(e) => setMitraForm(p => ({ ...p, sobat_id: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">NIK KTP</label>
                  <input
                    value={mitraForm.nik}
                    onChange={(e) => setMitraForm(p => ({ ...p, nik: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">NPWP (Opsional)</label>
                  <input
                    value={mitraForm.npwp}
                    onChange={(e) => setMitraForm(p => ({ ...p, npwp: e.target.value }))}
                    placeholder="Kosongkan jika Non-NPWP"
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Kecamatan Tugas</label>
                  <select
                    value={mitraForm.kecamatan}
                    onChange={(e) => setMitraForm(p => ({ ...p, kecamatan: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  >
                    {KECAMATAN_SAMBAS.map(k => (
                      <option key={k} value={k}>{k}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Desa / Kelurahan</label>
                  <input
                    value={mitraForm.desa}
                    onChange={(e) => setMitraForm(p => ({ ...p, desa: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Nama Bank</label>
                  <select
                    value={mitraForm.nama_bank}
                    onChange={(e) => setMitraForm(p => ({ ...p, nama_bank: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  >
                    <option value="Bank Kalbar">Bank Kalbar</option>
                    <option value="BRI">BRI</option>
                    <option value="BNI">BNI</option>
                    <option value="Mandiri">Mandiri</option>
                    <option value="BSI">BSI</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Nomor Rekening</label>
                  <input
                    value={mitraForm.no_rekening}
                    onChange={(e) => setMitraForm(p => ({ ...p, no_rekening: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">No. HP / WhatsApp</label>
                  <input
                    value={mitraForm.no_hp}
                    onChange={(e) => setMitraForm(p => ({ ...p, no_hp: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Posisi Default</label>
                  <select
                    value={mitraForm.posisi_default}
                    onChange={(e) => setMitraForm(p => ({ ...p, posisi_default: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  >
                    <option value="PPL">PPL (Petugas Pendataan Lapangan)</option>
                    <option value="PML">PML (Petugas Pemeriksa Lapangan)</option>
                    <option value="Pengolahan">Petugas Pengolahan / Entri</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Alamat Lengkap</label>
                <input
                  value={mitraForm.alamat}
                  onChange={(e) => setMitraForm(p => ({ ...p, alamat: e.target.value }))}
                  className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-purple-100">
                <button
                  type="button"
                  onClick={() => setShowMitraModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold shadow-md"
                >
                  Simpan Profil Mitra
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL BUAT KONTRAK SPK & BAST BARU */}
      {showContractModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-purple-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-purple-100 pb-3">
              <h3 className="text-base font-extrabold text-slate-900">
                Buat Penugasan & Otomatisasi SPK / BAST Mitra
              </h3>
              <button onClick={() => setShowContractModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateContract} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Pilih Mitra Statistik *</label>
                  <select
                    required
                    value={contractForm.mitra_id}
                    onChange={(e) => {
                      const m = mitraList.find(x => x.id === e.target.value);
                      setContractForm(p => ({ ...p, mitra_id: e.target.value, peran: m?.posisi_default || p.peran }));
                    }}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-semibold"
                  >
                    <option value="">-- Pilih Mitra --</option>
                    {mitraList.map(m => (
                      <option key={m.id} value={m.id}>
                        {m.nama} — Kec. {m.kecamatan} ({m.posisi_default})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Sumber Akun RPD / POK</label>
                  <select
                    value={contractForm.pok_account_id}
                    onChange={(e) => {
                      const acc = pokAccounts.find(a => a.id === e.target.value);
                      setContractForm(p => ({
                        ...p,
                        pok_account_id: e.target.value,
                        kegiatan_nama: acc ? `${acc.outputNama} — ${acc.items?.[0]?.deskripsi || acc.namaAkun}` : p.kegiatan_nama,
                        tim_kerja: acc?.timKerja || p.tim_kerja,
                        kode_akun: acc?.kodeAkun || p.kode_akun
                      }));
                    }}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  >
                    <option value="">-- Pilih RPD Honor / Kegiatan --</option>
                    {pokAccounts
                      .filter(a => ['521213', '524113', '521219'].includes(a.kodeAkun) || a.kodeAkun.startsWith('5212'))
                      .map(acc => (
                        <option key={acc.id} value={acc.id}>
                          [{acc.outputKode}] {acc.kodeAkun} — {acc.outputNama}
                        </option>
                      ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Nama Kegiatan pada SPK & BAST *</label>
                <input
                  required
                  value={contractForm.kegiatan_nama}
                  onChange={(e) => setContractForm(p => ({ ...p, kegiatan_nama: e.target.value }))}
                  className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Peran di Kegiatan</label>
                  <select
                    value={contractForm.peran}
                    onChange={(e) => setContractForm(p => ({ ...p, peran: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  >
                    <option value="PPL">PPL (Petugas Lapangan)</option>
                    <option value="PML">PML (Pengawas Lapangan)</option>
                    <option value="Pengolahan">Petugas Pengolahan</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tim Kerja</label>
                  <select
                    value={contractForm.tim_kerja}
                    onChange={(e) => setContractForm(p => ({ ...p, tim_kerja: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  >
                    {TIM_KERJA_LIST.map(t => (
                      <option key={t.id} value={t.id}>{t.nama}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Target Beban / Volume</label>
                  <input
                    value={contractForm.target_volume}
                    onChange={(e) => setContractForm(p => ({ ...p, target_volume: e.target.value }))}
                    placeholder="Contoh: 10 Ruta / 4 BS"
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tanggal Mulai Kontrak (SPK)</label>
                  <input
                    type="date"
                    value={contractForm.tanggal_mulai}
                    onChange={(e) => setContractForm(p => ({ ...p, tanggal_mulai: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Batas Waktu Kontrak / Tgl BAST</label>
                  <input
                    type="date"
                    value={contractForm.tanggal_selesai}
                    onChange={(e) => setContractForm(p => ({ ...p, tanggal_selesai: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Penanggung Jawab (PJ)</label>
                  <input
                    value={contractForm.pj_nama}
                    onChange={(e) => setContractForm(p => ({ ...p, pj_nama: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Nilai Honor Bruto (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    value={contractForm.honor_bruto}
                    onChange={(e) => setContractForm(p => ({ ...p, honor_bruto: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-purple-100">
                <button
                  type="button"
                  onClick={() => setShowContractModal(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold shadow-md"
                >
                  Generate SPK & BAST
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PRATINJAU & CETAK / UNDUH DOKUMEN SPK & BAST */}
      {previewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-purple-200 w-full max-w-4xl h-[90vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#250b52] to-[#4c1d95] text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold">
                  Pratinjau Dokumen Otomatis: {previewModal.kind} ({previewModal.contract?.mitra_nama})
                </h3>
                <p className="text-[11px] text-purple-200 font-mono">
                  {previewModal.kind === 'SPK' ? previewModal.contract?.nomor_spk : previewModal.contract?.nomor_bast}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => openPrintDocumentWindow(previewModal.html)}
                  className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-purple-950 font-extrabold text-xs flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>Cetak / Simpan PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadWordDocument(
                      previewModal.html,
                      `${previewModal.kind}_${previewModal.contract?.mitra_nama || 'Mitra'}.doc`
                    )
                  }
                  className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh Word (.doc)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewModal(null)}
                  className="p-2 rounded-xl bg-white/10 hover:bg-rose-500 text-white transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-100 p-4 overflow-auto">
              <iframe
                title="Pratinjau SPK BAST"
                srcDoc={previewModal.html}
                className="w-full h-full bg-white rounded-xl shadow-sm border border-slate-200 min-h-[600px]"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
