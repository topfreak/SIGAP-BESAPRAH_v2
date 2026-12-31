import { useState, useMemo, useEffect, useRef } from 'react';
import {
  FileText,
  X,
  CheckCircle2,
  AlertTriangle,
  Users2,
  UserCheck,
  RefreshCw,
  Coins,
  Calendar,
  MapPin,
  UploadCloud,
  Loader2,
  CreditCard,
} from 'lucide-react';
import SearchableMitraSelect from './SearchableMitraSelect';
import {
  parseFormPermintaanPdf,
  parseSpjTranslokPdf,
  mergeTranslokTwoPdfs,
} from '../../lib/formPermintaanPdfParser';
import {
  resolveMitraIdentity,
  DEFAULT_SBM_CONFIG,
  normalizePeranSbm,
  evaluateSbmHonorStatus,
  getTranslokRatePerTrip,
} from '../../lib/mitraData';

/**
 * Modal import & pratinjau PDF Daftar Petugas:
 * - Mode Honor (1 PDF: FORM - HONOR)
 * - Mode Translok (2 PDF: SPJ Translok / Daftar Biaya Transport Lokal + Form Permintaan Translok)
 * Lengkap dengan peringatan batas SBM per orang/bulan pada mode Honor.
 */
export default function PdfMitraImportModal({
  isOpen,
  initialMode = 'honor',
  importResult: externalImportResult = null,
  mitraList = [],
  pegawaiList = [],
  existingUids = [],
  defaultHargaSatuan = 0,
  sbmConfig = DEFAULT_SBM_CONFIG,
  monthlyHonorByPerson = null,
  onClose,
  onConfirmImport,
}) {
  const [uploadTab, setUploadTab] = useState(initialMode === 'translok' ? 'translok' : 'honor'); // 'honor' | 'translok'
  const [internalImportResult, setInternalImportResult] = useState(null);
  const [translokSpjState, setTranslokSpjState] = useState(null); // { fileName, parsed }
  const [translokFpState, setTranslokFpState] = useState(null); // { fileName, parsed }
  const [honorFileName, setHonorFileName] = useState('');
  const [parsingSlot, setParsingSlot] = useState(''); // '' | 'honor' | 'spj_translok' | 'form_permintaan'
  const [parseError, setParseError] = useState('');

  const honorInputRef = useRef(null);
  const spjTranslokInputRef = useRef(null);
  const fpTranslokInputRef = useRef(null);

  const [translokGranularity, setTranslokGranularity] = useState('per_trip'); // 'per_trip' | 'grouped'
  const [rows, setRows] = useState([]);
  const [massRate, setMassRate] = useState(0);
  const [tujuanRates, setTujuanRates] = useState({});
  const [editingMatchKey, setEditingMatchKey] = useState('');

  const importResult = externalImportResult || internalImportResult;
  const existingUidSet = useMemo(() => new Set(existingUids || []), [existingUids]);

  const hydrateRows = (sourceList, isTranslok, initialRate) =>
    (sourceList || []).map((p) => {
      const vol = Number(p.volume || 1);
      const harga =
        isTranslok && !p.harga_satuan
          ? initialRate
          : Number(p.harga_satuan || 0);
      const sub =
        isTranslok && !p.jumlah
          ? vol * harga
          : Number(p.jumlah != null ? p.jumlah : vol * harga);
      return {
        ...p,
        harga_satuan: harga,
        jumlah: sub,
        selected: p.matchedType !== 'unmatched',
      };
    });

  useEffect(() => {
    if (!isOpen) {
      setInternalImportResult(null);
      setTranslokSpjState(null);
      setTranslokFpState(null);
      setHonorFileName('');
      setParsingSlot('');
      setParseError('');
      setRows([]);
      setEditingMatchKey('');
      setTujuanRates({});
      return;
    }
    setUploadTab(initialMode === 'translok' ? 'translok' : 'honor');
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen || !importResult) {
      setRows([]);
      setEditingMatchKey('');
      setTujuanRates({});
      return;
    }

    const isTranslok = importResult.metadata?.formType === 'TRANSLOK';
    const initialRate = isTranslok ? Number(defaultHargaSatuan || 0) : 0;
    setMassRate(initialRate);
    setTranslokGranularity('per_trip');

    const sourceList =
      isTranslok && importResult.participantsPerTrip?.length > 0
        ? importResult.participantsPerTrip
        : importResult.participants || [];

    setRows(hydrateRows(sourceList, isTranslok, initialRate));
    setTujuanRates({});
    setEditingMatchKey('');
  }, [isOpen, importResult, defaultHargaSatuan]);

  // Gabungkan otomatis ketika 2 file Translok (SPJ Translok + Form Permintaan) sudah terisi
  useEffect(() => {
    if (uploadTab !== 'translok') return;
    if (translokSpjState?.parsed && translokFpState?.parsed) {
      try {
        const merged = mergeTranslokTwoPdfs(translokSpjState.parsed, translokFpState.parsed, {
          mitraList,
          pegawaiList,
        });
        setInternalImportResult(merged);
        setParseError('');
      } catch (err) {
        setParseError(err?.message || 'Gagal menggabungkan SPJ Translok dan Form Permintaan.');
      }
    }
  }, [uploadTab, translokSpjState, translokFpState, mitraList, pegawaiList]);

  const handleUploadHonorPdf = async (e) => {
    const file = e.target.files?.[0];
    if (honorInputRef.current) honorInputRef.current.value = '';
    if (!file) return;

    setParsingSlot('honor');
    setParseError('');
    try {
      const result = await parseFormPermintaanPdf(file, {
        mitraList,
        pegawaiList,
        defaultRate: Number(defaultHargaSatuan || 0),
      });
      if (result.metadata?.formType === 'TRANSLOK') {
        // Jika pengguna mengunggah Form Permintaan Translok di tab Honor, arahkan otomatis ke Tab Translok 2 File
        setUploadTab('translok');
        setTranslokFpState({ fileName: file.name, parsed: result });
        setInternalImportResult(null);
      } else {
        setHonorFileName(file.name);
        setInternalImportResult(result);
      }
    } catch (err) {
      setParseError(err?.message || 'Gagal membaca file PDF Form Honor.');
    } finally {
      setParsingSlot('');
    }
  };

  const handleUploadTranslokFile = async (expectedKind, e) => {
    const file = e.target.files?.[0];
    if (expectedKind === 'spj_translok' && spjTranslokInputRef.current) spjTranslokInputRef.current.value = '';
    if (expectedKind === 'form_permintaan' && fpTranslokInputRef.current) fpTranslokInputRef.current.value = '';
    if (!file) return;

    setParsingSlot(expectedKind);
    setParseError('');
    try {
      // Deteksi otomatis apakah file ini SPJ Translok atau Form Permintaan (aman meski slot tertukar)
      let parsedSpj = null;
      let parsedFp = null;
      try {
        parsedSpj = await parseSpjTranslokPdf(file);
      } catch (_) {
        parsedFp = await parseFormPermintaanPdf(file, {
          mitraList,
          pegawaiList,
          defaultRate: Number(defaultHargaSatuan || 0),
        });
      }

      if (parsedSpj) {
        setTranslokSpjState({ fileName: file.name, parsed: parsedSpj });
      } else if (parsedFp) {
        if (parsedFp.metadata?.formType !== 'TRANSLOK') {
          throw new Error(
            'File kedua yang diunggah adalah FORM - HONOR. Untuk Translok, unggah PDF Form Permintaan Translok (Lampiran Peserta Perjalanan Dinas).'
          );
        }
        setTranslokFpState({ fileName: file.name, parsed: parsedFp });
      }
    } catch (err) {
      setParseError(
        err?.message ||
          'Gagal membaca PDF Translok. Pastikan mengunggah PDF "Daftar Biaya Transport Lokal" (SPJ Translok) atau "Formulir Permintaan Belanja Perjalanan Dinas" (Form Permintaan).'
      );
    } finally {
      setParsingSlot('');
    }
  };

  const handleSwitchGranularity = (nextMode) => {
    if (!importResult) return;
    setTranslokGranularity(nextMode);
    const list =
      nextMode === 'grouped'
        ? importResult.participantsGrouped || importResult.participants
        : importResult.participantsPerTrip || importResult.participants;
    setRows(hydrateRows(list, true, Number(massRate || 0)));
    setEditingMatchKey('');
  };

  const uniqueTujuanList = useMemo(() => {
    const seen = [];
    rows.forEach((r) => {
      const loc = r.tujuanKecamatan;
      if (loc && !seen.includes(loc)) seen.push(loc);
    });
    return seen;
  }, [rows]);

  const selectedRows = useMemo(() => rows.filter((r) => r.selected), [rows]);

  const totalPreviewNominal = useMemo(
    () =>
      selectedRows.reduce(
        (sum, r) => sum + Number(r.jumlah != null ? r.jumlah : Number(r.volume || 0) * Number(r.harga_satuan || 0)),
        0
      ),
    [selectedRows]
  );

  const totalPreviewVolume = useMemo(
    () => selectedRows.reduce((sum, r) => sum + Number(r.volume || 0), 0),
    [selectedRows]
  );

  const unmatchedSelectedCount = useMemo(
    () => selectedRows.filter((r) => r.matchedType === 'unmatched').length,
    [selectedRows]
  );

  // Hitung peringatan SBM Honor (PPL/PML Rp 3.481.000; Pengolahan Rp 3.220.000) & Maksimal Translok (Rp 170.000/kali)
  const sbmSummary = useMemo(() => {
    const isTranslokData = importResult?.metadata?.formType === 'TRANSLOK' || uploadTab === 'translok';
    const maxTranslok = Number(sbmConfig?.maks_translok_per_kali || 170000);

    if (isTranslokData) {
      const overTranslokKeys = new Set();
      const overTranslokList = [];
      selectedRows.forEach((r) => {
        const ratePerTrip = getTranslokRatePerTrip(r);
        if (ratePerTrip > maxTranslok) {
          overTranslokKeys.add(r.importKey);
          overTranslokList.push({
            importKey: r.importKey,
            nama: r.matchedMitra?.nama || r.matchedPegawai?.nama || r.pdfNama,
            ratePerTrip,
            tanggal: r.tanggalMulai || r.tanggalRaw || '-',
            excess: ratePerTrip - maxTranslok,
          });
        }
      });
      return { perKey: new Map(), exceededList: [], overTranslokKeys, overTranslokList, maxTranslok };
    }

    const getKey = (r) => {
      if (r.matchedType === 'pegawai' && r.matchedPegawai) {
        return `peg:${String(r.matchedPegawai.nip_baru || r.matchedPegawai.nama || '').trim().toLowerCase()}`;
      }
      if (r.matchedType === 'mitra' && r.matchedMitra) {
        return resolveMitraIdentity({ mitra_id: r.matchedMitra.id, sobat_id: r.matchedMitra.sobat_id, nama: r.matchedMitra.nama }, mitraList).personKey;
      }
      return `pdf:${String(r.pdfNip || r.pdfNama || r.importKey).trim().toLowerCase()}`;
    };

    const batchByKey = new Map();
    selectedRows.forEach((r) => {
      const k = getKey(r);
      const nom = Number(r.jumlah != null ? r.jumlah : Number(r.volume || 0) * Number(r.harga_satuan || 0));
      const peranNorm = normalizePeranSbm(r.peran, r.customUraian || r.jabatan);
      const cur = batchByKey.get(k) || {
        nama: r.matchedMitra?.nama || r.matchedPegawai?.nama || r.pdfNama,
        batchPpl: 0,
        batchPml: 0,
        batchPengolahan: 0,
      };
      if (peranNorm === 'PENGOLAHAN') cur.batchPengolahan += nom;
      else if (peranNorm === 'PML') cur.batchPml += nom;
      else cur.batchPpl += nom;
      batchByKey.set(k, cur);
    });

    const perKey = new Map();
    const exceededList = [];
    batchByKey.forEach((info, k) => {
      const prev = monthlyHonorByPerson?.get(k);
      const status = evaluateSbmHonorStatus(
        {
          totalPpl: (prev?.totalPpl || 0) + info.batchPpl,
          totalPml: (prev?.totalPml || 0) + info.batchPml,
          totalPengolahan: (prev?.totalPengolahan || 0) + info.batchPengolahan,
        },
        sbmConfig
      );
      perKey.set(k, { ...status, existingOther: prev?.total || 0 });
      if (status.isOver) {
        exceededList.push({ personKey: k, nama: info.nama, ...status, existingOther: prev?.total || 0 });
      }
    });

    return { perKey, exceededList, getKey, overTranslokKeys: new Set(), overTranslokList: [], maxTranslok };
  }, [importResult, uploadTab, sbmConfig, selectedRows, monthlyHonorByPerson, mitraList]);

  if (!isOpen) return null;

  const { metadata } = importResult || {};
  const isTranslok = metadata?.formType === 'TRANSLOK' || uploadTab === 'translok';
  const showPerTripColumns = isTranslok && translokGranularity === 'per_trip';

  const getRowUid = (r) => {
    if (r.matchedType === 'pegawai' && r.matchedPegawai) {
      return `peg-${r.matchedPegawai.nip_baru}`;
    }
    if (r.matchedType === 'mitra' && r.matchedMitra) {
      return `mitra-${r.matchedMitra.id}`;
    }
    return `pdf-unmatched-${r.importKey}`;
  };

  const updateRow = (importKey, patch) => {
    setRows((prev) =>
      prev.map((r) => {
        if (r.importKey !== importKey) return r;
        const next = { ...r, ...patch };
        if ('jumlah' in patch && !('harga_satuan' in patch)) {
          const directSub = Math.max(0, Number(patch.jumlah || 0));
          const vol = Number(next.volume || 1);
          next.jumlah = directSub;
          next.harga_satuan = vol > 0 ? Math.round(directSub / vol) : directSub;
        } else if ('volume' in patch || 'harga_satuan' in patch) {
          next.jumlah = Number(next.volume || 0) * Number(next.harga_satuan || 0);
        }
        return next;
      })
    );
  };

  const handleApplyMassRate = (rateValue = massRate) => {
    const cleanRate = Math.max(0, Number(rateValue || 0));
    setMassRate(cleanRate);
    setRows((prev) =>
      prev.map((r) => ({
        ...r,
        harga_satuan: cleanRate,
        jumlah: Number(r.volume || 1) * cleanRate,
      }))
    );
  };

  const handleApplyTujuanRates = () => {
    setRows((prev) =>
      prev.map((r) => {
        const loc = r.tujuanKecamatan;
        if (!loc || tujuanRates[loc] == null || tujuanRates[loc] === '') return r;
        const rate = Math.max(0, Number(tujuanRates[loc] || 0));
        return {
          ...r,
          harga_satuan: rate,
          jumlah: Number(r.volume || 1) * rate,
        };
      })
    );
  };

  const handleToggleAll = (checked) => {
    setRows((prev) =>
      prev.map((r) => ({
        ...r,
        selected: checked ? r.matchedType !== 'unmatched' || r.selected : false,
      }))
    );
  };

  const handleLinkMitra = (importKey, newId, mitraObj) => {
    if (!newId || !mitraObj) return;
    updateRow(importKey, {
      matchedType: 'mitra',
      matchedMitra: mitraObj,
      matchedPegawai: null,
      matchReason: 'Dipilih manual',
      isAmbiguous: false,
      selected: true,
    });
    setEditingMatchKey('');
  };

  const avgTranslokRate =
    isTranslok && metadata?.anggaranDigunakan > 0 && importResult.totalVolume > 0
      ? Math.round(metadata.anggaranDigunakan / importResult.totalVolume)
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-5">
      <div className="bg-white rounded-3xl shadow-2xl border border-purple-200 w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-purple-900 to-indigo-900 text-white flex items-start justify-between gap-4 shrink-0">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <FileText className="w-5 h-5 text-amber-300" />
              <h3 className="text-base font-extrabold">
                Import Daftar Petugas dari PDF ({uploadTab === 'translok' ? 'Translok 2 File PDF' : 'Form Honor 1 PDF'})
              </h3>
              {rows.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold">
                  {rows.length} Baris Siap Impor
                </span>
              )}
            </div>
            <p className="text-[11px] text-purple-100">
              {metadata?.noSurat ? `Surat: ${metadata.noSurat}` : uploadTab === 'translok' ? 'Unggah 2 PDF: SPJ Translok (biaya & rekening) + Form Permintaan (tanggal & tujuan).' : 'Unggah 1 PDF FORM - HONOR dari Aplikasi BOS.'}
              {metadata?.subKomponenNama ? ` • ${metadata.subKomponenNama}` : ''}
              {metadata?.kodeAkun ? ` • Akun ${metadata.kodeAkun}` : ''}
              {metadata?.anggaranDigunakan > 0
                ? ` • Total PDF: Rp ${Number(metadata.anggaranDigunakan).toLocaleString('id-ID')}`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tab Pemilih Mode Upload & Zona Unggah PDF */}
        <div className="px-6 py-3 bg-slate-50 border-b border-purple-100 space-y-2.5 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-xl bg-white border border-purple-200 p-1 shadow-2xs">
              <button
                type="button"
                onClick={() => {
                  setUploadTab('honor');
                  setParseError('');
                  if (internalImportResult?.metadata?.formType === 'TRANSLOK') setInternalImportResult(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  uploadTab === 'honor' ? 'bg-purple-800 text-white' : 'text-slate-600 hover:bg-purple-50'
                }`}
              >
                Form Honor (1 File PDF)
              </button>
              <button
                type="button"
                onClick={() => {
                  setUploadTab('translok');
                  setParseError('');
                  if (internalImportResult?.metadata?.formType !== 'TRANSLOK') setInternalImportResult(null);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  uploadTab === 'translok' ? 'bg-indigo-700 text-white' : 'text-slate-600 hover:bg-indigo-50'
                }`}
              >
                Translok (2 File PDF: SPJ Translok + Form Permintaan)
              </button>
            </div>
            {(honorFileName || translokSpjState || translokFpState) && (
              <button
                type="button"
                onClick={() => {
                  setInternalImportResult(null);
                  setTranslokSpjState(null);
                  setTranslokFpState(null);
                  setHonorFileName('');
                  setParseError('');
                }}
                className="text-[11px] font-bold text-slate-500 hover:text-rose-700 inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                Reset File Upload
              </button>
            )}
          </div>

          {uploadTab === 'honor' ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-2xl bg-white border border-purple-200">
              <div className="text-xs">
                <p className="font-extrabold text-purple-950">Upload File PDF Form Honor (FORM - HONOR)</p>
                <p className="text-[11px] text-slate-500">
                  {honorFileName ? (
                    <span className="text-emerald-700 font-bold">Terbaca: {honorFileName} ({rows.length} baris)</span>
                  ) : (
                    'Berisi tabel No, Nama, NIP/NIK, Jabatan, Volume, Satuan, dan Jumlah.'
                  )}
                </p>
              </div>
              <input ref={honorInputRef} type="file" accept="application/pdf,.pdf" onChange={handleUploadHonorPdf} className="hidden" />
              <button
                type="button"
                disabled={Boolean(parsingSlot)}
                onClick={() => honorInputRef.current?.click()}
                className="px-3.5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
              >
                {parsingSlot === 'honor' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                <span>{honorFileName ? 'Ganti File Form Honor' : 'Pilih PDF Form Honor'}</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Slot 1: SPJ Translok */}
              <div className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${translokSpjState ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-indigo-200'}`}>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                    {translokSpjState && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                    <span>1. PDF SPJ Translok</span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {translokSpjState
                      ? `${translokSpjState.fileName} • ${translokSpjState.parsed.rows.length} baris • Rp ${translokSpjState.parsed.totalNominal.toLocaleString('id-ID')}`
                      : 'Daftar Biaya Transport Lokal (Biaya/hari, Hari, Jumlah, Rekening)'}
                  </p>
                </div>
                <input ref={spjTranslokInputRef} type="file" accept="application/pdf,.pdf" onChange={(e) => handleUploadTranslokFile('spj_translok', e)} className="hidden" />
                <button
                  type="button"
                  disabled={Boolean(parsingSlot)}
                  onClick={() => spjTranslokInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  {parsingSlot === 'spj_translok' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                  <span>{translokSpjState ? 'Ganti' : 'Pilih PDF'}</span>
                </button>
              </div>

              {/* Slot 2: Form Permintaan */}
              <div className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${translokFpState ? 'bg-emerald-50/70 border-emerald-300' : 'bg-white border-indigo-200'}`}>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                    {translokFpState && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                    <span>2. PDF Form Permintaan</span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {translokFpState
                      ? `${translokFpState.fileName} • ${translokFpState.parsed.rawRowCount} baris tanggal & tujuan`
                      : 'Formulir Permintaan Perjalanan Dinas (NIP/NIK, Tanggal, Tujuan)'}
                  </p>
                </div>
                <input ref={fpTranslokInputRef} type="file" accept="application/pdf,.pdf" onChange={(e) => handleUploadTranslokFile('form_permintaan', e)} className="hidden" />
                <button
                  type="button"
                  disabled={Boolean(parsingSlot)}
                  onClick={() => fpTranslokInputRef.current?.click()}
                  className="px-3 py-1.5 rounded-xl bg-indigo-700 hover:bg-indigo-800 disabled:opacity-60 text-white text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  {parsingSlot === 'form_permintaan' ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UploadCloud className="w-3.5 h-3.5" />}
                  <span>{translokFpState ? 'Ganti' : 'Pilih PDF'}</span>
                </button>
              </div>
            </div>
          )}

          {parseError && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}
        </div>

        {/* Pilihan Mode Translok + Bar Pengaturan Tarif Massal */}
        {rows.length > 0 && (
        <div className="px-6 py-3 bg-purple-50/70 border-b border-purple-100 space-y-2.5 text-xs shrink-0">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-slate-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  Cocok:{' '}
                  <strong className="text-emerald-800">
                    {rows.filter((r) => r.matchedType !== 'unmatched').length}/{rows.length} baris
                  </strong>
                </span>
              </div>

              {isTranslok && (
                <div className="inline-flex rounded-xl bg-white border border-purple-200 p-0.5">
                  <button
                    type="button"
                    onClick={() => handleSwitchGranularity('per_trip')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors ${
                      translokGranularity === 'per_trip'
                        ? 'bg-purple-700 text-white'
                        : 'text-slate-600 hover:bg-purple-50'
                    }`}
                  >
                    <Calendar className="w-3 h-3" />
                    <span>Per Tanggal ({importResult.participantsPerTrip?.length || 0} Baris)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchGranularity('grouped')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-colors ${
                      translokGranularity === 'grouped'
                        ? 'bg-purple-700 text-white'
                        : 'text-slate-600 hover:bg-purple-50'
                    }`}
                  >
                    <Users2 className="w-3 h-3" />
                    <span>Gabung per Mitra ({importResult.participantsGrouped?.length || 0} Orang)</span>
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-purple-950 flex items-center gap-1">
                <Coins className="w-3.5 h-3.5 text-amber-600" />
                Tarif Sama ke Semua:
              </span>
              <input
                type="number"
                min="0"
                step="1000"
                value={massRate}
                onChange={(e) => setMassRate(Number(e.target.value))}
                className="w-28 px-2.5 py-1 bg-white border border-purple-300 rounded-lg font-mono font-bold text-xs text-right"
                placeholder="Rp / Satuan"
              />
              <button
                type="button"
                onClick={() => handleApplyMassRate(massRate)}
                className="px-2.5 py-1 rounded-lg bg-purple-700 hover:bg-purple-800 text-white font-bold text-[11px]"
              >
                Terapkan
              </button>
              {avgTranslokRate > 0 && (
                <button
                  type="button"
                  onClick={() => handleApplyMassRate(avgTranslokRate)}
                  className="px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold text-[11px]"
                >
                  Rata-rata PDF (Rp {avgTranslokRate.toLocaleString('id-ID')})
                </button>
              )}
            </div>
          </div>

          {/* Helper Pengisian Tarif Cepat Per Kecamatan Tujuan untuk FORM - TRANSLOK */}
          {showPerTripColumns && uniqueTujuanList.length > 0 && (
            <div className="p-2.5 rounded-xl bg-white border border-indigo-200 flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-indigo-950 flex items-center gap-1 mr-1">
                <MapPin className="w-3.5 h-3.5 text-indigo-600" />
                Isi Tarif per Tujuan:
              </span>
              {uniqueTujuanList.map((loc) => (
                <label
                  key={loc}
                  className="inline-flex items-center gap-1 bg-indigo-50/70 border border-indigo-200 rounded-lg px-2 py-1 text-[10px]"
                >
                  <span className="font-bold text-indigo-950">{loc}:</span>
                  <input
                    type="number"
                    min="0"
                    step="5000"
                    placeholder="Rp"
                    value={tujuanRates[loc] ?? ''}
                    onChange={(e) =>
                      setTujuanRates((prev) => ({ ...prev, [loc]: e.target.value }))
                    }
                    className="w-20 px-1.5 py-0.5 bg-white border border-indigo-200 rounded font-mono font-bold text-right"
                  />
                </label>
              ))}
              <button
                type="button"
                onClick={handleApplyTujuanRates}
                className="px-2.5 py-1 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white font-bold text-[11px]"
              >
                Terapkan Tarif Tujuan
              </button>
            </div>
          )}
        </div>
        )}

        {/* Peringatan jika ada yang belum cocok */}
        {rows.length > 0 && unmatchedSelectedCount > 0 && (
          <div className="mx-6 mt-3 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-center gap-2 shrink-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Ada <strong>{unmatchedSelectedCount}</strong> baris tercentang yang belum terhubung ke profil Mitra di database. Pilih Mitra yang sesuai agar SOBAT ID tersinkron otomatis.
            </span>
          </div>
        )}

        {/* Warning SBM Bulanan untuk Mode Honor */}
        {rows.length > 0 && sbmSummary.exceededList.length > 0 && (
          <div className="mx-6 mt-3 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-300 text-[11px] text-rose-950 flex items-start gap-2 shrink-0">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold text-rose-900">
                Peringatan SBM Honorarium: {sbmSummary.exceededList.length} Orang Melebihi Batas SBM Bulanan
              </p>
              <p className="mt-0.5 text-rose-800">
                {sbmSummary.exceededList
                  .map((e) => `${e.nama} [${e.roleLabel}: Total Rp ${e.totalAll.toLocaleString('id-ID')} > SBM Rp ${e.appliedLimit.toLocaleString('id-ID')}]`)
                  .join(' • ')}
              </p>
            </div>
          </div>
        )}

        {/* Warning Maksimal Translok per 1 Kali Perjalanan */}
        {rows.length > 0 && sbmSummary.overTranslokList.length > 0 && (
          <div className="mx-6 mt-3 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-300 text-[11px] text-rose-950 flex items-start gap-2 shrink-0">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-extrabold text-rose-900">
                Peringatan Maksimal Translok: {sbmSummary.overTranslokList.length} Perjalanan Melebihi Batas Rp {sbmSummary.maxTranslok.toLocaleString('id-ID')} / Kali
              </p>
              <p className="mt-0.5 text-rose-800">
                {sbmSummary.overTranslokList
                  .map((t) => `${t.nama} (${t.tanggal}: Rp ${t.ratePerTrip.toLocaleString('id-ID')})`)
                  .join(' • ')}
              </p>
            </div>
          </div>
        )}

        {/* Tabel Pratinjau / State Belum Unggah */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {rows.length === 0 ? (
            <div className="py-12 px-6 rounded-2xl border-2 border-dashed border-purple-200 bg-purple-50/30 text-center space-y-2">
              <UploadCloud className="w-9 h-9 text-purple-400 mx-auto" />
              <p className="text-sm font-extrabold text-slate-800">
                {uploadTab === 'translok'
                  ? 'Unggah Kedua File PDF Translok di Atas (SPJ Translok + Form Permintaan)'
                  : 'Pilih File PDF Form Honor di Atas'}
              </p>
              <p className="text-xs text-slate-500 max-w-lg mx-auto">
                {uploadTab === 'translok'
                  ? 'SPJ Translok menyuplai biaya transport per hari, banyaknya hari, jumlah diterima, dan nomor rekening; sedangkan Form Permintaan menyuplai NIK/NIP, tanggal perjalanan, dan kecamatan tujuan.'
                  : 'Sistem akan mencocokkan nama & NIP/NIK secara otomatis dengan database Mitra Statistik & Pegawai Organik.'}
              </p>
            </div>
          ) : (
          <div className="rounded-2xl border border-purple-100 overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-purple-50 text-purple-950 font-bold text-[10px] uppercase sticky top-0 z-10">
                <tr>
                  <th className="py-2.5 px-3 w-8 text-center">
                    <input
                      type="checkbox"
                      checked={rows.length > 0 && rows.every((r) => r.selected)}
                      onChange={(e) => handleToggleAll(e.target.checked)}
                      className="rounded border-purple-300"
                    />
                  </th>
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Data dari PDF</th>
                  {showPerTripColumns && (
                    <th className="py-2.5 px-2 w-[142px] whitespace-nowrap">Tanggal &amp; Tujuan</th>
                  )}
                  <th className="py-2.5 px-2.5 whitespace-nowrap">Padanan Database SIGAP</th>
                  <th className="py-2.5 px-1.5 w-[66px] whitespace-nowrap">Peran</th>
                  <th className="py-2.5 px-2 w-[136px] whitespace-nowrap">Vol &amp; Satuan</th>
                  <th className="py-2.5 px-2 w-[104px] text-right whitespace-nowrap">Harga Satuan</th>
                  <th className="py-2.5 px-2.5 w-[112px] text-right whitespace-nowrap">Subtotal (Rp)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-purple-50">
                {rows.map((r) => {
                  const rowUid = getRowUid(r);
                  const alreadyInSpj = !showPerTripColumns && existingUidSet.has(rowUid);
                  const subtotal = Number(
                    r.jumlah != null ? r.jumlah : Number(r.volume || 0) * Number(r.harga_satuan || 0)
                  );
                  const isEditingMatch = editingMatchKey === r.importKey || r.matchedType === 'unmatched';
                  const sbmKey = sbmSummary.getKey ? sbmSummary.getKey(r) : '';
                  const sbmEntry = sbmKey ? sbmSummary.perKey.get(sbmKey) : null;

                  return (
                    <tr
                      key={r.importKey}
                      className={`${r.selected ? 'bg-white' : 'bg-slate-50/70 opacity-60'} hover:bg-purple-50/25`}
                    >
                      <td className="py-2 px-3 text-center align-top">
                        <input
                          type="checkbox"
                          checked={r.selected}
                          onChange={(e) => updateRow(r.importKey, { selected: e.target.checked })}
                          className="rounded border-purple-300 mt-1"
                        />
                      </td>
                      <td className="py-2 px-3 align-top">
                        <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <span>{r.no}. {r.pdfNama}</span>
                          {sbmEntry?.isOver && (
                            <span
                              className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[9px] font-extrabold"
                              title={`Total honor bulan ini Rp ${sbmEntry.totalAll.toLocaleString('id-ID')} melebihi SBM ${sbmEntry.roleLabel} Rp ${sbmEntry.appliedLimit.toLocaleString('id-ID')}`}
                            >
                              &gt; SBM ({sbmEntry.roleLabel})
                            </span>
                          )}
                          {sbmSummary.overTranslokKeys?.has(r.importKey) && (
                            <span
                              className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[9px] font-extrabold"
                              title={`Biaya translok 1 kali melebihi batas maksimal Rp ${sbmSummary.maxTranslok.toLocaleString('id-ID')}`}
                            >
                              &gt; Maks Translok (170rb)
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">{r.pdfNip || '-'}</div>
                        {r.no_rekening && (
                          <div className="text-[10px] text-emerald-700 font-mono mt-0.5 flex items-center gap-1">
                            <CreditCard className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate max-w-[210px]" title={r.no_rekening}>{r.no_rekening}</span>
                          </div>
                        )}
                        {!showPerTripColumns && r.customUraian && (
                          <div className="text-[10px] text-indigo-700 mt-0.5 line-clamp-2">
                            {r.customUraian}
                          </div>
                        )}
                      </td>
                      {showPerTripColumns && (
                        <td className="py-2 px-3 align-top">
                          <input
                            type="date"
                            value={r.tanggalMulai || ''}
                            onChange={(e) => updateRow(r.importKey, { tanggalMulai: e.target.value, tanggalSelesai: e.target.value })}
                            className="w-full px-2 py-1 border border-indigo-200 rounded-lg font-mono text-[11px] font-semibold bg-indigo-50/30"
                          />
                          <div className="text-[10px] font-semibold text-indigo-800 mt-1 flex items-center gap-1">
                            <MapPin className="w-2.5 h-2.5 shrink-0" />
                            <span>{r.tujuanKecamatan || r.tujuanRaw || '-'}</span>
                          </div>
                        </td>
                      )}
                      <td className="py-2 px-3 align-top">
                        {!isEditingMatch && r.matchedType === 'mitra' && r.matchedMitra ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                <UserCheck className="w-3 h-3" />
                                {r.matchedMitra.nama}
                              </span>
                              {alreadyInSpj && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
                                  Sudah ada di SPJ
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => setEditingMatchKey(r.importKey)}
                                className="text-[10px] font-bold text-purple-700 hover:underline inline-flex items-center gap-0.5"
                              >
                                <RefreshCw className="w-2.5 h-2.5" />
                                Ganti
                              </button>
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Kec. {r.matchedMitra.kecamatan || '-'} • SOBAT {r.matchedMitra.sobat_id || r.matchedMitra.id}
                            </div>
                          </div>
                        ) : !isEditingMatch && r.matchedType === 'pegawai' && r.matchedPegawai ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-bold">
                                <Users2 className="w-3 h-3" />
                                {r.matchedPegawai.nama} (Organik)
                              </span>
                            </div>
                            <div className="text-[10px] text-slate-500 font-mono">
                              NIP {r.matchedPegawai.nip_baru}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-1">
                            <span className="inline-block px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 text-[10px] font-bold">
                              {r.matchedType === 'unmatched' ? 'Belum cocok otomatis — pilih Mitra:' : 'Pilih ulang Mitra:'}
                            </span>
                            <SearchableMitraSelect
                              mitraList={mitraList}
                              value={r.matchedMitra?.id || ''}
                              onChange={(newId, mitraObj) => handleLinkMitra(r.importKey, newId, mitraObj)}
                              emptyLabel="-- Cari Mitra Statistik --"
                              searchPlaceholder="Ketik nama / SOBAT ID..."
                              triggerClassName="bg-white border border-rose-300"
                            />
                            {editingMatchKey === r.importKey && r.matchedMitra && (
                              <button
                                type="button"
                                onClick={() => setEditingMatchKey('')}
                                className="text-[10px] text-slate-500 hover:underline"
                              >
                                Batal ubah
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="py-2 px-2 align-top">
                        <select
                          value={r.peran}
                          onChange={(e) => updateRow(r.importKey, { peran: e.target.value })}
                          className="w-full px-1.5 py-1 border border-purple-200 rounded-lg text-[11px] font-bold bg-white"
                        >
                          <option value="PPL">PPL</option>
                          <option value="PML">PML</option>
                          <option value="PENGOLAHAN">PENGOLAHAN</option>
                        </select>
                      </td>
                      <td className="py-2 px-2 align-top">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            value={r.volume}
                            onChange={(e) => updateRow(r.importKey, { volume: Number(e.target.value) })}
                            className="w-13 px-1.5 py-1 border border-purple-200 rounded-lg text-center font-mono font-bold"
                          />
                          <input
                            type="text"
                            value={r.satuan}
                            onChange={(e) => updateRow(r.importKey, { satuan: e.target.value })}
                            className="w-19 px-1.5 py-1 border border-purple-200 rounded-lg text-[11px] font-semibold"
                          />
                        </div>
                      </td>
                      <td className="py-2 px-2 align-top">
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          value={r.harga_satuan}
                          onChange={(e) => updateRow(r.importKey, { harga_satuan: Number(e.target.value) })}
                          className="w-full px-2 py-1 border border-purple-200 rounded-lg text-right font-mono font-bold"
                        />
                      </td>
                      <td className="py-2 px-2.5 align-top text-right">
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          value={subtotal}
                          onChange={(e) => updateRow(r.importKey, { jumlah: Number(e.target.value) })}
                          className="w-full px-2 py-1 border border-purple-300 bg-purple-50/40 rounded-lg text-right font-mono font-extrabold text-purple-950"
                          title="Dapat langsung mengisi total biaya tanpa terkendala pembulatan satuan"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-purple-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-slate-700">
            Terpilih: <strong>{selectedRows.length}</strong> baris • Total Volume:{' '}
            <strong className="font-mono">{totalPreviewVolume.toLocaleString('id-ID')}</strong> • Total Nominal:{' '}
            <strong className="font-mono text-purple-950">Rp {totalPreviewNominal.toLocaleString('id-ID')}</strong>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-bold text-slate-700"
            >
              Batal
            </button>
            {existingUidSet.size > 0 && (
              <button
                type="button"
                disabled={selectedRows.length === 0}
                onClick={() =>
                  onConfirmImport(selectedRows, { ...metadata, translokGranularity }, 'replace')
                }
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-bold"
              >
                Ganti Semua Petugas ({selectedRows.length})
              </button>
            )}
            <button
              type="button"
              disabled={selectedRows.length === 0}
              onClick={() =>
                onConfirmImport(selectedRows, { ...metadata, translokGranularity }, 'append')
              }
              className="px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white text-xs font-extrabold shadow-sm"
            >
              Tambahkan ke Daftar SPJ ({selectedRows.length})
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
