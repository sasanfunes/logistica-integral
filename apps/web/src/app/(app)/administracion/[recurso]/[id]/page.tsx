import { z } from '@li/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type * as React from 'react';
import type { SearchParams } from '@/components/catalog/notice';
import { ResourceDetailPage } from '@/components/catalog/resource-detail-page';
import { resourceBySlug } from '@/lib/catalog/resources';

type Params = Promise<{ recurso: string; id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const def = resourceBySlug((await params).recurso);
  if (!def) return { title: 'Catálogo' };
  return { title: def.singular.charAt(0).toUpperCase() + def.singular.slice(1) };
}

/** Record sheet: what a list row opens. */
export default async function Page({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}): Promise<React.JSX.Element> {
  const { recurso, id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return <ResourceDetailPage slug={recurso} id={id} searchParams={searchParams} />;
}
