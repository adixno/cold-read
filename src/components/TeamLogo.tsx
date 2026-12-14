import type { TeamBrand } from '../types';

const PATHS: Record<TeamBrand['shape'], string> = {
  shield: 'M20 2 L36 8 V22 C36 31 28 37 20 40 C12 37 4 31 4 22 V8 Z',
  hex: 'M20 2 L35 11 V29 L20 38 L5 29 V11 Z',
  circle: 'M20 3 A17 17 0 1 1 19.99 3 Z',
  diamond: 'M20 2 L38 20 L20 38 L2 20 Z',
  square: 'M5 5 H35 V35 H5 Z',
};

/** Fabricated crest: a coloured shape with the team tag. Not a real team logo. */
export function TeamLogo({ brand, size = 28, title }: { brand: TeamBrand; size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" role="img" aria-label={title ?? `${brand.tag} crest`} className="logo-svg">
      <path d={PATHS[brand.shape]} fill={brand.color} stroke="#fff" strokeWidth="1.5" />
      {size >= 24 && <text x="20" y="24" textAnchor="middle" fontSize="12" fontWeight="800" fill="#fff" fontFamily="system-ui, sans-serif">{brand.tag.replace(/^D/, '')}</text>} {/* under 24 px the tag would be ~6 px tall: unreadable, so the shape alone */}
    </svg>
  );
}
