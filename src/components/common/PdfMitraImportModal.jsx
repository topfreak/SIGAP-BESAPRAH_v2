import { useState, useMemo, useEffect } from 'react';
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
} from 'lucide-react';
import SearchableMitraSelect from './SearchableMitraSelect';

/**
 * Modal pratinjau hasil pembacaan PDF Form Honor / Form Translok sebelum dimasukkan
 * ke daftar Petugas Lapangan pada Pengajuan SPJ.
 */
export default function PdfMitraImportModal({
  isOpen,
  importResult,
  mitraList = [],
  existingUids = [],
  defaultHargaSatuan = 0,
  onClose,
  onConfirmImport,
}) {
  const [translokGranularity, setTranslokGranularity] = useState('per_trip'); // 'per_trip' | 'grouped'
  const [rows, setRows] = useState([]);
  const [massRate, setMassRate] = useState(0);
  const [tujuanRates, setTujuanRates] = useState({});
  const [editingMatchKey, setEditingMatchKey] = useState('');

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

  if (!isOpen || !importResult) return null;

  const { metadata } = importResult;
  const isTranslok = metadata?.formType === 'TRANSLOK';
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
                Pratinjau Import Daftar Mitra dari PDF ({isTranslok ? 'FORM - TRANSLOK' : 'FORM - HONOR'})
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold">
                {rows.length} Baris Siap Impor
              </span>
            </div>
            <p className="text-[11px] text-purple-100">
              {metadata?.noSurat ? `Surat: ${metadata.noSurat}` : ''}
              {metadata?.subKomponenNama ? ` • ${metadata.subKomponenNama}` : ''}
              {metadata?.kodeAkun ? ` • Akun ${metadata.kodeAkun}` : ''}
              {metadata?.anggaranDigunakan > 0
                ? ` • Pagu/Anggaran PDF: Rp ${Number(metadata.anggaranDigunakan).toLocaleString('id-ID')}`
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

        {/* Pilihan Mode Translok + Bar Pengaturan Tarif Massal */}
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

        {/* Peringatan jika ada yang belum cocok */}
        {unmatchedSelectedCount > 0 && (
          <div className="mx-6 mt-3 px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-center gap-2 shrink-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
            <span>
              Ada <strong>{unmatchedSelectedCount}</strong> baris tercentang yang belum terhubung ke profil Mitra di database. Pilih Mitra yang sesuai agar SOBAT ID dan kontrak SPK/BAST tersinkron otomatis.
            </span>
          </div>
        )}

        {/* Tabel Pratinjau */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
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
                        <div className="font-bold text-slate-900">
                          {r.no}. {r.pdfNama}
                        </div>
                        <div className="text-[10px] font-mono text-slate-500">{r.pdfNip || '-'}</div>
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
