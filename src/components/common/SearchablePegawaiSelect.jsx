import { useMemo } from 'react';
import { Briefcase } from 'lucide-react';
import SearchableEntitySelect from './SearchableEntitySelect';

const getPegawaiKey = (p) => p.nip_baru;
const getPegawaiSearchText = (p) =>
  `${p.nama || ''} ${p.nip_baru || ''} ${p.nip_lama || ''} ${p.jabatan || ''} ${p.tim_kerja || ''} ${p.pangkat_golongan || ''} ${p.status_pegawai || ''}`;
const renderPegawaiLabel = (p) =>
  `${p.nama} (${p.tim_kerja && p.tim_kerja !== '-' ? `Tim ${p.tim_kerja}` : p.jabatan || 'Pegawai Organik'})`;

/**
 * Combobox pencarian Pegawai Organik BPS (mendukung pencarian multi-kata pada nama,
 * NIP, jabatan, tim kerja, golongan, dan status pegawai).
 */
export default function SearchablePegawaiSelect({
  pegawaiList = [],
  value = '',
  onChange,
  emptyLabel = '-- Pilih Pegawai Organik BPS --',
  searchPlaceholder = 'Ketik nama, NIP, jabatan, atau tim kerja...',
  disabledIds = [],
  disabledBadgeText = 'Sudah di SPJ',
  triggerClassName = 'bg-indigo-50/40 border border-indigo-200',
  accent = 'indigo',
  allowClear = true,
  maxVisible = 60,
}) {
  // Hanya tampilkan pegawai yang memiliki NIP agar tidak memunculkan akun sistem (superadmin tanpa NIP)
  const validPegawai = useMemo(
    () => pegawaiList.filter((p) => Boolean(p?.nip_baru)),
    [pegawaiList]
  );

  return (
    <SearchableEntitySelect
      items={validPegawai}
      value={value}
      onChange={onChange}
      getKey={getPegawaiKey}
      getSearchText={getPegawaiSearchText}
      renderSelectedLabel={renderPegawaiLabel}
      renderItemContent={(p, { isAlreadyAdded, disabledBadgeText: badge }) => (
        <>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-xs truncate">{p.nama}</span>
            {p.tim_kerja && p.tim_kerja !== '-' && (
              <span className="px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium">
                Tim {p.tim_kerja}
              </span>
            )}
            {p.status_pegawai && (
              <span className="px-1.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-[10px] font-medium">
                {p.status_pegawai}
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
              <Briefcase className="w-2.5 h-2.5 text-indigo-500 shrink-0" />
              {p.jabatan || '-'}
            </span>
            {p.nip_baru && (
              <span className="font-mono text-slate-400 shrink-0">
                • {p.nip_baru}
              </span>
            )}
          </div>
        </>
      )}
      emptyLabel={emptyLabel}
      searchPlaceholder={searchPlaceholder}
      notFoundText="Tidak ada Pegawai Organik yang cocok dengan"
      entityNoun="pegawai"
      disabledIds={disabledIds}
      disabledBadgeText={disabledBadgeText}
      triggerClassName={triggerClassName}
      accent={accent}
      allowClear={allowClear}
      maxVisible={maxVisible}
    />
  );
}
