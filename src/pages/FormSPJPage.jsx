import React, { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import {
  FilePlus2,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  UploadCloud,
  FileText,
  Loader2,
  AlertTriangle,
  Save,
  Eye,
  Trash2,
  Filter,
  Users2,
  UserPlus,
  X,
  Search,
  Calendar,
  CalendarPlus,
  Calculator,
  ClipboardCheck,
  Briefcase
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { usePok } from '../context/PokContext';
import { TIM_KERJA_LIST, findAkunConfigByKode, getSyaratDokumenByAkun, getSplitSyaratDokumenByAkun, DOK_PENGADAAN_524114 } from '../lib/seedData';
import { calculateTaxes, calculateHonorPetugasTaxes, REKANAN_TYPE_CATALOG, getDefaultTaxProfileForAkun, getOrderedRekananOptions } from '../lib/taxEngine';
import { documentVault, formatFileSize } from '../lib/documentVault';
import {
  loadMitraList,
  loadSbmConfig,
  isTranslokSpjOrTask,
  isHonorEligibleForSpkBast,
  computeMonthlyHonorByPerson,
  evaluateSbmHonorStatus,
  normalizePeranSbm,
  getTranslokRatePerTrip,
  resolveMitraIdentity,
  formatBebanAnggaranFromPok,
  SATUAN_PEKERJAAN_OPTIONS,
  SATUAN_METADATA_LIST
} from '../lib/mitraData';
import { NAMA_BULAN_SINGKAT } from '../lib/pokRpdData';
import DocumentViewerModal from '../components/common/DocumentViewerModal';
import SearchableMitraSelect from '../components/common/SearchableMitraSelect';
import SearchablePegawaiSelect from '../components/common/SearchablePegawaiSelect';
import SearchableOptionSelect from '../components/common/SearchableOptionSelect';
import PdfMitraImportModal from '../components/common/PdfMitraImportModal';
import { normalizeSatuanPdf } from '../lib/formPermintaanPdfParser';
import { getTransactionYear } from '../lib/fiscalYear';

function parseOutputSegments(acc) {
  const parts = String(acc?.outputKode || '').split('.');
  const kegiatan = acc?.kegiatanKode || parts[0] || '';
  const kro = acc?.kroKode || parts[1] || '';
  const ro = acc?.roKode || parts[2] || '';
  return { kegiatan, kro, ro };
}

export default function FormSPJPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const editTxId = searchParams.get('edit') || '';

  const { currentUser, allTransactions, transactions, addTransaction, updateTransaction, pegawaiList, selectedYear, setSelectedYear } = useAuth();
  const { addNotification } = useNotification();
  const { pokAccounts, getAccountById } = usePok();

  const existingEditTx = useMemo(() => {
    if (!editTxId) return null;
    return transactions.find(t => t.id === editTxId) || null;
  }, [editTxId, transactions]);

  const otherYearEditTx = useMemo(() => {
    if (!editTxId || existingEditTx) return null;
    return allTransactions.find(t => t.id === editTxId) || null;
  }, [editTxId, existingEditTx, allTransactions]);

  const isEditMode = Boolean(existingEditTx);

  const [step, setStep] = useState(1);
  const [formBanner, setFormBanner] = useState(null); // { type: 'error'|'warning'|'success', text }
  const [confirmOverBudgetModal, setConfirmOverBudgetModal] = useState(null); // targetStatus when waiting confirm
  const [editNote, setEditNote] = useState('Perubahan data personil, volume, atau rincian biaya SPJ');

  const mitraMasterList = useMemo(() => loadMitraList(), []);

  // Filter Mandiri Hierarkis RPD (4 Tingkat hingga Detail Terkecil)
  const [filterKegiatan, setFilterKegiatan] = useState('');
  const [filterKro, setFilterKro] = useState('');
  const [filterRo, setFilterRo] = useState('');
  const [filterKomponen, setFilterKomponen] = useState('');
  const [filterSubKomponen, setFilterSubKomponen] = useState('');
  const [filterAkunBelanja, setFilterAkunBelanja] = useState('');
  const [searchDetailQuery, setSearchDetailQuery] = useState('');

  const todayIso = new Date().toISOString().split('T')[0];
  const defaultEndIso = new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0];

  const [formData, setFormData] = useState({
    uraian_kegiatan: '',
    tim_kerja: currentUser?.tim_kerja && currentUser.tim_kerja !== '-' ? currentUser.tim_kerja : 'Sosial',
    pok_account_id: '',
    pok_item_deskripsi: '',
    pok_item_volume: '',
    beban_anggaran: '',
    kode_akun: '521213',
    sub_jenis: 'Honor Petugas Lapangan / Mitra',
    nominal_bruto: 0,
    rekanan_type: 'toko',
    rekanan_nama: '',
    rekanan_npwp: '',
    rekanan_alamat: '',
    penerima_pns_gol: '',
    is_mitra_non_pns: true,
    has_npwp: true,
    is_pkp: true,
    tarif_ppn: '11',
    tanggal_mulai_kegiatan: todayIso,
    tanggal_selesai_kegiatan: defaultEndIso,
    periode_bulan: todayIso.slice(0, 7),
    catatan: '',
    pj_kegiatan_nip:
      currentUser?.role === 'pj_kegiatan'
        ? currentUser?.nip_baru
        : pegawaiList.find(p => p.role === 'pj_kegiatan')?.nip_baru || pegawaiList[0]?.nip_baru || '',
    jenis_peran_petugas: 'PPL', // 'PPL' | 'PML' | 'NON_PETUGAS' (PML & PPL dipisah per SPJ)
    petugas_lapangan: [],
    // Untuk akun Non-Petugas: tetap bisa hitung via Volume x Harga Satuan
    non_petugas_volume: 1,
    non_petugas_satuan: 'Paket',
    non_petugas_harga_satuan: 0
  });

  // Nilai default massal untuk pengisian cepat petugas
  const [bulkVolume, setBulkVolume] = useState(5);
  const [bulkSatuan, setBulkSatuan] = useState('Dokumen');
  const [bulkHargaSatuan, setBulkHargaSatuan] = useState(48000);

  // Selector tambah petugas lapangan cepat
  const [selectedMitraAddId, setSelectedMitraAddId] = useState('');
  const [selectedPegawaiAddNip, setSelectedPegawaiAddNip] = useState('');

  // Uploaded real files metadata keyed by docName
  const [uploadedDocs, setUploadedDocs] = useState({});
  const [previewDoc, setPreviewDoc] = useState(null);

  // Import daftar mitra dari PDF Form Honor / Translok (2 File PDF)
  const [isPdfImportOpen, setIsPdfImportOpen] = useState(false);
  const [allowMultiTanggal, setAllowMultiTanggal] = useState(false);

  const isMultiTanggalMode =
    allowMultiTanggal ||
    /^524/.test(String(formData.kode_akun || '')) ||
    formData.petugas_lapangan.some(p => Boolean(p.tanggal_perjalanan));

  // Sinkronkan tanggal & periode default Form Baru ketika Tahun Anggaran di Topbar diganti
  useEffect(() => {
    if (isEditMode) return;
    const isCurrentCalYear = new Date().getFullYear() === selectedYear;
    const nextStart = isCurrentCalYear ? new Date().toISOString().split('T')[0] : `${selectedYear}-01-15`;
    const nextEnd = isCurrentCalYear ? new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0] : `${selectedYear}-01-29`;
    const nextPeriode = nextStart.slice(0, 7);
    setFormData(prev => {
      if (String(prev.periode_bulan || '').startsWith(`${selectedYear}-`)) return prev;
      return {
        ...prev,
        pok_account_id: '',
        beban_anggaran: '',
        tanggal_mulai_kegiatan: nextStart,
        tanggal_selesai_kegiatan: nextEnd,
        periode_bulan: nextPeriode
      };
    });
  }, [selectedYear, isEditMode]);

  // Pre-fill saat masuk Mode Edit (?edit=<id>)
  useEffect(() => {
    if (!existingEditTx) return;
    const savedPetugas = (existingEditTx.personel_kegiatan?.petugas_lapangan || []).map((p, idx) => {
      const vol = Number(p.volume || 1);
      const hrg = Number(p.harga_satuan || (vol > 0 ? Number(p.nominal_honor || 0) / vol : 0));
      return {
        ...p,
        uid: p.uid || (p.isMitra ? `mitra-${p.mitra_id || idx}` : `peg-${p.nip || idx}`),
        volume: vol,
        satuan: p.satuan || 'Dokumen',
        harga_satuan: hrg,
        nominal_honor: Number(p.nominal_honor != null ? p.nominal_honor : vol * hrg),
        uraian_tugas: p.uraian_tugas || existingEditTx.uraian_kegiatan || ''
      };
    });

    const detectedMode =
      existingEditTx.personel_kegiatan?.jenis_peran_petugas ||
      (savedPetugas.length > 0
        ? normalizePeranSbm(savedPetugas[0].peran_kegiatan, existingEditTx.uraian_kegiatan)
        : (existingEditTx.kategori_belanja === 'Honor' ? 'PPL' : 'NON_PETUGAS'));

    const startIso = existingEditTx.tanggal_mulai_kegiatan || existingEditTx.tanggal_terima || todayIso;

    const savedProfil = existingEditTx.personel_kegiatan?.profil_rekanan || {};
    const defaultTaxEdit = getDefaultTaxProfileForAkun(existingEditTx.kode_akun || '521213', existingEditTx.sub_jenis || '');

    setFormData(prev => ({
      ...prev,
      uraian_kegiatan: existingEditTx.uraian_kegiatan || '',
      tim_kerja: existingEditTx.tim_kerja || prev.tim_kerja,
      pok_account_id: existingEditTx.pok_account_id || '',
      pok_item_deskripsi: existingEditTx.pok_item_deskripsi || existingEditTx.uraian_kegiatan || '',
      beban_anggaran: existingEditTx.beban_anggaran || '',
      kode_akun: existingEditTx.kode_akun || '521213',
      sub_jenis: existingEditTx.sub_jenis || '',
      nominal_bruto: Number(existingEditTx.jumlah_pengeluaran || 0),
      rekanan_type: savedProfil.rekanan_type || defaultTaxEdit.rekanan_type,
      rekanan_nama: savedProfil.rekanan_nama || '',
      rekanan_npwp: savedProfil.rekanan_npwp || '',
      rekanan_alamat: savedProfil.rekanan_alamat || '',
      penerima_pns_gol: savedProfil.penerima_pns_gol || '',
      has_npwp: savedProfil.has_npwp != null ? Boolean(savedProfil.has_npwp) : defaultTaxEdit.has_npwp,
      is_pkp: savedProfil.is_pkp != null ? Boolean(savedProfil.is_pkp) : defaultTaxEdit.is_pkp,
      tarif_ppn: savedProfil.tarif_ppn || defaultTaxEdit.tarif_ppn,
      tanggal_mulai_kegiatan: startIso,
      tanggal_selesai_kegiatan: existingEditTx.tanggal_selesai_kegiatan || startIso,
      periode_bulan: existingEditTx.periode_bulan || startIso.slice(0, 7),
      catatan: existingEditTx.catatan_kekurangan || '',
      pj_kegiatan_nip: existingEditTx.pj_kegiatan_nip || prev.pj_kegiatan_nip,
      jenis_peran_petugas: detectedMode,
      petugas_lapangan: savedPetugas,
      non_petugas_volume: Number(existingEditTx.non_petugas_volume || 1),
      non_petugas_satuan: existingEditTx.non_petugas_satuan || 'Paket',
      non_petugas_harga_satuan: Number(existingEditTx.non_petugas_harga_satuan || existingEditTx.jumlah_pengeluaran || 0)
    }));

    setUploadedDocs(existingEditTx.uploaded_docs || {});
  }, [existingEditTx]);

  // Memperkaya list akun POK dengan segmen terparsed
  const enrichedPokAccounts = useMemo(() => {
    return pokAccounts.map(acc => {
      const seg = parseOutputSegments(acc);
      return { ...acc, _seg: seg };
    });
  }, [pokAccounts]);

  const kegiatanOptions = useMemo(() => {
    const map = new Map();
    enrichedPokAccounts.forEach(a => {
      if (a._seg.kegiatan && !map.has(a._seg.kegiatan)) {
        map.set(a._seg.kegiatan, a.kegiatanNama || `Kegiatan ${a._seg.kegiatan}`);
      }
    });
    return Array.from(map.entries()).map(([kode, nama]) => ({ kode, nama })).sort((a, b) => a.kode.localeCompare(b.kode));
  }, [enrichedPokAccounts]);

  const kroOptions = useMemo(() => {
    const set = new Set();
    enrichedPokAccounts.forEach(a => {
      if (filterKegiatan && a._seg.kegiatan !== filterKegiatan) return;
      if (a._seg.kro) set.add(a._seg.kro);
    });
    return Array.from(set).sort();
  }, [enrichedPokAccounts, filterKegiatan]);

  const roOptions = useMemo(() => {
    const map = new Map();
    enrichedPokAccounts.forEach(a => {
      if (filterKegiatan && a._seg.kegiatan !== filterKegiatan) return;
      if (filterKro && a._seg.kro !== filterKro) return;
      if (a._seg.ro && !map.has(a._seg.ro)) {
        map.set(a._seg.ro, a.outputNama || `RO ${a._seg.ro}`);
      }
    });
    return Array.from(map.entries()).map(([kode, nama]) => ({ kode, nama })).sort((a, b) => a.kode.localeCompare(b.kode));
  }, [enrichedPokAccounts, filterKegiatan, filterKro]);

  const komponenOptions = useMemo(() => {
    const map = new Map();
    enrichedPokAccounts.forEach(a => {
      if (filterKegiatan && a._seg.kegiatan !== filterKegiatan) return;
      if (filterKro && a._seg.kro !== filterKro) return;
      if (filterRo && a._seg.ro !== filterRo) return;
      if (a.komponenKode && !map.has(a.komponenKode)) {
        map.set(a.komponenKode, a.komponenNama || a.komponenKode);
      }
    });
    return Array.from(map.entries()).map(([kode, nama]) => ({ kode, nama })).sort((a, b) => a.kode.localeCompare(b.kode));
  }, [enrichedPokAccounts, filterKegiatan, filterKro, filterRo]);

  const subKomponenOptions = useMemo(() => {
    const map = new Map();
    enrichedPokAccounts.forEach(a => {
      if (filterKegiatan && a._seg.kegiatan !== filterKegiatan) return;
      if (filterKro && a._seg.kro !== filterKro) return;
      if (filterRo && a._seg.ro !== filterRo) return;
      if (filterKomponen && a.komponenKode !== filterKomponen) return;
      const skKode = a.subKomponenKode || 'A';
      if (!map.has(skKode)) {
        map.set(skKode, a.subKomponen || skKode);
      }
    });
    return Array.from(map.entries()).map(([kode, nama]) => ({ kode, nama })).sort((a, b) => a.kode.localeCompare(b.kode));
  }, [enrichedPokAccounts, filterKegiatan, filterKro, filterRo, filterKomponen]);

  const akunBelanjaOptions = useMemo(() => {
    const map = new Map();
    enrichedPokAccounts.forEach(a => {
      if (filterKegiatan && a._seg.kegiatan !== filterKegiatan) return;
      if (filterKro && a._seg.kro !== filterKro) return;
      if (filterRo && a._seg.ro !== filterRo) return;
      if (filterKomponen && a.komponenKode !== filterKomponen) return;
      if (filterSubKomponen && (a.subKomponenKode || 'A') !== filterSubKomponen) return;
      if (a.kodeAkun && !map.has(a.kodeAkun)) {
        map.set(a.kodeAkun, a.namaAkun || a.kodeAkun);
      }
    });
    return Array.from(map.entries()).map(([kode, nama]) => ({ kode, nama })).sort((a, b) => a.kode.localeCompare(b.kode));
  }, [enrichedPokAccounts, filterKegiatan, filterKro, filterRo, filterKomponen, filterSubKomponen]);

  const filteredPokAccounts = useMemo(() => {
    return enrichedPokAccounts.filter(a => {
      if (filterKegiatan && a._seg.kegiatan !== filterKegiatan) return false;
      if (filterKro && a._seg.kro !== filterKro) return false;
      if (filterRo && a._seg.ro !== filterRo) return false;
      if (filterKomponen && a.komponenKode !== filterKomponen) return false;
      if (filterSubKomponen && (a.subKomponenKode || 'A') !== filterSubKomponen) return false;
      if (filterAkunBelanja && a.kodeAkun !== filterAkunBelanja) return false;
      if (searchDetailQuery.trim()) {
        const q = searchDetailQuery.toLowerCase();
        const matchItem = a.items?.some(it => it.deskripsi?.toLowerCase().includes(q));
        return (
          a.outputKode?.toLowerCase().includes(q) ||
          a.outputNama?.toLowerCase().includes(q) ||
          a.kodeAkun?.toLowerCase().includes(q) ||
          a.namaAkun?.toLowerCase().includes(q) ||
          a.komponenNama?.toLowerCase().includes(q) ||
          matchItem
        );
      }
      return true;
    });
  }, [
    enrichedPokAccounts,
    filterKegiatan,
    filterKro,
    filterRo,
    filterKomponen,
    filterSubKomponen,
    filterAkunBelanja,
    searchDetailQuery
  ]);

  const selectedPok = useMemo(() => {
    return getAccountById(formData.pok_account_id) || null;
  }, [formData.pok_account_id, getAccountById]);

  const currentAccount = useMemo(() => {
    return findAkunConfigByKode(formData.kode_akun) || {
      kode: formData.kode_akun,
      nama: selectedPok?.namaAkun || 'Belanja Operasional / Anggaran SAKTI',
      kategori: formData.kode_akun?.startsWith('524') ? 'Transport' : formData.kode_akun?.startsWith('5212') ? 'Honor' : 'Pengadaan',
      subJenis: [],
      syarat: getSyaratDokumenByAkun(formData.kode_akun, formData.sub_jenis)
    };
  }, [formData.kode_akun, formData.sub_jenis, selectedPok]);

  const splitSyarat = useMemo(() => {
    return getSplitSyaratDokumenByAkun(formData.kode_akun, formData.sub_jenis);
  }, [formData.kode_akun, formData.sub_jenis]);

  const activeSyaratList = splitSyarat.initialDocs;
  const archiveSyaratList = splitSyarat.archiveDocs;

  // Deteksi akun Translok vs Honor & Peringatan SBM Bulanan per Orang (khusus Honor tanpa Translok)
  const isCurrentTranslok = isTranslokSpjOrTask({
    kode_akun: formData.kode_akun,
    kategori_belanja: currentAccount?.kategori,
    sub_jenis: formData.sub_jenis
  });
  const isCurrentHonor = isHonorEligibleForSpkBast({
    kode_akun: formData.kode_akun,
    kategori_belanja: currentAccount?.kategori,
    sub_jenis: formData.sub_jenis
  });
  const sbmConfig = useMemo(() => loadSbmConfig(), []);
  const maxTranslokPerKali = Number(sbmConfig?.maks_translok_per_kali || 170000);
  const monthlyHonorByPerson = useMemo(
    () =>
      computeMonthlyHonorByPerson({
        transactions,
        periodeBulan: formData.periode_bulan,
        excludeTxId: existingEditTx?.id || null,
        mitraMaster: mitraMasterList
      }),
    [transactions, formData.periode_bulan, existingEditTx?.id, mitraMasterList]
  );

  const sbmWarnings = useMemo(() => {
    const perUidMap = new Map();
    const exceededList = [];
    const overTranslokUids = new Set();
    const overTranslokList = [];

    if (formData.jenis_peran_petugas === 'NON_PETUGAS') {
      return { perUidMap, exceededList, overTranslokUids, overTranslokList };
    }

    // 1. Cek batas maksimal Translok per 1 kali perjalanan (Rp 170.000)
    if (isCurrentTranslok) {
      formData.petugas_lapangan.forEach((p) => {
        const ratePerTrip = getTranslokRatePerTrip(p);
        if (ratePerTrip > maxTranslokPerKali) {
          overTranslokUids.add(p.uid);
          overTranslokList.push({
            uid: p.uid,
            nama: p.nama,
            tanggal: p.tanggal_perjalanan || '-',
            ratePerTrip,
            excess: ratePerTrip - maxTranslokPerKali
          });
        }
      });
      return { perUidMap, exceededList, overTranslokUids, overTranslokList };
    }

    // 2. Cek batas SBM Honorarium bulanan per orang (PPL/PML Rp 3.481.000; Pengolahan Rp 3.220.000)
    if (!isCurrentHonor) {
      return { perUidMap, exceededList, overTranslokUids, overTranslokList };
    }

    const groupedCurrent = new Map();
    formData.petugas_lapangan.forEach((p) => {
      const personKey = p.isMitra
        ? resolveMitraIdentity(p, mitraMasterList).personKey
        : `peg:${String(p.nip || p.nama || '').trim().toLowerCase()}`;
      const curHonor = Number(
        p.nominal_honor != null
          ? p.nominal_honor
          : Number(p.volume || 0) * Number(p.harga_satuan || 0)
      );
      const peranNorm = normalizePeranSbm(
        p.peran_kegiatan || formData.jenis_peran_petugas,
        p.uraian_tugas || formData.uraian_kegiatan
      );
      const entry = groupedCurrent.get(personKey) || {
        personKey,
        nama: p.nama,
        currentTotal: 0,
        curPpl: 0,
        curPml: 0,
        curPengolahan: 0,
        uids: []
      };
      entry.currentTotal += curHonor;
      if (peranNorm === 'PENGOLAHAN') entry.curPengolahan += curHonor;
      else if (peranNorm === 'PML') entry.curPml += curHonor;
      else entry.curPpl += curHonor;
      entry.uids.push(p.uid);
      groupedCurrent.set(personKey, entry);
    });

    groupedCurrent.forEach((entry) => {
      const prev = monthlyHonorByPerson.get(entry.personKey);
      const status = evaluateSbmHonorStatus(
        {
          totalPpl: (prev?.totalPpl || 0) + entry.curPpl,
          totalPml: (prev?.totalPml || 0) + entry.curPml,
          totalPengolahan: (prev?.totalPengolahan || 0) + entry.curPengolahan
        },
        sbmConfig
      );
      const info = { ...status, otherHonor: prev?.total || 0, currentTotal: entry.currentTotal };
      entry.uids.forEach((uid) => perUidMap.set(uid, info));
      if (status.isOver) {
        exceededList.push({ ...entry, ...info });
      }
    });

    return { perUidMap, exceededList, overTranslokUids, overTranslokList };
  }, [
    isCurrentTranslok,
    isCurrentHonor,
    formData.jenis_peran_petugas,
    formData.petugas_lapangan,
    formData.uraian_kegiatan,
    sbmConfig,
    maxTranslokPerKali,
    mitraMasterList,
    monthlyHonorByPerson
  ]);

  // Total otomatis berbasis Volume x Harga Satuan petugas (atau volume non-petugas)
  const totalEstimasiPetugas = useMemo(() => {
    if (formData.jenis_peran_petugas === 'NON_PETUGAS') {
      return Number(formData.non_petugas_volume || 0) * Number(formData.non_petugas_harga_satuan || 0);
    }
    return formData.petugas_lapangan.reduce(
      (sum, p) => sum + Number(p.nominal_honor != null ? p.nominal_honor : (Number(p.volume || 0) * Number(p.harga_satuan || 0))),
      0
    );
  }, [formData.jenis_peran_petugas, formData.petugas_lapangan, formData.non_petugas_volume, formData.non_petugas_harga_satuan]);

  // Nominal bruto efektif selalu mengikuti kalkulasi volume bila ada baris petugas / mode non-petugas > 0
  const effectiveBruto = useMemo(() => {
    if (formData.jenis_peran_petugas !== 'NON_PETUGAS' && formData.petugas_lapangan.length > 0) {
      return totalEstimasiPetugas;
    }
    if (formData.jenis_peran_petugas === 'NON_PETUGAS' && totalEstimasiPetugas > 0) {
      return totalEstimasiPetugas;
    }
    return Number(formData.nominal_bruto || 0);
  }, [formData.jenis_peran_petugas, formData.petugas_lapangan.length, totalEstimasiPetugas, formData.nominal_bruto]);

  const isOverBudget = selectedPok ? effectiveBruto > selectedPok.sisaSetelahKomitmen : false;

  const taxResult = useMemo(() => {
    if (
      currentAccount.kategori === 'Honor' &&
      formData.jenis_peran_petugas !== 'NON_PETUGAS' &&
      formData.petugas_lapangan.length > 0
    ) {
      return calculateHonorPetugasTaxes({
        petugasList: formData.petugas_lapangan,
        pegawaiList,
        mitraList: mitraMasterList,
        periodeBulan: formData.periode_bulan,
        existingTransactions: transactions,
        excludeTxId: existingEditTx?.id || '',
        defaultHasNPWP: formData.has_npwp,
        overridePnsGol: formData.penerima_pns_gol || ''
      });
    }

    return calculateTaxes({
      kodeAkun: formData.kode_akun,
      kategori: currentAccount.kategori,
      nominal: effectiveBruto,
      isPKP: formData.is_pkp,
      rekananType: formData.rekanan_type,
      penerimaPnsGol: formData.penerima_pns_gol || null,
      isMitraNonPns: !formData.penerima_pns_gol,
      hasNPWP: formData.has_npwp,
      tarifPpnKhusus: formData.tarif_ppn
    });
  }, [
    currentAccount.kategori,
    formData.jenis_peran_petugas,
    formData.petugas_lapangan,
    formData.periode_bulan,
    formData.has_npwp,
    formData.penerima_pns_gol,
    formData.kode_akun,
    formData.is_pkp,
    formData.rekanan_type,
    formData.tarif_ppn,
    effectiveBruto,
    pegawaiList,
    mitraMasterList,
    transactions,
    existingEditTx
  ]);

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => {
      const updated = {
        ...prev,
        [name]: type === 'checkbox' ? checked : value
      };
      if (name === 'tanggal_mulai_kegiatan' && value && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
        updated.periode_bulan = value.slice(0, 7);
      }
      if (name === 'kode_akun' || name === 'sub_jenis') {
        const nextKode = name === 'kode_akun' ? value : updated.kode_akun;
        const nextSub = name === 'sub_jenis' ? value : updated.sub_jenis;
        const prof = getDefaultTaxProfileForAkun(nextKode, nextSub);
        updated.rekanan_type = prof.rekanan_type;
        updated.is_pkp = prof.is_pkp;
        updated.has_npwp = prof.has_npwp;
        updated.tarif_ppn = prof.tarif_ppn;
      }
      return updated;
    });
    if (name === 'kode_akun' && /^524/.test(String(value || ''))) {
      setBulkVolume(1);
    }
  };

  // Ubah pemisahan PML / PPL -> semua petugas yang sudah ditambahkan mengikuti peran SPJ tersebut
  const handleSelectRoleMode = (roleMode) => {
    setFormData(prev => ({
      ...prev,
      jenis_peran_petugas: roleMode,
      petugas_lapangan: roleMode === 'NON_PETUGAS'
        ? []
        : prev.petugas_lapangan.map(p => ({ ...p, peran_kegiatan: roleMode }))
    }));
  };

  // Memilih item detail terkecil dari Daftar RPD
  const handleSelectRpdItem = (acc, itemDetail = null) => {
    const matchingMak = findAkunConfigByKode(acc.kodeAkun);
    const detailDesk = itemDetail?.deskripsi || acc.items?.[0]?.deskripsi || acc.namaAkun;
    const textHint = `${acc.namaAkun || ''} ${acc.outputNama || ''} ${detailDesk || ''}`.toLowerCase();
    let defaultSubJenis = matchingMak?.subJenis?.[0] || '';

    if (matchingMak?.subJenis?.length > 1) {
      if (String(acc.kodeAkun || '').startsWith('51')) {
        if (acc.kodeAkun === '511129' || textHint.includes('makan')) defaultSubJenis = 'Uang Makan';
        else if (acc.kodeAkun === '512211' || textHint.includes('lembur')) defaultSubJenis = 'Lembur';
        else if (acc.kodeAkun?.startsWith('5116') || textHint.includes('tunjangan kinerja')) defaultSubJenis = 'TK';
        else defaultSubJenis = 'Gaji';
      } else if (acc.kodeAkun === '521211') {
        if (textHint.includes('konsumsi') || textHint.includes('makan') || textHint.includes('snack') || textHint.includes('rapat')) defaultSubJenis = 'Konsumsi';
        else if (textHint.includes('paket data') || textHint.includes('pulsa') || textHint.includes('kuota')) defaultSubJenis = 'Paket Data';
        else if (textHint.includes('atk') || textHint.includes('perlengkapan')) defaultSubJenis = 'ATK/ Perlengkapan';
        else defaultSubJenis = 'Cetak';
      } else if (acc.kodeAkun === '521213') {
        if (textHint.includes('narsum') || textHint.includes('narasumber') || textHint.includes('moderator')) defaultSubJenis = 'Honor Narsum/ Moderator';
        else if (textHint.includes('pengajar') || textHint.includes('instruktur')) defaultSubJenis = 'Honor Pengajar';
        else if (textHint.includes('pokja') || textHint.includes('tim') || textHint.includes('panitia')) defaultSubJenis = 'Honor Pokja';
        else if (textHint.includes('satker') || textHint.includes('pengelola keuangan')) defaultSubJenis = 'Honor Opr Satker';
        else defaultSubJenis = 'Honor Petugas';
      } else if (acc.kodeAkun === '521219') {
        defaultSubJenis = textHint.includes('asuransi') || textHint.includes('bpjs') ? 'Asuransi' : 'Pengiriman';
      } else if (acc.kodeAkun === '524113') {
        defaultSubJenis = textHint.includes('lebih dari 8') || textHint.includes('> 8') ? '> 8 Jam' : '≤ 8 Jam';
      } else if (acc.kodeAkun === '524114' || acc.kodeAkun === '524119') {
        const mode = textHint.includes('perjadin') || textHint.includes('transport') || textHint.includes('peserta') ? 'Perjadin' : 'Hotel';
        const tipe = textHint.includes('halfday') ? 'Paket Halfday Meeting' : textHint.includes('fullday') ? 'Paket Fullday Meeting' : 'Paket Fullboard Meeting';
        defaultSubJenis = `${tipe} (${mode})`;
      }
    }

    const bebanStr = formatBebanAnggaranFromPok(acc);
    const volDefault = Number(itemDetail?.volume || 1);
    const hrgDefault = itemDetail?.hargaSatuan
      ? Number(itemDetail.hargaSatuan)
      : volDefault > 0 && itemDetail?.jumlah
      ? Math.round(Number(itemDetail.jumlah) / volDefault)
      : Number(acc.sisaSetelahKomitmen || acc.pagu || 0);

    const autoRoleMode =
      acc.kodeAkun === '521213' || acc.kodeAkun === '521219' || /honor|petugas|pencacah|pengawas/i.test(detailDesk)
        ? (/pengawas|pml|pemeriksa/i.test(detailDesk) ? 'PML' : 'PPL')
        : formData.jenis_peran_petugas;

    const isTransportAkun =
      /^524/.test(String(acc.kodeAkun || '')) ||
      /translok|transport|perjadin|perjalanan\s*dinas/i.test(textHint);

    if (isTransportAkun) {
      setBulkVolume(1);
    }
    if (itemDetail?.hargaSatuan) {
      setBulkHargaSatuan(Number(itemDetail.hargaSatuan));
    }
    if (itemDetail?.satuan) {
      const normalizedSat = normalizeSatuanPdf(itemDetail.satuan);
      setBulkSatuan(isTransportAkun && /^O-?K$/i.test(normalizedSat) ? 'O-H' : normalizedSat);
    } else if (isTransportAkun) {
      setBulkSatuan('O-H');
    }

    const defaultTax = getDefaultTaxProfileForAkun(acc.kodeAkun, defaultSubJenis, matchingMak?.kategori || '');

    setFormData(prev => ({
      ...prev,
      pok_account_id: acc.id,
      pok_item_deskripsi: detailDesk,
      pok_item_volume: itemDetail ? `${itemDetail.volume} ${itemDetail.satuan}` : '',
      beban_anggaran: bebanStr,
      kode_akun: acc.kodeAkun,
      sub_jenis: defaultSubJenis,
      tim_kerja: acc.timKerja || prev.tim_kerja,
      uraian_kegiatan: `${acc.outputNama} — ${detailDesk}`,
      jenis_peran_petugas: autoRoleMode,
      rekanan_type: defaultTax.rekanan_type,
      is_pkp: defaultTax.is_pkp,
      has_npwp: defaultTax.has_npwp,
      tarif_ppn: defaultTax.tarif_ppn,
      penerima_pns_gol: '',
      non_petugas_volume: volDefault,
      non_petugas_satuan: itemDetail?.satuan || 'Paket',
      non_petugas_harga_satuan: hrgDefault,
      nominal_bruto: itemDetail?.jumlah ? Number(itemDetail.jumlah) : prev.nominal_bruto
    }));
    setFormBanner(null);
  };

  // Tambah Petugas Lapangan dari Database Mitra Statistik
  const handleAddMitraPetugas = () => {
    if (!selectedMitraAddId) return;
    const m = mitraMasterList.find(x => x.id === selectedMitraAddId);
    if (!m) return;
    const baseUid = `mitra-${m.id}`;
    if (!isMultiTanggalMode && formData.petugas_lapangan.some(p => p.uid === baseUid)) {
      setFormBanner({
        type: 'warning',
        text: `Mitra "${m.nama}" sudah ada di daftar petugas SPJ ini. Aktifkan "Input Per Tanggal / Multi-Perjalanan" atau klik tombol + Tgl pada barisnya untuk menambah tanggal perjalanan lain.`
      });
      return;
    }

    const uid = formData.petugas_lapangan.some(p => p.uid === baseUid)
      ? `${baseUid}-${Date.now()}-${formData.petugas_lapangan.length}`
      : baseUid;

    const peranAktif = ['PML', 'PENGOLAHAN'].includes(formData.jenis_peran_petugas) ? formData.jenis_peran_petugas : 'PPL';
    const vol = Number(bulkVolume || 1);
    const hrg = Number(bulkHargaSatuan || 48000);
    const prefix = peranAktif === 'PML' ? 'Pemeriksaan Lapangan' : peranAktif === 'PENGOLAHAN' ? 'Pengolahan Data' : 'Pencacahan';
    const baseUraian = formData.uraian_kegiatan || formData.pok_item_deskripsi || 'Kegiatan Statistik BPS Sambas';

    setFormData(prev => ({
      ...prev,
      petugas_lapangan: [
        ...prev.petugas_lapangan,
        {
          uid,
          isMitra: true,
          tipe_petugas: 'Mitra',
          mitra_id: m.id,
          sobat_id: m.sobat_id,
          nama: m.nama,
          kecamatan: m.kecamatan,
          tanggal_perjalanan: isMultiTanggalMode ? (formData.tanggal_mulai_kegiatan || todayIso) : '',
          peran_kegiatan: peranAktif,
          uraian_tugas: /^(Pencacahan|Pemeriksaan)/i.test(baseUraian) ? baseUraian : `${prefix} ${baseUraian}`,
          volume: vol,
          satuan: bulkSatuan || 'Dokumen',
          harga_satuan: hrg,
          nominal_honor: vol * hrg,
          target_volume: `${vol} ${bulkSatuan || 'Dokumen'}`
        }
      ]
    }));
    setSelectedMitraAddId('');
    setFormBanner(null);
  };

  // Tambah Petugas Lapangan dari Pegawai Organik BPS
  const handleAddPegawaiPetugas = () => {
    if (!selectedPegawaiAddNip) return;
    const p = pegawaiList.find(x => x.nip_baru === selectedPegawaiAddNip);
    if (!p) return;
    const baseUid = `peg-${p.nip_baru}`;
    if (!isMultiTanggalMode && formData.petugas_lapangan.some(x => x.uid === baseUid)) {
      setFormBanner({
        type: 'warning',
        text: `Pegawai "${p.nama}" sudah ada di daftar petugas SPJ ini. Aktifkan "Input Per Tanggal / Multi-Perjalanan" atau klik tombol + Tgl pada barisnya untuk menambah tanggal lain.`
      });
      return;
    }

    const uid = formData.petugas_lapangan.some(x => x.uid === baseUid)
      ? `${baseUid}-${Date.now()}-${formData.petugas_lapangan.length}`
      : baseUid;

    const peranAktif = ['PML', 'PENGOLAHAN'].includes(formData.jenis_peran_petugas) ? formData.jenis_peran_petugas : 'PPL';
    const vol = Number(bulkVolume || 1);
    const hrg = Number(bulkHargaSatuan || 0);
    const baseUraian = formData.uraian_kegiatan || formData.pok_item_deskripsi || 'Kegiatan Statistik BPS Sambas';

    setFormData(prev => ({
      ...prev,
      petugas_lapangan: [
        ...prev.petugas_lapangan,
        {
          uid,
          isMitra: false,
          tipe_petugas: 'Organik BPS',
          nip: p.nip_baru,
          nama: p.nama,
          pangkat_golongan: p.pangkat_golongan || '',
          status_pegawai: p.status_pegawai || 'PNS',
          kecamatan: 'BPS Kab. Sambas',
          tanggal_perjalanan: isMultiTanggalMode ? (formData.tanggal_mulai_kegiatan || todayIso) : '',
          peran_kegiatan: peranAktif,
          uraian_tugas: baseUraian,
          volume: vol,
          satuan: bulkSatuan || 'Dokumen',
          harga_satuan: hrg,
          nominal_honor: vol * hrg,
          target_volume: `${vol} ${bulkSatuan || 'Dokumen'}`
        }
      ]
    }));
    setSelectedPegawaiAddNip('');
    setFormBanner(null);
  };

  // Gandakan baris petugas untuk menambah perjalanan di tanggal/tarif berbeda
  const handleDuplicatePetugasTanggal = (sourceRow) => {
    const newUid = `${sourceRow.isMitra ? `mitra-${sourceRow.mitra_id}` : `peg-${sourceRow.nip}`}-${Date.now()}-${formData.petugas_lapangan.length}`;
    setAllowMultiTanggal(true);
    setFormData(prev => {
      const idx = prev.petugas_lapangan.findIndex(x => x.uid === sourceRow.uid);
      const clone = {
        ...sourceRow,
        uid: newUid,
        tanggal_perjalanan: sourceRow.tanggal_perjalanan || prev.tanggal_mulai_kegiatan || todayIso,
        volume: 1,
        nominal_honor: Number(sourceRow.harga_satuan || sourceRow.nominal_honor || 0),
        target_volume: `1 ${sourceRow.satuan || 'O-H'}`
      };
      const next = [...prev.petugas_lapangan];
      next.splice(idx >= 0 ? idx + 1 : next.length, 0, clone);
      return { ...prev, petugas_lapangan: next };
    });
  };

  const handleRemovePetugas = (uid) => {
    setFormData(prev => ({
      ...prev,
      petugas_lapangan: prev.petugas_lapangan.filter(p => p.uid !== uid)
    }));
  };

  const handleUpdatePetugasField = (uid, field, value) => {
    setFormData(prev => ({
      ...prev,
      petugas_lapangan: prev.petugas_lapangan.map(p => {
        if (p.uid !== uid) return p;
        const updated = { ...p, [field]: value };
        const vol = Number(updated.volume || 0);
        if (field === 'nominal_honor') {
          const directSub = Math.max(0, Number(value || 0));
          updated.nominal_honor = directSub;
          updated.harga_satuan = vol > 0 ? Math.round(directSub / vol) : directSub;
        } else if (field === 'volume' || field === 'harga_satuan' || field === 'satuan') {
          const hrg = Number(updated.harga_satuan || 0);
          updated.nominal_honor = vol * hrg;
          updated.target_volume = `${vol} ${updated.satuan || 'Dokumen'}`;
        }
        return updated;
      })
    }));
  };

  const handleApplyBulkToAllPetugas = () => {
    const vol = Number(bulkVolume || 0);
    const hrg = Number(bulkHargaSatuan || 0);
    const sat = bulkSatuan || 'Dokumen';
    setFormData(prev => ({
      ...prev,
      petugas_lapangan: prev.petugas_lapangan.map(p => ({
        ...p,
        volume: vol,
        satuan: sat,
        harga_satuan: hrg,
        nominal_honor: vol * hrg,
        target_volume: `${vol} ${sat}`
      }))
    }));
    setFormBanner({ type: 'success', text: `Berhasil menerapkan ${vol} ${sat} × Rp ${hrg.toLocaleString('id-ID')} ke seluruh ${formData.petugas_lapangan.length} petugas.` });
  };

  // Terapkan peserta hasil parsing PDF ke daftar petugas_lapangan SPJ
  const handleConfirmPdfImport = (selectedRows, metadata, mode = 'append') => {
    const defaultPeran = ['PML', 'PENGOLAHAN'].includes(formData.jenis_peran_petugas) ? formData.jenis_peran_petugas : 'PPL';
    const baseUraian =
      metadata?.itemKegiatan ||
      formData.uraian_kegiatan ||
      formData.pok_item_deskripsi ||
      'Kegiatan Statistik BPS Sambas';

    const isPerTripImport =
      metadata?.formType === 'TRANSLOK' && (metadata?.translokGranularity || 'per_trip') === 'per_trip';

    const mappedItems = selectedRows.map((r, idx) => {
      const peranAktif = r.peran || defaultPeran;
      const prefix = peranAktif === 'PML' ? 'Pemeriksaan Lapangan' : peranAktif === 'PENGOLAHAN' ? 'Pengolahan Data' : 'Pencacahan';
      const vol = Number(r.volume || 1);
      const hrg = Number(r.harga_satuan || 0);
      const subtotal = Number(r.jumlah != null ? r.jumlah : vol * hrg);
      const sat = r.satuan || 'Dokumen';
      const defaultUraianTugas = /^(Pencacahan|Pemeriksaan)/i.test(baseUraian)
        ? baseUraian
        : `${prefix} ${baseUraian}`;

      const common = {
        peran_kegiatan: peranAktif,
        uraian_tugas: r.customUraian || defaultUraianTugas,
        tanggal_perjalanan: r.tanggalMulai || '',
        tanggal_perjalanan_selesai: r.tanggalSelesai || r.tanggalMulai || '',
        tujuan_perjalanan: r.tujuanKecamatan || '',
        no_rekening: r.no_rekening || '',
        rekening_atas_nama: r.rekening_atas_nama || '',
        volume: vol,
        satuan: sat,
        harga_satuan: hrg,
        nominal_honor: subtotal,
        target_volume: `${vol} ${sat}`
      };

      const suffix = isPerTripImport ? `-${r.tanggalMulai || 'tgl'}-${idx}-${Date.now()}` : '';

      if (r.matchedType === 'pegawai' && r.matchedPegawai) {
        const p = r.matchedPegawai;
        return {
          uid: `peg-${p.nip_baru}${suffix}`,
          isMitra: false,
          tipe_petugas: 'Organik BPS',
          nip: p.nip_baru,
          nama: p.nama,
          pangkat_golongan: p.pangkat_golongan || '',
          status_pegawai: p.status_pegawai || 'PNS',
          kecamatan: 'BPS Kab. Sambas',
          ...common
        };
      }

      if (r.matchedType === 'mitra' && r.matchedMitra) {
        const m = r.matchedMitra;
        return {
          uid: `mitra-${m.id}${suffix}`,
          isMitra: true,
          tipe_petugas: 'Mitra',
          mitra_id: m.id,
          sobat_id: m.sobat_id,
          nama: m.nama,
          kecamatan: m.kecamatan,
          ...common
        };
      }

      return {
        uid: `mitra-pdf-${r.pdfNip || r.no}${suffix}`,
        isMitra: true,
        tipe_petugas: 'Mitra',
        mitra_id: r.pdfNip || '',
        sobat_id: r.pdfNip || '',
        nama: r.pdfNama,
        kecamatan: '-',
        ...common
      };
    });

    if (isPerTripImport) {
      setAllowMultiTanggal(true);
    }

    const existingUids = new Set(formData.petugas_lapangan.map(p => p.uid));
    const skippedCount = mode === 'replace' ? 0 : mappedItems.filter(it => existingUids.has(it.uid)).length;
    const addedCount = mode === 'replace' ? mappedItems.length : mappedItems.length - skippedCount;

    setFormData(prev => {
      if (mode === 'replace') {
        return { ...prev, petugas_lapangan: mappedItems };
      }
      const prevSet = new Set(prev.petugas_lapangan.map(p => p.uid));
      const newOnes = mappedItems.filter(it => !prevSet.has(it.uid));
      return {
        ...prev,
        petugas_lapangan: [...prev.petugas_lapangan, ...newOnes]
      };
    });

    setIsPdfImportOpen(false);
    setFormBanner({
      type: 'success',
      text:
        mode === 'replace'
          ? `Berhasil mengganti daftar petugas dengan ${mappedItems.length} orang dari PDF (${metadata?.formType || 'BOS'}).`
          : `Berhasil mengimpor ${addedCount} petugas dari PDF (${metadata?.formType || 'BOS'})${
              skippedCount > 0 ? ` (${skippedCount} orang dilewati karena sudah ada di SPJ)` : ''
            }.`
    });
  };

  // Unggah file asli ke IndexedDB Document Vault
  const handleRealFileUpload = async (docName, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 25 * 1024 * 1024) {
      setFormBanner({ type: 'error', text: 'Ukuran file maksimal 25 MB per dokumen.' });
      return;
    }

    const fileId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    try {
      const savedRec = await documentVault.saveFile(fileId, file);
      setUploadedDocs(prev => ({
        ...prev,
        [docName]: {
          docName,
          fileId,
          storagePath: savedRec?.storagePath || '',
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
          uploadedAt: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
        }
      }));
    } catch (err) {
      setFormBanner({ type: 'error', text: 'Gagal menyimpan berkas dokumen: ' + err.message });
    }
  };

  const handleRemoveUploadedFile = async (docName) => {
    const existing = uploadedDocs[docName];
    if (existing?.fileId) {
      await documentVault.deleteFile(existing.fileId, existing.storagePath);
    }
    setUploadedDocs(prev => {
      const next = { ...prev };
      delete next[docName];
      return next;
    });
  };

  const validateStep1 = () => {
    if (!formData.pok_account_id && !(isEditMode && formData.kode_akun && formData.uraian_kegiatan)) {
      setFormBanner({ type: 'error', text: 'Silakan klik "Pilih Item RPD" pada daftar RPD hierarkis terlebih dahulu.' });
      return false;
    }
    if (!formData.pj_kegiatan_nip) {
      setFormBanner({ type: 'error', text: 'Silakan pilih Penanggung Jawab (PJ) Kegiatan terlebih dahulu.' });
      return false;
    }
    if (formData.jenis_peran_petugas !== 'NON_PETUGAS' && formData.petugas_lapangan.length === 0) {
      setFormBanner({
        type: 'warning',
        text: `Tambahkan minimal 1 petugas (${formData.jenis_peran_petugas}) dari Mitra Statistik atau Pegawai Organik BPS agar masuk Kalender & SPK/BAST, atau pilih mode Non-Petugas bila belanja barang/operasional.`
      });
      return false;
    }
    setFormBanner(null);
    return true;
  };

  const executeSaveOrSubmit = (targetStatus = 'Di PPK') => {
    const pj = pegawaiList.find(p => p.nip_baru === formData.pj_kegiatan_nip) || currentUser;
    const isDirectDraft = targetStatus === 'Draft';
    const uploadedCount = Object.keys(uploadedDocs).length;
    const totalSyarat = activeSyaratList.length;
    const peranLabel = formData.jenis_peran_petugas;

    const firstPml = peranLabel === 'PML' && formData.petugas_lapangan.length > 0
      ? formData.petugas_lapangan.map(p => p.nama).join(', ')
      : pj?.nama || currentUser?.nama;

    const txPayload = {
      // Nomor SPM SAKTI TIDAK di-generate acak; hanya diisi oleh PPSPM saat menyetujui SPM
      no_pengajuan: existingEditTx?.no_pengajuan || `SPJ-${Date.now().toString().slice(-5)}`,
      no_spm_spp: existingEditTx?.no_spm_spp || '',
      pok_account_id: formData.pok_account_id || null,
      pok_output_nama: selectedPok?.outputNama || existingEditTx?.pok_output_nama || '',
      pok_item_deskripsi: formData.pok_item_deskripsi || '',
      beban_anggaran: formData.beban_anggaran || formatBebanAnggaranFromPok(selectedPok),
      pok_hierarchy: selectedPok
        ? {
            kegiatanKode: selectedPok.kegiatanKode,
            kroKode: parseOutputSegments(selectedPok).kro,
            roKode: parseOutputSegments(selectedPok).ro,
            komponenKode: selectedPok.komponenKode,
            subKomponenKode: selectedPok.subKomponenKode,
            kodeAkun: selectedPok.kodeAkun
          }
        : existingEditTx?.pok_hierarchy || null,
      kategori_belanja: currentAccount.kategori,
      kode_akun: formData.kode_akun,
      sub_jenis: formData.sub_jenis || '',
      uraian_kegiatan: formData.uraian_kegiatan.trim() || (selectedPok ? `${selectedPok.outputNama} (${selectedPok.namaAkun})` : 'Pengajuan SPJ Baru'),
      tim_kerja: formData.tim_kerja,

      pj_kegiatan_nip: formData.pj_kegiatan_nip,
      pj_nama: pj?.nama || currentUser?.nama,
      pengaju_nip: existingEditTx?.pengaju_nip || currentUser?.nip_baru,
      pengaju_nama: existingEditTx?.pengaju_nama || currentUser?.nama,
      personel_kegiatan: {
        pj: { nip: formData.pj_kegiatan_nip, nama: pj?.nama || currentUser?.nama },
        pengawas: { id: formData.pj_kegiatan_nip, nama: firstPml },
        jenis_peran_petugas: peranLabel,
        profil_rekanan: {
          rekanan_type: formData.rekanan_type,
          rekanan_label: REKANAN_TYPE_CATALOG.find(o => o.value === formData.rekanan_type)?.label || formData.rekanan_type,
          rekanan_nama: formData.rekanan_nama?.trim() || '',
          rekanan_npwp: formData.rekanan_npwp?.trim() || '',
          rekanan_alamat: formData.rekanan_alamat?.trim() || '',
          is_pkp: Boolean(formData.is_pkp),
          has_npwp: Boolean(formData.has_npwp),
          tarif_ppn: formData.tarif_ppn || '11',
          penerima_pns_gol: formData.penerima_pns_gol || '',
          rincian_pajak: {
            dpp: taxResult.dpp || 0,
            ppn: taxResult.ppn || 0,
            pph21: taxResult.pph21 || 0,
            pph22: taxResult.pph22 || 0,
            pph23: taxResult.pph23 || 0,
            pph4_2: taxResult.pph4_2 || 0,
            meterai: taxResult.meterai || 0,
          },
        },
        petugas_lapangan: formData.petugas_lapangan.map(p => {
          const taxDetail = taxResult.details?.find(d => d.uid === p.uid);
          if (!taxDetail) return p;
          return {
            ...p,
            tax_status: taxDetail.taxStatus,
            pph_21: taxDetail.pph21,
            honor_netto: taxDetail.netto
          };
        })
      },
      non_petugas_volume: Number(formData.non_petugas_volume || 1),
      non_petugas_satuan: formData.non_petugas_satuan || 'Paket',
      non_petugas_harga_satuan: Number(formData.non_petugas_harga_satuan || 0),

      mekanisme_ls_gup: existingEditTx?.mekanisme_ls_gup || 'BELUM_DITENTUKAN',
      jumlah_pengeluaran: taxResult.bruto,
      jumlah_potongan: taxResult.totalPotongan,
      jumlah_pembayaran: taxResult.netto,

      status_dokumen: targetStatus,
      posisi_dokumen: isDirectDraft ? 'Draf Pra-Kegiatan' : targetStatus,
      meja_berkas: isDirectDraft
        ? 'Draft Pra-Kegiatan (Meja PJ)'
        : targetStatus === 'Di PPK'
        ? 'Meja PPK (Peninjauan Komitmen & SPP)'
        : existingEditTx?.meja_berkas || 'Meja PPK (Peninjauan Komitmen & SPP)',

      kelengkapan_dokumen: uploadedCount >= Math.min(3, totalSyarat) ? 'LENGKAP' : 'BELUM LENGKAP',
      uploaded_docs: uploadedDocs,
      tahun_anggaran: existingEditTx?.tahun_anggaran || selectedYear,
      tanggal_terima: existingEditTx?.tanggal_terima || todayIso,
      tanggal_mulai_kegiatan: formData.tanggal_mulai_kegiatan,
      tanggal_selesai_kegiatan: formData.tanggal_selesai_kegiatan,
      periode_bulan: formData.periode_bulan || (formData.tanggal_mulai_kegiatan || todayIso).slice(0, 7),
      tanggal_proses: isDirectDraft ? '' : (existingEditTx?.tanggal_proses || todayIso),
      tanggal_sp2d: existingEditTx?.tanggal_sp2d || '',
      catatan_kekurangan: formData.catatan || (uploadedCount === 0 ? 'Draf pra-kegiatan (berkas menyusul)' : ''),
      review_ppk: isDirectDraft ? 'Draf Pra-Kegiatan tersimpan & masuk Kalender/SPK' : (existingEditTx?.review_ppk || 'Menunggu peninjauan komitmen & verifikasi dokumen digital oleh PPK'),
      review_ppspm: existingEditTx?.review_ppspm || 'Menunggu',
      review_bdh: existingEditTx?.review_bdh || 'Menunggu (LS/GUP ditentukan Bendahara)'
    };

    if (isEditMode && existingEditTx) {
      updateTransaction(existingEditTx.id, txPayload, editNote || 'Edit SPJ (Orang / Volume / Nilai)');
      addNotification({
        title: `SPJ ${txPayload.no_pengajuan} Diperbarui`,
        message: `Data personil/volume SPJ "${txPayload.uraian_kegiatan}" telah diedit dan disinkronkan ke Kalender & SPK/BAST.`,
        type: 'info',
        category: 'sistem',
        targetRole: ['ppk', 'superadmin'],
        transactionId: existingEditTx.id,
        link: `/pengajuan-spj/${existingEditTx.id}`
      });
      navigate(`/pengajuan-spj/${existingEditTx.id}`);
      return;
    }

    const createdTx = addTransaction({ ...txPayload, id: `spj-${Date.now()}` });

    if (!isDirectDraft) {
      addNotification({
        title: 'Pengajuan SPJ Baru di Meja PPK',
        message: `Pengajuan SPJ No. ${txPayload.no_pengajuan} ("${txPayload.uraian_kegiatan}") • Peran ${peranLabel} • ${formData.petugas_lapangan.length} petugas siap dicek PPK.`,
        type: 'info',
        category: 'disposisi',
        targetRole: ['ppk', 'superadmin'],
        no_spm: txPayload.no_pengajuan,
        transactionId: createdTx.id,
        link: `/pengajuan-spj/${createdTx.id}`
      });
    } else {
      addNotification({
        title: 'Draft SPJ Pra-Kegiatan Tersimpan',
        message: `Draft "${txPayload.uraian_kegiatan}" (${formData.petugas_lapangan.length} petugas) otomatis tercatat di Kalender & Daftar Uraian Tugas SPK/BAST.`,
        type: 'success',
        category: 'sistem',
        targetRole: ['ppk', 'pj_kegiatan', 'pegawai', 'superadmin'],
        transactionId: createdTx.id,
        link: `/jadwal-kegiatan`
      });
    }

    navigate(isDirectDraft ? '/pengajuan-spj?tab=Draft' : '/pengajuan-spj?tab=Di%20PPK');
  };

  const handleSubmit = (targetStatus = 'Di PPK') => {
    if (!validateStep1()) {
      setStep(1);
      return;
    }

    if (targetStatus !== 'Draft' && isOverBudget) {
      setConfirmOverBudgetModal(targetStatus);
      return;
    }

    executeSaveOrSubmit(targetStatus);
  };

  const handleResetFilters = () => {
    setFilterKegiatan('');
    setFilterKro('');
    setFilterRo('');
    setFilterKomponen('');
    setFilterSubKomponen('');
    setFilterAkunBelanja('');
    setSearchDetailQuery('');
  };

  if (otherYearEditTx) {
    const txYear = getTransactionYear(otherYearEditTx);
    return (
      <div className="max-w-2xl mx-auto mt-10 p-8 rounded-3xl bg-white border border-purple-200 shadow-sm text-center space-y-4 font-sans">
        <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto" />
        <h2 className="text-lg font-extrabold text-slate-900">
          SPJ yang Akan Diedit Berada di T.A. {txYear}
        </h2>
        <p className="text-xs text-slate-600 leading-relaxed">
          Filter Tahun Anggaran aktif saat ini adalah <strong>T.A. {selectedYear}</strong>, sedangkan dokumen{' '}
          <strong>&ldquo;{otherYearEditTx.uraian_kegiatan}&rdquo;</strong> termasuk dalam <strong>T.A. {txYear}</strong>.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => setSelectedYear(txYear)}
            className="px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow-sm transition"
          >
            Beralih ke T.A. {txYear} &amp; Edit SPJ
          </button>
          <Link
            to="/pengajuan-spj"
            className="px-4 py-2.5 rounded-xl border border-purple-200 text-purple-900 bg-purple-50 hover:bg-purple-100 font-bold text-xs transition"
          >
            Kembali ke Daftar SPJ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 font-sans">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between">
        <Link
          to={isEditMode ? `/pengajuan-spj/${existingEditTx.id}` : '/pengajuan-spj'}
          className="inline-flex items-center gap-1.5 text-xs text-purple-700 hover:text-purple-900 font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>{isEditMode ? 'Kembali ke Detail SPJ' : 'Kembali ke Daftar Monitoring SPJ'}</span>
        </Link>
        <span className="text-xs text-slate-500">
          {isEditMode ? `Mode Edit SPJ: ${existingEditTx.no_pengajuan}` : 'Draft SPJ → Kalender & SPK/BAST Bulan Berjalan'}
        </span>
      </div>

      {/* Header & Stepper */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#250b52] to-[#4c1d95] text-white shadow-xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400 text-purple-950 flex items-center justify-center font-bold">
              <FilePlus2 className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold">
                {isEditMode ? `Edit SPJ: ${existingEditTx.no_pengajuan}` : 'Buat Pengajuan / Draft SPJ Baru'}
              </h1>
              <p className="text-xs text-purple-200 mt-0.5">
                Step 1 memilih RPD, Penanggung Jawab, peran terpisah (PML / PPL), daftar petugas (Mitra & Organik) serta Volume × Harga Satuan. Nomor SPM SAKTI diinput eksklusif oleh PPSPM.
              </p>
            </div>
          </div>
          {isEditMode && (
            <span className="px-3 py-1.5 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-extrabold shrink-0">
              Mode Edit Aktif
            </span>
          )}
        </div>

        <div className="mt-6 pt-5 border-t border-purple-800/40 grid grid-cols-3 gap-3 text-center text-xs font-semibold">
          {[
            { s: 1, label: 'RPD, PJ, PML/PPL, Petugas & Volume' },
            { s: 2, label: 'Nominal & Simulasi Pajak' },
            { s: 3, label: 'Berkas & Simpan Draft / Ajukan' }
          ].map((item) => (
            <div
              key={item.s}
              onClick={() => setStep(item.s)}
              className={`cursor-pointer pb-1.5 border-b-2 transition ${
                step === item.s
                  ? 'border-amber-300 text-amber-300 font-bold'
                  : step > item.s
                    ? 'border-emerald-400 text-emerald-300'
                    : 'border-purple-800 text-purple-400'
              }`}
            >
              Step {item.s}: {item.label}
            </div>
          ))}
        </div>
      </div>

      {/* Banner Validasi In-App */}
      {formBanner && (
        <div
          className={`p-3.5 rounded-2xl border flex items-center justify-between gap-3 text-xs ${
            formBanner.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : formBanner.type === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-950'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{formBanner.text}</span>
          </div>
          <button type="button" onClick={() => setFormBanner(null)} className="p-1 rounded hover:bg-black/5">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 1: RPD HIERARKIS + PJ + PEMISAHAN PML/PPL + PETUGAS + VOLUME */}
      {/* ===================================================================== */}
      {step === 1 && (
        <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-6 animate-in fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-purple-50 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Langkah 1: RPD, Penanggung Jawab, Pemisahan PML/PPL, Daftar Petugas & Estimasi Volume
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Simpan sebagai <strong>Draft SPJ</strong> sejak pra-kegiatan agar daftar petugas & jangka waktu langsung masuk ke <strong>Kalender</strong> serta daftar <strong>Uraian Tugas SPK & BAST</strong> bulan berjalan.
              </p>
            </div>
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-800 text-[11px] font-bold self-start shrink-0"
            >
              Reset Filter RPD
            </button>
          </div>

          {/* BLOK A: 4-Level Independent Cascading Filter RPD */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-50/80 to-indigo-50/50 border border-purple-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-purple-950 flex items-center gap-1.5">
                <Filter className="w-4 h-4 text-purple-700" />
                <span>1A. Pilih Item Anggaran RPD (Filter Mandiri 4 Tingkat hingga Detail Terkecil)</span>
              </span>
              <span className="text-[11px] font-bold text-purple-700">
                Ditemukan {filteredPokAccounts.length} akun anggaran
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">1. Kode Kegiatan</label>
                <select
                  value={filterKegiatan}
                  onChange={(e) => {
                    setFilterKegiatan(e.target.value);
                    setFilterKro('');
                    setFilterRo('');
                    setFilterKomponen('');
                    setFilterSubKomponen('');
                    setFilterAkunBelanja('');
                  }}
                  className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-semibold text-slate-800"
                >
                  <option value="">Semua Kegiatan ({kegiatanOptions.length})</option>
                  {kegiatanOptions.map(k => (
                    <option key={k.kode} value={k.kode}>{k.kode} — {k.nama}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">2. Klasifikasi Rincian Output (KRO)</label>
                <select
                  value={filterKro}
                  onChange={(e) => {
                    setFilterKro(e.target.value);
                    setFilterRo('');
                    setFilterKomponen('');
                    setFilterSubKomponen('');
                    setFilterAkunBelanja('');
                  }}
                  className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-semibold text-slate-800"
                >
                  <option value="">Semua KRO ({kroOptions.length})</option>
                  {kroOptions.map(kro => (
                    <option key={kro} value={kro}>KRO: {kro}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">3. Rincian Output (RO)</label>
                <select
                  value={filterRo}
                  onChange={(e) => {
                    setFilterRo(e.target.value);
                    setFilterKomponen('');
                    setFilterSubKomponen('');
                    setFilterAkunBelanja('');
                  }}
                  className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-semibold text-slate-800"
                >
                  <option value="">Semua RO ({roOptions.length})</option>
                  {roOptions.map(ro => (
                    <option key={ro.kode} value={ro.kode}>{ro.kode} — {ro.nama}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-1 border-t border-purple-200/60">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">4a. Komponen</label>
                <select
                  value={filterKomponen}
                  onChange={(e) => {
                    setFilterKomponen(e.target.value);
                    setFilterSubKomponen('');
                    setFilterAkunBelanja('');
                  }}
                  className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-semibold text-slate-800"
                >
                  <option value="">Semua Komponen</option>
                  {komponenOptions.map(c => (
                    <option key={c.kode} value={c.kode}>{c.kode} — {c.nama}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">4b. Subkomponen</label>
                <select
                  value={filterSubKomponen}
                  onChange={(e) => {
                    setFilterSubKomponen(e.target.value);
                    setFilterAkunBelanja('');
                  }}
                  className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-semibold text-slate-800"
                >
                  <option value="">Semua Subkomponen</option>
                  {subKomponenOptions.map(s => (
                    <option key={s.kode} value={s.kode}>{s.nama}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">4c. Kode Akun Belanja</label>
                <select
                  value={filterAkunBelanja}
                  onChange={(e) => setFilterAkunBelanja(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-semibold text-slate-800"
                >
                  <option value="">Semua Kode Akun</option>
                  {akunBelanjaOptions.map(ak => (
                    <option key={ak.kode} value={ak.kode}>{ak.kode} — {ak.nama}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">4d. Cari Item Detail Terkecil</label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-purple-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchDetailQuery}
                    onChange={(e) => setSearchDetailQuery(e.target.value)}
                    placeholder="Contoh: honor, transport, ATK..."
                    className="w-full pl-8 pr-3 py-2 bg-white border border-purple-200 rounded-xl text-xs"
                  />
                </div>
              </div>
            </div>

            <div className="max-h-60 overflow-y-auto space-y-2.5 pr-1 pt-1">
              {filteredPokAccounts.slice(0, 40).map(acc => {
                const isAccountSelected = formData.pok_account_id === acc.id;
                const activeMonths = (acc.rpdBulanan || [])
                  .map((v, mIdx) => (v > 0 ? `${NAMA_BULAN_SINGKAT[mIdx]} (${Number(v).toLocaleString('id-ID')})` : null))
                  .filter(Boolean);

                return (
                  <div
                    key={acc.id}
                    className={`p-3 rounded-2xl border bg-white transition ${
                      isAccountSelected ? 'border-purple-600 ring-2 ring-purple-200 shadow-xs' : 'border-purple-100 hover:border-purple-300'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100">
                      <div className="space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="font-mono font-extrabold px-2 py-0.5 rounded bg-purple-900 text-white">
                            {acc.outputKode}
                          </span>
                          <span className="font-mono font-bold px-2 py-0.5 rounded bg-purple-100 text-purple-900">
                            Komp {acc.komponenKode}.{acc.subKomponenKode || 'A'}
                          </span>
                          <span className="font-mono font-extrabold px-2 py-0.5 rounded bg-amber-100 text-amber-950">
                            Akun {acc.kodeAkun}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold">
                            Tim {acc.timKerja}
                          </span>
                        </div>
                        <p className="text-xs font-extrabold text-slate-900">
                          {acc.outputNama} • <span className="text-purple-800">{acc.namaAkun}</span>
                        </p>
                        {activeMonths.length > 0 && (
                          <p className="text-[10px] text-slate-500">
                            Target RPD: {activeMonths.slice(0, 3).join(', ')}{activeMonths.length > 3 ? ` +${activeMonths.length - 3} bln` : ''}
                          </p>
                        )}
                      </div>

                      <div className="text-left sm:text-right shrink-0">
                        <span className="text-[10px] text-slate-400 block">Sisa Pagu Bebas</span>
                        <span className={`font-mono font-black text-xs ${
                          acc.sisaSetelahKomitmen > 0 ? 'text-emerald-700' : 'text-rose-600'
                        }`}>
                          Rp {Number(acc.sisaSetelahKomitmen || 0).toLocaleString('id-ID')}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2 space-y-1.5">
                      {(acc.items && acc.items.length > 0 ? acc.items : [{ deskripsi: acc.namaAkun, volume: 1, satuan: 'Paket', jumlah: acc.pagu }]).map((it, idx) => {
                        const isItemSelected = isAccountSelected && formData.pok_item_deskripsi === it.deskripsi;
                        return (
                          <div
                            key={idx}
                            onClick={() => handleSelectRpdItem(acc, it)}
                            className={`p-2 rounded-xl border cursor-pointer flex items-center justify-between gap-2 text-[11px] transition ${
                              isItemSelected
                                ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold'
                                : 'bg-slate-50/70 border-slate-100 hover:bg-purple-50 hover:border-purple-200'
                            }`}
                          >
                            <div className="min-w-0">
                              <span className="block truncate">• {it.deskripsi}</span>
                              <span className="text-[10px] text-slate-500 font-mono">
                                Vol POK: {it.volume} {it.satuan} • Pagu Detail: Rp {Number(it.jumlah || 0).toLocaleString('id-ID')}
                              </span>
                            </div>
                            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold shrink-0 ${
                              isItemSelected ? 'bg-emerald-600 text-white' : 'bg-purple-700 text-white'
                            }`}>
                              {isItemSelected ? '✓ Dipilih' : 'Pilih Item RPD'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {filteredPokAccounts.length === 0 && (
                <p className="text-center text-xs text-slate-400 py-6">
                  Tidak ada akun RPD yang cocok dengan kombinasi filter Anda.
                </p>
              )}
            </div>
          </div>

          {/* Ringkasan RPD Terpilih & Informasi Kegiatan */}
          {selectedPok && (
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="sm:col-span-2">
                <span className="text-[10px] font-bold text-emerald-800 uppercase block">Item RPD Terpilih (Beban Anggaran Otomatis)</span>
                <p className="font-extrabold text-slate-900 mt-0.5">{formData.pok_item_deskripsi}</p>
                <p className="text-[10px] font-mono text-purple-900 mt-0.5">
                  Beban Anggaran: {formData.beban_anggaran || formatBebanAnggaranFromPok(selectedPok)}
                </p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Pagu Akun</span>
                <p className="font-mono font-bold text-slate-900 mt-0.5">Rp {selectedPok.pagu.toLocaleString('id-ID')}</p>
              </div>
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase block">Sisa Pagu Bebas</span>
                <p className="font-mono font-black text-emerald-800 mt-0.5">Rp {selectedPok.sisaSetelahKomitmen.toLocaleString('id-ID')}</p>
              </div>
            </div>
          )}

          {/* Rincian Kegiatan, Jangka Waktu & Periode SPK/BAST */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Uraian / Nama Kegiatan SPJ <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="uraian_kegiatan"
                  value={formData.uraian_kegiatan}
                  onChange={handleInputChange}
                  placeholder="Pilih item RPD di atas atau lengkapi uraian kegiatan SPJ"
                  className="w-full px-4 py-2.5 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-medium text-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Kode Beban Anggaran (untuk Lampiran SPK)
                </label>
                <input
                  type="text"
                  name="beban_anggaran"
                  value={formData.beban_anggaran}
                  onChange={handleInputChange}
                  placeholder="054.01.GG.2903.BMA.009.005.A.521213"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-purple-200 rounded-xl text-xs font-mono font-bold text-purple-950"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Tanggal Mulai Tugas</label>
                <input
                  type="date"
                  name="tanggal_mulai_kegiatan"
                  value={formData.tanggal_mulai_kegiatan}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Tanggal Selesai Tugas</label>
                <input
                  type="date"
                  name="tanggal_selesai_kegiatan"
                  value={formData.tanggal_selesai_kegiatan}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-purple-900 mb-1.5 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Bulan Kontrak SPK & BAST</span>
                </label>
                <input
                  type="month"
                  name="periode_bulan"
                  value={formData.periode_bulan}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 bg-purple-50 border border-purple-300 rounded-xl text-xs font-mono font-bold text-purple-950"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Tim Kerja & Sub-Jenis</label>
                <select
                  name="tim_kerja"
                  value={formData.tim_kerja}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-medium"
                >
                  {TIM_KERJA_LIST.map(t => (
                    <option key={t.id} value={t.id}>{t.nama}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* BLOK B: PENANGGUNG JAWAB & PEMISAHAN PML / PPL */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-indigo-50/60 to-purple-50/60 border border-indigo-200 space-y-4">
            <h3 className="text-xs font-extrabold text-indigo-950 flex items-center gap-2 uppercase tracking-wider">
              <Users2 className="w-4 h-4 text-purple-700" />
              <span>1B. Penanggung Jawab (PJ) & Pemisahan Peran Petugas (PML / PPL)</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Pilih PJ */}
              <div className="p-3.5 rounded-2xl bg-white border border-purple-200">
                <label className="block text-xs font-extrabold text-purple-950 mb-1.5">
                  1. Penanggung Jawab (PJ) Kegiatan *
                </label>
                <SearchablePegawaiSelect
                  pegawaiList={pegawaiList}
                  value={formData.pj_kegiatan_nip}
                  onChange={(newNip) => {
                    if (!newNip) return;
                    setFormData(prev => ({ ...prev, pj_kegiatan_nip: newNip }));
                  }}
                  emptyLabel="-- Cari & Pilih Penanggung Jawab --"
                  searchPlaceholder="Cari nama, NIP, tim kerja, atau jabatan..."
                  triggerClassName="bg-purple-50/40 border border-purple-200"
                  accent="purple"
                  allowClear={false}
                />
              </div>

              {/* Pemisahan PML, PPL, atau Pengolahan */}
              <div className="md:col-span-2">
                <label className="block text-xs font-extrabold text-indigo-950 mb-1.5">
                  2. Pilih Jenis Petugas SPJ Ini (PPL, PML, Pengolahan Dipisah Per Berkas) *
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
                  {[
                    {
                      id: 'PPL',
                      title: 'PPL (Pendataan)',
                      desc: 'Pendataan lapangan (SBM Rp 3.481.000/bln).'
                    },
                    {
                      id: 'PML',
                      title: 'PML (Pemeriksa)',
                      desc: 'Pemeriksaan/pengawasan (SBM Rp 3.481.000/bln).'
                    },
                    {
                      id: 'PENGOLAHAN',
                      title: 'Petugas Pengolahan',
                      desc: 'Entri/Coding/Editing (SBM Rp 3.220.000/bln).'
                    },
                    {
                      id: 'NON_PETUGAS',
                      title: 'Non-Petugas',
                      desc: 'Belanja bahan/ATK/jasa kantor tanpa daftar petugas lapangan.'
                    }
                  ].map(opt => {
                    const active = formData.jenis_peran_petugas === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handleSelectRoleMode(opt.id)}
                        className={`p-3 rounded-xl border text-left transition ${
                          active
                            ? 'bg-purple-800 border-purple-900 text-white shadow-md'
                            : 'bg-white border-purple-200 text-slate-700 hover:bg-purple-50'
                        }`}
                      >
                        <div className="flex items-center justify-between font-extrabold">
                          <span>{opt.title}</span>
                          {active && <CheckCircle2 className="w-4 h-4 text-amber-300 shrink-0" />}
                        </div>
                        <p className={`text-[10px] mt-1 leading-snug ${active ? 'text-purple-100' : 'text-slate-500'}`}>
                          {opt.desc}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* BLOK C: DAFTAR PETUGAS (MITRA + PEGAWAI ORGANIK) & KALKULASI VOLUME × HARGA SATUAN */}
            {formData.jenis_peran_petugas !== 'NON_PETUGAS' ? (
              <div className="p-4 rounded-2xl bg-white border border-purple-200 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      <Briefcase className="w-4 h-4 text-purple-700" />
                      <span>
                        1C. Daftar Petugas {formData.jenis_peran_petugas} (Mitra Statistik & Pegawai Organik) + Estimasi Volume
                      </span>
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      {isCurrentTranslok ? (
                        <>
                          Transaksi <strong>Transportasi Lokal (Translok / {formData.kode_akun})</strong> tidak masuk ke <strong>SPK &amp; BAST</strong> (hanya Honor yang masuk SPK/BAST), namun tetap tercatat di SPJ &amp; Kalender Jadwal Kegiatan.
                        </>
                      ) : (
                        <>
                          Seluruh Mitra pada SPJ <strong>Honor</strong> yang ditambahkan otomatis masuk ke <strong>Kalender</strong> &amp; baris <strong>Daftar Uraian Tugas SPK/BAST</strong> bulan {formData.periode_bulan}. Pegawai Organik ikut tercatat di Kalender &amp; Rincian SPJ.
                        </>
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsPdfImportOpen(true)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1.5 shadow-xs"
                      title={
                        isCurrentTranslok
                          ? 'Impor daftar perjalanan Translok menggunakan 2 file PDF: SPJ Translok + Form Permintaan'
                          : 'Impor daftar mitra dari PDF Form Honor atau 2 file PDF Translok'
                      }
                    >
                      <FileText className="w-3.5 h-3.5" />
                      <span>
                        {isCurrentTranslok
                          ? 'Import 2 PDF Translok (SPJ + Form Permintaan)'
                          : 'Import PDF (Honor / Translok 2 File)'}
                      </span>
                    </button>
                    <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-[11px] font-bold text-indigo-950 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={isMultiTanggalMode}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setAllowMultiTanggal(checked);
                          if (checked) setBulkVolume(1);
                        }}
                        className="rounded text-indigo-700"
                      />
                      <span>Mode Per Tanggal (Multi-Perjalanan)</span>
                    </label>
                    <span className="px-3 py-1 rounded-full bg-purple-100 text-purple-900 text-[11px] font-extrabold shrink-0">
                      {formData.petugas_lapangan.length} Baris Penugasan
                    </span>
                  </div>
                </div>

                {/* Default Volume x Satuan x Harga untuk pengisian cepat */}
                <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 grid grid-cols-2 sm:grid-cols-5 gap-2.5 items-end text-xs">
                  <div>
                    <label className="block text-[10px] font-bold text-amber-950 mb-1">Volume Default</label>
                    <input
                      type="number"
                      min="1"
                      value={bulkVolume}
                      onChange={(e) => setBulkVolume(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-amber-950 mb-1">Satuan</label>
                    <SearchableOptionSelect
                      options={SATUAN_METADATA_LIST.map(s => ({
                        value: s.value,
                        label: s.label,
                        selectedLabel: s.value,
                        description: s.desc,
                        badge: s.value,
                        badgeTone: 'purple'
                      }))}
                      value={bulkSatuan}
                      onChange={(val) => setBulkSatuan(val || 'Dokumen')}
                      searchPlaceholder="Cari satuan (DOK, OH, OK, OP, OB, Paket...)"
                      entityNoun="satuan"
                      triggerClassName="bg-white border border-amber-300 py-1.5"
                      accent="purple"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-amber-950 mb-1">Harga Satuan (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      step="1000"
                      value={bulkHargaSatuan}
                      onChange={(e) => setBulkHargaSatuan(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 bg-white border border-amber-300 rounded-lg font-mono font-bold"
                    />
                  </div>
                  <div className="col-span-2 flex items-center justify-between gap-2">
                    <div className="text-[10px] text-amber-900 font-semibold">
                      Est/Orang: <strong className="font-mono">Rp {(Number(bulkVolume || 0) * Number(bulkHargaSatuan || 0)).toLocaleString('id-ID')}</strong>
                    </div>
                    {formData.petugas_lapangan.length > 0 && (
                      <button
                        type="button"
                        onClick={handleApplyBulkToAllPetugas}
                        className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold shrink-0"
                      >
                        Terapkan ke Semua
                      </button>
                    )}
                  </div>
                </div>

                {/* Dropdown Tambah Mitra atau Pegawai Organik */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <SearchableMitraSelect
                      mitraList={mitraMasterList}
                      value={selectedMitraAddId}
                      onChange={(newId) => setSelectedMitraAddId(newId)}
                      emptyLabel="-- Cari & Pilih Mitra Statistik BPS Sambas --"
                      searchPlaceholder="Cari nama, SOBAT ID, desa/kecamatan..."
                      disabledIds={formData.petugas_lapangan.filter(p => p.isMitra).map(p => p.mitra_id)}
                      disabledBadgeText="Sudah di SPJ"
                    />
                    <button
                      type="button"
                      onClick={handleAddMitraPetugas}
                      className="px-3.5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold flex items-center gap-1 shrink-0 whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>+ Mitra</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 min-w-0">
                    <SearchablePegawaiSelect
                      pegawaiList={pegawaiList}
                      value={selectedPegawaiAddNip}
                      onChange={(newNip) => setSelectedPegawaiAddNip(newNip)}
                      emptyLabel="-- Cari & Pilih Pegawai Organik BPS --"
                      searchPlaceholder="Cari nama, NIP, jabatan, atau tim kerja..."
                      disabledIds={formData.petugas_lapangan.filter(p => !p.isMitra).map(p => p.nip)}
                      disabledBadgeText="Sudah di SPJ"
                    />
                    <button
                      type="button"
                      onClick={handleAddPegawaiPetugas}
                      className="px-3.5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold flex items-center gap-1 shrink-0 whitespace-nowrap"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>+ Organik</span>
                    </button>
                  </div>
                </div>

                {/* Peringatan otomatis bila total Honor 1 orang dalam 1 bulan melebihi SBM (PPL/PML Rp 3.481.000 | Pengolahan Rp 3.220.000) */}
                {sbmWarnings.exceededList.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-950 text-xs flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-extrabold text-rose-900">
                        Peringatan Batas SBM Honorarium: {sbmWarnings.exceededList.length} Orang Melebihi SBM ({formData.periode_bulan})
                      </p>
                      <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-rose-900">
                        {sbmWarnings.exceededList.map((w) => (
                          <li key={w.personKey}>
                            <strong>{w.nama}</strong> [{w.roleLabel} — Maks Rp {w.appliedLimit.toLocaleString('id-ID')}]: Total <strong>Rp {w.totalAll.toLocaleString('id-ID')}</strong>
                            {w.otherHonor > 0 ? ` (SPJ lain Rp ${w.otherHonor.toLocaleString('id-ID')} + SPJ ini Rp ${w.currentTotal.toLocaleString('id-ID')})` : ''}
                            {' '}— lebih <strong>Rp {w.excess.toLocaleString('id-ID')}</strong> dari SBM.
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* Peringatan otomatis bila tarif Translok 1 kali melebihi Rp 170.000 */}
                {sbmWarnings.overTranslokList.length > 0 && (
                  <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-300 text-rose-950 text-xs flex items-start gap-2.5">
                    <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-extrabold text-rose-900">
                        Peringatan Batas Maksimal Translok: {sbmWarnings.overTranslokList.length} Baris Melebihi Rp {maxTranslokPerKali.toLocaleString('id-ID')} / 1 Kali Perjalanan
                      </p>
                      <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-rose-900">
                        {sbmWarnings.overTranslokList.map((t) => (
                          <li key={t.uid}>
                            <strong>{t.nama}</strong> ({t.tanggal}): <strong>Rp {t.ratePerTrip.toLocaleString('id-ID')}</strong> — melebihi batas maksimal <strong>Rp {t.excess.toLocaleString('id-ID')}</strong>.
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* Tabel Petugas & Kalkulasi Volume x Harga */}
                {formData.petugas_lapangan.length > 0 ? (
                  <div className="rounded-2xl border border-purple-100 overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-purple-50 text-purple-950 font-bold text-[10px] uppercase">
                        <tr>
                          <th className="py-2.5 px-3 whitespace-nowrap">Petugas &amp; Uraian Tugas (SPK/BAST)</th>
                          {isMultiTanggalMode && (
                            <th className="py-2.5 px-2 w-[134px] whitespace-nowrap">Tanggal</th>
                          )}
                          <th className="py-2.5 px-2 w-[140px] whitespace-nowrap">Vol &amp; Satuan</th>
                          <th className="py-2.5 px-2 w-[104px] text-right whitespace-nowrap">Harga Satuan</th>
                          <th className="py-2.5 px-2 w-[114px] text-right whitespace-nowrap">Subtotal (Rp)</th>
                          <th className="py-2.5 px-2 w-[62px] text-center whitespace-nowrap">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-purple-50">
                        {formData.petugas_lapangan.map(p => {
                          const subtotal = Number(
                            p.nominal_honor != null
                              ? p.nominal_honor
                              : Number(p.volume || 0) * Number(p.harga_satuan || 0)
                          );
                          const hasManualSubDiff =
                            Number(p.volume || 0) * Number(p.harga_satuan || 0) !== subtotal;
                          return (
                            <tr key={p.uid} className="hover:bg-purple-50/20">
                              <td className="py-2 px-3 align-top">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-extrabold text-slate-900">{p.nama}</span>
                                  <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold whitespace-nowrap ${
                                    p.isMitra ? 'bg-purple-100 text-purple-900' : 'bg-indigo-100 text-indigo-900'
                                  }`}>
                                    {p.isMitra ? 'Mitra' : 'Organik'}
                                  </span>
                                  <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[9px] font-bold whitespace-nowrap">
                                    {p.peran_kegiatan || formData.jenis_peran_petugas}
                                  </span>
                                  {sbmWarnings.perUidMap.get(p.uid)?.isOver && (
                                    <span
                                      className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[9px] font-extrabold whitespace-nowrap"
                                      title={`Total honor bulan ${formData.periode_bulan}: Rp ${sbmWarnings.perUidMap.get(p.uid).totalAll.toLocaleString('id-ID')} (> SBM ${sbmWarnings.perUidMap.get(p.uid).roleLabel} Rp ${sbmWarnings.perUidMap.get(p.uid).appliedLimit.toLocaleString('id-ID')})`}
                                    >
                                      ⚠️ Melebihi SBM
                                    </span>
                                  )}
                                  {sbmWarnings.overTranslokUids.has(p.uid) && (
                                    <span
                                      className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[9px] font-extrabold whitespace-nowrap"
                                      title={`Tarif translok per 1 kali melebihi batas maksimal Rp ${maxTranslokPerKali.toLocaleString('id-ID')}`}
                                    >
                                      ⚠️ &gt; Maks 170rb
                                    </span>
                                  )}
                                  <span className="text-[10px] text-slate-500 whitespace-nowrap">Kec. {p.kecamatan}</span>
                                </div>
                                <input
                                  type="text"
                                  value={p.uraian_tugas || ''}
                                  onChange={(e) => handleUpdatePetugasField(p.uid, 'uraian_tugas', e.target.value)}
                                  className="w-full mt-1.5 px-2 py-1 border border-slate-200 rounded-lg text-[11px] bg-white"
                                  placeholder="Uraian tugas di Lampiran SPK"
                                />
                              </td>
                              {isMultiTanggalMode && (
                                <td className="py-2 px-2 align-top">
                                  <input
                                    type="date"
                                    value={p.tanggal_perjalanan || ''}
                                    onChange={(e) => handleUpdatePetugasField(p.uid, 'tanggal_perjalanan', e.target.value)}
                                    className="w-full px-1.5 py-1 border border-indigo-200 rounded-lg font-mono text-[11px] font-semibold bg-indigo-50/30"
                                  />
                                  {p.tujuan_perjalanan && (
                                    <div className="text-[10px] text-indigo-700 font-semibold mt-0.5 truncate" title={p.tujuan_perjalanan}>
                                      {p.tujuan_perjalanan}
                                    </div>
                                  )}
                                </td>
                              )}
                              <td className="py-2 px-2 align-top">
                                <div className="flex items-center gap-1">
                                  <input
                                    type="number"
                                    min="0"
                                    value={p.volume ?? 1}
                                    onChange={(e) => handleUpdatePetugasField(p.uid, 'volume', Number(e.target.value))}
                                    className="w-13 px-1.5 py-1 border border-purple-200 rounded-lg text-center font-mono font-bold"
                                  />
                                  <input
                                    list={`satuan-list-${p.uid}`}
                                    value={p.satuan || 'Dokumen'}
                                    onChange={(e) => handleUpdatePetugasField(p.uid, 'satuan', e.target.value)}
                                    className="w-20 px-1.5 py-1 border border-purple-200 rounded-lg text-[11px] font-semibold"
                                  />
                                </div>
                                <datalist id={`satuan-list-${p.uid}`}>
                                  {SATUAN_PEKERJAAN_OPTIONS.map(s => <option key={s} value={s} />)}
                                </datalist>
                              </td>
                              <td className="py-2 px-2 text-right align-top">
                                <input
                                  type="number"
                                  min="0"
                                  step="1000"
                                  value={p.harga_satuan ?? 0}
                                  onChange={(e) => handleUpdatePetugasField(p.uid, 'harga_satuan', Number(e.target.value))}
                                  className="w-full px-2 py-1 border border-purple-200 rounded-lg text-right font-mono font-bold"
                                />
                              </td>
                              <td className="py-2 px-2 text-right align-top">
                                <input
                                  type="number"
                                  min="0"
                                  step="1000"
                                  value={subtotal}
                                  onChange={(e) => handleUpdatePetugasField(p.uid, 'nominal_honor', Number(e.target.value))}
                                  className="w-full px-2 py-1 border border-purple-300 bg-purple-50/40 rounded-lg text-right font-mono font-extrabold text-purple-950"
                                  title="Dapat langsung mengisi total biaya (misal Rp 400.000) tanpa pembulatan satuan"
                                />
                                {hasManualSubDiff && (
                                  <div className="text-[9px] text-amber-700 font-semibold mt-0.5">
                                    Total langsung
                                  </div>
                                )}
                              </td>
                              <td className="py-2 px-1.5 text-center align-top">
                                <div className="inline-flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    onClick={() => handleDuplicatePetugasTanggal(p)}
                                    className="p-1.5 rounded-lg hover:bg-indigo-50 text-indigo-700"
                                    title="Tambah baris tanggal/tarif perjalanan lain untuk petugas ini"
                                  >
                                    <CalendarPlus className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemovePetugas(p.uid)}
                                    className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600"
                                    title="Hapus baris"
                                  >
                                    <X className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                      <tfoot className="bg-purple-900 text-white text-xs font-extrabold">
                        <tr>
                          <td colSpan={isMultiTanggalMode ? 4 : 3} className="py-2.5 px-3 text-right">
                            Total Estimasi Nominal Bruto ({formData.petugas_lapangan.length} Baris Penugasan):
                          </td>
                          <td className="py-2.5 px-2 text-right font-mono text-amber-300 text-sm whitespace-nowrap">
                            Rp {totalEstimasiPetugas.toLocaleString('id-ID')}
                          </td>
                          <td></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-slate-50 border border-dashed border-slate-300 text-center text-xs text-slate-500">
                    Belum ada petugas <strong>{formData.jenis_peran_petugas}</strong> dipilih. Silakan tambahkan minimal 1 Mitra Statistik atau Pegawai Organik BPS di atas.
                  </div>
                )}
              </div>
            ) : (
              /* Mode Non-Petugas: Input Volume x Satuan x Harga Satuan umum */
              <div className="p-4 rounded-2xl bg-white border border-purple-200 space-y-3">
                <h4 className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 text-purple-700" />
                  <span>1C. Estimasi Biaya Non-Petugas (Volume × Satuan × Harga Satuan)</span>
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Volume</label>
                    <input
                      type="number"
                      min="1"
                      name="non_petugas_volume"
                      value={formData.non_petugas_volume}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Satuan</label>
                    <input
                      type="text"
                      name="non_petugas_satuan"
                      value={formData.non_petugas_satuan}
                      onChange={handleInputChange}
                      placeholder="Paket / Rim / OK"
                      className="w-full px-3 py-2 border border-purple-200 rounded-xl font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">Harga Satuan (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      name="non_petugas_harga_satuan"
                      value={formData.non_petugas_harga_satuan}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-purple-200 rounded-xl font-mono font-bold"
                    />
                  </div>
                  <div className="p-2.5 rounded-xl bg-purple-900 text-white flex flex-col justify-center">
                    <span className="text-[10px] text-purple-200">Total Estimasi Bruto</span>
                    <span className="font-mono font-extrabold text-sm text-amber-300">
                      Rp {totalEstimasiPetugas.toLocaleString('id-ID')}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-purple-50">
            <div className="text-xs text-slate-600">
              Estimasi Nominal Bruto Terhitung:{' '}
              <strong className="font-mono text-purple-950 text-sm">
                Rp {effectiveBruto.toLocaleString('id-ID')}
              </strong>
            </div>

            <div className="flex items-center gap-2.5 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => handleSubmit('Draft')}
                className="px-4 py-2.5 rounded-xl bg-purple-100 hover:bg-purple-200 text-purple-950 font-bold text-xs flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Cepat sebagai Draft</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (validateStep1()) setStep(2);
                }}
                className="px-6 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs flex items-center gap-2 shadow-md transition"
              >
                <span>Lanjut: Pajak & Rincian Biaya</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 2: PAJAK & NOMINAL (TERIKAT OTOMATIS KE VOLUME STEP 1) */}
      {/* ===================================================================== */}
      {step === 2 && (
        <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-6 animate-in fade-in">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Langkah 2: Nilai Pengeluaran Otomatis & Simulasi Pajak (Tax Engine)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Akun Terpilih: <strong className="text-purple-900 font-mono">{currentAccount.kode}</strong> — {currentAccount.nama} • Peran: <strong>{formData.jenis_peran_petugas}</strong>
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Jumlah Pengeluaran Bruto (Otomatis dari Volume × Harga Satuan)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-purple-400">Rp</span>
                  <input
                    type="text"
                    readOnly
                    value={effectiveBruto.toLocaleString('id-ID')}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-extrabold text-purple-950 font-mono"
                  />
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  Ubah Volume atau Harga Satuan di Step 1 apabila nilai bruto perlu disesuaikan.
                </p>
              </div>

              {currentAccount.subJenis && currentAccount.subJenis.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Sub-Jenis Syarat Dokumen Akun {currentAccount.kode}
                  </label>
                  <SearchableOptionSelect
                    options={currentAccount.subJenis.map(sj => ({
                      value: sj,
                      label: sj,
                      badge: `Akun ${currentAccount.kode}`,
                      badgeTone: 'purple'
                    }))}
                    value={formData.sub_jenis}
                    onChange={(val) => handleInputChange({ target: { name: 'sub_jenis', value: val } })}
                    searchPlaceholder="Cari sub-jenis dokumen..."
                    entityNoun="sub-jenis"
                    triggerClassName="bg-purple-50/40 border border-purple-200 py-2"
                    accent="purple"
                  />
                </div>
              )}

              {currentAccount.kategori === 'Honor' ? (
                <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-150 space-y-3 text-xs">
                  <p className="font-bold text-purple-900">Profil Penerima &amp; Karakteristik Pajak Honor (PPh Pasal 21):</p>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Skema Pengenaan PPh 21:
                    </label>
                    <SearchableOptionSelect
                      options={
                        formData.petugas_lapangan.length > 0
                          ? [
                              { value: '', label: 'Otomatis Sesuai Profil Petugas', badge: 'Rekomendasi', badgeTone: 'emerald', description: 'PNS sesuai golongan & Mitra/PPPK Rp 0 s.d. PTKP Rp 4,5 jt/bln' },
                              { value: 'MITRA', label: 'Semua Mitra / Non-PNS', badge: 'PTKP 4,5 Jt/bln', badgeTone: 'purple', description: 'Pajak Rp 0 selama akumulasi <= PTKP Rp 4.500.000/org/bln' },
                              { value: 'IV', label: 'Paksa PNS Golongan IV', badge: 'PPh 21 Final 15%', badgeTone: 'rose', description: 'Pemotongan langsung 15% dari honor bruto' },
                              { value: 'III', label: 'Paksa PNS Golongan III', badge: 'PPh 21 Final 5%', badgeTone: 'amber', description: 'Pemotongan langsung 5% dari honor bruto' },
                              { value: 'II', label: 'Paksa PNS Golongan II / I', badge: 'Tarif 0%', badgeTone: 'emerald', description: 'Tidak dikenakan pemotongan PPh Pasal 21' },
                            ]
                          : [
                              { value: '', label: 'Mitra / Non-PNS', badge: 'PTKP 4,5 Jt/bln', badgeTone: 'purple', description: 'Rp 0 s.d. PTKP Rp 4,5 jt/org/bln; > PTKP 5%/6%' },
                              { value: 'IV', label: 'PNS Golongan IV', badge: 'PPh 21 Final 15%', badgeTone: 'rose', description: 'Tarif final 15% x penghasilan bruto' },
                              { value: 'III', label: 'PNS Golongan III', badge: 'PPh 21 Final 5%', badgeTone: 'amber', description: 'Tarif final 5% x penghasilan bruto' },
                              { value: 'II', label: 'PNS Golongan II / I', badge: 'Tarif 0%', badgeTone: 'emerald', description: 'Bebas pemotongan PPh Pasal 21 (0%)' },
                            ]
                      }
                      value={formData.penerima_pns_gol}
                      onChange={(val) => handleInputChange({ target: { name: 'penerima_pns_gol', value: val } })}
                      searchPlaceholder="Cari golongan atau skema PPh 21..."
                      entityNoun="skema PPh 21"
                      triggerClassName="bg-white border border-purple-200"
                      accent="purple"
                    />
                    <p className="text-[10px] text-slate-500 mt-1">
                      Selain Mitra/Non-PNS (PNS Gol III &amp; IV) langsung dikenakan PPh 21 (5% / 15%). Mitra/Non-PNS dikenakan <strong>Rp 0</strong> selama akumulasi honor sebulan masih &le; PTKP Rp 4.500.000/orang.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      name="has_npwp"
                      checked={formData.has_npwp}
                      onChange={handleInputChange}
                      className="rounded text-purple-600"
                    />
                    <span className="text-xs text-slate-700">Penerima memiliki NPWP / NIK Terverifikasi (5% vs 6% bila &gt; PTKP)</span>
                  </label>

                  {formData.petugas_lapangan.length === 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-purple-200/70">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Nama Penerima / Kelompok Honor (Opsional)
                        </label>
                        <input
                          type="text"
                          name="rekanan_nama"
                          value={formData.rekanan_nama}
                          onChange={handleInputChange}
                          placeholder="Misal: Narasumber / Tim Pengolah"
                          className="w-full px-3 py-1.5 bg-white border border-purple-200 rounded-xl text-xs"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          NPWP / NIK Penerima (Opsional)
                        </label>
                        <input
                          type="text"
                          name="rekanan_npwp"
                          value={formData.rekanan_npwp}
                          onChange={handleInputChange}
                          placeholder="15/16 digit NPWP atau NIK"
                          className="w-full px-3 py-1.5 bg-white border border-purple-200 rounded-xl text-xs font-mono"
                        />
                      </div>
                    </div>
                  )}

                  {taxResult.details && taxResult.details.length > 0 && (
                    <div className="pt-2 border-t border-purple-200/70 space-y-1.5">
                      <p className="text-[11px] font-bold text-purple-900">
                        Rincian PPh 21 Per Penerima ({taxResult.details.length} baris):
                      </p>
                      <div className="max-h-48 overflow-y-auto rounded-xl border border-purple-200 bg-white divide-y divide-purple-50">
                        {taxResult.details.map((d, idx) => (
                          <div key={d.uid || idx} className="px-3 py-2 flex items-center justify-between gap-2 text-[11px]">
                            <div className="min-w-0">
                              <p className="font-bold text-slate-800 truncate">{d.nama}</p>
                              <p className="text-[10px] text-slate-500">
                                {d.tarifLabel}
                                {d.priorBulan > 0 && ` • Kumulatif bln ini: Rp ${d.cumulativeBruto.toLocaleString('id-ID')}`}
                              </p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <select
                                value={formData.petugas_lapangan[idx]?.tax_golongan || ''}
                                onChange={(e) => handleUpdatePetugasField(d.uid, 'tax_golongan', e.target.value)}
                                className="px-1.5 py-1 bg-purple-50 border border-purple-200 rounded-lg text-[10px] font-semibold text-purple-900"
                                title="Status PPh 21 individu"
                              >
                                <option value="">Auto ({d.taxStatus === 'MITRA' ? 'Non-PNS' : `Gol ${d.taxStatus}`})</option>
                                <option value="MITRA">Mitra/Non-PNS (PTKP 4,5 jt)</option>
                                <option value="IV">PNS Gol IV (15%)</option>
                                <option value="III">PNS Gol III (5%)</option>
                                <option value="II">PNS Gol II/I (0%)</option>
                              </select>
                              <div className="text-right font-mono w-24">
                                <div className={d.pph21 > 0 ? 'font-bold text-rose-600' : 'font-semibold text-emerald-700'}>
                                  {d.pph21 > 0 ? `- Rp ${d.pph21.toLocaleString('id-ID')}` : 'Rp 0'}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (String(formData.kode_akun || '').startsWith('51') || currentAccount.kategori === 'Belanja Pegawai') ? (
                <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-150 space-y-3 text-xs">
                  <p className="font-bold text-purple-900">Profil Penerima &amp; Pajak Belanja Pegawai ASN (Akun {formData.kode_akun}):</p>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Skema PPh Pasal 21 Belanja Pegawai:
                    </label>
                    <SearchableOptionSelect
                      options={[
                        { value: '', label: 'Gaji Induk / Tunjangan Kinerja DTP APBN', badge: 'Potongan SPJ Rp 0', badgeTone: 'emerald', description: 'Pemotongan PPh 21 mengikuti daftar gaji/GPP DTP APBN' },
                        { value: 'IV', label: 'Uang Makan / Lembur — PNS Golongan IV', badge: 'PPh 21 Final 15%', badgeTone: 'rose', description: 'Pemotongan PPh Pasal 21 Final 15% dari bruto' },
                        { value: 'III', label: 'Uang Makan / Lembur — PNS Golongan III', badge: 'PPh 21 Final 5%', badgeTone: 'amber', description: 'Pemotongan PPh Pasal 21 Final 5% dari bruto' },
                        { value: 'II', label: 'Uang Makan / Lembur — PNS Golongan I & II', badge: 'Tarif 0%', badgeTone: 'emerald', description: 'Bebas pemotongan PPh Pasal 21 (0%)' },
                      ]}
                      value={formData.penerima_pns_gol}
                      onChange={(val) => handleInputChange({ target: { name: 'penerima_pns_gol', value: val } })}
                      searchPlaceholder="Cari golongan ASN atau skema belanja pegawai..."
                      entityNoun="skema pegawai"
                      triggerClassName="bg-white border border-purple-200"
                      accent="purple"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Kelompok Penerima / Daftar GPP
                      </label>
                      <input
                        type="text"
                        name="rekanan_nama"
                        value={formData.rekanan_nama}
                        onChange={handleInputChange}
                        placeholder="Misal: PNS & PPPK BPS Kab. Sambas"
                        className="w-full px-3 py-1.5 bg-white border border-purple-200 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Keterangan / Nomor Daftar (Opsional)
                      </label>
                      <input
                        type="text"
                        name="rekanan_alamat"
                        value={formData.rekanan_alamat}
                        onChange={handleInputChange}
                        placeholder="Bulan / Referensi GPP"
                        className="w-full px-3 py-1.5 bg-white border border-purple-200 rounded-xl text-xs"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-150 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <p className="font-bold text-purple-900">
                      {(formData.kode_akun === '524111' || formData.kode_akun === '524113' || currentAccount.kategori === 'Transport')
                        ? 'Profil Rekanan / Pelaksana Transport & Pajak:'
                        : `Profil Rekanan & Pajak (${currentAccount.kategori}):`}
                    </p>
                    {formData.petugas_lapangan.length > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                        {formData.petugas_lapangan.length} Pelaksana Terdaftar (Step 1)
                      </span>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Tipe Rekanan / Skema Perpajakan Transaksi:
                    </label>
                    <SearchableOptionSelect
                      options={getOrderedRekananOptions(formData.kode_akun).map(opt => ({
                        value: opt.value,
                        label: opt.label,
                        badge: opt.taxBadge,
                        badgeTone: opt.badgeTone,
                        isRecommended: opt.isRecommendedGroup,
                        group: opt.group,
                        description: opt.description
                      }))}
                      value={formData.rekanan_type}
                      onChange={(val) => handleInputChange({ target: { name: 'rekanan_type', value: val } })}
                      searchPlaceholder="Ketik nama rekanan, jenis transaksi, atau tarif PPh/PPN..."
                      entityNoun="skema rekanan"
                      triggerClassName="bg-white border border-purple-200"
                      accent="purple"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        {formData.rekanan_type === 'perjadin_perorangan'
                          ? 'Nama Pelaksana / Koordinator (Opsional)'
                          : 'Nama Rekanan / Penyedia / Hotel / Toko'}
                      </label>
                      <input
                        type="text"
                        name="rekanan_nama"
                        value={formData.rekanan_nama}
                        onChange={handleInputChange}
                        placeholder={
                          formData.rekanan_type === 'perjadin_perorangan'
                            ? (formData.petugas_lapangan.length > 0 ? 'Sesuai daftar petugas di Step 1' : 'Nama pegawai / mitra pelaksana')
                            : formData.rekanan_type === 'hotel_penginapan' || formData.rekanan_type === 'paket_meeting'
                            ? 'Misal: Hotel Mahkota / Pantura Jaya'
                            : formData.rekanan_type === 'kurir'
                            ? 'Misal: PT. Pos Indonesia / JNE'
                            : formData.rekanan_type === 'daya_jasa'
                            ? 'Misal: PT. PLN (Persero) / PDAM / Telkom'
                            : 'Misal: CV. Sambas Jaya / Toko Mitra'
                        }
                        className="w-full px-3 py-1.5 bg-white border border-purple-200 rounded-xl text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        NPWP / NIK Rekanan (Opsional)
                      </label>
                      <input
                        type="text"
                        name="rekanan_npwp"
                        value={formData.rekanan_npwp}
                        onChange={handleInputChange}
                        placeholder="Nomor NPWP (15/16 digit) atau NIK"
                        className="w-full px-3 py-1.5 bg-white border border-purple-200 rounded-xl text-xs font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Alamat / Lokasi Tujuan / Keterangan Rekanan (Opsional)
                    </label>
                    <input
                      type="text"
                      name="rekanan_alamat"
                      value={formData.rekanan_alamat}
                      onChange={handleInputChange}
                      placeholder="Misal: Jl. Pembangunan, Kab. Sambas / Kec. Tujuan"
                      className="w-full px-3 py-1.5 bg-white border border-purple-200 rounded-xl text-xs"
                    />
                  </div>

                  {(formData.rekanan_type === 'kurir' || formData.kode_akun === '521114') && (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Tarif PPN Jasa Pengiriman:
                      </label>
                      <SearchableOptionSelect
                        options={[
                          { value: '1', label: 'Besaran Tertentu Jasa Pengiriman / Pos', badge: 'PPN 1,1%', badgeTone: 'purple', description: 'Sesuai PMK 71/PMK.03/2022 untuk jasa kurir & pos' },
                          { value: '11', label: 'Tarif Umum PPN', badge: 'PPN 11%', badgeTone: 'indigo', description: 'Pengenaan tarif PPN standar 11% x DPP' },
                        ]}
                        value={formData.tarif_ppn}
                        onChange={(val) => handleInputChange({ target: { name: 'tarif_ppn', value: val } })}
                        searchPlaceholder="Cari tarif PPN pengiriman..."
                        entityNoun="tarif PPN"
                        triggerClassName="bg-white border border-purple-200"
                        accent="purple"
                      />
                    </div>
                  )}

                  {!['perjadin_perorangan', 'tiket_transport', 'hotel_penginapan', 'daya_jasa', 'usaha_kecil_non_pkp'].includes(formData.rekanan_type) && (
                    <div className="flex flex-wrap items-center gap-4 pt-1">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          name="is_pkp"
                          checked={formData.is_pkp}
                          onChange={handleInputChange}
                          className="rounded text-purple-600"
                        />
                        <span>Pengusaha Kena Pajak (PKP — PPN)</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          name="has_npwp"
                          checked={formData.has_npwp}
                          onChange={handleInputChange}
                          className="rounded text-purple-600"
                        />
                        <span>Memiliki NPWP (Tarif Normal vs Non-NPWP 2×)</span>
                      </label>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="p-5 rounded-3xl bg-gradient-to-br from-purple-900 to-indigo-950 text-white shadow-lg space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-purple-200 border-b border-purple-800/60 pb-2">
                Hasil Hitungan Tax Engine
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1">
                  <span className="text-purple-200">Jumlah Bruto:</span>
                  <span className="font-mono font-bold">Rp {taxResult.bruto.toLocaleString('id-ID')}</span>
                </div>
                {taxResult.dpp > 0 && taxResult.dpp !== taxResult.bruto && (
                  <div className="flex justify-between py-1 text-purple-200">
                    <span>Dasar Pengenaan Pajak (DPP):</span>
                    <span className="font-mono">Rp {taxResult.dpp.toLocaleString('id-ID')}</span>
                  </div>
                )}
                {taxResult.ppn > 0 && (
                  <div className="flex justify-between py-1 text-purple-200">
                    <span>PPN ({formData.tarif_ppn === '1' || formData.rekanan_type === 'kurir' ? '1,1%' : '11%'}):</span>
                    <span className="font-mono">Rp {taxResult.ppn.toLocaleString('id-ID')}</span>
                  </div>
                )}
                {taxResult.pph21 > 0 && (
                  <div className="flex justify-between py-1 text-amber-300">
                    <span>PPh 21:</span>
                    <span className="font-mono">- Rp {taxResult.pph21.toLocaleString('id-ID')}</span>
                  </div>
                )}
                {taxResult.pph22 > 0 && (
                  <div className="flex justify-between py-1 text-amber-300">
                    <span>PPh 22:</span>
                    <span className="font-mono">- Rp {taxResult.pph22.toLocaleString('id-ID')}</span>
                  </div>
                )}
                {taxResult.pph23 > 0 && (
                  <div className="flex justify-between py-1 text-amber-300">
                    <span>PPh 23:</span>
                    <span className="font-mono">- Rp {taxResult.pph23.toLocaleString('id-ID')}</span>
                  </div>
                )}
                {taxResult.pph4_2 > 0 && (
                  <div className="flex justify-between py-1 text-amber-300">
                    <span>PPh Final Pasal 4(2):</span>
                    <span className="font-mono">- Rp {taxResult.pph4_2.toLocaleString('id-ID')}</span>
                  </div>
                )}
                <div className="flex justify-between py-1.5 border-t border-purple-800 text-rose-300">
                  <span>Total Potongan Pajak:</span>
                  <span className="font-mono font-bold">- Rp {taxResult.totalPotongan.toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between py-2 border-t border-purple-700 font-extrabold text-sm text-emerald-300">
                  <span>Jumlah Pembayaran Netto:</span>
                  <span className="font-mono text-base">Rp {taxResult.netto.toLocaleString('id-ID')}</span>
                </div>
              </div>
              {taxResult.meterai > 0 && (
                <div className="px-3 py-1.5 rounded-xl bg-amber-400/20 border border-amber-300/30 text-[11px] text-amber-200 font-semibold">
                  Wajib Bea Meterai Rp 10.000 (transaksi &gt; Rp 5.000.000)
                </div>
              )}
              {taxResult.notes && taxResult.notes.length > 0 && (
                <div className="text-[10px] text-purple-200 space-y-0.5 pt-2 border-t border-purple-800/60">
                  {taxResult.notes.map((n, i) => (
                    <div key={i}>• {n}</div>
                  ))}
                </div>
              )}
              <p className="text-[10px] text-purple-300 pt-1">
                * Mekanisme LS/GUP ditetapkan oleh Bendahara. Nomor SPM resmi dari SAKTI diisi khusus oleh PPSPM.
              </p>
            </div>
          </div>

          {isOverBudget && selectedPok && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-3 text-xs text-red-900">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold">Peringatan: Nominal Bruto Melebihi Sisa Pagu POK Bebas!</p>
                <p className="mt-0.5 text-red-700 leading-relaxed">
                  Nominal Bruto (<strong>Rp {effectiveBruto.toLocaleString('id-ID')}</strong>) melebihi sisa anggaran tersedia pada akun <strong>{selectedPok.kodeAkun}</strong> (Sisa bebas: <strong>Rp {selectedPok.sisaSetelahKomitmen.toLocaleString('id-ID')}</strong>).
                </p>
              </div>
            </div>
          )}

          <div className="flex justify-between pt-4 border-t border-purple-50">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-5 py-2.5 rounded-xl border border-purple-200 hover:bg-purple-50 text-purple-900 font-bold text-xs"
            >
              ← Kembali ke Step 1
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-6 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs flex items-center gap-2 shadow-md transition"
            >
              <span>Lanjut: Checklist Berkas & Simpan</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 3: CHECKLIST BERKAS & SIMPAN DRAFT / AJUKAN KE PPK */}
      {/* ===================================================================== */}
      {step === 3 && (
        <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-5 animate-in fade-in">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-purple-700" />
              <span>Langkah 3: Checklist Kelengkapan Berkas ({formData.kode_akun}{formData.sub_jenis ? ` • ${formData.sub_jenis}` : ''})</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Daftar berkas mengikuti Kartu Kendali terbaru untuk akun <strong>{formData.kode_akun}</strong> (SPK &amp; BAST dikecualikan — dikelola terpisah di Manajemen Mitra). Jika kegiatan belum dimulai, tekan <strong>Simpan Draft Pra-Kegiatan</strong> terlebih dahulu lalu lengkapi upload berkas via <strong>Edit SPJ</strong>.
            </p>
            {archiveSyaratList.length > 0 && (
              <p className="text-[11px] text-purple-800 bg-purple-50 border border-purple-200 rounded-xl px-3 py-2 mt-2">
                <strong>Catatan Tahap Pencairan / Pengarsipan:</strong> Berkas pasca-pencairan ({archiveSyaratList.join(', ')}) tidak diunggah saat pengajuan awal — baru muncul dan diisi otomatis saat berkas memasuki tahap <strong>Pencairan / Pengarsipan</strong>.
              </p>
            )}
          </div>

          {currentAccount.subJenis && currentAccount.subJenis.length > 0 && (
            <div className="p-3.5 rounded-2xl bg-purple-50/60 border border-purple-200 space-y-2">
              <p className="text-[11px] font-extrabold text-purple-950 uppercase tracking-wider">
                Pilih Kolom / Sub-Jenis Kartu Kendali ({formData.kode_akun}):
              </p>
              <div className="flex flex-wrap gap-2">
                {currentAccount.subJenis.map((sj) => {
                  const isActive = formData.sub_jenis === sj || (!formData.sub_jenis && currentAccount.subJenis[0] === sj);
                  return (
                    <button
                      key={sj}
                      type="button"
                      onClick={() => setFormData(prev => ({ ...prev, sub_jenis: sj }))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                        isActive
                          ? 'bg-purple-800 text-white border-purple-800 shadow-xs'
                          : 'bg-white text-purple-900 border-purple-200 hover:bg-purple-100'
                      }`}
                    >
                      {sj}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {Array.isArray(currentAccount.dokPengadaan) && (!formData.sub_jenis || formData.sub_jenis.includes('(Hotel)')) && (
            <details className="p-3 rounded-2xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-950">
              <summary className="font-bold cursor-pointer">
                Rincian Kelengkapan Berkas Pengadaan Akun {formData.kode_akun} ({DOK_PENGADAAN_524114.length} Item — tanpa BAST)
              </summary>
              <ol className="list-decimal pl-5 mt-2 grid grid-cols-1 md:grid-cols-2 gap-1 text-[11px]">
                {DOK_PENGADAAN_524114.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ol>
            </details>
          )}

          {isEditMode && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
              <label className="block text-xs font-extrabold text-amber-950 mb-1">
                Catatan Perubahan (Tercatat di Audit Trail)
              </label>
              <input
                type="text"
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="w-full px-3.5 py-2 bg-white border border-amber-300 rounded-xl text-xs"
                placeholder="Misal: Tambah 1 petugas PPL & penyesuaian volume dokumen"
              />
            </div>
          )}

          <div className="space-y-2.5">
            {activeSyaratList.map((doc, idx) => {
              const fileMeta = uploadedDocs[doc];
              const isUploaded = Boolean(fileMeta);
              return (
                <div
                  key={idx}
                  className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                    isUploaded
                      ? 'bg-emerald-50/70 border-emerald-300'
                      : 'bg-purple-50/20 border-purple-100 hover:border-purple-300'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs shrink-0 ${
                      isUploaded ? 'bg-emerald-600 text-white' : 'bg-purple-200 text-purple-800'
                    }`}>
                      {isUploaded ? <CheckCircle2 className="w-5 h-5" /> : idx + 1}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-xs text-slate-800">{doc}</p>
                      {isUploaded ? (
                        <p className="text-[10px] text-emerald-700 font-medium truncate">
                          Telah diunggah: <strong>{fileMeta.fileName}</strong> • {formatFileSize(fileMeta.fileSize)} ({fileMeta.uploadedAt})
                        </p>
                      ) : (
                        <p className="text-[10px] text-slate-400">Format: PDF, JPG, PNG, XLSX (maks 25 MB)</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                    {isUploaded && (
                      <>
                        <button
                          type="button"
                          onClick={() => setPreviewDoc({ docName: doc, ...fileMeta })}
                          className="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 hover:bg-emerald-100 text-emerald-800 text-xs font-bold flex items-center gap-1.5 transition"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Lihat</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveUploadedFile(doc)}
                          title="Hapus file"
                          className="p-1.5 rounded-xl bg-white border border-red-200 hover:bg-red-50 text-red-600 transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                    <label
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                        isUploaded
                          ? 'bg-emerald-200 hover:bg-emerald-300 text-emerald-900'
                          : 'bg-purple-100 hover:bg-purple-200 text-purple-900'
                      }`}
                    >
                      <UploadCloud className="w-3.5 h-3.5" />
                      <span>{isUploaded ? 'Ganti File' : 'Pilih & Unggah'}</span>
                      <input
                        type="file"
                        accept=".pdf,image/*,.xlsx,.xls"
                        className="hidden"
                        onChange={(e) => handleRealFileUpload(doc, e)}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-6 border-t border-purple-50">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-purple-200 hover:bg-purple-50 text-purple-900 font-bold text-xs"
            >
              ← Kembali
            </button>

            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-end">
              {(!isEditMode || existingEditTx?.status_dokumen === 'Draft' || existingEditTx?.status_dokumen === 'Perlu Perbaikan') && (
                <button
                  type="button"
                  onClick={() => handleSubmit('Draft')}
                  className="flex-1 sm:flex-none px-5 py-3 rounded-2xl bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold text-xs flex items-center justify-center gap-2 transition"
                >
                  <Save className="w-4 h-4" />
                  <span>{isEditMode ? 'Simpan Perubahan Draft' : 'Simpan Draft Pra-Kegiatan'}</span>
                </button>
              )}

              {isEditMode && existingEditTx?.status_dokumen !== 'Draft' ? (
                <button
                  type="button"
                  onClick={() => handleSubmit(existingEditTx.status_dokumen)}
                  className="flex-1 sm:flex-none px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-extrabold text-xs shadow-lg flex items-center justify-center gap-2 transition"
                >
                  <CheckCircle2 className="w-4 h-4 text-amber-300" />
                  <span>Simpan Perubahan SPJ ({existingEditTx.status_dokumen})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSubmit('Di PPK')}
                  className="flex-1 sm:flex-none px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-extrabold text-xs shadow-lg shadow-purple-600/25 flex items-center justify-center gap-2 transition active:scale-98"
                >
                  <CheckCircle2 className="w-4 h-4 text-amber-300" />
                  <span>Ajukan ke Meja PPK</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal Konfirmasi In-App jika Melebihi Pagu POK */}
      {confirmOverBudgetModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white rounded-3xl p-6 shadow-2xl space-y-4 border border-rose-100">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900">Peringatan Sisa Pagu RPD</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Nominal Bruto (<strong>Rp {effectiveBruto.toLocaleString('id-ID')}</strong>) melebihi sisa pagu RKK SAKTI akun{' '}
                  <strong>{selectedPok?.kodeAkun}</strong> (Rp {Number(selectedPok?.sisaSetelahKomitmen || 0).toLocaleString('id-ID')}). Tetap lanjutkan pengiriman berkas?
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmOverBudgetModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50"
              >
                Batal & Periksa Lagi
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextStatus = confirmOverBudgetModal;
                  setConfirmOverBudgetModal(null);
                  executeSaveOrSubmit(nextStatus);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                Ya, Tetap Ajukan
              </button>
            </div>
          </div>
        </div>
      )}

      <DocumentViewerModal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        docInfo={previewDoc}
      />

      <PdfMitraImportModal
        isOpen={isPdfImportOpen}
        initialMode={isCurrentTranslok ? 'translok' : 'honor'}
        mitraList={mitraMasterList}
        pegawaiList={pegawaiList}
        existingUids={formData.petugas_lapangan.map(p => p.uid)}
        defaultHargaSatuan={bulkHargaSatuan}
        sbmConfig={sbmConfig}
        monthlyHonorByPerson={monthlyHonorByPerson}
        onClose={() => setIsPdfImportOpen(false)}
        onConfirmImport={handleConfirmPdfImport}
      />
    </div>
  );
}
