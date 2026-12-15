import { useMemo } from 'react';
import SearchableEntitySelect from './SearchableEntitySelect';

const EMPTY_SENTINEL = '__EMPTY_VALUE__';

const BADGE_TONES = {
  emerald: 'bg-emerald-100 text-emerald-800',
  amber: 'bg-amber-100 text-amber-900',
  indigo: 'bg-indigo-100 text-indigo-800',
  purple: 'bg-purple-100 text-purple-900',
  rose: 'bg-rose-100 text-rose-800',
  slate: 'bg-slate-100 text-slate-700',
};

const getOptKey = (item) => item._key;
const getOptSearch = (item) =>
  `${item.label || ''} ${item.value || ''} ${item.badge || ''} ${item.group || ''} ${item.description || ''}`;
const renderOptSelected = (item) =>
  item.selectedLabel || item.label || item.value;

/**
 * Combobox pencarian bergaya kartu (seragam dengan dropdown Mitra & Pegawai Organik)
 * untuk daftar opsi terstruktur seperti Tipe Rekanan, Skema Pajak, Satuan, dan Sub-Jenis.
 */
export default function SearchableOptionSelect({
  options = [],
  value = '',
  onChange,
  emptyLabel = '-- Pilih Opsi --',
  searchPlaceholder = 'Cari opsi...',
  entityNoun = 'opsi',
  triggerClassName = 'bg-white border border-purple-200',
  accent = 'purple',
  allowClear = false,
  maxVisible = 80,
}) {
  const normalizedItems = useMemo(() => {
    const mapped = options.map((opt) => {
      const rawVal = opt?.value ?? '';
      return {
        ...opt,
        _rawValue: rawVal,
        _key: rawVal === '' ? EMPTY_SENTINEL : String(rawVal),
      };
    });

    // Jika nilai saat ini belum ada di daftar opsi standar (misal satuan custom), tetap tampilkan
    const valStr = value == null ? '' : String(value);
    const lookupKey = valStr === '' ? EMPTY_SENTINEL : valStr;
    if (valStr !== '' && !mapped.some((m) => m._key === lookupKey)) {
      mapped.unshift({
        value: valStr,
        label: valStr,
        badge: 'Nilai Aktif',
        badgeTone: 'slate',
        _rawValue: valStr,
        _key: lookupKey,
      });
    }

    return mapped;
  }, [options, value]);

  const currentKey = value === '' || value == null ? EMPTY_SENTINEL : String(value);
  const hasEmptyOption = normalizedItems.some((m) => m._key === EMPTY_SENTINEL);
  const resolvedValue = currentKey === EMPTY_SENTINEL && !hasEmptyOption ? '' : currentKey;

  return (
    <SearchableEntitySelect
      items={normalizedItems}
      value={resolvedValue}
      onChange={(_k, matchedItem) => {
        onChange?.(matchedItem ? matchedItem._rawValue : '', matchedItem || null);
      }}
      getKey={getOptKey}
      getSearchText={getOptSearch}
      renderSelectedLabel={renderOptSelected}
      renderItemContent={(item) => (
        <>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-xs truncate">{item.label}</span>
            {item.badge && (
              <span
                className={`px-1.5 py-0.5 rounded-md text-[10px] font-bold shrink-0 ${
                  BADGE_TONES[item.badgeTone] || BADGE_TONES.slate
                }`}
              >
                {item.badge}
              </span>
            )}
            {item.isRecommended && (
              <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold shrink-0">
                Sesuai Akun
              </span>
            )}
          </div>
          {(item.group || item.description) && (
            <div className="text-[10px] text-slate-500 mt-0.5 truncate">
              {item.group ? <span className="font-semibold text-purple-700">{item.group}</span> : null}
              {item.group && item.description ? ' • ' : ''}
              {item.description || ''}
            </div>
          )}
        </>
      )}
      emptyLabel={emptyLabel}
      searchPlaceholder={searchPlaceholder}
      notFoundText={`Tidak ada ${entityNoun} yang cocok dengan`}
      entityNoun={entityNoun}
      triggerClassName={triggerClassName}
      accent={accent}
      allowClear={allowClear}
      maxVisible={maxVisible}
    />
  );
}
