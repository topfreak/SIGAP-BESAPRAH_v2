import { useState, useRef, useEffect, useMemo } from 'react';
import { Search, ChevronDown, X, Check, MapPin } from 'lucide-react';

/**
 * Combobox pencarian Mitra Statistik (mendukung pencarian multi-kata pada nama, SOBAT ID,
 * kecamatan, desa, dan posisi default) untuk daftar mitra berukuran besar.
 */
export default function SearchableMitraSelect({
  mitraList = [],
  value = '',
  onChange,
  emptyLabel = '-- Pilih Mitra Statistik BPS Sambas --',
  searchPlaceholder = 'Ketik nama, SOBAT ID, atau kecamatan...',
  disabledIds = [],
  disabledBadgeText = 'Sudah di daftar',
  triggerClassName = 'bg-purple-50/40 border border-purple-200',
  maxVisible = 60,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const disabledSet = useMemo(() => new Set(disabledIds || []), [disabledIds]);

  const selectedMitra = useMemo(
    () => mitraList.find((m) => m.id === value) || null,
    [mitraList, value]
  );

  const filteredMitra = useMemo(() => {
    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    if (tokens.length === 0) return mitraList;

    return mitraList.filter((m) => {
      const haystack = `${m.nama || ''} ${m.sobat_id || ''} ${m.id || ''} ${m.kecamatan || ''} ${m.desa || ''} ${m.posisi_default || ''}`.toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });
  }, [mitraList, query]);

  const visibleMitra = useMemo(
    () => filteredMitra.slice(0, maxVisible),
    [filteredMitra, maxVisible]
  );

  // Tutup dropdown saat klik di luar komponen
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  // Fokus otomatis ke kolom pencarian saat dibuka
  useEffect(() => {
    if (isOpen) {
      setActiveIndex(0);
      const timer = setTimeout(() => {
        searchInputRef.current?.focus();
      }, 10);
      return () => clearTimeout(timer);
    }
    setQuery('');
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleSelect = (mitra) => {
    onChange?.(mitra ? mitra.id : '', mitra || null);
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange?.('', null);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (visibleMitra.length ? Math.min(prev + 1, visibleMitra.length - 1) : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (visibleMitra[activeIndex]) {
        handleSelect(visibleMitra[activeIndex]);
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
    }
  };

  return (
    <div ref={containerRef} className="relative flex-1 min-w-0 w-full">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs transition-colors focus:outline-none focus:ring-2 focus:ring-purple-400 ${triggerClassName}`}
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Search className="w-3.5 h-3.5 text-purple-600 shrink-0" />
          {selectedMitra ? (
            <span className="truncate font-semibold text-slate-800">
              {selectedMitra.nama} • Kec. {selectedMitra.kecamatan || '-'} ({selectedMitra.sobat_id || selectedMitra.id})
            </span>
          ) : (
            <span className="truncate font-medium text-slate-500">{emptyLabel}</span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {selectedMitra && (
            <span
              role="button"
              tabIndex={-1}
              onClick={handleClear}
              title="Hapus pilihan"
              className="p-0.5 rounded-md hover:bg-purple-200/70 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-slate-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          />
        </div>
      </button>

      {isOpen && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 bg-white rounded-2xl border border-purple-200 shadow-xl overflow-hidden">
          <div className="p-2 border-b border-purple-100 bg-purple-50/40">
            <div className="relative flex items-center">
              <Search className="w-3.5 h-3.5 text-purple-600 absolute left-2.5 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={searchPlaceholder}
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-white border border-purple-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-purple-400 text-slate-800"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="absolute right-2 p-0.5 text-slate-400 hover:text-slate-700"
                  title="Bersihkan pencarian"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1 px-1">
              <span>
                Ditemukan <strong className="text-purple-800">{filteredMitra.length}</strong> dari {mitraList.length} mitra
              </span>
              {filteredMitra.length > maxVisible && (
                <span className="text-amber-700 font-medium">
                  Menampilkan {maxVisible} teratas
                </span>
              )}
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
            {visibleMitra.length > 0 ? (
              visibleMitra.map((m, idx) => {
                const isSelected = m.id === value;
                const isAlreadyAdded = disabledSet.has(m.id);
                const isHighlighted = idx === activeIndex;

                return (
                  <button
                    key={m.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(m)}
                    className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? 'bg-purple-100/80 text-purple-950'
                        : isHighlighted
                        ? 'bg-purple-50 text-slate-900'
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-xs truncate">{m.nama}</span>
                        {m.posisi_default && (
                          <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium">
                            {m.posisi_default}
                          </span>
                        )}
                        {isAlreadyAdded && (
                          <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                            {disabledBadgeText}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[10px] text-slate-500 mt-0.5 truncate">
                        <span className="inline-flex items-center gap-0.5 truncate">
                          <MapPin className="w-2.5 h-2.5 text-purple-500 shrink-0" />
                          Kec. {m.kecamatan || '-'}{m.desa ? `, ${m.desa}` : ''}
                        </span>
                        <span className="font-mono text-slate-400 shrink-0">
                          • {m.sobat_id || m.id}
                        </span>
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 text-purple-700 shrink-0" />}
                  </button>
                );
              })
            ) : (
              <div className="px-4 py-6 text-center text-xs text-slate-400">
                Tidak ada Mitra Statistik yang cocok dengan "<span className="font-semibold text-slate-600">{query}</span>".
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
