import type { Metadata } from 'next';
import type * as React from 'react';
import type { SearchParams } from '@/components/catalog/notice';
import { ResourceEditPage } from '@/components/catalog/resource-edit-page';
import { resourceBySlug } from '@/lib/catalog/resources';

type Params = Promise<{ recurso: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  return { title: resourceBySlug((await params).recurso)?.newLabel ?? 'Nuevo registro' };
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: SearchParams;
}): Promise<React.JSX.Element> {
  return (
    <ResourceEditPage
      section="configuracion"
      slug={(await params).recurso}
      searchParams={searchParams}
    />
  );
}
