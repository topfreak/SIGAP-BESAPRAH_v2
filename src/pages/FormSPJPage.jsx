import React, { useState, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  FilePlus2,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  UploadCloud,
  AlertTriangle,
  Save,
  Eye,
  Trash2,
  Layers,
  Filter,
  Users2,
  UserPlus,
  X,
  Search
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useNotification } from '../context/NotificationContext';
import { usePok } from '../context/PokContext';
import { KODE_AKUN_LIST, TIM_KERJA_LIST, getSyaratDokumenByAkun } from '../lib/seedData';
import { calculateTaxes } from '../lib/taxEngine';
import { documentVault, formatFileSize } from '../lib/documentVault';
import { loadMitraList } from '../lib/mitraData';
import { NAMA_BULAN_SINGKAT } from '../lib/pokRpdData';
import DocumentViewerModal from '../components/common/DocumentViewerModal';

/**
 * Ekstrak segmen Kode Kegiatan, KRO, RO dari data akun POK RKK SAKTI
 * Contoh outputKode: "2898.BMA.007" -> { kegiatan: "2898", kro: "BMA", ro: "007" }
 */
function parseOutputSegments(acc) {
  const parts = String(acc?.outputKode || '').split('.');
  const kegiatan = acc?.kegiatanKode || parts[0] || '';
  const kro = acc?.kroKode || parts[1] || '';
  const ro = acc?.roKode || parts[2] || '';
  return { kegiatan, kro, ro };
}

export default function FormSPJPage() {
  const navigate = useNavigate();
  const { currentUser, addTransaction, pegawaiList } = useAuth();
  const { addNotification } = useNotification();
  const { pokAccounts, getAccountById } = usePok();

  const [step, setStep] = useState(1);

  const mitraMasterList = useMemo(() => loadMitraList(), []);

  // Filter Mandiri Hierarkis RPD (4 Tingkat hingga Detail Terkecil)
  const [filterKegiatan, setFilterKegiatan] = useState('');
  const [filterKro, setFilterKro] = useState('');
  const [filterRo, setFilterRo] = useState('');
  const [filterKomponen, setFilterKomponen] = useState('');
  const [filterSubKomponen, setFilterSubKomponen] = useState('');
  const [filterAkunBelanja, setFilterAkunBelanja] = useState('');
  const [searchDetailQuery, setSearchDetailQuery] = useState('');

  // Form state (Tanpa Surat Tugas & Tanpa Mekanisme LS/GUP di awal; ditentukan oleh Bendahara)
  const [formData, setFormData] = useState({
    uraian_kegiatan: '',
    tim_kerja: currentUser?.tim_kerja && currentUser.tim_kerja !== '-' ? currentUser.tim_kerja : 'Sosial',
    pok_account_id: '',
    pok_item_deskripsi: '',
    pok_item_volume: '',
    kode_akun: '521213',
    sub_jenis: 'Honor Petugas Lapangan / Mitra',
    nominal_bruto: 1500000,
    rekanan_type: 'toko',
    penerima_pns_gol: '',
    is_mitra_non_pns: true,
    has_npwp: true,
    is_pkp: true,
    tarif_ppn: '11',
    tanggal_mulai_kegiatan: new Date().toISOString().split('T')[0],
    tanggal_selesai_kegiatan: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    catatan: '',
    // Personel Terintegrasi dalam 1 Kegiatan SPJ
    pj_kegiatan_nip:
      currentUser?.role === 'pj_kegiatan'
        ? currentUser?.nip_baru
        : pegawaiList.find(p => p.role === 'pj_kegiatan')?.nip_baru || pegawaiList[0]?.nip_baru || '',
    pengawas_id: currentUser?.nip_baru || pegawaiList[0]?.nip_baru || '',
    pengawas_nama: currentUser?.nama || pegawaiList[0]?.nama || '',
    petugas_lapangan: [] // [{ uid, isMitra, mitra_id, sobat_id, nip, nama, kecamatan, peran_kegiatan, target_volume, nominal_honor }]
  });

  // Selector tambah petugas lapangan cepat
  const [selectedMitraAddId, setSelectedMitraAddId] = useState('');
  const [selectedPegawaiAddNip, setSelectedPegawaiAddNip] = useState('');

  // Uploaded real files metadata keyed by docName
  const [uploadedDocs, setUploadedDocs] = useState({});
  const [previewDoc, setPreviewDoc] = useState(null);

  // Memperkaya list akun POK dengan segmen terparsed
  const enrichedPokAccounts = useMemo(() => {
    return pokAccounts.map(acc => {
      const seg = parseOutputSegments(acc);
      return { ...acc, _seg: seg };
    });
  }, [pokAccounts]);

  // Opsi filter mandiri tiap tingkat (menyaring sesuai pilihan tingkat di atasnya bila dipilih, tetap bisa dipilih mandiri)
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

  // Daftar RPD terfilter hingga rincian detail terkecil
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

  // Current selected POK Budget Account
  const selectedPok = useMemo(() => {
    return getAccountById(formData.pok_account_id) || null;
  }, [formData.pok_account_id, getAccountById]);

  // Aturan MAK & Daftar Syarat Dokumen berdasarkan Akun + SubJenis
  const currentAccount = useMemo(() => {
    return KODE_AKUN_LIST.find(a => a.kode === formData.kode_akun) || {
      kode: formData.kode_akun,
      nama: selectedPok?.namaAkun || 'Belanja Operasional / Anggaran SAKTI',
      kategori: formData.kode_akun?.startsWith('524') ? 'Transport' : formData.kode_akun?.startsWith('5212') ? 'Honor' : 'Pengadaan',
      subJenis: [],
      syarat: getSyaratDokumenByAkun(formData.kode_akun, formData.sub_jenis)
    };
  }, [formData.kode_akun, formData.sub_jenis, selectedPok]);

  const activeSyaratList = useMemo(() => {
    return getSyaratDokumenByAkun(formData.kode_akun, formData.sub_jenis);
  }, [formData.kode_akun, formData.sub_jenis]);

  const isOverBudget = selectedPok ? Number(formData.nominal_bruto) > selectedPok.sisaSetelahKomitmen : false;

  const taxResult = calculateTaxes({
    kodeAkun: formData.kode_akun,
    kategori: currentAccount.kategori,
    nominal: formData.nominal_bruto,
    isPKP: formData.is_pkp,
    rekananType: formData.rekanan_type,
    penerimaPnsGol: formData.penerima_pns_gol || null,
    isMitraNonPns: formData.is_mitra_non_pns,
    hasNPWP: formData.has_npwp,
    tarifPpnKhusus: formData.tarif_ppn
  });

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  // Memilih item detail terkecil dari Daftar RPD (otomatis mengisi kode akun, rincian, dan nominal)
  const handleSelectRpdItem = (acc, itemDetail = null) => {
    const matchingMak = KODE_AKUN_LIST.find(k => k.kode === acc.kodeAkun);
    const defaultSubJenis = matchingMak?.subJenis?.[0] || '';
    const detailDesk = itemDetail?.deskripsi || acc.items?.[0]?.deskripsi || acc.namaAkun;
    const defaultNominal = itemDetail?.jumlah
      ? Math.min(Number(itemDetail.jumlah), Math.max(Number(acc.sisaSetelahKomitmen || itemDetail.jumlah), 0)) || Number(itemDetail.jumlah)
      : Number(acc.sisaSetelahKomitmen || acc.pagu || 0);

    setFormData(prev => ({
      ...prev,
      pok_account_id: acc.id,
      pok_item_deskripsi: detailDesk,
      pok_item_volume: itemDetail ? `${itemDetail.volume} ${itemDetail.satuan}` : '',
      kode_akun: acc.kodeAkun,
      sub_jenis: defaultSubJenis,
      tim_kerja: acc.timKerja || prev.tim_kerja,
      uraian_kegiatan: `${acc.outputNama} — ${detailDesk}`,
      nominal_bruto: defaultNominal > 0 ? defaultNominal : prev.nominal_bruto
    }));
  };

  // Tambah Personel Lapangan (Mitra atau Pegawai)
  const handleAddMitraPetugas = () => {
    if (!selectedMitraAddId) return;
    const m = mitraMasterList.find(x => x.id === selectedMitraAddId);
    if (!m) return;
    const uid = `mitra-${m.id}`;
    if (formData.petugas_lapangan.some(p => p.uid === uid)) return;

    setFormData(prev => ({
      ...prev,
      petugas_lapangan: [
        ...prev.petugas_lapangan,
        {
          uid,
          isMitra: true,
          mitra_id: m.id,
          sobat_id: m.sobat_id,
          nama: m.nama,
          kecamatan: m.kecamatan,
          peran_kegiatan: m.posisi_default || 'PPL',
          target_volume: '10 Dokumen / Ruta',
          nominal_honor: 1750000
        }
      ]
    }));
    setSelectedMitraAddId('');
  };

  const handleAddPegawaiPetugas = () => {
    if (!selectedPegawaiAddNip) return;
    const p = pegawaiList.find(x => x.nip_baru === selectedPegawaiAddNip);
    if (!p) return;
    const uid = `peg-${p.nip_baru}`;
    if (formData.petugas_lapangan.some(x => x.uid === uid)) return;

    setFormData(prev => ({
      ...prev,
      petugas_lapangan: [
        ...prev.petugas_lapangan,
        {
          uid,
          isMitra: false,
          nip: p.nip_baru,
          nama: p.nama,
          kecamatan: 'Kab. Sambas',
          peran_kegiatan: 'Petugas / Tim Pelaksana',
          target_volume: 'Sesuai Surat Tugas / SK',
          nominal_honor: 0
        }
      ]
    }));
    setSelectedPegawaiAddNip('');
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
      petugas_lapangan: prev.petugas_lapangan.map(p => (p.uid === uid ? { ...p, [field]: value } : p))
    }));
  };

  // Unggah file asli ke IndexedDB Document Vault
  const handleRealFileUpload = async (docName, e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 25 * 1024 * 1024) {
      alert('Ukuran file maksimal 25 MB per dokumen.');
      return;
    }

    const fileId = `doc-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    try {
      await documentVault.saveFile(fileId, file);
      setUploadedDocs(prev => ({
        ...prev,
        [docName]: {
          docName,
          fileId,
          fileName: file.name,
          fileSize: file.size,
          fileType: file.type,
          uploadedAt: new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
        }
      }));
    } catch (err) {
      alert('Gagal menyimpan berkas dokumen: ' + err.message);
    }
  };

  const handleRemoveUploadedFile = async (docName) => {
    const existing = uploadedDocs[docName];
    if (existing?.fileId) {
      await documentVault.deleteFile(existing.fileId);
    }
    setUploadedDocs(prev => {
      const next = { ...prev };
      delete next[docName];
      return next;
    });
  };

  const handleSubmit = (targetStatus = 'Di PPK') => {
    if (!formData.pok_account_id) {
      alert('Silakan pilih item RPD / Mata Anggaran POK pada Langkah 1 terlebih dahulu.');
      setStep(1);
      return;
    }

    if (targetStatus !== 'Draft' && isOverBudget) {
      const confirmOver = window.confirm(
        `PERINGATAN PAGU: Nilai pengajuan (Rp ${Number(formData.nominal_bruto).toLocaleString('id-ID')}) melebihi sisa pagu RKK SAKTI akun ${selectedPok?.kodeAkun} (Rp ${selectedPok?.sisaSetelahKomitmen?.toLocaleString('id-ID')}). Tetap lanjutkan?`
      );
      if (!confirmOver) return;
    }

    const pj = pegawaiList.find(p => p.nip_baru === formData.pj_kegiatan_nip) || currentUser;
    const isDirectDraft = targetStatus === 'Draft';
    const uploadedCount = Object.keys(uploadedDocs).length;
    const totalSyarat = activeSyaratList.length;

    const newTx = {
      id: `spj-${Date.now()}`,
      no_pengajuan: `SPJ-${Date.now().toString().slice(-5)}`,
      no_spm_spp: `00${Math.floor(100 + Math.random() * 900)}A`,
      pok_account_id: formData.pok_account_id || null,
      pok_output_nama: selectedPok?.outputNama || '',
      pok_item_deskripsi: formData.pok_item_deskripsi || '',
      pok_hierarchy: selectedPok
        ? {
            kegiatanKode: selectedPok.kegiatanKode,
            kroKode: parseOutputSegments(selectedPok).kro,
            roKode: parseOutputSegments(selectedPok).ro,
            komponenKode: selectedPok.komponenKode,
            subKomponenKode: selectedPok.subKomponenKode,
            kodeAkun: selectedPok.kodeAkun
          }
        : null,
      kategori_belanja: currentAccount.kategori,
      kode_akun: formData.kode_akun,
      sub_jenis: formData.sub_jenis || '',
      uraian_kegiatan: formData.uraian_kegiatan.trim() || (selectedPok ? `${selectedPok.outputNama} (${selectedPok.namaAkun})` : 'Pengajuan SPJ Baru'),
      tim_kerja: formData.tim_kerja,

      // Delegated Drafting & Personel Terintegrasi dalam 1 Kegiatan SPJ
      pj_kegiatan_nip: formData.pj_kegiatan_nip,
      pj_nama: pj?.nama || currentUser?.nama,
      pengaju_nip: currentUser?.nip_baru,
      pengaju_nama: currentUser?.nama,
      personel_kegiatan: {
        pj: { nip: formData.pj_kegiatan_nip, nama: pj?.nama || currentUser?.nama },
        pengawas: { id: formData.pengawas_id, nama: formData.pengawas_nama },
        petugas_lapangan: formData.petugas_lapangan
      },

      // Mekanisme pembayaran belum dipilih di tahap pengajuan; baru ditentukan di Meja Bendahara
      mekanisme_ls_gup: 'BELUM_DITENTUKAN',
      jumlah_pengeluaran: taxResult.bruto,
      jumlah_potongan: taxResult.totalPotongan,
      jumlah_pembayaran: taxResult.netto,

      // Status & Meja
      status_dokumen: isDirectDraft ? 'Draft' : 'Di PPK',
      posisi_dokumen: isDirectDraft ? 'Draf Baru' : 'Di PPK',
      meja_berkas: isDirectDraft
        ? 'Meja PJ Kegiatan (Draf Pengajuan)'
        : 'Meja PPK (Peninjauan Komitmen & SPP)',

      kelengkapan_dokumen: uploadedCount >= Math.min(3, totalSyarat) ? 'LENGKAP' : 'BELUM LENGKAP',
      uploaded_docs: uploadedDocs,
      tanggal_terima: new Date().toISOString().split('T')[0],
      tanggal_mulai_kegiatan: formData.tanggal_mulai_kegiatan,
      tanggal_selesai_kegiatan: formData.tanggal_selesai_kegiatan,
      tanggal_proses: isDirectDraft ? '' : new Date().toISOString().split('T')[0],
      tanggal_sp2d: '',
      catatan_kekurangan: formData.catatan || (uploadedCount === 0 ? 'Berkas digital belum diunggah' : ''),
      review_ppk: isDirectDraft ? 'Draf tersimpan' : 'Menunggu peninjauan komitmen & verifikasi dokumen digital oleh PPK',
      review_ppspm: 'Menunggu',
      review_bdh: 'Menunggu (LS/GUP ditentukan Bendahara)'
    };

    addTransaction(newTx);

    if (!isDirectDraft) {
      addNotification({
        title: 'Pengajuan SPJ Baru di Meja PPK',
        message: `Pengajuan SPJ baru No. ${newTx.no_pengajuan} ("${newTx.uraian_kegiatan}") dengan ${uploadedCount} lampiran siap dicek PPK.`,
        type: 'info',
        category: 'disposisi',
        targetRole: ['ppk', 'superadmin'],
        no_spm: newTx.no_pengajuan,
        transactionId: newTx.id,
        link: `/pengajuan-spj/${newTx.id}`
      });
    }

    navigate(isDirectDraft ? '/pengajuan-spj' : '/pengajuan-spj?tab=Di%20PPK');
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

  return (
    <div className="max-w-5xl mx-auto space-y-6 font-sans">
      {/* Top Breadcrumb */}
      <div className="flex items-center justify-between">
        <Link
          to="/pengajuan-spj"
          className="inline-flex items-center gap-1.5 text-xs text-purple-700 hover:text-purple-900 font-bold"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Daftar Monitoring SPJ</span>
        </Link>
        <span className="text-xs text-slate-400">Alur Terpadu Berbasis RPD & Personel Kegiatan</span>
      </div>

      {/* Header & Stepper */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-[#250b52] to-[#4c1d95] text-white shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-400 text-purple-950 flex items-center justify-center font-bold">
            <FilePlus2 className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold">Buat Pengajuan SPJ Baru</h1>
            <p className="text-xs text-purple-200 mt-0.5">
              Pilih item RPD secara hierarkis (Kegiatan → KRO → RO → Detail), tentukan personel pelaksana, hitung pajak, lalu unggah berkas syarat.
            </p>
          </div>
        </div>

        <div className="mt-6 pt-5 border-t border-purple-800/40 grid grid-cols-4 gap-2 text-center text-xs font-semibold">
          {[
            { s: 1, label: 'Pilih RPD Hierarkis' },
            { s: 2, label: 'Personel Kegiatan' },
            { s: 3, label: 'Nominal & Pajak' },
            { s: 4, label: 'Checklist Berkas' }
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

      {/* ===================================================================== */}
      {/* STEP 1: PILIH DAFTAR RPD DENGAN FILTER HIERARKIS 4 TINGKAT */}
      {/* ===================================================================== */}
      {step === 1 && (
        <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-5 animate-in fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-purple-50 pb-3">
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Langkah 1: Pemilihan Daftar RPD (Penyaringan Hierarkis hingga Detail Terkecil)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Pilih anggaran dari Daftar Penarikan Dana (RPD) terlebih dahulu untuk mengisi otomatis Kode Akun Belanja & rincian kegiatan. Mekanisme LS/GUP akan ditentukan nanti di Meja Bendahara.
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

          {/* 4-Level Independent Cascading Filter Grid */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-purple-50/80 to-indigo-50/50 border border-purple-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-purple-950 flex items-center gap-1.5">
                <Filter className="w-4 h-4 text-purple-700" />
                <span>Filter Mandiri Struktur Anggaran RKK / RPD</span>
              </span>
              <span className="text-[11px] font-bold text-purple-700">
                Ditemukan {filteredPokAccounts.length} akun anggaran
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              {/* 1. Kode Kegiatan */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  1. Kode Kegiatan
                </label>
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
                    <option key={k.kode} value={k.kode}>
                      {k.kode} — {k.nama}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. KRO */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  2. Klasifikasi Rincian Output (KRO)
                </label>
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

              {/* 3. RO */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  3. Rincian Output (RO)
                </label>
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
                    <option key={ro.kode} value={ro.kode}>
                      {ro.kode} — {ro.nama}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tingkat 4: Komponen, Subkomponen, Kode Akun & Pencarian Detail */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs pt-1 border-t border-purple-200/60">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  4a. Komponen
                </label>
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
                    <option key={c.kode} value={c.kode}>
                      {c.kode} — {c.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  4b. Subkomponen
                </label>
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
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  4c. Kode Akun Belanja
                </label>
                <select
                  value={filterAkunBelanja}
                  onChange={(e) => setFilterAkunBelanja(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl font-semibold text-slate-800"
                >
                  <option value="">Semua Kode Akun</option>
                  {akunBelanjaOptions.map(ak => (
                    <option key={ak.kode} value={ak.kode}>
                      {ak.kode} — {ak.nama}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  4d. Cari Item Detail Terkecil
                </label>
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

            {/* Daftar Hasil Akun & Item Detail Terkecil */}
            <div className="max-h-72 overflow-y-auto space-y-2.5 pr-1 pt-1">
              {filteredPokAccounts.slice(0, 40).map(acc => {
                const isAccountSelected = formData.pok_account_id === acc.id;
                const activeMonths = (acc.rpdBulanan || [])
                  .map((v, mIdx) => (v > 0 ? `${NAMA_BULAN_SINGKAT[mIdx]} (${Number(v).toLocaleString('id-ID')})` : null))
                  .filter(Boolean);

                return (
                  <div
                    key={acc.id}
                    className={`p-3.5 rounded-2xl border bg-white transition ${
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

                    {/* Item Rincian Anggaran Terkecil */}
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
                                Vol: {it.volume} {it.satuan} • Pagu Detail: Rp {Number(it.jumlah || 0).toLocaleString('id-ID')}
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

              {filteredPokAccounts.length > 40 && (
                <p className="text-center text-[11px] text-purple-700 font-semibold py-2">
                  Menampilkan 40 akun teratas. Gunakan filter Kegiatan / KRO / RO / Akun di atas untuk mempersempit hasil.
                </p>
              )}
              {filteredPokAccounts.length === 0 && (
                <p className="text-center text-xs text-slate-400 py-6">
                  Tidak ada akun RPD yang cocok dengan kombinasi filter Anda.
                </p>
              )}
            </div>
          </div>

          {/* Ringkasan Item RPD Terpilih + Form Detail Pengajuan */}
          {selectedPok && (
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div className="sm:col-span-2">
                <span className="text-[10px] font-bold text-emerald-800 uppercase block">Item RPD Terpilih (Otomatis Mengisi MAK)</span>
                <p className="font-extrabold text-slate-900 mt-0.5">{formData.pok_item_deskripsi}</p>
                <p className="text-[10px] font-mono text-purple-900 mt-0.5">
                  {selectedPok.outputKode} • Komp {selectedPok.komponenKode}.{selectedPok.subKomponenKode || 'A'} • Akun {selectedPok.kodeAkun}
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

          {/* Informasi Dasar Kegiatan (Tanpa pilih LS/GUP) */}
          <div className="space-y-4 pt-2">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Uraian / Nama Kegiatan SPJ <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="uraian_kegiatan"
                value={formData.uraian_kegiatan}
                onChange={handleInputChange}
                placeholder="Pilih item RPD di atas atau lengkapi uraian kegiatan SPJ"
                required
                className="w-full px-4 py-2.5 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-medium text-slate-800"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Kode Akun Belanja (Otomatis dari RPD)
                </label>
                <input
                  type="text"
                  readOnly
                  value={`${formData.kode_akun} — ${currentAccount.nama}`}
                  className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs font-mono font-bold text-purple-950"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Sub-Jenis Syarat Dokumen
                </label>
                {currentAccount.subJenis && currentAccount.subJenis.length > 0 ? (
                  <select
                    name="sub_jenis"
                    value={formData.sub_jenis}
                    onChange={handleInputChange}
                    className="w-full px-3.5 py-2.5 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-medium text-slate-800"
                  >
                    {currentAccount.subJenis.map(sj => (
                      <option key={sj} value={sj}>{sj}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    readOnly
                    value="Standar Akun Belanja"
                    className="w-full px-3.5 py-2.5 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-600"
                  />
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Tim Kerja / Fungsi BPS
                </label>
                <select
                  name="tim_kerja"
                  value={formData.tim_kerja}
                  onChange={handleInputChange}
                  className="w-full px-3.5 py-2.5 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-medium text-slate-800"
                >
                  {TIM_KERJA_LIST.map(t => (
                    <option key={t.id} value={t.id}>{t.nama}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Tanggal Mulai Kegiatan</label>
                <input
                  type="date"
                  name="tanggal_mulai_kegiatan"
                  value={formData.tanggal_mulai_kegiatan}
                  onChange={handleInputChange}
                  className="w-full px-3.5 py-2.5 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Tanggal Selesai Kegiatan</label>
                <input
                  type="date"
                  name="tanggal_selesai_kegiatan"
                  value={formData.tanggal_selesai_kegiatan}
                  onChange={handleInputChange}
                  className="w-full px-3.5 py-2.5 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Catatan Tambahan</label>
                <input
                  type="text"
                  name="catatan"
                  value={formData.catatan}
                  onChange={handleInputChange}
                  placeholder="Keterangan tambahan (opsional)"
                  className="w-full px-3.5 py-2.5 bg-purple-50/40 border border-purple-200 rounded-xl text-xs"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-4 border-t border-purple-50">
            <button
              type="button"
              onClick={() => {
                if (!formData.pok_account_id) {
                  alert('Silakan klik "Pilih Item RPD" pada salah satu daftar RPD di atas terlebih dahulu.');
                  return;
                }
                setStep(2);
              }}
              className="px-6 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs flex items-center gap-2 shadow-md transition"
            >
              <span>Lanjut: Susunan Personel Kegiatan</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 2: INTEGRASI DATA PERSONEL KEGIATAN (PJ, PENGAWAS, MITRA/PETUGAS) */}
      {/* ===================================================================== */}
      {step === 2 && (
        <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-5 animate-in fade-in">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <Users2 className="w-5 h-5 text-purple-700" />
              <span>Langkah 2: Integrasi Personel Pelaksana Kegiatan (1 Berkas SPJ)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Hubungkan berkas SPJ ini dengan Penanggung Jawab (PJ), Pengawas, serta daftar Petugas Lapangan (Mitra Statistik / Pegawai BPS) yang otomatis tersinkron ke modul Manajemen Mitra & SPK/BAST.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Penanggung Jawab */}
            <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-200">
              <label className="block text-xs font-extrabold text-purple-950 mb-1.5">
                1. Penanggung Jawab (PJ) Kegiatan *
              </label>
              <select
                name="pj_kegiatan_nip"
                value={formData.pj_kegiatan_nip}
                onChange={handleInputChange}
                className="w-full px-3.5 py-2.5 bg-white border border-purple-200 rounded-xl text-xs font-semibold text-slate-800"
              >
                {pegawaiList.map(p => (
                  <option key={p.nip_baru} value={p.nip_baru}>
                    {p.nama} — {p.jabatan_keuangan && p.jabatan_keuangan !== '-' ? p.jabatan_keuangan : p.jabatan}
                  </option>
                ))}
              </select>
            </div>

            {/* Pengawas */}
            <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-200">
              <label className="block text-xs font-extrabold text-indigo-950 mb-1.5">
                2. Pengawas / PML / Koordinator Lapangan
              </label>
              <select
                value={formData.pengawas_id}
                onChange={(e) => {
                  const val = e.target.value;
                  const peg = pegawaiList.find(p => p.nip_baru === val);
                  const mtr = mitraMasterList.find(m => m.id === val);
                  setFormData(prev => ({
                    ...prev,
                    pengawas_id: val,
                    pengawas_nama: peg?.nama || (mtr ? `${mtr.nama} (PML Mitra)` : '')
                  }));
                }}
                className="w-full px-3.5 py-2.5 bg-white border border-indigo-200 rounded-xl text-xs font-semibold text-slate-800"
              >
                <optgroup label="Pegawai BPS Kab. Sambas">
                  {pegawaiList.map(p => (
                    <option key={p.nip_baru} value={p.nip_baru}>
                      {p.nama} (Tim {p.tim_kerja || '-'})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Mitra Pengawas (PML)">
                  {mitraMasterList.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.nama} — Kec. {m.kecamatan} ({m.posisi_default})
                    </option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          {/* 3. Tambah Petugas Lapangan (Mitra & Pegawai) */}
          <div className="p-4 rounded-2xl bg-slate-50/70 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-900">
                3. Daftar Petugas Lapangan (PPL / Mitra / Pelaksana SPD)
              </span>
              <span className="text-[11px] font-bold text-purple-800">
                {formData.petugas_lapangan.length} Orang Terhubung
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {/* Tambah dari Database Mitra */}
              <div className="flex items-center gap-2">
                <select
                  value={selectedMitraAddId}
                  onChange={(e) => setSelectedMitraAddId(e.target.value)}
                  className="flex-1 px-3 py-2 bg-white border border-purple-200 rounded-xl font-medium"
                >
                  <option value="">-- Pilih dari Database Mitra Statistik --</option>
                  {mitraMasterList.map(m => (
                    <option key={m.id} value={m.id}>
                      {m.nama} • Kec. {m.kecamatan} ({m.posisi_default})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddMitraPetugas}
                  className="px-3.5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold flex items-center gap-1 shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>+ Mitra</span>
                </button>
              </div>

              {/* Tambah dari Pegawai BPS */}
              <div className="flex items-center gap-2">
                <select
                  value={selectedPegawaiAddNip}
                  onChange={(e) => setSelectedPegawaiAddNip(e.target.value)}
                  className="flex-1 px-3 py-2 bg-white border border-indigo-200 rounded-xl font-medium"
                >
                  <option value="">-- Atau Pilih Pegawai BPS Kab. Sambas --</option>
                  {pegawaiList.map(p => (
                    <option key={p.nip_baru} value={p.nip_baru}>
                      {p.nama} ({p.jabatan})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleAddPegawaiPetugas}
                  className="px-3.5 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-bold flex items-center gap-1 shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>+ Pegawai</span>
                </button>
              </div>
            </div>

            {/* Tabel Personel Terpilih */}
            {formData.petugas_lapangan.length > 0 ? (
              <div className="bg-white rounded-2xl border border-purple-100 overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-purple-50 text-purple-950 font-bold text-[10px] uppercase">
                    <tr>
                      <th className="py-2.5 px-3">Nama Petugas</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-3">Peran & Target Volume</th>
                      <th className="py-2.5 px-3 text-right">Estimasi Nominal (Rp)</th>
                      <th className="py-2.5 px-3 text-center">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-purple-50">
                    {formData.petugas_lapangan.map(p => (
                      <tr key={p.uid}>
                        <td className="py-2 px-3">
                          <div className="font-bold text-slate-900">{p.nama}</div>
                          <div className="text-[10px] text-slate-500">Wilayah: {p.kecamatan}</div>
                        </td>
                        <td className="py-2 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            p.isMitra ? 'bg-purple-100 text-purple-900' : 'bg-indigo-100 text-indigo-900'
                          }`}>
                            {p.isMitra ? 'Mitra Statistik' : 'Pegawai BPS'}
                          </span>
                        </td>
                        <td className="py-2 px-3 space-y-1">
                          <input
                            value={p.peran_kegiatan}
                            onChange={(e) => handleUpdatePetugasField(p.uid, 'peran_kegiatan', e.target.value)}
                            className="w-full px-2 py-1 border border-slate-200 rounded text-[11px]"
                            placeholder="PPL / PML"
                          />
                          <input
                            value={p.target_volume}
                            onChange={(e) => handleUpdatePetugasField(p.uid, 'target_volume', e.target.value)}
                            className="w-full px-2 py-1 border border-slate-200 rounded text-[11px]"
                            placeholder="Target beban"
                          />
                        </td>
                        <td className="py-2 px-3 text-right">
                          <input
                            type="number"
                            min="0"
                            value={p.nominal_honor}
                            onChange={(e) => handleUpdatePetugasField(p.uid, 'nominal_honor', Number(e.target.value))}
                            className="w-32 px-2 py-1 border border-purple-200 rounded text-right font-mono font-bold"
                          />
                        </td>
                        <td className="py-2 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => handleRemovePetugas(p.uid)}
                            className="p-1 rounded hover:bg-rose-50 text-rose-600"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 italic">
                Belum ada petugas lapangan ditambahkan (opsional bila pengajuan bukan honor/kegiatan lapangan).
              </p>
            )}
          </div>

          <div className="flex justify-between pt-4 border-t border-purple-50">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-5 py-2.5 rounded-xl border border-purple-200 hover:bg-purple-50 text-purple-900 font-bold text-xs"
            >
              ← Kembali ke Pilih RPD
            </button>
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-6 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs flex items-center gap-2 shadow-md transition"
            >
              <span>Lanjut: Pajak & Rincian Biaya</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 3: PAJAK & NOMINAL */}
      {/* ===================================================================== */}
      {step === 3 && (
        <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-6 animate-in fade-in">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Langkah 3: Nilai Pengeluaran & Simulasi Pajak Otomatis
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Akun Terpilih: <strong className="text-purple-900 font-mono">{currentAccount.kode}</strong> — {currentAccount.nama}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">
                  Jumlah Pengeluaran Bruto (Rp) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-purple-400">Rp</span>
                  <input
                    type="number"
                    name="nominal_bruto"
                    value={formData.nominal_bruto}
                    onChange={handleInputChange}
                    min={0}
                    step={1000}
                    className="w-full pl-10 pr-4 py-2.5 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-bold text-slate-800 font-mono"
                  />
                </div>
              </div>

              {currentAccount.kategori === 'Honor' ? (
                <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-150 space-y-3 text-xs">
                  <p className="font-bold text-purple-900">Karakteristik Penerima Honor:</p>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Penerima PNS Golongan (Jika Ada):
                    </label>
                    <select
                      name="penerima_pns_gol"
                      value={formData.penerima_pns_gol}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl text-xs"
                    >
                      <option value="">Non-PNS / Mitra Lapangan</option>
                      <option value="IV">PNS Golongan IV (PPh 21 Final 15%)</option>
                      <option value="III">PNS Golongan III (PPh 21 Final 5%)</option>
                      <option value="II">PNS Golongan II / I (PPh 21 Final 0%)</option>
                    </select>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      name="has_npwp"
                      checked={formData.has_npwp}
                      onChange={handleInputChange}
                      className="rounded text-purple-600"
                    />
                    <span className="text-xs text-slate-700">Penerima memiliki NPWP / NIK Terverifikasi</span>
                  </label>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-purple-50/50 border border-purple-150 space-y-3 text-xs">
                  <p className="font-bold text-purple-900">Profil Rekanan & Pajak:</p>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Tipe Rekanan / Transaksi:
                    </label>
                    <select
                      name="rekanan_type"
                      value={formData.rekanan_type}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 bg-white border border-purple-200 rounded-xl text-xs"
                    >
                      <option value="toko">Toko / Penjual Barang (PPh 22)</option>
                      <option value="catering">Katering Makanan / Konsumsi (Pajak Daerah PB1 / PPh 23)</option>
                      <option value="jasa">Penyedia Jasa Lainnya / Servis (PPh 23)</option>
                      <option value="sewa">Sewa Kendaraan / Gedung (PPh 23 / PPh 4(2))</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-4">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        name="is_pkp"
                        checked={formData.is_pkp}
                        onChange={handleInputChange}
                        className="rounded text-purple-600"
                      />
                      <span>Pengusaha Kena Pajak (PKP)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        name="has_npwp"
                        checked={formData.has_npwp}
                        onChange={handleInputChange}
                        className="rounded text-purple-600"
                      />
                      <span>Memiliki NPWP</span>
                    </label>
                  </div>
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
                {taxResult.ppn > 0 && (
                  <div className="flex justify-between py-1 text-purple-200">
                    <span>PPN (11%):</span>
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
                <div className="flex justify-between py-1.5 border-t border-purple-800 text-rose-300">
                  <span>Total Potongan Pajak:</span>
                  <span className="font-mono font-bold">- Rp {taxResult.totalPotongan.toLocaleString('id-ID')}</span>
                </div>
                <div className="flex justify-between py-2 border-t border-purple-700 font-extrabold text-sm text-emerald-300">
                  <span>Jumlah Pembayaran Netto:</span>
                  <span className="font-mono text-base">Rp {taxResult.netto.toLocaleString('id-ID')}</span>
                </div>
              </div>
              <p className="text-[10px] text-purple-300 pt-1">
                * Catatan: Penentuan mekanisme pembayaran (LS atau GUP) dan verifikasi final pajak dilakukan saat berkas tiba di Meja Bendahara.
              </p>
            </div>
          </div>

          {isOverBudget && selectedPok && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 flex items-start gap-3 text-xs text-red-900">
              <AlertTriangle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold">Peringatan: Nominal Bruto Melebihi Sisa Pagu POK Bebas!</p>
                <p className="mt-0.5 text-red-700 leading-relaxed">
                  Nominal Bruto (<strong>Rp {Number(formData.nominal_bruto || 0).toLocaleString('id-ID')}</strong>) melebihi sisa anggaran tersedia pada akun <strong>{selectedPok.kodeAkun}</strong> (Sisa bebas: <strong>Rp {selectedPok.sisaSetelahKomitmen.toLocaleString('id-ID')}</strong>).
                </p>
              </div>
            </div>
          )}

          <div className="flex justify-between pt-4 border-t border-purple-50">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-5 py-2.5 rounded-xl border border-purple-200 hover:bg-purple-50 text-purple-900 font-bold text-xs"
            >
              ← Kembali
            </button>
            <button
              type="button"
              onClick={() => setStep(4)}
              className="px-6 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs flex items-center gap-2 shadow-md transition"
            >
              <span>Lanjut: Checklist Berkas Dokumen</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 4: CHECKLIST KELENGKAPAN DOKUMEN SESUAI AKUN & SUB-JENIS */}
      {/* ===================================================================== */}
      {step === 4 && (
        <div className="p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-5 animate-in fade-in">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">
              Langkah 4: Checklist Kelengkapan Dokumen ({formData.kode_akun}{formData.sub_jenis ? ` • ${formData.sub_jenis}` : ''})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unggah berkas dokumen asli (PDF, JPG, PNG, atau XLSX, maks 25MB per file). Daftar dokumen mengikuti standar terbaru BPS Kabupaten Sambas ({activeSyaratList.length} syarat).
            </p>
          </div>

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
                        <p className="text-[10px] text-slate-400">Format: PDF, JPG, PNG, XLSX</p>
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
              onClick={() => setStep(3)}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-purple-200 hover:bg-purple-50 text-purple-900 font-bold text-xs"
            >
              ← Kembali
            </button>

            <div className="flex items-center gap-3 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => handleSubmit('Draft')}
                className="flex-1 sm:flex-none px-5 py-3 rounded-2xl bg-purple-100 hover:bg-purple-200 text-purple-900 font-bold text-xs flex items-center justify-center gap-2 transition"
              >
                <Save className="w-4 h-4" />
                <span>Simpan Draf (Meja PJ)</span>
              </button>

              <button
                type="button"
                onClick={() => handleSubmit('Di PPK')}
                className="flex-1 sm:flex-none px-6 py-3 rounded-2xl bg-gradient-to-r from-purple-700 to-indigo-600 hover:from-purple-800 hover:to-indigo-700 text-white font-extrabold text-xs shadow-lg shadow-purple-600/25 flex items-center justify-center gap-2 transition active:scale-98"
              >
                <CheckCircle2 className="w-4 h-4 text-amber-300" />
                <span>Ajukan ke Meja PPK</span>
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
    </div>
  );
}
