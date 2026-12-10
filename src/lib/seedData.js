/**
 * SIGAP BESAPRAH - Data Awal (Seed Data)
 * Sumber:
 * 1. Pegawai BPS Kabupaten Sambas.xlsx
 * 2. Kelengkapan SPJ.xlsx
 * 3. SPJ Proses 2026.xlsx
 */

export const PEGAWAI_LIST = [
  // 1. Superadmin Khusus Pengelola Sistem (Tanpa NIP, Pangkat/Gol, Jabatan Fungsional/Keuangan, dan Email)
  {
    nip_baru: "",
    nip_lama: "",
    username: "superadmin",
    password: "admin123",
    nama: "Superadmin SIGAP BESAPRAH",
    pangkat_golongan: "",
    jabatan: "",
    status_pegawai: "Administrator Sistem",
    jabatan_keuangan: "",
    tim_kerja: "",
    role: "superadmin",
    email: "",
    has_account: true,
    status_akun: "Aktif"
  },

  // 2. KPA: Solikhin, SST., M.Si (Jabatan Keuangan: KPA)
  {
    nip_baru: "197908271999121001",
    nip_lama: "340016058",
    username: "solikhin",
    password: "bps6101",
    nama: "Solikhin, SST., M.Si",
    pangkat_golongan: "Pembina Tk.I/IV/b",
    jabatan: "Kepala Kantor",
    status_pegawai: "PNS",
    jabatan_keuangan: "KPA",
    tim_kerja: "Pimpinan",
    role: "kpa",
    email: "solikhin@bps.go.id",
    has_account: true,
    status_akun: "Aktif"
  },

  // 3. Samsuri Sp, S.E. (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "197204191993111001",
    nip_lama: "340013716",
    username: null,
    password: null,
    nama: "Samsuri Sp, S.E.",
    pangkat_golongan: "Penata Tingkat I/III/d",
    jabatan: "Statistisi Penyelia",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "samsuri@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 4. Supardi, S.Mn. (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "197204071996031001",
    nip_lama: "340015261",
    username: null,
    password: null,
    nama: "Supardi, S.Mn.",
    pangkat_golongan: "Penata Tingkat I/III/d",
    jabatan: "Statistisi Ahli Muda",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "supardi@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 5. Adi Rakhmat Putranto, S.T (Jabatan Keuangan: Ketua Tim, Tim: Distribusi)
  {
    nip_baru: "198207142006041002",
    nip_lama: "340018451",
    username: "adi.rakhmat",
    password: "bps6101",
    nama: "Adi Rakhmat Putranto, S.T",
    pangkat_golongan: "Penata Tingkat I/III/d",
    jabatan: "Statistisi Ahli Muda",
    status_pegawai: "PNS",
    jabatan_keuangan: "Ketua Tim",
    tim_kerja: "Distribusi",
    role: "pj_kegiatan",
    email: "adi.rakhmat@bps.go.id",
    has_account: true,
    status_akun: "Aktif"
  },

  // 6. Fauzan Azim, SST (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "198510202009021003",
    nip_lama: "340050093",
    username: null,
    password: null,
    nama: "Fauzan Azim, SST",
    pangkat_golongan: "Penata Tingkat I/III/d",
    jabatan: "Statistisi Ahli Pertama",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "fauzan@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 7. Firmansyah, S.Si (Jabatan Keuangan: Ketua Tim, Tim: Distribusi)
  {
    nip_baru: "198507042010031003",
    nip_lama: "340053785",
    username: "firmansyah",
    password: "bps6101",
    nama: "Firmansyah, S.Si",
    pangkat_golongan: "Penata Tingkat I/III/d",
    jabatan: "Statistisi Ahli Muda",
    status_pegawai: "PNS",
    jabatan_keuangan: "Ketua Tim",
    tim_kerja: "Distribusi",
    role: "pj_kegiatan",
    email: "firmansyah@bps.go.id",
    has_account: true,
    status_akun: "Aktif"
  },

  // 8. Andi Noviantoni, S.P. (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "197911132011011004",
    nip_lama: "340055270",
    username: null,
    password: null,
    nama: "Andi Noviantoni, S.P.",
    pangkat_golongan: "Penata Tingkat I/III/d",
    jabatan: "Statistisi Ahli Muda",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "andi.noviantoni@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 9. Nuri Hayana, S.Si. (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "198406102011012028",
    nip_lama: "340055293",
    username: null,
    password: null,
    nama: "Nuri Hayana, S.Si.",
    pangkat_golongan: "Penata/III/c",
    jabatan: "Statistisi Ahli Muda",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "nuri.hayana@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 10. Fitria Wulandari, S.Tr.Stat. (Jabatan Keuangan: Ketua Tim, Tim: Sosial)
  {
    nip_baru: "199702272019012001",
    nip_lama: "340058741",
    username: "fitria.w",
    password: "bps6101",
    nama: "Fitria Wulandari, S.Tr.Stat.",
    pangkat_golongan: "Penata Muda Tingkat I/III/b",
    jabatan: "Statistisi Ahli Pertama",
    status_pegawai: "PNS",
    jabatan_keuangan: "Ketua Tim",
    tim_kerja: "Sosial",
    role: "pj_kegiatan",
    email: "fitria.wulandari@bps.go.id",
    has_account: true,
    status_akun: "Aktif"
  },

  // 11. Ria Hayatun Nur, S.Stat., M.Si (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "199108102019032001",
    nip_lama: "340059078",
    username: null,
    password: null,
    nama: "Ria Hayatun Nur, S.Stat., M.Si",
    pangkat_golongan: "Penata Muda Tingkat I/III/b",
    jabatan: "Statistisi Ahli Pertama",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "ria.hayatun@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 12. Dhimas Yuzi Alfarizzi, S.Tr.Stat. (Jabatan Keuangan: Ketua Tim & PPK, Tim: Neraca)
  {
    nip_baru: "200006272022011006",
    nip_lama: "340060580",
    username: "dhimas.yuzi",
    password: "bps6101",
    nama: "Dhimas Yuzi Alfarizzi, S.Tr.Stat.",
    pangkat_golongan: "Penata Muda Tingkat I/III/b",
    jabatan: "Statistisi Ahli Pertama",
    status_pegawai: "PNS",
    jabatan_keuangan: "Ketua Tim & PPK",
    tim_kerja: "Neraca",
    role: "ppk",
    email: "dhimas.yuzi@bps.go.id",
    has_account: true,
    status_akun: "Aktif"
  },

  // 13. Nurhidayatul Fitri, S.Tr.Stat. (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "199901182022012002",
    nip_lama: "340060832",
    username: null,
    password: null,
    nama: "Nurhidayatul Fitri, S.Tr.Stat.",
    pangkat_golongan: "Penata Muda Tingkat I/III/b",
    jabatan: "Statistisi Ahli Pertama",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "nurhidayatul.fitri@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 14. Alifah Zalfa Azizah, S.Tr.Stat. (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "200010082023022002",
    nip_lama: "340061663",
    username: null,
    password: null,
    nama: "Alifah Zalfa Azizah, S.Tr.Stat.",
    pangkat_golongan: "Penata Muda/ III/a",
    jabatan: "Statistisi Ahli Pertama",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "alifah.zalfa@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 15. Talitha Nabila Saifana, S.Tr.Stat. (Jabatan Keuangan: Ketua Tim, Tim: IPDS)
  {
    nip_baru: "200003232023022003",
    nip_lama: "340062067",
    username: "talitha",
    password: "bps6101",
    nama: "Talitha Nabila Saifana, S.Tr.Stat.",
    pangkat_golongan: "Penata Muda/ III/a",
    jabatan: "Pranata Komputer Ahli Pertama",
    status_pegawai: "PNS",
    jabatan_keuangan: "Ketua Tim",
    tim_kerja: "IPDS",
    role: "pj_kegiatan",
    email: "talitha.nabila@bps.go.id",
    has_account: true,
    status_akun: "Aktif"
  },

  // 16. Dwi Karunia Syaputri, S.Tr.Stat. (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "200001052023102001",
    nip_lama: "340062415",
    username: null,
    password: null,
    nama: "Dwi Karunia Syaputri, S.Tr.Stat.",
    pangkat_golongan: "Penata Muda/ III/a",
    jabatan: "Pranata Komputer Ahli Pertama",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "dwi.karunia@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 17. Zahra Maharani, S.Tr.Stat (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "200106012024122001",
    nip_lama: "340063600",
    username: null,
    password: null,
    nama: "Zahra Maharani, S.Tr.Stat",
    pangkat_golongan: "Penata Muda/ III/a",
    jabatan: "Statistisi Ahli Pertama",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "zahra.maharani@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 18. Dermawati Rematos Siahaan, A.Md.T (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "199811282022032007",
    nip_lama: "340061238",
    username: null,
    password: null,
    nama: "Dermawati Rematos Siahaan, A.Md.T",
    pangkat_golongan: "Pengatur Tk I/II/d",
    jabatan: "Statistisi Terampil",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "dermawati@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 19. Muhammad Reynaldi, A.Md (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "199904212022031005",
    nip_lama: "340061436",
    username: null,
    password: null,
    nama: "Muhammad Reynaldi, A.Md",
    pangkat_golongan: "Pengatur/II/c",
    jabatan: "Statistisi Terampil",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "reynaldi@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 20. Suhaimi, S.Mn (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "198010232025211025",
    nip_lama: "340065717",
    username: null,
    password: null,
    nama: "Suhaimi, S.Mn",
    pangkat_golongan: "IX",
    jabatan: "Penata Layanan Operasional",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "suhaimi@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 21. Diva Maharani Basuki, S.Tr.Stat. (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "200202192026032001",
    nip_lama: "340066191",
    username: null,
    password: null,
    nama: "Diva Maharani Basuki, S.Tr.Stat.",
    pangkat_golongan: "Penata Muda/ III/a",
    jabatan: "Statistisi Ahli Pertama",
    status_pegawai: "CPNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "diva.maharani@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 22. Ade Wahyu Pratama Putri, SST (Jabatan Keuangan: PPSPM, Tim: Umum)
  {
    nip_baru: "199405122017012001",
    nip_lama: "340057751",
    username: "ade.wahyu",
    password: "bps6101",
    nama: "Ade Wahyu Pratama Putri, SST",
    pangkat_golongan: "Penata/III/c",
    jabatan: "Kasubbag Umum",
    status_pegawai: "PNS",
    jabatan_keuangan: "PPSPM",
    tim_kerja: "Umum",
    role: "ppspm",
    email: "ade.wahyu@bps.go.id",
    has_account: true,
    status_akun: "Aktif"
  },

  // 23. Lasmi, A.Md. (Jabatan Keuangan: Bendahara, Tim: Keuangan)
  {
    nip_baru: "198210202011012009",
    nip_lama: "340055288",
    username: "lasmi",
    password: "bps6101",
    nama: "Lasmi, A.Md.",
    pangkat_golongan: "Penata Muda Tk.I/III/b",
    jabatan: "Statistisi Penyelia",
    status_pegawai: "PNS",
    jabatan_keuangan: "Bendahara",
    tim_kerja: "Keuangan",
    role: "bendahara",
    email: "lasmi@bps.go.id",
    has_account: true,
    status_akun: "Aktif"
  },

  // 24. Erika Anastasia Putri, A.Md.Ak (Jabatan Keuangan: Arsip, Tim: Keuangan)
  {
    nip_baru: "200207292025062001",
    nip_lama: "340063748",
    username: "erika",
    password: "bps6101",
    nama: "Erika Anastasia Putri, A.Md.Ak",
    pangkat_golongan: "Pengatur/II/c",
    jabatan: "Pranata Keuangan APBN",
    status_pegawai: "PNS",
    jabatan_keuangan: "Arsip",
    tim_kerja: "Keuangan",
    role: "verifikator",
    email: "erika.anastasia@bps.go.id",
    has_account: true,
    status_akun: "Aktif"
  },

  // 25. Mursalin (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "198007042025211030",
    nip_lama: "340065250",
    username: null,
    password: null,
    nama: "Mursalin",
    pangkat_golongan: "V",
    jabatan: "Operator Layanan Operasional",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "mursalin@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  },

  // 26. Nurdiyanto (Tanpa Jabatan Keuangan -> Tidak dibuatkan akun)
  {
    nip_baru: "198606032025211064",
    nip_lama: "340065329",
    username: null,
    password: null,
    nama: "Nurdiyanto",
    pangkat_golongan: "V",
    jabatan: "Operator Layanan Operasional",
    status_pegawai: "PNS",
    jabatan_keuangan: "-",
    tim_kerja: "-",
    role: "pegawai",
    email: "nurdiyanto@bps.go.id",
    has_account: false,
    status_akun: "Tanpa Akun"
  }
];

export const TIM_KERJA_LIST = [
  { id: "Umum", nama: "Bagian Umum & Tata Usaha", persenSelesai: 66 },
  { id: "Produksi", nama: "Tim Statistik Produksi", persenSelesai: 61 },
  { id: "Distribusi", nama: "Tim Statistik Distribusi", persenSelesai: 57 },
  { id: "Sosial", nama: "Tim Statistik Sosial", persenSelesai: 59 },
  { id: "Neraca", nama: "Tim Nerwilis & Analisis", persenSelesai: 68 },
  { id: "IPDS", nama: "Tim IPDS & TI", persenSelesai: 75 }
];

export const DOK_PENGADAAN_524114 = [
  "Invoice",
  "List Kamar Hotel",
  "SK PPK",
  "Formulir Identifikasi Kebutuhan",
  "Formulir Perencanaan Pengadaan",
  "Rencana Umum Pengadaan (RUP)",
  "Penetapan Spesifikasi Teknis",
  "Penetapan RAB",
  "Penetapan Rancangan Kontrak",
  "Permintaan Pemilihan kepada Pejabat Pengadaan (jika pengadaan di atas 200 Juta)",
  "Permintaan Pokja Pemilihan kepada Ka UKPBJ (jika pengadaan di atas 200 Juta)",
  "SK Pokja Pemilihan (jika pengadaan di atas 200 Juta)",
  "Surat Penugasan Pokja Pemilihan",
  "Bukti Pemesanan / Surat Undangan Penyampaian Penawaran",
  "BA Negosiasi Teknis dan Harga",
  "Laporan Hasil Pemilihan",
  "Kontrak Kerjasama dengan Pihak Hotel",
  "Surat Perintah Mulai Kerja (SPMK)",
  "Berita Acara Pemeriksaan Pekerjaan (BAPP)"
];

const SYARAT_521811_BASE = [
  "SPM",
  "SP2D Satker",
  "SP2D Bank",
  "KAK",
  "Form Permintaan",
  "Komitmen/Kontrak (Bukti Pembelian / Kuitansi / Surat Pesanan)",
  "Bukti Prestasi (Kuitansi atau Invoice dengan Cap PPK)"
];

const SYARAT_52211X = [
  ...SYARAT_521811_BASE,
  "Faktur Pajak",
  "SSP"
];

const SYARAT_521211_PENGADAAN = [
  "SPM",
  "KAK",
  "SP2D Satker",
  "SP2D Bank",
  "Form Permintaan",
  "Komitmen/Kontrak (Bukti Pembelian / Kuitansi / Surat Pesanan)",
  "Bukti Prestasi (Kuitansi atau Invoice dengan Cap PPK)",
  "Faktur Pajak",
  "SSP",
  "Daftar Alokasi (Tanda Terima Petugas / Tanda Terima Barang PPK vs PJ)"
];

const SYARAT_521219_PENGIRIMAN = [
  "SPM",
  "SP2D Satker",
  "SP2D Bank",
  "KAK",
  "Form Permintaan",
  "Komitmen/Kontrak (Bukti Pembelian / Kuitansi / Surat Pesanan)",
  "Bukti Prestasi (Kuitansi atau Invoice dengan Cap PPK)",
  "Invoice / Resi Pengiriman / Surat Tanda Terima Barang (STT) (Opsional)",
  "Faktur Pajak"
];

const SYARAT_521219_ASURANSI = [
  "SPM",
  "SP2D Satker",
  "SP2D Bank",
  "KAK",
  "Form Permintaan",
  "Komitmen/Kontrak (Bukti Pembelian / Kuitansi / Surat Pesanan)",
  "Premi Sesuai Peserta",
  "Polis Asuransi",
  "Kartu Tanda Kepesertaan",
  "SSP"
];

const SYARAT_521213_MAP = {
  "Honor Petugas": [
    "SPM",
    "SP2D Satker",
    "SP2D Bank",
    "KAK",
    "Form Permintaan",
    "SK KPA",
    "Daftar Rekap Kuitansi dari Aplikasi BOS",
    "Bukti Pembayaran (Bukti Transfer)",
    "SSP"
  ],
  "Honor Pengajar": [
    "SPM",
    "SP2D Satker",
    "SP2D Bank",
    "KAK",
    "Form Permintaan",
    "SK KPA",
    "Jadwal Kegiatan",
    "Daftar Hadir (Panitia, Pengajar, dan Peserta)",
    "Daftar Rekap Kuitansi dari Aplikasi BOS",
    "Lap Pengajar / Bahan Paparan / Notulen",
    "Surat Tugas",
    "Bukti Pembayaran (Bukti Transfer)",
    "SSP"
  ],
  "Honor Pokja": [
    "SPM",
    "SP2D Satker",
    "SP2D Bank",
    "KAK",
    "Form Permintaan",
    "SK KPA",
    "Daftar Rekap Kuitansi dari Aplikasi BOS",
    "Lap Tim Pokja / Notulen",
    "Matriks Alokasi Pokja",
    "Bukti Pembayaran (Bukti Transfer)",
    "SSP"
  ],
  "Honor Opr Satker": [
    "SPM",
    "SP2D Satker",
    "SP2D Bank",
    "KAK",
    "Form Permintaan",
    "SK KPA",
    "Daftar Rekap Kuitansi dari Aplikasi BOS",
    "Bukti Pembayaran (Bukti Transfer)",
    "SSP"
  ],
  "Honor Narsum/ Moderator": [
    "SPM",
    "SP2D Satker",
    "SP2D Bank",
    "KAK",
    "Form Permintaan",
    "SK KPA",
    "Undangan Moderator / Narasumber",
    "Undangan Peserta",
    "Jadwal Kegiatan",
    "Daftar Hadir Moderator / Narasumber",
    "Curriculum Vitae (CV)",
    "Daftar Rekap Kuitansi dari Aplikasi BOS",
    "Bahan Paparan / Notulen",
    "Bukti Pembayaran (Bukti Transfer)",
    "SSP"
  ]
};

const SYARAT_MEETING_PERJADIN = [
  "SPM",
  "SP2D Satker",
  "SP2D Bank",
  "KAK",
  "Form Permintaan",
  "Surat Tugas",
  "SPD",
  "Surat Undangan",
  "Jadwal Kegiatan",
  "SK Penetapan Peserta Pelatihan",
  "Surat Pernyataan Tidak Menggunakan Kendis Selain Mitra (yang Bersifat Lumpsum)",
  "Presensi dan Uang Makan",
  "Daftar Rincian Perhitungan Pembayaran Perjadin",
  "Tiket Pesawat / Tiket Taxi (PP)",
  "Boarding Pass (PP)",
  "Bill Hotel (Kondisional)",
  "Bukti Transfer",
  "Daftar Hadir",
  "Laporan Kegiatan / Notulen dan Dokumentasi"
];

const SYARAT_MEETING_HOTEL_NON_FULLBOARD = [
  "SPM",
  "SP2D Satker",
  "SP2D Bank",
  "KAK",
  "Form Permintaan",
  "Surat Tugas",
  "SPD",
  "Surat Undangan",
  "Jadwal Kegiatan",
  "Surat Pernyataan Fasilitas Kantor Tidak Mencukupi",
  "Daftar Hadir",
  "Laporan Kegiatan / Notulen dan Dokumentasi",
  "Kelengkapan Berkas Pengadaan (Dok Pengadaan 524114/524119)",
  "SSP"
];

const SYARAT_MEETING_FULLBOARD_HOTEL = [
  "SPM",
  "SP2D Satker",
  "SP2D Bank",
  "KAK",
  "Form Permintaan",
  "Surat Tugas",
  "SPD",
  "Surat Undangan",
  "Jadwal Kegiatan",
  "Surat Pernyataan Fasilitas Kantor Tidak Mencukupi",
  "Daftar Hadir",
  "Laporan Kegiatan / Notulen dan Dokumentasi",
  "Kelengkapan Berkas Pengadaan (Dok Pengadaan 524114/524119)",
  "Room List Check-in H-1",
  "List Kamar Hotel yang Dilegalisasi oleh Pihak Hotel",
  "SSP"
];

const SYARAT_524114_MAP = {
  "Paket Fullboard Meeting (Hotel)": SYARAT_MEETING_FULLBOARD_HOTEL,
  "Paket Fullboard Meeting (Perjadin)": SYARAT_MEETING_PERJADIN,
  "Paket Fullday Meeting (Hotel)": SYARAT_MEETING_HOTEL_NON_FULLBOARD,
  "Paket Fullday Meeting (Perjadin)": SYARAT_MEETING_PERJADIN,
  "Paket Halfday Meeting (Hotel)": SYARAT_MEETING_HOTEL_NON_FULLBOARD,
  "Paket Halfday Meeting (Perjadin)": SYARAT_MEETING_PERJADIN
};

const SYARAT_53_523111 = [
  "SPM",
  "SP2D Satker",
  "SP2D Bank",
  "KAK",
  "Form Permintaan",
  "Kelengkapan Berkas Pengadaan",
  "Dokumentasi"
];

const SYARAT_523121_521252 = [
  "SPM",
  "SP2D Satker",
  "SP2D Bank",
  "KAK",
  "Form Permintaan",
  "Komitmen/Kontrak (Bukti Pembelian / Kuitansi / Surat Pesanan)",
  "Bukti Prestasi (Kuitansi atau Invoice dengan Cap PPK)",
  "Foto Dokumentasi"
];

export const KODE_AKUN_LIST = [
  {
    kode: "51",
    nama: "Belanja Pegawai (Gaji, TK, Uang Makan, Lembur)",
    kategori: "Belanja Pegawai",
    subJenis: ["Gaji", "TK", "Uang Makan", "Lembur"],
    syarat: [
      "SPM",
      "SP2D Satker",
      "SP2D Bank",
      "KAK",
      "Form Permintaan",
      "Daftar Gaji/TK/Uang Makan/Lembur",
      "Daftar Perubahan Data Pegawai",
      "SSP"
    ],
    syaratBySubJenis: {
      "Gaji": [
        "SPM",
        "SP2D Satker",
        "SP2D Bank",
        "KAK",
        "Form Permintaan",
        "Daftar Gaji/TK/Uang Makan/Lembur",
        "Daftar Perubahan Data Pegawai",
        "SSP"
      ],
      "TK": [
        "SPM",
        "SP2D Satker",
        "SP2D Bank",
        "KAK",
        "Form Permintaan",
        "Daftar Gaji/TK/Uang Makan/Lembur",
        "Rekap TK per Kelas Jabatan",
        "SPTJM",
        "Presensi",
        "SSP"
      ],
      "Uang Makan": [
        "SPM",
        "SP2D Satker",
        "SP2D Bank",
        "KAK",
        "Form Permintaan",
        "Daftar Gaji/TK/Uang Makan/Lembur",
        "Presensi",
        "SSP"
      ],
      "Lembur": [
        "SPM",
        "SP2D Satker",
        "SP2D Bank",
        "KAK",
        "Form Permintaan",
        "Daftar Gaji/TK/Uang Makan/Lembur",
        "Presensi",
        "SPKL",
        "Daftar Hadir Lembur",
        "Laporan Lembur",
        "SSP"
      ]
    }
  },
  {
    kode: "521114",
    nama: "Belanja Pengiriman Surat Dinas Pos Pusat",
    kategori: "Pengiriman / Pos",
    subJenis: ["Pengiriman Surat Dinas POS"],
    syarat: SYARAT_521219_PENGIRIMAN
  },
  {
    kode: "521115",
    nama: "Belanja Honor Operasional Satuan Kerja",
    kategori: "Honor",
    subJenis: ["Honor Opr Satker", "Honor Pokja"],
    syarat: SYARAT_521213_MAP["Honor Opr Satker"],
    syaratBySubJenis: {
      "Honor Opr Satker": SYARAT_521213_MAP["Honor Opr Satker"],
      "Honor Pokja": SYARAT_521213_MAP["Honor Pokja"]
    }
  },
  {
    kode: "521211",
    nama: "Belanja Bahan",
    kategori: "Bahan & Konsumsi",
    subJenis: ["Cetak", "ATK/ Perlengkapan", "Paket Data", "Konsumsi"],
    syarat: SYARAT_521211_PENGADAAN,
    syaratBySubJenis: {
      "Cetak": SYARAT_521211_PENGADAAN,
      "ATK/ Perlengkapan": SYARAT_521211_PENGADAAN,
      "Paket Data": [
        "SPM",
        "KAK",
        "SP2D Satker",
        "SP2D Bank",
        "Form Permintaan",
        "Komitmen/Kontrak (Bukti Pembelian / Kuitansi / Surat Pesanan)",
        "Bukti Prestasi (Kuitansi atau Invoice dengan Cap PPK)",
        "Faktur Pajak",
        "SSP",
        "Daftar Nama dan Nomor HP Penerima Paket Data/Pulsa",
        "Bukti Tanda Terima Paket Data/Pulsa (SS)"
      ],
      "Konsumsi": [
        "SPM",
        "KAK",
        "SP2D Satker",
        "SP2D Bank",
        "Form Permintaan",
        "Surat Undangan",
        "Daftar Hadir",
        "Notulensi dan Dokumentasi Kegiatan",
        "Komitmen/Kontrak (Bukti Pembelian / Kuitansi / Surat Pesanan)",
        "Bukti Prestasi (Kuitansi atau Invoice dengan Cap PPK)",
        "Dokumentasi Konsumsi",
        "Faktur Pajak",
        "SSP"
      ]
    }
  },
  {
    kode: "521213",
    nama: "Belanja Honor Output Kegiatan",
    kategori: "Honor",
    subJenis: ["Honor Petugas", "Honor Pengajar", "Honor Pokja", "Honor Opr Satker", "Honor Narsum/ Moderator"],
    syarat: SYARAT_521213_MAP["Honor Petugas"],
    syaratBySubJenis: SYARAT_521213_MAP
  },
  {
    kode: "521219",
    nama: "Belanja Barang Non Operasional Lainnya",
    kategori: "Pengadaan / Jasa Lainnya",
    subJenis: ["Pengiriman", "Asuransi"],
    syarat: SYARAT_521219_PENGIRIMAN,
    syaratBySubJenis: {
      "Pengiriman": SYARAT_521219_PENGIRIMAN,
      "Asuransi": SYARAT_521219_ASURANSI
    }
  },
  {
    kode: "521252",
    nama: "Belanja Peralatan dan Mesin (Ekstrakomptabel)",
    kategori: "Pemeliharaan / Perlengkapan",
    subJenis: [],
    syarat: SYARAT_523121_521252
  },
  {
    kode: "521811",
    nama: "Belanja Persediaan Barang Konsumsi",
    kategori: "Pengadaan",
    subJenis: [],
    syarat: [
      ...SYARAT_521811_BASE,
      "Daftar Alokasi (Tanda Terima Petugas / Tanda Terima Barang PPK vs PJ) Kondisional",
      "Faktur Pajak",
      "SSP"
    ]
  },
  {
    kode: "522111",
    nama: "Belanja Langganan Listrik",
    kategori: "Daya & Jasa",
    subJenis: [],
    syarat: SYARAT_52211X
  },
  {
    kode: "522112",
    nama: "Belanja Langganan Telepon",
    kategori: "Daya & Jasa",
    subJenis: [],
    syarat: SYARAT_52211X
  },
  {
    kode: "522113",
    nama: "Belanja Langganan Air",
    kategori: "Daya & Jasa",
    subJenis: [],
    syarat: SYARAT_52211X
  },
  {
    kode: "522119",
    nama: "Belanja Langganan Daya dan Jasa Lainnya",
    kategori: "Daya & Jasa",
    subJenis: [],
    syarat: SYARAT_52211X
  },
  {
    kode: "522141",
    nama: "Belanja Sewa",
    kategori: "Sewa",
    subJenis: [],
    syarat: [
      ...SYARAT_521811_BASE,
      "Invoice",
      "Fotokopi SIM/KTP dan STNK (untuk Sewa Kendaraan Perorangan)",
      "Faktur Pajak",
      "SSP"
    ]
  },
  {
    kode: "522151",
    nama: "Belanja Jasa Profesi",
    kategori: "Honor",
    subJenis: ["Honor Narsum/ Moderator", "Honor Pengajar"],
    syarat: SYARAT_521213_MAP["Honor Narsum/ Moderator"],
    syaratBySubJenis: {
      "Honor Narsum/ Moderator": SYARAT_521213_MAP["Honor Narsum/ Moderator"],
      "Honor Pengajar": SYARAT_521213_MAP["Honor Pengajar"]
    }
  },
  {
    kode: "522191",
    nama: "Belanja Jasa Lainnya",
    kategori: "Jasa",
    subJenis: [],
    syarat: [
      ...SYARAT_521811_BASE,
      "Laporan Pelaksanaan Kegiatan dan Dokumentasi Kegiatan",
      "Faktur Pajak",
      "SSP"
    ]
  },
  {
    kode: "523111",
    nama: "Belanja Pemeliharaan Gedung dan Bangunan",
    kategori: "Pemeliharaan",
    subJenis: [],
    syarat: SYARAT_53_523111
  },
  {
    kode: "523121",
    nama: "Belanja Pemeliharaan Peralatan dan Mesin",
    kategori: "Pemeliharaan",
    subJenis: [],
    syarat: SYARAT_523121_521252
  },
  {
    kode: "524111",
    nama: "Belanja Perjalanan Dinas Biasa",
    kategori: "Transport",
    subJenis: [],
    syarat: [
      "SPM",
      "SP2D Satker",
      "SP2D Bank",
      "KAK",
      "Form Permintaan",
      "Surat Tugas",
      "SPD/Visum",
      "Kuitansi Perjalanan Dinas dari Aplikasi BOS",
      "Rincian Biaya Perjalanan Dinas dari BOS",
      "Tiket Pesawat / Tiket Taxi (PP)",
      "Boarding Pass (PP)",
      "Bill dan Bukti Pembayaran Hotel",
      "Daftar Pengeluaran Riil untuk Transpor yang Tidak Ada Tanda Bukti (Selain Lumpsum)",
      "Surat Pernyataan Tidak Menggunakan Kendis Selain Mitra (yang Bersifat Lumpsum)",
      "Laporan Perjalanan Dinas",
      "Presensi",
      "Bukti Transfer",
      "Laporan Gratifikasi"
    ]
  },
  {
    kode: "524113",
    nama: "Belanja Perjalanan Dinas Dalam Kota",
    kategori: "Transport",
    subJenis: ["≤ 8 Jam", "> 8 Jam"],
    syarat: [
      "SPM",
      "SP2D Satker",
      "SP2D Bank",
      "KAK",
      "Form Permintaan",
      "Surat Tugas",
      "Visum",
      "Kuitansi Transport / Daftar Biaya Transport Lokal (dari Aplikasi BOS)",
      "Daftar Pengeluaran Riil untuk Transpor yang Tidak Ada Tanda Bukti (Selain Lumpsum)",
      "Surat Pernyataan Tidak Menggunakan Kendis Selain Mitra (yang Bersifat Lumpsum)",
      "Laporan Perjalanan Dinas dan Dokumentasi Kegiatan",
      "Bukti Pembayaran (Bukti Transfer)"
    ],
    syaratBySubJenis: {
      "≤ 8 Jam": [
        "SPM",
        "SP2D Satker",
        "SP2D Bank",
        "KAK",
        "Form Permintaan",
        "Surat Tugas",
        "Visum",
        "Kuitansi Transport / Daftar Biaya Transport Lokal (dari Aplikasi BOS)",
        "Daftar Pengeluaran Riil untuk Transpor yang Tidak Ada Tanda Bukti (Selain Lumpsum)",
        "Surat Pernyataan Tidak Menggunakan Kendis Selain Mitra (yang Bersifat Lumpsum)",
        "Laporan Perjalanan Dinas dan Dokumentasi Kegiatan",
        "Bukti Pembayaran (Bukti Transfer)"
      ],
      "> 8 Jam": [
        "SPM",
        "SP2D Satker",
        "SP2D Bank",
        "KAK",
        "Form Permintaan",
        "Surat Tugas",
        "SPD",
        "Visum",
        "Kuitansi Transport (dari Aplikasi BOS)",
        "Rincian Biaya Perjalanan Dinas / DOP (dari Aplikasi BOS)",
        "Daftar Pengeluaran Riil untuk Transpor yang Tidak Ada Tanda Bukti (Selain Lumpsum)",
        "Surat Pernyataan Tidak Menggunakan Kendis Selain Mitra (yang Bersifat Lumpsum)",
        "Bill dan Bukti Pembayaran Hotel",
        "Jadwal Kegiatan (Lebih dari 8 Jam) atau Dokumen Pendukung Lainnya",
        "Presensi",
        "Laporan Perjalanan Dinas dan Dokumentasi Kegiatan",
        "Bukti Pembayaran (Bukti Transfer)"
      ]
    }
  },
  {
    kode: "524114",
    nama: "Belanja Perjalanan Dinas Paket Meeting Dalam Kota",
    kategori: "Paket Meeting",
    subJenis: [
      "Paket Fullboard Meeting (Hotel)",
      "Paket Fullboard Meeting (Perjadin)",
      "Paket Fullday Meeting (Hotel)",
      "Paket Fullday Meeting (Perjadin)",
      "Paket Halfday Meeting (Hotel)",
      "Paket Halfday Meeting (Perjadin)"
    ],
    syarat: SYARAT_MEETING_FULLBOARD_HOTEL,
    syaratBySubJenis: SYARAT_524114_MAP,
    dokPengadaan: DOK_PENGADAAN_524114
  },
  {
    kode: "524119",
    nama: "Belanja Perjalanan Dinas Paket Meeting Luar Kota",
    kategori: "Paket Meeting",
    subJenis: [
      "Paket Fullboard Meeting (Hotel)",
      "Paket Fullboard Meeting (Perjadin)",
      "Paket Fullday Meeting (Hotel)",
      "Paket Fullday Meeting (Perjadin)",
      "Paket Halfday Meeting (Hotel)",
      "Paket Halfday Meeting (Perjadin)"
    ],
    syarat: SYARAT_MEETING_FULLBOARD_HOTEL,
    syaratBySubJenis: SYARAT_524114_MAP,
    dokPengadaan: DOK_PENGADAAN_524114
  },
  {
    kode: "532111",
    nama: "Belanja Modal (53 / Peralatan & Mesin)",
    kategori: "Belanja Modal",
    subJenis: [],
    syarat: SYARAT_53_523111
  },
  {
    kode: "521111",
    nama: "Belanja Keperluan Perkantoran",
    kategori: "Operasional Kantor",
    subJenis: [],
    syarat: [
      "SPM",
      "SP2D Satker",
      "SP2D Bank",
      "KAK",
      "Form Permintaan",
      "Komitmen/Kontrak (Bukti Pembelian / Kuitansi / Surat Pesanan)",
      "Bukti Prestasi (Kuitansi atau Invoice dengan Cap PPK)",
      "Faktur Pajak",
      "SSP"
    ]
  }
];

/**
 * Mencari konfigurasi MAK berdasarkan kode akun tepat atau awalan kelompok akun (51*, 53*, 52211*)
 */
export function findAkunConfigByKode(kodeAkun) {
  const code = String(kodeAkun || '').trim();
  if (!code) return null;
  const exact = KODE_AKUN_LIST.find(a => a.kode === code);
  if (exact) return exact;
  if (code.startsWith('51')) return KODE_AKUN_LIST.find(a => a.kode === '51') || null;
  if (code.startsWith('53')) return KODE_AKUN_LIST.find(a => a.kode === '532111') || null;
  if (code.startsWith('52211')) return KODE_AKUN_LIST.find(a => a.kode === '522119') || null;
  return null;
}

/**
 * Mengambil daftar dokumen syarat berdasarkan Kode Akun Belanja dan Sub-Jenis opsional
 */
export function getSyaratDokumenByAkun(kodeAkun, subJenis = '') {
  const found = findAkunConfigByKode(kodeAkun);
  if (found) {
    if (subJenis && found.syaratBySubJenis && found.syaratBySubJenis[subJenis]) {
      return found.syaratBySubJenis[subJenis];
    }
    return found.syarat || [];
  }
  return [
    "SPM",
    "SP2D Satker",
    "SP2D Bank",
    "KAK",
    "Form Permintaan",
    "Komitmen/Kontrak (Bukti Pembelian / Kuitansi / Surat Pesanan)",
    "Bukti Prestasi (Kuitansi atau Invoice dengan Cap PPK)"
  ];
}

export const KECAMATAN_SAMBAS = [
  "Selakau",
  "Selakau Timur",
  "Pemangkat",
  "Semparuk",
  "Salatiga",
  "Tebas",
  "Tekarang",
  "Sambas",
  "Subah",
  "Sebawi",
  "Sajad",
  "Jawai",
  "Jawai Selatan",
  "Teluk Keramat",
  "Galing",
  "Tangaran",
  "Sejangkung",
  "Sajingan Besar",
  "Paloh"
];

// Data riil 20 transaksi awal dari SPJ Proses 2026.xlsx dengan detail Meja Berkas
export const INITIAL_TRANSACTIONS = [
  {
    id: "spj-001",
    no_pengajuan: "00042A",
    no_spm_spp: "00042A",
    kategori_belanja: "Honor",
    kode_akun: "521213",
    uraian_kegiatan: "PES Januari 2026",
    tim_kerja: "Sosial",
    pj_kegiatan_nip: "198406102011012028", // Nuri Hayana
    pj_nama: "Nuri Hayana, S.Si.",
    pengaju_nip: "199702272019012001",
    pengaju_nama: "Fitria Wulandari",
    mekanisme_ls_gup: "LS",
    jumlah_pengeluaran: 1113000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 1113000,
    status_dokumen: "Selesai",
    kelengkapan_dokumen: "LENGKAP",
    posisi_dokumen: "Selesai",
    meja_berkas: "Meja Arsip Keuangan (Lunas / SP2D Terbit)",
    tanggal_terima: "2026-02-02",
    tanggal_proses: "2026-02-02",
    tanggal_sp2d: "2026-02-05",
    catatan_kekurangan: "",
    review_ppk: "Disetujui tanpa catatan",
    review_ppspm: "Disetujui tanpa catatan",
    review_bdh: "Telah ditransfer ke rekening penerima"
  },
  {
    id: "spj-002",
    no_pengajuan: "00036A",
    no_spm_spp: "00036A",
    kategori_belanja: "Honor",
    kode_akun: "521213",
    uraian_kegiatan: "VHTS Januari 2026",
    tim_kerja: "Distribusi",
    pj_kegiatan_nip: "200010082023022002",
    pj_nama: "Alifah Zalfa Azizah",
    pengaju_nip: "197204191993111001",
    pengaju_nama: "Samsuri Sp, S.E.",
    mekanisme_ls_gup: "LS",
    jumlah_pengeluaran: 2244000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 2244000,
    status_dokumen: "Selesai",
    kelengkapan_dokumen: "LENGKAP",
    posisi_dokumen: "Selesai",
    meja_berkas: "Meja Arsip Keuangan (Lunas / SP2D Terbit)",
    tanggal_terima: "2026-02-02",
    tanggal_proses: "2026-02-02",
    tanggal_sp2d: "2026-02-04",
    catatan_kekurangan: "",
    review_ppk: "Disetujui tanpa catatan",
    review_ppspm: "Disetujui tanpa catatan",
    review_bdh: "Selesai"
  },
  {
    id: "spj-003",
    no_pengajuan: "00034A",
    no_spm_spp: "00034A",
    kategori_belanja: "Non Gaji",
    kode_akun: "521211",
    uraian_kegiatan: "Uang Makan PNS Bulan Januari 2026",
    tim_kerja: "Umum",
    pj_kegiatan_nip: "199405122017012001",
    pj_nama: "Ade Wahyu Pratama Putri",
    pengaju_nip: "200207292025062001",
    pengaju_nama: "Erika Anastasia Putri",
    mekanisme_ls_gup: "LS",
    jumlah_pengeluaran: 13933000,
    jumlah_potongan: 625700,
    jumlah_pembayaran: 13307300,
    status_dokumen: "Selesai",
    kelengkapan_dokumen: "LENGKAP",
    posisi_dokumen: "Selesai",
    meja_berkas: "Meja Arsip Keuangan (Lunas / SP2D Terbit)",
    tanggal_terima: "2026-02-02",
    tanggal_proses: "2026-02-02",
    tanggal_sp2d: "2026-02-03",
    catatan_kekurangan: "",
    review_ppk: "Disetujui tanpa catatan",
    review_ppspm: "Disetujui tanpa catatan",
    review_bdh: "Selesai"
  },
  {
    id: "spj-004",
    no_pengajuan: "00071A",
    no_spm_spp: "00071A",
    kategori_belanja: "Honor",
    kode_akun: "521213",
    uraian_kegiatan: "Pengelola Keuangan Januari 2026",
    tim_kerja: "Umum",
    pj_kegiatan_nip: "198207142006041002",
    pj_nama: "Adi Rakhmat Putranto",
    pengaju_nip: "200207292025062001",
    pengaju_nama: "Erika Anastasia Putri",
    mekanisme_ls_gup: "LS",
    jumlah_pengeluaran: 3690000,
    jumlah_potongan: 278500,
    jumlah_pembayaran: 3411500,
    status_dokumen: "Selesai",
    kelengkapan_dokumen: "LENGKAP",
    posisi_dokumen: "Selesai",
    meja_berkas: "Meja Arsip Keuangan (Lunas / SP2D Terbit)",
    tanggal_terima: "2026-02-02",
    tanggal_proses: "2026-02-02",
    tanggal_sp2d: "2026-02-05",
    catatan_kekurangan: "",
    review_ppk: "Disetujui tanpa catatan",
    review_ppspm: "Disetujui tanpa catatan",
    review_bdh: "Selesai"
  },
  {
    id: "spj-005",
    no_pengajuan: "00072A",
    no_spm_spp: "00072A",
    kategori_belanja: "Honor",
    kode_akun: "521213",
    uraian_kegiatan: "Pejabat Pengadaan Januari 2026",
    tim_kerja: "Umum",
    pj_kegiatan_nip: "198207142006041002",
    pj_nama: "Adi Rakhmat Putranto",
    pengaju_nip: "200207292025062001",
    pengaju_nama: "Erika Anastasia Putri",
    mekanisme_ls_gup: "LS",
    jumlah_pengeluaran: 680000,
    jumlah_potongan: 34000,
    jumlah_pembayaran: 646000,
    status_dokumen: "Selesai",
    kelengkapan_dokumen: "LENGKAP",
    posisi_dokumen: "Selesai",
    meja_berkas: "Meja Arsip Keuangan (Lunas / SP2D Terbit)",
    tanggal_terima: "2026-02-02",
    tanggal_proses: "2026-02-02",
    tanggal_sp2d: "2026-02-05",
    catatan_kekurangan: "",
    review_ppk: "Disetujui",
    review_ppspm: "Disetujui",
    review_bdh: "Selesai"
  },
  {
    id: "spj-006",
    no_pengajuan: "00068A",
    no_spm_spp: "00068A",
    kategori_belanja: "Honor",
    kode_akun: "521213",
    uraian_kegiatan: "Survei HP Januari 2026",
    tim_kerja: "Distribusi",
    pj_kegiatan_nip: "198406102011012028",
    pj_nama: "Nuri Hayana, S.Si.",
    pengaju_nip: "197204191993111001",
    pengaju_nama: "Samsuri Sp, S.E.",
    mekanisme_ls_gup: "LS",
    jumlah_pengeluaran: 912000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 912000,
    status_dokumen: "Perlu Perbaikan",
    kelengkapan_dokumen: "BELUM LENGKAP",
    posisi_dokumen: "Perlu Revisi",
    meja_berkas: "Meja PJ Kegiatan (Revisi Dokumen)",
    tanggal_terima: "2026-02-11",
    tanggal_proses: "",
    tanggal_sp2d: "2026-02-25",
    catatan_kekurangan: "Form Permintaan & SK KPA belum lengkap, visum belum ditandatangani",
    review_ppk: "Perlu Perbaikan",
    review_ppspm: "Menunggu revisi PPK",
    review_bdh: "Menunggu"
  },
  {
    id: "spj-007",
    no_pengajuan: "00069A",
    no_spm_spp: "00069A",
    kategori_belanja: "Honor",
    kode_akun: "521213",
    uraian_kegiatan: "Survei HPJ Januari 2026",
    tim_kerja: "Distribusi",
    pj_kegiatan_nip: "198406102011012028",
    pj_nama: "Nuri Hayana, S.Si.",
    pengaju_nip: "197204191993111001",
    pengaju_nama: "Samsuri Sp, S.E.",
    mekanisme_ls_gup: "LS",
    jumlah_pengeluaran: 288000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 288000,
    status_dokumen: "Perlu Perbaikan",
    kelengkapan_dokumen: "BELUM LENGKAP",
    posisi_dokumen: "Perlu Revisi",
    meja_berkas: "Meja PJ Kegiatan (Revisi Dokumen)",
    tanggal_terima: "2026-02-11",
    tanggal_proses: "",
    tanggal_sp2d: "2026-02-25",
    catatan_kekurangan: "Kurang Form Permintaan, SK KPA, dan Visum",
    review_ppk: "Perlu Perbaikan",
    review_ppspm: "Menunggu",
    review_bdh: "Menunggu"
  },
  {
    id: "spj-008",
    no_pengajuan: "00070A",
    no_spm_spp: "00070A",
    kategori_belanja: "Honor",
    kode_akun: "521213",
    uraian_kegiatan: "HPT Januari 2026",
    tim_kerja: "Distribusi",
    pj_kegiatan_nip: "198406102011012028",
    pj_nama: "Nuri Hayana, S.Si.",
    pengaju_nip: "197204191993111001",
    pengaju_nama: "Samsuri Sp, S.E.",
    mekanisme_ls_gup: "GUP",
    jumlah_pengeluaran: 53000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 53000,
    status_dokumen: "Perlu Perbaikan",
    kelengkapan_dokumen: "BELUM LENGKAP",
    posisi_dokumen: "Perlu Revisi",
    meja_berkas: "Meja PJ Kegiatan (Revisi Dokumen)",
    tanggal_terima: "2026-02-11",
    tanggal_proses: "",
    tanggal_sp2d: "2026-02-25",
    catatan_kekurangan: "KAK belum ada, form permintaan belum ditandatangani",
    review_ppk: "Perlu Perbaikan",
    review_ppspm: "Menunggu",
    review_bdh: "Menunggu"
  },
  {
    id: "spj-009",
    no_pengajuan: "00101A",
    no_spm_spp: "00101A",
    kategori_belanja: "Honor",
    kode_akun: "521213",
    uraian_kegiatan: "Petugas pendataan lapangan updating listing (susenas maret 2026)",
    tim_kerja: "Sosial",
    pj_kegiatan_nip: "199901182022012002",
    pj_nama: "Nurhidayatul Fitri",
    pengaju_nip: "198510202009021003",
    pengaju_nama: "Fauzan Azim",
    mekanisme_ls_gup: "LS",
    jumlah_pengeluaran: 13050000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 13050000,
    status_dokumen: "Di PPSPM",
    kelengkapan_dokumen: "BELUM LENGKAP",
    posisi_dokumen: "Di PPSPM",
    meja_berkas: "Meja PPSPM (Pengujian Formal & Penerbitan SPM)",
    tanggal_terima: "2026-03-04",
    tanggal_proses: "2026-03-06",
    tanggal_sp2d: "",
    catatan_kekurangan: "Baru daftar penerimaan, BAST dan visum sedang dilengkapi",
    review_ppk: "Disetujui PPK, diteruskan ke Bendahara",
    review_bdh: "Verifikasi kuitansi dan pajak tuntas, diteruskan ke PPSPM",
    review_ppspm: "Sedang dalam pengujian SPM akhir"
  },
  {
    id: "spj-010",
    no_pengajuan: "00103A",
    no_spm_spp: "00103A",
    kategori_belanja: "Honor",
    kode_akun: "521213",
    uraian_kegiatan: "Petugas pendataan Susenas Maret 2026",
    tim_kerja: "Sosial",
    pj_kegiatan_nip: "199901182022012002",
    pj_nama: "Nurhidayatul Fitri",
    pengaju_nip: "198510202009021003",
    pengaju_nama: "Fauzan Azim",
    mekanisme_ls_gup: "LS",
    jumlah_pengeluaran: 95744000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 95744000,
    status_dokumen: "Di Bendahara",
    kelengkapan_dokumen: "BELUM LENGKAP",
    posisi_dokumen: "Di Bendahara",
    meja_berkas: "Meja Bendahara (Verifikasi Kuitansi, Pajak & Kas)",
    tanggal_terima: "2026-03-04",
    tanggal_proses: "2026-03-05",
    tanggal_sp2d: "",
    catatan_kekurangan: "Baru daftar penerimaan, rekapitulasi SLS sedang diverifikasi",
    review_ppk: "Komitmen disetujui PPK, berkas di Meja Bendahara",
    review_bdh: "Sedang diverifikasi kuitansi dan potongan pajak",
    review_ppspm: "Menunggu"
  },
  {
    id: "spj-011",
    no_pengajuan: "00105A",
    no_spm_spp: "00105A",
    kategori_belanja: "Honor",
    kode_akun: "521213",
    uraian_kegiatan: "Petugas pendataan lapangan Seruti Terintegrasi Susenas TW1 2026",
    tim_kerja: "Sosial",
    pj_kegiatan_nip: "199901182022012002",
    pj_nama: "Nurhidayatul Fitri",
    pengaju_nip: "198510202009021003",
    pengaju_nama: "Fauzan Azim",
    mekanisme_ls_gup: "LS",
    jumlah_pengeluaran: 13920000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 13920000,
    status_dokumen: "Di PPK",
    kelengkapan_dokumen: "BELUM LENGKAP",
    posisi_dokumen: "Di PPK",
    meja_berkas: "Meja PPK (Peninjauan Komitmen & SPP)",
    tanggal_terima: "2026-03-04",
    tanggal_proses: "",
    tanggal_sp2d: "",
    catatan_kekurangan: "Baru daftar penerimaan",
    review_ppk: "Menunggu kelengkapan KAK & SK",
    review_ppspm: "Menunggu",
    review_bdh: "Menunggu"
  },
  {
    id: "spj-012",
    no_pengajuan: "00108A",
    no_spm_spp: "00108A",
    kategori_belanja: "Honor",
    kode_akun: "521213",
    uraian_kegiatan: "KSA Padi Februari",
    tim_kerja: "Produksi",
    pj_kegiatan_nip: "198507042010031003",
    pj_nama: "Firmansyah, S.Si",
    pengaju_nip: "197911132011011004",
    pengaju_nama: "Andi Noviantoni",
    mekanisme_ls_gup: "LS",
    jumlah_pengeluaran: 15840000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 15840000,
    status_dokumen: "Selesai",
    kelengkapan_dokumen: "LENGKAP",
    posisi_dokumen: "Selesai",
    meja_berkas: "Meja Arsip Keuangan (Lunas / SP2D Terbit)",
    tanggal_terima: "2026-03-04",
    tanggal_proses: "2026-03-06",
    tanggal_sp2d: "2026-03-06",
    catatan_kekurangan: "",
    review_ppk: "Disetujui tanpa catatan",
    review_ppspm: "Disetujui tanpa catatan",
    review_bdh: "Telah dibayar"
  },
  {
    id: "spj-013",
    no_pengajuan: "00109A",
    no_spm_spp: "00109A",
    kategori_belanja: "Honor",
    kode_akun: "521213",
    uraian_kegiatan: "KSA Jagung Februari",
    tim_kerja: "Produksi",
    pj_kegiatan_nip: "198507042010031003",
    pj_nama: "Firmansyah, S.Si",
    pengaju_nip: "197911132011011004",
    pengaju_nama: "Andi Noviantoni",
    mekanisme_ls_gup: "LS",
    jumlah_pengeluaran: 1120000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 1120000,
    status_dokumen: "Selesai",
    kelengkapan_dokumen: "LENGKAP",
    posisi_dokumen: "Selesai",
    meja_berkas: "Meja Arsip Keuangan (Lunas / SP2D Terbit)",
    tanggal_terima: "2026-03-04",
    tanggal_proses: "2026-03-06",
    tanggal_sp2d: "2026-03-06",
    catatan_kekurangan: "",
    review_ppk: "Disetujui tanpa catatan",
    review_ppspm: "Disetujui tanpa catatan",
    review_bdh: "Telah dibayar"
  },
  {
    id: "spj-014",
    no_pengajuan: "00115A",
    no_spm_spp: "00115A",
    kategori_belanja: "Honor",
    kode_akun: "521213",
    uraian_kegiatan: "Petugas Pendataan HP Februari 2026",
    tim_kerja: "Distribusi",
    pj_kegiatan_nip: "198406102011012028",
    pj_nama: "Nuri Hayana, S.Si.",
    pengaju_nip: "197204191993111001",
    pengaju_nama: "Samsuri Sp, S.E.",
    mekanisme_ls_gup: "LS",
    jumlah_pengeluaran: 912000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 912000,
    status_dokumen: "Di Bendahara",
    kelengkapan_dokumen: "BELUM LENGKAP",
    posisi_dokumen: "Di Bendahara",
    meja_berkas: "Meja Bendahara (Pencairan / Transfer CMS)",
    tanggal_terima: "2026-03-05",
    tanggal_proses: "2026-03-09",
    tanggal_sp2d: "",
    catatan_kekurangan: "Baru daftar penerimaan & Visum (-dedy belum ada)",
    review_ppk: "Disetujui",
    review_ppspm: "Disetujui",
    review_bdh: "Menunggu kelengkapan tanda terima asli"
  },
  {
    id: "spj-015",
    no_pengajuan: "00120T",
    no_spm_spp: "00120T",
    kategori_belanja: "Transport",
    kode_akun: "524113",
    uraian_kegiatan: "Translok Petugas Pendataan PES Februari 2026",
    tim_kerja: "Sosial",
    pj_kegiatan_nip: "198406102011012028",
    pj_nama: "Nuri Hayana, S.Si.",
    pengaju_nip: "199702272019012001",
    pengaju_nama: "Fitria Wulandari",
    mekanisme_ls_gup: "GUP",
    jumlah_pengeluaran: 680000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 680000,
    status_dokumen: "Perlu Perbaikan",
    kelengkapan_dokumen: "BELUM LENGKAP",
    posisi_dokumen: "Perlu Revisi",
    meja_berkas: "Meja PJ Kegiatan (Revisi Dokumen)",
    tanggal_terima: "2026-03-12",
    tanggal_proses: "",
    tanggal_sp2d: "",
    catatan_kekurangan: "Baru daftar penerimaan, visum desa belum berstempel",
    review_ppk: "Perlu Perbaikan",
    review_ppspm: "Menunggu",
    review_bdh: "Menunggu"
  },
  {
    id: "spj-016",
    no_pengajuan: "00252T",
    no_spm_spp: "00252T",
    kategori_belanja: "Penggantian Biaya Responden",
    kode_akun: "521219",
    uraian_kegiatan: "Penggantian Biaya Responden Ubinan Padi SR1 2026 (Maret-April)",
    tim_kerja: "Produksi",
    pj_kegiatan_nip: "198507042010031003",
    pj_nama: "Firmansyah, S.Si",
    pengaju_nip: "199904212022031005",
    pengaju_nama: "Muhammad Reynaldi",
    mekanisme_ls_gup: "GUP",
    jumlah_pengeluaran: 6549000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 6549000,
    status_dokumen: "Di PPK",
    kelengkapan_dokumen: "BELUM LENGKAP",
    posisi_dokumen: "Di PPK",
    meja_berkas: "Meja PPK (Peninjauan Komitmen)",
    tanggal_terima: "2026-03-10",
    tanggal_proses: "",
    tanggal_sp2d: "",
    catatan_kekurangan: "Surat pendelegasian wewenang belum ditandatangani Kepala Satker / PPK",
    review_ppk: "Menunggu TTD Surat Pendelegasian Wewenang",
    review_ppspm: "Menunggu",
    review_bdh: "Menunggu"
  },
  {
    id: "spj-017",
    no_pengajuan: "00298T",
    no_spm_spp: "00298T",
    kategori_belanja: "Transport",
    kode_akun: "524113",
    uraian_kegiatan: "Transport Lokal Petugas Pendataan Survei Indeks Produksi Hortikultura (VIP-Horti) 2026",
    tim_kerja: "Produksi",
    pj_kegiatan_nip: "197911132011011004",
    pj_nama: "Andi Noviantoni, S.P.",
    pengaju_nip: "200202192026032001",
    pengaju_nama: "Diva Maharani Basuki",
    mekanisme_ls_gup: "GUP",
    jumlah_pengeluaran: 430000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 430000,
    status_dokumen: "Perlu Perbaikan",
    kelengkapan_dokumen: "BELUM LENGKAP",
    posisi_dokumen: "Perlu Revisi",
    meja_berkas: "Meja PJ Kegiatan (Revisi Dokumen)",
    tanggal_terima: "2026-05-20",
    tanggal_proses: "",
    tanggal_sp2d: "",
    catatan_kekurangan: "KAK, Form Permintaan, SK KPA, Surat Tugas, dan Visum belum lengkap",
    review_ppk: "Perlu Perbaikan Berkas",
    review_ppspm: "Menunggu",
    review_bdh: "Menunggu"
  },
  {
    id: "spj-018",
    no_pengajuan: "00418T",
    no_spm_spp: "00418T",
    kategori_belanja: "Honor",
    kode_akun: "521213",
    uraian_kegiatan: "Pembayaran Honor Pendataan Lapangan Survei Konversi Gabah ke Beras (SKGB) Penggilingan 2026",
    tim_kerja: "Produksi",
    pj_kegiatan_nip: "200202192026032001",
    pj_nama: "Diva Maharani Basuki",
    pengaju_nip: "198507042010031003",
    pengaju_nama: "Firmansyah, S.Si",
    mekanisme_ls_gup: "LS",
    jumlah_pengeluaran: 1980000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 1980000,
    status_dokumen: "Di PPK",
    kelengkapan_dokumen: "BELUM LENGKAP",
    posisi_dokumen: "Di PPK",
    meja_berkas: "Meja PPK (Peninjauan Komitmen)",
    tanggal_terima: "2026-05-22",
    tanggal_proses: "",
    tanggal_sp2d: "",
    catatan_kekurangan: "SK sudah dikumpulkan tapi belum TTD Pak Suudi, belum revisi BOS",
    review_ppk: "Menunggu TTD SK dan revisi BOS",
    review_ppspm: "Menunggu",
    review_bdh: "Menunggu"
  },
  {
    id: "spj-019",
    no_pengajuan: "00435T",
    no_spm_spp: "00435T",
    kategori_belanja: "Transport",
    kode_akun: "524113",
    uraian_kegiatan: "Perjalanan Dinas Dalam Kota Transport Lokal Petugas Pemeriksaan Lapangan Rumah Tangga Indeks Komstrat 2026",
    tim_kerja: "Produksi",
    pj_kegiatan_nip: "198507042010031003",
    pj_nama: "Firmansyah, S.Si",
    pengaju_nip: "197204191993111001",
    pengaju_nama: "Samsuri Sp, S.E.",
    mekanisme_ls_gup: "GUP",
    jumlah_pengeluaran: 2120000,
    jumlah_potongan: 0,
    jumlah_pembayaran: 2120000,
    status_dokumen: "Di PPK",
    kelengkapan_dokumen: "BELUM LENGKAP",
    posisi_dokumen: "Di PPK",
    meja_berkas: "Meja PPK (Peninjauan Komitmen)",
    tanggal_terima: "2026-05-18",
    tanggal_proses: "",
    tanggal_sp2d: "",
    catatan_kekurangan: "Daftar Pengeluaran Riil (DOP) Pak Sam belum ada",
    review_ppk: "Menunggu DOP Pak Sam",
    review_ppspm: "Menunggu",
    review_bdh: "Menunggu"
  },
  {
    id: "spj-020",
    no_pengajuan: "00520A",
    no_spm_spp: "00520A",
    kategori_belanja: "Konsumsi",
    kode_akun: "521211",
    uraian_kegiatan: "Pengadaan Konsumsi Pelatihan Petugas Survei Harga Perdesaan 2026",
    tim_kerja: "Distribusi",
    pj_kegiatan_nip: "198406102011012028",
    pj_nama: "Nuri Hayana, S.Si.",
    pengaju_nip: "197204191993111001",
    pengaju_nama: "Samsuri Sp, S.E.",
    mekanisme_ls_gup: "GUP",
    jumlah_pengeluaran: 1224000,
    jumlah_potongan: 24480,
    jumlah_pembayaran: 1199520,
    status_dokumen: "Di Bendahara",
    kelengkapan_dokumen: "LENGKAP",
    posisi_dokumen: "Di Bendahara",
    meja_berkas: "Meja Bendahara (Pencairan / Transfer CMS)",
    tanggal_terima: "2026-04-16",
    tanggal_proses: "2026-04-18",
    tanggal_sp2d: "",
    catatan_kekurangan: "Katering warung lokal, SSP PPh 23 siap bayar",
    review_ppk: "Disetujui tanpa catatan",
    review_ppspm: "Disetujui tanpa catatan",
    review_bdh: "Dalam antrean pembayaran CMS"
  }
];

// Data kekurangan berkas per petugas lapangan
export const REKON_PETUGAS_LIST = [
  {
    id: 1,
    nama_petugas: "Jumadi",
    kecamatan: "Tebas",
    jabatan: "PCL",
    pj_kuda: "Diva Maharani Basuki",
    kekurangan_sls: 1,
    dokumen_kurang: "Visum belum ditandatangani desa (kurang 3 SLS)",
    status: "Belum Lengkap"
  },
  {
    id: 2,
    nama_petugas: "Mega Lisantri",
    kecamatan: "Tebas",
    jabatan: "PCL",
    pj_kuda: "Diva Maharani Basuki",
    kekurangan_sls: 1,
    dokumen_kurang: "Visum & Tanda Terima DOP",
    status: "Belum Lengkap"
  },
  {
    id: 3,
    nama_petugas: "Guspiana",
    kecamatan: "Sajingan Besar",
    jabatan: "PCL",
    pj_kuda: "Muhammad Reynaldi",
    kekurangan_sls: 2,
    dokumen_kurang: "SPD Visum belum TTD Desa",
    status: "Belum Lengkap"
  },
  {
    id: 4,
    nama_petugas: "Ridho Ashari",
    kecamatan: "Tebas",
    jabatan: "PCL",
    pj_kuda: "Nurhidayatul Fitri",
    kekurangan_sls: 2,
    dokumen_kurang: "BAST belum di-scan & visum belum lengkap",
    status: "Belum Lengkap"
  },
  {
    id: 5,
    nama_petugas: "Mariani",
    kecamatan: "Teluk Keramat",
    jabatan: "PCL",
    pj_kuda: "Samsuri Sp, S.E.",
    kekurangan_sls: 1,
    dokumen_kurang: "Lampiran SPK belum ada",
    status: "Belum Lengkap"
  },
  {
    id: 6,
    nama_petugas: "Triswanto",
    kecamatan: "Jawai Selatan",
    jabatan: "PCL",
    pj_kuda: "Supardi, S.Mn.",
    kekurangan_sls: 1,
    dokumen_kurang: "Daftar penerimaan belum ditandatangani",
    status: "Belum Lengkap"
  },
  {
    id: 7,
    nama_petugas: "Rudi Satria",
    kecamatan: "Semparuk",
    jabatan: "PCL",
    pj_kuda: "Alifah Zalfa Azizah",
    kekurangan_sls: 0,
    dokumen_kurang: "BAST salah tanggal dan belum di-scan",
    status: "Belum Lengkap"
  },
  {
    id: 8,
    nama_petugas: "Sabransyah",
    kecamatan: "Paloh",
    jabatan: "PCL",
    pj_kuda: "Nuri Hayana, S.Si.",
    kekurangan_sls: 0,
    dokumen_kurang: "Visum berstempel kepala desa belum dilampirkan",
    status: "Belum Lengkap"
  }
];
