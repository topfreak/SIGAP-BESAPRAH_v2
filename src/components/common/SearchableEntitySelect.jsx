import { useState, useRef, useEffect, useMemo } from 'react';
import { Search, ChevronDown, X, Check } from 'lucide-react';

const ACCENT_STYLES = {
  purple: {
    ring: 'focus:ring-purple-400',
    icon: 'text-purple-600',
    clearHover: 'hover:bg-purple-200/70',
    popoverBorder: 'border-purple-200',
    headerBg: 'border-purple-100 bg-purple-50/40',
    inputBorder: 'border-purple-200',
    countText: 'text-purple-800',
    itemSelected: 'bg-purple-100/80 text-purple-950',
    itemHighlight: 'bg-purple-50 text-slate-900',
    checkIcon: 'text-purple-700',
  },
  indigo: {
    ring: 'focus:ring-indigo-400',
    icon: 'text-indigo-600',
    clearHover: 'hover:bg-indigo-200/70',
    popoverBorder: 'border-indigo-200',
    headerBg: 'border-indigo-100 bg-indigo-50/40',
    inputBorder: 'border-indigo-200',
    countText: 'text-indigo-800',
    itemSelected: 'bg-indigo-100/80 text-indigo-950',
    itemHighlight: 'bg-indigo-50 text-slate-900',
    checkIcon: 'text-indigo-700',
  },
};

/**
 * Komponen combobox pencarian generik yang mendukung pencarian multi-kata,
 * navigasi keyboard, dan rendering kustom per entitas.
 */
export default function SearchableEntitySelect({
  items = [],
  value = '',
  onChange,
  getKey,
  getSearchText,
  renderSelectedLabel,
  renderItemContent,
  emptyLabel = '-- Pilih Data --',
  searchPlaceholder = 'Ketik kata kunci pencarian...',
  notFoundText = 'Tidak ada data yang cocok dengan',
  entityNoun = 'data',
  disabledIds = [],
  disabledBadgeText = 'Sudah di daftar',
  triggerClassName = 'bg-purple-50/40 border border-purple-200',
  accent = 'purple',
  allowClear = true,
  maxVisible = 60,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const theme = ACCENT_STYLES[accent] || ACCENT_STYLES.purple;
  const disabledSet = useMemo(() => new Set(disabledIds || []), [disabledIds]);

  const selectedItem = useMemo(
    () => (value !== '' && value != null ? items.find((item) => getKey(item) === value) || null : null),
    [items, value, getKey]
  );

  const filteredItems = useMemo(() => {
    const tokens = query
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean);

    if (tokens.length === 0) return items;

    return items.filter((item) => {
      const haystack = String(getSearchText(item) || '').toLowerCase();
      return tokens.every((tok) => haystack.includes(tok));
    });
  }, [items, query, getSearchText]);

  const visibleItems = useMemo(
    () => filteredItems.slice(0, maxVisible),
    [filteredItems, maxVisible]
  );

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

  const handleSelect = (item) => {
    onChange?.(item ? getKey(item) : '', item || null);
    setIsOpen(false);
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange?.('', null);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (visibleItems.length ? Math.min(prev + 1, visibleItems.length - 1) : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => Math.max(prev - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (visibleItems[activeIndex]) {
        handleSelect(visibleItems[activeIndex]);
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
        className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-left text-xs transition-colors focus:outline-none focus:ring-2 ${theme.ring} ${triggerClassName}`}
        aria-expanded={isOpen}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Search className={`w-3.5 h-3.5 ${theme.icon} shrink-0`} />
          {selectedItem ? (
            <span className="truncate font-semibold text-slate-800">
              {renderSelectedLabel(selectedItem)}
            </span>
          ) : (
            <span className="truncate font-medium text-slate-500">{emptyLabel}</span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {allowClear && selectedItem && (
            <span
              role="button"
              tabIndex={-1}
              onClick={handleClear}
              title="Hapus pilihan"
              className={`p-0.5 rounded-md ${theme.clearHover} text-slate-400 hover:text-slate-700`}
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
        <div className={`absolute left-0 right-0 mt-1.5 z-50 bg-white rounded-2xl border ${theme.popoverBorder} shadow-xl overflow-hidden`}>
          <div className={`p-2 border-b ${theme.headerBg}`}>
            <div className="relative flex items-center">
              <Search className={`w-3.5 h-3.5 ${theme.icon} absolute left-2.5 pointer-events-none`} />
              <input
                ref={searchInputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder={searchPlaceholder}
                className={`w-full pl-8 pr-7 py-1.5 text-xs bg-white border ${theme.inputBorder} rounded-xl focus:outline-none focus:ring-2 ${theme.ring} text-slate-800`}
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
                Ditemukan <strong className={theme.countText}>{filteredItems.length}</strong> dari {items.length} {entityNoun}
              </span>
              {filteredItems.length > maxVisible && (
                <span className="text-amber-700 font-medium">
                  Menampilkan {maxVisible} teratas
                </span>
              )}
            </div>
          </div>

          <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
            {visibleItems.length > 0 ? (
              visibleItems.map((item, idx) => {
                const key = getKey(item);
                const isSelected = value !== '' && value != null && key === value;
                const isAlreadyAdded = Boolean(key) && disabledSet.has(key);
                const isHighlighted = idx === activeIndex;

                return (
                  <button
                    key={key || `item-${idx}`}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleSelect(item)}
                    className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 transition-colors ${
                      isSelected
                        ? theme.itemSelected
                        : isHighlighted
                        ? theme.itemHighlight
                        : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      {renderItemContent(item, { isAlreadyAdded, disabledBadgeText })}
                    </div>
                    {isSelected && <Check className={`w-4 h-4 ${theme.checkIcon} shrink-0`} />}
                  </button>
                );
              })
            ) : (
              <div className="px-4 py-6 text-center text-xs text-slate-400">
                {notFoundText} "<span className="font-semibold text-slate-600">{query}</span>".
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
