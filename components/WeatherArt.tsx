import React from 'react';

export type WeatherKind = 'heatwave' | 'hot' | 'rain' | 'humid' | 'mild';

const Cloud: React.FC<{ y?: number; fill?: string }> = ({ y = 0, fill = '#DCEBF2' }) => (
  <path transform={`translate(0 ${y})`} d="M15 37a8 8 0 0 1 .6-16A11 11 0 0 1 36.5 18 9.5 9.5 0 0 1 36 37H15Z" fill={fill} stroke="#7FA6B8" strokeWidth="1.5" />
);

const Sun: React.FC<{ cx: number; cy: number; r: number; fill: string }> = ({ cx, cy, r, fill }) => (
  <>
    <circle cx={cx} cy={cy} r={r + 5} fill={fill} opacity={0.28} />
    <circle cx={cx} cy={cy} r={r} fill={fill} />
  </>
);

/** Small weather pictures, drawn in Peave's colours. */
export const WeatherArt: React.FC<{ kind: WeatherKind; className?: string }> = ({ kind, className }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true" strokeLinecap="round" strokeLinejoin="round" fill="none">
    {(kind === 'heatwave' || kind === 'hot') && (
      <>
        <Sun cx={24} cy={kind === 'heatwave' ? 18 : 24} r={9} fill={kind === 'heatwave' ? '#F0562B' : '#FFB23F'} />
        {kind === 'heatwave' && (
          <g stroke="#F2961B" strokeWidth="2.5">
            <path d="M9 37c3-3 5 3 8 0s5 3 8 0 5 3 8 0 4 2 6 0" />
            <path d="M14 43c3-3 5 3 8 0s5 3 8 0" opacity={0.6} />
          </g>
        )}
      </>
    )}
    {kind === 'rain' && (
      <>
        <Cloud y={-7} />
        <g stroke="#2E9BD0" strokeWidth="2.5"><path d="M17 36l-2 5M25 36l-2 5M33 36l-2 5" /></g>
      </>
    )}
    {kind === 'humid' && (
      <>
        <Cloud y={-6} fill="#D5EFE8" />
        <g stroke="#3FA590" strokeWidth="2.5"><path d="M12 37h16M33 37h3M16 42.500h20" /></g>
      </>
    )}
    {kind === 'mild' && (
      <>
        <Sun cx={31} cy={18} r={8} fill="#FFC861" />
        <Cloud y={3} fill="#F1F8F3" />
      </>
    )}
  </svg>
);
