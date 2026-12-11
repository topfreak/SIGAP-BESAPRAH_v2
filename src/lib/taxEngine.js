/**
 * SIGAP BESAPRAH - Tax Engine
 * Berdasarkan aturan perpajakan instansi pemerintah BPS pada file Kelengkapan SPJ (PMK 231/PMK.02/2019):
 * - PNS / TNI / POLRI / Pensiunan: Gol IV = 15%, Gol III = 5%, Gol II & I = 0% (dari bruto)
 * - Mitra / Non-PNS: PTKP Rp 4.500.000 / orang / bulan.
 *   Selama penghasilan bruto <= PTKP, PPh 21 = Rp 0 (0%).
 *   Jika melebihi PTKP: 5% x (Bruto - PTKP) bila ber-NPWP/NIK, atau 6% bila Non-NPWP.
 */

export const PTKP_BULANAN_NON_PNS = 4500000;

/**
 * Ekstrak kode golongan PNS ('IV' | 'III' | 'II' | 'I' | null) dari string pangkat_golongan.
 * PPPK (mis. 'IX', 'V') atau Non-PNS dikembalikan null agar mengikuti skema Non-PNS (PTKP Rp 4,5 jt/bln).
 */
export function extractPnsGolongan(pangkatGolongan = '', statusPegawai = '') {
  const status = String(statusPegawai || '').toUpperCase();
  if (status.includes('PPPK') || status.includes('NON-PNS') || status.includes('MITRA')) {
    return null;
  }
  const str = String(pangkatGolongan || '').trim();
  if (!str || str === '-') return null;

  // Cek urutan IV -> III -> II -> I agar "Tingkat I/III/d" terbaca III, bukan I
  if (/(?:^|\/|\s)IV(?:\/[a-e]|\s|$)/i.test(str)) return 'IV';
  if (/(?:^|\/|\s)III(?:\/[a-e]|\s|$)/i.test(str)) return 'III';
  if (/(?:^|\/|\s)II(?:\/[a-e]|\s|$)/i.test(str)) return 'II';
  if (/(?:^|\/)I\/[a-e]\b/i.test(str) || /^Gol(?:ongan)?\s*I\b/i.test(str)) return 'I';
  return null;
}

/**
 * Hitung PPh 21 Non-PNS / Mitra berdasarkan bruto kumulatif per orang dalam 1 bulan.
 */
export function calcNonPnsPph21(brutoBulanan, hasNPWP = true, ptkp = PTKP_BULANAN_NON_PNS) {
  const b = Math.max(0, Number(brutoBulanan) || 0);
  if (b <= ptkp) return 0;
  const taxable = b - ptkp;
  const tarif = hasNPWP ? 0.05 : 0.06;
  return Math.round(taxable * tarif);
}

export const calculateTaxes = ({
  kodeAkun,
  kategori,
  nominal, // Nilai belanja termasuk PPN / Nilai bruto
  isPKP = true, // Apakah rekanan Pengusaha Kena Pajak
  rekananType = 'toko', // 'toko', 'catering', 'jasa', 'sewa', 'narasumber'
  penerimaPnsGol = null, // 'IV', 'III', 'II', 'I'
  isMitraNonPns = true,
  hasNPWP = true,
  tarifPpnKhusus = '11', // '11' or '1' (misal jasa pengiriman)
  jumlahPenerima = 1, // Untuk membagi bruto per penerima saat simulasi honor kolektif
}) => {
  const bruto = Number(nominal) || 0;
  const penerimaCount = Math.max(1, parseInt(jumlahPenerima, 10) || 1);
  let dpp = 0;
  let ppn = 0;
  let pph21 = 0;
  let pph22 = 0;
  let pph23 = 0;
  let pph4_2 = 0;
  const meterai = bruto > 5000000 ? 10000 : 0;
  const notes = [];

  // 1. Akun Belanja Honor Output Kegiatan (521213), Jasa Profesi (522151), Honor Opr Satker (521115) -> PPh 21
  if (kodeAkun === '521213' || kodeAkun === '522151' || kodeAkun === '521115' || kategori === 'Honor') {
    dpp = bruto;
    if (penerimaPnsGol === 'IV') {
      pph21 = Math.round(bruto * 0.15);
      notes.push('PPh 21 PNS Golongan IV: 15% x Bruto');
    } else if (penerimaPnsGol === 'III') {
      pph21 = Math.round(bruto * 0.05);
      notes.push('PPh 21 PNS Golongan III: 5% x Bruto');
    } else if (penerimaPnsGol === 'II' || penerimaPnsGol === 'I') {
      pph21 = 0;
      notes.push('PPh 21 PNS Golongan I & II: 0%');
    } else if (isMitraNonPns || !penerimaPnsGol) {
      // Mitra / Non-PNS: PTKP Rp 4.500.000 / orang / bulan
      const perPersonBruto = bruto / penerimaCount;
      if (perPersonBruto > PTKP_BULANAN_NON_PNS) {
        const perPersonTax = calcNonPnsPph21(perPersonBruto, hasNPWP);
        pph21 = perPersonTax * penerimaCount;
        const tarifLabel = hasNPWP ? '5% (NPWP/NIK)' : '6% (Non-NPWP)';
        notes.push(
          penerimaCount > 1
            ? `PPh 21 Mitra/Non-PNS (${penerimaCount} orang @ Rp ${Math.round(perPersonBruto).toLocaleString('id-ID')} > PTKP Rp 4,5 jt): ${tarifLabel} x (Bruto/org - PTKP)`
            : `PPh 21 Mitra/Non-PNS (${tarifLabel}): x (Bruto - PTKP Rp 4.500.000)`
        );
      } else {
        pph21 = 0;
        notes.push(
          penerimaCount > 1
            ? `PPh 21 Mitra/Non-PNS (${penerimaCount} orang @ Rp ${Math.round(perPersonBruto).toLocaleString('id-ID')} <= PTKP Rp 4,5 jt/bln): Pajak Rp 0 (0%)`
            : 'PPh 21 Mitra/Non-PNS: Bruto <= PTKP (Rp 4.500.000/bln), Pajak Rp 0 (0%)'
        );
      }
    }
  }

  // 2. Akun Belanja Bahan (521211) & Persediaan (521811)
  else if (kodeAkun === '521211' || kodeAkun === '521811' || kategori === 'Konsumsi' || kategori === 'Perlengkapan') {
    if (tarifPpnKhusus === '1') {
      dpp = Math.round((100 / 101) * bruto);
      ppn = Math.round((1 / 101) * bruto);
    } else {
      dpp = Math.round((100 / 111) * bruto);
      // PPN hanya jika transaksi > 2 juta dan PKP
      if (bruto > 2000000 && isPKP) {
        ppn = Math.round((11 / 111) * bruto);
        notes.push('PPN 11% (transaksi > Rp 2 jt dari PKP)');
      } else {
        dpp = bruto;
        ppn = 0;
      }
    }

    // PPh 22 untuk toko/warung > 2 juta
    if (rekananType === 'toko' || rekananType === 'barang') {
      if (bruto > 2000000) {
        pph22 = Math.round(0.015 * dpp);
        notes.push('PPh 22: 1,5% x DPP (transaksi pembelian barang > Rp 2 jt)');
      }
    } else if (rekananType === 'catering') {
      // Katering dikenakan PPh 23 tanpa batas minimal
      pph23 = Math.round(0.02 * dpp);
      notes.push('PPh 23 Jasa Katering: 2% x DPP (tanpa batasan minimal)');
    }
  }

  // 3. Sewa (522141)
  else if (kodeAkun === '522141' || kategori === 'Sewa') {
    dpp = Math.round((100 / 111) * bruto);
    if (bruto > 2000000 && isPKP) {
      ppn = Math.round((11 / 111) * bruto);
    }
    // PPh Final 4(2) sewa gedung / gudang
    pph4_2 = Math.round(0.10 * dpp);
    notes.push('PPh Final Pasal 4(2) Sewa Gedung/Gudang (10% x DPP)');
  }

  // 4. Jasa Lainnya / Pengiriman (521219 / 522191)
  else if (kodeAkun === '521219' || kodeAkun === '522191') {
    if (tarifPpnKhusus === '1') {
      dpp = Math.round((100 / 101) * bruto);
      ppn = Math.round((1 / 101) * bruto);
      pph23 = Math.round(0.02 * dpp);
      notes.push('PPN Final 1% & PPh 23 (2%) atas jasa pengiriman');
    } else {
      dpp = Math.round((100 / 111) * bruto);
      if (bruto > 2000000 && isPKP) {
        ppn = Math.round((11 / 111) * bruto);
      }
      pph23 = Math.round(0.02 * dpp);
      notes.push('PPh 23 Jasa Publikasi/Lainnya (2% x DPP)');
    }
  }

  // 5. Paket Meeting (524114 / 524119)
  else if (kodeAkun === '524114' || kodeAkun === '524119') {
    dpp = Math.round((100 / 111) * bruto);
    if (bruto > 2000000 && isPKP) {
      ppn = Math.round((11 / 111) * bruto);
    }
    pph23 = Math.round(0.02 * dpp);
    notes.push('PPh 23 Paket Meeting Hotel (2% x DPP)');
  }

  // Total Potongan Pajak
  const totalPotongan = pph21 + pph22 + pph23 + pph4_2;
  // Uang Bersih yang Diterima Rekanan/Penerima
  const netto = Math.max(0, bruto - totalPotongan);

  if (meterai > 0) {
    notes.push('Wajib Bea Meterai Rp 10.000 (transaksi > Rp 5.000.000)');
  }

  return {
    bruto,
    dpp,
    ppn,
    pph21,
    pph22,
    pph23,
    pph4_2,
    totalPotongan,
    netto,
    meterai,
    notes
  };
};

/**
 * Hitung PPh 21 secara akurat PER PENERIMA (petugas_lapangan) untuk SPJ Honor / Jasa Profesi:
 * - Selain Mitra/Non-PNS (PNS Gol IV = 15%, Gol III = 5%, Gol I/II = 0%) dikenakan langsung atas bruto.
 * - Mitra / Non-PNS membayar Rp 0 selama akumulasi honor bruto per orang pada bulan berjalan <= PTKP (Rp 4.500.000).
 */
export function calculateHonorPetugasTaxes({
  petugasList = [],
  pegawaiList = [],
  mitraList = [],
  periodeBulan = '',
  existingTransactions = [],
  excludeTxId = '',
  defaultHasNPWP = true,
  overridePnsGol = '' // '' = Auto sesuai profil tiap petugas, atau 'IV'|'III'|'II'|'MITRA'
}) {
  const details = [];
  let totalBruto = 0;
  let totalPph21 = 0;

  // Kumpulkan akumulasi honor bulan berjalan per kunci identitas Mitra dari SPJ lain yang sudah diajukan
  const priorMitraBrutoMap = new Map();
  if (periodeBulan && Array.isArray(existingTransactions)) {
    existingTransactions.forEach(tx => {
      if (!tx || tx.id === excludeTxId) return;
      if (tx.status_dokumen === 'Draft' || tx.status_dokumen === 'Perlu Perbaikan') return;
      const txBulan = tx.periode_bulan || (tx.tanggal_mulai_kegiatan || tx.tanggal_terima || '').slice(0, 7);
      if (txBulan !== periodeBulan) return;
      const list = tx.personel_kegiatan?.petugas_lapangan;
      if (!Array.isArray(list)) return;
      list.forEach(pt => {
        if (!pt?.isMitra) return;
        const val = Number(pt.nominal_honor != null ? pt.nominal_honor : (Number(pt.volume || 0) * Number(pt.harga_satuan || 0)));
        if (val <= 0) return;
        const key = String(pt.sobat_id || pt.mitra_id || pt.nama || '').trim().toLowerCase();
        if (key) priorMitraBrutoMap.set(key, (priorMitraBrutoMap.get(key) || 0) + val);
      });
    });
  }

  petugasList.forEach((p) => {
    const bruto = Number(
      p.nominal_honor != null
        ? p.nominal_honor
        : Number(p.volume || 0) * Number(p.harga_satuan || 0)
    );
    totalBruto += bruto;

    // Tentukan status golongan / Mitra Non-PNS untuk petugas ini
    let taxStatus = 'MITRA'; // 'MITRA' | 'IV' | 'III' | 'II' | 'I'
    const rowOverride = p.tax_golongan || '';

    if (rowOverride) {
      taxStatus = rowOverride;
    } else if (overridePnsGol && overridePnsGol !== 'AUTO') {
      taxStatus = overridePnsGol;
    } else if (p.isMitra) {
      taxStatus = 'MITRA';
    } else {
      const peg = pegawaiList.find(x => x.nip_baru === p.nip || x.nama?.toLowerCase() === p.nama?.toLowerCase());
      const detectedGol = extractPnsGolongan(
        p.pangkat_golongan || peg?.pangkat_golongan || '',
        p.status_pegawai || peg?.status_pegawai || ''
      );
      taxStatus = detectedGol || 'MITRA';
    }

    let pph21 = 0;
    let tarifLabel = 'PTKP Rp 4,5 jt/bln (0%)';
    let priorBulan = 0;

    if (taxStatus === 'IV') {
      pph21 = Math.round(bruto * 0.15);
      tarifLabel = 'PNS Gol. IV (15%)';
    } else if (taxStatus === 'III') {
      pph21 = Math.round(bruto * 0.05);
      tarifLabel = 'PNS Gol. III (5%)';
    } else if (taxStatus === 'II' || taxStatus === 'I') {
      pph21 = 0;
      tarifLabel = `PNS Gol. ${taxStatus} (0%)`;
    } else {
      // Mitra / Non-PNS: cek batas PTKP Rp 4.500.000 per orang per bulan
      const key = String(p.sobat_id || p.mitra_id || p.nama || '').trim().toLowerCase();
      priorBulan = key ? (priorMitraBrutoMap.get(key) || 0) : 0;
      const cumulativeBruto = priorBulan + bruto;
      const hasNpwp = Boolean(defaultHasNPWP);
      const taxCum = calcNonPnsPph21(cumulativeBruto, hasNpwp);
      const taxPrior = calcNonPnsPph21(priorBulan, hasNpwp);
      pph21 = Math.max(0, taxCum - taxPrior);
      if (key) priorMitraBrutoMap.set(key, cumulativeBruto);

      if (pph21 > 0) {
        tarifLabel = `> PTKP (${hasNpwp ? '5%' : '6%'})`;
      } else {
        tarifLabel = 'Di bawah PTKP (Rp 0)';
      }
    }

    totalPph21 += pph21;
    details.push({
      uid: p.uid,
      nama: p.nama,
      isMitra: Boolean(p.isMitra),
      taxStatus,
      bruto,
      priorBulan,
      cumulativeBruto: priorBulan + bruto,
      pph21,
      netto: Math.max(0, bruto - pph21),
      tarifLabel
    });
  });

  const netto = Math.max(0, totalBruto - totalPph21);
  const meterai = totalBruto > 5000000 ? 10000 : 0;
  const pnsTaxedCount = details.filter(d => d.taxStatus === 'IV' || d.taxStatus === 'III').length;
  const mitraOverPtkpCount = details.filter(d => d.taxStatus === 'MITRA' && d.pph21 > 0).length;
  const mitraUnderPtkpCount = details.filter(d => d.taxStatus === 'MITRA' && d.pph21 === 0).length;

  const notes = [];
  if (pnsTaxedCount > 0) {
    notes.push(`${pnsTaxedCount} penerima PNS Gol III/IV dikenakan PPh 21 Final (5% / 15%).`);
  }
  if (mitraUnderPtkpCount > 0) {
    notes.push(`${mitraUnderPtkpCount} penerima Mitra/Non-PNS dengan honor <= PTKP Rp 4.500.000/bln dikenakan PPh 21 Rp 0.`);
  }
  if (mitraOverPtkpCount > 0) {
    notes.push(`${mitraOverPtkpCount} penerima Mitra/Non-PNS melewati PTKP Rp 4.500.000/bln dikenakan PPh 21 atas kelebihannya.`);
  }
  if (meterai > 0) {
    notes.push('Wajib Bea Meterai Rp 10.000 (transaksi > Rp 5.000.000)');
  }

  return {
    bruto: totalBruto,
    dpp: totalBruto,
    ppn: 0,
    pph21: totalPph21,
    pph22: 0,
    pph23: 0,
    pph4_2: 0,
    totalPotongan: totalPph21,
    netto,
    meterai,
    details,
    notes
  };
}
