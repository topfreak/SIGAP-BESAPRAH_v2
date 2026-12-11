import { MapPin } from 'lucide-react';
import SearchableEntitySelect from './SearchableEntitySelect';

const getMitraKey = (m) => m.id;
const getMitraSearchText = (m) =>
  `${m.nama || ''} ${m.sobat_id || ''} ${m.id || ''} ${m.kecamatan || ''} ${m.desa || ''} ${m.posisi_default || ''}`;
const renderMitraLabel = (m) =>
  `${m.nama} • Kec. ${m.kecamatan || '-'} (${m.sobat_id || m.id})`;

/**
 * Combobox pencarian Mitra Statistik (mendukung pencarian multi-kata pada nama, SOBAT ID,
 * kecamatan, desa, dan posisi default).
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
  return (
    <SearchableEntitySelect
      items={mitraList}
      value={value}
      onChange={onChange}
      getKey={getMitraKey}
      getSearchText={getMitraSearchText}
      renderSelectedLabel={renderMitraLabel}
      renderItemContent={(m, { isAlreadyAdded, disabledBadgeText: badge }) => (
        <>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-xs truncate">{m.nama}</span>
            {m.posisi_default && (
              <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium">
                {m.posisi_default}
              </span>
            )}
            {isAlreadyAdded && (
              <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                {badge}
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
        </>
      )}
      emptyLabel={emptyLabel}
      searchPlaceholder={searchPlaceholder}
      notFoundText="Tidak ada Mitra Statistik yang cocok dengan"
      entityNoun="mitra"
      disabledIds={disabledIds}
      disabledBadgeText={disabledBadgeText}
      triggerClassName={triggerClassName}
      accent="purple"
      maxVisible={maxVisible}
    />
  );
}
