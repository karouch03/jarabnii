'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Banknote,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FolderOpen,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Package,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import type {
  Category,
  Locale,
  Look,
  Order,
  OrderStatus,
  Product,
  ProductVariant,
  ShippingRate,
} from '@/types/database';
import { pickLocalized } from '@/types/database';
import { useLanguage } from '@/contexts/LanguageContext';
import { useCart } from '@/contexts/CartContext';
import { STATUS_LABELS } from '@/lib/i18n/translations';
import {
  formatTND,
  getPrimaryImage,
  ORDER_STATUS_COLORS,
  ORDER_STATUSES,
  ordersToCsv,
  slugify,
} from '@/lib/data/store-utils';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { createClient } from '@/lib/supabase/client';
import { AdminDocumentsPanel } from './AdminDocumentsPanel';
import { AdminProductImportModal } from './AdminProductImportModal';

type AdminTab = 'overview' | 'products' | 'categories' | 'looks' | 'documents' | 'orders' | 'shipping';

const LOCAL_ORDERS_KEY = 'jarbnii_demo_orders_v1';

const adminLabels = {
  fr: { store: 'Voir la boutique', client: 'Client', governorate: 'Gouvernorat', total: 'Total', status: 'Statut', details: 'Détails', lookItems: 'Articles du look', lookName: 'Nom du look', fees: 'Frais (TND)', free: 'Gratuit dès (TND)', delay: 'Délai (jours)' },
  en: { store: 'View store', client: 'Customer', governorate: 'Governorate', total: 'Total', status: 'Status', details: 'Details', lookItems: 'Look items', lookName: 'Look name', fees: 'Fees (TND)', free: 'Free from (TND)', delay: 'Delivery days' },
  ar: { store: 'عرض المتجر', client: 'العميل', governorate: 'الولاية', total: 'المجموع', status: 'الحالة', details: 'التفاصيل', lookItems: 'منتجات الإطلالة', lookName: 'اسم الإطلالة', fees: 'التكلفة (TND)', free: 'مجاني ابتداءً من (TND)', delay: 'مدة التوصيل بالأيام' },
};

function NumberEditor({ value, onSave, className, label, step = 1, nullable = false }: {
  value: number | null;
  onSave: (value: number | null) => Promise<boolean>;
  className: string;
  label: string;
  step?: number;
  nullable?: boolean;
}) {
  const { showToast } = useCart();
  const [draft, setDraft] = useState(value === null ? '' : String(value));
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft(value === null ? '' : String(value)), [value]);
  const save = async () => {
    const next = draft === '' && nullable ? null : draft === '' ? NaN : Number(draft);
    if ((next !== null && (!Number.isFinite(next) || next < 0)) || next === value) {
      setDraft(value === null ? '' : String(value));
      return;
    }
    setSaving(true);
    try {
      if (!(await onSave(next))) setDraft(value === null ? '' : String(value));
    } catch {
      setDraft(value === null ? '' : String(value));
      showToast('Enregistrement impossible. Réessayez.');
    } finally {
      setSaving(false);
    }
  };
  return <input type="number" min={0} step={step} value={draft} disabled={saving}
    aria-label={label} className={className} onChange={(e) => setDraft(e.target.value)}
    onBlur={() => void save()} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />;
}

export function AdminDashboardClient({
  initialProducts,
  initialCategories,
  initialLooks,
  initialOrders,
  initialShippingRates,
  supabaseConnected,
  userEmail,
}: {
  initialProducts: Product[];
  initialCategories: Category[];
  initialLooks: Look[];
  initialOrders: Order[];
  initialShippingRates: ShippingRate[];
  supabaseConnected: boolean;
  userEmail: string | null;
}) {
  const { locale, setLocale, t } = useLanguage();
  const labels = adminLabels[locale];
  const { showToast } = useCart();
  const router = useRouter();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [categories, setCategories] = useState<Category[]>(initialCategories);
  const [looks, setLooks] = useState<Look[]>(initialLooks);
  const [orders, setOrders] = useState<Order[]>(initialOrders);
  const [shippingRates, setShippingRates] = useState<ShippingRate[]>(initialShippingRates);

  const [productSearch, setProductSearch] = useState('');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderSyncError, setOrderSyncError] = useState(false);
  const [orderSyncing, setOrderSyncing] = useState(false);
  const orderRequest = useRef<AbortController | null>(null);
  const orderMutation = useRef(false);
  const syncLabels = {
    fr: { refresh: 'Actualiser', automatic: 'Actualisation automatique toutes les 15 secondes', error: 'Impossible de charger les commandes. Vérifiez la connexion et réessayez.', date: 'Date', payment: 'Paiement à la livraison' },
    en: { refresh: 'Refresh', automatic: 'Automatically refreshed every 15 seconds', error: 'Unable to load orders. Check the connection and try again.', date: 'Date', payment: 'Cash on delivery' },
    ar: { refresh: 'تحديث', automatic: 'تحديث تلقائي كل 15 ثانية', error: 'تعذر تحميل الطلبات. تحقق من الاتصال وحاول مجدداً.', date: 'التاريخ', payment: 'الدفع عند الاستلام' },
  }[locale];
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [creatingProduct, setCreatingProduct] = useState(false);

  // Merge local demo checkout orders when Supabase is not configured
  useEffect(() => {
    if (supabaseConnected) return;
    try {
      const saved = JSON.parse(window.localStorage.getItem(LOCAL_ORDERS_KEY) || '[]');
      if (Array.isArray(saved) && saved.length > 0) {
        const ids = new Set(initialOrders.map((o) => o.order_number));
        const merged = [...saved.filter((s: Order) => !ids.has(s.order_number)), ...initialOrders];
        setOrders(merged);
      }
    } catch {
      // ignore
    }
  }, [supabaseConnected, initialOrders]);

  // Keep the order list current while the dashboard is open.
  const refreshOrders = useCallback(async () => {
    if (!supabaseConnected || orderRequest.current || orderMutation.current) return;
    const controller = new AbortController();
    orderRequest.current = controller;
    setOrderSyncing(true);
    try {
      const response = await fetch('/api/orders', {
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!response.ok) throw new Error('Order refresh failed');
      const data = await response.json();
      if (data.demoMode || !Array.isArray(data.orders)) throw new Error('Unexpected order response');
      if (controller.signal.aborted) return;
      const latest = data.orders as Order[];
      setOrders(latest);
      setSelectedOrder((previous) =>
        previous ? latest.find((order) => order.id === previous.id) ?? null : null
      );
      setOrderSyncError(false);
    } catch {
      if (!controller.signal.aborted) setOrderSyncError(true);
    } finally {
      if (orderRequest.current === controller) {
        orderRequest.current = null;
        setOrderSyncing(false);
      }
    }
  }, [supabaseConnected]);

  useEffect(() => {
    if (!supabaseConnected) return;
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') void refreshOrders();
    };
    refreshWhenVisible();
    const interval = window.setInterval(refreshWhenVisible, 15000);
    document.addEventListener('visibilitychange', refreshWhenVisible);
    window.addEventListener('focus', refreshWhenVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', refreshWhenVisible);
      window.removeEventListener('focus', refreshWhenVisible);
      orderRequest.current?.abort();
      orderRequest.current = null;
    };
  }, [supabaseConnected, refreshOrders]);

  // Form states for creating/editing product
  const [pNameFr, setPNameFr] = useState('');
  const [pNameEn, setPNameEn] = useState('');
  const [pNameAr, setPNameAr] = useState('');
  const [pSku, setPSku] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pComparePrice, setPComparePrice] = useState('');
  const [pCatId, setPCatId] = useState(categories[0]?.id ?? 'cat-clothes');
  const [pImages, setPImages] = useState<Array<{ url: string; color: string }>>([{ url: '', color: '' }]);
  const [pSizes, setPSizes] = useState('S,M,L,XL');
  const [pColors, setPColors] = useState<Array<{ name: string; hex: string }>>([{ name: 'Noir', hex: '#263a30' }]);
  const [pStock, setPStock] = useState('10');

  // Product tab category filter + Edit modal variant adder
  const [productCategoryFilter, setProductCategoryFilter] = useState<string>('all');
  const [addVarColorName, setAddVarColorName] = useState('');
  const [addVarColorHex, setAddVarColorHex] = useState('#263a30');
  const [addVarSizes, setAddVarSizes] = useState('');
  const [addVarStock, setAddVarStock] = useState('10');
  const [addVarSaving, setAddVarSaving] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  // Form state for new / editing category
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [newCatFr, setNewCatFr] = useState('');
  const [newCatEn, setNewCatEn] = useState('');
  const [newCatAr, setNewCatAr] = useState('');
  const [newCatImg, setNewCatImg] = useState('');
  const [catSaving, setCatSaving] = useState(false);

  // Form state for new / editing look
  const [editingLookId, setEditingLookId] = useState<string | null>(null);
  const [newLookCode, setNewLookCode] = useState('LOOK 05');
  const [newLookFr, setNewLookFr] = useState('');
  const [newLookImg, setNewLookImg] = useState('/images/looks/black.webp');
  const [newLookModelUrl, setNewLookModelUrl] = useState('');
  const [newLookItems, setNewLookItems] = useState<Record<string, { x: number; y: number }>>({});
  const [activeHotspotProductId, setActiveHotspotProductId] = useState<string | null>(null);
  const [lookSaving, setLookSaving] = useState(false);

  const kpis = useMemo(() => {
    const deliveredSales = orders
      .filter((o) => o.status === 'delivered')
      .reduce((sum, o) => sum + o.total, 0);
    const activeProducts = products.filter((p) => p.is_active).length;
    const lowStockVariants = products.flatMap((p) =>
      (p.variants ?? [])
        .filter((v) => v.is_active && v.stock <= v.low_stock_threshold)
        .map((v) => ({ product: p, variant: v }))
    );

    const salesCount = new Map<string, { name: string; qty: number; revenue: number }>();
    orders
      .filter((o) => o.status === 'delivered')
      .forEach((o) => {
        (o.items ?? []).forEach((it) => {
          const key = it.product_sku;
          const prev = salesCount.get(key) ?? { name: it.product_name_fr, qty: 0, revenue: 0 };
          prev.qty += it.quantity;
          prev.revenue += it.line_total;
          salesCount.set(key, prev);
        });
      });
    const bestSellers = Array.from(salesCount.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);

    return {
      totalOrders: orders.length,
      deliveredSales,
      activeProducts,
      lowStockVariants,
      bestSellers,
    };
  }, [orders, products]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (productCategoryFilter !== 'all' && p.category_id !== productCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return `${p.name_fr} ${p.name_en} ${p.name_ar} ${p.sku}`.toLowerCase().includes(q);
    });
  }, [products, productSearch, productCategoryFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) return false;
      if (!q) return true;
      return `${o.order_number} ${o.customer_name} ${o.customer_phone} ${o.governorate_name} ${o.city}`
        .toLowerCase()
        .includes(q);
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const handleSignOut = async () => {
    const supabase = createClient();
    if (supabase) await supabase.auth.signOut();
    router.push('/admin/login');
    router.refresh();
  };

  const handleExportCsv = () => {
    const csv = ordersToCsv(filteredOrders);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `jarbnii-commandes-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('CSV exporté');
  };

  const handleOrderStatusChange = async (orderId: string, nextStatus: OrderStatus) => {
    orderMutation.current = true;
    orderRequest.current?.abort();
    orderRequest.current = null;
    setOrderSyncing(false);
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (!res.ok) {
        const d = await res.json();
        showToast(d.error || 'Erreur mise à jour');
        return;
      }

      const saved = await res.json();
      const previous = orders.find((order) => order.id === orderId);
      if (previous) {
        const updated = { ...previous, status: nextStatus,
          stock_deducted: typeof saved.stock_deducted === 'boolean' ? saved.stock_deducted : previous.stock_deducted };
        const direction = Number(previous.stock_deducted) - Number(updated.stock_deducted);
        if (direction !== 0) {
          const quantities = new Map<string, number>();
          for (const item of previous.items ?? []) {
            if (item.variant_id) quantities.set(item.variant_id, (quantities.get(item.variant_id) ?? 0) + item.quantity);
          }
          setProducts((list) => list.map((product) => ({ ...product,
            variants: (product.variants ?? []).map((variant) => ({ ...variant,
              stock: variant.stock + direction * (quantities.get(variant.id) ?? 0),
            })),
          })));
        }
        setOrders((list) => list.map((order) => order.id === orderId ? updated : order));
        setSelectedOrder((order) => order?.id === orderId ? updated : order);
      }
      showToast(`Statut : ${STATUS_LABELS[locale][nextStatus]}`);
    } catch {
      showToast('Erreur réseau');
    } finally {
      orderMutation.current = false;
      void refreshOrders();
    }
  };

  const handleToggleProductActive = async (product: Product) => {
    const nextActive = !product.is_active;
    if (supabaseConnected) {
      const supabase = createClient();
      if (!supabase) { showToast('Connexion indisponible'); return; }
      if (supabase) {
        const { error } = await supabase
          .from('products')
          .update({ is_active: nextActive })
          .eq('id', product.id);
        if (error) {
          showToast(error.message);
          return;
        }
      }
    }
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, is_active: nextActive } : p))
    );
    showToast(nextActive ? 'Produit publié' : 'Produit masqué');
  };

  const handleVariantStockChange = async (productId: string, variantId: string, newStock: number) => {
    if (!Number.isFinite(newStock)) return false;
    const clamped = Math.max(0, Math.floor(newStock));
    if (supabaseConnected) {
      const supabase = createClient();
      if (!supabase) { showToast('Connexion indisponible'); return false; }
      if (supabase) {
        const { error } = await supabase
          .from('product_variants')
          .update({ stock: clamped })
          .eq('id', variantId);
        if (error) {
          showToast(error.message);
          return false;
        }
      }
    }
    setProducts((prev) =>
      prev.map((p) =>
        p.id !== productId
          ? p
          : {
              ...p,
              variants: (p.variants ?? []).map((v) =>
                v.id === variantId ? { ...v, stock: clamped } : v
              ),
            }
      )
    );
    setEditingProduct((prev) =>
      prev && prev.id === productId
        ? {
            ...prev,
            variants: (prev.variants ?? []).map((v) =>
              v.id === variantId ? { ...v, stock: clamped } : v
            ),
          }
        : prev
    );
    return true;
  };

  const handleImageUpload = async (file: File, onUrl: (url: string) => void) => {
    const supabase = createClient();
    if (!supabase || !supabaseConnected) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          onUrl(reader.result);
          showToast('Aperçu image chargé (mode local)');
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    const ext = file.name.split('.').pop() || 'jpg';
    const path = `uploads/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error } = await supabase.storage.from('jarbnii-media').upload(path, file);
    if (error) {
      showToast(error.message);
      return;
    }
    const { data } = supabase.storage.from('jarbnii-media').getPublicUrl(path);
    onUrl(data.publicUrl);
    showToast('Image importée sur Supabase Storage');
  };

  const openCreateProduct = () => {
    setEditingProduct(null);
    setPNameFr('');
    setPNameEn('');
    setPNameAr('');
    setPSku(`JRB-NEW-${String(products.length + 1).padStart(3, '0')}`);
    setPPrice('79');
    setPComparePrice('');
    setPCatId(categories[0]?.id ?? 'cat-clothes');
    setPImages([{ url: '', color: '' }]);
    setPSizes('S,M,L,XL');
    setPColors([{ name: 'Noir', hex: '#263a30' }]);
    setPStock('10');
    setCreatingProduct(true);
  };

  const openEditProduct = (p: Product) => {
    setCreatingProduct(false);
    setEditingProduct(p);
    setPNameFr(p.name_fr);
    setPNameEn(p.name_en);
    setPNameAr(p.name_ar);
    setPSku(p.sku);
    setPPrice(String(p.price));
    setPComparePrice(p.compare_at_price ? String(p.compare_at_price) : '');
    setPCatId(p.category_id);
    const existingImages = (p.images ?? [])
      .slice()
      .sort((a, b) => (a.is_primary === b.is_primary ? a.sort_order - b.sort_order : a.is_primary ? -1 : 1))
      .map((im) => ({ url: im.url, color: im.color ?? '' }));
    setPImages(existingImages.length ? existingImages : [{ url: getPrimaryImage(p), color: '' }]);
    setAddVarColorName('');
    setAddVarColorHex('#263a30');
    setAddVarSizes('');
    setAddVarStock('10');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(pPrice);
    const compareNum = pComparePrice ? Number(pComparePrice) : null;
    if (!pNameFr.trim() || Number.isNaN(priceNum) || priceNum < 0) return;

    const validImages = pImages
      .map((im) => ({ url: im.url.trim(), color: im.color.trim() }))
      .filter((im) => Boolean(im.url));

    if (editingProduct) {
      const now = new Date().toISOString();
      const updated: Product = {
        ...editingProduct,
        name_fr: pNameFr.trim(),
        name_en: pNameEn.trim() || pNameFr.trim(),
        name_ar: pNameAr.trim() || pNameFr.trim(),
        price: priceNum,
        compare_at_price: compareNum,
        category_id: pCatId,
        category: categories.find((c) => c.id === pCatId),
        images: validImages.map((im, i) => ({
          id: editingProduct.images?.[i]?.id ?? `img-${editingProduct.id}-${i + 1}`,
          product_id: editingProduct.id,
          url: im.url,
          alt_fr: pNameFr.trim(),
          alt_en: pNameEn.trim() || pNameFr.trim(),
          alt_ar: pNameAr.trim() || pNameFr.trim(),
          color: im.color || null,
          sort_order: i + 1,
          is_primary: i === 0,
          created_at: now,
        })),
      };
      if (supabaseConnected) {
        const supabase = createClient();
        if (!supabase) {
          showToast('Connexion indisponible');
          return;
        }
        const { error } = await supabase
          .from('products')
          .update({
            name_fr: updated.name_fr,
            name_en: updated.name_en,
            name_ar: updated.name_ar,
            price: updated.price,
            compare_at_price: updated.compare_at_price,
            category_id: updated.category_id,
          })
          .eq('id', editingProduct.id);
        if (error) {
          showToast(error.message);
          return;
        }
        const { error: deleteImgError } = await supabase
          .from('product_images')
          .delete()
          .eq('product_id', editingProduct.id);
        if (deleteImgError) {
          showToast('Produit modifié, erreur images : ' + deleteImgError.message);
          router.refresh();
          return;
        }
        if (validImages.length > 0) {
          const { data: savedImages, error: insertImgError } = await supabase
            .from('product_images')
            .insert(
              validImages.map((im, i) => ({
                product_id: editingProduct.id,
                url: im.url,
                color: im.color || null,
                is_primary: i === 0,
                sort_order: i + 1,
              }))
            )
            .select();
          if (insertImgError) {
            showToast('Produit modifié, images non enregistrées : ' + insertImgError.message);
            router.refresh();
            return;
          }
          updated.images = savedImages ?? [];
        } else {
          updated.images = [];
        }
      }
      setProducts((prev) => prev.map((p) => (p.id === editingProduct.id ? updated : p)));
      setEditingProduct(null);
      showToast('Produit mis à jour');
    } else {
      const id = `prod-${Date.now()}`;
      const sizeList = pSizes
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const colorList = pColors
        .map((c) => ({ name: c.name.trim(), hex: c.hex || '#263a30' }))
        .filter((c) => Boolean(c.name));
      const uniqueColorNames = new Set(colorList.map((c) => c.name.toLowerCase()));
      if (
        !sizeList.length ||
        new Set(sizeList).size !== sizeList.length ||
        !colorList.length ||
        uniqueColorNames.size !== colorList.length ||
        !Number.isInteger(Number(pStock)) ||
        Number(pStock) < 0
      ) {
        showToast('Vérifiez les tailles, les couleurs (sans doublons) et le stock.');
        return;
      }
      const stockNum = Number(pStock);
      const now = new Date().toISOString();
      const baseSku = pSku.trim() || `JRB-${Date.now()}`;
      const imagesToSave = validImages.length > 0 ? validImages : [{ url: '/images/products/tee.webp', color: '' }];
      const created: Product = {
        id,
        sku: baseSku,
        slug: `${slugify(pNameFr)}-${String(Date.now()).slice(-4)}`,
        category_id: pCatId,
        category: categories.find((c) => c.id === pCatId),
        name_fr: pNameFr.trim(),
        name_en: pNameEn.trim() || pNameFr.trim(),
        name_ar: pNameAr.trim() || pNameFr.trim(),
        description_fr: '',
        description_en: '',
        description_ar: '',
        material_fr: null,
        material_en: null,
        material_ar: null,
        price: priceNum,
        compare_at_price: compareNum,
        is_featured: false,
        is_new: true,
        is_popular: false,
        is_active: true,
        sort_order: products.length + 1,
        created_at: now,
        updated_at: now,
        images: imagesToSave.map((im, i) => ({
          id: `img-${id}-${i + 1}`,
          product_id: id,
          url: im.url,
          alt_fr: pNameFr.trim(),
          alt_en: pNameEn.trim() || pNameFr.trim(),
          alt_ar: pNameAr.trim() || pNameFr.trim(),
          color: im.color || null,
          sort_order: i + 1,
          is_primary: i === 0,
          created_at: now,
        })),
        variants: colorList.flatMap((col) =>
          sizeList.map((sz) => {
            const colorCode = slugify(col.name).toUpperCase() || 'COL';
            const variantSku = colorList.length > 1 ? `${baseSku}-${colorCode}-${sz}` : `${baseSku}-${sz}`;
            return {
              id: `var-${id}-${colorCode}-${sz}`,
              product_id: id,
              sku: variantSku,
              size: sz,
              color: col.name,
              color_hex: col.hex,
              stock: stockNum,
              low_stock_threshold: 3,
              price_override: null,
              is_active: true,
              created_at: now,
              updated_at: now,
            };
          })
        ),
      };

      if (supabaseConnected) {
        const supabase = createClient();
        if (supabase) {
          const { data: inserted, error } = await supabase
            .from('products')
            .insert({
              sku: created.sku,
              slug: created.slug,
              category_id: created.category_id,
              name_fr: created.name_fr,
              name_en: created.name_en,
              name_ar: created.name_ar,
              price: created.price,
              compare_at_price: created.compare_at_price,
              is_new: true,
              is_active: true,
            })
            .select()
            .single();
          if (error) {
            showToast(error.message);
            return;
          }
          created.id = inserted.id;
          const { data: savedImages, error: imageError } = await supabase
            .from('product_images')
            .insert(
              imagesToSave.map((im, i) => ({
                product_id: inserted.id,
                url: im.url,
                color: im.color || null,
                is_primary: i === 0,
                sort_order: i + 1,
              }))
            )
            .select();
          const { data: savedVariants, error: variantError } = await supabase
            .from('product_variants')
            .insert(
              (created.variants ?? []).map((v) => ({
                product_id: inserted.id,
                sku: v.sku,
                size: v.size,
                color: v.color,
                color_hex: v.color_hex,
                stock: v.stock,
              }))
            )
            .select();
          created.images = savedImages ?? [];
          created.variants = savedVariants ?? [];
          if (imageError || variantError) {
            setProducts((prev) => [{ ...created }, ...prev]);
            setCreatingProduct(false);
            showToast('Produit créé, enregistrement incomplet : ' + (imageError ?? variantError)?.message);
            router.refresh();
            return;
          }
        }
      }

      setProducts((prev) => [created, ...prev]);
      setCreatingProduct(false);
      showToast('Produit ajouté');
    }
  };

  const handleDeleteProduct = async (p: Product) => {
    if (
      !window.confirm(
        `Supprimer définitivement "${p.name_fr}" de la boutique et de la base de données ?`
      )
    ) {
      return;
    }
    if (supabaseConnected) {
      const supabase = createClient();
      if (!supabase) {
        showToast('Connexion indisponible');
        return;
      }
      const { error } = await supabase.from('products').delete().eq('id', p.id);
      if (error) {
        if (error.code === '23503') {
          showToast(
            'Ce produit est lié à des commandes existantes. Utilisez « Masquer » à la place.'
          );
        } else {
          showToast(error.message);
        }
        return;
      }
    }
    setProducts((prev) => prev.filter((item) => item.id !== p.id));
    setLooks((prev) =>
      prev.map((l) => ({
        ...l,
        items: (l.items ?? []).filter((it) => it.product_id !== p.id),
      }))
    );
    if (editingProduct?.id === p.id) setEditingProduct(null);
    showToast('Produit supprimé');
  };

  const handleAddVariantsToProduct = async () => {
    if (!editingProduct || addVarSaving) return;
    const colorName = addVarColorName.trim();
    const sizeList = addVarSizes
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const stockNum = Number(addVarStock);

    if (!colorName) {
      showToast('Saisissez un nom de couleur.');
      return;
    }
    if (!sizeList.length) {
      showToast('Saisissez au moins une taille / pointure.');
      return;
    }
    if (!Number.isInteger(stockNum) || stockNum < 0) {
      showToast('Le stock doit être un entier positif.');
      return;
    }

    const existing = editingProduct.variants ?? [];
    const existingKeys = new Set(
      existing.map((v) => `${v.color.trim().toLowerCase()}__${v.size.trim().toLowerCase()}`)
    );
    const uniqueSizes = Array.from(new Set(sizeList));
    const toCreate = uniqueSizes.filter(
      (sz) => !existingKeys.has(`${colorName.toLowerCase()}__${sz.toLowerCase()}`)
    );
    if (!toCreate.length) {
      showToast('Ces variantes existent déjà pour cette couleur.');
      return;
    }

    setAddVarSaving(true);
    try {
      const now = new Date().toISOString();
      const colorCode = slugify(colorName).toUpperCase() || 'COL';
      const usedSkus = new Set(existing.map((v) => v.sku.toUpperCase()));
      const newVariants: ProductVariant[] = toCreate.map((sz) => {
        let candidate = `${editingProduct.sku}-${colorCode}-${sz}`;
        if (usedSkus.has(candidate.toUpperCase())) {
          candidate = `${editingProduct.sku}-${colorCode}-${sz}-${String(Date.now()).slice(-4)}`;
        }
        usedSkus.add(candidate.toUpperCase());
        return {
          id: `var-${editingProduct.id}-${colorCode}-${sz}-${Date.now()}`,
          product_id: editingProduct.id,
          sku: candidate,
          size: sz,
          color: colorName,
          color_hex: addVarColorHex || '#263a30',
          stock: stockNum,
          low_stock_threshold: 3,
          price_override: null,
          is_active: true,
          created_at: now,
          updated_at: now,
        };
      });

      let savedRows = newVariants;
      if (supabaseConnected) {
        const supabase = createClient();
        if (!supabase) {
          showToast('Connexion indisponible');
          return;
        }
        const { data, error } = await supabase
          .from('product_variants')
          .insert(
            newVariants.map((v) => ({
              product_id: editingProduct.id,
              sku: v.sku,
              size: v.size,
              color: v.color,
              color_hex: v.color_hex,
              stock: v.stock,
            }))
          )
          .select();
        if (error) {
          showToast(error.message);
          return;
        }
        savedRows = (data ?? []) as ProductVariant[];
      }

      const nextVariants = [...existing, ...savedRows];
      setProducts((prev) =>
        prev.map((p) => (p.id === editingProduct.id ? { ...p, variants: nextVariants } : p))
      );
      setEditingProduct((prev) => (prev ? { ...prev, variants: nextVariants } : prev));
      setAddVarSizes('');
      showToast(`${savedRows.length} variante(s) ajoutée(s)`);
    } finally {
      setAddVarSaving(false);
    }
  };

  const handleDeleteVariant = async (productId: string, variant: ProductVariant) => {
    if (!window.confirm(`Supprimer la variante "${variant.color} / ${variant.size}" ?`)) return;
    if (supabaseConnected) {
      const supabase = createClient();
      if (!supabase) {
        showToast('Connexion indisponible');
        return;
      }
      const { error } = await supabase.from('product_variants').delete().eq('id', variant.id);
      if (error) {
        if (error.code === '23503') {
          showToast('Variante liée à une commande existante. Mettez son stock à 0.');
        } else {
          showToast(error.message);
        }
        return;
      }
    }
    setProducts((prev) =>
      prev.map((p) =>
        p.id === productId
          ? { ...p, variants: (p.variants ?? []).filter((v) => v.id !== variant.id) }
          : p
      )
    );
    setEditingProduct((prev) =>
      prev && prev.id === productId
        ? { ...prev, variants: (prev.variants ?? []).filter((v) => v.id !== variant.id) }
        : prev
    );
    showToast('Variante supprimée');
  };

  const resetCategoryForm = () => {
    setEditingCatId(null);
    setNewCatFr('');
    setNewCatEn('');
    setNewCatAr('');
    setNewCatImg('');
  };

  const handleEditCategory = (cat: Category) => {
    setEditingCatId(cat.id);
    setNewCatFr(cat.name_fr);
    setNewCatEn(cat.name_en);
    setNewCatAr(cat.name_ar);
    setNewCatImg(cat.image_url ?? '');
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatFr.trim() || catSaving) return;
    setCatSaving(true);
    const now = new Date().toISOString();
    const nameFr = newCatFr.trim();
    const nameEn = newCatEn.trim() || nameFr;
    const nameAr = newCatAr.trim() || nameFr;
    const imageUrl = newCatImg.trim() || null;

    try {
      if (editingCatId) {
        if (supabaseConnected) {
          const supabase = createClient();
          if (!supabase) { showToast('Connexion indisponible'); return; }
          const { error } = await supabase
            .from('categories')
            .update({
              name_fr: nameFr,
              name_en: nameEn,
              name_ar: nameAr,
              image_url: imageUrl,
              updated_at: now,
            })
            .eq('id', editingCatId);
          if (error) {
            showToast(error.message);
            return;
          }
        }
        setCategories((prev) =>
          prev.map((c) =>
            c.id === editingCatId
              ? { ...c, name_fr: nameFr, name_en: nameEn, name_ar: nameAr, image_url: imageUrl, updated_at: now }
              : c
          )
        );
        resetCategoryForm();
        showToast('Catégorie modifiée');
        return;
      }

      const cat: Category = {
        id: `cat-${Date.now()}`,
        slug: slugify(nameFr),
        name_fr: nameFr,
        name_en: nameEn,
        name_ar: nameAr,
        description_fr: '',
        description_en: '',
        description_ar: '',
        image_url: imageUrl || '/images/products/tee.webp',
        sort_order: categories.length + 1,
        is_active: true,
        created_at: now,
        updated_at: now,
      };
      if (supabaseConnected) {
        const supabase = createClient();
        if (!supabase) { showToast('Connexion indisponible'); return; }
        const { data, error } = await supabase.from('categories').insert({
          slug: cat.slug,
          name_fr: cat.name_fr,
          name_en: cat.name_en,
          name_ar: cat.name_ar,
          image_url: imageUrl,
          sort_order: cat.sort_order,
        }).select().single();
        if (error) {
          showToast(error.message);
          return;
        }
        if (data) cat.id = data.id;
      }
      setCategories((prev) => [...prev, cat]);
      resetCategoryForm();
      showToast('Catégorie ajoutée');
    } finally {
      setCatSaving(false);
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    const linkedCount = products.filter((p) => p.category_id === cat.id).length;
    if (linkedCount > 0) {
      showToast(`Impossible de supprimer : ${linkedCount} produit(s) dans cette catégorie.`);
      return;
    }
    if (!window.confirm(`Supprimer la catégorie "${cat.name_fr}" ?`)) return;
    if (supabaseConnected) {
      const supabase = createClient();
      if (!supabase) { showToast('Connexion indisponible'); return; }
      const { error } = await supabase.from('categories').delete().eq('id', cat.id);
      if (error) {
        showToast(error.message);
        return;
      }
    }
    setCategories((prev) => prev.filter((c) => c.id !== cat.id));
    if (editingCatId === cat.id) resetCategoryForm();
    showToast('Catégorie supprimée');
  };

  const handlePrintOrder = (order: Order) => {
    const esc = (val: string | number | null | undefined) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    const dateStr = new Date(order.created_at).toLocaleString('fr-TN', {
      timeZone: 'Africa/Tunis',
    });
    const statusText = STATUS_LABELS[locale][order.status] ?? order.status;
    const rowsHtml = (order.items ?? [])
      .map(
        (it) => `
        <tr>
          <td style="padding:10px 8px;border-bottom:1px solid #dedbd3;">
            <strong>${esc(it.product_name_fr)}</strong>
            <div style="font-size:11px;color:#62685e;margin-top:2px;">${esc(it.size)} / ${esc(it.color)} · ${esc(it.product_sku)}</div>
          </td>
          <td style="padding:10px 8px;border-bottom:1px solid #dedbd3;text-align:center;">${esc(it.quantity)}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #dedbd3;text-align:right;white-space:nowrap;">${esc(formatTND(it.unit_price))}</td>
          <td style="padding:10px 8px;border-bottom:1px solid #dedbd3;text-align:right;white-space:nowrap;"><strong>${esc(formatTND(it.line_total))}</strong></td>
        </tr>`
      )
      .join('');

    const win = window.open('', '_blank', 'width=820,height=920');
    if (!win) {
      showToast('Autorisez les fenêtres pop-up pour imprimer.');
      return;
    }

    win.document.write(`<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <title>Bon de commande — ${esc(order.order_number)}</title>
  <style>
    @page { margin: 14mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; color: #242822; margin: 0; padding: 24px; background: #fff; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #263a30; padding-bottom: 14px; margin-bottom: 18px; }
    .brand { display: inline-flex; align-items: center; gap: 10px; }
    .badge { width: 38px; height: 38px; border-radius: 8px; background: #263a30; color: #f6f4e9; font-weight: 700; font-size: 16px; display: inline-flex; align-items: center; justify-content: center; letter-spacing: 0.5px; }
    .order-no { font-size: 20px; font-weight: 700; margin: 0; color: #263a30; }
    .meta { font-size: 12px; color: #62685e; margin-top: 4px; }
    .card { border: 1px solid #dedbd3; background: #f8f6f2; border-radius: 10px; padding: 14px 16px; margin-bottom: 18px; }
    .card h3 { margin: 0 0 8px; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #405747; }
    .card p { margin: 4px 0; font-size: 13px; line-height: 1.4; }
    .phone { font-size: 15px; font-weight: 700; color: #263a30; direction: ltr; display: inline-block; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 13px; }
    th { background: #efebe3; color: #405747; font-size: 11px; text-transform: uppercase; letter-spacing: 0.6px; padding: 9px 8px; text-align: left; }
    .totals { margin-left: auto; width: 260px; font-size: 13px; }
    .totals .row { display: flex; justify-content: space-between; padding: 5px 0; }
    .totals .grand { border-top: 2px solid #263a30; margin-top: 6px; padding-top: 8px; font-size: 16px; font-weight: 700; color: #263a30; }
    .footer { margin-top: 28px; padding-top: 12px; border-top: 1px dashed #c8c4b8; font-size: 11px; color: #62685e; text-align: center; }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">
      <span class="badge">JR</span>
      <div>
        <div style="font-size:18px;font-weight:700;color:#263a30;">JR Boutique</div>
        <div style="font-size:11px;color:#62685e;">Bon de commande · Paiement à la livraison (COD)</div>
      </div>
    </div>
    <div style="text-align:right;">
      <p class="order-no">${esc(order.order_number)}</p>
      <div class="meta">${esc(dateStr)}</div>
      <div class="meta">Statut : <strong>${esc(statusText)}</strong></div>
    </div>
  </div>

  <div class="card">
    <h3>Informations client &amp; livraison</h3>
    <p><strong>Client :</strong> ${esc(order.customer_name)}</p>
    <p><strong>Téléphone :</strong> <span class="phone">${esc(order.customer_phone)}</span></p>
    <p><strong>Adresse :</strong> ${esc(order.governorate_name)}, ${esc(order.city)} — ${esc(order.address)}</p>
    ${order.note ? `<p><strong>Note :</strong> ${esc(order.note)}</p>` : ''}
  </div>

  <table>
    <thead>
      <tr>
        <th>Article</th>
        <th style="text-align:center;">Qté</th>
        <th style="text-align:right;">Prix unit.</th>
        <th style="text-align:right;">Total</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="totals">
    <div class="row"><span>Sous-total</span><span>${esc(formatTND(order.subtotal))}</span></div>
    <div class="row"><span>Livraison</span><span>${esc(formatTND(order.shipping_fee))}</span></div>
    <div class="row grand"><span>Total à payer</span><span>${esc(formatTND(order.total))}</span></div>
  </div>

  <div class="footer">Merci pour votre confiance — JR Boutique Tunisie</div>
  <script>
    window.addEventListener('load', () => {
      window.focus();
      window.print();
    });
  </script>
</body>
</html>`);
    win.document.close();
  };

  const resetLookForm = (nextCount?: number) => {
    setEditingLookId(null);
    setActiveHotspotProductId(null);
    setNewLookFr('');
    setNewLookImg('/images/looks/black.webp');
    setNewLookModelUrl('');
    setNewLookItems({});
    setNewLookCode(`LOOK 0${(nextCount ?? looks.length) + 1}`);
  };

  const handleEditLook = (look: Look) => {
    setEditingLookId(look.id);
    setNewLookCode(look.code);
    setNewLookFr(look.name_fr);
    const photo =
      look.media?.find((m) => m.mode === 'photo' && m.is_primary)?.media_url ??
      look.media?.find((m) => m.mode === 'photo')?.media_url ??
      look.media?.[0]?.media_url ??
      '';
    const model = look.media?.find((m) => m.mode === 'model_3d')?.media_url ?? '';
    setNewLookImg(photo);
    setNewLookModelUrl(model);
    const mappedItems: Record<string, { x: number; y: number }> = {};
    (look.items ?? []).forEach((it) => {
      mappedItems[it.product_id] = { x: it.hotspot_x, y: it.hotspot_y };
    });
    setNewLookItems(mappedItems);
    setActiveHotspotProductId(look.items?.[0]?.product_id ?? null);
  };

  const handleDeleteLook = async (look: Look) => {
    if (!window.confirm(`Supprimer le look "${look.name_fr}" ?`)) return;
    if (supabaseConnected) {
      const supabase = createClient();
      if (!supabase) { showToast('Connexion indisponible'); return; }
      const { error } = await supabase.from('looks').delete().eq('id', look.id);
      if (error) {
        showToast(error.message);
        return;
      }
    }
    setLooks((prev) => prev.filter((l) => l.id !== look.id));
    if (editingLookId === look.id) resetLookForm(Math.max(0, looks.length - 1));
    showToast('Look supprimé');
  };

  const handleSaveLook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLookFr.trim() || lookSaving) return;
    const now = new Date().toISOString();

    if (editingLookId) {
      const existing = looks.find((l) => l.id === editingLookId);
      if (!existing) return;
      const codeVal = newLookCode.trim() || existing.code;
      const nameVal = newLookFr.trim();
      const updatedMedia = [
        {
          id: `lm-${editingLookId}-photo`,
          look_id: editingLookId,
          mode: 'photo' as const,
          media_url: newLookImg,
          thumbnail_url: newLookImg,
          combination_key: 'default',
          layer_metadata: null,
          model_metadata: null,
          sort_order: 1,
          is_primary: true,
          created_at: now,
        },
        ...(newLookModelUrl.trim()
          ? [
              {
                id: `lm-${editingLookId}-3d`,
                look_id: editingLookId,
                mode: 'model_3d' as const,
                media_url: newLookModelUrl.trim(),
                thumbnail_url: newLookImg,
                combination_key: 'default',
                layer_metadata: null,
                model_metadata: null,
                sort_order: 2,
                is_primary: false,
                created_at: now,
              },
            ]
          : []),
      ];
      let updatedItems = Object.entries(newLookItems).map(([productId, point], index) => ({
        id: `li-${editingLookId}-${index}`,
        look_id: editingLookId,
        product_id: productId,
        hotspot_x: point.x,
        hotspot_y: point.y,
        slot_label_fr: null,
        slot_label_en: null,
        slot_label_ar: null,
        default_color: null,
        default_size: null,
        sort_order: index,
        product: products.find((p) => p.id === productId),
      }));
      let savedMedia = updatedMedia;

      if (supabaseConnected) {
        const supabase = createClient();
        if (!supabase) { showToast('Connexion indisponible'); return; }
        setLookSaving(true);
        try {
          const { error } = await supabase
            .from('looks')
            .update({
              code: codeVal,
              name_fr: nameVal,
              name_en: nameVal,
              name_ar: nameVal,
              updated_at: now,
            })
            .eq('id', editingLookId);
          if (error) { showToast(error.message); return; }

          const { error: delMediaErr } = await supabase.from('look_media').delete().eq('look_id', editingLookId);
          const { error: delItemsErr } = await supabase.from('look_items').delete().eq('look_id', editingLookId);
          if (delMediaErr || delItemsErr) {
            showToast('Look modifié, erreur mise à jour : ' + (delMediaErr ?? delItemsErr)?.message);
            return;
          }

          const mediaRows = [
            {
              look_id: editingLookId,
              mode: 'photo',
              media_url: newLookImg,
              thumbnail_url: newLookImg,
              combination_key: 'default',
              sort_order: 1,
              is_primary: true,
            },
            ...(newLookModelUrl.trim()
              ? [
                  {
                    look_id: editingLookId,
                    mode: 'model_3d',
                    media_url: newLookModelUrl.trim(),
                    thumbnail_url: newLookImg,
                    combination_key: 'default',
                    sort_order: 2,
                    is_primary: false,
                  },
                ]
              : []),
          ];
          const { data: mediaData, error: mediaErr } = await supabase.from('look_media').insert(mediaRows).select();
          if (mediaData) savedMedia = mediaData;

          const itemRows = Object.entries(newLookItems).map(([productId, point], index) => ({
            look_id: editingLookId,
            product_id: productId,
            hotspot_x: point.x,
            hotspot_y: point.y,
            sort_order: index,
          }));
          let itemsErr: { message: string } | null = null;
          if (itemRows.length) {
            const res = await supabase.from('look_items').insert(itemRows).select();
            itemsErr = res.error;
            if (res.data) {
              updatedItems = res.data.map((item) => ({
                ...item,
                product: products.find((p) => p.id === item.product_id),
              }));
            }
          }
          if (mediaErr || itemsErr) {
            showToast('Look modifié, éléments incomplets : ' + (mediaErr ?? itemsErr)?.message);
          }
        } catch {
          showToast('Enregistrement interrompu. Actualisez avant de réessayer.');
          return;
        } finally {
          setLookSaving(false);
        }
      }

      setLooks((prev) =>
        prev.map((l) =>
          l.id === editingLookId
            ? {
                ...l,
                code: codeVal,
                name_fr: nameVal,
                name_en: nameVal,
                name_ar: nameVal,
                media: savedMedia,
                items: updatedItems,
                updated_at: now,
              }
            : l
        )
      );
      resetLookForm();
      showToast('Look modifié');
      return;
    }

    const look: Look = {
      id: `look-${Date.now()}`,
      slug: slugify(newLookFr),
      code: newLookCode.trim() || `LOOK 0${looks.length + 1}`,
      name_fr: newLookFr.trim(),
      name_en: newLookFr.trim(),
      name_ar: newLookFr.trim(),
      description_fr: '',
      description_en: '',
      description_ar: '',
      season_tag: 'COLLECTION 01 / 2027',
      render_mode: 'photo',
      is_featured: false,
      is_active: true,
      sort_order: looks.length + 1,
      created_at: now,
      updated_at: now,
      items: [],
      media: [
        {
          id: `lm-${Date.now()}`,
          look_id: '',
          mode: 'photo',
          media_url: newLookImg,
          thumbnail_url: newLookImg,
          combination_key: 'default',
          layer_metadata: null,
          model_metadata: null,
          sort_order: 1,
          is_primary: true,
          created_at: now,
        },
      ],
    };
    look.items = Object.entries(newLookItems).map(([productId, point], index) => ({
      id: `li-${look.id}-${index}`, look_id: look.id, product_id: productId,
      hotspot_x: point.x, hotspot_y: point.y, slot_label_fr: null, slot_label_en: null,
      slot_label_ar: null, default_color: null, default_size: null, sort_order: index,
      product: products.find((p) => p.id === productId),
    }));
    if (supabaseConnected) {
      const supabase = createClient();
      if (!supabase) { showToast('Connexion indisponible'); return; }
      setLookSaving(true);
      try {
        const { data: saved, error } = await supabase.from('looks').insert({
          slug: look.slug, code: look.code, name_fr: look.name_fr,
          name_en: look.name_en, name_ar: look.name_ar, season_tag: look.season_tag,
          render_mode: 'photo', is_active: true, sort_order: look.sort_order,
        }).select().single();
        if (error || !saved) { showToast(error?.message ?? 'Création impossible'); return; }
        look.id = saved.id;
        const mediaRows = [{
          look_id: saved.id, mode: 'photo', media_url: newLookImg,
          thumbnail_url: newLookImg, combination_key: 'default', sort_order: 1, is_primary: true,
        }];
        if (newLookModelUrl.trim()) mediaRows.push({
          look_id: saved.id, mode: 'model_3d', media_url: newLookModelUrl.trim(),
          thumbnail_url: newLookImg, combination_key: 'default', sort_order: 2, is_primary: false,
        });
        const { data: media, error: mediaError } = await supabase.from('look_media').insert(mediaRows).select();
        look.media = media ?? [];
        const rows = Object.entries(newLookItems).map(([productId, point], index) => ({
          look_id: saved.id, product_id: productId, hotspot_x: point.x, hotspot_y: point.y, sort_order: index,
        }));
        let itemsError: { message: string } | null = null;
        if (rows.length) {
          const result = await supabase.from('look_items').insert(rows).select();
          itemsError = result.error;
          look.items = (result.data ?? []).map((item) => ({
            ...item, product: products.find((p) => p.id === item.product_id),
          }));
        }
        if (mediaError || itemsError) {
          setLooks((prev) => [...prev, look]);
          resetLookForm(looks.length + 1);
          showToast('Look créé, éléments non enregistrés : ' + (mediaError ?? itemsError)?.message);
          return;
        }
      } catch {
        showToast('Enregistrement interrompu. Actualisez avant de réessayer.');
        return;
      } finally {
        setLookSaving(false);
      }
    }
    setLooks((prev) => [...prev, look]);
    resetLookForm(looks.length + 1);
    showToast('Look ajouté');
  };

  const handleShippingFeeChange = async (
    code: string, field: 'fee' | 'free_shipping_threshold', value: number | null
  ) => {
    if ((field === 'fee' && value === null) || (value !== null && (!Number.isFinite(value) || value < 0))) return false;
    if (supabaseConnected) {
      const supabase = createClient();
      if (!supabase) { showToast('Connexion indisponible'); return false; }
      const { error } = await supabase
        .from('shipping_rates')
        .update({ [field]: value })
        .eq('governorate_code', code);
      if (error) { showToast(error.message); return false; }
    }
    setShippingRates((prev) =>
      prev.map((r) =>
        r.governorate_code === code
          ? { ...r, fee: field === 'fee' ? value ?? r.fee : r.fee,
              free_shipping_threshold: field === 'free_shipping_threshold' ? value : r.free_shipping_threshold }
          : r
      )
    );
    return true;
  };

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: t.admin.tabs.overview, icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'orders', label: t.admin.tabs.orders, icon: <ShoppingBag className="w-4 h-4" />, badge: orders.filter((o) => o.status === 'new').length },
    { id: 'products', label: t.admin.tabs.products, icon: <Package className="w-4 h-4" /> },
    { id: 'categories', label: t.admin.tabs.categories, icon: <FolderTree className="w-4 h-4" /> },
    { id: 'looks', label: t.admin.tabs.looks, icon: <Sparkles className="w-4 h-4" /> },
    { id: 'documents', label: 'Documents', icon: <FolderOpen className="w-4 h-4" /> },
    { id: 'shipping', label: t.admin.tabs.shipping, icon: <Truck className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-[#f4f1ea] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="lg:w-[260px] shrink-0 bg-[#263a30] text-[#f6f4e9] p-5 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between lg:block">
            <Link href="/">
              <BrandLogo size="sm" light />
            </Link>
            <select
              value={locale}
              onChange={(e) => setLocale(e.target.value as Locale)}
              className="lg:mt-4 rounded-full bg-white/10 border border-white/20 text-[#f6f4e9] px-3 py-1 text-[11px] font-bold"
            >
              <option value="fr" className="text-black">FR</option>
              <option value="ar" className="text-black">عربي</option>
              <option value="en" className="text-black">EN</option>
            </select>
          </div>

          <nav className="mt-6 flex lg:flex-col gap-1.5 overflow-x-auto pb-1">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold whitespace-nowrap transition-colors ${
                  tab === item.id
                    ? 'bg-[#f6f4e9] text-[#263a30]'
                    : 'text-[#d9dfd5] hover:bg-white/10'
                }`}
              >
                {item.icon}
                <span className="flex-1 text-start">{item.label}</span>
                {item.badge ? (
                  <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                    tab === item.id ? 'bg-[#263a30] text-white' : 'bg-[#597759] text-white'
                  }`}>
                    {item.badge}
                  </span>
                ) : null}
              </button>
            ))}
          </nav>
        </div>

        <div className="hidden lg:block pt-6 mt-6 border-t border-white/15 space-y-2.5">
          {userEmail && <p className="text-[11px] text-[#b9c6b6] truncate">{userEmail}</p>}
          <Link
            href="/"
            className="flex items-center gap-2 text-[13px] text-[#d9dfd5] hover:text-white py-1.5"
          >
            <Store className="w-4 h-4" />
            <span>{labels.store}</span>
          </Link>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex items-center gap-2 text-[13px] text-[#d9dfd5] hover:text-white py-1.5"
          >
            <LogOut className="w-4 h-4" />
            <span>{t.admin.signOut}</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 p-4 sm:p-8 overflow-x-hidden">
        {!supabaseConnected && (
          <div className="mb-6 rounded-2xl bg-[#f4ebd4] border border-[#e2d0a8] px-4 py-3 text-[12px] text-[#5c4314] flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{t.admin.demoBanner}</span>
          </div>
        )}

        <div className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="font-editorial text-[34px] sm:text-[42px] leading-none text-[#242822]">
              {navItems.find((n) => n.id === tab)?.label}
            </h1>
            <p className="text-[13px] text-[#62685e] mt-1">{t.admin.subtitle}</p>
          </div>

          {tab === 'orders' && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white px-5 py-2.5 text-[13px] font-semibold"
            >
              <Download className="w-4 h-4" />
              <span>{t.admin.exportCsv}</span>
            </button>
          )}
          {tab === 'products' && (
            <button
              type="button"
              onClick={openCreateProduct}
              className="inline-flex items-center gap-2 rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white px-5 py-2.5 text-[13px] font-semibold"
            >
              <Plus className="w-4 h-4" />
              <span>{t.admin.addProduct}</span>
            </button>
          )}
        </div>

        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] p-5">
                <div className="flex items-center justify-between text-[#62685e] text-[12px] font-semibold">
                  <span>{t.admin.kpi.totalOrders}</span>
                  <ShoppingBag className="w-4 h-4 text-[#263a30]" />
                </div>
                <p className="font-editorial text-[34px] text-[#242822] mt-2">{kpis.totalOrders}</p>
              </div>
              <div className="rounded-2xl bg-[#263a30] text-[#f6f4e9] p-5">
                <div className="flex items-center justify-between text-[#c6d2c3] text-[12px] font-semibold">
                  <span>{t.admin.kpi.deliveredSales}</span>
                  <Banknote className="w-4 h-4" />
                </div>
                <p className="font-editorial text-[30px] sm:text-[34px] mt-2">
                  {formatTND(kpis.deliveredSales)}
                </p>
              </div>
              <div className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] p-5">
                <div className="flex items-center justify-between text-[#62685e] text-[12px] font-semibold">
                  <span>{t.admin.kpi.activeProducts}</span>
                  <Package className="w-4 h-4 text-[#263a30]" />
                </div>
                <p className="font-editorial text-[34px] text-[#242822] mt-2">{kpis.activeProducts}</p>
              </div>
              <div className="rounded-2xl bg-[#faf9f6] border border-[#e2c2be] p-5">
                <div className="flex items-center justify-between text-[#7c2924] text-[12px] font-semibold">
                  <span>{t.admin.kpi.lowStockAlerts}</span>
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <p className="font-editorial text-[34px] text-[#7c2924] mt-2">
                  {kpis.lowStockVariants.length}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] p-6">
                <h2 className="font-editorial text-[24px] mb-4">{t.admin.bestSellers}</h2>
                {kpis.bestSellers.length === 0 ? (
                  <p className="text-[13px] text-[#62685e]">—</p>
                ) : (
                  <ul className="divide-y divide-[#dedbd3]">
                    {kpis.bestSellers.map((bs) => (
                      <li key={bs.name} className="py-3 flex items-center justify-between text-[13px]">
                        <span className="font-semibold text-[#242822]">{bs.name}</span>
                        <span className="text-[#62685e]">
                          {bs.qty} vendu(s) · <strong className="text-[#263a30]">{formatTND(bs.revenue)}</strong>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] p-6">
                <h2 className="font-editorial text-[24px] mb-4">{t.admin.lowStockTitle}</h2>
                <ul className="divide-y divide-[#dedbd3] max-h-[280px] overflow-y-auto">
                  {kpis.lowStockVariants.slice(0, 12).map(({ product, variant }) => (
                    <li key={variant.id} className="py-2.5 flex items-center justify-between text-[13px] gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{product.name_fr}</p>
                        <p className="text-[11px] text-[#62685e]">
                          {variant.sku} · {variant.size} / {variant.color}
                        </p>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                          variant.stock === 0
                            ? 'bg-[#f4e2e0] text-[#7c2924]'
                            : 'bg-[#f4ebd4] text-[#6d4f16]'
                        }`}
                      >
                        {variant.stock}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="rounded-2xl bg-[#e6ece4] border border-[#c5d2c1] px-5 py-3.5 text-[12px] text-[#263a30]">
              {t.admin.stockRuleNote}
            </div>
          </div>
        )}

        {/* ORDERS */}
        {tab === 'orders' && (
          <div className="space-y-4">
            {supabaseConnected && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p role="status" className={orderSyncError ? 'text-[12px] text-red-700' : 'text-[12px] text-[#62685e]'}>
                  {orderSyncError ? syncLabels.error : syncLabels.automatic}
                </p>
                <button
                  type="button"
                  onClick={() => void refreshOrders()}
                  disabled={orderSyncing}
                  className="inline-flex items-center gap-2 rounded-full border border-[#d7d5cc] bg-white px-4 py-2 text-[13px] font-semibold disabled:opacity-60"
                >
                  <RefreshCw className={`w-4 h-4 ${orderSyncing ? 'animate-spin' : ''}`} />
                  {syncLabels.refresh}
                </button>
              </div>
            )}
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#71766d] absolute top-1/2 -translate-y-1/2 start-3.5" />
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder={t.admin.searchOrder}
                  className="w-full rounded-full border border-[#d7d5cc] bg-white ps-10 pe-4 py-2 text-[13px]"
                />
              </div>
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="rounded-full border border-[#d7d5cc] bg-white px-4 py-2 text-[13px]"
              >
                <option value="all">{t.admin.allStatuses}</option>
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {STATUS_LABELS[locale][st]}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] overflow-x-auto">
              <table className="w-full text-[13px] text-start min-w-[760px]">
                <thead className="bg-[#efebe3] text-[#405747] text-[11px] uppercase tracking-[1px]">
                  <tr>
                    <th className="py-3 px-4 text-start">N°</th>
                    <th className="py-3 px-4 text-start">{labels.client}</th>
                    <th className="py-3 px-4 text-start">{labels.governorate}</th>
                    <th className="py-3 px-4 text-start">{labels.total}</th>
                    <th className="py-3 px-4 text-start">{labels.status}</th>
                    <th className="py-3 px-4 text-end">{labels.details}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#dedbd3]">
                  {filteredOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#f4f1ea]/60">
                      <td className="py-3 px-4 font-bold text-[#263a30]" dir="ltr">
                        {order.order_number}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold">{order.customer_name}</p>
                        <p className="text-[11px] text-[#62685e]" dir="ltr">{order.customer_phone}</p>
                      </td>
                      <td className="py-3 px-4">
                        {order.governorate_name}
                        <span className="block text-[11px] text-[#62685e]">{order.city}</span>
                      </td>
                      <td className="py-3 px-4 font-bold">{formatTND(order.total)}</td>
                      <td className="py-3 px-4">
                        <select
                          value={order.status}
                          onChange={(e) =>
                            handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                          }
                          className={`rounded-full border px-3 py-1 text-[11px] font-bold ${ORDER_STATUS_COLORS[order.status]}`}
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st} className="bg-white text-black">
                              {STATUS_LABELS[locale][st]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-end">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(order)}
                          className="text-[12px] font-semibold text-[#263a30] underline underline-offset-2"
                        >
                          Voir ({order.items?.length ?? 0})
                        </button>
                      </td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[#62685e]">
                        {t.admin.noOrders}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* PRODUCTS */}
        {tab === 'products' && (
          <div className="space-y-5">
            {/* Clean toolbar: Search + Category pills + Quick Stats */}
            <div className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] p-4 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search className="w-4 h-4 text-[#71766d] absolute top-1/2 -translate-y-1/2 start-3.5" />
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder={t.admin.searchProduct}
                    className="w-full rounded-full border border-[#d7d5cc] bg-white ps-10 pe-4 py-2 text-[13px]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                  <span className="rounded-full bg-[#e9efe9] text-[#263a30] px-3 py-1">
                    {products.filter((p) => p.is_active).length} actifs
                  </span>
                  <span className="rounded-full bg-[#f5eedc] text-[#6d4f16] px-3 py-1">
                    {products.filter((p) => {
                      const total = (p.variants ?? []).reduce((s, v) => s + v.stock, 0);
                      return total > 0 && total <= 5;
                    }).length} stock faible
                  </span>
                  <span className="rounded-full bg-[#f8e7e5] text-[#8f2e24] px-3 py-1">
                    {products.filter((p) =>
                      (p.variants ?? []).reduce((s, v) => s + v.stock, 0) === 0
                    ).length} rupture
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowImportModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#263a30] bg-white hover:bg-[#263a30] hover:text-white text-[#263a30] px-3.5 py-1.5 text-[12px] font-semibold transition-colors"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    <span>Importer Excel / CSV</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setProductCategoryFilter('all')}
                  className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                    productCategoryFilter === 'all'
                      ? 'bg-[#263a30] text-white'
                      : 'bg-white border border-[#d7d5cc] text-[#242822] hover:border-[#263a30]'
                  }`}
                >
                  Tous ({products.length})
                </button>
                {categories.map((cat) => {
                  const count = products.filter((p) => p.category_id === cat.id).length;
                  const active = productCategoryFilter === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setProductCategoryFilter(cat.id)}
                      className={`rounded-full px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                        active
                          ? 'bg-[#263a30] text-white'
                          : 'bg-white border border-[#d7d5cc] text-[#242822] hover:border-[#263a30]'
                      }`}
                    >
                      {cat.name_fr} ({count})
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Organized product card grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredProducts.map((p) => {
                const vars = p.variants ?? [];
                const totalStock = vars.reduce((sum, v) => sum + v.stock, 0);
                const colors = Array.from(
                  new Map(vars.filter((v) => v.color).map((v) => [v.color, v.color_hex || '#263a30'])).entries()
                );
                const sizes = Array.from(new Set(vars.map((v) => v.size).filter(Boolean)));
                const catName = categories.find((c) => c.id === p.category_id)?.name_fr ?? '';

                return (
                  <div
                    key={p.id}
                    className={`rounded-2xl bg-[#faf9f6] border overflow-hidden flex flex-col transition-all hover:shadow-[0_14px_30px_-18px_rgba(38,58,48,0.28)] ${
                      p.is_active ? 'border-[#dedbd3]' : 'border-[#d8c4c1] opacity-80'
                    }`}
                  >
                    <div className="p-4 flex gap-3.5 flex-1">
                      <img
                        src={getPrimaryImage(p)}
                        alt={p.name_fr}
                        className="w-20 h-24 rounded-xl object-cover bg-[#e9e6df] shrink-0"
                      />
                      <div className="flex-1 min-w-0 flex flex-col">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-bold text-[15px] leading-snug truncate">{p.name_fr}</h3>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                              totalStock === 0
                                ? 'bg-[#f8e7e5] text-[#8f2e24]'
                                : totalStock <= 5
                                  ? 'bg-[#f5eedc] text-[#6d4f16]'
                                  : 'bg-[#e9efe9] text-[#263a30]'
                            }`}
                          >
                            {totalStock} pcs
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 text-[11px] text-[#71766d]">
                          <span className="truncate">{catName}</span>
                          <span>·</span>
                          <span className="font-mono text-[10px]">{p.sku}</span>
                        </div>
                        <div className="mt-1.5 flex items-baseline gap-2 text-[14px]">
                          <strong className="text-[#263a30]">{formatTND(p.price)}</strong>
                          {p.compare_at_price && (
                            <span className="text-[12px] line-through text-[#8c9087]">
                              {formatTND(p.compare_at_price)}
                            </span>
                          )}
                          {!p.is_active && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#f8e7e5] text-[#8f2e24]">
                              Masqué
                            </span>
                          )}
                        </div>

                        {/* Color swatches */}
                        {colors.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                            {colors.slice(0, 6).map(([cName, cHex]) => (
                              <span
                                key={cName}
                                title={cName}
                                className="inline-flex items-center gap-1 rounded-full border border-[#dedbd3] bg-white px-2 py-0.5 text-[10px] font-medium text-[#242822]"
                              >
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-black/15"
                                  style={{ backgroundColor: cHex }}
                                />
                                {cName}
                              </span>
                            ))}
                            {colors.length > 6 && (
                              <span className="text-[10px] text-[#71766d]">+{colors.length - 6}</span>
                            )}
                          </div>
                        )}

                        {/* Sizes summary */}
                        {sizes.length > 0 && (
                          <p className="mt-1.5 text-[11px] text-[#62685e] truncate">
                            Tailles : <strong className="text-[#242822]">{sizes.join(' · ')}</strong>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-4 py-3 border-t border-[#e7e4dc] bg-[#f4f2ec]/60 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white px-3.5 py-1.5 text-[12px] font-semibold transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Modifier</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleProductActive(p)}
                        title={p.is_active ? t.admin.hide : t.admin.show}
                        aria-label={p.is_active ? t.admin.hide : t.admin.show}
                        className="p-2 rounded-full border border-[#d7d5cc] bg-white text-[#263a30] hover:border-[#263a30] transition-colors"
                      >
                        {p.is_active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p)}
                        title="Supprimer"
                        aria-label={`Supprimer ${p.name_fr}`}
                        className="p-2 rounded-full border border-[#e3c7c4] bg-white text-[#9f3126] hover:bg-[#fbeeed] transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}

              {filteredProducts.length === 0 && (
                <div className="md:col-span-2 xl:col-span-3 rounded-2xl bg-[#faf9f6] border border-dashed border-[#d7d5cc] p-10 text-center text-[13px] text-[#62685e]">
                  Aucun produit trouvé.
                </div>
              )}
            </div>
          </div>
        )}

        {/* CATEGORIES */}
        {tab === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
            <div className="space-y-3">
              {categories.map((cat) => {
                const count = products.filter((p) => p.category_id === cat.id).length;
                const isEditing = editingCatId === cat.id;
                return (
                  <div
                    key={cat.id}
                    className={`rounded-2xl bg-[#faf9f6] border p-4 flex items-center gap-4 transition-colors ${
                      isEditing ? 'border-[#263a30] ring-1 ring-[#263a30]/20' : 'border-[#dedbd3]'
                    }`}
                  >
                    <img
                      src={cat.image_url ?? '/images/products/tee.webp'}
                      alt={cat.name_fr}
                      className="w-16 h-16 rounded-xl object-cover bg-[#e9e6df]"
                    />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-[15px] truncate">{cat.name_fr}</h3>
                      <p className="text-[12px] text-[#62685e] truncate">
                        {cat.name_en} · {cat.name_ar} · slug: <code>{cat.slug}</code>
                      </p>
                    </div>
                    <span className="text-[12px] font-semibold text-[#263a30] whitespace-nowrap">
                      {count} produits
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleEditCategory(cat)}
                        title="Modifier"
                        aria-label={`Modifier ${cat.name_fr}`}
                        className="p-2 rounded-lg border border-[#d7d5cc] bg-white text-[#263a30] hover:bg-[#efede6] transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat)}
                        title={count > 0 ? 'Supprimez d’abord les produits liés' : 'Supprimer'}
                        aria-label={`Supprimer ${cat.name_fr}`}
                        className="p-2 rounded-lg border border-[#e3c7c4] bg-white text-[#9f3126] hover:bg-[#fbeeed] transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
              {categories.length === 0 && (
                <div className="rounded-2xl bg-[#faf9f6] border border-dashed border-[#d7d5cc] p-8 text-center text-[13px] text-[#62685e]">
                  Aucune catégorie pour le moment.
                </div>
              )}
            </div>

            <form
              onSubmit={handleSaveCategory}
              className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] p-5 space-y-3 h-fit"
            >
              <h3 className="font-editorial text-[24px]">
                {editingCatId ? 'Modifier la catégorie' : t.admin.addCategory}
              </h3>
              <input
                required
                placeholder="Nom (FR)"
                value={newCatFr}
                onChange={(e) => setNewCatFr(e.target.value)}
                className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
              />
              <input
                placeholder="Name (EN)"
                value={newCatEn}
                onChange={(e) => setNewCatEn(e.target.value)}
                className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
              />
              <input
                placeholder="الاسم (AR)"
                dir="rtl"
                value={newCatAr}
                onChange={(e) => setNewCatAr(e.target.value)}
                className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
              />
              <div className="space-y-2">
                <input
                  placeholder="URL image (optionnel)"
                  value={newCatImg}
                  onChange={(e) => setNewCatImg(e.target.value)}
                  className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
                />
                <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#263a30] cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{t.admin.uploadImage}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImageUpload(f, setNewCatImg);
                    }}
                  />
                </label>
                {newCatImg && (
                  <img
                    src={newCatImg}
                    alt="Aperçu catégorie"
                    className="w-16 h-16 rounded-xl object-cover border border-[#dedbd3] bg-[#e9e6df]"
                  />
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={catSaving}
                  className="flex-1 rounded-full bg-[#263a30] text-white py-2.5 text-[13px] font-semibold disabled:opacity-60"
                >
                  {catSaving ? '...' : t.admin.save}
                </button>
                {editingCatId && (
                  <button
                    type="button"
                    onClick={resetCategoryForm}
                    className="rounded-full border border-[#d3d1c7] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#263a30]"
                  >
                    Annuler
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* LOOKS */}
        {tab === 'looks' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {looks.map((look) => {
                const isEditing = editingLookId === look.id;
                const photo =
                  look.media?.find((m) => m.mode === 'photo' && m.is_primary)?.media_url ??
                  look.media?.[0]?.media_url ??
                  '/images/looks/black.webp';
                return (
                  <div
                    key={look.id}
                    className={`rounded-2xl bg-[#faf9f6] border overflow-hidden transition-colors ${
                      isEditing ? 'border-[#263a30] ring-1 ring-[#263a30]/20' : 'border-[#dedbd3]'
                    }`}
                  >
                    <div className="aspect-[4/3] bg-[#e9e6df] relative">
                      <img
                        src={photo}
                        alt={look.name_fr}
                        className="w-full h-full object-cover object-top"
                      />
                      <span className="absolute top-3 start-3 bg-[#faf9f6] rounded-full px-2.5 py-1 text-[10px] font-bold">
                        {look.code}
                      </span>
                      <div className="absolute top-3 end-3 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleEditLook(look)}
                          title="Modifier"
                          aria-label={`Modifier ${look.name_fr}`}
                          className="p-2 rounded-lg border border-[#d7d5cc] bg-[#faf9f6]/95 text-[#263a30] hover:bg-white transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteLook(look)}
                          title="Supprimer"
                          aria-label={`Supprimer ${look.name_fr}`}
                          className="p-2 rounded-lg border border-[#e3c7c4] bg-[#faf9f6]/95 text-[#9f3126] hover:bg-[#fbeeed] transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="font-editorial text-[22px]">
                        {pickLocalized(locale, look.name_fr, look.name_en, look.name_ar)}
                      </h3>
                      <p className="text-[12px] text-[#62685e] mt-1">
                        Mode: <strong>{look.render_mode}</strong> · {look.items?.length ?? 0} articles
                      </p>
                    </div>
                  </div>
                );
              })}
              {looks.length === 0 && (
                <div className="sm:col-span-2 rounded-2xl bg-[#faf9f6] border border-dashed border-[#d7d5cc] p-8 text-center text-[13px] text-[#62685e]">
                  Aucun look pour le moment.
                </div>
              )}
            </div>

            <form
              onSubmit={handleSaveLook}
              className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] p-5 space-y-3 h-fit"
            >
              <h3 className="font-editorial text-[24px]">
                {editingLookId ? 'Modifier le look' : t.admin.addLook}
              </h3>
              <input
                required
                placeholder="Code (ex. LOOK 05)"
                value={newLookCode}
                onChange={(e) => setNewLookCode(e.target.value)}
                className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
              />
              <input
                required
                placeholder={labels.lookName}
                value={newLookFr}
                onChange={(e) => setNewLookFr(e.target.value)}
                className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
              />
              <input
                placeholder="URL image"
                value={newLookImg}
                onChange={(e) => setNewLookImg(e.target.value)}
                className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
              />
              <input
                type="url"
                placeholder="URL modèle 3D (.glb / .gltf)"
                value={newLookModelUrl}
                onChange={(e) => setNewLookModelUrl(e.target.value)}
                className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
              />
              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 text-[12px] font-semibold text-[#263a30] cursor-pointer">
                  <Upload className="w-4 h-4" />
                  <span>{t.admin.uploadImage}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleImageUpload(f, setNewLookImg);
                    }}
                  />
                </label>

                {newLookImg && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] text-[#50574d]">
                      {activeHotspotProductId
                        ? `Cliquez sur la photo pour placer « ${
                            products.find((p) => p.id === activeHotspotProductId)?.name_fr ?? 'article'
                          } »`
                        : 'Cochez un article puis cliquez sur la photo pour placer le point.'}
                    </p>
                    <div
                      role="application"
                      aria-label="Placement visuel des points du look"
                      onClick={(e) => {
                        const checkedIds = Object.keys(newLookItems);
                        const targetId =
                          activeHotspotProductId && newLookItems[activeHotspotProductId]
                            ? activeHotspotProductId
                            : checkedIds[checkedIds.length - 1];
                        if (!targetId) {
                          showToast('Cochez d’abord un article ci-dessous.');
                          return;
                        }
                        const rect = e.currentTarget.getBoundingClientRect();
                        const x = Math.round(Math.min(100, Math.max(0, ((e.clientX - rect.left) / rect.width) * 100)));
                        const y = Math.round(Math.min(100, Math.max(0, ((e.clientY - rect.top) / rect.height) * 100)));
                        setNewLookItems((prev) => ({ ...prev, [targetId]: { x, y } }));
                        setActiveHotspotProductId(targetId);
                      }}
                      className="relative w-full aspect-[3/4] rounded-2xl overflow-hidden bg-[linear-gradient(180deg,#e5e1dc,#f1efeb)] border border-[#dedbd3] cursor-crosshair select-none"
                    >
                      <img
                        src={newLookImg}
                        alt="Aperçu look"
                        draggable={false}
                        className="w-full h-full object-contain object-center pointer-events-none"
                      />
                      {Object.entries(newLookItems).map(([productId, point], idx) => {
                        const prod = products.find((p) => p.id === productId);
                        const isSelected = activeHotspotProductId === productId;
                        return (
                          <button
                            key={productId}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveHotspotProductId(productId);
                            }}
                            title={prod?.name_fr ?? `Article ${idx + 1}`}
                            style={{ left: `${point.x}%`, top: `${point.y}%` }}
                            className={`absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full grid place-items-center text-[11px] font-bold border transition-transform z-10 ${
                              isSelected
                                ? 'bg-[#263a30] text-white border-white scale-115 shadow-[0_0_0_5px_rgba(38,58,48,0.28)]'
                                : 'bg-[#faf9f6] text-[#263a30] border-[#263a30] shadow-md hover:scale-110'
                            }`}
                          >
                            {idx + 1}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <fieldset className="space-y-2">
                <legend className="text-[13px] font-semibold">{labels.lookItems}</legend>
                {products.filter((p) => p.is_active).map((p) => {
                  const point = newLookItems[p.id];
                  const isPlacing = activeHotspotProductId === p.id && Boolean(point);
                  const pinIndex = Object.keys(newLookItems).indexOf(p.id);
                  return (
                    <div
                      key={p.id}
                      className={`text-[12px] rounded-xl border px-2.5 py-2 transition-colors ${
                        isPlacing ? 'border-[#263a30] bg-[#edf2ed]' : 'border-[#e4e1d9] bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="flex items-center gap-2 min-w-0 cursor-pointer flex-1">
                          <input
                            type="checkbox"
                            checked={Boolean(point)}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setNewLookItems((prev) => {
                                const next = { ...prev };
                                if (checked) next[p.id] = { x: 50, y: 50 };
                                else delete next[p.id];
                                return next;
                              });
                              if (checked) setActiveHotspotProductId(p.id);
                              else if (activeHotspotProductId === p.id) setActiveHotspotProductId(null);
                            }}
                          />
                          {pinIndex >= 0 && (
                            <span className="w-5 h-5 rounded-full bg-[#263a30] text-white text-[10px] font-bold grid place-items-center shrink-0">
                              {pinIndex + 1}
                            </span>
                          )}
                          <span className="truncate font-medium">{p.name_fr}</span>
                        </label>
                        {point && (
                          <button
                            type="button"
                            onClick={() => setActiveHotspotProductId(p.id)}
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold shrink-0 transition-colors ${
                              isPlacing
                                ? 'bg-[#263a30] text-white'
                                : 'bg-[#efede6] text-[#263a30] hover:bg-[#e1ded4]'
                            }`}
                          >
                            {isPlacing ? 'Cliquez photo' : 'Placer'}
                          </button>
                        )}
                      </div>
                      {point && (
                        <p className="text-[10px] text-[#62685e] mt-1 ps-6 tabular-nums">
                          Position : X {point.x}% · Y {point.y}%
                        </p>
                      )}
                    </div>
                  );
                })}
              </fieldset>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={lookSaving}
                  className="flex-1 rounded-full bg-[#263a30] text-white py-2.5 text-[13px] font-semibold disabled:opacity-60"
                >
                  {lookSaving ? '...' : t.admin.save}
                </button>
                {editingLookId && (
                  <button
                    type="button"
                    onClick={() => resetLookForm()}
                    className="rounded-full border border-[#d3d1c7] bg-white px-4 py-2.5 text-[13px] font-semibold text-[#263a30]"
                  >
                    Annuler
                  </button>
                )}
              </div>
            </form>
          </div>
        )}

        {/* SHIPPING */}
        {tab === 'shipping' && (
          <div className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] overflow-x-auto">
            <table className="w-full text-[13px] min-w-[600px]">
              <thead className="bg-[#efebe3] text-[#405747] text-[11px] uppercase tracking-[1px]">
                <tr>
                  <th className="py-3 px-4 text-start">{labels.governorate}</th>
                  <th className="py-3 px-4 text-start">Code</th>
                  <th className="py-3 px-4 text-start">{labels.fees}</th>
                  <th className="py-3 px-4 text-start">{labels.free}</th>
                  <th className="py-3 px-4 text-start">{labels.delay}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#dedbd3]">
                {shippingRates.map((rate) => (
                  <tr key={rate.governorate_code}>
                    <td className="py-2.5 px-4 font-semibold">
                      {rate.governorate_fr} <span className="text-[#71766d] font-normal">({rate.governorate_ar})</span>
                    </td>
                    <td className="py-2.5 px-4 text-[#62685e]">{rate.governorate_code}</td>
                    <td className="py-2.5 px-4">
                      <NumberEditor
                        step={0.5}
                        value={rate.fee}
                        label={`Frais ${rate.governorate_fr}`}
                        onSave={(value) => handleShippingFeeChange(rate.governorate_code, 'fee', value)}
                        className="w-20 rounded-lg border border-[#d3d1c7] bg-white px-2.5 py-1 font-semibold"
                      />
                    </td>
                    <td className="py-2.5 px-4">
                      <NumberEditor
                        step={10}
                        nullable
                        value={rate.free_shipping_threshold}
                        label={`Gratuit dès ${rate.governorate_fr}`}
                        onSave={(value) => handleShippingFeeChange(rate.governorate_code, 'free_shipping_threshold', value)}
                        className="w-24 rounded-lg border border-[#d3d1c7] bg-white px-2.5 py-1"
                      />
                    </td>
                    <td className="py-2.5 px-4 text-[#62685e]">
                      {rate.estimated_days_min}–{rate.estimated_days_max} j
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {/* DOCUMENTS */}
        {tab === 'documents' && (
          <AdminDocumentsPanel supabaseConnected={supabaseConnected} />
        )}
      </div>

      <AdminProductImportModal
        open={showImportModal}
        onClose={() => setShowImportModal(false)}
        categories={categories}
        existingProducts={products}
        supabaseConnected={supabaseConnected}
        onImported={(createdProducts, createdCategories) => {
          if (createdCategories.length > 0) {
            setCategories((prev) => [...prev, ...createdCategories]);
          }
          setProducts((prev) => [...createdProducts, ...prev]);
        }}
      />

      {/* Order Detail Modal */}
      {selectedOrder && (
        <div
          className="fixed inset-0 z-50 bg-[#17241b]/50 flex items-center justify-center p-4"
          onClick={() => setSelectedOrder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-[#faf9f6] p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="font-editorial text-[26px]">{selectedOrder.order_number}</h2>
                <p className="text-[12px] text-[#62685e]">
                  {selectedOrder.customer_name} · <span dir="ltr">{selectedOrder.customer_phone}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="w-8 h-8 rounded-full bg-[#e8e6df] font-bold"
              >
                ×
              </button>
            </div>
            <div className="text-[13px] rounded-xl bg-[#f4f1ea] p-3.5 space-y-1">
              <p><strong>{syncLabels.date}:</strong> {new Date(selectedOrder.created_at).toLocaleString(locale, { timeZone: 'Africa/Tunis' })}</p>
              <p><strong>{STATUS_LABELS[locale][selectedOrder.status]}</strong> · {syncLabels.payment}</p>
              <p><strong>Adresse:</strong> {selectedOrder.governorate_name}, {selectedOrder.city} — {selectedOrder.address}</p>
              {selectedOrder.note && <p><strong>Note:</strong> {selectedOrder.note}</p>}
            </div>
            <ul className="divide-y divide-[#dedbd3]">
              {(selectedOrder.items ?? []).map((it) => (
                <li key={it.id} className="py-2.5 flex justify-between text-[13px]">
                  <span>
                    <strong>{it.product_name_fr}</strong> ({it.size}/{it.color}) × {it.quantity}
                    <span className="block text-[11px] text-[#62685e]">{it.product_sku} · {formatTND(it.unit_price)}</span>
                  </span>
                  <span className="font-semibold">{formatTND(it.line_total)}</span>
                </li>
              ))}
            </ul>
            <div className="border-t border-[#dedbd3] pt-3 space-y-1 text-[14px]">
              <div className="flex justify-between"><span>Sous-total</span><span>{formatTND(selectedOrder.subtotal)}</span></div>
              <div className="flex justify-between"><span>Livraison</span><span>{formatTND(selectedOrder.shipping_fee)}</span></div>
              <div className="flex justify-between font-bold text-[#263a30] text-[16px]"><span>Total</span><span>{formatTND(selectedOrder.total)}</span></div>
            </div>
            <div className="pt-2 flex gap-2.5">
              <button
                type="button"
                onClick={() => handlePrintOrder(selectedOrder)}
                className="flex-1 inline-flex items-center justify-center gap-2 rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white py-2.5 text-[13px] font-semibold transition-colors"
              >
                <Printer className="w-4 h-4" />
                <span>Imprimer</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="rounded-full border border-[#d7d5cc] bg-white hover:bg-[#efede6] px-5 py-2.5 text-[13px] font-semibold text-[#263a30] transition-colors"
              >
                {t.nav.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Product Modal */}
      {(creatingProduct || editingProduct) && (
        <div
          className="fixed inset-0 z-50 bg-[#17241b]/50 flex items-center justify-center p-4"
          onClick={() => {
            setCreatingProduct(false);
            setEditingProduct(null);
          }}
        >
          <form
            onSubmit={(e) => {
              void handleSaveProduct(e).catch(() => {
                showToast('Enregistrement interrompu. Actualisez avant de réessayer.');
              });
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl bg-[#faf9f6] p-6 space-y-4 max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <h2 className="font-editorial text-[28px]">
              {editingProduct ? t.admin.editProduct : t.admin.addProduct}
            </h2>
            <input
              required
              placeholder="Nom (FR)"
              value={pNameFr}
              onChange={(e) => setPNameFr(e.target.value)}
              className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                placeholder="Name (EN)"
                value={pNameEn}
                onChange={(e) => setPNameEn(e.target.value)}
                className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
              />
              <input
                placeholder="الاسم (AR)"
                dir="rtl"
                value={pNameAr}
                onChange={(e) => setPNameAr(e.target.value)}
                className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                placeholder="SKU"
                value={pSku}
                onChange={(e) => setPSku(e.target.value)}
                disabled={Boolean(editingProduct)}
                className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px] disabled:opacity-60"
              />
              <select
                value={pCatId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setPCatId(nextId);
                  if (!editingProduct) {
                    const cat = categories.find((c) => c.id === nextId);
                    const label = `${cat?.slug ?? ''} ${cat?.name_fr ?? ''} ${cat?.name_en ?? ''} ${cat?.name_ar ?? ''}`;
                    const isShoes = /shoe|chaussur|sbadri|basket|sneaker|botte|أحذي|حذاء|صباط|سبادري/i.test(label);
                    const isAccessory = /accessor|sac|bag|cap|casquett|ceintur|إكسسوار|حقائب|قبعات/i.test(label);
                    if (isShoes && (pSizes === 'S,M,L,XL' || pSizes === 'TU' || !pSizes.trim())) {
                      setPSizes('38,39,40,41,42,43,44');
                    } else if (isAccessory && (pSizes === 'S,M,L,XL' || pSizes === '38,39,40,41,42,43,44' || !pSizes.trim())) {
                      setPSizes('TU');
                    } else if (!isShoes && !isAccessory && (pSizes === '38,39,40,41,42,43,44' || pSizes === 'TU' || !pSizes.trim())) {
                      setPSizes('S,M,L,XL');
                    }
                  }
                }}
                className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name_fr}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                type="number"
                step="0.5"
                min={0}
                placeholder="Prix TND"
                value={pPrice}
                onChange={(e) => setPPrice(e.target.value)}
                className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
              />
              <input
                type="number"
                step="0.5"
                min={0}
                placeholder="Ancien prix (promo)"
                value={pComparePrice}
                onChange={(e) => setPComparePrice(e.target.value)}
                className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
              />
            </div>
            {!editingProduct && (
              <>
                <div className="space-y-2">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-[#62685e] mb-1">
                        {/shoe|chaussur|sbadri|basket|sneaker|botte|أحذي|حذاء|صباط|سبادري/i.test(
                          (() => {
                            const c = categories.find((cat) => cat.id === pCatId);
                            return `${c?.slug ?? ''} ${c?.name_fr ?? ''} ${c?.name_en ?? ''} ${c?.name_ar ?? ''}`;
                          })()
                        )
                          ? 'Pointures (séparées par ,)'
                          : 'Tailles / Pointures (séparées par ,)'}
                      </label>
                      <input
                        placeholder="Ex: S,M,L,XL ou 38,39,40,41,42"
                        value={pSizes}
                        onChange={(e) => setPSizes(e.target.value)}
                        className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3 py-2 text-[12px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-[#62685e] mb-1">
                        Stock par variante
                      </label>
                      <input
                        type="number"
                        min={0}
                        placeholder="10"
                        value={pStock}
                        onChange={(e) => setPStock(e.target.value)}
                        className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3 py-2 text-[12px]"
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[
                      { label: 'S–XL', value: 'S,M,L,XL' },
                      { label: '36–41 (F)', value: '36,37,38,39,40,41' },
                      { label: '40–45 (H)', value: '40,41,42,43,44,45' },
                      { label: '36–44', value: '36,37,38,39,40,41,42,43,44' },
                      { label: 'TU', value: 'TU' },
                    ].map((preset) => {
                      const active = pSizes.trim() === preset.value;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setPSizes(preset.value)}
                          className={`rounded-full px-2.5 py-1 text-[10px] font-semibold border transition-colors ${
                            active
                              ? 'bg-[#263a30] border-[#263a30] text-white'
                              : 'bg-white border-[#d3d1c7] text-[#263a30] hover:bg-[#efede6]'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Multiple Colors */}
                <div className="rounded-2xl border border-[#dedbd3] bg-white/70 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] font-semibold text-[#263a30]">
                      Couleurs ({pColors.length})
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setPColors((prev) => [...prev, { name: '', hex: '#263a30' }])
                      }
                      className="inline-flex items-center gap-1 rounded-full border border-[#d3d1c7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#263a30] hover:bg-[#efede6]"
                    >
                      <Plus className="w-3 h-3" />
                      Ajouter couleur
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {pColors.map((col, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <input
                          type="color"
                          value={col.hex}
                          onChange={(e) =>
                            setPColors((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, hex: e.target.value } : item
                              )
                            )
                          }
                          aria-label={`Couleur hex ${idx + 1}`}
                          className="w-8 h-8 rounded-lg border border-[#d3d1c7] cursor-pointer bg-white p-0.5"
                        />
                        <input
                          placeholder="Nom couleur (ex: Noir, Blanc, Sable)"
                          value={col.name}
                          onChange={(e) =>
                            setPColors((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, name: e.target.value } : item
                              )
                            )
                          }
                          className="flex-1 rounded-xl border border-[#d3d1c7] bg-white px-3 py-1.5 text-[12px]"
                        />
                        {pColors.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setPColors((prev) => prev.filter((_, i) => i !== idx))
                            }
                            aria-label="Supprimer couleur"
                            className="p-1.5 rounded-lg border border-[#e3c7c4] text-[#9f3126] hover:bg-[#fbeeed]"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}

            {editingProduct && (
              <div className="rounded-2xl border border-[#dedbd3] bg-white/80 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-[13px] font-bold text-[#263a30]">
                      Couleurs, tailles &amp; stock ({(editingProduct.variants ?? []).length} variantes)
                    </h3>
                    <p className="text-[11px] text-[#62685e]">
                      Ajoutez une nouvelle couleur, une nouvelle taille/pointure, modifiez le stock ou supprimez une variante.
                    </p>
                  </div>
                </div>

                {/* Existing variants grouped by color */}
                {(() => {
                  const grouped = new Map<string, { hex: string; variants: ProductVariant[] }>();
                  for (const v of editingProduct.variants ?? []) {
                    const key = v.color || 'Standard';
                    if (!grouped.has(key)) {
                      grouped.set(key, { hex: v.color_hex || '#263a30', variants: [] });
                    }
                    grouped.get(key)!.variants.push(v);
                  }
                  const entries = Array.from(grouped.entries());
                  if (!entries.length) {
                    return (
                      <p className="text-[12px] text-[#62685e] italic py-2">
                        Aucune variante enregistrée pour ce produit.
                      </p>
                    );
                  }
                  return (
                    <div className="space-y-2.5">
                      {entries.map(([colorName, group]) => (
                        <div
                          key={colorName}
                          className="rounded-xl border border-[#e5e2da] bg-[#faf9f6] p-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span
                                className="w-3.5 h-3.5 rounded-full border border-black/15 shrink-0"
                                style={{ backgroundColor: group.hex }}
                              />
                              <span className="text-[12px] font-bold text-[#242822]">{colorName}</span>
                              <span className="text-[10px] text-[#71766d]">
                                {group.variants.reduce((sum, v) => sum + v.stock, 0)} en stock
                              </span>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {group.variants.map((v) => (
                              <div
                                key={v.id}
                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] bg-white ${
                                  v.stock === 0
                                    ? 'border-[#e2c2be] text-[#7c2924]'
                                    : v.stock <= v.low_stock_threshold
                                      ? 'border-[#e2d0a8] text-[#6d4f16]'
                                      : 'border-[#dedbd3]'
                                }`}
                              >
                                <span className="font-bold">{v.size}</span>
                                <NumberEditor
                                  value={v.stock}
                                  onSave={(value) => handleVariantStockChange(editingProduct.id, v.id, value ?? 0)}
                                  label={`Stock ${v.sku}`}
                                  className="w-12 rounded border border-[#d7d5cc] px-1 py-0.5 text-center font-bold text-[#242822]"
                                />
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteVariant(editingProduct.id, v)}
                                  title="Supprimer cette variante"
                                  aria-label={`Supprimer ${v.color} ${v.size}`}
                                  className="p-0.5 text-[#9f3126] hover:bg-[#fbeeed] rounded"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}

                {/* Add new color / size form */}
                <div className="rounded-xl border border-dashed border-[#bfc5b9] bg-[#f4f2ec] p-3 space-y-2.5">
                  <span className="block text-[11px] font-bold uppercase tracking-wide text-[#405747]">
                    + Ajouter couleur / taille
                  </span>

                  {/* Quick existing color chips */}
                  {Array.from(
                    new Map(
                      (editingProduct.variants ?? [])
                        .filter((v) => v.color)
                        .map((v) => [v.color, v.color_hex || '#263a30'])
                    ).entries()
                  ).length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] text-[#62685e]">Couleurs existantes :</span>
                      {Array.from(
                        new Map(
                          (editingProduct.variants ?? [])
                            .filter((v) => v.color)
                            .map((v) => [v.color, v.color_hex || '#263a30'])
                        ).entries()
                      ).map(([cName, cHex]) => (
                        <button
                          key={cName}
                          type="button"
                          onClick={() => {
                            setAddVarColorName(cName);
                            setAddVarColorHex(cHex);
                          }}
                          className="inline-flex items-center gap-1 rounded-full border border-[#d7d5cc] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#242822] hover:border-[#263a30]"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/15"
                            style={{ backgroundColor: cHex }}
                          />
                          {cName}
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-[auto_1fr_1fr_80px] gap-2 items-center">
                    <input
                      type="color"
                      value={addVarColorHex}
                      onChange={(e) => setAddVarColorHex(e.target.value)}
                      aria-label="Couleur hex nouvelle variante"
                      className="w-9 h-9 rounded-lg border border-[#d3d1c7] cursor-pointer bg-white p-0.5"
                    />
                    <input
                      placeholder="Couleur (ex: Beige, Rouge)"
                      value={addVarColorName}
                      onChange={(e) => setAddVarColorName(e.target.value)}
                      className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3 py-2 text-[12px]"
                    />
                    <input
                      placeholder="Tailles (ex: XXL ou 40,41,42)"
                      value={addVarSizes}
                      onChange={(e) => setAddVarSizes(e.target.value)}
                      className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3 py-2 text-[12px]"
                    />
                    <input
                      type="number"
                      min={0}
                      placeholder="Stock"
                      value={addVarStock}
                      onChange={(e) => setAddVarStock(e.target.value)}
                      className="w-full rounded-xl border border-[#d3d1c7] bg-white px-2.5 py-2 text-[12px] text-center"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { label: 'S–XL', value: 'S,M,L,XL' },
                        { label: '36–41', value: '36,37,38,39,40,41' },
                        { label: '40–45', value: '40,41,42,43,44,45' },
                        { label: 'TU', value: 'TU' },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => setAddVarSizes(preset.value)}
                          className="rounded-full border border-[#d3d1c7] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#263a30] hover:bg-[#efede6]"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      disabled={addVarSaving}
                      onClick={() => void handleAddVariantsToProduct()}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white px-4 py-1.5 text-[11px] font-semibold disabled:opacity-60"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{addVarSaving ? '...' : 'Ajouter variante(s)'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Multiple Images */}
            <div className="rounded-2xl border border-[#dedbd3] bg-white/70 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[12px] font-semibold text-[#263a30]">
                  Images ({pImages.filter((im) => im.url.trim()).length})
                </span>
                <div className="flex items-center gap-2">
                  <label className="inline-flex items-center gap-1.5 rounded-full bg-[#263a30] text-white px-3 py-1 text-[11px] font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>Uploader (1 ou plusieurs)</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="sr-only"
                      onChange={(e) => {
                        const files = Array.from(e.target.files ?? []);
                        e.target.value = '';
                        files.forEach((f) => {
                          void handleImageUpload(f, (uploadedUrl) => {
                            setPImages((prev) => {
                              const cleaned = prev.filter((im) => im.url.trim());
                              return [...cleaned, { url: uploadedUrl, color: '' }];
                            });
                          });
                        });
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setPImages((prev) => [...prev, { url: '', color: '' }])}
                    className="inline-flex items-center gap-1 rounded-full border border-[#d3d1c7] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#263a30] hover:bg-[#efede6]"
                  >
                    <Plus className="w-3 h-3" />
                    URL
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                {pImages.map((img, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2 rounded-xl border border-[#e5e2da] bg-white p-2"
                  >
                    {img.url.trim() ? (
                      <img
                        src={img.url}
                        alt={`Image ${idx + 1}`}
                        className="w-11 h-11 rounded-lg object-cover bg-[#e9e6df] shrink-0"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-lg bg-[#efede6] shrink-0" />
                    )}
                    <div className="flex-1 min-w-0 space-y-1">
                      <input
                        placeholder={idx === 0 ? 'URL image principale' : `URL image ${idx + 1}`}
                        value={img.url}
                        onChange={(e) =>
                          setPImages((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, url: e.target.value } : item
                            )
                          )
                        }
                        className="w-full rounded-lg border border-[#d3d1c7] px-2.5 py-1 text-[12px]"
                      />
                      <div className="flex items-center gap-2">
                        <select
                          value={img.color}
                          onChange={(e) =>
                            setPImages((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, color: e.target.value } : item
                              )
                            )
                          }
                          className="rounded-lg border border-[#d3d1c7] bg-white px-2 py-0.5 text-[11px] text-[#263a30]"
                        >
                          <option value="">Toutes les couleurs</option>
                          {(editingProduct
                            ? Array.from(
                                new Set((editingProduct.variants ?? []).map((v) => v.color).filter(Boolean))
                              )
                            : pColors.map((c) => c.name.trim()).filter(Boolean)
                          ).map((colorName) => (
                            <option key={colorName} value={colorName}>
                              {colorName}
                            </option>
                          ))}
                        </select>
                        {idx === 0 ? (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#263a30] bg-[#e9efe9] px-2 py-0.5 rounded-full">
                            Principale
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setPImages((prev) => {
                                const picked = prev[idx];
                                return [picked, ...prev.filter((_, i) => i !== idx)];
                              })
                            }
                            className="text-[10px] font-semibold text-[#263a30] underline"
                          >
                            Mettre principale
                          </button>
                        )}
                      </div>
                    </div>
                    {pImages.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Supprimer image"
                        className="p-1.5 rounded-lg border border-[#e3c7c4] text-[#9f3126] hover:bg-[#fbeeed] shrink-0"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setCreatingProduct(false);
                  setEditingProduct(null);
                }}
                className="flex-1 rounded-full border border-[#d7d5cc] py-2.5 text-[13px] font-semibold"
              >
                {t.admin.cancel}
              </button>
              <button
                type="submit"
                className="flex-1 rounded-full bg-[#263a30] text-white py-2.5 text-[13px] font-semibold"
              >
                {t.admin.save}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
