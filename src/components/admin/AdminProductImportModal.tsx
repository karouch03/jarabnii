'use client';

import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import type { Category, Product } from '@/types/database';
import { createClient } from '@/lib/supabase/client';
import { useCart } from '@/contexts/CartContext';
import { slugify } from '@/lib/data/store-utils';

interface ParsedProductRow {
  rowIndex: number;
  name_fr: string;
  name_en: string;
  name_ar: string;
  categoryLabel: string;
  category_id: string;
  price: number;
  compare_at_price: number | null;
  sku: string;
  colors: string[];
  sizes: string[];
  stock: number;
  image_url: string;
  error?: string;
}

const COLOR_HEX_MAP: Record<string, string> = {
  noir: '#1f201e',
  black: '#1f201e',
  blanc: '#f5f4f0',
  white: '#f5f4f0',
  sable: '#c9b79c',
  beige: '#d8c7ad',
  gris: '#7f8382',
  grey: '#7f8382',
  gray: '#7f8382',
  rouge: '#9b2c2c',
  red: '#9b2c2c',
  bleu: '#254a78',
  blue: '#254a78',
  marine: '#1b2b44',
  vert: '#263a30',
  green: '#263a30',
  olive: '#556046',
  violet: '#7c3aed',
  rose: '#d97c93',
  marron: '#6b4730',
  brown: '#6b4730',
  terracotta: '#9d5338',
};

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function guessColorHex(name: string): string {
  const key = name.trim().toLowerCase();
  return COLOR_HEX_MAP[key] ?? '#263a30';
}

function splitList(raw: string, fallback: string[]): string[] {
  const items = raw
    .split(/[|/]/)
    .flatMap((part) => part.split(','))
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length > 0 ? Array.from(new Set(items)) : fallback;
}

export function AdminProductImportModal({
  open,
  onClose,
  categories,
  existingProducts,
  supabaseConnected,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  categories: Category[];
  existingProducts: Product[];
  supabaseConnected: boolean;
  onImported: (created: Product[]) => void;
}) {
  const { showToast } = useCart();
  const [rows, setRows] = useState<ParsedProductRow[]>([]);
  const [fileName, setFileName] = useState('');
  const [importing, setImporting] = useState(false);

  if (!open) return null;

  const downloadTemplate = () => {
    const header =
      'nom_fr;nom_en;nom_ar;categorie;prix;ancien_prix;sku;couleurs;tailles;stock;image_url';
    const sample1 =
      'Capuche Oversize;Oversize Hoodie;هودي واسع;clothes;79;99;JR-CAP-001;Noir|Beige;S|M|L|XL;10;';
    const sample2 =
      'Sneaker Urban;Urban Sneaker;حذاء رياضي;shoes;135;;JR-SH-001;Blanc|Noir;39|40|41|42|43|44;8;';
    const csv = `\uFEFF${header}\n${sample1}\n${sample2}\n`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'modele-produits-jr.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const matchCategory = (raw: string): Category | undefined => {
    const norm = raw.trim().toLowerCase();
    if (!norm) return categories[0];
    return (
      categories.find(
        (c) =>
          c.slug.toLowerCase() === norm ||
          c.name_fr.toLowerCase() === norm ||
          c.name_en.toLowerCase() === norm ||
          c.name_ar.toLowerCase() === norm
      ) ??
      categories.find(
        (c) =>
          c.name_fr.toLowerCase().includes(norm) ||
          c.name_en.toLowerCase().includes(norm) ||
          c.slug.toLowerCase().includes(norm)
      ) ??
      categories[0]
    );
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setFileName(file.name);
    const text = (await file.text()).replace(/^\uFEFF/, '');
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      showToast('Le fichier CSV doit contenir un en-tête et au moins une ligne.');
      setRows([]);
      return;
    }

    const headerLine = lines[0];
    const delimiter =
      (headerLine.match(/;/g)?.length ?? 0) >= (headerLine.match(/,/g)?.length ?? 0) ? ';' : ',';
    const headers = parseCsvLine(headerLine, delimiter).map((h) => h.toLowerCase().trim());

    const colIdx = (aliases: string[]) =>
      headers.findIndex((h) => aliases.some((a) => h === a || h.includes(a)));

    const iNameFr = colIdx(['nom_fr', 'name_fr', 'nom', 'produit', 'product', 'title', 'name']);
    const iNameEn = colIdx(['nom_en', 'name_en']);
    const iNameAr = colIdx(['nom_ar', 'name_ar', 'الاسم']);
    const iCat = colIdx(['categorie', 'catégorie', 'category', 'cat']);
    const iPrice = colIdx(['prix', 'price', 'tarif', 'السعر']);
    const iCompare = colIdx(['ancien_prix', 'compare', 'promo', 'old_price']);
    const iSku = colIdx(['sku', 'ref', 'réf', 'code']);
    const iColors = colIdx(['couleurs', 'couleur', 'colors', 'color', 'الألوان']);
    const iSizes = colIdx(['tailles', 'taille', 'pointures', 'pointure', 'sizes', 'size']);
    const iStock = colIdx(['stock', 'qte', 'qté', 'qty', 'quantite', 'quantité']);
    const iImage = colIdx(['image_url', 'image', 'photo', 'url']);

    const existingSkus = new Set(existingProducts.map((p) => p.sku.toUpperCase()));
    const parsed: ParsedProductRow[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i], delimiter);
      const get = (idx: number) => (idx >= 0 ? (cols[idx] ?? '').trim() : '');

      const name_fr = get(iNameFr);
      const priceRaw = get(iPrice).replace(',', '.').replace(/[^0-9.]/g, '');
      const price = Number(priceRaw);
      const compareRaw = get(iCompare).replace(',', '.').replace(/[^0-9.]/g, '');
      const compare_at_price = compareRaw ? Number(compareRaw) : null;
      const cat = matchCategory(get(iCat));
      const stockRaw = get(iStock).replace(/[^0-9]/g, '');
      const stock = stockRaw ? Number(stockRaw) : 10;
      const sku =
        get(iSku) ||
        `JRB-IMP-${String(existingProducts.length + i).padStart(3, '0')}`;

      const colors = splitList(get(iColors), ['Noir']);
      const isShoes = /shoe|chaussur|sbadri|basket|sneaker|botte|أحذي|حذاء|صباط/i.test(
        `${cat?.slug ?? ''} ${cat?.name_fr ?? ''}`
      );
      const sizes = splitList(
        get(iSizes),
        isShoes ? ['39', '40', '41', '42', '43', '44'] : ['S', 'M', 'L', 'XL']
      );

      let error: string | undefined;
      if (!name_fr) error = 'Nom manquant';
      else if (!Number.isFinite(price) || price <= 0) error = 'Prix invalide';
      else if (existingSkus.has(sku.toUpperCase())) error = `SKU déjà utilisé (${sku})`;

      existingSkus.add(sku.toUpperCase());

      parsed.push({
        rowIndex: i + 1,
        name_fr,
        name_en: get(iNameEn) || name_fr,
        name_ar: get(iNameAr) || name_fr,
        categoryLabel: cat?.name_fr ?? '—',
        category_id: cat?.id ?? categories[0]?.id ?? 'cat-clothes',
        price: Number.isFinite(price) ? price : 0,
        compare_at_price: compare_at_price && Number.isFinite(compare_at_price) ? compare_at_price : null,
        sku,
        colors,
        sizes,
        stock: Number.isFinite(stock) ? stock : 10,
        image_url: get(iImage),
        error,
      });
    }

    setRows(parsed);
  };

  const validRows = rows.filter((r) => !r.error);

  const handleImport = async () => {
    if (!validRows.length || importing) return;
    setImporting(true);
    const createdList: Product[] = [];

    try {
      const now = new Date().toISOString();
      const supabase = supabaseConnected ? createClient() : null;
      if (supabaseConnected && !supabase) {
        showToast('Connexion indisponible');
        return;
      }

      for (const row of validRows) {
        const tempId = `prod-${Date.now()}-${row.rowIndex}`;
        const slug = `${slugify(row.name_fr)}-${String(Date.now()).slice(-4)}-${row.rowIndex}`;
        const imagesToSave = row.image_url ? [row.image_url] : [];

        const product: Product = {
          id: tempId,
          sku: row.sku,
          slug,
          category_id: row.category_id,
          category: categories.find((c) => c.id === row.category_id),
          name_fr: row.name_fr,
          name_en: row.name_en,
          name_ar: row.name_ar,
          description_fr: '',
          description_en: '',
          description_ar: '',
          material_fr: null,
          material_en: null,
          material_ar: null,
          price: row.price,
          compare_at_price: row.compare_at_price,
          is_featured: false,
          is_new: true,
          is_popular: false,
          is_active: true,
          sort_order: existingProducts.length + createdList.length + 1,
          created_at: now,
          updated_at: now,
          images: imagesToSave.map((url, idx) => ({
            id: `img-${tempId}-${idx}`,
            product_id: tempId,
            url,
            alt_fr: row.name_fr,
            alt_en: row.name_en,
            alt_ar: row.name_ar,
            color: null,
            sort_order: idx + 1,
            is_primary: idx === 0,
            created_at: now,
          })),
          variants: row.colors.flatMap((col) =>
            row.sizes.map((sz) => {
              const code = slugify(col).toUpperCase() || 'COL';
              return {
                id: `var-${tempId}-${code}-${sz}`,
                product_id: tempId,
                sku: row.colors.length > 1 ? `${row.sku}-${code}-${sz}` : `${row.sku}-${sz}`,
                size: sz,
                color: col,
                color_hex: guessColorHex(col),
                stock: row.stock,
                low_stock_threshold: 3,
                price_override: null,
                is_active: true,
                created_at: now,
                updated_at: now,
              };
            })
          ),
        };

        if (supabase) {
          const { data: inserted, error } = await supabase
            .from('products')
            .insert({
              sku: product.sku,
              slug: product.slug,
              category_id: product.category_id,
              name_fr: product.name_fr,
              name_en: product.name_en,
              name_ar: product.name_ar,
              price: product.price,
              compare_at_price: product.compare_at_price,
              is_new: true,
              is_active: true,
            })
            .select()
            .single();

          if (error || !inserted) {
            showToast(`Erreur ligne ${row.rowIndex} : ${error?.message ?? 'échec'}`);
            continue;
          }
          product.id = inserted.id;

          if (imagesToSave.length > 0) {
            const { data: savedImgs } = await supabase
              .from('product_images')
              .insert(
                imagesToSave.map((url, idx) => ({
                  product_id: inserted.id,
                  url,
                  is_primary: idx === 0,
                  sort_order: idx + 1,
                }))
              )
              .select();
            product.images = savedImgs ?? [];
          } else {
            product.images = [];
          }

          const { data: savedVars } = await supabase
            .from('product_variants')
            .insert(
              (product.variants ?? []).map((v) => ({
                product_id: inserted.id,
                sku: v.sku,
                size: v.size,
                color: v.color,
                color_hex: v.color_hex,
                stock: v.stock,
              }))
            )
            .select();
          product.variants = savedVars ?? [];
        }

        createdList.push(product);
      }

      if (createdList.length > 0) {
        onImported(createdList);
        showToast(`${createdList.length} produit(s) importé(s) avec succès`);
        setRows([]);
        setFileName('');
        onClose();
      }
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#17241b]/50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl rounded-3xl bg-[#faf9f6] p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-editorial text-[28px] leading-tight text-[#242822]">
              Importer des produits (Excel / CSV)
            </h2>
            <p className="text-[12px] text-[#62685e] mt-1">
              Dans Excel, choisissez <strong>Enregistrer sous → CSV UTF-8</strong> puis importez le
              fichier ici. Les séparateurs <code>;</code> et <code>,</code> sont reconnus
              automatiquement.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="w-8 h-8 rounded-full bg-[#e8e6df] hover:bg-[#dad6cc] grid place-items-center shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white px-5 py-2.5 text-[13px] font-semibold cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{fileName ? `Changer : ${fileName}` : 'Choisir un fichier CSV'}</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(e) => {
                void handleFileChange(e.target.files?.[0] ?? null);
                e.target.value = '';
              }}
            />
          </label>
          <button
            type="button"
            onClick={downloadTemplate}
            className="inline-flex items-center gap-2 rounded-full border border-[#d7d5cc] bg-white hover:border-[#263a30] px-4 py-2.5 text-[12px] font-semibold text-[#263a30]"
          >
            <Download className="w-4 h-4" />
            <span>Télécharger modèle Excel/CSV</span>
          </button>
        </div>

        {rows.length > 0 ? (
          <div className="rounded-2xl border border-[#dedbd3] bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-[12px]">
                <thead className="bg-[#f4f2ec] text-[#405747] text-[10px] uppercase tracking-wide">
                  <tr>
                    <th className="py-2.5 px-3 text-start">#</th>
                    <th className="py-2.5 px-3 text-start">Produit</th>
                    <th className="py-2.5 px-3 text-start">Catégorie</th>
                    <th className="py-2.5 px-3 text-start">Prix</th>
                    <th className="py-2.5 px-3 text-start">Couleurs / Tailles</th>
                    <th className="py-2.5 px-3 text-start">État</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.rowIndex} className="border-t border-[#ece9e1]">
                      <td className="py-2.5 px-3 text-[#71766d]">{row.rowIndex}</td>
                      <td className="py-2.5 px-3">
                        <strong className="text-[#242822]">{row.name_fr || '—'}</strong>
                        <div className="text-[10px] text-[#71766d] font-mono">{row.sku}</div>
                      </td>
                      <td className="py-2.5 px-3">{row.categoryLabel}</td>
                      <td className="py-2.5 px-3 font-semibold">{row.price} TND</td>
                      <td className="py-2.5 px-3 text-[11px] text-[#50574d]">
                        {row.colors.join(', ')} · {row.sizes.join(', ')} ({row.stock}/var)
                      </td>
                      <td className="py-2.5 px-3">
                        {row.error ? (
                          <span className="inline-flex items-center gap-1 text-[#8f2e24] font-semibold">
                            <AlertCircle className="w-3.5 h-3.5" />
                            {row.error}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#1f5132] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Prêt
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-[#d7d5cc] bg-white/60 p-8 text-center space-y-2 text-[13px] text-[#62685e]">
            <FileSpreadsheet className="w-8 h-8 mx-auto text-[#405747]" />
            <p>Téléchargez le modèle, remplissez vos articles dans Excel puis importez le CSV.</p>
          </div>
        )}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#d7d5cc] bg-white px-5 py-2.5 text-[13px] font-semibold text-[#263a30]"
          >
            Annuler
          </button>
          <button
            type="button"
            disabled={!validRows.length || importing}
            onClick={() => void handleImport()}
            className="rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white px-6 py-2.5 text-[13px] font-semibold disabled:opacity-50"
          >
            {importing ? 'Import en cours...' : `Importer ${validRows.length} produit(s)`}
          </button>
        </div>
      </div>
    </div>
  );
}
