'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Lock } from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useLanguage } from '@/contexts/LanguageContext';
import { createClient } from '@/lib/supabase/client';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export default function AdminLoginPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const configured = isSupabaseConfigured();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const supabase = createClient();
    if (!supabase) {
      router.push('/admin?demo=1');
      return;
    }

    setLoading(true);
    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    setLoading(false);

    if (authError) {
      setError(authError.message);
      return;
    }
    router.push('/admin');
    router.refresh();
  };

  return (
    <div className="min-h-screen bg-[#efebe3] flex flex-col items-center justify-center px-4 py-12">
      <Link
        href="/"
        className="mb-8 inline-flex items-center gap-2 text-[13px] font-semibold text-[#405747] hover:text-[#263a30]"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Jarbnii</span>
      </Link>

      <div className="w-full max-w-[440px] rounded-3xl bg-[#faf9f6] border border-[#dedbd3] p-8 shadow-[0_20px_60px_rgba(38,58,48,0.08)] space-y-6">
        <div className="flex flex-col items-center text-center">
          <BrandLogo size="md" />
          <div className="mt-5 w-10 h-10 rounded-full bg-[#e6ece4] text-[#263a30] grid place-items-center">
            <Lock className="w-4 h-4" />
          </div>
          <h1 className="font-editorial text-[30px] text-[#242822] mt-3">
            {t.admin.loginTitle}
          </h1>
          <p className="text-[13px] text-[#62685e] mt-1">{t.admin.loginSubtitle}</p>
        </div>

        {!configured && (
          <div className="rounded-2xl bg-[#f4ebd4] border border-[#e2d0a8] p-4 text-[12px] text-[#5c4314] leading-relaxed">
            {t.admin.demoBanner}
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-[#f4e2e0] border border-[#e2c2be] text-[#7c2924] px-4 py-3 text-[13px]">
            {error}
          </div>
        )}

        <form onSubmit={handleSignIn} className="space-y-4">
          <label className="block space-y-1.5 text-[13px] font-semibold">
            <span>{t.admin.email}</span>
            <input
              type="email"
              required={configured}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@jarbnii.tn"
              dir="ltr"
              className="w-full rounded-xl border border-[#d3d1c7] bg-white px-4 py-3 text-[14px] font-normal"
            />
          </label>
          <label className="block space-y-1.5 text-[13px] font-semibold">
            <span>{t.admin.password}</span>
            <input
              type="password"
              required={configured}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              dir="ltr"
              className="w-full rounded-xl border border-[#d3d1c7] bg-white px-4 py-3 text-[14px] font-normal"
            />
          </label>

          {configured ? (
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-full bg-[#263a30] hover:bg-[#3b5544] disabled:opacity-60 text-white py-3.5 text-[14px] font-semibold transition-colors"
            >
              {loading ? '…' : t.admin.signIn}
            </button>
          ) : (
            <Link
              href="/admin"
              className="w-full inline-flex items-center justify-center rounded-full bg-[#263a30] hover:bg-[#3b5544] text-white py-3.5 text-[14px] font-semibold transition-colors"
            >
              {t.admin.enterDemo}
            </Link>
          )}
        </form>
      </div>
    </div>
  );
}
