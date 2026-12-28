'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  ExternalLink,
  File,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useCart } from '@/contexts/CartContext';

const BUCKET = 'jarbnii-media';
const FOLDER = 'documents';

interface StoredDocument {
  name: string;
  path: string;
  url: string;
  size: number;
  updatedAt: string;
  ext: string;
}

function getFileExt(filename: string): string {
  const parts = filename.split('.');
  return parts.length > 1 ? parts[parts.length - 1].toLowerCase() : '';
}

function getDisplayName(rawName: string): string {
  // Strip leading timestamp prefix like "1735388123456-catalog.pdf"
  return rawName.replace(/^\d{10,}-/, '');
}

function formatSize(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function getBadgeStyle(ext: string): { label: string; className: string; icon: 'sheet' | 'pdf' | 'img' | 'doc' } {
  if (['xlsx', 'xls', 'csv', 'ods'].includes(ext)) {
    return { label: ext.toUpperCase(), className: 'bg-[#e6f0e8] text-[#1f5132]', icon: 'sheet' };
  }
  if (ext === 'pdf') {
    return { label: 'PDF', className: 'bg-[#f8e7e5] text-[#8f2e24]', icon: 'pdf' };
  }
  if (['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg'].includes(ext)) {
    return { label: ext.toUpperCase(), className: 'bg-[#e8edf6] text-[#28456e]', icon: 'img' };
  }
  return { label: ext ? ext.toUpperCase() : 'FILE', className: 'bg-[#efebe3] text-[#405747]', icon: 'doc' };
}

export function AdminDocumentsPanel({ supabaseConnected }: { supabaseConnected: boolean }) {
  const { showToast } = useCart();
  const [docs, setDocs] = useState<StoredDocument[]>([]);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [search, setSearch] = useState('');

  const loadDocuments = useCallback(async () => {
    if (!supabaseConnected) return;
    const supabase = createClient();
    if (!supabase) return;
    setLoading(true);
    try {
      const { data, error } = await supabase.storage.from(BUCKET).list(FOLDER, {
        limit: 200,
        sortBy: { column: 'created_at', order: 'desc' },
      });
      if (error) {
        showToast(error.message);
        return;
      }
      const mapped: StoredDocument[] = (data ?? [])
        .filter((f) => f.name && f.name !== '.emptyFolderPlaceholder')
        .map((f) => {
          const path = `${FOLDER}/${f.name}`;
          const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(path);
          return {
            name: f.name,
            path,
            url: pub.publicUrl,
            size: Number((f.metadata as { size?: number } | null)?.size ?? 0),
            updatedAt: f.updated_at ?? f.created_at ?? '',
            ext: getFileExt(f.name),
          };
        });
      setDocs(mapped);
    } finally {
      setLoading(false);
    }
  }, [supabaseConnected, showToast]);

  useEffect(() => {
    void loadDocuments();
  }, [loadDocuments]);

  const handleUploadFiles = async (fileList: FileList | null) => {
    if (!fileList || !fileList.length) return;
    const files = Array.from(fileList);

    if (!supabaseConnected) {
      showToast('Mode démo : connectez Supabase Storage pour enregistrer des fichiers.');
      return;
    }

    const supabase = createClient();
    if (!supabase) {
      showToast('Connexion indisponible');
      return;
    }

    setUploading(true);
    let successCount = 0;
    try {
      for (const file of files) {
        const cleanName = file.name
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-zA-Z0-9._-]+/g, '-')
          .replace(/-+/g, '-');
        const path = `${FOLDER}/${Date.now()}-${cleanName}`;
        const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
          upsert: false,
          contentType: file.type || undefined,
        });
        if (error) {
          showToast(`Erreur (${file.name}) : ${error.message}`);
        } else {
          successCount += 1;
        }
      }
      if (successCount > 0) {
        showToast(`${successCount} fichier(s) enregistré(s)`);
        await loadDocuments();
      }
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (doc: StoredDocument) => {
    if (!window.confirm(`Supprimer le fichier "${getDisplayName(doc.name)}" ?`)) return;
    const supabase = createClient();
    if (!supabase) {
      showToast('Connexion indisponible');
      return;
    }
    const { error } = await supabase.storage.from(BUCKET).remove([doc.path]);
    if (error) {
      showToast(error.message);
      return;
    }
    setDocs((prev) => prev.filter((d) => d.path !== doc.path));
    showToast('Fichier supprimé');
  };

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return docs;
    return docs.filter((d) => getDisplayName(d.name).toLowerCase().includes(q) || d.ext.includes(q));
  }, [docs, search]);

  return (
    <div className="space-y-5">
      {/* Upload Drop Zone */}
      <div className="rounded-2xl bg-[#faf9f6] border-2 border-dashed border-[#c7cbc0] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <h2 className="font-editorial text-[26px] leading-tight text-[#242822]">
            Documents &amp; fichiers client
          </h2>
          <p className="text-[13px] text-[#62685e] max-w-xl">
            Enregistrez tous vos fichiers ici : <strong>Excel (.xlsx / .xls)</strong>,{' '}
            <strong>CSV</strong>, <strong>PDF</strong>, <strong>Word</strong>, images ou fiches
            fournisseur. Tout est stocké en sécurité dans Supabase Storage.
          </p>
        </div>

        <label
          className={`inline-flex items-center justify-center gap-2 rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white px-5 py-3 text-[13px] font-semibold cursor-pointer shrink-0 transition-colors ${
            uploading ? 'opacity-60 pointer-events-none' : ''
          }`}
        >
          <Upload className="w-4 h-4" />
          <span>{uploading ? 'Import en cours...' : 'Importer des fichiers'}</span>
          <input
            type="file"
            multiple
            className="sr-only"
            accept=".pdf,.xlsx,.xls,.csv,.doc,.docx,.txt,.json,.zip,image/*"
            onChange={(e) => {
              void handleUploadFiles(e.target.files);
              e.target.value = '';
            }}
          />
        </label>
      </div>

      {/* Search & Refresh Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#71766d] absolute top-1/2 -translate-y-1/2 start-3.5" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher un fichier (ex: catalogue, pdf, xlsx)..."
            className="w-full rounded-full border border-[#d7d5cc] bg-white ps-10 pe-4 py-2 text-[13px]"
          />
        </div>
        <button
          type="button"
          onClick={() => void loadDocuments()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-full border border-[#d7d5cc] bg-white hover:border-[#263a30] px-4 py-2 text-[12px] font-semibold text-[#263a30] disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualiser</span>
        </button>
      </div>

      {/* Files List */}
      <div className="space-y-2.5">
        {filteredDocs.map((doc) => {
          const badge = getBadgeStyle(doc.ext);
          const displayName = getDisplayName(doc.name);
          const dateStr = doc.updatedAt
            ? new Date(doc.updatedAt).toLocaleString('fr-TN', { timeZone: 'Africa/Tunis' })
            : '';
          return (
            <div
              key={doc.path}
              className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] p-4 flex flex-col sm:flex-row sm:items-center gap-3.5 hover:border-[#b7bca9] transition-colors"
            >
              <div className="w-11 h-11 rounded-xl bg-[#efebe3] text-[#263a30] grid place-items-center shrink-0">
                {badge.icon === 'sheet' && <FileSpreadsheet className="w-5 h-5 text-[#1f5132]" />}
                {badge.icon === 'pdf' && <FileText className="w-5 h-5 text-[#8f2e24]" />}
                {badge.icon === 'img' && <ImageIcon className="w-5 h-5 text-[#28456e]" />}
                {badge.icon === 'doc' && <File className="w-5 h-5 text-[#405747]" />}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-bold text-[14px] text-[#242822] truncate">{displayName}</p>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${badge.className}`}>
                    {badge.label}
                  </span>
                </div>
                <p className="text-[11px] text-[#71766d] mt-0.5">
                  {formatSize(doc.size)}
                  {dateStr ? ` · ${dateStr}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#d7d5cc] bg-white hover:border-[#263a30] px-3 py-1.5 text-[12px] font-semibold text-[#263a30]"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Ouvrir</span>
                </a>
                <a
                  href={doc.url}
                  download={displayName}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#d7d5cc] bg-white hover:border-[#263a30] px-3 py-1.5 text-[12px] font-semibold text-[#263a30]"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Télécharger</span>
                </a>
                <button
                  type="button"
                  onClick={() => void handleDelete(doc)}
                  title="Supprimer"
                  aria-label={`Supprimer ${displayName}`}
                  className="p-2 rounded-full border border-[#e3c7c4] bg-white text-[#9f3126] hover:bg-[#fbeeed] transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}

        {!loading && filteredDocs.length === 0 && (
          <div className="rounded-2xl bg-[#faf9f6] border border-dashed border-[#d7d5cc] p-10 text-center text-[13px] text-[#62685e]">
            {supabaseConnected
              ? 'Aucun document enregistré pour le moment. Cliquez sur « Importer des fichiers » pour commencer.'
              : 'Connectez Supabase pour enregistrer et afficher vos documents.'}
          </div>
        )}
      </div>
    </div>
  );
}
