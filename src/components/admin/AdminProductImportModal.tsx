'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  SlidersHorizontal,
  Upload,
  X,
} from 'lucide-react';
import type { Category, Product } from '@/types/database';
import { createClient } from '@/lib/supabase/client';
import { useCart } from '@/contexts/CartContext';
import { slugify } from '@/lib/data/store-utils';

type MappingField =
  | 'name_fr'
  | 'price'
  | 'category'
  | 'colors'
  | 'sizes'
  | 'stock'
  | 'compare_at_price'
  | 'sku'
  | 'name_en'
  | 'name_ar'
  | 'image_url';

type ColumnMapping = Record<MappingField, number>;

interface FieldSpec {
  key: MappingField;
  label: string;
  required?: boolean;
  aliases: string[];
}

const FIELD_SPECS: FieldSpec[] = [
  {
    key: 'name_fr',
    label: 'Nom produit (FR)',
    required: true,
    aliases: ['nom_fr', 'name_fr', 'nom', 'produit', 'product', 'article', 'title', 'name', 'libelle', 'libellé', 'designation', 'désignation'],
  },
  {
    key: 'price',
    label: 'Prix (TND)',
    required: true,
    aliases: ['prix', 'price', 'tarif', 'montant', 'pu', 'prix_vente', 'السعر', 'ثمن'],
  },
  {
    key: 'category',
    label: 'Catégorie',
    aliases: ['categorie', 'catégorie', 'category', 'cat', 'famille', 'rayon', 'type', 'الصنف', 'الفئة'],
  },
  {
    key: 'colors',
    label: 'Couleurs',
    aliases: ['couleurs', 'couleur', 'colors', 'color', 'coloris', 'teinte', 'الألوان', 'اللون'],
  },
  {
    key: 'sizes',
    label: 'Tailles / Pointures',
    aliases: ['tailles', 'taille', 'pointures', 'pointure', 'sizes', 'size', 'المقاس', 'المقاسات'],
  },
  {
    key: 'stock',
    label: 'Stock / Quantité',
    aliases: ['stock', 'qte', 'qté', 'qty', 'quantite', 'quantité', 'dispo', 'disponible', 'الكمية'],
  },
  {
    key: 'compare_at_price',
    label: 'Ancien prix (promo)',
    aliases: ['ancien_prix', 'compare', 'promo', 'old_price', 'prix_barre', 'prix_initial'],
  },
  {
    key: 'sku',
    label: 'SKU / Référence',
    aliases: ['sku', 'ref', 'réf', 'reference', 'référence', 'code', 'code_article', 'barcode'],
  },
  {
    key: 'name_en',
    label: 'Name (EN)',
    aliases: ['nom_en', 'name_en', 'english'],
  },
  {
    key: 'name_ar',
    label: 'الاسم (AR)',
    aliases: ['nom_ar', 'name_ar', 'arabic', 'الاسم', 'اسم'],
  },
  {
    key: 'image_url',
    label: 'URL Image',
    aliases: ['image_url', 'image', 'photo', 'url', 'img', 'lien_image'],
  },
];

const EMPTY_MAPPING: ColumnMapping = {
  name_fr: -1,
  price: -1,
  category: -1,
  colors: -1,
  sizes: -1,
  stock: -1,
  compare_at_price: -1,
  sku: -1,
  name_en: -1,
  name_ar: -1,
  image_url: -1,
};

interface ParsedProductRow {
  rowIndex: number;
  name_fr: string;
  name_en: string;
  name_ar: string;
  categoryLabel: string;
  category_id: string;
  isNewCategory: boolean;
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
  return COLOR_HEX_MAP[name.trim().toLowerCase()] ?? '#263a30';
}

function splitList(raw: string, fallback: string[]): string[] {
  const items = raw
    .split(/[|/]/)
    .flatMap((part) => part.split(','))
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length > 0 ? Array.from(new Set(items)) : fallback;
}

function autoDetectMapping(headers: string[]): ColumnMapping {
  const lower = headers.map((h) => h.toLowerCase().trim());
  const used = new Set<number>();
  const mapping: ColumnMapping = { ...EMPTY_MAPPING };

  for (const spec of FIELD_SPECS) {
    // First try exact match, then partial contains match
    let matchIdx = lower.findIndex(
      (h, i) => !used.has(i) && spec.aliases.some((a) => h === a)
    );
    if (matchIdx === -1) {
      matchIdx = lower.findIndex(
        (h, i) => !used.has(i) && spec.aliases.some((a) => h.includes(a))
      );
    }
    if (matchIdx !== -1) {
      mapping[spec.key] = matchIdx;
      used.add(matchIdx);
    }
  }
  return mapping;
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
  onImported: (createdProducts: Product[], createdCategories: Category[]) => void;
}) {
  const { showToast } = useCart();
  const [fileName, setFileName] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<string[][]>([]);
  const [mapping, setMapping] = useState<ColumnMapping>({ ...EMPTY_MAPPING });
  const [importing, setImporting] = useState(false);

  const normalizeCat = (s: string): string =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
      .trim();

  const stemCat = (s: string): string =>
    normalizeCat(s)
      .split(' ')
      .filter(Boolean)
      .map((w) => (w.length > 3 && /[sx]$/.test(w) ? w.slice(0, -1) : w))
      .join(' ');

  const matchCategory = (raw: string): { existing?: Category; isNew: boolean; label: string } => {
    const trimmed = raw.trim();
    const norm = normalizeCat(trimmed);
    if (!norm) {
      const fallback = categories[0];
      return { existing: fallback, isNew: false, label: fallback?.name_fr ?? 'Général' };
    }
    const slug = slugify(trimmed);
    const stem = stemCat(trimmed);

    const found =
      categories.find(
        (c) =>
          normalizeCat(c.slug) === norm ||
          c.slug.toLowerCase() === slug ||
          normalizeCat(c.name_fr) === norm ||
          normalizeCat(c.name_en) === norm ||
          normalizeCat(c.name_ar) === norm
      ) ??
      categories.find(
        (c) =>
          stemCat(c.slug) === stem ||
          stemCat(c.name_fr) === stem ||
          stemCat(c.name_en) === stem
      ) ??
      categories.find((c) => {
        const candidates = [normalizeCat(c.name_fr), normalizeCat(c.name_en), normalizeCat(c.slug)].filter(Boolean);
        return candidates.some(
          (cand) =>
            (norm.length >= 4 && cand.includes(norm)) ||
            (cand.length >= 4 && norm.includes(cand))
        );
      });

    if (found) {
      return { existing: found, isNew: false, label: found.name_fr };
    }
    const prettyLabel = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
    return { existing: undefined, isNew: true, label: prettyLabel };
  };

  // Re-parse rows dynamically whenever the user adjusts Column Mapping dropdowns
  const rows = useMemo<ParsedProductRow[]>(() => {
    if (!rawRows.length) return [];
    const existingSkus = new Set(existingProducts.map((p) => p.sku.toUpperCase()));

    return rawRows.map((cols, idx) => {
      const get = (field: MappingField) => {
        const colIdx = mapping[field];
        return colIdx >= 0 ? (cols[colIdx] ?? '').trim() : '';
      };

      const name_fr = get('name_fr');
      const priceRaw = get('price').replace(',', '.').replace(/[^0-9.]/g, '');
      const price = priceRaw ? Number(priceRaw) : NaN;
      const compareRaw = get('compare_at_price').replace(',', '.').replace(/[^0-9.]/g, '');
      const compare_at_price = compareRaw ? Number(compareRaw) : null;
      const catMatch = matchCategory(get('category'));
      const stockRaw = get('stock').replace(/[^0-9]/g, '');
      const stock = stockRaw ? Number(stockRaw) : 10;
      const sku =
        get('sku') ||
        `JRB-IMP-${String(existingProducts.length + idx + 1).padStart(3, '0')}`;

      const colors = splitList(get('colors'), ['Noir']);
      const isShoes = /shoe|chaussur|sbadri|basket|sneaker|botte|أحذي|حذاء|صباط/i.test(
        `${catMatch.existing?.slug ?? ''} ${catMatch.label}`
      );
      const sizes = splitList(
        get('sizes'),
        isShoes ? ['39', '40', '41', '42', '43', '44'] : ['S', 'M', 'L', 'XL']
      );

      let error: string | undefined;
      if (mapping.name_fr < 0) error = 'Colonne Nom non liée';
      else if (mapping.price < 0) error = 'Colonne Prix non liée';
      else if (!name_fr) error = 'Nom manquant';
      else if (!Number.isFinite(price) || price <= 0) error = 'Prix invalide';
      else if (existingSkus.has(sku.toUpperCase())) error = `SKU déjà utilisé (${sku})`;

      existingSkus.add(sku.toUpperCase());

      return {
        rowIndex: idx + 2,
        name_fr,
        name_en: get('name_en') || name_fr,
        name_ar: get('name_ar') || name_fr,
        categoryLabel: catMatch.label,
        category_id: catMatch.existing?.id ?? '',
        isNewCategory: catMatch.isNew,
        price: Number.isFinite(price) ? price : 0,
        compare_at_price:
          compare_at_price && Number.isFinite(compare_at_price) ? compare_at_price : null,
        sku,
        colors,
        sizes,
        stock: Number.isFinite(stock) ? stock : 10,
        image_url: get('image_url'),
        error,
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rawRows, mapping, existingProducts, categories]);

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
      setHeaders([]);
      setRawRows([]);
      setMapping({ ...EMPTY_MAPPING });
      return;
    }

    const headerLine = lines[0];
    const delimiter =
      (headerLine.match(/;/g)?.length ?? 0) >= (headerLine.match(/,/g)?.length ?? 0) ? ';' : ',';
    const parsedHeaders = parseCsvLine(headerLine, delimiter);
    const parsedData = lines.slice(1).map((line) => parseCsvLine(line, delimiter));

    setHeaders(parsedHeaders);
    setRawRows(parsedData);
    setMapping(autoDetectMapping(parsedHeaders));
  };

  const validRows = rows.filter((r) => !r.error);
  const missingRequired = mapping.name_fr < 0 || mapping.price < 0;

  const resetModal = () => {
    setFileName('');
    setHeaders([]);
    setRawRows([]);
    setMapping({ ...EMPTY_MAPPING });
  };

  const handleImport = async () => {
    if (!validRows.length || importing) return;
    setImporting(true);
    const createdList: Product[] = [];
    const createdCategories: Category[] = [];
    const createdCatBySlug = new Map<string, Category>();

    try {
      const now = new Date().toISOString();
      const supabase = supabaseConnected ? createClient() : null;
      if (supabaseConnected && !supabase) {
        showToast('Connexion indisponible');
        return;
      }

      for (const row of validRows) {
        let resolvedCategoryId = row.category_id;
        let resolvedCategory = categories.find((c) => c.id === row.category_id);

        if (row.isNewCategory && row.categoryLabel) {
          const catSlug = slugify(row.categoryLabel) || `cat-${Date.now()}`;
          const catKey = stemCat(row.categoryLabel) || catSlug;
          const cached = createdCatBySlug.get(catKey);
          if (cached) {
            resolvedCategory = cached;
            resolvedCategoryId = cached.id;
          } else {
            const newCat: Category = {
              id: `cat-${Date.now()}-${createdCategories.length}`,
              slug: catSlug,
              name_fr: row.categoryLabel,
              name_en: row.categoryLabel,
              name_ar: row.categoryLabel,
              description_fr: '',
              description_en: '',
              description_ar: '',
              image_url: row.image_url || null,
              sort_order: categories.length + createdCategories.length + 1,
              is_active: true,
              created_at: now,
              updated_at: now,
            };

            if (supabase) {
              const { data: existingCat } = await supabase
                .from('categories')
                .select()
                .eq('slug', catSlug)
                .maybeSingle();

              if (existingCat) {
                resolvedCategory = existingCat as Category;
                resolvedCategoryId = existingCat.id;
                createdCatBySlug.set(catKey, existingCat as Category);
              } else {
                const { data: savedCat, error: catErr } = await supabase
                  .from('categories')
                  .insert({
                    slug: newCat.slug,
                    name_fr: newCat.name_fr,
                    name_en: newCat.name_en,
                    name_ar: newCat.name_ar,
                    image_url: newCat.image_url,
                    sort_order: newCat.sort_order,
                    is_active: true,
                  })
                  .select()
                  .single();
                if (catErr || !savedCat) {
                  showToast(`Catégorie "${row.categoryLabel}" : ${catErr?.message ?? 'échec'}`);
                  continue;
                }
                const saved = savedCat as Category;
                createdCatBySlug.set(catKey, saved);
                createdCategories.push(saved);
                resolvedCategory = saved;
                resolvedCategoryId = saved.id;
              }
            } else {
              createdCatBySlug.set(catKey, newCat);
              createdCategories.push(newCat);
              resolvedCategory = newCat;
              resolvedCategoryId = newCat.id;
            }
          }
        }

        const tempId = `prod-${Date.now()}-${row.rowIndex}`;
        const slug = `${slugify(row.name_fr)}-${String(Date.now()).slice(-4)}-${row.rowIndex}`;
        const imagesToSave = row.image_url ? [row.image_url] : [];

        const product: Product = {
          id: tempId,
          sku: row.sku,
          slug,
          category_id: resolvedCategoryId,
          category: resolvedCategory,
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
        onImported(createdList, createdCategories);
        const catMsg =
          createdCategories.length > 0
            ? ` (+${createdCategories.length} catégorie(s) créée(s))`
            : '';
        showToast(`${createdList.length} produit(s) importé(s)${catMsg}`);
        resetModal();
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
        className="w-full max-w-4xl rounded-3xl bg-[#faf9f6] p-6 space-y-5 max-h-[92vh] overflow-y-auto shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-editorial text-[28px] leading-tight text-[#242822]">
              Importer des produits (Excel / CSV)
            </h2>
            <p className="text-[12px] text-[#62685e] mt-1">
              Dans Excel, choisissez <strong>Enregistrer sous → CSV UTF-8</strong>. Même si vos
              colonnes ont d&apos;autres noms, associez-les simplement ci-dessous.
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

        {/* Step 1: Interactive Column Mapping */}
        {headers.length > 0 && (
          <div className="rounded-2xl border border-[#dedbd3] bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-[13px] font-bold text-[#263a30]">
                <SlidersHorizontal className="w-4 h-4" />
                <span>Correspondance des colonnes ({headers.length} colonnes détectées)</span>
              </div>
              {missingRequired && (
                <span className="text-[11px] font-semibold text-[#8f2e24]">
                  Liez au moins Nom (FR) et Prix (TND)
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {FIELD_SPECS.map((spec) => {
                const selectedCol = mapping[spec.key];
                const isMissingReq = spec.required && selectedCol < 0;
                return (
                  <label
                    key={spec.key}
                    className={`rounded-xl border p-2.5 space-y-1 transition-colors ${
                      isMissingReq
                        ? 'border-[#e3c7c4] bg-[#fdf5f4]'
                        : selectedCol >= 0
                          ? 'border-[#c9d6cb] bg-[#f4f8f4]'
                          : 'border-[#e5e2da] bg-[#faf9f6]'
                    }`}
                  >
                    <span className="block text-[11px] font-bold text-[#242822]">
                      {spec.label}
                      {spec.required && <span className="text-[#9f3126] ms-0.5">*</span>}
                    </span>
                    <select
                      value={selectedCol}
                      onChange={(e) => {
                        const nextVal = Number(e.target.value);
                        setMapping((prev) => ({ ...prev, [spec.key]: nextVal }));
                      }}
                      className="w-full rounded-lg border border-[#d3d1c7] bg-white px-2.5 py-1.5 text-[12px] text-[#242822]"
                    >
                      <option value={-1}>— Ignorer —</option>
                      {headers.map((h, i) => {
                        const sample = rawRows[0]?.[i] ?? '';
                        const shortSample =
                          sample.length > 18 ? `${sample.slice(0, 18)}…` : sample;
                        return (
                          <option key={`${h}-${i}`} value={i}>
                            {h}
                            {shortSample ? ` (${shortSample})` : ''}
                          </option>
                        );
                      })}
                    </select>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 2: Live Preview Table */}
        {rows.length > 0 ? (
          <div className="rounded-2xl border border-[#dedbd3] bg-white overflow-hidden">
            <div className="px-4 py-2.5 bg-[#f4f2ec] border-b border-[#e5e2da] flex items-center justify-between text-[12px]">
              <strong className="text-[#263a30]">Aperçu des données ({rows.length} lignes)</strong>
              <span className="text-[#1f5132] font-semibold">
                {validRows.length} prêt(s) · {rows.length - validRows.length} erreur(s)
              </span>
            </div>
            <div className="overflow-x-auto max-h-[260px]">
              <table className="w-full text-[12px]">
                <thead className="bg-[#faf9f6] text-[#405747] text-[10px] uppercase tracking-wide sticky top-0">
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
                      <td className="py-2.5 px-3">
                        <span>{row.categoryLabel}</span>
                        {row.isNewCategory && (
                          <span className="ms-1.5 inline-flex items-center rounded-full bg-[#e6f0e8] text-[#1f5132] px-2 py-0.5 text-[10px] font-bold">
                            + nouvelle
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-semibold">{row.price} TND</td>
                      <td className="py-2.5 px-3 text-[11px] text-[#50574d]">
                        {row.colors.join(', ')} · {row.sizes.join(', ')} ({row.stock}/var)
                      </td>
                      <td className="py-2.5 px-3">
                        {row.error ? (
                          <span className="inline-flex items-center gap-1 text-[#8f2e24] font-semibold">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            {row.error}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#1f5132] font-semibold">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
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
            <p>
              Importez n&apos;importe quel fichier CSV : vous pourrez ensuite relier chaque colonne
              de votre fichier aux champs de la boutique.
            </p>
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
            disabled={!validRows.length || missingRequired || importing}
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
