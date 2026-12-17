import type {
  BoardEnd,
  GameRuleMode,
  MatchState,
  PlacedTile,
  PublicMatchView,
  RoundSummary,
  SeatPlayer,
  SlamIntensity,
  Tile,
} from './dominoTypes.ts';

export const DEFAULT_BOT_PERSONAS: Array<{
  name: string;
  botStyle: 'slammer' | 'counter' | 'strategist';
}> = [
  { name: 'Buju', botStyle: 'slammer' },
  { name: 'Rasta Roy', botStyle: 'strategist' },
  { name: 'Miss Pat', botStyle: 'counter' },
];

export function createDoubleSixSet(): Tile[] {
  const tiles: Tile[] = [];
  for (let a = 0; a <= 6; a++) {
    for (let b = a; b <= 6; b++) {
      tiles.push({ id: `${a}-${b}`, a, b });
    }
  }
  return tiles;
}

export function shuffleTiles(tiles: Tile[]): Tile[] {
  const arr = [...tiles];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function tilePips(tile: Tile): number {
  return tile.a + tile.b;
}

export function handPips(hand: Tile[]): number {
  return hand.reduce((sum, t) => sum + t.a + t.b, 0);
}

export function sortHand(hand: Tile[]): Tile[] {
  return [...hand].sort((x, y) => {
    const xDouble = x.a === x.b ? 1 : 0;
    const yDouble = y.a === y.b ? 1 : 0;
    if (xDouble !== yDouble) return yDouble - xDouble;
    const sumDiff = y.a + y.b - (x.a + x.b);
    if (sumDiff !== 0) return sumDiff;
    return y.b - x.b;
  });
}

export function createMatchState(options: {
  id: string;
  ruleMode: GameRuleMode;
  targetScore: 6 | 3;
  players: SeatPlayer[];
}): MatchState {
  const baseState: MatchState = {
    id: options.id,
    ruleMode: options.ruleMode,
    targetScore: options.targetScore,
    roundNumber: 0,
    status: 'lobby',
    players: options.players.map((p, idx) => ({
      ...p,
      seat: idx,
      team: (idx % 2) as 0 | 1,
    })),
    hands: [[], [], [], []],
    handCounts: [0, 0, 0, 0],
    board: [],
    anchorIndex: 0,
    leftEnd: null,
    rightEnd: null,
    currentTurn: 0,
    startingSeat: 0,
    mustPlayDoubleSix: true,
    consecutivePasses: 0,
    passedSuits: [[], [], [], []],
    teamScores: [0, 0],
    playerScores: [0, 0, 0, 0],
    lastAction: null,
    roundSummary: null,
  };
  return startNewRound(baseState, null);
}

export function startNewRound(
  prevState: MatchState,
  preferredStarterSeat: number | null
): MatchState {
  const deck = shuffleTiles(createDoubleSixSet());
  const hands: Tile[][] = [
    sortHand(deck.slice(0, 7)),
    sortHand(deck.slice(7, 14)),
    sortHand(deck.slice(14, 21)),
    sortHand(deck.slice(21, 28)),
  ];

  const nextRoundNumber = prevState.roundNumber + 1;
  const isFirstRound = nextRoundNumber === 1;

  let startingSeat = 0;
  if (isFirstRound) {
    startingSeat = hands.findIndex((hand) =>
      hand.some((tile) => tile.a === 6 && tile.b === 6)
    );
    if (startingSeat < 0) startingSeat = 0;
  } else if (preferredStarterSeat !== null && preferredStarterSeat >= 0 && preferredStarterSeat < 4) {
    startingSeat = preferredStarterSeat;
  } else {
    startingSeat = (prevState.startingSeat + 1) % 4;
  }

  const starter = prevState.players[startingSeat];

  return {
    ...prevState,
    roundNumber: nextRoundNumber,
    status: 'playing',
    hands,
    handCounts: [7, 7, 7, 7],
    board: [],
    anchorIndex: 0,
    leftEnd: null,
    rightEnd: null,
    currentTurn: startingSeat,
    startingSeat,
    mustPlayDoubleSix: isFirstRound,
    consecutivePasses: 0,
    passedSuits: [[], [], [], []],
    roundSummary: null,
    lastAction: {
      type: 'round-start',
      seat: startingSeat,
      playerName: starter.name,
      message: isFirstRound
        ? `${starter.name} holds Double-Six [6|6] and poses first.`
        : `Round ${nextRoundNumber} — ${starter.name} poses first.`,
      timestamp: Date.now(),
    },
  };
}

export interface LegalMove {
  tile: Tile;
  ends: BoardEnd[];
}

export function getLegalEndsForTile(
  state: Pick<MatchState, 'board' | 'leftEnd' | 'rightEnd' | 'mustPlayDoubleSix'>,
  tile: Tile
): BoardEnd[] {
  if (state.board.length === 0) {
    if (state.mustPlayDoubleSix) {
      return tile.a === 6 && tile.b === 6 ? ['right'] : [];
    }
    return ['right'];
  }

  const ends: BoardEnd[] = [];
  if (state.leftEnd !== null && (tile.a === state.leftEnd || tile.b === state.leftEnd)) {
    ends.push('left');
  }
  if (state.rightEnd !== null && (tile.a === state.rightEnd || tile.b === state.rightEnd)) {
    ends.push('right');
  }
  return ends;
}

export function getLegalMovesForHand(
  state: Pick<MatchState, 'board' | 'leftEnd' | 'rightEnd' | 'mustPlayDoubleSix'>,
  hand: Tile[]
): LegalMove[] {
  const moves: LegalMove[] = [];
  for (const tile of hand) {
    const ends = getLegalEndsForTile(state, tile);
    if (ends.length > 0) {
      moves.push({ tile, ends });
    }
  }
  return moves;
}

export function applyPlayTile(
  state: MatchState,
  seat: number,
  tileId: string,
  end: BoardEnd,
  slamIntensity: SlamIntensity = 'firm'
): { ok: true; nextState: MatchState } | { ok: false; error: string } {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Round is not active.' };
  }
  if (state.currentTurn !== seat) {
    return { ok: false, error: 'It is not your turn.' };
  }

  const hand = state.hands[seat];
  const tileIndex = hand.findIndex((t) => t.id === tileId);
  if (tileIndex === -1) {
    return { ok: false, error: 'Tile not in hand.' };
  }

  const tile = hand[tileIndex];
  const validEnds = getLegalEndsForTile(state, tile);
  if (validEnds.length === 0) {
    return { ok: false, error: 'That tile cannot be played right now.' };
  }

  const chosenEnd: BoardEnd =
    state.board.length === 0
      ? 'right'
      : validEnds.includes(end)
      ? end
      : validEnds[0];

  const newHands = state.hands.map((h, i) =>
    i === seat ? h.filter((t) => t.id !== tileId) : h
  );
  const newHandCounts = newHands.map((h) => h.length);
  const newBoard = [...state.board];
  let newAnchorIndex = state.anchorIndex;
  let newLeftEnd = state.leftEnd;
  let newRightEnd = state.rightEnd;

  const isDouble = tile.a === tile.b;
  const order = state.board.length;

  if (state.board.length === 0) {
    const placed: PlacedTile = {
      id: tile.id,
      a: tile.a,
      b: tile.b,
      leftPip: tile.a,
      rightPip: tile.b,
      isDouble,
      playedBy: seat,
      slamIntensity,
      order,
    };
    newBoard.push(placed);
    newAnchorIndex = 0;
    newLeftEnd = tile.a;
    newRightEnd = tile.b;
  } else if (chosenEnd === 'left') {
    // Connects rightPip to current leftEnd; leftPip becomes new leftEnd
    const matchPip = state.leftEnd!;
    const outerPip = tile.a === matchPip ? tile.b : tile.a;
    const placed: PlacedTile = {
      id: tile.id,
      a: tile.a,
      b: tile.b,
      leftPip: outerPip,
      rightPip: matchPip,
      isDouble,
      playedBy: seat,
      slamIntensity,
      order,
    };
    newBoard.unshift(placed);
    newAnchorIndex = state.anchorIndex + 1;
    newLeftEnd = outerPip;
  } else {
    // Connects leftPip to current rightEnd; rightPip becomes new rightEnd
    const matchPip = state.rightEnd!;
    const outerPip = tile.a === matchPip ? tile.b : tile.a;
    const placed: PlacedTile = {
      id: tile.id,
      a: tile.a,
      b: tile.b,
      leftPip: matchPip,
      rightPip: outerPip,
      isDouble,
      playedBy: seat,
      slamIntensity,
      order,
    };
    newBoard.push(placed);
    newRightEnd = outerPip;
  }

  const player = state.players[seat];
  const isPose = state.board.length === 0;
  const slamVerb =
    slamIntensity === 'slam'
      ? 'slammed'
      : slamIntensity === 'soft'
      ? 'slid'
      : 'posed';

  // Check for Domino! (empty hand)
  if (newHands[seat].length === 0) {
    return {
      ok: true,
      nextState: finalizeRound(
        {
          ...state,
          hands: newHands,
          handCounts: newHandCounts,
          board: newBoard,
          anchorIndex: newAnchorIndex,
          leftEnd: newLeftEnd,
          rightEnd: newRightEnd,
          mustPlayDoubleSix: false,
          consecutivePasses: 0,
        },
        'domino',
        seat,
        {
          type: 'play',
          seat,
          playerName: player.name,
          tile,
          end: chosenEnd,
          slamIntensity,
          message: `${player.name} ${slamVerb} [${tile.a}|${tile.b}] — DOMINO!`,
          timestamp: Date.now(),
        }
      ),
    };
  }

  const nextTurn = (seat + 1) % 4;
  return {
    ok: true,
    nextState: {
      ...state,
      hands: newHands,
      handCounts: newHandCounts,
      board: newBoard,
      anchorIndex: newAnchorIndex,
      leftEnd: newLeftEnd,
      rightEnd: newRightEnd,
      currentTurn: nextTurn,
      mustPlayDoubleSix: false,
      consecutivePasses: 0,
      lastAction: {
        type: isPose ? 'pose' : 'play',
        seat,
        playerName: player.name,
        tile,
        end: chosenEnd,
        slamIntensity,
        message: isPose
          ? `${player.name} posed [${tile.a}|${tile.b}].`
          : `${player.name} ${slamVerb} [${tile.a}|${tile.b}].`,
        timestamp: Date.now(),
      },
    },
  };
}

export function applyPassTurn(
  state: MatchState,
  seat: number
): { ok: true; nextState: MatchState } | { ok: false; error: string } {
  if (state.status !== 'playing') {
    return { ok: false, error: 'Round is not active.' };
  }
  if (state.currentTurn !== seat) {
    return { ok: false, error: 'It is not your turn.' };
  }

  const legalMoves = getLegalMovesForHand(state, state.hands[seat]);
  if (legalMoves.length > 0) {
    return { ok: false, error: 'You have a playable bone — cannot pass.' };
  }

  const player = state.players[seat];
  const nextConsecutivePasses = state.consecutivePasses + 1;

  // Track passed suits for smarter AI & match telemetry
  const updatedPassedSuits = state.passedSuits.map((suits, idx) => {
    if (idx !== seat) return suits;
    const set = new Set(suits);
    if (state.leftEnd !== null) set.add(state.leftEnd);
    if (state.rightEnd !== null) set.add(state.rightEnd);
    return Array.from(set);
  });

  if (nextConsecutivePasses >= 4) {
    return {
      ok: true,
      nextState: finalizeRound(
        {
          ...state,
          consecutivePasses: nextConsecutivePasses,
          passedSuits: updatedPassedSuits,
        },
        'blocked',
        null,
        {
          type: 'pass',
          seat,
          playerName: player.name,
          message: `${player.name} knocked — Game Blocked! Counting pips.`,
          timestamp: Date.now(),
        }
      ),
    };
  }

  const nextTurn = (seat + 1) % 4;
  return {
    ok: true,
    nextState: {
      ...state,
      currentTurn: nextTurn,
      consecutivePasses: nextConsecutivePasses,
      passedSuits: updatedPassedSuits,
      lastAction: {
        type: 'pass',
        seat,
        playerName: player.name,
        message: `${player.name} knocked — Pass!`,
        timestamp: Date.now(),
      },
    },
  };
}

function finalizeRound(
  state: MatchState,
  reason: 'domino' | 'blocked',
  dominoSeat: number | null,
  action: MatchState['lastAction']
): MatchState {
  const pipCounts = state.hands.map(handPips);
  const team0Pips = pipCounts[0] + pipCounts[2];
  const team1Pips = pipCounts[1] + pipCounts[3];
  const teamPipTotals: [number, number] = [team0Pips, team1Pips];

  let winnerSeats: number[] = [];
  let winnerTeam: 0 | 1 | null = null;
  let winnerName = 'Draw';
  let isDraw = false;
  let pointsAwarded = 1;

  if (reason === 'domino' && dominoSeat !== null) {
    if (state.ruleMode === 'partner') {
      const team = state.players[dominoSeat].team;
      winnerTeam = team;
      winnerSeats = team === 0 ? [0, 2] : [1, 3];
      winnerName = `${state.players[winnerSeats[0]].name} & ${state.players[winnerSeats[1]].name}`;
    } else {
      winnerSeats = [dominoSeat];
      winnerName = state.players[dominoSeat].name;
    }
  } else {
    // Blocked game count
    if (state.ruleMode === 'partner') {
      if (team0Pips < team1Pips) {
        winnerTeam = 0;
        winnerSeats = [0, 2];
        winnerName = `${state.players[0].name} & ${state.players[2].name}`;
      } else if (team1Pips < team0Pips) {
        winnerTeam = 1;
        winnerSeats = [1, 3];
        winnerName = `${state.players[1].name} & ${state.players[3].name}`;
      } else {
        isDraw = true;
        pointsAwarded = 0;
      }
    } else {
      const minPip = Math.min(...pipCounts);
      const lowestSeats = pipCounts
        .map((p, idx) => (p === minPip ? idx : -1))
        .filter((idx) => idx !== -1);
      if (lowestSeats.length === 1) {
        winnerSeats = lowestSeats;
        winnerName = state.players[lowestSeats[0]].name;
      } else {
        isDraw = true;
        pointsAwarded = 0;
      }
    }
  }

  const nextTeamScores: [number, number] = [...state.teamScores] as [number, number];
  const nextPlayerScores: [number, number, number, number] = [
    ...state.playerScores,
  ] as [number, number, number, number];

  if (!isDraw) {
    if (state.ruleMode === 'partner' && winnerTeam !== null) {
      nextTeamScores[winnerTeam] += pointsAwarded;
    } else if (winnerSeats.length === 1) {
      nextPlayerScores[winnerSeats[0]] += pointsAwarded;
    }
  }

  let isMatchOver = false;
  let isSixLove = false;
  let isBrukUp = false;

  if (state.ruleMode === 'partner') {
    const maxScore = Math.max(nextTeamScores[0], nextTeamScores[1]);
    const minScore = Math.min(nextTeamScores[0], nextTeamScores[1]);
    if (maxScore >= state.targetScore) {
      isMatchOver = true;
      isSixLove = state.targetScore === 6 && minScore === 0;
    }
  } else {
    const maxScore = Math.max(...nextPlayerScores);
    if (maxScore >= state.targetScore) {
      isMatchOver = true;
      const othersAllZero = nextPlayerScores.filter((s) => s === 0).length === 3;
      isSixLove = state.targetScore === 6 && othersAllZero;
    } else if (
      state.ruleMode === 'brukup' &&
      nextPlayerScores.every((score) => score >= 1)
    ) {
      // Bruk-up: every player won at least one game before anyone reached targetScore
      isMatchOver = true;
      isBrukUp = true;
    }
  }

  const roundSummary: RoundSummary = {
    roundNumber: state.roundNumber,
    reason,
    winnerSeats,
    winnerTeam,
    winnerName,
    isDraw,
    isMatchOver,
    isSixLove,
    isBrukUp,
    revealedHands: state.hands,
    pipCounts,
    teamPipTotals,
    pointsAwarded,
  };

  return {
    ...state,
    status: isMatchOver ? 'match-over' : 'round-over',
    teamScores: nextTeamScores,
    playerScores: nextPlayerScores,
    lastAction: action,
    roundSummary,
  };
}

export function getNextRoundStarterSeat(state: MatchState): number {
  const summary = state.roundSummary;
  if (!summary || summary.isDraw || summary.winnerSeats.length === 0) {
    return (state.startingSeat + 1) % 4;
  }
  // If domino winner, that player poses; if blocked partner win, lowest-pip player on winning team poses
  if (summary.reason === 'domino' && state.lastAction?.seat !== undefined) {
    return state.lastAction.seat;
  }
  if (summary.winnerSeats.length === 1) {
    return summary.winnerSeats[0];
  }
  const [s1, s2] = summary.winnerSeats;
  return summary.pipCounts[s1] <= summary.pipCounts[s2] ? s1 : s2;
}

export function toPublicMatchView(state: MatchState, viewerSeat: number): PublicMatchView {
  const { hands, ...rest } = state;
  const revealAll = state.status === 'round-over' || state.status === 'match-over';
  return {
    ...rest,
    viewerSeat,
    myHand: viewerSeat >= 0 && viewerSeat < 4 ? hands[viewerSeat] : [],
    revealedHands: revealAll ? hands : null,
  };
}

/**
 * Smart Jamaican Yard AI decision engine.
 * Tracks doubles, pip shedding, suit strength, opponent dead suits, and partner synergy.
 */
export function chooseAiMove(
  state: MatchState,
  seat: number
):
  | { action: 'pass' }
  | { action: 'play'; tileId: string; end: BoardEnd; slamIntensity: SlamIntensity } {
  const hand = state.hands[seat];
  const legalMoves = getLegalMovesForHand(state, hand);

  if (legalMoves.length === 0) {
    return { action: 'pass' };
  }

  const player = state.players[seat];
  const style = player.botStyle ?? 'strategist';
  const partnerSeat = (seat + 2) % 4;
  const opponentSeats = [(seat + 1) % 4, (seat + 3) % 4];
  const nextSeat = (seat + 1) % 4;

  // Count suit frequencies in own hand
  const suitCounts = [0, 0, 0, 0, 0, 0, 0];
  for (const t of hand) {
    suitCounts[t.a]++;
    if (t.b !== t.a) suitCounts[t.b]++;
  }

  let bestOption: {
    tile: Tile;
    end: BoardEnd;
    score: number;
    slamIntensity: SlamIntensity;
  } | null = null;

  for (const move of legalMoves) {
    for (const end of move.ends) {
      let score = 0;
      const isDouble = move.tile.a === move.tile.b;
      const pips = tilePips(move.tile);

      // Compute resulting open ends
      let newLeft = state.leftEnd;
      let newRight = state.rightEnd;
      if (state.board.length === 0) {
        newLeft = move.tile.a;
        newRight = move.tile.b;
      } else if (end === 'left') {
        newLeft = move.tile.a === state.leftEnd ? move.tile.b : move.tile.a;
      } else {
        newRight = move.tile.a === state.rightEnd ? move.tile.b : move.tile.a;
      }

      // 1. Shed heavy pips and dangerous doubles early
      score += pips * (style === 'slammer' ? 2.1 : 1.5);
      if (isDouble) {
        score += 8 + move.tile.a * 1.4;
      }

      // 2. Keep strong suits open for ourselves
      if (newLeft !== null) score += suitCounts[newLeft] * 3.5;
      if (newRight !== null) score += suitCounts[newRight] * 3.5;

      // 3. Punish next player / opponents if we know suits they passed on
      const nextPassed = state.passedSuits[nextSeat] ?? [];
      if (newLeft !== null && nextPassed.includes(newLeft)) score += 9;
      if (newRight !== null && nextPassed.includes(newRight)) score += 9;

      if (style === 'counter') {
        for (const opp of opponentSeats) {
          const oppPassed = state.passedSuits[opp] ?? [];
          if (newLeft !== null && oppPassed.includes(newLeft)) score += 5;
          if (newRight !== null && oppPassed.includes(newRight)) score += 5;
        }
      }

      // 4. Partner synergy in 2v2: avoid leaving ONLY suits our partner passed on
      if (state.ruleMode === 'partner') {
        const partnerPassed = state.passedSuits[partnerSeat] ?? [];
        if (
          newLeft !== null &&
          newRight !== null &&
          partnerPassed.includes(newLeft) &&
          partnerPassed.includes(newRight)
        ) {
          score -= 14;
        }
      }

      // 5. Winning tile bonus
      const isWinningMove = hand.length === 1;
      if (isWinningMove) score += 100;

      // Slight natural variance so bots don't play robotically identical
      score += Math.random() * 2.5;

      // Determine authentic slam intensity
      let slamIntensity: SlamIntensity = 'firm';
      if (isWinningMove || (isDouble && move.tile.a >= 4) || (style === 'slammer' && pips >= 8)) {
        slamIntensity = 'slam';
      } else if (style === 'counter' && pips <= 4 && !isDouble) {
        slamIntensity = 'soft';
      }

      if (!bestOption || score > bestOption.score) {
        bestOption = {
          tile: move.tile,
          end,
          score,
          slamIntensity,
        };
      }
    }
  }

  return {
    action: 'play',
    tileId: bestOption!.tile.id,
    end: bestOption!.end,
    slamIntensity: bestOption!.slamIntensity,
  };
}

/**
 * Generates varied, non-uniform thinking delays so AI opponents pace their plays
 * inconsistently like real people reading the domino table.
 */
export function computeHumanLikeAiDelayMs(state: MatchState, seat: number): number {
  const hand = state.hands[seat] ?? [];
  const legalMoves = getLegalMovesForHand(state, hand);
  const totalOptions = legalMoves.reduce((sum, m) => sum + m.ends.length, 0);
  const botStyle = state.players[seat]?.botStyle ?? 'strategist';
  const r = Math.random();

  // Last bone or opening forced Double-Six pose
  if (hand.length <= 1 || (state.board.length === 0 && state.mustPlayDoubleSix)) {
    if (r < 0.7) return Math.round(480 + Math.random() * 620);
    if (r < 0.92) return Math.round(1150 + Math.random() * 850);
    return Math.round(2100 + Math.random() * 1100);
  }

  // Must knock / pass — humans still scan their bones to verify no match
  if (totalOptions === 0) {
    if (r < 0.35) return Math.round(750 + Math.random() * 650);
    if (r < 0.8) return Math.round(1500 + Math.random() * 1300);
    return Math.round(2900 + Math.random() * 1700);
  }

  // Single forced play
  if (totalOptions === 1) {
    if (r < 0.45) return Math.round(550 + Math.random() * 650);
    if (r < 0.85) return Math.round(1300 + Math.random() * 1150);
    return Math.round(2500 + Math.random() * 1500);
  }

  // Multiple choices: shift odds slightly by persona, while remaining unpredictable
  const styleBias = botStyle === 'slammer' ? -0.07 : botStyle === 'strategist' ? 0.07 : 0;
  const roll = Math.min(0.999, Math.max(0, r + styleBias));

  if (roll < 0.22) return Math.round(600 + Math.random() * 650);
  if (roll < 0.62) return Math.round(1400 + Math.random() * 1450);
  if (roll < 0.88) return Math.round(3000 + Math.random() * 2100);
  return Math.round(5300 + Math.random() * 2900);
}

