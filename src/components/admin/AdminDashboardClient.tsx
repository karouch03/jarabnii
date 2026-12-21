'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  Banknote,
  Download,
  Eye,
  EyeOff,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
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

type AdminTab = 'overview' | 'products' | 'categories' | 'looks' | 'orders' | 'shipping';

const LOCAL_ORDERS_KEY = 'jarbnii_demo_orders_v1';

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

  // Form states for creating/editing product
  const [pNameFr, setPNameFr] = useState('');
  const [pNameEn, setPNameEn] = useState('');
  const [pNameAr, setPNameAr] = useState('');
  const [pSku, setPSku] = useState('');
  const [pPrice, setPPrice] = useState('');
  const [pComparePrice, setPComparePrice] = useState('');
  const [pCatId, setPCatId] = useState(categories[0]?.id ?? 'cat-clothes');
  const [pImgUrl, setPImgUrl] = useState('/images/products/tee.webp');
  const [pSizes, setPSizes] = useState('S,M,L,XL');
  const [pColor, setPColor] = useState('Noir');
  const [pStock, setPStock] = useState('10');

  // Form state for new category
  const [newCatFr, setNewCatFr] = useState('');
  const [newCatEn, setNewCatEn] = useState('');
  const [newCatAr, setNewCatAr] = useState('');

  // Form state for new look
  const [newLookCode, setNewLookCode] = useState('LOOK 05');
  const [newLookFr, setNewLookFr] = useState('');
  const [newLookImg, setNewLookImg] = useState('/images/looks/black.webp');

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
      .filter((o) => o.status !== 'cancelled' && o.status !== 'returned')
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
    if (!q) return products;
    return products.filter((p) =>
      `${p.name_fr} ${p.name_en} ${p.name_ar} ${p.sku}`.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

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

      // Mise à jour locale + règle de rétablissement/déduction de stock
      setOrders((prev) =>
        prev.map((o) => {
          if (o.id !== orderId) return o;
          let stockDeducted = o.stock_deducted;
          if ((nextStatus === 'cancelled' || nextStatus === 'returned') && o.stock_deducted) {
            stockDeducted = false;
            // Rétablir le stock localement
            setProducts((ps) =>
              ps.map((p) => ({
                ...p,
                variants: (p.variants ?? []).map((v) => {
                  const match = (o.items ?? []).find((it) => it.variant_id === v.id);
                  return match ? { ...v, stock: v.stock + match.quantity } : v;
                }),
              }))
            );
          } else if (
            ['confirmed', 'preparing', 'shipped', 'delivered'].includes(nextStatus) &&
            !o.stock_deducted
          ) {
            stockDeducted = true;
            setProducts((ps) =>
              ps.map((p) => ({
                ...p,
                variants: (p.variants ?? []).map((v) => {
                  const match = (o.items ?? []).find((it) => it.variant_id === v.id);
                  return match ? { ...v, stock: Math.max(0, v.stock - match.quantity) } : v;
                }),
              }))
            );
          }
          const updated = { ...o, status: nextStatus, stock_deducted: stockDeducted };
          if (selectedOrder?.id === orderId) setSelectedOrder(updated);
          return updated;
        })
      );
      showToast(`Statut : ${STATUS_LABELS[locale][nextStatus]}`);
    } catch {
      showToast('Erreur réseau');
    }
  };

  const handleToggleProductActive = async (product: Product) => {
    const nextActive = !product.is_active;
    if (supabaseConnected) {
      const supabase = createClient();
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
    const clamped = Math.max(0, Math.floor(newStock));
    if (supabaseConnected) {
      const supabase = createClient();
      if (supabase) {
        const { error } = await supabase
          .from('product_variants')
          .update({ stock: clamped })
          .eq('id', variantId);
        if (error) {
          showToast(error.message);
          return;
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
    setPImgUrl('/images/products/tee.webp');
    setPSizes('S,M,L,XL');
    setPColor('Noir');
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
    setPImgUrl(getPrimaryImage(p));
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(pPrice);
    const compareNum = pComparePrice ? Number(pComparePrice) : null;
    if (!pNameFr.trim() || Number.isNaN(priceNum) || priceNum < 0) return;

    if (editingProduct) {
      const updated: Product = {
        ...editingProduct,
        name_fr: pNameFr.trim(),
        name_en: pNameEn.trim() || pNameFr.trim(),
        name_ar: pNameAr.trim() || pNameFr.trim(),
        price: priceNum,
        compare_at_price: compareNum,
        category_id: pCatId,
        category: categories.find((c) => c.id === pCatId),
        images: editingProduct.images?.length
          ? editingProduct.images.map((im, i) => (i === 0 ? { ...im, url: pImgUrl } : im))
          : [],
      };
      if (supabaseConnected) {
        const supabase = createClient();
        await supabase
          ?.from('products')
          .update({
            name_fr: updated.name_fr,
            name_en: updated.name_en,
            name_ar: updated.name_ar,
            price: updated.price,
            compare_at_price: updated.compare_at_price,
            category_id: updated.category_id,
          })
          .eq('id', editingProduct.id);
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
      const stockNum = Math.max(0, Number(pStock) || 0);
      const now = new Date().toISOString();
      const created: Product = {
        id,
        sku: pSku.trim() || `JRB-${Date.now()}`,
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
        images: [
          {
            id: `img-${id}-1`,
            product_id: id,
            url: pImgUrl,
            alt_fr: pNameFr,
            alt_en: pNameEn,
            alt_ar: pNameAr,
            color: pColor,
            sort_order: 1,
            is_primary: true,
            created_at: now,
          },
        ],
        variants: sizeList.map((sz) => ({
          id: `var-${id}-${sz}`,
          product_id: id,
          sku: `${pSku}-${sz}`,
          size: sz,
          color: pColor || 'Noir',
          color_hex: '#263a30',
          stock: stockNum,
          low_stock_threshold: 3,
          price_override: null,
          is_active: true,
          created_at: now,
          updated_at: now,
        })),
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
          await supabase.from('product_images').insert({
            product_id: inserted.id,
            url: pImgUrl,
            is_primary: true,
            sort_order: 1,
          });
          await supabase.from('product_variants').insert(
            (created.variants ?? []).map((v) => ({
              product_id: inserted.id,
              sku: v.sku,
              size: v.size,
              color: v.color,
              color_hex: v.color_hex,
              stock: v.stock,
            }))
          );
        }
      }

      setProducts((prev) => [created, ...prev]);
      setCreatingProduct(false);
      showToast('Produit ajouté');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatFr.trim()) return;
    const now = new Date().toISOString();
    const cat: Category = {
      id: `cat-${Date.now()}`,
      slug: slugify(newCatFr),
      name_fr: newCatFr.trim(),
      name_en: newCatEn.trim() || newCatFr.trim(),
      name_ar: newCatAr.trim() || newCatFr.trim(),
      description_fr: '',
      description_en: '',
      description_ar: '',
      image_url: '/images/products/tee.webp',
      sort_order: categories.length + 1,
      is_active: true,
      created_at: now,
      updated_at: now,
    };
    if (supabaseConnected) {
      const supabase = createClient();
      const { data, error } = await (supabase?.from('categories').insert({
        slug: cat.slug,
        name_fr: cat.name_fr,
        name_en: cat.name_en,
        name_ar: cat.name_ar,
        sort_order: cat.sort_order,
      }).select().single() ?? Promise.resolve({ data: null, error: null }));
      if (error) {
        showToast(error.message);
        return;
      }
      if (data) cat.id = data.id;
    }
    setCategories((prev) => [...prev, cat]);
    setNewCatFr('');
    setNewCatEn('');
    setNewCatAr('');
    showToast('Catégorie ajoutée');
  };

  const handleAddLook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLookFr.trim()) return;
    const now = new Date().toISOString();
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
    setLooks((prev) => [...prev, look]);
    setNewLookFr('');
    setNewLookCode(`LOOK 0${looks.length + 2}`);
    showToast('Look ajouté');
  };

  const handleShippingFeeChange = async (code: string, fee: number, threshold: number) => {
    const cleanFee = Math.max(0, fee);
    const cleanThr = Math.max(0, threshold);
    if (supabaseConnected) {
      const supabase = createClient();
      await supabase
        ?.from('shipping_rates')
        .update({ fee: cleanFee, free_shipping_threshold: cleanThr })
        .eq('governorate_code', code);
    }
    setShippingRates((prev) =>
      prev.map((r) =>
        r.governorate_code === code
          ? { ...r, fee: cleanFee, free_shipping_threshold: cleanThr }
          : r
      )
    );
  };

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'overview', label: t.admin.tabs.overview, icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'orders', label: t.admin.tabs.orders, icon: <ShoppingBag className="w-4 h-4" />, badge: orders.filter((o) => o.status === 'new').length },
    { id: 'products', label: t.admin.tabs.products, icon: <Package className="w-4 h-4" /> },
    { id: 'categories', label: t.admin.tabs.categories, icon: <FolderTree className="w-4 h-4" /> },
    { id: 'looks', label: t.admin.tabs.looks, icon: <Sparkles className="w-4 h-4" /> },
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
            <span>Voir la boutique</span>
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
                    <th className="py-3 px-4 text-start">Client</th>
                    <th className="py-3 px-4 text-start">Gouvernorat</th>
                    <th className="py-3 px-4 text-start">Total</th>
                    <th className="py-3 px-4 text-start">Statut</th>
                    <th className="py-3 px-4 text-end">Détails</th>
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
          <div className="space-y-4">
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-[#71766d] absolute top-1/2 -translate-y-1/2 start-3.5" />
              <input
                type="search"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder={t.admin.searchProduct}
                className="w-full rounded-full border border-[#d7d5cc] bg-white ps-10 pe-4 py-2 text-[13px]"
              />
            </div>

            <div className="space-y-3">
              {filteredProducts.map((p) => (
                <div
                  key={p.id}
                  className={`rounded-2xl bg-[#faf9f6] border p-4 ${
                    p.is_active ? 'border-[#dedbd3]' : 'border-[#d8c4c1] opacity-75'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                    <img
                      src={getPrimaryImage(p)}
                      alt={p.name_fr}
                      className="w-16 h-20 rounded-xl object-cover bg-[#e9e6df] shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-[15px] truncate">{p.name_fr}</h3>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#efebe3] text-[#405747]">
                          {p.sku}
                        </span>
                      </div>
                      <p className="text-[12px] text-[#62685e] mt-0.5">
                        {p.name_en} · {p.name_ar}
                      </p>
                      <div className="mt-1 flex items-center gap-3 text-[13px]">
                        <strong className="text-[#263a30]">{formatTND(p.price)}</strong>
                        {p.compare_at_price && (
                          <span className="line-through text-[#8c9087]">{formatTND(p.compare_at_price)}</span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="rounded-full border border-[#d7d5cc] px-3.5 py-1.5 text-[12px] font-semibold hover:border-[#263a30]"
                      >
                        Modifier
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleProductActive(p)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#d7d5cc] px-3.5 py-1.5 text-[12px] font-semibold hover:border-[#263a30]"
                      >
                        {p.is_active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        <span>{p.is_active ? t.admin.hide : t.admin.show}</span>
                      </button>
                    </div>
                  </div>

                  {/* Variant stock quick editor */}
                  {(p.variants ?? []).length > 0 && (
                    <div className="mt-3 pt-3 border-t border-[#dedbd3] flex flex-wrap gap-2">
                      {(p.variants ?? []).map((v) => (
                        <div
                          key={v.id}
                          className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-[11px] bg-white ${
                            v.stock === 0
                              ? 'border-[#e2c2be] text-[#7c2924]'
                              : v.stock <= v.low_stock_threshold
                                ? 'border-[#e2d0a8] text-[#6d4f16]'
                                : 'border-[#dedbd3]'
                          }`}
                        >
                          <span className="font-bold">{v.size}</span>
                          <span className="text-[#71766d]">{v.color}</span>
                          <input
                            type="number"
                            min={0}
                            value={v.stock}
                            onChange={(e) =>
                              handleVariantStockChange(p.id, v.id, Number(e.target.value))
                            }
                            aria-label={`Stock ${v.sku}`}
                            className="w-12 rounded border border-[#d7d5cc] px-1.5 py-0.5 text-center font-bold text-[#242822]"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CATEGORIES */}
        {tab === 'categories' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
            <div className="space-y-3">
              {categories.map((cat) => (
                <div
                  key={cat.id}
                  className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] p-4 flex items-center gap-4"
                >
                  <img
                    src={cat.image_url ?? '/images/products/tee.webp'}
                    alt={cat.name_fr}
                    className="w-16 h-16 rounded-xl object-cover bg-[#e9e6df]"
                  />
                  <div className="flex-1">
                    <h3 className="font-bold text-[15px]">{cat.name_fr}</h3>
                    <p className="text-[12px] text-[#62685e]">
                      {cat.name_en} · {cat.name_ar} · slug: <code>{cat.slug}</code>
                    </p>
                  </div>
                  <span className="text-[12px] font-semibold text-[#263a30]">
                    {products.filter((p) => p.category_id === cat.id).length} produits
                  </span>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddCategory}
              className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] p-5 space-y-3 h-fit"
            >
              <h3 className="font-editorial text-[24px]">{t.admin.addCategory}</h3>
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
              <button
                type="submit"
                className="w-full rounded-full bg-[#263a30] text-white py-2.5 text-[13px] font-semibold"
              >
                {t.admin.save}
              </button>
            </form>
          </div>
        )}

        {/* LOOKS */}
        {tab === 'looks' && (
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {looks.map((look) => (
                <div
                  key={look.id}
                  className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] overflow-hidden"
                >
                  <div className="aspect-[4/3] bg-[#e9e6df] relative">
                    <img
                      src={look.media?.[0]?.media_url ?? '/images/looks/black.webp'}
                      alt={look.name_fr}
                      className="w-full h-full object-cover object-top"
                    />
                    <span className="absolute top-3 start-3 bg-[#faf9f6] rounded-full px-2.5 py-1 text-[10px] font-bold">
                      {look.code}
                    </span>
                  </div>
                  <div className="p-4">
                    <h3 className="font-editorial text-[22px]">{pickLocalized(locale, look.name_fr, look.name_en, look.name_ar)}</h3>
                    <p className="text-[12px] text-[#62685e] mt-1">
                      Mode: <strong>{look.render_mode}</strong> · {look.items?.length ?? 0} articles
                    </p>
                  </div>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleAddLook}
              className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] p-5 space-y-3 h-fit"
            >
              <h3 className="font-editorial text-[24px]">{t.admin.addLook}</h3>
              <input
                required
                placeholder="Code (ex. LOOK 05)"
                value={newLookCode}
                onChange={(e) => setNewLookCode(e.target.value)}
                className="w-full rounded-xl border border-[#d3d1c7] bg-white px-3.5 py-2.5 text-[13px]"
              />
              <input
                required
                placeholder="Nom du look"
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
              <button
                type="submit"
                className="w-full rounded-full bg-[#263a30] text-white py-2.5 text-[13px] font-semibold"
              >
                {t.admin.save}
              </button>
            </form>
          </div>
        )}

        {/* SHIPPING */}
        {tab === 'shipping' && (
          <div className="rounded-2xl bg-[#faf9f6] border border-[#dedbd3] overflow-x-auto">
            <table className="w-full text-[13px] min-w-[600px]">
              <thead className="bg-[#efebe3] text-[#405747] text-[11px] uppercase tracking-[1px]">
                <tr>
                  <th className="py-3 px-4 text-start">Gouvernorat</th>
                  <th className="py-3 px-4 text-start">Code</th>
                  <th className="py-3 px-4 text-start">Frais (TND)</th>
                  <th className="py-3 px-4 text-start">Gratuit dès (TND)</th>
                  <th className="py-3 px-4 text-start">Délai (jours)</th>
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
                      <input
                        type="number"
                        step="0.5"
                        min={0}
                        value={rate.fee}
                        onChange={(e) =>
                          handleShippingFeeChange(
                            rate.governorate_code,
                            Number(e.target.value),
                            rate.free_shipping_threshold ?? 0
                          )
                        }
                        className="w-20 rounded-lg border border-[#d3d1c7] bg-white px-2.5 py-1 font-semibold"
                      />
                    </td>
                    <td className="py-2.5 px-4">
                      <input
                        type="number"
                        step="10"
                        min={0}
                        value={rate.free_shipping_threshold ?? 0}
                        onChange={(e) =>
                          handleShippingFeeChange(
                            rate.governorate_code,
                            rate.fee,
                            Number(e.target.value)
                          )
                        }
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
      </div>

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
              <p><strong>Adresse:</strong> {selectedOrder.governorate_name}, {selectedOrder.city} — {selectedOrder.address}</p>
              {selectedOrder.note && <p><strong>Note:</strong> {selectedOrder.note}</p>}
            </div>
            <ul className="divide-y divide-[#dedbd3]">
              {(selectedOrder.items ?? []).map((it) => (
                <li key={it.id} className="py-2.5 flex justify-between text-[13px]">
                  <span>
                    <strong>{it.product_name_fr}</strong> ({it.size}/{it.color}) × {it.quantity}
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
            onSubmit={handleSaveProduct}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl bg-[#faf9f6] p-6 space-y-3.5 max-h-[90vh] overflow-y-auto shadow-2xl"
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
                onChange={(e) => setPCatId(e.target.value)}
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
              <div className="grid grid-cols-3 gap-2">
                <input
                  placeholder="Tailles (S,M,L)"
                  value={pSizes}
                  onChange={(e) => setPSizes(e.target.value)}
                  className="rounded-xl border border-[#d3d1c7] bg-white px-3 py-2 text-[12px]"
                />
                <input
                  placeholder="Couleur"
                  value={pColor}
                  onChange={(e) => setPColor(e.target.value)}
                  className="rounded-xl border border-[#d3d1c7] bg-white px-3 py-2 text-[12px]"
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Stock"
                  value={pStock}
                  onChange={(e) => setPStock(e.target.value)}
                  className="rounded-xl border border-[#d3d1c7] bg-white px-3 py-2 text-[12px]"
                />
              </div>
            )}
            <div className="space-y-1.5">
              <input
                placeholder="URL image"
                value={pImgUrl}
                onChange={(e) => setPImgUrl(e.target.value)}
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
                    if (f) handleImageUpload(f, setPImgUrl);
                  }}
                />
              </label>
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
