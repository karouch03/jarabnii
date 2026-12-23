import { NextResponse } from 'next/server';
import path from 'path';
import fs from 'fs/promises';
import { z } from 'zod';
import { isSupabaseConfigured } from '@/lib/supabase/config';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { adminErrorResponse, requireAdmin } from '@/lib/supabase/auth-admin';
import { DEFAULT_TRYON_MODELS } from '@/lib/data/tryon-models';
import { SEED_PRODUCTS } from '@/lib/data/seed-catalog';
import { getPrimaryImage } from '@/lib/data/store-utils';

const tryOnSchema = z
  .object({
    model_slug: z.string().trim().min(1).max(64),
    product_id: z.string().trim().min(1).max(120).optional(),
    top_product_id: z.string().trim().min(1).max(120).optional().nullable(),
    bottom_product_id: z.string().trim().min(1).max(120).optional().nullable(),
    shoes_product_id: z.string().trim().min(1).max(120).optional().nullable(),
  })
  .refine(
    (d) =>
      Boolean(
        d.product_id ||
          d.top_product_id ||
          d.bottom_product_id ||
          d.shoes_product_id
      ),
    { message: 'At least one item is required' }
  );

const HF_IDM_VTON_BASE = 'https://yisol-idm-vton.hf.space';

function mimeFromPath(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.png') return 'image/png';
  if (ext === '.webp') return 'image/webp';
  return 'image/jpeg';
}

function toAbsoluteUrl(url: string, reqUrl: string): string {
  if (/^https?:\/\//i.test(url)) return url;
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const origin =
    siteUrl && siteUrl.startsWith('http')
      ? siteUrl.replace(/\/+$/, '')
      : new URL(reqUrl).origin;
  return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
}

async function readImageBytes(
  urlOrPath: string
): Promise<{ bytes: Uint8Array; mime: string; filename: string }> {
  if (/^https?:\/\//i.test(urlOrPath)) {
    const res = await fetch(urlOrPath, { cache: 'no-store' });
    if (!res.ok) throw new Error('image_fetch_failed');
    const arrayBuf = await res.arrayBuffer();
    const mime = res.headers.get('content-type') || mimeFromPath(urlOrPath);
    const filename = path.basename(new URL(urlOrPath).pathname) || 'image.jpg';
    return { bytes: new Uint8Array(arrayBuf), mime, filename };
  }

  const publicDir = path.resolve(process.cwd(), 'public');
  const relative = urlOrPath.replace(/^\/+/, '');
  const resolved = path.resolve(publicDir, relative);
  if (!resolved.startsWith(publicDir + path.sep)) {
    throw new Error('invalid_image_path');
  }
  const buf = await fs.readFile(resolved);
  return {
    bytes: new Uint8Array(buf),
    mime: mimeFromPath(resolved),
    filename: path.basename(resolved),
  };
}

async function uploadToGradio(
  img: { bytes: Uint8Array; mime: string; filename: string },
  hfToken?: string
): Promise<string> {
  const form = new FormData();
  const safeBytes = new Uint8Array(img.bytes);
  const blob = new Blob([safeBytes], { type: img.mime });
  form.append('files', blob, img.filename);

  const headers: Record<string, string> = {};
  if (hfToken) {
    headers.Authorization = `Bearer ${hfToken}`;
    headers['X-HF-Authorization'] = `Bearer ${hfToken}`;
  }

  let res = await fetch(`${HF_IDM_VTON_BASE}/gradio_api/upload`, {
    method: 'POST',
    headers,
    body: form,
  });
  if (res.status === 404) {
    res = await fetch(`${HF_IDM_VTON_BASE}/upload`, {
      method: 'POST',
      headers,
      body: form,
    });
  }
  if (!res.ok) throw new Error(`hf_upload_failed_${res.status}`);
  const uploaded = (await res.json()) as string[];
  if (!Array.isArray(uploaded) || !uploaded[0]) {
    throw new Error('hf_upload_empty');
  }
  return uploaded[0];
}

async function runFreeIdmVton(params: {
  modelImage: string;
  garmentImage: string;
  garmentDescription: string;
}): Promise<string> {
  const hfToken = process.env.HF_TOKEN?.trim() || undefined;
  const [modelBytes, garmentBytes] = await Promise.all([
    readImageBytes(params.modelImage),
    readImageBytes(params.garmentImage),
  ]);

  const [modelRemotePath, garmentRemotePath] = await Promise.all([
    uploadToGradio(modelBytes, hfToken),
    uploadToGradio(garmentBytes, hfToken),
  ]);

  const makeFileData = (remotePath: string, origName: string, mime: string) => ({
    path: remotePath,
    url: `${HF_IDM_VTON_BASE}/gradio_api/file=${remotePath}`,
    orig_name: origName,
    mime_type: mime,
    meta: { _type: 'gradio.FileData' },
  });

  const modelFile = makeFileData(modelRemotePath, modelBytes.filename, modelBytes.mime);
  const garmentFile = makeFileData(garmentRemotePath, garmentBytes.filename, garmentBytes.mime);

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (hfToken) {
    headers.Authorization = `Bearer ${hfToken}`;
    headers['X-HF-Authorization'] = `Bearer ${hfToken}`;
  }

  const requestBody = JSON.stringify({
    data: [
      { background: modelFile, layers: [], composite: null },
      garmentFile,
      params.garmentDescription || 'clothing item',
      true,
      false,
      30,
      42,
    ],
  });

  let apiPrefix = '/gradio_api';
  let startRes = await fetch(`${HF_IDM_VTON_BASE}${apiPrefix}/call/tryon`, {
    method: 'POST',
    headers,
    body: requestBody,
  });

  if (startRes.status === 404) {
    apiPrefix = '';
    startRes = await fetch(`${HF_IDM_VTON_BASE}/call/tryon`, {
      method: 'POST',
      headers,
      body: requestBody,
    });
  }

  if (startRes.status === 429) throw new Error('hf_quota_exceeded');
  if (!startRes.ok) throw new Error(`hf_start_failed_${startRes.status}`);

  const started = (await startRes.json()) as { event_id?: string };
  if (!started.event_id) throw new Error('hf_no_event_id');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 90_000);
  try {
    const sseHeaders: Record<string, string> = {};
    if (hfToken) {
      sseHeaders.Authorization = `Bearer ${hfToken}`;
      sseHeaders['X-HF-Authorization'] = `Bearer ${hfToken}`;
    }
    const sseRes = await fetch(`${HF_IDM_VTON_BASE}${apiPrefix}/call/tryon/${started.event_id}`, {
      headers: Object.keys(sseHeaders).length ? sseHeaders : undefined,
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!sseRes.ok) throw new Error(`hf_stream_failed_${sseRes.status}`);

    const text = await sseRes.text();
    if (text.includes('ZeroGPU quota') || text.includes('exceeded')) {
      throw new Error('hf_quota_exceeded');
    }

    const lines = text.split(/\r?\n/);
    let currentEvent = '';
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) continue;
      if (line.startsWith('event:')) {
        currentEvent = line.slice(6).trim().toLowerCase();
        continue;
      }
      if (!line.startsWith('data:')) continue;
      const rawData = line.slice(5).trim();

      if (currentEvent.includes('error')) {
        if (/quota|exceeded|limit|queue/i.test(rawData)) {
          throw new Error('hf_quota_exceeded');
        }
        console.error('[try-on] HF SSE error:', rawData.slice(0, 300));
        throw new Error(`hf_job_error:${rawData.slice(0, 80)}`);
      }

      if (currentEvent === 'complete' || currentEvent === 'process_completed') {
        try {
          const parsed = JSON.parse(rawData) as unknown;
          const items = Array.isArray(parsed)
            ? parsed
            : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { data?: unknown[] }).data)
              ? (parsed as { data: unknown[] }).data
              : [];
          for (const item of items) {
            if (typeof item === 'string' && /^https?:\/\//i.test(item)) return item;
            if (typeof item === 'object' && item !== null) {
              const obj = item as { url?: string; path?: string };
              if (obj.url) return obj.url;
              if (obj.path) return `${HF_IDM_VTON_BASE}${apiPrefix}/file=${obj.path}`;
            }
          }
        } catch {
          // Continue scanning stream
        }
      }
    }

    const snippet = text.replace(/\s+/g, ' ').trim().slice(0, 120);
    console.error('[try-on] HF SSE no output. Preview:', snippet);
    throw new Error(snippet ? `hf_no_output:${snippet}` : 'hf_no_output_empty');
  } finally {
    clearTimeout(timeout);
  }
}

async function runFashnTryOn(params: {
  apiKey: string;
  modelImageUrl: string;
  garmentImageUrl: string;
  category: 'tops' | 'bottoms' | 'one-pieces' | 'auto';
}): Promise<string> {
  const startRes = await fetch('https://api.fashn.ai/v1/run', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify({
      model_image: params.modelImageUrl,
      garment_image: params.garmentImageUrl,
      category: params.category,
    }),
  });

  if (!startRes.ok) throw new Error('fashn_start_failed');
  const started = (await startRes.json()) as { id?: string };
  if (!started.id) throw new Error('fashn_no_job_id');

  for (let i = 0; i < 20; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    const statusRes = await fetch(`https://api.fashn.ai/v1/status/${started.id}`, {
      headers: { Authorization: `Bearer ${params.apiKey}` },
      cache: 'no-store',
    });
    if (!statusRes.ok) continue;

    const statusData = (await statusRes.json()) as {
      status?: string;
      output?: string[];
    };
    if (statusData.status === 'completed' && statusData.output?.[0]) {
      return statusData.output[0];
    }
    if (statusData.status === 'failed') {
      throw new Error('fashn_job_failed');
    }
  }
  throw new Error('fashn_timeout');
}

async function resolveProductInfo(
  adminSupabase: ReturnType<typeof createAdminSupabaseClient>,
  productId: string
): Promise<{ imageUrl: string; description: string } | null> {
  if (adminSupabase) {
    const { data: dbProduct } = await adminSupabase
      .from('products')
      .select('id, name_fr, name_en, images:product_images(url, is_primary, sort_order)')
      .eq('id', productId)
      .eq('is_active', true)
      .maybeSingle();

    if (dbProduct) {
      const imgs = Array.isArray(dbProduct.images) ? dbProduct.images : [];
      const sorted = imgs.slice().sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
      const primary = sorted.find((i) => i.is_primary) ?? sorted[0];
      if (primary?.url) {
        return {
          imageUrl: primary.url,
          description: dbProduct.name_en || dbProduct.name_fr || 'clothing item',
        };
      }
    }
  }

  const seedProduct = SEED_PRODUCTS.find((p) => p.id === productId && p.is_active);
  if (seedProduct) {
    return {
      imageUrl: getPrimaryImage(seedProduct),
      description: seedProduct.name_en || seedProduct.name_fr || 'clothing item',
    };
  }
  return null;
}

export async function POST(req: Request) {
  try {
    // Seul un administrateur actif peut générer un look IA
    if (isSupabaseConfigured()) {
      const auth = await requireAdmin();
      if (!auth.ok) {
        return adminErrorResponse(auth);
      }
    }

    const body = await req.json();
    const parsed = tryOnSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'invalid_input' }, { status: 400 });
    }

    const { model_slug, product_id, top_product_id, bottom_product_id, shoes_product_id } =
      parsed.data;

    const topId = top_product_id || product_id || null;
    const bottomId = bottom_product_id || null;
    const shoesId = shoes_product_id || null;

    const cacheKey = `top:${topId ?? 'none'}|bottom:${bottomId ?? 'none'}`;
    const adminSupabase = isSupabaseConfigured() ? createAdminSupabaseClient() : null;

    // 1. Cache Supabase pour la combinaison complète
    if (adminSupabase) {
      const { data: cached } = await adminSupabase
        .from('tryon_cache')
        .select('result_url, provider')
        .eq('model_slug', model_slug)
        .eq('product_id', cacheKey)
        .maybeSingle();

      if (cached?.result_url) {
        return NextResponse.json({
          result_url: cached.result_url,
          cached: true,
          provider: cached.provider,
          shoes_included_in_ai: false,
          shoes_selected: Boolean(shoesId),
        });
      }
    }

    // 2. Modèle
    let modelImageUrl: string | undefined;
    if (adminSupabase) {
      const { data: dbModel } = await adminSupabase
        .from('tryon_models')
        .select('image_url')
        .eq('slug', model_slug)
        .eq('is_active', true)
        .maybeSingle();
      modelImageUrl = dbModel?.image_url;
    }
    if (!modelImageUrl) {
      modelImageUrl = DEFAULT_TRYON_MODELS.find((m) => m.slug === model_slug)?.image_url;
    }
    if (!modelImageUrl) {
      return NextResponse.json({ error: 'model_not_found' }, { status: 404 });
    }

    // 3. Construire les étapes séquentielles : Haut puis Bas
    const steps: Array<{ productId: string; category: 'tops' | 'bottoms'; label: string }> = [];
    if (topId) steps.push({ productId: topId, category: 'tops', label: 'upper body top' });
    if (bottomId) steps.push({ productId: bottomId, category: 'bottoms', label: 'lower body pants' });

    if (steps.length === 0) {
      // Seulement chaussures sélectionnées : IDM-VTON ne gère pas les chaussures
      return NextResponse.json({
        result_url: modelImageUrl,
        cached: true,
        provider: 'preview-only',
        shoes_included_in_ai: false,
        shoes_selected: Boolean(shoesId),
      });
    }

    const fashnApiKey = process.env.FASHN_API_KEY?.trim();
    const provider = fashnApiKey ? 'fashn' : 'hf-idm-vton';
    let currentImage = modelImageUrl;

    for (const step of steps) {
      const productInfo = await resolveProductInfo(adminSupabase, step.productId);
      if (!productInfo) {
        return NextResponse.json({ error: 'product_not_found' }, { status: 404 });
      }

      if (fashnApiKey) {
        currentImage = await runFashnTryOn({
          apiKey: fashnApiKey,
          modelImageUrl: toAbsoluteUrl(currentImage, req.url),
          garmentImageUrl: toAbsoluteUrl(productInfo.imageUrl, req.url),
          category: step.category,
        });
      } else {
        currentImage = await runFreeIdmVton({
          modelImage: currentImage,
          garmentImage: productInfo.imageUrl,
          garmentDescription: `${step.label}, ${productInfo.description}`,
        });
      }
    }

    // 4. Sauvegarder la tenue combinée en cache
    if (adminSupabase) {
      await adminSupabase.from('tryon_cache').upsert(
        {
          model_slug,
          product_id: cacheKey,
          garment_category: steps.length === 2 ? 'full-outfit' : steps[0].category,
          result_url: currentImage,
          provider,
        },
        { onConflict: 'model_slug,product_id' }
      );
    }

    return NextResponse.json({
      result_url: currentImage,
      cached: false,
      provider,
      shoes_included_in_ai: false,
      shoes_selected: Boolean(shoesId),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'unknown_error';
    console.error('[try-on] error:', msg);
    if (msg === 'hf_quota_exceeded') {
      return NextResponse.json({ error: 'hf_quota_exceeded' }, { status: 429 });
    }
    return NextResponse.json({ error: 'tryon_failed', reason: msg }, { status: 500 });
  }
}
