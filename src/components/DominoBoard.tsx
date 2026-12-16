import React, { useEffect, useMemo, useRef, useState } from 'react';
import { computeBoardLayout } from '../game/boardLayout';
import type { BoardEnd, PlacedTile, TableEmote } from '../shared/dominoTypes';
import { DominoTile } from './DominoTile';

const TABLE_WOOD_TEXTURE = '/src/assets/images/table_mahogany_wood_1797380899412.jpg';

interface DominoBoardProps {
  board: PlacedTile[];
  anchorIndex: number;
  leftEnd: number | null;
  rightEnd: number | null;
  isMyTurn: boolean;
  mustPlayDoubleSix: boolean;
  roundNumber: number;
  selectedTileId: string | null;
  playableEndsForSelected: BoardEnd[];
  slamShakeKey: number;
  activeShout: TableEmote | null;
  onSelectEnd: (end: BoardEnd) => void;
}

export const DominoBoard: React.FC<DominoBoardProps> = ({
  board,
  anchorIndex,
  leftEnd,
  rightEnd,
  isMyTurn,
  mustPlayDoubleSix,
  roundNumber,
  selectedTileId,
  playableEndsForSelected,
  slamShakeKey,
  activeShout,
  onSelectEnd,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [size, setSize] = useState({ width: 960, height: 520 });
  const [shaking, setShaking] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          setSize({ width, height });
        }
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (slamShakeKey === 0) return;
    setShaking(true);
    const t = setTimeout(() => setShaking(false), 240);
    return () => clearTimeout(t);
  }, [slamShakeKey]);

  const layout = useMemo(
    () => computeBoardLayout(board, anchorIndex, leftEnd, rightEnd),
    [board, anchorIndex, leftEnd, rightEnd]
  );

  const scale = useMemo(() => {
    const padX = 48;
    const padY = 48;
    const availW = Math.max(240, size.width - padX);
    const availH = Math.max(180, size.height - padY);
    const sx = availW / layout.bounds.width;
    const sy = availH / layout.bounds.height;
    return Math.min(1.18, Math.max(0.42, Math.min(sx, sy)));
  }, [size, layout.bounds]);

  const centerOffsetX = -(layout.bounds.minX + layout.bounds.maxX) / 2;
  const centerOffsetY = -(layout.bounds.minY + layout.bounds.maxY) / 2;

  const showLeftTarget =
    isMyTurn && selectedTileId !== null && playableEndsForSelected.includes('left');
  const showRightTarget =
    isMyTurn && selectedTileId !== null && playableEndsForSelected.includes('right');

  return (
    <div
      ref={containerRef}
      className={`relative w-full h-full overflow-hidden rounded-2xl border border-amber-200/15 bg-[#2B1A11] shadow-[inset_0_0_60px_rgba(0,0,0,0.75)] ${
        shaking ? 'animate-table-slam' : ''
      }`}
    >
      {/* Seasoned Mahogany Tabletop Photo Surface */}
      <img
        src={TABLE_WOOD_TEXTURE}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-[1.28] opacity-90 select-none"
      />
      {/* Warm overhead verandah vignette for crisp ivory contrast */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,215,150,0.06)_0%,rgba(24,14,8,0.45)_68%,rgba(12,7,4,0.82)_100%)]"
      />
      {/* Subtle inlaid brass border trim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-3 rounded-xl border border-amber-300/12"
      />

      {/* Empty table prompt before first pose */}
      {board.length === 0 && (
        <div className="absolute inset-0 flex items-center justify-center p-6 pointer-events-none">
          <div className="text-center max-w-sm">
            <p className="font-display text-lg font-semibold tracking-tight text-amber-100/90">
              {isMyTurn
                ? mustPlayDoubleSix
                  ? 'Your Pose — Play Double-Six [6|6]'
                  : `Your Pose — Lead Round ${roundNumber}`
                : 'Waiting for Opening Pose'}
            </p>
            <p className="mt-1 text-xs text-amber-100/65">
              {isMyTurn
                ? 'Select a highlighted bone from your rack below to slam it onto the wood.'
                : 'The opening player is choosing a bone to start the chain.'}
            </p>
          </div>
        </div>
      )}

      {/* Open-ends HUD corner reference (quiet unboxed text) */}
      {board.length > 0 && leftEnd !== null && rightEnd !== null && (
        <div className="pointer-events-none absolute top-4 left-5 z-10 flex items-center gap-2.5 text-xs font-medium text-amber-100/80">
          <span>Open Ends</span>
          <span aria-hidden="true" className="text-amber-300/40">·</span>
          <span className="font-mono tabular-nums text-amber-300 font-semibold">
            Left {leftEnd}
          </span>
          <span aria-hidden="true" className="text-amber-300/40">/</span>
          <span className="font-mono tabular-nums text-amber-300 font-semibold">
            Right {rightEnd}
          </span>
        </div>
      )}

      {/* Floating Jamaican Table Call / Shout */}
      {activeShout && (
        <div
          key={activeShout.id}
          className="pointer-events-none absolute top-14 left-1/2 z-30 animate-shout-float"
        >
          <div className="rounded-lg bg-[#1A120D]/92 border border-amber-400/45 px-4 py-2 shadow-xl backdrop-blur-sm text-center">
            <div className="text-[11px] font-medium text-amber-300/85">
              {activeShout.playerName}
            </div>
            <div className="font-display text-base font-bold tracking-tight text-amber-50 whitespace-nowrap">
              {activeShout.text}
            </div>
          </div>
        </div>
      )}

      {/* Scaled & Centered Domino Chain Canvas */}
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{
          transform: `scale(${scale})`,
          transformOrigin: 'center center',
          transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div
          className="relative"
          style={{
            transform: `translate3d(${centerOffsetX}px, ${centerOffsetY}px, 0)`,
            transition: 'transform 220ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          {layout.tiles.map((pt) => (
            <div
              key={pt.tile.id}
              className="absolute"
              style={{
                left: `${pt.x - pt.width / 2}px`,
                top: `${pt.y - pt.height / 2}px`,
                width: `${pt.width}px`,
                height: `${pt.height}px`,
              }}
            >
              {/* Wood impact shockwave on hard slams */}
              {pt.isLatest && pt.tile.slamIntensity === 'slam' && (
                <div
                  key={`ripple-${pt.tile.id}-${pt.tile.order}`}
                  className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 rounded-full border-2 border-amber-300/75 animate-impact-ripple"
                />
              )}
              <div className={pt.isLatest ? 'animate-tile-slam' : ''}>
                <DominoTile
                  firstPip={pt.firstPip}
                  secondPip={pt.secondPip}
                  orientation={pt.orientation}
                  width={pt.width}
                  height={pt.height}
                  highlightLatest={pt.isLatest}
                />
              </div>
            </div>
          ))}

          {/* Interactive Left End Drop Target */}
          {layout.leftSlot && showLeftTarget && (
            <button
              type="button"
              onClick={() => onSelectEnd('left')}
              style={{
                left: `${layout.leftSlot.x - 38}px`,
                top: `${layout.leftSlot.y - 26}px`,
                width: '76px',
                height: '52px',
              }}
              className="absolute z-20 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-amber-300 bg-amber-500/25 text-amber-100 shadow-[0_0_24px_rgba(245,158,11,0.45)] backdrop-blur-[2px] transition-transform duration-150 hover:scale-105 hover:bg-amber-500/40 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
              aria-label={`Play tile on left open end matching ${layout.leftSlot.pip}`}
            >
              <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
                Left End
              </span>
              <span className="mt-1 font-mono text-sm font-bold leading-none tabular-nums">
                Match {layout.leftSlot.pip}
              </span>
            </button>
          )}

          {/* Interactive Right End Drop Target */}
          {layout.rightSlot && showRightTarget && (
            <button
              type="button"
              onClick={() => onSelectEnd('right')}
              style={{
                left: `${layout.rightSlot.x - 38}px`,
                top: `${layout.rightSlot.y - 26}px`,
                width: '76px',
                height: '52px',
              }}
              className="absolute z-20 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-amber-300 bg-amber-500/25 text-amber-100 shadow-[0_0_24px_rgba(245,158,11,0.45)] backdrop-blur-[2px] transition-transform duration-150 hover:scale-105 hover:bg-amber-500/40 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
              aria-label={`Play tile on right open end matching ${layout.rightSlot.pip}`}
            >
              <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
                Right End
              </span>
              <span className="mt-1 font-mono text-sm font-bold leading-none tabular-nums">
                Match {layout.rightSlot.pip}
              </span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
