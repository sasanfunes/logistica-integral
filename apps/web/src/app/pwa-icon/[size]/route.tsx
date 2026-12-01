import { ImageResponse } from 'next/og';

const SIZES = ['180', '192', '512'] as const;
type IconSize = (typeof SIZES)[number];

export const dynamicParams = false;

export function generateStaticParams(): { size: IconSize }[] {
  return SIZES.map((size) => ({ size }));
}

/** PNG app icons (brand mark on deep blue) for the PWA manifest and iOS home screen. */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ size: string }> },
): Promise<Response> {
  const { size } = await params;
  const px = Number(size);
  // Brand symbol at ~55 % of the icon, centred (safe zone for maskable icons).
  const mark = Math.round(px * 0.55);
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0a1c42',
      }}
    >
      <svg width={mark} height={mark} viewBox="0 0 31 31">
        <rect x="0" y="0" width="14" height="31" fill="#ffffff" />
        <rect x="0" y="21" width="27" height="10" fill="#ffffff" />
        <polygon points="5,0 31,0 31,26" fill="#ffb81c" />
      </svg>
    </div>,
    { width: px, height: px },
  );
}
