import { z } from '@li/shared';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type * as React from 'react';
import type { SearchParams } from '@/components/catalog/notice';
import { ResourceEditPage } from '@/components/catalog/resource-edit-page';
import { resourceBySlug } from '@/lib/catalog/resources';

type Params = Promise<{ recurso: string; id: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const def = resourceBySlug((await params).recurso);
  return { title: def ? `Editar ${def.singular}` : 'Catálogo' };
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}): Promise<React.JSX.Element> {
  const { recurso, id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  return (
    <ResourceEditPage section="configuracion" slug={recurso} id={id} searchParams={searchParams} />
  );
}
