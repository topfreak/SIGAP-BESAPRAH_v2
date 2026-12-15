import React, { useState } from 'react';
import { Calculator } from 'lucide-react';
import { calculateTaxes, getDefaultTaxProfileForAkun, getOrderedRekananOptions } from '../lib/taxEngine';
import SearchableOptionSelect from '../components/common/SearchableOptionSelect';

const KALKULATOR_AKUN_PRESETS = [
  { key: 'Bahan', kodeAkun: '521211', kategori: 'Bahan & Konsumsi', label: 'Belanja Bahan / Barang / Konsumsi (521211 / 521811)' },
  { key: 'Honor', kodeAkun: '521213', kategori: 'Honor', label: 'Honor Output Kegiatan / Jasa Profesi (521213 / 522151)' },
  { key: 'Transport', kodeAkun: '524113', kategori: 'Transport', label: 'Perjalanan Dinas & Transport / Translok (524111 / 524113)' },
  { key: 'Meeting', kodeAkun: '524114', kategori: 'Paket Meeting', label: 'Paket Meeting Fullboard / Fullday / Halfday (524114 / 524119)' },
  { key: 'Sewa', kodeAkun: '522141', kategori: 'Sewa', label: 'Sewa Gedung / Kendaraan / Peralatan (522141)' },
  { key: 'Pemeliharaan', kodeAkun: '523111', kategori: 'Pemeliharaan', label: 'Pemeliharaan Gedung / Peralatan & Mesin (523111 / 523121)' },
  { key: 'Kurir', kodeAkun: '521114', kategori: 'Pengiriman / Pos', label: 'Jasa Pos / Kurir / Pengiriman & Jasa Lainnya (521114 / 521219)' },
  { key: 'Modal', kodeAkun: '532111', kategori: 'Belanja Modal', label: 'Belanja Modal / Pengadaan Aset & Mesin (532111)' },
  { key: 'DayaJasa', kodeAkun: '522111', kategori: 'Daya & Jasa', label: 'Langganan Daya & Jasa: Listrik / Air / Telepon / Internet (52211x)' },
  { key: 'Pegawai', kodeAkun: '511129', kategori: 'Belanja Pegawai', label: 'Belanja Pegawai ASN — Gaji / Uang Makan / Lembur (51xxxx)' },
];

export default function KalkulatorPajakPage() {
  const [nominal, setNominal] = useState(11000000);
  const [presetKey, setPresetKey] = useState('Bahan');
  const [rekananType, setRekananType] = useState('toko');
  const [pnsGol, setPnsGol] = useState('');
  const [jumlahPenerima, setJumlahPenerima] = useState(1);
  const [hasNPWP, setHasNPWP] = useState(true);
  const [isPKP, setIsPKP] = useState(true);
  const [tarifPpn, setTarifPpn] = useState('11');

  const activePreset = KALKULATOR_AKUN_PRESETS.find((p) => p.key === presetKey) || KALKULATOR_AKUN_PRESETS[0];

  const handleChangePreset = (nextKey) => {
    setPresetKey(nextKey);
    const nextPreset = KALKULATOR_AKUN_PRESETS.find((p) => p.key === nextKey);
    if (!nextPreset) return;
    const def = getDefaultTaxProfileForAkun(nextPreset.kodeAkun, '', nextPreset.kategori);
    setRekananType(def.rekanan_type);
    setIsPKP(def.is_pkp);
    setHasNPWP(def.has_npwp);
    setTarifPpn(def.tarif_ppn);
    setPnsGol('');
  };

  const tax = calculateTaxes({
    kodeAkun: activePreset.kodeAkun,
    kategori: activePreset.kategori,
    nominal,
    isPKP,
    rekananType,
    penerimaPnsGol: pnsGol || null,
    isMitraNonPns: !pnsGol,
    hasNPWP,
    tarifPpnKhusus: tarifPpn,
    jumlahPenerima: presetKey === 'Honor' && !pnsGol ? jumlahPenerima : 1,
  });

  const hidePkpNpwp =
    presetKey === 'Pegawai' ||
    ['perjadin_perorangan', 'tiket_transport', 'hotel_penginapan', 'daya_jasa', 'usaha_kecil_non_pkp'].includes(rekananType);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight flex items-center gap-2.5">
          <Calculator className="w-7 h-7 text-purple-700" />
          <span>Kalkulator &amp; Simulator Pajak SPJ</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Perhitungan otomatis PPN 11% / 1,1%, PPh 21, PPh 22, PPh 23, PPh 4(2), Transport Perjalanan Dinas, dan Bea Meterai Instansi Pemerintah
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Form Controls */}
        <div className="lg:col-span-7 p-6 rounded-3xl bg-white border border-purple-100 shadow-sm space-y-4">
          <h2 className="text-sm font-bold text-slate-800 border-b border-purple-50 pb-2">
            Parameter Transaksi Belanja
          </h2>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">
              Nominal Belanja Termasuk Pajak (Bruto)
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-bold text-xs text-purple-700">Rp</span>
              <input
                type="number"
                value={nominal}
                onChange={(e) => setNominal(Number(e.target.value) || 0)}
                step="10000"
                min="0"
                className="w-full pl-10 pr-4 py-2.5 bg-purple-50/40 border border-purple-200 rounded-xl text-base font-bold text-purple-950 focus:ring-2 focus:ring-purple-400"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-bold text-slate-700 mb-1">
                Jenis / Kelompok Akun Belanja
              </label>
              <SearchableOptionSelect
                options={KALKULATOR_AKUN_PRESETS.map((p) => ({
                  value: p.key,
                  label: p.label,
                  badge: p.kodeAkun,
                  badgeTone: 'purple',
                  group: p.kategori,
                }))}
                value={presetKey}
                onChange={(val) => val && handleChangePreset(val)}
                searchPlaceholder="Cari jenis belanja atau kode akun (524113, 521211, 521213...)"
                entityNoun="akun"
                triggerClassName="bg-purple-50/40 border border-purple-200"
                accent="purple"
              />
            </div>

            {presetKey === 'Honor' || presetKey === 'Pegawai' ? (
              <>
                <div className={presetKey === 'Honor' && !pnsGol ? '' : 'sm:col-span-2'}>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    {presetKey === 'Pegawai' ? 'Skema Belanja Pegawai ASN' : 'Penerima Honor'}
                  </label>
                  <SearchableOptionSelect
                    options={
                      presetKey === 'Pegawai'
                        ? [
                            { value: '', label: 'Gaji Induk / Tukin DTP APBN', badge: 'Potongan SPJ Rp 0', badgeTone: 'emerald', description: 'Pemotongan PPh 21 mengikuti daftar gaji APBN' },
                            { value: 'IV', label: 'Uang Makan / Lembur — PNS Golongan IV', badge: 'PPh 21 15%', badgeTone: 'rose' },
                            { value: 'III', label: 'Uang Makan / Lembur — PNS Golongan III', badge: 'PPh 21 5%', badgeTone: 'amber' },
                            { value: 'II', label: 'Uang Makan / Lembur — PNS Golongan I & II', badge: 'Tarif 0%', badgeTone: 'emerald' },
                          ]
                        : [
                            { value: '', label: 'Mitra / Non-PNS', badge: 'PTKP 4,5 Jt/bln', badgeTone: 'purple', description: 'Rp 0 s.d. PTKP Rp 4,5 jt/org/bln; > PTKP 5%/6%' },
                            { value: 'IV', label: 'Selain Mitra — PNS Golongan IV', badge: 'PPh 21 15%', badgeTone: 'rose' },
                            { value: 'III', label: 'Selain Mitra — PNS Golongan III', badge: 'PPh 21 5%', badgeTone: 'amber' },
                            { value: 'II', label: 'Selain Mitra — PNS Golongan I & II', badge: 'Tarif 0%', badgeTone: 'emerald' },
                          ]
                    }
                    value={pnsGol}
                    onChange={(val) => setPnsGol(val)}
                    searchPlaceholder="Cari penerima / golongan..."
                    entityNoun="skema penerima"
                    triggerClassName="bg-purple-50/40 border border-purple-200"
                    accent="purple"
                  />
                </div>
                {presetKey === 'Honor' && !pnsGol && (
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      Jumlah Penerima Mitra (Uji Batas PTKP / Orang)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={jumlahPenerima}
                      onChange={(e) => setJumlahPenerima(Math.max(1, Number(e.target.value) || 1))}
                      className="w-full px-3 py-2 bg-purple-50/40 border border-purple-200 rounded-xl text-xs font-bold"
                    />
                  </div>
                )}
              </>
            ) : (
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Profil Rekanan / Skema Transaksi
                </label>
                <SearchableOptionSelect
                  options={getOrderedRekananOptions(activePreset.kodeAkun).map((opt) => ({
                    value: opt.value,
                    label: opt.label,
                    badge: opt.taxBadge,
                    badgeTone: opt.badgeTone,
                    isRecommended: opt.isRecommendedGroup,
                    group: opt.group,
                    description: opt.description,
                  }))}
                  value={rekananType}
                  onChange={(val) => val && setRekananType(val)}
                  searchPlaceholder="Cari skema rekanan, transport, toko, PPh/PPN..."
                  entityNoun="skema rekanan"
                  triggerClassName="bg-purple-50/40 border border-purple-200"
                  accent="purple"
                />
              </div>
            )}
          </div>

          {!hidePkpNpwp && (
            <div className="pt-2 border-t border-purple-100 flex flex-wrap gap-4 text-xs font-medium text-slate-700">
              {presetKey !== 'Honor' && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPKP}
                    onChange={(e) => setIsPKP(e.target.checked)}
                    className="rounded text-purple-600"
                  />
                  <span>Rekanan PKP (Dikenakan PPN)</span>
                </label>
              )}

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={hasNPWP}
                  onChange={(e) => setHasNPWP(e.target.checked)}
                  className="rounded text-purple-600"
                />
                <span>Memiliki NPWP / NIK Terverifikasi</span>
              </label>
            </div>
          )}
        </div>

        {/* Calculation Result Breakdown */}
        <div className="lg:col-span-5 p-6 rounded-3xl bg-gradient-to-br from-[#2E1065] to-[#4C1D95] text-white shadow-xl space-y-4">
          <div className="flex items-center justify-between border-b border-purple-400/30 pb-3">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-200">
              Hasil Simulasi Pajak
            </span>
            <span className="text-[10px] bg-amber-400 text-purple-950 font-bold px-2 py-0.5 rounded">
              SIAP SETOR
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between py-1 border-b border-purple-800/40">
              <span className="text-purple-200">Nilai Bruto Transaksi</span>
              <span className="font-mono font-bold text-white">Rp {tax.bruto.toLocaleString('id-ID')}</span>
            </div>
            <div className="flex justify-between py-1 border-b border-purple-800/40">
              <span className="text-purple-200">Dasar Pengenaan Pajak (DPP)</span>
              <span className="font-mono">Rp {tax.dpp.toLocaleString('id-ID')}</span>
            </div>
            {tax.ppn > 0 && (
              <div className="flex justify-between py-1 text-amber-300 border-b border-purple-800/40">
                <span>PPN Dipungut ({rekananType === 'kurir' || tarifPpn === '1' ? '1,1%' : '11%'})</span>
                <span className="font-mono font-bold">+ Rp {tax.ppn.toLocaleString('id-ID')}</span>
              </div>
            )}
            {tax.pph21 > 0 && (
              <div className="flex justify-between py-1 text-rose-300 border-b border-purple-800/40">
                <span>PPh Pasal 21</span>
                <span className="font-mono font-bold">- Rp {tax.pph21.toLocaleString('id-ID')}</span>
              </div>
            )}
            {tax.pph22 > 0 && (
              <div className="flex justify-between py-1 text-rose-300 border-b border-purple-800/40">
                <span>PPh Pasal 22 ({hasNPWP ? '1,5%' : '3%'})</span>
                <span className="font-mono font-bold">- Rp {tax.pph22.toLocaleString('id-ID')}</span>
              </div>
            )}
            {tax.pph23 > 0 && (
              <div className="flex justify-between py-1 text-rose-300 border-b border-purple-800/40">
                <span>PPh Pasal 23 ({hasNPWP ? '2%' : '4%'})</span>
                <span className="font-mono font-bold">- Rp {tax.pph23.toLocaleString('id-ID')}</span>
              </div>
            )}
            {tax.pph4_2 > 0 && (
              <div className="flex justify-between py-1 text-rose-300 border-b border-purple-800/40">
                <span>PPh Final Pasal 4(2) (10%)</span>
                <span className="font-mono font-bold">- Rp {tax.pph4_2.toLocaleString('id-ID')}</span>
              </div>
            )}
          </div>

          <div className="p-3.5 rounded-2xl bg-white/10 border border-white/10 space-y-1">
            <span className="text-[11px] text-purple-200 block">Uang Diterima Rekanan / Pelaksana (Netto):</span>
            <span className="text-2xl font-black text-amber-300 font-mono block">
              Rp {tax.netto.toLocaleString('id-ID')}
            </span>
          </div>

          {tax.meterai > 0 && (
            <div className="p-2.5 rounded-xl bg-amber-400/20 text-amber-200 text-xs border border-amber-300/30">
              ⚡ <strong>Wajib Meterai 10.000:</strong> Karena transaksi bernilai &gt; Rp 5.000.000.
            </div>
          )}

          {tax.notes.length > 0 && (
            <div className="text-[10px] text-purple-200 space-y-0.5 pt-2 border-t border-purple-800/40">
              <span className="font-bold text-white block">Ketentuan Regulasi:</span>
              {tax.notes.map((n, i) => (
                <div key={i}>• {n}</div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
