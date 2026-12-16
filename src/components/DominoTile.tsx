import React from 'react';

interface DominoTileProps {
  firstPip: number;
  secondPip: number;
  orientation?: 'vertical' | 'horizontal';
  width?: number;
  height?: number;
  faceDown?: boolean;
  playable?: boolean;
  selected?: boolean;
  dimmed?: boolean;
  highlightLatest?: boolean;
  onClick?: () => void;
  onDoubleClick?: () => void;
  ariaLabel?: string;
  className?: string;
}

const PIP_COORDS: Record<number, Array<[number, number]>> = {
  0: [],
  1: [[50, 50]],
  2: [
    [26, 26],
    [74, 74],
  ],
  3: [
    [26, 26],
    [50, 50],
    [74, 74],
  ],
  4: [
    [26, 26],
    [74, 26],
    [26, 74],
    [74, 74],
  ],
  5: [
    [26, 26],
    [74, 26],
    [50, 50],
    [26, 74],
    [74, 74],
  ],
  6: [
    [26, 24],
    [74, 24],
    [26, 50],
    [74, 50],
    [26, 76],
    [74, 76],
  ],
};

function PipFace({
  pip,
  offsetX,
  offsetY,
}: {
  pip: number;
  offsetX: number;
  offsetY: number;
}) {
  const coords = PIP_COORDS[pip] ?? [];
  return (
    <g transform={`translate(${offsetX}, ${offsetY})`}>
      {coords.map(([cx, cy], idx) => (
        <g key={idx}>
          {/* Subtle recessed shadow rim */}
          <circle cx={cx} cy={cy + 1.2} r={9.6} fill="rgba(255,255,255,0.65)" />
          <circle cx={cx} cy={cy} r={9.4} fill="#181310" />
          <circle cx={cx - 1.5} cy={cy - 1.5} r={2.2} fill="rgba(255,255,255,0.16)" />
        </g>
      ))}
    </g>
  );
}

export const DominoTile: React.FC<DominoTileProps> = ({
  firstPip,
  secondPip,
  orientation = 'vertical',
  width,
  height,
  faceDown = false,
  playable = false,
  selected = false,
  dimmed = false,
  highlightLatest = false,
  onClick,
  onDoubleClick,
  ariaLabel,
  className = '',
}) => {
  const isHoriz = orientation === 'horizontal';
  const w = width ?? (isHoriz ? 84 : 48);
  const h = height ?? (isHoriz ? 48 : 84);
  const vbW = isHoriz ? 200 : 100;
  const vbH = isHoriz ? 100 : 200;

  const interactive = Boolean(onClick);
  const Tag = interactive ? 'button' : 'div';

  const stateClasses = [
    'relative select-none transition-transform duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400',
    interactive ? 'cursor-pointer' : '',
    playable && !selected ? 'hover:-translate-y-2' : '',
    selected ? '-translate-y-3.5 scale-[1.04]' : '',
    dimmed ? 'opacity-45 grayscale-[18%]' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Tag
      type={interactive ? 'button' : undefined}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      aria-label={ariaLabel ?? (faceDown ? 'Hidden domino tile' : `Domino ${firstPip} and ${secondPip}`)}
      className={stateClasses}
      style={{ width: `${w}px`, height: `${h}px` }}
    >
      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        width={w}
        height={h}
        className="block overflow-visible drop-shadow-[0_4px_6px_rgba(0,0,0,0.55)]"
      >
        <defs>
          <linearGradient id={`ivory-${vbW}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFDF8" />
            <stop offset="55%" stopColor="#F5EEE0" />
            <stop offset="100%" stopColor="#E6D9C2" />
          </linearGradient>
          <linearGradient id={`bone-back-${vbW}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#EDE2CC" />
            <stop offset="100%" stopColor="#D4C2A3" />
          </linearGradient>
          <radialGradient id="brass-pin" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#FCE79C" />
            <stop offset="55%" stopColor="#C89B3C" />
            <stop offset="100%" stopColor="#7C5918" />
          </radialGradient>
        </defs>

        {/* Tile 3D thickness edge */}
        <rect
          x={1}
          y={4}
          width={vbW - 2}
          height={vbH - 2}
          rx={14}
          fill="#B6A384"
        />

        {/* Main tile body */}
        <rect
          x={1}
          y={1}
          width={vbW - 2}
          height={vbH - 5}
          rx={14}
          fill={faceDown ? `url(#bone-back-${vbW})` : `url(#ivory-${vbW})`}
          stroke={
            selected
              ? '#F59E0B'
              : highlightLatest
              ? '#EAB308'
              : playable
              ? 'rgba(245,158,11,0.75)'
              : '#9C8A6D'
          }
          strokeWidth={selected ? 5.5 : highlightLatest ? 4 : playable ? 3.5 : 2}
        />

        {/* Subtle inner bevel highlight */}
        <rect
          x={4.5}
          y={4.5}
          width={vbW - 9}
          height={vbH - 12}
          rx={11}
          fill="none"
          stroke="rgba(255,255,255,0.6)"
          strokeWidth={1.5}
        />

        {faceDown ? (
          <g>
            {/* Classic carved Jamaican bone back diamond ornament */}
            <rect
              x={14}
              y={14}
              width={vbW - 28}
              height={vbH - 32}
              rx={8}
              fill="none"
              stroke="rgba(120,90,50,0.35)"
              strokeWidth={2}
            />
            <circle
              cx={vbW / 2}
              cy={(vbH - 4) / 2}
              r={12}
              fill="none"
              stroke="rgba(120,90,50,0.4)"
              strokeWidth={2}
            />
            <circle cx={vbW / 2} cy={(vbH - 4) / 2} r={4} fill="rgba(120,90,50,0.45)" />
          </g>
        ) : (
          <g>
            {/* Center divider groove */}
            {isHoriz ? (
              <line
                x1={100}
                y1={14}
                x2={100}
                y2={84}
                stroke="#2A221B"
                strokeWidth={3.2}
                strokeLinecap="round"
              />
            ) : (
              <line
                x1={14}
                y1={98}
                x2={86}
                y2={98}
                stroke="#2A221B"
                strokeWidth={3.2}
                strokeLinecap="round"
              />
            )}

            {/* Authentic Jamaican brass center spinner rivet */}
            <circle
              cx={isHoriz ? 100 : 50}
              cy={isHoriz ? 49 : 98}
              r={6.8}
              fill="url(#brass-pin)"
              stroke="#5A3F0F"
              strokeWidth={1.2}
            />

            {/* Pips */}
            {isHoriz ? (
              <>
                <PipFace pip={firstPip} offsetX={0} offsetY={-1} />
                <PipFace pip={secondPip} offsetX={100} offsetY={-1} />
              </>
            ) : (
              <>
                <PipFace pip={firstPip} offsetX={0} offsetY={-2} />
                <PipFace pip={secondPip} offsetX={0} offsetY={98} />
              </>
            )}
          </g>
        )}
      </svg>
    </Tag>
  );
};
