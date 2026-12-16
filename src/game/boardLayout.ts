import type { PlacedTile } from '../shared/dominoTypes';

export const TILE_LONG = 84;
export const TILE_SHORT = 42;
export const TILE_GAP = 2;

export type CardinalDir = 'E' | 'W' | 'N' | 'S';

export interface PositionedTile {
  tile: PlacedTile;
  x: number; // Center X
  y: number; // Center Y
  width: number;
  height: number;
  orientation: 'horizontal' | 'vertical';
  firstPip: number; // Left half if horizontal, Top half if vertical
  secondPip: number; // Right half if horizontal, Bottom half if vertical
  isLatest: boolean;
}

export interface OpenSlotPosition {
  end: 'left' | 'right';
  pip: number;
  x: number;
  y: number;
  orientation: 'horizontal' | 'vertical';
}

export interface BoardLayoutResult {
  tiles: PositionedTile[];
  leftSlot: OpenSlotPosition | null;
  rightSlot: OpenSlotPosition | null;
  bounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    width: number;
    height: number;
  };
}

interface ArmCursor {
  edgeX: number;
  edgeY: number;
  dir: CardinalDir;
  legSteps: number; // Counts tiles placed along a vertical turn leg
  turnDir: 'N' | 'S'; // Right arm spirals S, Left arm spirals N
  nextHorizDir: 'E' | 'W';
}

const HORIZ_LIMIT = 305;

function placeNextAlongArm(
  cursor: ArmCursor,
  inPip: number,
  outPip: number,
  isDouble: boolean,
  tile: PlacedTile,
  isLatest: boolean
): { placed: PositionedTile; nextCursor: ArmCursor } {
  let { dir, edgeX, edgeY, legSteps, turnDir, nextHorizDir } = cursor;

  // Check if we should turn vertically when traveling horizontally past the board edge
  if ((dir === 'E' && edgeX >= HORIZ_LIMIT) || (dir === 'W' && edgeX <= -HORIZ_LIMIT)) {
    // Shift start edge slightly back so vertical tile connects cleanly to the outer half of previous tile
    const shiftBack = TILE_SHORT / 2;
    const anchorX = dir === 'E' ? edgeX - shiftBack : edgeX + shiftBack;
    const anchorY = turnDir === 'S' ? edgeY + TILE_SHORT / 2 : edgeY - TILE_SHORT / 2;
    nextHorizDir = dir === 'E' ? 'W' : 'E';
    dir = turnDir;
    edgeX = anchorX;
    edgeY = anchorY;
    legSteps = 0;
  } else if ((dir === 'S' || dir === 'N') && legSteps >= 2) {
    // Complete the vertical leg and head back horizontally across the table
    const shiftBack = TILE_SHORT / 2;
    const anchorY = dir === 'S' ? edgeY - shiftBack : edgeY + shiftBack;
    const anchorX = nextHorizDir === 'E' ? edgeX + TILE_SHORT / 2 : edgeX - TILE_SHORT / 2;
    dir = nextHorizDir;
    edgeX = anchorX;
    edgeY = anchorY;
    legSteps = 0;
  }

  const isHorizontalTravel = dir === 'E' || dir === 'W';
  // Doubles lie perpendicular to straight horizontal/vertical travel unless on a vertical turn corner
  const placePerpendicular = isDouble && isHorizontalTravel;
  const orientation: 'horizontal' | 'vertical' = placePerpendicular
    ? 'vertical'
    : isHorizontalTravel
    ? 'horizontal'
    : 'vertical';

  const width = orientation === 'horizontal' ? TILE_LONG : TILE_SHORT;
  const height = orientation === 'horizontal' ? TILE_SHORT : TILE_LONG;

  let cx = edgeX;
  let cy = edgeY;
  let nextEdgeX = edgeX;
  let nextEdgeY = edgeY;

  if (dir === 'E') {
    cx = edgeX + TILE_GAP + width / 2;
    cy = edgeY;
    nextEdgeX = cx + width / 2;
    nextEdgeY = cy;
  } else if (dir === 'W') {
    cx = edgeX - TILE_GAP - width / 2;
    cy = edgeY;
    nextEdgeX = cx - width / 2;
    nextEdgeY = cy;
  } else if (dir === 'S') {
    cx = edgeX;
    cy = edgeY + TILE_GAP + height / 2;
    nextEdgeX = cx;
    nextEdgeY = cy + height / 2;
  } else {
    cx = edgeX;
    cy = edgeY - TILE_GAP - height / 2;
    nextEdgeX = cx;
    nextEdgeY = cy - height / 2;
  }

  let firstPip = inPip;
  let secondPip = outPip;
  if (isDouble) {
    firstPip = tile.a;
    secondPip = tile.b;
  } else if (dir === 'E') {
    firstPip = inPip;
    secondPip = outPip;
  } else if (dir === 'W') {
    firstPip = outPip;
    secondPip = inPip;
  } else if (dir === 'S') {
    firstPip = inPip;
    secondPip = outPip;
  } else {
    // N: top half is outPip, bottom half is inPip
    firstPip = outPip;
    secondPip = inPip;
  }

  const placed: PositionedTile = {
    tile,
    x: cx,
    y: cy,
    width,
    height,
    orientation,
    firstPip,
    secondPip,
    isLatest,
  };

  return {
    placed,
    nextCursor: {
      edgeX: nextEdgeX,
      edgeY: nextEdgeY,
      dir,
      legSteps: dir === 'N' || dir === 'S' ? legSteps + 1 : 0,
      turnDir,
      nextHorizDir,
    },
  };
}

function computeSlotFromCursor(
  cursor: ArmCursor,
  end: 'left' | 'right',
  pip: number
): OpenSlotPosition {
  let { dir, edgeX, edgeY, legSteps, turnDir, nextHorizDir } = cursor;
  if ((dir === 'E' && edgeX >= HORIZ_LIMIT) || (dir === 'W' && edgeX <= -HORIZ_LIMIT)) {
    const shiftBack = TILE_SHORT / 2;
    edgeX = dir === 'E' ? edgeX - shiftBack : edgeX + shiftBack;
    edgeY = turnDir === 'S' ? edgeY + TILE_SHORT / 2 : edgeY - TILE_SHORT / 2;
    dir = turnDir;
  } else if ((dir === 'S' || dir === 'N') && legSteps >= 2) {
    const shiftBack = TILE_SHORT / 2;
    edgeY = dir === 'S' ? edgeY - shiftBack : edgeY + shiftBack;
    edgeX = nextHorizDir === 'E' ? edgeX + TILE_SHORT / 2 : edgeX - TILE_SHORT / 2;
    dir = nextHorizDir;
  }

  const orientation: 'horizontal' | 'vertical' =
    dir === 'E' || dir === 'W' ? 'horizontal' : 'vertical';
  const offset = 36;
  const x =
    dir === 'E' ? edgeX + offset : dir === 'W' ? edgeX - offset : edgeX;
  const y =
    dir === 'S' ? edgeY + offset : dir === 'N' ? edgeY - offset : edgeY;

  return { end, pip, x, y, orientation };
}

export function computeBoardLayout(
  board: PlacedTile[],
  anchorIndex: number,
  leftEnd: number | null,
  rightEnd: number | null
): BoardLayoutResult {
  if (board.length === 0) {
    return {
      tiles: [],
      leftSlot: null,
      rightSlot: null,
      bounds: { minX: -220, maxX: 220, minY: -130, maxY: 130, width: 440, height: 260 },
    };
  }

  const latestOrder = board.reduce((max, t) => Math.max(max, t.order), -1);
  const safeAnchor = Math.max(0, Math.min(anchorIndex, board.length - 1));
  const anchorTile = board[safeAnchor];

  const anchorOrientation: 'horizontal' | 'vertical' = anchorTile.isDouble
    ? 'vertical'
    : 'horizontal';
  const anchorW = anchorOrientation === 'horizontal' ? TILE_LONG : TILE_SHORT;
  const anchorH = anchorOrientation === 'horizontal' ? TILE_SHORT : TILE_LONG;

  const positioned: PositionedTile[] = [
    {
      tile: anchorTile,
      x: 0,
      y: 0,
      width: anchorW,
      height: anchorH,
      orientation: anchorOrientation,
      firstPip: anchorTile.leftPip,
      secondPip: anchorTile.rightPip,
      isLatest: anchorTile.order === latestOrder,
    },
  ];

  // Right arm (index safeAnchor + 1 -> board.length - 1)
  let rightCursor: ArmCursor = {
    edgeX: anchorW / 2,
    edgeY: 0,
    dir: 'E',
    legSteps: 0,
    turnDir: 'S',
    nextHorizDir: 'W',
  };

  for (let i = safeAnchor + 1; i < board.length; i++) {
    const t = board[i];
    const { placed, nextCursor } = placeNextAlongArm(
      rightCursor,
      t.leftPip,
      t.rightPip,
      t.isDouble,
      t,
      t.order === latestOrder
    );
    positioned.push(placed);
    rightCursor = nextCursor;
  }

  // Left arm (index safeAnchor - 1 down to 0)
  let leftCursor: ArmCursor = {
    edgeX: -anchorW / 2,
    edgeY: 0,
    dir: 'W',
    legSteps: 0,
    turnDir: 'N',
    nextHorizDir: 'E',
  };

  for (let i = safeAnchor - 1; i >= 0; i--) {
    const t = board[i];
    // On left arm, rightPip connects inward toward center, leftPip points outward!
    const { placed, nextCursor } = placeNextAlongArm(
      leftCursor,
      t.rightPip,
      t.leftPip,
      t.isDouble,
      t,
      t.order === latestOrder
    );
    positioned.push(placed);
    leftCursor = nextCursor;
  }

  const leftSlot =
    leftEnd !== null ? computeSlotFromCursor(leftCursor, 'left', leftEnd) : null;
  const rightSlot =
    rightEnd !== null ? computeSlotFromCursor(rightCursor, 'right', rightEnd) : null;

  let minX = -160;
  let maxX = 160;
  let minY = -100;
  let maxY = 100;

  for (const pt of positioned) {
    minX = Math.min(minX, pt.x - pt.width / 2 - 48);
    maxX = Math.max(maxX, pt.x + pt.width / 2 + 48);
    minY = Math.min(minY, pt.y - pt.height / 2 - 48);
    maxY = Math.max(maxY, pt.y + pt.height / 2 + 48);
  }

  if (leftSlot) {
    minX = Math.min(minX, leftSlot.x - 56);
    maxX = Math.max(maxX, leftSlot.x + 56);
    minY = Math.min(minY, leftSlot.y - 56);
    maxY = Math.max(maxY, leftSlot.y + 56);
  }
  if (rightSlot) {
    minX = Math.min(minX, rightSlot.x - 56);
    maxX = Math.max(maxX, rightSlot.x + 56);
    minY = Math.min(minY, rightSlot.y - 56);
    maxY = Math.max(maxY, rightSlot.y + 56);
  }

  return {
    tiles: positioned,
    leftSlot,
    rightSlot,
    bounds: {
      minX,
      maxX,
      minY,
      maxY,
      width: maxX - minX,
      height: maxY - minY,
    },
  };
}
