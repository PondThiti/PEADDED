interface MusicDiscIconProps {
  soundId: string;
  textureUrl?: string;
  size?: number;
}

interface DiscPalette {
  rim: string;
  body: string;
  centerOuter: string;
  centerInner: string;
  broken?: boolean;
  square?: boolean;
}

const DISC_PALETTES: Record<string, DiscPalette> = {
  'record.13': { rim: '#1d1d22', body: '#2f2f38', centerOuter: '#facc15', centerInner: '#fef9c3' },
  'record.cat': { rim: '#1d1d22', body: '#2f2f38', centerOuter: '#22c55e', centerInner: '#86efac' },
  'record.blocks': { rim: '#1d1d22', body: '#2f2f38', centerOuter: '#fb923c', centerInner: '#fed7aa' },
  'record.chirp': { rim: '#1d1d22', body: '#2f2f38', centerOuter: '#dc2626', centerInner: '#fca5a5' },
  'record.far': { rim: '#1d1d22', body: '#2f2f38', centerOuter: '#84cc16', centerInner: '#d9f99d' },
  'record.mall': { rim: '#1d1d22', body: '#2f2f38', centerOuter: '#a855f7', centerInner: '#e9d5ff' },
  'record.mellohi': { rim: '#1d1d22', body: '#2f2f38', centerOuter: '#ec4899', centerInner: '#f8fafc' },
  'record.stal': { rim: '#141418', body: '#26262e', centerOuter: '#111114', centerInner: '#52525b' },
  'record.strad': { rim: '#1d1d22', body: '#2f2f38', centerOuter: '#f1f5f9', centerInner: '#ffffff' },
  'record.ward': { rim: '#1d1d22', body: '#2f2f38', centerOuter: '#0d9488', centerInner: '#4ade80' },
  'record.11': { rim: '#18181b', body: '#27272a', centerOuter: '#3f3f46', centerInner: '#09090b', broken: true },
  'record.wait': { rim: '#1d1d22', body: '#2f2f38', centerOuter: '#38bdf8', centerInner: '#bae6fd' },
  'record.pigstep': { rim: '#9a3412', body: '#ea580c', centerOuter: '#facc15', centerInner: '#fef08a' },
  'record.otherside': { rim: '#164e63', body: '#0e7490', centerOuter: '#22c55e', centerInner: '#38bdf8' },
  'record.5': { rim: '#0f172a', body: '#1e293b', centerOuter: '#06b6d4', centerInner: '#67e8f9', broken: true },
  'record.relic': { rim: '#7c2d12', body: '#b45309', centerOuter: '#5eead4', centerInner: '#ccfbf1' },
  'record.creator': { rim: '#9a3412', body: '#c2410c', centerOuter: '#2dd4bf', centerInner: '#99f6e4', square: true },
  'record.creator_music_box': { rim: '#7c2d12', body: '#b45309', centerOuter: '#fbbf24', centerInner: '#fef3c7', square: true },
  'record.precipice': { rim: '#0f766e', body: '#14b8a6', centerOuter: '#f97316', centerInner: '#fed7aa' },
  'record.tears': { rim: '#475569', body: '#cbd5e1', centerOuter: '#38bdf8', centerInner: '#ffffff' },
  'record.lava_chicken': { rim: '#7c2d12', body: '#ea580c', centerOuter: '#facc15', centerInner: '#ef4444' },
};

export function MusicDiscIcon({ soundId, textureUrl, size = 28 }: MusicDiscIconProps) {
  if (textureUrl) {
    return (
      <div
        style={{
          width: size,
          height: size,
          borderRadius: 6,
          background: 'rgba(15, 20, 30, 0.55)',
          border: '1px solid var(--border-subtle)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          padding: Math.max(2, Math.round(size * 0.08)),
        }}
      >
        <img
          src={textureUrl}
          alt={soundId}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            imageRendering: 'pixelated',
            display: 'block',
          }}
        />
      </div>
    );
  }

  const pal = DISC_PALETTES[soundId] || {
    rim: '#1d1d22',
    body: '#334155',
    centerOuter: '#3b82f6',
    centerInner: '#bfdbfe',
  };

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: 6,
        background: 'rgba(15, 20, 30, 0.55)',
        border: '1px solid var(--border-subtle)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        padding: Math.max(2, Math.round(size * 0.08)),
      }}
    >
      <svg
        viewBox="0 0 16 16"
        width="100%"
        height="100%"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        {pal.square ? (
          <>
            <rect x="2" y="2" width="12" height="12" fill={pal.rim} />
            <rect x="3" y="3" width="10" height="10" fill={pal.body} />
            <rect x="5" y="5" width="6" height="6" fill={pal.centerOuter} />
            <rect x="6" y="6" width="4" height="4" fill={pal.centerInner} />
            <rect x="7" y="7" width="2" height="2" fill="#0f172a" />
          </>
        ) : (
          <>
            <rect x="5" y="2" width="6" height="12" fill={pal.rim} />
            <rect x="3" y="3" width="10" height="10" fill={pal.rim} />
            <rect x="2" y="5" width="12" height="6" fill={pal.rim} />
            <rect x="5" y="3" width="6" height="10" fill={pal.body} />
            <rect x="3" y="5" width="10" height="6" fill={pal.body} />
            <rect x="4" y="4" width="8" height="8" fill={pal.body} />
            <rect x="6" y="5" width="4" height="6" fill={pal.centerOuter} />
            <rect x="5" y="6" width="6" height="4" fill={pal.centerOuter} />
            <rect x="6" y="6" width="4" height="4" fill={pal.centerInner} />
            <rect x="7" y="7" width="2" height="2" fill="#0f172a" />
            {pal.broken && (
              <>
                <rect x="9" y="2" width="2" height="3" fill="#0f172a" />
                <rect x="10" y="5" width="2" height="2" fill="#0f172a" />
                <rect x="4" y="10" width="2" height="3" fill="#0f172a" />
              </>
            )}
          </>
        )}
      </svg>
    </div>
  );
}
