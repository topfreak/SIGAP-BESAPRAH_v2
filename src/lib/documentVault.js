/**
 * SIGAP BESAPRAH - Hybrid Document Vault (IndexedDB Lokal + Supabase Storage)
 * Menyimpan berkas digital SPJ (PDF, JPG, PNG, XLSX) ke browser lokal sekaligus
 * mengunggahnya ke Supabase Storage bucket `spj-documents` agar dapat dibuka PPK/Bendahara/PPSPM dari perangkat lain.
 */
import { supabase, isSupabaseConfigured } from './supabaseClient';

const DB_NAME = 'sigap_besaprah_vault';
const DB_VERSION = 1;
const STORE_NAME = 'documents';
const BUCKET_NAME = 'spj-documents';

function openDB() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB tidak didukung oleh browser ini.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveRecordToIdb(record) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record);
    req.onsuccess = () => resolve(record);
    req.onerror = () => reject(req.error);
  });
}

export const documentVault = {
  /**
   * Simpan file asli ke IndexedDB & unggah ke Supabase Storage (`spj-documents`) bila terhubung
   */
  async saveFile(fileId, file) {
    try {
      const arrayBuffer = await file.arrayBuffer();
      let storagePath = '';

      if (isSupabaseConfigured && supabase) {
        try {
          const safeName = String(file.name || 'dokumen.pdf').replace(/[^a-zA-Z0-9._-]/g, '_');
          const targetPath = `spj/${fileId}_${safeName}`;
          const { error } = await supabase.storage
            .from(BUCKET_NAME)
            .upload(targetPath, file, {
              contentType: file.type || 'application/pdf',
              upsert: true
            });
          if (!error) {
            storagePath = targetPath;
          } else {
            console.warn('[Supabase Storage] upload fallback lokal:', error.message);
          }
        } catch (uploadErr) {
          console.warn('[Supabase Storage] upload exception:', uploadErr.message);
        }
      }

      const record = {
        id: fileId,
        name: file.name,
        type: file.type || 'application/pdf',
        size: file.size,
        data: arrayBuffer,
        storagePath,
        uploadedAt: new Date().toISOString()
      };
      return await saveRecordToIdb(record);
    } catch (err) {
      console.error('documentVault.saveFile error:', err);
      throw err;
    }
  },

  /**
   * Ambil record file dari IndexedDB
   */
  async getFile(fileId) {
    try {
      const db = await openDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(fileId);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.error('documentVault.getFile error:', err);
      return null;
    }
  },

  /**
   * Buat Blob URL dari cache lokal atau otomatis unduh dari Supabase Storage jika dibuka di perangkat lain
   */
  async getFileObjectUrl(fileId, docMeta = null) {
    const localRecord = fileId ? await this.getFile(fileId) : null;
    if (localRecord && localRecord.data) {
      const blob = new Blob([localRecord.data], { type: localRecord.type || 'application/pdf' });
      return {
        url: URL.createObjectURL(blob),
        name: localRecord.name,
        type: localRecord.type,
        size: localRecord.size,
        uploadedAt: localRecord.uploadedAt,
        source: 'local'
      };
    }

    const storagePath = docMeta?.storagePath || localRecord?.storagePath || '';
    if (storagePath && isSupabaseConfigured && supabase) {
      try {
        const { data: blobData, error } = await supabase.storage.from(BUCKET_NAME).download(storagePath);
        if (!error && blobData) {
          const arrBuf = await blobData.arrayBuffer();
          const mimeType = docMeta?.fileType || blobData.type || 'application/pdf';
          // Cache di IndexedDB supaya pratinjau berikutnya instan
          if (fileId) {
            saveRecordToIdb({
              id: fileId,
              name: docMeta?.fileName || 'dokumen-spj.pdf',
              type: mimeType,
              size: arrBuf.byteLength,
              data: arrBuf,
              storagePath,
              uploadedAt: new Date().toISOString()
            }).catch(() => {});
          }
          const finalBlob = new Blob([arrBuf], { type: mimeType });
          return {
            url: URL.createObjectURL(finalBlob),
            name: docMeta?.fileName || 'dokumen-spj.pdf',
            type: mimeType,
            size: arrBuf.byteLength,
            uploadedAt: docMeta?.uploadedAt || '',
            source: 'supabase'
          };
        }
      } catch (err) {
        console.warn('[Supabase Storage] download gagal:', err.message);
      }
    }

    return null;
  },

  /**
   * Hapus file dari IndexedDB dan Supabase Storage
   */
  async deleteFile(fileId, storagePath = null) {
    try {
      if (storagePath && isSupabaseConfigured && supabase) {
        await supabase.storage.from(BUCKET_NAME).remove([storagePath]).catch(() => {});
      }
      const db = await openDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.delete(fileId);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
    } catch (err) {
      console.error('documentVault.deleteFile error:', err);
      return false;
    }
  }
};

export function formatFileSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}
