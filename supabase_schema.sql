-- =====================================================================
-- SKEMA DATABASE & STORAGE SUPABASE: SIGAP BESAPRAH v2
-- BPS KABUPATEN SAMBAS (Satker 428392 / 6101)
-- Jalankan SELURUH skrip ini pada menu SQL Editor di Dashboard Supabase
-- Bersifat idempoten (aman dijalankan ulang tanpa merusak data yang ada)
-- =====================================================================

-- 1. TABEL PEGAWAI & AKUN KEUANGAN
CREATE TABLE IF NOT EXISTS public.pegawai (
    id TEXT PRIMARY KEY,
    nip_baru TEXT DEFAULT '',
    nip_lama TEXT DEFAULT '',
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    nama TEXT NOT NULL,
    pangkat_golongan TEXT DEFAULT '',
    jabatan TEXT DEFAULT '',
    status_pegawai TEXT DEFAULT 'PNS',
    role TEXT DEFAULT 'pegawai',
    jabatan_keuangan TEXT DEFAULT '',
    tim_kerja TEXT DEFAULT '',
    email TEXT DEFAULT '',
    has_account BOOLEAN DEFAULT FALSE,
    status_akun TEXT DEFAULT 'Aktif',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pegawai_username ON public.pegawai (LOWER(username));
CREATE INDEX IF NOT EXISTS idx_pegawai_nip ON public.pegawai (nip_baru);

-- 2. TABEL UTAMA PENGAJUAN & MONITORING SPJ (5 MEJA + PERSONEL + AUDIT TRAIL)
CREATE TABLE IF NOT EXISTS public.pengajuan_spj (
    id TEXT PRIMARY KEY,
    no_pengajuan TEXT NOT NULL,
    no_spm_spp TEXT DEFAULT '',
    pok_account_id TEXT DEFAULT '',
    pok_output_nama TEXT DEFAULT '',
    pok_item_deskripsi TEXT DEFAULT '',
    beban_anggaran TEXT DEFAULT '',
    pok_hierarchy JSONB DEFAULT NULL,
    kategori_belanja TEXT NOT NULL DEFAULT 'Honor',
    kode_akun TEXT DEFAULT '',
    sub_jenis TEXT DEFAULT '',
    uraian_kegiatan TEXT NOT NULL,
    tim_kerja TEXT DEFAULT '',
    pj_kegiatan_nip TEXT DEFAULT '',
    pj_nama TEXT DEFAULT '',
    pengaju_nip TEXT DEFAULT '',
    pengaju_nama TEXT DEFAULT '',
    mekanisme_ls_gup TEXT DEFAULT 'BELUM_DITENTUKAN',
    jumlah_pengeluaran NUMERIC(15,2) DEFAULT 0,
    jumlah_potongan NUMERIC(15,2) DEFAULT 0,
    jumlah_pembayaran NUMERIC(15,2) DEFAULT 0,
    status_dokumen TEXT DEFAULT 'Draft',
    posisi_dokumen TEXT DEFAULT 'Draft',
    meja_berkas TEXT DEFAULT 'Draft Pra-Kegiatan (Meja PJ)',
    kelengkapan_dokumen TEXT DEFAULT 'BELUM LENGKAP',
    tanggal_terima TEXT DEFAULT '',
    tanggal_mulai_kegiatan TEXT DEFAULT '',
    tanggal_selesai_kegiatan TEXT DEFAULT '',
    periode_bulan TEXT DEFAULT '',
    tanggal_proses TEXT DEFAULT '',
    tanggal_spm TEXT DEFAULT '',
    estimasi_cair_tanggal TEXT DEFAULT '',
    jadwal_cair_label TEXT DEFAULT '',
    tanggal_sp2d TEXT DEFAULT '',
    sudah_sinkron_bos BOOLEAN DEFAULT FALSE,
    tanggal_sinkron_bos TEXT DEFAULT '',
    catatan_kekurangan TEXT DEFAULT '',
    review_ppk TEXT DEFAULT '',
    review_ppspm TEXT DEFAULT '',
    review_bdh TEXT DEFAULT '',
    personel_kegiatan JSONB DEFAULT '{}'::jsonb,
    uploaded_docs JSONB DEFAULT '{}'::jsonb,
    doc_verify_status JSONB DEFAULT '{}'::jsonb,
    logs JSONB DEFAULT '[]'::jsonb,
    non_petugas_volume NUMERIC DEFAULT 1,
    non_petugas_satuan TEXT DEFAULT 'Paket',
    non_petugas_harga_satuan NUMERIC(15,2) DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spj_status ON public.pengajuan_spj (status_dokumen);
CREATE INDEX IF NOT EXISTS idx_spj_periode ON public.pengajuan_spj (periode_bulan);

-- 3. TABEL METADATA RKK SAKTI & KONFIRMASI RPD TRIWULANAN
CREATE TABLE IF NOT EXISTS public.pok_metadata (
    id TEXT PRIMARY KEY,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    rpd_confirmed JSONB DEFAULT '{}'::jsonb,
    bos_cutoff_date TEXT DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. TABEL AKUN POK & RPD 12 BULAN (RKK SAKTI)
CREATE TABLE IF NOT EXISTS public.pok_accounts (
    id TEXT PRIMARY KEY,
    program_kode TEXT DEFAULT '054.01.GG',
    program_nama TEXT DEFAULT '',
    kegiatan_kode TEXT DEFAULT '',
    kegiatan_nama TEXT DEFAULT '',
    output_kode TEXT DEFAULT '',
    output_nama TEXT DEFAULT '',
    komponen_kode TEXT DEFAULT '',
    komponen_nama TEXT DEFAULT '',
    sub_komponen_kode TEXT DEFAULT 'A',
    sub_komponen TEXT DEFAULT '',
    tim_kerja TEXT DEFAULT '',
    kode_akun TEXT DEFAULT '',
    nama_akun TEXT DEFAULT '',
    pagu NUMERIC(16,2) DEFAULT 0,
    rpd_bulanan JSONB DEFAULT '[]'::jsonb,
    realisasi_awal JSONB DEFAULT '[]'::jsonb,
    items JSONB DEFAULT '[]'::jsonb,
    extra JSONB DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_pok_akun ON public.pok_accounts (kode_akun);

-- 5. TABEL DATABASE TERPUSAT MITRA STATISTIK (Primary Key = SOBAT ID)
CREATE TABLE IF NOT EXISTS public.mitra_statistik (
    id TEXT PRIMARY KEY, -- Menggunakan SOBAT ID mitra (mis. 610123110122)
    sobat_id TEXT DEFAULT '',
    nama TEXT NOT NULL,
    nik TEXT DEFAULT '',
    npwp TEXT DEFAULT '',
    pekerjaan TEXT DEFAULT 'Wiraswasta',
    kecamatan TEXT DEFAULT 'Sambas',
    desa TEXT DEFAULT '',
    alamat TEXT DEFAULT '',
    no_hp TEXT DEFAULT '',
    nama_bank TEXT DEFAULT 'Bank Kalbar',
    no_rekening TEXT DEFAULT '',
    posisi_default TEXT DEFAULT 'PPL',
    pendidikan TEXT DEFAULT 'S1',
    status_aktif TEXT DEFAULT 'Aktif',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. TABEL KONTRAK SPK & BAST BULANAN TERKONSOLIDASI
CREATE TABLE IF NOT EXISTS public.kontrak_mitra (
    id TEXT PRIMARY KEY,
    periode_bulan TEXT NOT NULL,
    nomor_urut INTEGER DEFAULT 1,
    nomor_spk TEXT DEFAULT '',
    nomor_bast TEXT DEFAULT '',
    mitra_id TEXT DEFAULT '',
    mitra_nama TEXT DEFAULT '',
    sobat_id TEXT DEFAULT '',
    kecamatan TEXT DEFAULT '',
    pok_account_id TEXT DEFAULT '',
    kegiatan_nama TEXT DEFAULT '',
    tim_kerja TEXT DEFAULT '',
    kode_akun TEXT DEFAULT '521213',
    pj_nama TEXT DEFAULT '',
    pengawas_nama TEXT DEFAULT '',
    peran TEXT DEFAULT 'PPL',
    target_volume TEXT DEFAULT '',
    tanggal_mulai TEXT DEFAULT '',
    tanggal_selesai TEXT DEFAULT '',
    tanggal_spk TEXT DEFAULT '',
    tanggal_bast TEXT DEFAULT '',
    honor_bruto NUMERIC(15,2) DEFAULT 0,
    pph_21 NUMERIC(15,2) DEFAULT 0,
    honor_netto NUMERIC(15,2) DEFAULT 0,
    status_spk TEXT DEFAULT 'Aktif Berjalan',
    status_bast TEXT DEFAULT 'Belum Serah Terima',
    status_bayar TEXT DEFAULT 'Dalam Proses SPJ',
    spj_id TEXT DEFAULT '',
    spj_ids JSONB DEFAULT '[]'::jsonb,
    daftar_tugas JSONB DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_kontrak_periode ON public.kontrak_mitra (periode_bulan);
CREATE INDEX IF NOT EXISTS idx_kontrak_mitra_id ON public.kontrak_mitra (mitra_id);

-- 7. TABEL JADWAL KEGIATAN KHUSUS PPK
CREATE TABLE IF NOT EXISTS public.jadwal_ppk (
    id TEXT PRIMARY KEY,
    tanggal TEXT NOT NULL,
    judul TEXT NOT NULL,
    kategori TEXT DEFAULT 'Verifikasi Komitmen PPK',
    tim_kerja TEXT DEFAULT 'Umum',
    catatan TEXT DEFAULT '',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 8. TABEL NOTIFIKASI REAL-TIME LINTAS MEJA & PERAN
CREATE TABLE IF NOT EXISTS public.notifikasi (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    message TEXT DEFAULT '',
    type TEXT DEFAULT 'info',
    category TEXT DEFAULT 'disposisi',
    target_role JSONB DEFAULT '["all"]'::jsonb,
    target_nip JSONB DEFAULT '[]'::jsonb,
    target_names JSONB DEFAULT '[]'::jsonb,
    transaction_id TEXT DEFAULT NULL,
    no_spm TEXT DEFAULT NULL,
    link TEXT DEFAULT '/pengajuan-spj',
    is_read BOOLEAN DEFAULT FALSE,
    read_by JSONB DEFAULT '[]'::jsonb,
    "timestamp" TIMESTAMPTZ DEFAULT NOW()
);

-- 9. TABEL REKONSILIASI KEKURANGAN PETUGAS
CREATE TABLE IF NOT EXISTS public.rekon_kekurangan (
    id TEXT PRIMARY KEY,
    raw_data JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_selesai BOOLEAN DEFAULT FALSE,
    status TEXT DEFAULT 'Belum Lengkap',
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. TABEL PENGATURAN GLOBAL APLIKASI
CREATE TABLE IF NOT EXISTS public.app_settings (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- =====================================================================
-- KEBIJAKAN ROW LEVEL SECURITY (RLS) UNTUK APLIKASI SIGAP BESAPRAH
-- Catatan: Autentikasi memakai kredensial tabel pegawai aplikasi,
-- sehingga akses API menggunakan publishable/anon key diizinkan untuk
-- jaringan/uji coba internal satker.
-- =====================================================================
DO $$
DECLARE
    tbl TEXT;
    tables TEXT[] := ARRAY[
        'pegawai',
        'pengajuan_spj',
        'pok_metadata',
        'pok_accounts',
        'mitra_statistik',
        'kontrak_mitra',
        'jadwal_ppk',
        'notifikasi',
        'rekon_kekurangan',
        'app_settings'
    ];
BEGIN
    FOREACH tbl IN ARRAY tables LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
        EXECUTE format('DROP POLICY IF EXISTS sigap_allow_all_%s ON public.%I;', tbl, tbl);
        EXECUTE format(
            'CREATE POLICY sigap_allow_all_%s ON public.%I FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);',
            tbl, tbl
        );
    END LOOP;
END $$;

-- =====================================================================
-- SUPABASE STORAGE BUCKET UNTUK BERKAS DIGITAL SPJ ('spj-documents')
-- =====================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('spj-documents', 'spj-documents', false, 26214400)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS sigap_spj_docs_select ON storage.objects;
DROP POLICY IF EXISTS sigap_spj_docs_insert ON storage.objects;
DROP POLICY IF EXISTS sigap_spj_docs_update ON storage.objects;
DROP POLICY IF EXISTS sigap_spj_docs_delete ON storage.objects;

CREATE POLICY sigap_spj_docs_select ON storage.objects
    FOR SELECT TO anon, authenticated USING (bucket_id = 'spj-documents');
CREATE POLICY sigap_spj_docs_insert ON storage.objects
    FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'spj-documents');
CREATE POLICY sigap_spj_docs_update ON storage.objects
    FOR UPDATE TO anon, authenticated USING (bucket_id = 'spj-documents') WITH CHECK (bucket_id = 'spj-documents');
CREATE POLICY sigap_spj_docs_delete ON storage.objects
    FOR DELETE TO anon, authenticated USING (bucket_id = 'spj-documents');

-- =====================================================================
-- REALTIME SYNC PUBLICATION (SPJ, KONTRAK MITRA, NOTIFIKASI)
-- =====================================================================
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.pengajuan_spj;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.kontrak_mitra;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifikasi;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
