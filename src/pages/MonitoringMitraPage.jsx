import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
  FileSpreadsheet,
  Calendar,
  Hash,
  ChevronDown,
  ChevronUp,
  Copy,
  AlertTriangle
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useAuth } from '../context/AuthContext';
import { usePok } from '../context/PokContext';
import { KECAMATAN_SAMBAS, TIM_KERJA_LIST } from '../lib/seedData';
import {
  loadMitraList,
  saveMitraList,
  loadMitraContracts,
  saveMitraContracts,
  loadSpkNumberingConfig,
  saveSpkNumberingConfig,
  loadSbmConfig,
  evaluateSbmHonorStatus,
  normalizePeranSbm,
  isTranslokSpjOrTask,
  applyMonthlyNumbering,
  formatPeriodeBulanLabel,
  formatJangkaWaktuIndo,
  formatBebanAnggaranFromPok,
  formatSpkNumber,
  formatBastNumber,
  normalizeContract,
  resolveMitraIdentity,
  resolvePpkForPeriod,
  consolidateContractsByPersonMonth,
  NAMA_BULAN_ID,
  SATUAN_PEKERJAAN_OPTIONS
} from '../lib/mitraData';
import {
  buildSpkBastCombinedHTML,
  buildSpkDocumentHTML,
  buildBastDocumentHTML,
  openPrintDocumentWindow,
  downloadWordDocument
} from '../lib/spkBastGenerator';
import { calculateTaxes } from '../lib/taxEngine';
import { deleteMitraCloud } from '../lib/supabaseSync';
import SearchableMitraSelect from '../components/common/SearchableMitraSelect';
import { getContractYear } from '../lib/fiscalYear';

export default function MonitoringMitraPage() {
  const [searchParams] = useSearchParams();
  const bulanParam = searchParams.get('bulan') || '';

  const { currentUser, pegawaiList, selectedYear } = useAuth();
  const { pokAccounts } = usePok();

  const [activeTab, setActiveTab] = useState('kontrak'); // 'kontrak' | 'database'
  const [mitraList, setMitraList] = useState(() => loadMitraList());
  const [contracts, setContracts] = useState(() => loadMitraContracts());
  const [spkConfig, setSpkConfig] = useState(() => loadSpkNumberingConfig());
  const sbmConfig = useMemo(() => loadSbmConfig(), []);

  const getContractSbmStatus = (contract) => {
    const sums = { totalPpl: 0, totalPml: 0, totalPengolahan: 0 };
    (contract?.daftar_tugas || []).forEach((t) => {
      const r = normalizePeranSbm(t.peran || contract.peran, t.uraian_tugas);
      const val = Number(t.nilai_perjanjian || 0);
      if (r === 'PENGOLAHAN') sums.totalPengolahan += val;
      else if (r === 'PML') sums.totalPml += val;
      else sums.totalPpl += val;
    });
    if (sums.totalPpl + sums.totalPml + sums.totalPengolahan === 0 && Number(contract?.honor_bruto || 0) > 0) {
      const r = normalizePeranSbm(contract.peran, contract.kegiatan_nama);
      if (r === 'PENGOLAHAN') sums.totalPengolahan = Number(contract.honor_bruto || 0);
      else if (r === 'PML') sums.totalPml = Number(contract.honor_bruto || 0);
      else sums.totalPpl = Number(contract.honor_bruto || 0);
    }
    return evaluateSbmHonorStatus(sums, sbmConfig);
  };

  const [searchQuery, setSearchQuery] = useState('');
  const [filterKecamatan, setFilterKecamatan] = useState('Semua');
  const [filterBulan, setFilterBulan] = useState(bulanParam || 'Semua');
  const [expandedContracts, setExpandedContracts] = useState({});
  const [notice, setNotice] = useState('');
  const [errorNotice, setErrorNotice] = useState('');

  useEffect(() => {
    if (bulanParam && bulanParam.startsWith(`${selectedYear}-`)) {
      setFilterBulan(bulanParam);
    } else {
      setFilterBulan('Semua');
    }
    setPpkYear(String(selectedYear));
  }, [bulanParam, selectedYear]);

  // Modal & Pengaturan states
  const [showMitraModal, setShowMitraModal] = useState(false);
  const [editingMitra, setEditingMitra] = useState(null);
  const [deleteMitraConfirm, setDeleteMitraConfirm] = useState(null);
  const [mitraForm, setMitraForm] = useState({
    sobat_id: '',
    nama: '',
    nik: '',
    npwp: '',
    pekerjaan: 'Wiraswasta',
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

  // Modal Buat Kontrak Baru
  const [showContractModal, setShowContractModal] = useState(false);
  const [contractForm, setContractForm] = useState({
    mitra_id: '',
    pok_account_id: '',
    kegiatan_nama: '',
    tim_kerja: 'Sosial',
    kode_akun: '521213',
    beban_anggaran: '054.01.GG.2903.BMA.009.005.A.521213',
    pj_nama: '',
    peran: 'PPL',
    volume: 10,
    satuan: 'Dokumen',
    harga_satuan: 48000,
    tanggal_mulai: new Date().toISOString().split('T')[0],
    tanggal_selesai: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    periode_bulan: new Date().toISOString().slice(0, 7)
  });

  // Modal Pengaturan Penomoran & Pejabat PPK Per Bulan (Khusus PPK / Superadmin)
  const [showNumberingModal, setShowNumberingModal] = useState(false);
  const [ppkYear, setPpkYear] = useState('2026');
  const [bulkPpkNama, setBulkPpkNama] = useState('Firmansyah, S.Si');
  const [bulkSelectedMonths, setBulkSelectedMonths] = useState([]);
  const [numberingForm, setNumberingForm] = useState(() => ({
    ...loadSpkNumberingConfig(),
    target_bulan: '2026-02',
    start_seq: 112,
    tanggal_spk_bulan: '2026-02-02',
    tanggal_bast_bulan: '2026-02-27'
  }));

  // Modal Edit Kontrak SPK & BAST + Orang + Daftar Uraian Tugas (Khusus PPK / Superadmin)
  const [editingContract, setEditingContract] = useState(null);
  const [splitTargetMonth, setSplitTargetMonth] = useState('');

  const [previewModal, setPreviewModal] = useState(null); // { kind: 'GABUNGAN'|'SPK'|'BAST', contract, mitra, html }

  const isFirstMitraMount = useRef(true);
  const isFirstContractsMount = useRef(true);
  const pendingRemovedIdsRef = useRef([]);

  useEffect(() => {
    if (isFirstMitraMount.current) {
      isFirstMitraMount.current = false;
      return;
    }
    saveMitraList(mitraList, true);
  }, [mitraList]);

  useEffect(() => {
    if (isFirstContractsMount.current) {
      isFirstContractsMount.current = false;
      return;
    }
    const removedToSync = pendingRemovedIdsRef.current;
    pendingRemovedIdsRef.current = [];
    saveMitraContracts(contracts, true, removedToSync);
  }, [contracts]);

  useEffect(() => {
    const handleCloudSynced = () => {
      setMitraList(loadMitraList());
      setContracts(loadMitraContracts());
      setSpkConfig(loadSpkNumberingConfig());
    };
    window.addEventListener('sigap-mitra-synced', handleCloudSynced);
    return () => window.removeEventListener('sigap-mitra-synced', handleCloudSynced);
  }, []);

  const role = currentUser?.role || 'pegawai';
  const canManageMitra = ['superadmin', 'ppk', 'pj_kegiatan', 'pegawai'].includes(role);
  const canVerifyPayment = ['superadmin', 'bendahara', 'ppk'].includes(role);
  const canApproveSpkBast = ['superadmin', 'ppk'].includes(role);

  const ppkUser = useMemo(() => {
    return pegawaiList.find(p => p.role === 'ppk') || {
      nama: spkConfig?.ppk_nama || 'Dhimas Yuzi Alfarizzi, S.Tr.Stat.',
      nip_baru: spkConfig?.ppk_nip || '-'
    };
  }, [pegawaiList, spkConfig]);

  // Daftar kandidat pejabat PPK bersih dari master pegawai (prioritas PPK aktif & PPK sebelumnya dengan gelar resmi)
  const ppkCandidateList = useMemo(() => {
    const priorityNames = [
      'Dhimas Yuzi Alfarizzi, S.Tr.Stat.',
      'Firmansyah, S.Si'
    ];
    const map = new Map();
    priorityNames.forEach(nm => {
      const match = pegawaiList.find(p => p.nama === nm);
      if (match) {
        map.set(match.nama, { nama: match.nama, nip: match.nip_baru || '', label: `${match.nama} (${match.jabatan_keuangan || match.jabatan || 'PNS'})` });
      }
    });
    pegawaiList.forEach(p => {
      if (p.role === 'superadmin' || !p.nama) return;
      if (!map.has(p.nama)) {
        map.set(p.nama, {
          nama: p.nama,
          nip: p.nip_baru || '',
          label: p.jabatan_keuangan && p.jabatan_keuangan !== '-' ? `${p.nama} (${p.jabatan_keuangan})` : p.nama
        });
      }
    });
    return Array.from(map.values());
  }, [pegawaiList]);

  const showToast = (msg) => {
    setErrorNotice('');
    setNotice(msg);
    setTimeout(() => setNotice(''), 4500);
  };

  const showErr = (msg) => {
    setErrorNotice(msg);
    setTimeout(() => setErrorNotice(''), 5000);
  };

  // Kontrak terisolasi berdasarkan Tahun Anggaran aktif (state `contracts` tetap utuh agar penyimpanan lintas tahun aman)
  const yearContracts = useMemo(() => {
    return contracts.filter(c => getContractYear(c) === selectedYear);
  }, [contracts, selectedYear]);

  // Pilihan bulan unik dari kontrak pada Tahun Anggaran aktif
  const availableMonths = useMemo(() => {
    const set = new Set(yearContracts.map(c => c.periode_bulan).filter(Boolean));
    return Array.from(set).sort().reverse();
  }, [yearContracts]);

  // Filtered Contracts (Dipisah per Tahun & Bulan)
  const filteredContracts = useMemo(() => {
    return yearContracts.filter(c => {
      if (filterBulan !== 'Semua' && c.periode_bulan !== filterBulan) return false;
      if (filterKecamatan !== 'Semua' && c.kecamatan !== filterKecamatan) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTasks = (c.daftar_tugas || []).some(t =>
          t.uraian_tugas?.toLowerCase().includes(q) ||
          t.beban_anggaran?.toLowerCase().includes(q)
        );
        return (
          c.mitra_nama?.toLowerCase().includes(q) ||
          c.kegiatan_nama?.toLowerCase().includes(q) ||
          c.nomor_spk?.toLowerCase().includes(q) ||
          c.nomor_bast?.toLowerCase().includes(q) ||
          c.kecamatan?.toLowerCase().includes(q) ||
          matchTasks
        );
      }
      return true;
    });
  }, [yearContracts, filterBulan, filterKecamatan, searchQuery]);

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

  // KPI Metrics (mengikuti Tahun Anggaran aktif & filter bulan bila dipilih)
  const kpi = useMemo(() => {
    const scopeContracts = filterBulan === 'Semua' ? yearContracts : yearContracts.filter(c => c.periode_bulan === filterBulan);
    const totalMitraAktif = mitraList.filter(m => m.status_aktif === 'Aktif').length;
    const totalKontrak = scopeContracts.length;
    const totalUraianTugas = scopeContracts.reduce((s, c) => s + (c.daftar_tugas?.length || 1), 0);
    const totalBastSelesai = scopeContracts.filter(c => String(c.status_bast || '').toLowerCase().includes('selesai')).length;
    const totalHonorBruto = scopeContracts.reduce((s, c) => s + Number(c.honor_bruto || 0), 0);
    return { totalMitraAktif, totalKontrak, totalUraianTugas, totalBastSelesai, totalHonorBruto };
  }, [mitraList, yearContracts, filterBulan]);

  // Mitra Form Handlers
  const handleOpenAddMitra = () => {
    setEditingMitra(null);
    setMitraForm({
      sobat_id: `610124${String(Math.floor(100000 + Math.random() * 899999))}`,
      nama: '',
      nik: '',
      npwp: '',
      pekerjaan: 'Wiraswasta',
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
    const cleanSobat = String(mitraForm.sobat_id || '').trim() || `610124${String(Date.now()).slice(-6)}`;
    if (editingMitra) {
      setMitraList(prev => prev.map(m => (m.id === editingMitra.id ? { ...mitraForm, sobat_id: cleanSobat, id: m.id } : m)));
      showToast(`Profil mitra "${mitraForm.nama}" berhasil diperbarui.`);
    } else {
      if (mitraList.some(m => m.id === cleanSobat || m.sobat_id === cleanSobat)) {
        showErr(`SOBAT ID "${cleanSobat}" sudah terdaftar di database mitra.`);
        return;
      }
      const created = { ...mitraForm, sobat_id: cleanSobat, id: cleanSobat };
      setMitraList(prev => [created, ...prev]);
      showToast(`Mitra baru "${mitraForm.nama}" (SOBAT ID: ${cleanSobat}) berhasil ditambahkan.`);
    }
    setShowMitraModal(false);
  };

  const handleConfirmDeleteMitra = () => {
    if (!deleteMitraConfirm) return;
    const removedId = deleteMitraConfirm.id;
    setMitraList(prev => prev.filter(item => item.id !== removedId));
    deleteMitraCloud(removedId);
    showToast(`Mitra "${deleteMitraConfirm.nama}" telah dihapus dari daftar.`);
    setDeleteMitraConfirm(null);
  };

  // Buat Kontrak / Tambah Uraian Tugas ke Kontrak Bulanan Mitra
  const handleOpenContractModal = () => {
    const firstMitra = mitraList[0];
    const honorPok = pokAccounts.find(a => a.kodeAkun === '521213') || pokAccounts[0];
    const defaultPeriodForYear =
      selectedYear === new Date().getFullYear()
        ? new Date().toISOString().slice(0, 7)
        : (availableMonths[0] || `${selectedYear}-01`);
    const activePeriod = filterBulan !== 'Semua' ? filterBulan : defaultPeriodForYear;
    const [yr, mo] = activePeriod.split('-').map(Number);
    const lastDay = yr && mo ? new Date(yr, mo, 0).getDate() : 28;
    setContractForm({
      mitra_id: firstMitra?.id || '',
      pok_account_id: honorPok?.id || '',
      kegiatan_nama: honorPok ? `${honorPok.outputNama} — ${honorPok.items?.[0]?.deskripsi || honorPok.namaAkun}` : '',
      tim_kerja: honorPok?.timKerja || 'Sosial',
      kode_akun: honorPok?.kodeAkun || '521213',
      beban_anggaran: formatBebanAnggaranFromPok(honorPok),
      pj_nama: pegawaiList.find(p => p.role === 'pj_kegiatan')?.nama || currentUser?.nama || '',
      peran: firstMitra?.posisi_default || 'PPL',
      volume: 10,
      satuan: 'Dokumen',
      harga_satuan: 48000,
      tanggal_mulai: `${activePeriod}-01`,
      tanggal_selesai: `${activePeriod}-${String(lastDay).padStart(2, '0')}`,
      periode_bulan: activePeriod
    });
    setShowContractModal(true);
  };

  const handleCreateContract = (e) => {
    e.preventDefault();
    if (isTranslokSpjOrTask({ kode_akun: contractForm.kode_akun })) {
      showErr('Transaksi Transportasi Lokal (Translok / 524xxx) tidak masuk ke SPK dan BAST. Hanya akun Honor yang masuk SPK & BAST.');
      return;
    }
    const mitra = mitraList.find(m => m.id === contractForm.mitra_id);
    if (!mitra) {
      showErr('Silakan pilih Mitra Statistik terlebih dahulu.');
      return;
    }

    const periode = contractForm.periode_bulan || (contractForm.tanggal_mulai || new Date().toISOString().split('T')[0]).slice(0, 7);
    const vol = Number(contractForm.volume || 1);
    const hrg = Number(contractForm.harga_satuan || 0);
    const nilai = vol * hrg;

    const newTask = {
      id: `tgs-${Date.now()}`,
      source_spj_id: '',
      uraian_tugas: contractForm.kegiatan_nama.trim() || 'Kegiatan Survei/Sensus BPS Kab. Sambas',
      peran: contractForm.peran || 'PPL',
      jangka_waktu: formatJangkaWaktuIndo(contractForm.tanggal_mulai, contractForm.tanggal_selesai),
      tanggal_mulai: contractForm.tanggal_mulai,
      tanggal_selesai: contractForm.tanggal_selesai,
      volume: vol,
      satuan: contractForm.satuan || 'Dokumen',
      harga_satuan: hrg,
      nilai_perjanjian: nilai,
      beban_anggaran: contractForm.beban_anggaran || '054.01.GG.2903.BMA.009.005.A.521213',
      kode_akun: contractForm.kode_akun || '521213',
      pj_nama: contractForm.pj_nama,
      tim_kerja: contractForm.tim_kerja,
      keterangan: ''
    };

    const targetIdentity = resolveMitraIdentity(
      { mitra_id: mitra.id, sobat_id: mitra.sobat_id, mitra_nama: mitra.nama },
      mitraList
    );
    const existingIdx = contracts.findIndex(
      c => c.periode_bulan === periode && resolveMitraIdentity(c, mitraList).personKey === targetIdentity.personKey
    );

    if (existingIdx >= 0) {
      const updatedRaw = contracts.map((c, i) => {
        if (i !== existingIdx) return c;
        return normalizeContract(
          { ...c, daftar_tugas: [...(c.daftar_tugas || []), newTask] },
          mitraList
        );
      });
      const { consolidated, removedIds } = consolidateContractsByPersonMonth(updatedRaw, mitraList);
      pendingRemovedIdsRef.current = [...pendingRemovedIdsRef.current, ...removedIds];
      setContracts(consolidated);
      setShowContractModal(false);
      showToast(`Uraian tugas baru digabungkan ke SPK & BAST ${mitra.nama} (${formatPeriodeBulanLabel(periode)}).`);
      return;
    }

    const monthMax = contracts
      .filter(c => c.periode_bulan === periode)
      .reduce((mx, c) => Math.max(mx, Number(c.nomor_urut || 0) + 1), Number(spkConfig?.next_seq_by_month?.[periode] || spkConfig?.default_start_seq || 1));

    const newContract = normalizeContract(
      {
        id: `spk-${Date.now()}`,
        periode_bulan: periode,
        nomor_urut: monthMax,
        nomor_spk: formatSpkNumber(monthMax, periode, spkConfig),
        nomor_bast: formatBastNumber(monthMax, periode, spkConfig),
        mitra_id: mitra.id,
        mitra_nama: mitra.nama,
        sobat_id: mitra.sobat_id,
        kecamatan: mitra.kecamatan,
        pok_account_id: contractForm.pok_account_id,
        tim_kerja: contractForm.tim_kerja,
        kode_akun: contractForm.kode_akun || '521213',
        pj_nama: contractForm.pj_nama,
        pengawas_nama: resolvePpkForPeriod(periode, spkConfig, ppkUser).nama,
        tanggal_mulai: contractForm.tanggal_mulai,
        tanggal_selesai: contractForm.tanggal_selesai,
        tanggal_spk: `${periode}-02`,
        tanggal_bast: contractForm.tanggal_selesai,
        status_spk: canApproveSpkBast ? 'Ditandatangani PPK' : 'Menunggu TTD PPK',
        status_bast: 'Belum Serah Terima',
        status_bayar: 'Menunggu Verifikasi Visum & BAST',
        spj_id: '',
        daftar_tugas: [newTask]
      },
      mitraList
    );

    const { consolidated, removedIds } = consolidateContractsByPersonMonth([newContract, ...contracts], mitraList);
    pendingRemovedIdsRef.current = [...pendingRemovedIdsRef.current, ...removedIds];
    setContracts(consolidated);
    setShowContractModal(false);
    showToast(`SPK & BAST (${newContract.nomor_spk}) untuk ${mitra.nama} (${formatPeriodeBulanLabel(periode)}) berhasil dibuat.`);
  };

  // Pengaturan Penomoran & Pejabat PPK Per Bulan
  const handleApplyBulkPpkMonths = () => {
    if (!bulkPpkNama.trim() || bulkSelectedMonths.length === 0) {
      showErr('Pilih minimal 1 bulan dan isi nama pejabat PPK terlebih dahulu.');
      return;
    }
    const candidate = ppkCandidateList.find(c => c.nama === bulkPpkNama.trim());
    const nextByMonth = { ...(numberingForm.ppk_by_month || {}) };
    bulkSelectedMonths.forEach(mo => {
      const key = `${ppkYear}-${mo}`;
      nextByMonth[key] = {
        nama: bulkPpkNama.trim(),
        nip: candidate?.nip || ''
      };
    });
    setNumberingForm(prev => ({ ...prev, ppk_by_month: nextByMonth }));
    showToast(`PPK "${bulkPpkNama.trim()}" diterapkan ke ${bulkSelectedMonths.length} bulan pada pratinjau. Klik Simpan untuk menyimpan & memperbarui kontrak.`);
  };

  const handleSaveNumberingSettings = (applyToMonth = false) => {
    const defaultCandidate = ppkCandidateList.find(c => c.nama === numberingForm.ppk_nama);
    const nextCfg = {
      ppk_nama: numberingForm.ppk_nama || 'Dhimas Yuzi Alfarizzi, S.Tr.Stat.',
      ppk_nip: numberingForm.ppk_nip || defaultCandidate?.nip || '',
      ppk_alamat: numberingForm.ppk_alamat || 'Jalan Pembangunan, Sambas',
      kode_spk: numberingForm.kode_spk || 'SPK.6101/KP.200',
      kode_bast: numberingForm.kode_bast || 'BAST.6101/KP.200',
      default_start_seq: Number(numberingForm.default_start_seq || 1),
      ppk_by_month: { ...(numberingForm.ppk_by_month || {}) },
      next_seq_by_month: { ...(spkConfig.next_seq_by_month || {}) }
    };
    saveSpkNumberingConfig(nextCfg);
    setSpkConfig(nextCfg);

    let baseContracts = contracts;
    if (applyToMonth && numberingForm.target_bulan) {
      baseContracts = applyMonthlyNumbering(
        numberingForm.target_bulan,
        Number(numberingForm.start_seq || 1),
        numberingForm.tanggal_spk_bulan,
        numberingForm.tanggal_bast_bulan
      );
      setFilterBulan(numberingForm.target_bulan);
    }

    // Sinkronkan nama PPK (pengawas_nama) pada seluruh kontrak sesuai pengaturan bulan masing-masing
    const syncedContracts = baseContracts.map(c => {
      const periodPpk = resolvePpkForPeriod(c.periode_bulan, nextCfg, ppkUser);
      if (c.pengawas_nama === periodPpk.nama) return c;
      return { ...c, pengawas_nama: periodPpk.nama };
    });
    setContracts(syncedContracts);

    if (applyToMonth && numberingForm.target_bulan) {
      showToast(
        `Pengaturan PPK per bulan dan penomoran SPK/BAST bulan ${formatPeriodeBulanLabel(numberingForm.target_bulan)} mulai urut ${String(numberingForm.start_seq).padStart(4, '0')} berhasil diterapkan!`
      );
    } else {
      showToast('Pengaturan Pejabat PPK per bulan & format penomoran SPK/BAST berhasil disimpan ke seluruh kontrak.');
    }
    setShowNumberingModal(false);
  };

  // Modal Edit Kontrak SPK/BAST oleh PPK (Orang, Nomor, Periode & Baris Daftar Uraian Tugas)
  const handleOpenEditContract = (contract) => {
    setEditingContract(JSON.parse(JSON.stringify(contract)));
    // Default bulan tujuan pisah: bulan berikutnya
    const [yr, mo] = (contract.periode_bulan || '2026-02').split('-').map(Number);
    const nextMo = mo === 12 ? 1 : mo + 1;
    const nextYr = mo === 12 ? yr + 1 : yr;
    setSplitTargetMonth(`${nextYr}-${String(nextMo).padStart(2, '0')}`);
  };

  const handleSaveEditedContract = (e) => {
    e.preventDefault();
    if (!editingContract) return;

    const matchedMitra = mitraList.find(m => m.id === editingContract.mitra_id) || {};
    const updatedContract = normalizeContract(
      {
        ...editingContract,
        mitra_nama: matchedMitra.nama || editingContract.mitra_nama,
        sobat_id: matchedMitra.sobat_id || editingContract.sobat_id,
        kecamatan: matchedMitra.kecamatan || editingContract.kecamatan
      },
      mitraList
    );

    const nextRaw = contracts.map(c => (c.id === updatedContract.id ? updatedContract : c));
    const { consolidated, removedIds } = consolidateContractsByPersonMonth(nextRaw, mitraList);
    pendingRemovedIdsRef.current = [...pendingRemovedIdsRef.current, ...removedIds];
    setContracts(consolidated);
    setEditingContract(null);

    if (removedIds.length > 0) {
      showToast(
        `Kontrak & seluruh detail kegiatannya digabungkan menjadi 1 SPK & BAST milik ${updatedContract.mitra_nama} (${formatPeriodeBulanLabel(updatedContract.periode_bulan)}).`
      );
    } else {
      showToast(`Kontrak SPK & BAST (${updatedContract.nomor_spk}) untuk ${updatedContract.mitra_nama} berhasil diperbarui.`);
    }
  };

  const handleSplitContractToNextMonth = () => {
    if (!editingContract || !splitTargetMonth) return;
    const newSeq = contracts
      .filter(c => c.periode_bulan === splitTargetMonth)
      .reduce((mx, c) => Math.max(mx, Number(c.nomor_urut || 0) + 1), Number(spkConfig?.default_start_seq || 1));

    const [yr, mo] = splitTargetMonth.split('-').map(Number);
    const lastDay = yr && mo ? new Date(yr, mo, 0).getDate() : 28;
    const bulanLabel = formatPeriodeBulanLabel(splitTargetMonth);

    const clonedTasks = (editingContract.daftar_tugas || []).map((t, i) => ({
      ...t,
      id: `tgs-split-${Date.now()}-${i}`,
      source_spj_id: '',
      tanggal_mulai: `${splitTargetMonth}-01`,
      tanggal_selesai: `${splitTargetMonth}-${String(lastDay).padStart(2, '0')}`,
      jangka_waktu: `1 - ${lastDay} ${bulanLabel}`
    }));

    const duplicated = normalizeContract(
      {
        ...editingContract,
        id: `spk-${splitTargetMonth}-${Date.now()}`,
        periode_bulan: splitTargetMonth,
        nomor_urut: newSeq,
        nomor_spk: formatSpkNumber(newSeq, splitTargetMonth, spkConfig),
        nomor_bast: formatBastNumber(newSeq, splitTargetMonth, spkConfig),
        tanggal_spk: `${splitTargetMonth}-02`,
        tanggal_bast: `${splitTargetMonth}-${String(lastDay).padStart(2, '0')}`,
        pengawas_nama: resolvePpkForPeriod(splitTargetMonth, spkConfig, ppkUser).nama,
        status_spk: 'Menunggu TTD PPK',
        status_bast: 'Belum Serah Terima',
        status_bayar: 'Terjadwal Bulan Berikutnya',
        daftar_tugas: clonedTasks
      },
      mitraList
    );

    const { consolidated, removedIds } = consolidateContractsByPersonMonth([duplicated, ...contracts], mitraList);
    pendingRemovedIdsRef.current = [...pendingRemovedIdsRef.current, ...removedIds];
    setContracts(consolidated);
    setEditingContract(null);
    setFilterBulan(splitTargetMonth);
    showToast(
      removedIds.length > 0
        ? `Uraian tugas digabungkan ke SPK & BAST ${duplicated.mitra_nama} pada bulan ${bulanLabel}.`
        : `SPK & BAST untuk bulan ${bulanLabel} (${duplicated.nomor_spk}) berhasil dibuat.`
    );
  };

  const renderContractDocHtml = (kind, contract, mitra) => {
    if (kind === 'SPK') {
      return buildSpkDocumentHTML({ contract, mitra, ppkConfig: spkConfig, ppkUser });
    }
    if (kind === 'BAST') {
      return buildBastDocumentHTML({ contract, mitra, ppkConfig: spkConfig, ppkUser });
    }
    return buildSpkBastCombinedHTML({ contract, mitra, ppkConfig: spkConfig, ppkUser });
  };

  const handlePreviewDoc = (kind = 'GABUNGAN', contract) => {
    const mitra =
      mitraList.find(m => contract.mitra_id && m.id === contract.mitra_id) ||
      mitraList.find(m => contract.sobat_id && contract.sobat_id !== '-' && m.sobat_id === contract.sobat_id) ||
      mitraList.find(m => m.nama === contract.mitra_nama) ||
      {};
    const html = renderContractDocHtml(kind, contract, mitra);
    setPreviewModal({ kind, contract, mitra, html });
  };

  const handleSwitchPreviewKind = (nextKind) => {
    if (!previewModal?.contract) return;
    const html = renderContractDocHtml(nextKind, previewModal.contract, previewModal.mitra);
    setPreviewModal(prev => (prev ? { ...prev, kind: nextKind, html } : null));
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
        const isPaid = String(c.status_bayar || '').includes('Sudah');
        return {
          ...c,
          status_bayar: isPaid ? 'Menunggu Verifikasi Visum & BAST' : 'Sudah Ditransfer CMS'
        };
      })
    );
    showToast('Status pembayaran honor CMS mitra diperbarui.');
  };

  const getMitraAssignmentStats = (mitra) => {
    const related = contracts.filter(c =>
      (c.mitra_id && c.mitra_id === mitra.id) ||
      (mitra.sobat_id && c.sobat_id === mitra.sobat_id) ||
      (!c.mitra_id && c.mitra_nama === mitra.nama)
    );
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
        'Pekerjaan': 'Wiraswasta',
        'Kecamatan': 'Sambas',
        'Desa': 'Lubuk Dagang',
        'Alamat': 'Dusun Contoh, Desa Lubuk Dagang, Kecamatan Sambas',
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

  const handleImportMitraExcel = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });

      if (!Array.isArray(rawRows) || rawRows.length === 0) {
        showErr('File Excel kosong atau format kolom tidak terbaca.');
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

          const finalSobat = sobatId || `610124${String(Date.now() + idx).slice(-6)}`;
          const payload = {
            sobat_id: finalSobat,
            nama,
            nik,
            npwp: pickField(row, ['npwp']),
            pekerjaan: pickField(row, ['pekerjaan']) || 'Wiraswasta',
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
            m => (finalSobat && (m.id === finalSobat || m.sobat_id === finalSobat)) || (nik && m.nik === nik) || (m.nama.toLowerCase() === nama.toLowerCase() && m.kecamatan.toLowerCase() === kecamatan.toLowerCase())
          );

          if (existingIdx >= 0) {
            nextList[existingIdx] = { ...nextList[existingIdx], ...payload };
            updatedCount += 1;
          } else {
            nextList.unshift({ id: finalSobat, ...payload });
            addedCount += 1;
          }
        });
        return nextList;
      });

      setActiveTab('database');
      showToast(`Import Excel selesai: ${addedCount} mitra baru ditambahkan, ${updatedCount} profil diperbarui.`);
    } catch (err) {
      showErr('Gagal membaca file Excel Mitra: ' + err.message);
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
            <span>SPK (5 HALAMAN) &amp; BAST TERKONSOLIDASI PER BULAN • TERHUBUNG KE DRAFT SPJ</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight flex items-center gap-2.5">
            <Users2 className="w-6 h-6 text-amber-300" />
            <span>Manajemen Mitra, SPK &amp; BAST Bulanan</span>
          </h1>
          <p className="text-xs text-purple-200 max-w-2xl">
            1 Mitra dalam 1 Bulan terbit 1 SPK &amp; 1 BAST yang menghimpun seluruh Daftar Uraian Tugas dari Draft/SPJ bulan berjalan. PPK berwenang memilih/mengedit petugas dan mengatur penomoran resmi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canApproveSpkBast && (
            <button
              type="button"
              onClick={() => {
                const fallbackMonth = `${selectedYear}-01`;
                const activeYear = (filterBulan !== 'Semua' ? filterBulan : (availableMonths[0] || fallbackMonth)).slice(0, 4);
                const targetBulanInit = filterBulan !== 'Semua' ? filterBulan : (availableMonths[0] || fallbackMonth);
                setPpkYear(activeYear);
                setBulkSelectedMonths([]);
                setNumberingForm({
                  ...spkConfig,
                  ppk_by_month: { ...(spkConfig.ppk_by_month || {}) },
                  target_bulan: targetBulanInit,
                  start_seq: Number(spkConfig?.next_seq_by_month?.[targetBulanInit] || 1),
                  tanggal_spk_bulan: `${targetBulanInit}-02`,
                  tanggal_bast_bulan: `${targetBulanInit}-27`
                });
                setShowNumberingModal(true);
              }}
              className="px-3.5 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-extrabold text-xs shadow-md transition flex items-center gap-1.5"
            >
              <Hash className="w-4 h-4" />
              <span>Penomoran &amp; PPK</span>
            </button>
          )}
          {canManageMitra && (
            <>
              <button
                type="button"
                onClick={handleOpenContractModal}
                className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-purple-950 font-extrabold text-xs shadow-md transition flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4" />
                <span>+ Tambah Tugas SPK/BAST</span>
              </button>
              <button
                type="button"
                onClick={handleOpenAddMitra}
                className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs border border-white/20 transition flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>+ Mitra</span>
              </button>
              <label className="px-3.5 py-2.5 rounded-xl bg-emerald-500/90 hover:bg-emerald-500 text-white font-bold text-xs shadow-sm transition flex items-center gap-1.5 cursor-pointer">
                <UploadCloud className="w-4 h-4" />
                <span>Import Excel</span>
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
              </button>
            </>
          )}
        </div>
      </div>

      {/* Notices */}
      {notice && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}
      {errorNotice && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{errorNotice}</span>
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
          <p className="text-[11px] text-slate-400 mt-0.5">Dari {mitraList.length} profil di database</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-purple-100 shadow-xs">
          <div className="flex items-center justify-between text-[11px] text-slate-500 font-bold uppercase">
            <span>SPK / BAST Bulanan</span>
            <Briefcase className="w-4 h-4 text-indigo-700" />
          </div>
          <p className="mt-2 text-2xl font-black text-indigo-950">{kpi.totalKontrak} Dokumen</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Menghimpun {kpi.totalUraianTugas} uraian tugas</p>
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
            <span>Total Nilai Perjanjian</span>
            <Coins className="w-4 h-4 text-amber-600" />
          </div>
          <p className="mt-2 text-xl font-black text-purple-950 font-mono truncate">
            Rp {kpi.totalHonorBruto.toLocaleString('id-ID')}
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {filterBulan === 'Semua' ? 'Semua bulan berjalan' : formatPeriodeBulanLabel(filterBulan)}
          </p>
        </div>
      </div>

      {/* Tabs + Monthly Filter + Search Bar */}
      <div className="p-4 rounded-2xl bg-white border border-purple-100 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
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
            <span>SPK &amp; BAST Per Bulan ({filteredContracts.length})</span>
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
          {activeTab === 'kontrak' && (
            <div className="flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-purple-700" />
              <select
                value={filterBulan}
                onChange={(e) => setFilterBulan(e.target.value)}
                className="px-3 py-2 bg-purple-50 border border-purple-200 rounded-xl text-xs font-extrabold text-purple-950"
              >
                <option value="Semua">Semua Bulan ({contracts.length})</option>
                {availableMonths.map(mo => (
                  <option key={mo} value={mo}>
                    {formatPeriodeBulanLabel(mo)}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="relative flex-1 sm:w-56">
            <Search className="w-3.5 h-3.5 text-purple-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari mitra, uraian, No. SPK..."
              className="w-full pl-8 pr-3 py-2 bg-purple-50/40 border border-purple-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-400"
            />
          </div>

          <select
            value={filterKecamatan}
            onChange={(e) => setFilterKecamatan(e.target.value)}
            className="px-3 py-2 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-semibold text-slate-700"
          >
            <option value="Semua">Semua Kecamatan</option>
            {KECAMATAN_SAMBAS.map(kec => (
              <option key={kec} value={kec}>{kec}</option>
            ))}
          </select>
        </div>
      </div>

      {/* TAB 1: KONTRAK SPK & BAST TERKONSOLIDASI PER BULAN */}
      {activeTab === 'kontrak' && (
        <div className="bg-white rounded-3xl border border-purple-100 shadow-sm overflow-hidden">
          <div className="px-4 py-2.5 bg-purple-50/80 border-b border-purple-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-purple-950 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-purple-700" />
              <span>
                Konsolidasi Otomatis: <strong>1 Orang pada Bulan yang Sama = 1 SPK &amp; 1 BAST Terpadu</strong> (khusus Honorarium — Translok tidak masuk SPK/BAST).
              </span>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {filteredContracts.some(c => getContractSbmStatus(c).isOver) && (
                <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-300 font-extrabold text-[10px]">
                  ⚠️ {filteredContracts.filter(c => getContractSbmStatus(c).isOver).length} Mitra Melebihi SBM (PPL/PML Rp {Number(sbmConfig.sbm_ppl).toLocaleString('id-ID')} | Olah Rp {Number(sbmConfig.sbm_pengolahan).toLocaleString('id-ID')})
                </span>
              )}
              <span className="px-2.5 py-0.5 rounded-full bg-purple-900 text-amber-300 font-extrabold text-[10px]">
                {filteredContracts.length} Dokumen SPK &amp; BAST
              </span>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[#2E1065] text-purple-100 font-bold uppercase text-[10px]">
                <tr>
                  <th className="py-3.5 px-4 w-48">Bulan &amp; Pemilik Kontrak</th>
                  <th className="py-3.5 px-4">Detail Daftar Kegiatan (Lampiran SPK &amp; BAST)</th>
                  <th className="py-3.5 px-4 w-52">No. SPK &amp; BAST</th>
                  <th className="py-3.5 px-4 text-right w-36">Nilai Total</th>
                  <th className="py-3.5 px-4 text-center w-40">Status &amp; PPK</th>
                  <th className="py-3.5 px-4 text-center w-36">SPK &amp; BAST Terpadu</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-100">
                {filteredContracts.map((c) => {
                  const isCollapsed = expandedContracts[c.id] === false;
                  const taskList = c.daftar_tugas || [];
                  return (
                    <React.Fragment key={c.id}>
                      <tr className="hover:bg-purple-50/25 transition">
                        <td className="py-3.5 px-4 align-top">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-purple-900 text-amber-300 font-extrabold text-[10px] mb-1">
                            {formatPeriodeBulanLabel(c.periode_bulan)}
                          </span>
                          <div className="font-extrabold text-slate-900 text-[13px]">{c.mitra_nama}</div>
                          <div className="text-[10px] font-mono text-purple-700">SOBAT: {c.sobat_id || '-'}</div>
                          <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                            <MapPin className="w-3 h-3 text-purple-500" />
                            <span>Kec. {c.kecamatan} • <strong>{c.peran}</strong></span>
                          </div>
                          <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-100 text-indigo-900 font-bold text-[10px]">
                            <span>{taskList.length} Kegiatan Tergabung</span>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top min-w-[360px]">
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                            <div className="text-[10px] text-slate-500 font-semibold">
                              Rentang Kontrak: <span className="font-mono text-slate-700">{c.tanggal_mulai}</span> s.d. <span className="font-mono text-slate-700">{c.tanggal_selesai}</span>
                            </div>
                            {taskList.length > 1 && (
                              <button
                                type="button"
                                onClick={() => setExpandedContracts(p => ({ ...p, [c.id]: isCollapsed ? true : false }))}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] transition"
                              >
                                {isCollapsed ? <ChevronDown className="w-3 h-3" /> : <ChevronUp className="w-3 h-3" />}
                                <span>{isCollapsed ? `Tampilkan ${taskList.length} Kegiatan` : 'Ringkas'}</span>
                              </button>
                            )}
                          </div>

                          {!isCollapsed ? (
                            <div className="space-y-1.5">
                              {taskList.map((t, tIdx) => (
                                <div
                                  key={t.id || tIdx}
                                  className="p-2.5 rounded-xl bg-slate-50 border border-purple-100/80 hover:border-purple-300 transition text-[11px]"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="font-bold text-slate-900 leading-snug">
                                      <span className="font-mono text-purple-800 mr-1">{tIdx + 1}.</span>
                                      {t.uraian_tugas}
                                      <span className="ml-1.5 px-1.5 py-0.2 rounded bg-purple-100 text-purple-900 text-[9px] font-extrabold">
                                        {t.peran || c.peran}
                                      </span>
                                    </div>
                                    <div className="font-mono font-extrabold text-purple-950 whitespace-nowrap">
                                      Rp {Number(t.nilai_perjanjian || 0).toLocaleString('id-ID')}
                                    </div>
                                  </div>
                                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[10px] text-slate-600">
                                    <span>Waktu: <strong>{t.jangka_waktu || '-'}</strong></span>
                                    <span className="font-mono">
                                      Target: <strong>{t.volume} {t.satuan}</strong> × Rp {Number(t.harga_satuan || 0).toLocaleString('id-ID')}
                                    </span>
                                    <span className="font-mono text-slate-500">{t.beban_anggaran}</span>
                                    {t.source_spj_id && (
                                      <Link
                                        to={`/pengajuan-spj/${t.source_spj_id}`}
                                        className="text-purple-700 font-bold hover:underline"
                                      >
                                        ↗ Lihat SPJ/Draft
                                      </Link>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] font-bold text-purple-950">
                              {c.kegiatan_nama} ({taskList.length} kegiatan tergabung)
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top font-mono text-[10px] space-y-1">
                          <div className="px-2 py-0.5 rounded bg-purple-50 border border-purple-100 text-purple-900 font-bold">
                            SPK: {c.nomor_spk}
                          </div>
                          <div className="px-2 py-0.5 rounded bg-indigo-50 border border-indigo-100 text-indigo-900 font-bold">
                            BAST: {c.nomor_bast}
                          </div>
                          <div className="text-[9px] text-slate-400">
                            Tgl SPK: {c.tanggal_spk || '-'} | BAST: {c.tanggal_bast || '-'}
                          </div>
                          <div className="text-[10px] font-sans text-purple-800 font-semibold pt-0.5 truncate" title={resolvePpkForPeriod(c.periode_bulan, spkConfig, ppkUser, c.pengawas_nama).nama}>
                            PPK: {resolvePpkForPeriod(c.periode_bulan, spkConfig, ppkUser, c.pengawas_nama).nama}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top text-right font-mono">
                          <div className="font-extrabold text-slate-900">Rp {Number(c.honor_bruto || 0).toLocaleString('id-ID')}</div>
                          <div className="text-[10px] text-emerald-700 font-bold">
                            Netto: Rp {Number(c.honor_netto ?? c.honor_bruto ?? 0).toLocaleString('id-ID')}
                          </div>
                          {getContractSbmStatus(c).isOver && (() => {
                            const st = getContractSbmStatus(c);
                            return (
                              <span
                                className="inline-block mt-1 px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 font-sans text-[9px] font-extrabold"
                                title={`Total honorarium melebihi batas SBM ${st.roleLabel} Rp ${st.appliedLimit.toLocaleString('id-ID')}/bulan (+Rp ${st.excess.toLocaleString('id-ID')})`}
                              >
                                ⚠️ Melebihi SBM ({st.roleLabel})
                              </span>
                            );
                          })()}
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
                                {String(c.status_bayar || '').includes('Sudah') ? 'Batal CMS' : 'Cair CMS'}
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="flex flex-col gap-1.5 items-center min-w-[138px]">
                            <button
                              type="button"
                              onClick={() => handlePreviewDoc('GABUNGAN', c)}
                              className="w-full px-2.5 py-2 rounded-xl bg-gradient-to-r from-purple-700 to-indigo-700 hover:from-purple-800 hover:to-indigo-800 text-white font-extrabold text-[10px] flex items-center justify-center gap-1.5 shadow-xs transition"
                            >
                              <FileCheck2 className="w-3.5 h-3.5" />
                              <span>SPK &amp; BAST ({taskList.length} Keg)</span>
                            </button>
                            {canApproveSpkBast && (
                              <button
                                type="button"
                                onClick={() => handleOpenEditContract(c)}
                                className="w-full px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-purple-950 font-extrabold text-[10px] flex items-center justify-center gap-1 transition"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Edit PPK / Orang</span>
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    </React.Fragment>
                  );
                })}
                {filteredContracts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-slate-400">
                      Belum ada dokumen SPK/BAST untuk filter bulan ini.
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
                  <th className="py-3.5 px-4 text-center">Riwayat Kontrak</th>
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
                          {stats.count} Bulan Kontrak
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
                              onClick={() => setDeleteMitraConfirm(m)}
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

      {/* MODAL PENGATURAN PENOMORAN SPK/BAST & IDENTITAS PPK PER BULAN (KHUSUS PPK) */}
      {showNumberingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-purple-200 w-full max-w-3xl max-h-[92vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-purple-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">Pengaturan Penomoran SPK/BAST &amp; PPK Per Bulan</h3>
                <p className="text-[11px] text-slate-500">Atur PPK aktif, riwayat pergantian PPK di tiap bulan (mis. Firmansyah &amp; Dhimas), serta nomor urut SPK/BAST.</p>
              </div>
              <button onClick={() => setShowNumberingModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <datalist id="ppk-candidates-list">
              {ppkCandidateList.map(c => (
                <option key={c.nama} value={c.nama}>{c.label}</option>
              ))}
            </datalist>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">PPK Default / Aktif Sekarang (PIHAK PERTAMA)</label>
                  <div className="flex gap-1.5">
                    <select
                      value={ppkCandidateList.some(c => c.nama === numberingForm.ppk_nama) ? numberingForm.ppk_nama : '__custom__'}
                      onChange={(e) => {
                        if (e.target.value === '__custom__') return;
                        const found = ppkCandidateList.find(c => c.nama === e.target.value);
                        setNumberingForm(p => ({
                          ...p,
                          ppk_nama: e.target.value,
                          ppk_nip: found?.nip || p.ppk_nip || ''
                        }));
                      }}
                      className="w-1/2 px-2.5 py-2 border border-purple-200 rounded-xl bg-purple-50/40 font-semibold"
                    >
                      {ppkCandidateList.map(c => (
                        <option key={c.nama} value={c.nama}>{c.nama}</option>
                      ))}
                      <option value="__custom__">-- Ketik Manual --</option>
                    </select>
                    <input
                      value={numberingForm.ppk_nama}
                      list="ppk-candidates-list"
                      onChange={(e) => setNumberingForm(p => ({ ...p, ppk_nama: e.target.value }))}
                      placeholder="Nama PPK Default"
                      className="w-1/2 px-3 py-2 border border-purple-200 rounded-xl font-semibold"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Alamat Kantor BPS</label>
                  <input
                    value={numberingForm.ppk_alamat}
                    onChange={(e) => setNumberingForm(p => ({ ...p, ppk_alamat: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Kode Klasifikasi SPK</label>
                  <input
                    value={numberingForm.kode_spk}
                    onChange={(e) => setNumberingForm(p => ({ ...p, kode_spk: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Kode Klasifikasi BAST</label>
                  <input
                    value={numberingForm.kode_bast}
                    onChange={(e) => setNumberingForm(p => ({ ...p, kode_bast: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              {/* Pengaturan PPK Per Bulan (Untuk Pergantian Pejabat PPK) */}
              <div className="p-4 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-extrabold text-purple-950">Pengaturan Pejabat PPK Per Bulan (SPK &amp; BAST)</p>
                    <p className="text-[11px] text-slate-600">
                      Pilih bulan mana saja yang ditandatangani oleh PPK tertentu (misalnya bulan awal oleh Firmansyah, S.Si dan bulan berikutnya oleh Dhimas Yuzi Alfarizzi, S.Tr.Stat.).
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <label className="font-bold text-slate-600 text-[11px]">Tahun:</label>
                    <select
                      value={ppkYear}
                      onChange={(e) => setPpkYear(e.target.value)}
                      className="px-2.5 py-1 bg-white border border-purple-200 rounded-lg font-mono font-bold text-purple-950"
                    >
                      {['2025', '2026', '2027'].map(yr => (
                        <option key={yr} value={yr}>{yr}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Bar Terapkan Massal ke Bulan Terpilih */}
                <div className="p-3 rounded-xl bg-white border border-purple-200 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-700 text-[11px]">Atur Sekaligus ke Bulan Tertentu:</span>
                    <div className="flex flex-wrap gap-1 text-[10px]">
                      <button
                        type="button"
                        onClick={() => setBulkSelectedMonths(['01', '02', '03', '04', '05'])}
                        className="px-2 py-0.5 rounded bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold"
                      >
                        Jan–Mei
                      </button>
                      <button
                        type="button"
                        onClick={() => setBulkSelectedMonths(['06', '07', '08', '09', '10', '11', '12'])}
                        className="px-2 py-0.5 rounded bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold"
                      >
                        Jun–Des
                      </button>
                      <button
                        type="button"
                        onClick={() => setBulkSelectedMonths(['01', '02', '03', '04', '05', '06', '07', '08', '09', '10', '11', '12'])}
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold"
                      >
                        Semua
                      </button>
                      <button
                        type="button"
                        onClick={() => setBulkSelectedMonths([])}
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold"
                      >
                        Batal Pilih
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                    {NAMA_BULAN_ID.map((namaBulan, idx) => {
                      const mo = String(idx + 1).padStart(2, '0');
                      const isSel = bulkSelectedMonths.includes(mo);
                      return (
                        <button
                          key={mo}
                          type="button"
                          onClick={() =>
                            setBulkSelectedMonths(prev =>
                              prev.includes(mo) ? prev.filter(x => x !== mo) : [...prev, mo].sort()
                            )
                          }
                          className={`py-1.5 px-1 rounded-lg font-bold text-[10px] border transition ${
                            isSel
                              ? 'bg-purple-800 text-white border-purple-900 shadow-xs'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-purple-50'
                          }`}
                        >
                          {namaBulan.slice(0, 3)}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-center">
                    <select
                      value={ppkCandidateList.some(c => c.nama === bulkPpkNama) ? bulkPpkNama : '__custom__'}
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') setBulkPpkNama(e.target.value);
                      }}
                      className="sm:w-56 px-2.5 py-1.5 border border-purple-200 rounded-lg bg-purple-50/40 font-semibold text-xs"
                    >
                      {ppkCandidateList.map(c => (
                        <option key={c.nama} value={c.nama}>{c.nama}</option>
                      ))}
                      <option value="__custom__">-- Ketik Manual --</option>
                    </select>
                    <input
                      value={bulkPpkNama}
                      list="ppk-candidates-list"
                      onChange={(e) => setBulkPpkNama(e.target.value)}
                      placeholder="Nama pejabat PPK untuk bulan tercentang..."
                      className="flex-1 px-2.5 py-1.5 border border-purple-200 rounded-lg font-semibold text-xs"
                    />
                    <button
                      type="button"
                      onClick={handleApplyBulkPpkMonths}
                      className="px-3.5 py-1.5 rounded-lg bg-purple-800 hover:bg-purple-900 text-white font-extrabold text-[11px] whitespace-nowrap"
                    >
                      Terapkan ke {bulkSelectedMonths.length} Bulan
                    </button>
                  </div>
                </div>

                {/* Grid 12 Bulan Individual */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {NAMA_BULAN_ID.map((namaBulan, idx) => {
                    const mo = String(idx + 1).padStart(2, '0');
                    const periodKey = `${ppkYear}-${mo}`;
                    const entry = numberingForm.ppk_by_month?.[periodKey];
                    const customNama = typeof entry === 'string' ? entry : (entry?.nama ?? '');
                    const hasCustomEntry = Object.prototype.hasOwnProperty.call(numberingForm.ppk_by_month || {}, periodKey);
                    const isDefault = !hasCustomEntry;
                    const isKnownCandidate = ppkCandidateList.some(c => c.nama === customNama);
                    const selectVal = isDefault ? '__default__' : (isKnownCandidate ? customNama : '__custom__');
                    return (
                      <div key={periodKey} className={`p-2 rounded-xl border ${isDefault ? 'bg-white border-slate-200' : 'bg-amber-50/70 border-amber-300'}`}>
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-extrabold text-[11px] text-slate-800">{namaBulan} {ppkYear}</span>
                          {!isDefault && (
                            <button
                              type="button"
                              onClick={() => {
                                const nextMap = { ...(numberingForm.ppk_by_month || {}) };
                                delete nextMap[periodKey];
                                setNumberingForm(p => ({ ...p, ppk_by_month: nextMap }));
                              }}
                              className="text-[10px] text-rose-600 hover:underline font-bold"
                            >
                              Reset
                            </button>
                          )}
                        </div>
                        <select
                          value={selectVal}
                          onChange={(e) => {
                            const val = e.target.value;
                            const nextMap = { ...(numberingForm.ppk_by_month || {}) };
                            if (val === '__default__') {
                              delete nextMap[periodKey];
                            } else if (val === '__custom__') {
                              nextMap[periodKey] = { nama: isKnownCandidate ? '' : customNama, nip: '' };
                            } else {
                              const found = ppkCandidateList.find(c => c.nama === val);
                              nextMap[periodKey] = { nama: val, nip: found?.nip || '' };
                            }
                            setNumberingForm(p => ({ ...p, ppk_by_month: nextMap }));
                          }}
                          className="w-full px-2 py-1.5 border border-purple-200 rounded-lg bg-white text-[11px] font-semibold text-slate-800"
                        >
                          <option value="__default__">Ikut Default ({numberingForm.ppk_nama || 'PPK Aktif'})</option>
                          {ppkCandidateList.map(c => (
                            <option key={c.nama} value={c.nama}>{c.nama}</option>
                          ))}
                          <option value="__custom__">-- Ketik Manual --</option>
                        </select>
                        {selectVal === '__custom__' && (
                          <input
                            value={customNama}
                            onChange={(e) => {
                              const nextMap = { ...(numberingForm.ppk_by_month || {}) };
                              nextMap[periodKey] = { nama: e.target.value, nip: '' };
                              setNumberingForm(p => ({ ...p, ppk_by_month: nextMap }));
                            }}
                            placeholder="Ketik nama PPK manual..."
                            className="mt-1.5 w-full px-2 py-1 border border-amber-300 rounded-lg bg-white text-[11px] font-semibold text-slate-800"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-indigo-50 border border-indigo-200 space-y-3">
                <p className="font-extrabold text-indigo-950">Penomoran Otomatis Kontrak Bulan Terpilih</p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Bulan &amp; Tahun</label>
                    <input
                      type="month"
                      value={numberingForm.target_bulan}
                      onChange={(e) => setNumberingForm(p => ({ ...p, target_bulan: e.target.value }))}
                      className="w-full px-3 py-2 bg-white border border-indigo-200 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Nomor Urut Awal (4 digit)</label>
                    <input
                      type="number"
                      min="1"
                      value={numberingForm.start_seq}
                      onChange={(e) => setNumberingForm(p => ({ ...p, start_seq: Number(e.target.value) }))}
                      className="w-full px-3 py-2 bg-white border border-indigo-200 rounded-xl font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Tanggal TTD SPK</label>
                    <input
                      type="date"
                      value={numberingForm.tanggal_spk_bulan}
                      onChange={(e) => setNumberingForm(p => ({ ...p, tanggal_spk_bulan: e.target.value }))}
                      className="w-full px-3 py-2 bg-white border border-indigo-200 rounded-xl font-mono"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">Tanggal Penyerahan BAST</label>
                    <input
                      type="date"
                      value={numberingForm.tanggal_bast_bulan}
                      onChange={(e) => setNumberingForm(p => ({ ...p, tanggal_bast_bulan: e.target.value }))}
                      className="w-full px-3 py-2 bg-white border border-indigo-200 rounded-xl font-mono"
                    />
                  </div>
                </div>
                <p className="text-[11px] font-mono text-indigo-900">
                  Contoh nomor: <strong>{formatSpkNumber(numberingForm.start_seq, numberingForm.target_bulan, numberingForm)}</strong>
                </p>
              </div>

              <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleSaveNumberingSettings(false)}
                  className="px-4 py-2 rounded-xl border border-purple-200 text-purple-900 font-bold hover:bg-purple-50"
                >
                  Simpan Pengaturan PPK &amp; Format
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveNumberingSettings(true)}
                  className="px-5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-extrabold shadow-md"
                >
                  Simpan &amp; Terapkan Nomor ke Bulan {numberingForm.target_bulan}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDIT SPK, BAST, PETUGAS & DAFTAR URAIAN TUGAS (KHUSUS PPK) */}
      {editingContract && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-purple-200 w-full max-w-4xl max-h-[92vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-purple-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Kendali PPK: Edit Petugas, Penomoran &amp; Daftar Uraian Tugas SPK/BAST
                </h3>
                <p className="text-[11px] text-slate-500">
                  PPK dapat mengganti Mitra Statistik (orang), mengubah Nomor SPK/BAST, mengedit item Lampiran, atau memisah kontrak per bulan.
                </p>
              </div>
              <button onClick={() => setEditingContract(null)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedContract} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-purple-50/60 border border-purple-200">
                <div>
                  <label className="font-bold text-purple-950 block mb-1">Pilih / Ganti Orang (Mitra Statistik) *</label>
                  <SearchableMitraSelect
                    mitraList={mitraList}
                    value={editingContract.mitra_id}
                    onChange={(newId, m) => {
                      if (!newId) return;
                      setEditingContract(prev => ({
                        ...prev,
                        mitra_id: newId,
                        mitra_nama: m?.nama || prev.mitra_nama,
                        sobat_id: m?.sobat_id || prev.sobat_id,
                        kecamatan: m?.kecamatan || prev.kecamatan
                      }));
                    }}
                    emptyLabel="-- Cari & Pilih Mitra Statistik --"
                    searchPlaceholder="Cari nama, SOBAT ID, desa/kecamatan..."
                    triggerClassName="bg-white border border-purple-300"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Nomor SPK (Diatur PPK) *</label>
                  <input
                    required
                    value={editingContract.nomor_spk}
                    onChange={(e) => setEditingContract(p => ({ ...p, nomor_spk: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Nomor BAST *</label>
                  <input
                    required
                    value={editingContract.nomor_bast}
                    onChange={(e) => setEditingContract(p => ({ ...p, nomor_bast: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Periode Bulan Kontrak</label>
                  <input
                    type="month"
                    value={editingContract.periode_bulan}
                    onChange={(e) => {
                      const nextPeriod = e.target.value;
                      const periodPpk = resolvePpkForPeriod(nextPeriod, spkConfig, ppkUser).nama;
                      setEditingContract(p => ({ ...p, periode_bulan: nextPeriod, pengawas_nama: periodPpk }));
                    }}
                    className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">PPK Penandatangan SPK/BAST</label>
                  <div className="flex gap-1.5">
                    <select
                      value={ppkCandidateList.some(c => c.nama === editingContract.pengawas_nama) ? editingContract.pengawas_nama : '__custom__'}
                      onChange={(e) => {
                        if (e.target.value !== '__custom__') {
                          setEditingContract(p => ({ ...p, pengawas_nama: e.target.value }));
                        }
                      }}
                      className="w-1/2 px-2.5 py-2 bg-white border border-purple-200 rounded-xl font-semibold"
                    >
                      {ppkCandidateList.map(c => (
                        <option key={c.nama} value={c.nama}>{c.nama}</option>
                      ))}
                      <option value="__custom__">-- Ketik Manual --</option>
                    </select>
                    <input
                      value={editingContract.pengawas_nama || ''}
                      list="ppk-candidates-list"
                      onChange={(e) => setEditingContract(p => ({ ...p, pengawas_nama: e.target.value }))}
                      placeholder="Nama PPK..."
                      className="w-1/2 px-2.5 py-2 bg-white border border-purple-200 rounded-xl font-semibold"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tanggal TTD SPK</label>
                  <input
                    type="date"
                    value={editingContract.tanggal_spk || ''}
                    onChange={(e) => setEditingContract(p => ({ ...p, tanggal_spk: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-mono"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tanggal Penyerahan BAST</label>
                  <input
                    type="date"
                    value={editingContract.tanggal_bast || ''}
                    onChange={(e) => setEditingContract(p => ({ ...p, tanggal_bast: e.target.value }))}
                    className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              {/* Editor Baris Daftar Uraian Tugas */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="font-extrabold text-slate-900">Daftar Uraian Tugas (Lampiran SPK &amp; Tabel BAST)</h4>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingContract(prev => ({
                        ...prev,
                        daftar_tugas: [
                          ...(prev.daftar_tugas || []),
                          {
                            id: `tgs-add-${Date.now()}`,
                            source_spj_id: '',
                            uraian_tugas: 'Uraian Tugas Pendataan / Pemeriksaan Tambahan',
                            peran: 'PPL',
                            jangka_waktu: `1 - 28 ${formatPeriodeBulanLabel(prev.periode_bulan)}`,
                            tanggal_mulai: `${prev.periode_bulan}-01`,
                            tanggal_selesai: `${prev.periode_bulan}-28`,
                            volume: 1,
                            satuan: 'Dokumen',
                            harga_satuan: 48000,
                            nilai_perjanjian: 48000,
                            beban_anggaran: '054.01.GG.2903.BMA.009.005.A.521213',
                            keterangan: ''
                          }
                        ]
                      }))
                    }
                    className="px-3 py-1 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold text-[11px]"
                  >
                    + Tambah Baris Tugas
                  </button>
                </div>

                <div className="overflow-x-auto rounded-2xl border border-purple-100">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead className="bg-purple-50 text-purple-950 font-bold text-[10px]">
                      <tr>
                        <th className="py-2 px-2">Uraian Tugas</th>
                        <th className="py-2 px-2 w-20">Peran</th>
                        <th className="py-2 px-2 w-32">Jangka Waktu</th>
                        <th className="py-2 px-2 w-16 text-center">Vol</th>
                        <th className="py-2 px-2 w-24">Satuan</th>
                        <th className="py-2 px-2 w-24 text-right">Harga Sat.</th>
                        <th className="py-2 px-2 w-40">Beban Anggaran</th>
                        <th className="py-2 px-2 w-10 text-center">Hapus</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-purple-50">
                      {(editingContract.daftar_tugas || []).map((t, idx) => (
                        <tr key={t.id || idx}>
                          <td className="py-1.5 px-2">
                            <input
                              value={t.uraian_tugas}
                              onChange={(e) =>
                                setEditingContract(prev => ({
                                  ...prev,
                                  daftar_tugas: prev.daftar_tugas.map((item, i) =>
                                    i === idx ? { ...item, uraian_tugas: e.target.value } : item
                                  )
                                }))
                              }
                              className="w-full min-w-[180px] px-2 py-1 border border-slate-200 rounded"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <select
                              value={t.peran || 'PPL'}
                              onChange={(e) =>
                                setEditingContract(prev => ({
                                  ...prev,
                                  daftar_tugas: prev.daftar_tugas.map((item, i) =>
                                    i === idx ? { ...item, peran: e.target.value } : item
                                  )
                                }))
                              }
                              className="w-full px-1.5 py-1 border border-slate-200 rounded"
                            >
                              <option value="PPL">PPL</option>
                              <option value="PML">PML</option>
                              <option value="PENGOLAHAN">PENGOLAHAN</option>
                            </select>
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              value={t.jangka_waktu || ''}
                              onChange={(e) =>
                                setEditingContract(prev => ({
                                  ...prev,
                                  daftar_tugas: prev.daftar_tugas.map((item, i) =>
                                    i === idx ? { ...item, jangka_waktu: e.target.value } : item
                                  )
                                }))
                              }
                              className="w-full px-2 py-1 border border-slate-200 rounded"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="number"
                              min="0"
                              value={t.volume}
                              onChange={(e) => {
                                const vol = Number(e.target.value);
                                setEditingContract(prev => ({
                                  ...prev,
                                  daftar_tugas: prev.daftar_tugas.map((item, i) =>
                                    i === idx ? { ...item, volume: vol, nilai_perjanjian: vol * Number(item.harga_satuan || 0) } : item
                                  )
                                }));
                              }}
                              className="w-16 px-1.5 py-1 border border-slate-200 rounded text-center font-mono"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              value={t.satuan}
                              onChange={(e) =>
                                setEditingContract(prev => ({
                                  ...prev,
                                  daftar_tugas: prev.daftar_tugas.map((item, i) =>
                                    i === idx ? { ...item, satuan: e.target.value } : item
                                  )
                                }))
                              }
                              className="w-24 px-1.5 py-1 border border-slate-200 rounded"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              type="number"
                              min="0"
                              value={t.harga_satuan}
                              onChange={(e) => {
                                const hrg = Number(e.target.value);
                                setEditingContract(prev => ({
                                  ...prev,
                                  daftar_tugas: prev.daftar_tugas.map((item, i) =>
                                    i === idx ? { ...item, harga_satuan: hrg, nilai_perjanjian: Number(item.volume || 0) * hrg } : item
                                  )
                                }));
                              }}
                              className="w-24 px-1.5 py-1 border border-slate-200 rounded text-right font-mono"
                            />
                          </td>
                          <td className="py-1.5 px-2">
                            <input
                              value={t.beban_anggaran || ''}
                              onChange={(e) =>
                                setEditingContract(prev => ({
                                  ...prev,
                                  daftar_tugas: prev.daftar_tugas.map((item, i) =>
                                    i === idx ? { ...item, beban_anggaran: e.target.value } : item
                                  )
                                }))
                              }
                              className="w-full px-1.5 py-1 border border-slate-200 rounded font-mono text-[10px]"
                            />
                          </td>
                          <td className="py-1.5 px-2 text-center">
                            <button
                              type="button"
                              disabled={(editingContract.daftar_tugas || []).length <= 1}
                              onClick={() =>
                                setEditingContract(prev => ({
                                  ...prev,
                                  daftar_tugas: prev.daftar_tugas.filter((_, i) => i !== idx)
                                }))
                              }
                              className="p-1 text-rose-600 hover:bg-rose-50 rounded disabled:opacity-30"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Salin / Pisah ke Bulan Lain */}
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-700">
                  Pisah / Duplikasi Kontrak untuk Bulan Lain:
                </span>
                <div className="flex items-center gap-2">
                  <input
                    type="month"
                    value={splitTargetMonth}
                    onChange={(e) => setSplitTargetMonth(e.target.value)}
                    className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleSplitContractToNextMonth}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-900 text-white font-bold text-[11px] flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Salin ke Bulan Ini</span>
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-purple-100">
                <button
                  type="button"
                  onClick={() => setEditingContract(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-extrabold shadow-md"
                >
                  Simpan Perubahan SPK &amp; BAST
                </button>
              </div>
            </form>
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
                  <label className="font-bold text-slate-700 block mb-1">Pekerjaan (di SPK)</label>
                  <input
                    value={mitraForm.pekerjaan || 'Wiraswasta'}
                    onChange={(e) => setMitraForm(p => ({ ...p, pekerjaan: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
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
                  <label className="font-bold text-slate-700 block mb-1">NPWP (Opsional)</label>
                  <input
                    value={mitraForm.npwp}
                    onChange={(e) => setMitraForm(p => ({ ...p, npwp: e.target.value }))}
                    placeholder="Kosongkan jika Non-NPWP"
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
                    <option value="PENGOLAHAN">Petugas Pengolahan (Entri / Coding / Editing)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Alamat Lengkap (Dusun, Desa, Kecamatan — tercetak di SPK/BAST)</label>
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

      {/* MODAL KONFIRMASI HAPUS MITRA IN-APP */}
      {deleteMitraConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl space-y-4 border border-rose-100">
            <h3 className="text-sm font-extrabold text-slate-900">Hapus Profil Mitra?</h3>
            <p className="text-xs text-slate-600">
              Yakin ingin menghapus mitra <strong>{deleteMitraConfirm.nama}</strong> dari database?
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteMitraConfirm(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteMitra}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL BUAT / TAMBAH URAIAN TUGAS SPK & BAST */}
      {showContractModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-purple-200 w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-purple-100 pb-3">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  Tambah Uraian Tugas ke SPK &amp; BAST Bulanan
                </h3>
                <p className="text-[11px] text-slate-500">
                  Jika Mitra sudah punya kontrak pada bulan dipilih, tugas baru otomatis digabungkan ke Lampiran SPK bulan tersebut.
                </p>
              </div>
              <button onClick={() => setShowContractModal(false)} className="p-1.5 rounded-lg hover:bg-slate-100">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateContract} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Pilih Mitra Statistik *</label>
                  <SearchableMitraSelect
                    mitraList={mitraList}
                    value={contractForm.mitra_id}
                    onChange={(newId, m) => {
                      setContractForm(p => ({ ...p, mitra_id: newId, peran: m?.posisi_default || p.peran }));
                    }}
                    emptyLabel="-- Cari & Pilih Mitra Statistik --"
                    searchPlaceholder="Cari nama, SOBAT ID, desa/kecamatan..."
                    triggerClassName="bg-white border border-purple-200"
                  />
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Periode Bulan SPK &amp; BAST</label>
                  <input
                    type="month"
                    value={contractForm.periode_bulan}
                    onChange={(e) => setContractForm(p => ({ ...p, periode_bulan: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                        kode_akun: acc?.kodeAkun || p.kode_akun,
                        beban_anggaran: formatBebanAnggaranFromPok(acc)
                      }));
                    }}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  >
                    <option value="">-- Pilih RPD Honor / Kegiatan --</option>
                    {pokAccounts
                      .filter(a => ['521213', '521219', '521211'].includes(a.kodeAkun) || a.kodeAkun.startsWith('5212'))
                      .map(acc => (
                        <option key={acc.id} value={acc.id}>
                          [{acc.outputKode}] {acc.kodeAkun} — {acc.outputNama}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="font-bold text-slate-700 block mb-1">Beban Anggaran</label>
                  <input
                    value={contractForm.beban_anggaran}
                    onChange={(e) => setContractForm(p => ({ ...p, beban_anggaran: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-700 block mb-1">Uraian Tugas (Kolom 2 Lampiran SPK &amp; BAST) *</label>
                <input
                  required
                  value={contractForm.kegiatan_nama}
                  onChange={(e) => setContractForm(p => ({ ...p, kegiatan_nama: e.target.value }))}
                  className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Peran</label>
                  <select
                    value={contractForm.peran}
                    onChange={(e) => setContractForm(p => ({ ...p, peran: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  >
                    <option value="PPL">PPL</option>
                    <option value="PML">PML</option>
                    <option value="PENGOLAHAN">PENGOLAHAN</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Volume</label>
                  <input
                    type="number"
                    min="1"
                    value={contractForm.volume}
                    onChange={(e) => setContractForm(p => ({ ...p, volume: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono font-bold"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Satuan</label>
                  <select
                    value={contractForm.satuan}
                    onChange={(e) => setContractForm(p => ({ ...p, satuan: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl"
                  >
                    {SATUAN_PEKERJAAN_OPTIONS.map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Harga Satuan (Rp)</label>
                  <input
                    type="number"
                    min="0"
                    value={contractForm.harga_satuan}
                    onChange={(e) => setContractForm(p => ({ ...p, harga_satuan: Number(e.target.value) }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tanggal Mulai Tugas</label>
                  <input
                    type="date"
                    value={contractForm.tanggal_mulai}
                    onChange={(e) => setContractForm(p => ({ ...p, tanggal_mulai: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="font-bold text-slate-700 block mb-1">Tanggal Selesai Tugas</label>
                  <input
                    type="date"
                    value={contractForm.tanggal_selesai}
                    onChange={(e) => setContractForm(p => ({ ...p, tanggal_selesai: e.target.value }))}
                    className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="p-3 rounded-xl bg-purple-50 text-purple-950 font-bold flex items-center justify-between">
                <span>Nilai Perjanjian Otomatis (Volume × Harga Satuan):</span>
                <span className="font-mono text-sm">
                  Rp {(Number(contractForm.volume || 0) * Number(contractForm.harga_satuan || 0)).toLocaleString('id-ID')}
                </span>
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
                  Simpan ke SPK &amp; BAST
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PRATINJAU & CETAK / UNDUH DOKUMEN SPK & BAST */}
      {previewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-4">
          <div className="bg-white rounded-3xl shadow-2xl border border-purple-200 w-full max-w-5xl h-[92vh] flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-gradient-to-r from-[#250b52] to-[#4c1d95] text-white flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold">
                  {previewModal.kind === 'GABUNGAN'
                    ? `Dokumen Terpadu SPK & BAST (${previewModal.contract?.daftar_tugas?.length || 1} Kegiatan)`
                    : `Pratinjau Dokumen Resmi: ${previewModal.kind}`}{' '}
                  — {previewModal.contract?.mitra_nama} ({formatPeriodeBulanLabel(previewModal.contract?.periode_bulan)})
                </h3>
                <p className="text-[11px] text-purple-200 font-mono">
                  {previewModal.kind === 'GABUNGAN'
                    ? `SPK: ${previewModal.contract?.nomor_spk} | BAST: ${previewModal.contract?.nomor_bast}`
                    : previewModal.kind === 'SPK'
                    ? previewModal.contract?.nomor_spk
                    : previewModal.contract?.nomor_bast}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center p-1 rounded-xl bg-white/10 border border-white/15">
                  {[
                    { id: 'GABUNGAN', label: 'Gabungan SPK + BAST' },
                    { id: 'SPK', label: 'SPK Saja' },
                    { id: 'BAST', label: 'BAST Saja' }
                  ].map(tab => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleSwitchPreviewKind(tab.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
                        previewModal.kind === tab.id
                          ? 'bg-amber-400 text-purple-950 shadow-xs'
                          : 'text-purple-100 hover:bg-white/10'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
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
                      `${previewModal.kind === 'GABUNGAN' ? 'SPK_BAST' : previewModal.kind}_${previewModal.contract?.periode_bulan || ''}_${previewModal.contract?.mitra_nama || 'Mitra'}.doc`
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
