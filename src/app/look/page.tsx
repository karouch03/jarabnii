import React from 'react';
import { getLooks } from '@/lib/data/catalog-service';
import { LookStudio } from '@/components/look/LookStudio';

export const dynamic = 'force-dynamic';

export default async function LookPage() {
  const looks = await getLooks(false);
  return <LookStudio looks={looks} />;
}
