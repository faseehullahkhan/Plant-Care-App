import React from 'react';

// Draws a potted plant that looks like the user's own kind of plant.
// "thirst" (0 = happy, 1 = very thirsty) bends the leaves down and fades them; when it drops back
// to 0 the leaves spring up again (the movement is in index.css: .pp-part).

type Kind = 'vine' | 'broad' | 'aloe' | 'snake' | 'cactus' | 'palm' | 'flower' | 'herb';

const KINDS: [RegExp, Kind][] = [
  [/snake|sansev|mother.in.law|zz |zamio/i, 'snake'],
  [/cact|opuntia|prickly/i, 'cactus'],
  [/aloe|agave|succulent|echeveria|haworthia|jade|kalanchoe|sedum/i, 'aloe'],
  [/palm|fern|areca|dracaena|spider|bamboo|yucca|cycas|lemongrass/i, 'palm'],
  [/rose|jasmin|mot(ia|iya)|chameli|bougain|hibiscus|gurhal|marigold|genda|petunia|periwinkle|sadabahar|lily|orchid|lavender|chrysanth|sunflower|dahlia|geranium|flower|ixora|plumeria|champa/i, 'flower'],
  [/mint|podina|basil|tulsi|niazbo|coriander|dhania|curry|parsley|rosemary|thyme|chil|mirch|tomato|lemon|spinach|palak|methi/i, 'herb'],
  [/money|pothos|epipremnum|philodendron|ivy|syngonium|hoya|vine|creeper/i, 'vine'],
];

export const plantKind = (name: string): Kind => KINDS.find(([re]) => re.test(name))?.[1] ?? 'broad';

const hash = (s: string) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

// Glazed and clay pots, like the ones sold by the roadside
const POTS = [['#C9653F', '#A94F2D'], ['#2F7F8C', '#21626D'], ['#E3A33B', '#BF8325'], ['#F1EDE2', '#D3CCBA'], ['#7A5C93', '#5F4574']];
const BLOOMS = ['#E84A7A', '#FF8A3D', '#F7F3FF', '#D9418F', '#F5C32C'];

/** One leaf or stem, growing from the soil at (0,0) and leaning by `angle` degrees. */
const Part: React.FC<{ angle: number; bend?: number; thirst: number; children: React.ReactNode }> =
  ({ angle, bend = 42, thirst, children }) => {
    const side = angle === 0 ? 0.35 : Math.sign(angle);
    return <g className="pp-part" style={{ transform: `rotate(${angle + side * bend * thirst}deg)` }}>{children}</g>;
  };

const heart = (x: number, y: number, s: number, r: number, fill: string, key?: React.Key) => (
  <g key={key} transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>
    <path d="M0 0C-9-3-13-12-9-19-6-23-1-21 0-18 1-21 6-23 9-19 13-12 9-3 0 0Z" fill={fill} transform="rotate(180) translate(0 20)" />
    <path d="M0-19V-3" stroke="#fff" strokeOpacity=".35" strokeWidth="1.2" transform="rotate(180) translate(0 20)" />
  </g>
);

const foliage = (kind: Kind, t: number, bloom: string): React.ReactNode => {
  const G = ['#1E9E57', '#2FB567', '#178A4A', '#58C46F'];
  switch (kind) {
    case 'snake':
      return [-24, 20, -11, 9, 0].map((a, i) => (
        <Part key={a} angle={a} bend={24} thirst={t}>
          <path d={`M-5 0C-7-${22 + i * 4}-3-${44 + i * 4} 0-${54 + i * 5} 3-${44 + i * 4} 7-${22 + i * 4} 5 0Z`} fill={G[i % 3]} stroke="#CFE57A" strokeWidth="1.4" />
          <path d={`M-3-14l6 3M-3-27l6 3M-2-40l4 2`} stroke="#0F5631" strokeOpacity=".45" strokeWidth="1.6" />
        </Part>
      ));
    case 'aloe':
      return [-68, 68, -44, 44, -20, 20, 0].map((a, i) => (
        <Part key={a} angle={a} bend={26} thirst={t}>
          <path d={`M-6 0C-6-14-3-30 0-${38 + (i > 3 ? 8 : 0)} 3-30 6-14 6 0Z`} fill={G[(i >> 1) % 4]} />
          <path d="M-1-10h.01M1-19h.01M-1-27h.01" stroke="#E6F9B8" strokeWidth="2" strokeLinecap="round" />
        </Part>
      ));
    case 'cactus':
      return (
        <g className="pp-part" style={{ transform: `rotate(${t * 9}deg) scale(${1 - t * 0.12}, ${1 - t * 0.08})` }}>
          <path d="M-13-24h-5a5 5 0 0 1-5-5v-9M13-32h5a5 5 0 0 0 5-5v-8" stroke="#178A4A" strokeWidth="9" strokeLinecap="round" fill="none" />
          <rect x="-13" y="-58" width="26" height="62" rx="13" fill="#1E9E57" />
          <path d="M-5-50V0M5-50V0" stroke="#0F5631" strokeOpacity=".4" strokeWidth="1.5" strokeDasharray="1 6" strokeLinecap="round" />
          {t < 0.3 && <path d="M0-57c-6-1-8-6-6-10 3 0 5 1 6 4 1-3 3-4 6-4 2 4 0 9-6 10Z" fill={bloom} />}
        </g>
      );
    case 'palm':
      return [-62, 62, -36, 36, -12, 14].map((a, i) => (
        <Part key={a} angle={a} thirst={t}>
          <path d={`M0 0Q${a > 0 ? 3 : -3}-30 ${a > 0 ? 10 : -10}-56`} stroke={G[i % 3]} strokeWidth="2.5" fill="none" strokeLinecap="round" />
          {[16, 24, 32, 40, 48].map(y => {
            const x = (a > 0 ? 1 : -1) * (y * y) / 320;
            return <path key={y} d={`M${x}-${y}l-10-7M${x}-${y}l10-7`} stroke={G[i % 4]} strokeWidth="4" strokeLinecap="round" />;
          })}
        </Part>
      ));
    case 'flower':
      return [-34, 32, -8, 14].map((a, i) => (
        <Part key={a} angle={a} thirst={t}>
          <path d={`M0 0V-${38 + i * 6}`} stroke="#178A4A" strokeWidth="2.5" />
          <path d="M0-14C-10-15-14-22-14-28-6-28 0-23 0-14ZM0-22c9-1 13-7 13-13-8 0-13 5-13 13Z" fill={G[i % 4]} />
          <g transform={`translate(0 -${42 + i * 6})`} fill={bloom}>
            {[0, 72, 144, 216, 288].map(r => <ellipse key={r} cx="0" cy="-6" rx="4.6" ry="6.5" transform={`rotate(${r})`} />)}
            <circle r="3.4" fill="#FFD27A" />
          </g>
        </Part>
      ));
    case 'herb':
      return [-40, 38, -20, 18, 0].map((a, i) => (
        <Part key={a} angle={a} thirst={t}>
          <path d="M0 0V-44" stroke="#178A4A" strokeWidth="2.2" />
          {[12, 24, 36].map((y, j) => (
            <path key={y} d={`M0-${y}c-8 1-12-3-13-9 7-1 12 2 13 9ZM0-${y}c8 1 12-3 13-9-7-1-12 2-13 9Z`} fill={G[(i + j) % 4]} />
          ))}
          <path d="M0-42c-5-4-5-9 0-14 5 5 5 10 0 14Z" fill="#58C46F" />
        </Part>
      ));
    case 'vine':
      return (
        <>
          {[-58, 56, -28, 26, 0].map((a, i) => (
            <Part key={a} angle={a} thirst={t}>
              <path d={`M0 0V-${30 + i * 5}`} stroke="#178A4A" strokeWidth="2.2" />
              {heart(0, -(28 + i * 5), 0.95, 0, G[i % 4])}
            </Part>
          ))}
          {/* the strand that trails over the pot */}
          <path d="M14 2C30 2 31 16 28 34" stroke="#178A4A" strokeWidth="2.2" fill="none" />
          {heart(28, 18, 0.5, -70, G[3], 'a')}{heart(28, 32, 0.6, 175, G[1], 'b')}
        </>
      );
    default:
      return [-52, 50, -24, 24, 0].map((a, i) => (
        <Part key={a} angle={a} thirst={t}>
          <path d={`M0 0V-${22 + i * 6}`} stroke="#178A4A" strokeWidth="2.6" />
          <path transform={`translate(0 -${18 + i * 6})`} d="M0 0C-13-7-14-22 0-34 14-22 13-7 0 0Z" fill={G[i % 4]} />
          <path transform={`translate(0 -${18 + i * 6})`} d="M0-2V-28M0-10l-6-5M0-10l6-5M0-18l-5-4M0-18l5-4" stroke="#fff" strokeOpacity=".3" strokeWidth="1.2" fill="none" />
        </Part>
      ));
  }
};

interface PlantIllustrationProps {
  id: string;         // keeps the same pot colour for the same plant
  name: string;
  thirst?: number;
  pouring?: boolean;  // just watered: drops fall and the plant bounces
  className?: string;
}

export const PlantIllustration: React.FC<PlantIllustrationProps> = ({ id, name, thirst = 0, pouring, className }) => {
  const h = hash(id);
  const [pot, rim] = POTS[h % POTS.length];
  return (
    <svg viewBox="0 0 120 132" className={className} aria-hidden="true">
      <g className={pouring ? 'pp-bounce' : undefined}>
        <g className="pp-leaves" style={{ filter: thirst > 0 ? `sepia(${thirst * 0.65}) saturate(${1 - thirst * 0.3})` : 'none' }} transform="translate(60 92)">
          <g className="pp-sway" style={{ animationDelay: `-${h % 5}s` }}>{foliage(plantKind(name), thirst, BLOOMS[(h >> 3) % BLOOMS.length])}</g>
        </g>
        <path d="M37 96h46l-5 30a5 5 0 0 1-5 4H47a5 5 0 0 1-5-4l-5-30Z" fill={pot} />
        <path d="M72 96h11l-5 30a5 5 0 0 1-5 4h-6l5-34Z" fill={rim} opacity=".55" />
        <rect x="33" y="88" width="54" height="11" rx="4" fill={rim} />
      </g>
      {pouring && (
        <g fill="#4DB8E8">
          {[40, 52, 64, 76, 58].map((x, i) => (
            <path key={x} className="pp-drop" style={{ animationDelay: `${i * 0.13}s` }} d={`M${x} 6c3 4 5 7 5 10a5 5 0 0 1-10 0c0-3 2-6 5-10Z`} />
          ))}
        </g>
      )}
    </svg>
  );
};
