import React, { useState } from 'react';
import { BookOpenCheck, Search, ChevronDown, ChevronUp, CheckCircle2, Info } from 'lucide-react';
import { KODE_AKUN_LIST, getSplitSyaratDokumenByAkun, DOK_PENGADAAN_524114 } from '../lib/seedData';

export default function PanduanAkunPage() {
  const [search, setSearch] = useState('');
  const [expandedKode, setExpandedKode] = useState('521211');
  const [selectedSubByAkun, setSelectedSubByAkun] = useState({});

  const filtered = KODE_AKUN_LIST.filter(a => 
    a.kode.toLowerCase().includes(search.toLowerCase()) || 
    a.nama.toLowerCase().includes(search.toLowerCase()) ||
    a.kategori.toLowerCase().includes(search.toLowerCase()) ||
    (a.subJenis || []).some(sj => sj.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
          <BookOpenCheck className="w-7 h-7 text-purple-700" />
          <span>Panduan Kelengkapan Akun Belanja SPJ</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Standar dokumen Kartu Kendali terbaru untuk {KODE_AKUN_LIST.length} kode akun belanja BPS Sambas (SPK &amp; BAST tidak termasuk — dikelola terpisah di Manajemen Mitra).
        </p>
      </div>

      {/* Search */}
      <div className="p-4 rounded-2xl bg-white border border-purple-100 shadow-xs flex items-center gap-3">
        <Search className="w-4 h-4 text-purple-400 ml-1" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari kode akun, sub-jenis, atau nama belanja (misal: 521213, 51, Konsumsi, Sewa)..."
          className="w-full text-xs text-slate-800 placeholder-purple-400/80 focus:outline-none"
        />
      </div>

      {/* Akun List Accordion */}
      <div className="space-y-3">
        {filtered.map((akun) => {
          const isExpanded = expandedKode === akun.kode;
          const hasSub = Array.isArray(akun.subJenis) && akun.subJenis.length > 0;
          const activeSub = hasSub
            ? (selectedSubByAkun[akun.kode] && akun.subJenis.includes(selectedSubByAkun[akun.kode])
                ? selectedSubByAkun[akun.kode]
                : akun.subJenis[0])
            : '';
          const { initialDocs: activeDocs, archiveDocs } = getSplitSyaratDokumenByAkun(akun.kode, activeSub);
          const showDokPengadaan =
            Array.isArray(akun.dokPengadaan) &&
            (!activeSub || activeSub.includes('(Hotel)'));

          return (
            <div 
              key={akun.kode} 
              className="bg-white rounded-2xl border border-purple-100 shadow-xs overflow-hidden transition"
            >
              <div
                onClick={() => setExpandedKode(isExpanded ? null : akun.kode)}
                className="p-4 flex items-center justify-between cursor-pointer hover:bg-purple-50/40 transition select-none"
              >
                <div className="flex items-center gap-3">
                  <span className="font-mono font-extrabold text-xs px-2.5 py-1 rounded-lg bg-purple-100 text-purple-900 border border-purple-200">
                    {akun.kode}
                  </span>
                  <div>
                    <h3 className="font-bold text-xs text-slate-900">{akun.nama}</h3>
                    <p className="text-[11px] text-slate-400">
                      Kategori: {akun.kategori}
                      {hasSub ? ` • ${akun.subJenis.length} sub-jenis Kartu Kendali` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                    {activeDocs.length} Dokumen Wajib
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4 text-purple-600" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400" />
                  )}
                </div>
              </div>

              {isExpanded && (
                <div className="p-5 bg-purple-50/20 border-t border-purple-100 space-y-4 animate-in fade-in duration-100">
                  {hasSub && (
                    <div>
                      <p className="text-[11px] font-bold text-purple-900 uppercase tracking-wider mb-1.5">
                        Pilih Sub-Jenis / Kolom Kartu Kendali:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {akun.subJenis.map((sj) => {
                          const isActive = sj === activeSub;
                          return (
                            <button
                              key={sj}
                              type="button"
                              onClick={() => setSelectedSubByAkun(prev => ({ ...prev, [akun.kode]: sj }))}
                              className={`px-3 py-1 rounded-lg text-xs font-bold border transition ${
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

                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <p className="text-[11px] font-bold text-purple-900 uppercase tracking-wider">
                        Berkas Pengajuan Awal{activeSub ? ` (${activeSub})` : ''}:
                      </p>
                      <span className="text-[10px] font-semibold text-slate-500">
                        {activeDocs.length} item pengajuan awal • SPK &amp; BAST dikelola terpisah
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {activeDocs.map((s, idx) => (
                        <div key={idx} className="flex items-start gap-2 p-2.5 rounded-xl bg-white border border-purple-100 text-xs">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
                          <span className="text-slate-800 font-medium">{idx + 1}. {s}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {archiveDocs.length > 0 && (
                    <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-[11px] font-extrabold text-amber-950 uppercase tracking-wider">
                          Berkas Tahap Pencairan / Pengarsipan ({archiveDocs.length} Item — Terisi Setelah Selesai)
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {archiveDocs.map((s, idx) => (
                          <span key={idx} className="px-2.5 py-1 rounded-lg bg-white border border-amber-200 text-[11px] font-semibold text-amber-950">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {showDokPengadaan && (
                    <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
                      <p className="text-[11px] font-extrabold text-indigo-950 flex items-center gap-1.5">
                        <Info className="w-3.5 h-3.5 text-indigo-700" />
                        <span>Rincian Kelengkapan Berkas Pengadaan Akun {akun.kode} ({DOK_PENGADAAN_524114.length} Item — tanpa BAST):</span>
                      </p>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-[11px] text-indigo-950">
                        {DOK_PENGADAAN_524114.map((item, idx) => (
                          <div key={idx} className="px-2.5 py-1 rounded-lg bg-white/80 border border-indigo-100">
                            {idx + 1}. {item}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
