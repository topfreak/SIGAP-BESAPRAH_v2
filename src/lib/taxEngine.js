/**
 * SIGAP BESAPRAH - Tax Engine
 * Referensi aturan perpajakan instansi pemerintah BPS:
 * - PMK 231/PMK.03/2019 jo. PMK 59/PMK.03/2022 (Bendahara Pemerintah: PPN 11%, PPh 22 1,5%/3%, PPh 23 2%/4%, PPh 4(2) 10%)
 * - PMK 58/PMK.03/2022 (Pengadaan melalui E-Katalog / Marketplace Pemerintah)
 * - PMK 113/PMK.05/2012 & UU PPh Ps. 4(3) (Perjalanan Dinas / Translok Perorangan bukan objek PPh/PPN)
 * - PMK 262/PMK.03/2010 & PP 80/2010 (PPh 21 Final atas Honorarium / Uang Makan / Lembur PNS: Gol IV 15%, Gol III 5%, Gol I/II 0%)
 * - Mitra / Non-PNS: PTKP Rp 4.500.000 / orang / bulan (<= PTKP Rp 0; > PTKP 5% NPWP/NIK atau 6% Non-NPWP)
 */

export const PTKP_BULANAN_NON_PNS = 4500000;

/**
 * Katalog tipe rekanan / skema transaksi untuk seluruh akun belanja APBN BPS.
 */
export const REKANAN_TYPE_CATALOG = [
  // Perjalanan Dinas & Transport
  {
    value: 'perjadin_perorangan',
    label: 'Perjalanan Dinas / Translok Perorangan',
    taxBadge: 'Pajak 0% (Netto 100%)',
    badgeTone: 'emerald',
    description: 'Pegawai atau Mitra pelaksana — bukan objek pemotongan PPh/PPN (PMK 113/2012)',
    group: 'Perjalanan Dinas & Transport (524111 / 524113)',
  },
  {
    value: 'sewa_kendaraan',
    label: 'Sewa Kendaraan / Carter Transportasi Rekanan',
    taxBadge: 'PPh 23 (2%/4%) + PPN',
    badgeTone: 'amber',
    description: 'Jasa sewa kendaraan/angkutan darat melalui PO/rekanan',
    group: 'Perjalanan Dinas & Transport (524111 / 524113)',
  },
  {
    value: 'hotel_penginapan',
    label: 'Hotel / Penginapan Dinas',
    taxBadge: 'Non-PPN (PB1 Daerah)',
    badgeTone: 'indigo',
    description: 'Bill hotel perjalanan dinas pegawai — dikecualikan dari PPN Pusat',
    group: 'Perjalanan Dinas & Transport (524111 / 524113)',
  },
  {
    value: 'tiket_transport',
    label: 'Tiket Pesawat / KA / Kapal / Travel Agen',
    taxBadge: 'Bebas Potong PPh',
    badgeTone: 'emerald',
    description: 'Tiket angkutan umum resmi bebas pemotongan PPh 22/23 oleh Bendahara',
    group: 'Perjalanan Dinas & Transport (524111 / 524113)',
  },
  // Bahan, Barang, Konsumsi & Modal
  {
    value: 'toko',
    label: 'Toko / Penyedia Barang / ATK / Cetak / Aset Modal',
    taxBadge: 'PPN 11% + PPh 22 (> 2 Jt)',
    badgeTone: 'purple',
    description: 'Belanja barang/bahan/modal > Rp 2 juta dari rekanan PKP/Non-PKP',
    group: 'Belanja Barang, Konsumsi & Modal (521211 / 521811 / 53xxxx)',
  },
  {
    value: 'catering',
    label: 'Jasa Katering / Konsumsi Rapat',
    taxBadge: 'PPh 23 (2%/4%)',
    badgeTone: 'amber',
    description: 'Dikenakan PPh 23 tanpa batas minimal (bukan objek PPN Pusat)',
    group: 'Belanja Barang, Konsumsi & Modal (521211 / 521811 / 53xxxx)',
  },
  {
    value: 'ekatalog_pmk58',
    label: 'E-Katalog / Marketplace Pemerintah (PMK 58/2022)',
    taxBadge: 'Dipungut Marketplace',
    badgeTone: 'indigo',
    description: 'PPN 11% & PPh 22 0,5% langsung dipungut Marketplace Pengadaan',
    group: 'Belanja Barang, Konsumsi & Modal (521211 / 521811 / 53xxxx)',
  },
  {
    value: 'usaha_kecil_non_pkp',
    label: 'Warung / UMKM Non-PKP / Transaksi <= Rp 2 Juta',
    taxBadge: 'Bebas Pungut Rp 0',
    badgeTone: 'emerald',
    description: 'Pembelian barang s.d. Rp 2 juta atau rekanan dikecualikan pungutan',
    group: 'Belanja Barang, Konsumsi & Modal (521211 / 521811 / 53xxxx)',
  },
  // Jasa, Pemeliharaan & Pengiriman
  {
    value: 'jasa',
    label: 'Penyedia Jasa / Servis / Pemeliharaan / Publisitas',
    taxBadge: 'PPh 23 (2%/4%) + PPN',
    badgeTone: 'amber',
    description: 'Jasa servis kendaraan/AC/komputer/teknis/publikasi tanpa batas minimal',
    group: 'Jasa, Pemeliharaan & Pengiriman (521114 / 521219 / 522191 / 523xxx)',
  },
  {
    value: 'kurir',
    label: 'Jasa Pos / Kurir / Pengiriman Paket',
    taxBadge: 'PPN 1,1% + PPh 23',
    badgeTone: 'purple',
    description: 'PPN Besaran Tertentu 1,1% (PMK 71/2022) & PPh Pasal 23',
    group: 'Jasa, Pemeliharaan & Pengiriman (521114 / 521219 / 522191 / 523xxx)',
  },
  // Sewa & Paket Meeting
  {
    value: 'sewa_gedung',
    label: 'Sewa Tanah / Gedung / Gudang / Ruang',
    taxBadge: 'PPh Ps. 4(2) 10% + PPN',
    badgeTone: 'rose',
    description: 'PPh Final 10% atas sewa tanah/bangunan tanpa batas minimal',
    group: 'Sewa & Paket Meeting (522141 / 524114 / 524119)',
  },
  {
    value: 'sewa_alat',
    label: 'Sewa Tenda / Mesin / Peralatan Lain',
    taxBadge: 'PPh 23 (2%/4%) + PPN',
    badgeTone: 'amber',
    description: 'Sewa harta selain tanah dan bangunan (PPh Pasal 23)',
    group: 'Sewa & Paket Meeting (522141 / 524114 / 524119)',
  },
  {
    value: 'paket_meeting',
    label: 'Paket Meeting Hotel (Fullboard / Fullday / Halfday)',
    taxBadge: 'PPh 23 (2%/4%)',
    badgeTone: 'amber',
    description: 'Jasa penyelenggaraan meeting hotel (akomodasi hotel objek PB1 Daerah)',
    group: 'Sewa & Paket Meeting (522141 / 524114 / 524119)',
  },
  // Daya & Jasa dan Pegawai
  {
    value: 'daya_jasa',
    label: 'Utilitas Resmi PLN / PDAM / Telkom / Internet',
    taxBadge: 'Non-Potong PPh',
    badgeTone: 'emerald',
    description: 'Tagihan utilitas BUMN/BUMD tidak dipotong PPh 22/23 oleh Bendahara',
    group: 'Daya & Jasa / Belanja Pegawai (51xxxx / 52211x)',
  },
  {
    value: 'belanja_pegawai',
    label: 'Belanja Pegawai ASN (Gaji / Tukin / Uang Makan / Lembur)',
    taxBadge: 'PPh 21 APBN',
    badgeTone: 'indigo',
    description: 'Mengikuti aturan DTP APBN atau tarif Final Gol IV/III/II-I',
    group: 'Daya & Jasa / Belanja Pegawai (51xxxx / 52211x)',
  },
];

/**
 * Mengelompokkan opsi `REKANAN_TYPE_CATALOG` berdasarkan `<optgroup>`,
 * menaruh grup yang paling relevan dengan `kodeAkun` di urutan paling atas.
 */
export function getGroupedRekananOptions(kodeAkun = '') {
  const code = String(kodeAkun || '').trim();
  let primaryGroup = '';
  if (code === '524111' || code === '524113') {
    primaryGroup = 'Perjalanan Dinas & Transport (524111 / 524113)';
  } else if (code === '522141' || code === '524114' || code === '524119') {
    primaryGroup = 'Sewa & Paket Meeting (522141 / 524114 / 524119)';
  } else if (code === '521114' || code === '521219' || code === '522191' || code.startsWith('523')) {
    primaryGroup = 'Jasa, Pemeliharaan & Pengiriman (521114 / 521219 / 522191 / 523xxx)';
  } else if (code.startsWith('51') || code.startsWith('52211')) {
    primaryGroup = 'Daya & Jasa / Belanja Pegawai (51xxxx / 52211x)';
  } else {
    primaryGroup = 'Belanja Barang, Konsumsi & Modal (521211 / 521811 / 53xxxx)';
  }

  const groupMap = new Map();
  REKANAN_TYPE_CATALOG.forEach((opt) => {
    if (!groupMap.has(opt.group)) groupMap.set(opt.group, []);
    groupMap.get(opt.group).push(opt);
  });

  const entries = Array.from(groupMap.entries()).map(([group, options]) => ({ group, options }));
  entries.sort((a, b) => {
    if (a.group === primaryGroup) return -1;
    if (b.group === primaryGroup) return 1;
    return 0;
  });
  return entries;
}

/**
 * Mengembalikan daftar datar `REKANAN_TYPE_CATALOG` yang diurutkan dengan opsi
 * yang paling sesuai dengan `kodeAkun` di posisi teratas.
 */
export function getOrderedRekananOptions(kodeAkun = '') {
  const groups = getGroupedRekananOptions(kodeAkun);
  return groups.flatMap((g, groupIdx) =>
    g.options.map((opt) => ({
      ...opt,
      isRecommendedGroup: groupIdx === 0,
    }))
  );
}

/**
 * Mengembalikan profil rekanan & pajak default yang direkomendasikan untuk suatu kode akun MAK.
 */
export function getDefaultTaxProfileForAkun(kodeAkun = '', subJenis = '', kategori = '') {
  const code = String(kodeAkun || '').trim();
  const sub = String(subJenis || '').toLowerCase();
  const kat = String(kategori || '').toLowerCase();

  if (code.startsWith('51') || kat.includes('pegawai')) {
    return {
      rekanan_type: 'belanja_pegawai',
      is_pkp: false,
      has_npwp: true,
      tarif_ppn: '11',
      mode: 'pegawai',
    };
  }
  if (code === '521213' || code === '522151' || code === '521115' || kat === 'honor') {
    return {
      rekanan_type: 'jasa',
      is_pkp: false,
      has_npwp: true,
      tarif_ppn: '11',
      mode: 'honor',
    };
  }
  if (code === '524111' || code === '524113' || kat.includes('transport')) {
    const isHotelHint = sub.includes('hotel') || sub.includes('penginapan');
    return {
      rekanan_type: isHotelHint ? 'hotel_penginapan' : 'perjadin_perorangan',
      is_pkp: false,
      has_npwp: true,
      tarif_ppn: '11',
      mode: 'transport',
    };
  }
  if (code === '524114' || code === '524119' || kat.includes('meeting')) {
    const isPeserta = sub.includes('perjadin') || sub.includes('peserta') || sub.includes('transport');
    return {
      rekanan_type: isPeserta ? 'perjadin_perorangan' : 'paket_meeting',
      is_pkp: false,
      has_npwp: true,
      tarif_ppn: '11',
      mode: 'meeting',
    };
  }
  if (code === '522141' || kat === 'sewa') {
    return {
      rekanan_type: sub.includes('kendaraan') || sub.includes('alat') ? 'sewa_alat' : 'sewa_gedung',
      is_pkp: true,
      has_npwp: true,
      tarif_ppn: '11',
      mode: 'sewa',
    };
  }
  if (code === '521114' || kat.includes('pengiriman')) {
    return {
      rekanan_type: 'kurir',
      is_pkp: true,
      has_npwp: true,
      tarif_ppn: '1',
      mode: 'jasa',
    };
  }
  if (code.startsWith('52211') || kat.includes('daya')) {
    return {
      rekanan_type: 'daya_jasa',
      is_pkp: false,
      has_npwp: true,
      tarif_ppn: '11',
      mode: 'daya_jasa',
    };
  }
  if (code === '521219' || code === '522191' || code.startsWith('523') || kat.includes('pemeliharaan') || kat === 'jasa') {
    return {
      rekanan_type: 'jasa',
      is_pkp: true,
      has_npwp: true,
      tarif_ppn: '11',
      mode: 'jasa',
    };
  }
  if (code.startsWith('53') || kat.includes('modal')) {
    return {
      rekanan_type: 'toko',
      is_pkp: true,
      has_npwp: true,
      tarif_ppn: '11',
      mode: 'barang',
    };
  }
  if (sub.includes('konsumsi') || sub.includes('makan') || sub.includes('katering')) {
    return {
      rekanan_type: 'catering',
      is_pkp: false,
      has_npwp: true,
      tarif_ppn: '11',
      mode: 'barang',
    };
  }

  return {
    rekanan_type: 'toko',
    is_pkp: true,
    has_npwp: true,
    tarif_ppn: '11',
    mode: 'barang',
  };
}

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

/**
 * Menghitung PPN dan DPP secara konsisten dari nominal bruto inklusif pajak.
 */
function computeDppAndPpn(bruto, { isPKP, tarifPpnKhusus = '11', minPpnThreshold = 2000000 }) {
  if (!isPKP || bruto <= minPpnThreshold) {
    return { dpp: bruto, ppn: 0 };
  }
  if (tarifPpnKhusus === '1') {
    // Jasa pengiriman / besaran tertentu 1,1% (atau 1% sesuai opsi)
    const dpp = Math.round((100 / 101.1) * bruto);
    return { dpp, ppn: bruto - dpp };
  }
  const dpp = Math.round((100 / 111) * bruto);
  return { dpp, ppn: Math.round((11 / 111) * bruto) };
}

export const calculateTaxes = ({
  kodeAkun = '',
  kategori = '',
  nominal, // Nilai belanja termasuk PPN / Nilai bruto
  isPKP = true, // Apakah rekanan Pengusaha Kena Pajak
  rekananType = 'toko', // Nilai dari REKANAN_TYPE_CATALOG
  penerimaPnsGol = null, // 'IV', 'III', 'II', 'I'
  isMitraNonPns = true,
  hasNPWP = true,
  tarifPpnKhusus = '11', // '11' or '1' (misal jasa pengiriman)
  jumlahPenerima = 1, // Untuk membagi bruto per penerima saat simulasi honor kolektif
}) => {
  const bruto = Number(nominal) || 0;
  const code = String(kodeAkun || '').trim();
  const rType = String(rekananType || '').trim();
  const penerimaCount = Math.max(1, parseInt(jumlahPenerima, 10) || 1);

  let dpp = bruto;
  let ppn = 0;
  let pph21 = 0;
  let pph22 = 0;
  let pph23 = 0;
  let pph4_2 = 0;
  const meterai = bruto > 5000000 ? 10000 : 0;
  const notes = [];

  // 1. Akun Honor (521213, 522151, 521115) atau kategori Honor
  if (code === '521213' || code === '522151' || code === '521115' || kategori === 'Honor') {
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

  // 2. Belanja Pegawai (51xxxx)
  else if (rType === 'belanja_pegawai' || code.startsWith('51') || kategori === 'Belanja Pegawai') {
    dpp = bruto;
    if (penerimaPnsGol === 'IV') {
      pph21 = Math.round(bruto * 0.15);
      notes.push('PPh 21 Final Golongan IV (Uang Makan / Lembur ASN): 15% x Bruto');
    } else if (penerimaPnsGol === 'III') {
      pph21 = Math.round(bruto * 0.05);
      notes.push('PPh 21 Final Golongan III (Uang Makan / Lembur ASN): 5% x Bruto');
    } else if (penerimaPnsGol === 'II' || penerimaPnsGol === 'I') {
      pph21 = 0;
      notes.push('PPh 21 Final Golongan I & II: 0%');
    } else {
      pph21 = 0;
      notes.push('Gaji Induk / Tukin APBN: Pemotongan PPh 21 mengikuti daftar gaji/GPP DTP APBN (potongan tambahan SPJ Rp 0)');
    }
  }

  // 3. Perjalanan Dinas / Transport Perorangan, Hotel, Tiket, atau Utilitas BUMN
  else if (
    rType === 'perjadin_perorangan' ||
    rType === 'tiket_transport' ||
    rType === 'hotel_penginapan' ||
    rType === 'daya_jasa' ||
    rType === 'usaha_kecil_non_pkp' ||
    ((code === '524111' || code === '524113' || kategori === 'Transport') &&
      rType !== 'sewa_kendaraan' &&
      rType !== 'sewa_alat' &&
      rType !== 'sewa_gedung' &&
      rType !== 'jasa' &&
      rType !== 'paket_meeting' &&
      rType !== 'catering')
  ) {
    dpp = bruto;
    if (rType === 'hotel_penginapan') {
      notes.push('Penginapan / Hotel Dinas: Bukan objek PPN Pusat (objek Pajak Hotel/PB1 Daerah) dan bebas pemotongan PPh Bendahara atas biaya riil pegawai');
    } else if (rType === 'tiket_transport') {
      notes.push('Tiket Maskapai / KA / Angkutan Umum: Dibebaskan dari pemotongan PPh 22/23 oleh Bendahara Pemerintah');
    } else if (rType === 'daya_jasa') {
      notes.push('Tagihan Utilitas Resmi (Listrik/Air/Telepon/Internet BUMN/BUMD): Tidak dipotong PPh 22/23 oleh Bendahara');
    } else if (rType === 'usaha_kecil_non_pkp') {
      notes.push('Rekanan Non-PKP / Transaksi <= Rp 2.000.000: PPN & PPh 22 tidak dipungut Bendahara (Rp 0)');
    } else {
      notes.push('Perjalanan Dinas / Translok Perorangan (PMK 113/PMK.05/2012 & UU PPh Ps. 4(3)): Bukan objek pemotongan PPh 21/22/23 maupun PPN (Netto 100%)');
    }
  }

  // 4. E-Katalog / Marketplace Pemerintah (PMK 58/PMK.03/2022)
  else if (rType === 'ekatalog_pmk58') {
    const res = computeDppAndPpn(bruto, { isPKP: true, tarifPpnKhusus: '11', minPpnThreshold: 0 });
    dpp = res.dpp;
    ppn = res.ppn;
    const estPph22Marketplace = Math.round(0.005 * dpp);
    notes.push(`Pengadaan E-Katalog / Marketplace (PMK 58/2022): PPN 11% (Rp ${ppn.toLocaleString('id-ID')}) & PPh 22 0,5% (Rp ${estPph22Marketplace.toLocaleString('id-ID')}) dipungut langsung oleh pihak Marketplace`);
  }

  // 5. Sewa Tanah / Gedung / Gudang (PPh Final Pasal 4(2) 10%)
  else if (rType === 'sewa_gedung' || (code === '522141' && rType !== 'sewa_alat' && rType !== 'sewa_kendaraan')) {
    const res = computeDppAndPpn(bruto, { isPKP, tarifPpnKhusus });
    dpp = res.dpp;
    ppn = res.ppn;
    pph4_2 = Math.round(0.10 * dpp);
    if (ppn > 0) notes.push('PPN 11% (sewa gedung > Rp 2 jt dari PKP)');
    notes.push('PPh Final Pasal 4(2) Sewa Tanah/Bangunan: 10% x DPP (tanpa batas minimal)');
  }

  // 6. Katering / Jasa Boga (PPh 23 2% tanpa batas minimal; bukan objek PPN)
  else if (rType === 'catering') {
    dpp = bruto;
    ppn = 0;
    const tarif23 = hasNPWP ? 0.02 : 0.04;
    pph23 = Math.round(tarif23 * dpp);
    notes.push(`PPh 23 Jasa Katering/Boga: ${hasNPWP ? '2%' : '4% (Non-NPWP)'} x Bruto (bukan objek PPN Pusat, tanpa batas minimal)`);
  }

  // 7. Jasa Kurir / Pos / Pengiriman Paket (521114 / kurir)
  else if (rType === 'kurir' || code === '521114' || (tarifPpnKhusus === '1' && (code === '521219' || code === '522191'))) {
    const res = computeDppAndPpn(bruto, { isPKP, tarifPpnKhusus: '1', minPpnThreshold: 0 });
    dpp = res.dpp;
    ppn = res.ppn;
    const tarif23 = hasNPWP ? 0.02 : 0.04;
    pph23 = Math.round(tarif23 * dpp);
    if (ppn > 0) notes.push('PPN Besaran Tertentu 1,1% (PMK 71/2022 jasa pengiriman paket/pos)');
    notes.push(`PPh 23 Jasa Pengiriman/Kurir: ${hasNPWP ? '2%' : '4% (Non-NPWP)'} x DPP`);
  }

  // 8. Jasa Lainnya, Pemeliharaan, Sewa Kendaraan/Alat, & Paket Meeting (PPh 23 2%/4%)
  else if (
    rType === 'jasa' ||
    rType === 'sewa_kendaraan' ||
    rType === 'sewa_alat' ||
    rType === 'sewa' ||
    rType === 'paket_meeting' ||
    code === '521219' ||
    code === '522191' ||
    code.startsWith('523') ||
    code === '524114' ||
    code === '524119'
  ) {
    if (rType === 'paket_meeting' || code === '524114' || code === '524119') {
      dpp = bruto;
      ppn = 0;
      const tarif23 = hasNPWP ? 0.02 : 0.04;
      pph23 = Math.round(tarif23 * dpp);
      notes.push(`PPh 23 Jasa Penyelenggaraan Meeting/Hotel: ${hasNPWP ? '2%' : '4% (Non-NPWP)'} x DPP (akomodasi hotel merupakan objek PB1 Daerah)`);
    } else {
      const res = computeDppAndPpn(bruto, { isPKP, tarifPpnKhusus });
      dpp = res.dpp;
      ppn = res.ppn;
      if (ppn > 0) notes.push('PPN 11% (transaksi > Rp 2 jt dari PKP)');
      const tarif23 = hasNPWP ? 0.02 : 0.04;
      pph23 = Math.round(tarif23 * dpp);
      notes.push(
        `${
          rType === 'sewa_kendaraan'
            ? 'PPh 23 Sewa/Carter Kendaraan'
            : rType === 'sewa_alat'
            ? 'PPh 23 Sewa Peralatan'
            : 'PPh 23 Jasa/Pemeliharaan'
        }: ${hasNPWP ? '2%' : '4% (Non-NPWP)'} x DPP`
      );
    }
  }

  // 9. Belanja Barang / Bahan / ATK / Perlengkapan / Belanja Modal (521211, 521811, 521252, 521111, 53xxxx)
  else {
    const res = computeDppAndPpn(bruto, { isPKP, tarifPpnKhusus });
    dpp = res.dpp;
    ppn = res.ppn;
    if (ppn > 0) {
      notes.push('PPN 11% (transaksi > Rp 2 jt dari PKP)');
    }
    if (bruto > 2000000) {
      const tarif22 = hasNPWP ? 0.015 : 0.03;
      pph22 = Math.round(tarif22 * dpp);
      notes.push(`PPh 22 Pembelian Barang: ${hasNPWP ? '1,5%' : '3% (Non-NPWP)'} x DPP (transaksi > Rp 2 jt)`);
    } else if (bruto > 0) {
      notes.push('Pembelian barang <= Rp 2.000.000: PPN & PPh 22 tidak dipungut oleh Bendahara Pemerintah (Rp 0)');
    }
  }

  // Total Potongan Pajak oleh Bendahara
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
    notes,
    details
  };
}
