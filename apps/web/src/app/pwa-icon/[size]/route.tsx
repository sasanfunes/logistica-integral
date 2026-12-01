import { ImageResponse } from 'next/og';

const SIZES = ['180', '192', '512'] as const;
type IconSize = (typeof SIZES)[number];

export const dynamicParams = false;

export function generateStaticParams(): { size: IconSize }[] {
  return SIZES.map((size) => ({ size }));
}

/** PNG app icons for the PWA manifest and iOS home screen, rendered at build time. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ size: string }> },
): Promise<Response> {
  const { size } = await params;
  const px = Number(size);
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#1e3a8a',
        color: '#ffffff',
        fontSize: px * 0.42,
        fontWeight: 700,
      }}
    >
      LI
    </div>,
    { width: px, height: px },
  );
}
