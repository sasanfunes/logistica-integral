import type * as React from 'react';
import { AuthFrame } from '@/components/auth/auth-frame';

export default function AccessLayout({
  children,
}: {
  children: React.ReactNode;
}): React.JSX.Element {
  return <AuthFrame>{children}</AuthFrame>;
}
