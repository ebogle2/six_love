import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/dominoSoundEngine';
import { GameTableView } from './components/GameTableView';
import { HomeView, type LocalStats } from './components/HomeView';
import { OnlineLobbyView } from './components/OnlineLobbyView';
import { RulesModal } from './components/RulesModal';
import {
  MultiplayerClient,
  type OnlineRoomSnapshot,
} from './services/multiplayerClient';
import {
  DEFAULT_BOT_PERSONAS,
  applyPassTurn,
  applyPlayTile,
  chooseAiMove,
  createMatchState,
  getNextRoundStarterSeat,
  startNewRound,
  toPublicMatchView,
} from './shared/dominoEngine';
import { JAMAICAN_CALLS } from './shared/dominoTypes';
import type {
  BoardEnd,
  GameRuleMode,
  MatchState,
  OnlineRoomSummary,
  PlayStyleMode,
  PublicMatchView,
  SeatPlayer,
  SlamIntensity,
  TableEmote,
} from './shared/dominoTypes';

type AppScreen = 'home' | 'local-game' | 'online-lobby' | 'online-game';

const STATS_KEY = 'sixlove_local_stats_v1';
const NAME_KEY = 'sixlove_player_name_v1';

function loadStats(): LocalStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        matchesPlayed: Number(parsed.matchesPlayed) || 0,
        matchesWon: Number(parsed.matchesWon) || 0,
        sixLoves: Number(parsed.sixLoves) || 0,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { matchesPlayed: 0, matchesWon: 0, sixLoves: 0 };
}

function saveStats(stats: LocalStats): void {
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(stats));
  } catch {
    // ignore storage errors
  }
}

export default function App() {
  const [screen, setScreen] = useState<AppScreen>('home');
  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      return localStorage.getItem(NAME_KEY) || 'You';
    } catch {
      return 'You';
    }
  });
  const [stats, setStats] = useState<LocalStats>(loadStats);
  const [muted, setMuted] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  const [slamShakeKey, setSlamShakeKey] = useState(0);
  const [activeShout, setActiveShout] = useState<TableEmote | null>(null);
  const shoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Local Match State
  const [localPlayStyle, setLocalPlayStyle] = useState<'solo' | 'local-pass'>('solo');
  const [localMatch, setLocalMatch] = useState<MatchState | null>(null);
  const [localViewerSeat, setLocalViewerSeat] = useState<number>(0);
  const [privacyLockedForSeat, setPrivacyLockedForSeat] = useState<number | null>(null);
  const recordedMatchIdRef = useRef<string | null>(null);

  // Online Multiplayer State
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const [wsStatus, setWsStatus] = useState<'disconnected' | 'connecting' | 'connected'>('disconnected');
  const [publicRooms, setPublicRooms] = useState<OnlineRoomSummary[]>([]);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomSnapshot | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [initialInviteCode, setInitialInviteCode] = useState<string>('');

  const handlePlayerNameChange = (name: string) => {
    setPlayerName(name);
    try {
      localStorage.setItem(NAME_KEY, name);
    } catch {
      // ignore
    }
  };

  const triggerShout = useCallback((emote: TableEmote) => {
    setActiveShout(emote);
    soundEngine.playCallChime(emote.soundType);
    if (shoutTimerRef.current) clearTimeout(shoutTimerRef.current);
    shoutTimerRef.current = setTimeout(() => {
      setActiveShout(null);
    }, 1950);
  }, []);

  const triggerSlamFeedback = useCallback((intensity: SlamIntensity) => {
    soundEngine.playTileSlam(intensity);
    if (intensity === 'slam') {
      setSlamShakeKey((k) => k + 1);
    }
  }, []);

  const recordStatsIfMatchEnded = useCallback(
    (match: Pick<MatchState, 'id' | 'status' | 'roundSummary'>, viewerSeat: number) => {
      if (match.status !== 'match-over' || !match.roundSummary) return;
      const key = `${match.id}-${match.roundSummary.roundNumber}`;
      if (recordedMatchIdRef.current === key) return;
      recordedMatchIdRef.current = key;

      const won = match.roundSummary.winnerSeats.includes(viewerSeat);
      setStats((prev) => {
        const next: LocalStats = {
          matchesPlayed: prev.matchesPlayed + 1,
          matchesWon: prev.matchesWon + (won ? 1 : 0),
          sixLoves: prev.sixLoves + (won && match.roundSummary?.isSixLove ? 1 : 0),
        };
        saveStats(next);
        return next;
      });
    },
    []
  );

  // Check URL for ?room=CODE invite link on initial load
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code && code.trim().length > 0) {
      setInitialInviteCode(code.trim().toUpperCase());
      setScreen('online-lobby');
    }
  }, []);

  // Initialize WebSocket client when entering online screens
  useEffect(() => {
    if (screen !== 'online-lobby' && screen !== 'online-game') return;
    if (!mpClientRef.current) {
      mpClientRef.current = new MultiplayerClient({
        onStatusChange: (status) => setWsStatus(status),
        onRoomsList: (rooms) => setPublicRooms(rooms),
        onRoomState: (snapshot) => {
          setOnlineError(null);
          setOnlineRoom(snapshot);
          if (snapshot.match) {
            setScreen('online-game');
            const ev = snapshot.event;
            if (ev) {
              if (ev.eventType === 'round-start') {
                soundEngine.playBoneShuffle();
              } else if (ev.eventType === 'play') {
                triggerSlamFeedback(ev.slamIntensity ?? 'firm');
              } else if (ev.eventType === 'pass') {
                soundEngine.playTableKnock();
              } else if (ev.eventType === 'round-over' || ev.eventType === 'match-over') {
                if (ev.slamIntensity) {
                  triggerSlamFeedback(ev.slamIntensity);
                } else {
                  soundEngine.playTableKnock();
                }
                setTimeout(() => {
                  if (ev.isSixLove) {
                    soundEngine.playSixLoveHorn();
                  } else if (snapshot.match?.roundSummary?.reason === 'blocked') {
                    soundEngine.playBlockedGame();
                  } else {
                    soundEngine.playDominoVictory();
                  }
                }, 260);
              }
            }
            if (snapshot.match.status === 'match-over') {
              recordStatsIfMatchEnded(snapshot.match, snapshot.seat);
            }
          } else {
            setScreen('online-lobby');
          }
        },
        onEmote: (emote) => triggerShout(emote),
        onLeftRoom: () => {
          setOnlineRoom(null);
          setScreen('online-lobby');
        },
        onError: (message) => setOnlineError(message),
      });
    }
    mpClientRef.current.connect();
  }, [screen, triggerShout, triggerSlamFeedback, recordStatsIfMatchEnded]);

  // Cleanup WebSocket on unmount
  useEffect(() => {
    return () => {
      mpClientRef.current?.disconnect();
      if (shoutTimerRef.current) clearTimeout(shoutTimerRef.current);
    };
  }, []);

  // Local Game: Handle AI Turns automatically
  useEffect(() => {
    if (screen !== 'local-game' || !localMatch || localMatch.status !== 'playing') return;
    const activeSeat = localMatch.currentTurn;
    const activePlayer = localMatch.players[activeSeat];
    if (!activePlayer.isBot) {
      // In Pass & Play, switch viewer seat & raise privacy curtain if seat changed
      if (localPlayStyle === 'local-pass' && activeSeat !== localViewerSeat) {
        setLocalViewerSeat(activeSeat);
        setPrivacyLockedForSeat(activeSeat);
      }
      return;
    }

    const delay = 720 + Math.floor(Math.random() * 380);
    const timer = setTimeout(() => {
      setLocalMatch((prev) => {
        if (!prev || prev.status !== 'playing' || prev.currentTurn !== activeSeat) return prev;
        const decision = chooseAiMove(prev, activeSeat);
        if (decision.action === 'pass') {
          const res = applyPassTurn(prev, activeSeat);
          if (!res.ok) return prev;
          soundEngine.playTableKnock();
          if (res.nextState.status === 'round-over' || res.nextState.status === 'match-over') {
            setTimeout(() => {
              if (res.nextState.roundSummary?.isSixLove) {
                soundEngine.playSixLoveHorn();
              } else {
                soundEngine.playBlockedGame();
              }
            }, 260);
            if (res.nextState.status === 'match-over') {
              recordStatsIfMatchEnded(res.nextState, 0);
            }
          }
          return res.nextState;
        } else {
          const res = applyPlayTile(
            prev,
            activeSeat,
            decision.tileId,
            decision.end,
            decision.slamIntensity
          );
          if (!res.ok) return prev;
          triggerSlamFeedback(decision.slamIntensity);
          if (res.nextState.status === 'round-over' || res.nextState.status === 'match-over') {
            setTimeout(() => {
              if (res.nextState.roundSummary?.isSixLove) {
                soundEngine.playSixLoveHorn();
              } else {
                soundEngine.playDominoVictory();
              }
            }, 260);
            if (res.nextState.status === 'match-over') {
              recordStatsIfMatchEnded(res.nextState, 0);
            }
          }
          return res.nextState;
        }
      });
    }, delay);

    return () => clearTimeout(timer);
  }, [
    screen,
    localMatch,
    localPlayStyle,
    localViewerSeat,
    triggerSlamFeedback,
    recordStatsIfMatchEnded,
  ]);

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    soundEngine.setMuted(next);
  };

  // Start Local Game (Solo or Pass & Play)
  const handleStartLocalGame = (opts: {
    playStyle: 'solo' | 'local-pass';
    ruleMode: GameRuleMode;
    targetScore: 6 | 3;
    humanCount: number;
    playerNames: string[];
  }) => {
    soundEngine.unlock();
    soundEngine.playBoneShuffle();

    const players: SeatPlayer[] = [];
    let botCursor = 0;

    // Seat humans cleanly: in 2-player Partner mode, seat humans on opposite teams (Seats 0 & 1)
    // so they compete head-to-head with AI partners, or Seats 0,1,2,3 as count grows
    for (let seat = 0; seat < 4; seat++) {
      if (seat < opts.humanCount) {
        players.push({
          seat,
          name: opts.playerNames[seat] || `Player ${seat + 1}`,
          isBot: false,
          connected: true,
          team: (seat % 2) as 0 | 1,
        });
      } else {
        const persona = DEFAULT_BOT_PERSONAS[botCursor % DEFAULT_BOT_PERSONAS.length];
        botCursor++;
        players.push({
          seat,
          name: persona.name,
          isBot: true,
          botStyle: persona.botStyle,
          connected: true,
          team: (seat % 2) as 0 | 1,
        });
      }
    }

    const match = createMatchState({
      id: `local-${Date.now()}`,
      ruleMode: opts.ruleMode,
      targetScore: opts.targetScore,
      players,
    });

    recordedMatchIdRef.current = null;
    setLocalPlayStyle(opts.playStyle);
    setLocalMatch(match);

    if (opts.playStyle === 'local-pass') {
      const firstHumanSeat = match.players[match.currentTurn].isBot ? 0 : match.currentTurn;
      setLocalViewerSeat(firstHumanSeat);
      setPrivacyLockedForSeat(
        !match.players[match.currentTurn].isBot ? match.currentTurn : null
      );
    } else {
      setLocalViewerSeat(0);
      setPrivacyLockedForSeat(null);
    }

    setScreen('local-game');
  };

  // Local Human Play Tile
  const handleLocalPlayTile = (
    tileId: string,
    end: BoardEnd,
    slamIntensity: SlamIntensity
  ) => {
    if (!localMatch) return;
    const res = applyPlayTile(localMatch, localViewerSeat, tileId, end, slamIntensity);
    if (!res.ok) return;

    triggerSlamFeedback(slamIntensity);
    setLocalMatch(res.nextState);

    if (res.nextState.status === 'round-over' || res.nextState.status === 'match-over') {
      setTimeout(() => {
        if (res.nextState.roundSummary?.isSixLove) {
          soundEngine.playSixLoveHorn();
        } else {
          soundEngine.playDominoVictory();
        }
      }, 260);
      if (res.nextState.status === 'match-over') {
        recordStatsIfMatchEnded(res.nextState, 0);
      }
    }
  };

  // Local Human Pass
  const handleLocalPass = () => {
    if (!localMatch) return;
    const res = applyPassTurn(localMatch, localViewerSeat);
    if (!res.ok) return;

    soundEngine.playTableKnock();
    setLocalMatch(res.nextState);

    if (res.nextState.status === 'round-over' || res.nextState.status === 'match-over') {
      setTimeout(() => {
        if (res.nextState.roundSummary?.isSixLove) {
          soundEngine.playSixLoveHorn();
        } else {
          soundEngine.playBlockedGame();
        }
      }, 260);
      if (res.nextState.status === 'match-over') {
        recordStatsIfMatchEnded(res.nextState, 0);
      }
    }
  };

  const handleLocalNextRound = () => {
    if (!localMatch) return;
    soundEngine.playBoneShuffle();
    const starter = getNextRoundStarterSeat(localMatch);
    const next = startNewRound(localMatch, starter);
    setLocalMatch(next);
    if (localPlayStyle === 'local-pass') {
      const nextHuman = next.players[next.currentTurn].isBot ? 0 : next.currentTurn;
      setLocalViewerSeat(nextHuman);
      setPrivacyLockedForSeat(!next.players[next.currentTurn].isBot ? next.currentTurn : null);
    }
  };

  const handleLocalRematch = () => {
    if (!localMatch) return;
    soundEngine.playBoneShuffle();
    recordedMatchIdRef.current = null;
    const fresh = createMatchState({
      id: `local-${Date.now()}`,
      ruleMode: localMatch.ruleMode,
      targetScore: localMatch.targetScore,
      players: localMatch.players,
    });
    setLocalMatch(fresh);
    if (localPlayStyle === 'local-pass') {
      const nextHuman = fresh.players[fresh.currentTurn].isBot ? 0 : fresh.currentTurn;
      setLocalViewerSeat(nextHuman);
      setPrivacyLockedForSeat(!fresh.players[fresh.currentTurn].isBot ? fresh.currentTurn : null);
    }
  };

  const handleLocalCall = (callId: string) => {
    if (!localMatch) return;
    const call = JAMAICAN_CALLS.find((c) => c.id === callId);
    if (!call) return;
    triggerShout({
      id: `${Date.now()}`,
      seat: localViewerSeat,
      playerName: localMatch.players[localViewerSeat].name,
      text: call.label,
      soundType: call.soundType,
      timestamp: Date.now(),
    });
  };

  const activeLocalPublicView: PublicMatchView | null = localMatch
    ? toPublicMatchView(localMatch, localViewerSeat)
    : null;

  return (
    <>
      {screen === 'home' && (
        <HomeView
          playerName={playerName}
          onPlayerNameChange={handlePlayerNameChange}
          stats={stats}
          muted={muted}
          onToggleMute={handleToggleMute}
          onStartLocalGame={handleStartLocalGame}
          onOpenOnlineLobby={() => {
            soundEngine.unlock();
            setOnlineError(null);
            setScreen('online-lobby');
          }}
          onOpenRules={() => {
            soundEngine.unlock();
            setRulesOpen(true);
          }}
        />
      )}

      {screen === 'local-game' && activeLocalPublicView && (
        <GameTableView
          match={activeLocalPublicView}
          playStyle={localPlayStyle}
          slamShakeKey={slamShakeKey}
          activeShout={activeShout}
          muted={muted}
          privacyLockedForSeat={privacyLockedForSeat}
          onUnlockPrivacy={() => setPrivacyLockedForSeat(null)}
          onToggleMute={handleToggleMute}
          onOpenRules={() => setRulesOpen(true)}
          onPlayTile={handleLocalPlayTile}
          onPassTurn={handleLocalPass}
          onNextRound={handleLocalNextRound}
          onRematch={handleLocalRematch}
          onSendCall={handleLocalCall}
          onLeave={() => {
            setLocalMatch(null);
            setPrivacyLockedForSeat(null);
            setScreen('home');
          }}
        />
      )}

      {screen === 'online-lobby' && (
        <OnlineLobbyView
          connectionStatus={wsStatus}
          playerName={playerName}
          onPlayerNameChange={handlePlayerNameChange}
          publicRooms={publicRooms}
          activeRoom={onlineRoom}
          errorMsg={onlineError}
          initialJoinCode={initialInviteCode}
          onRefreshRooms={() => mpClientRef.current?.listRooms()}
          onCreateRoom={(opts) => {
            soundEngine.unlock();
            setOnlineError(null);
            mpClientRef.current?.createRoom(opts);
          }}
          onJoinRoom={(code, name) => {
            soundEngine.unlock();
            setOnlineError(null);
            mpClientRef.current?.joinRoom(code, name);
          }}
          onLeaveRoom={() => {
            mpClientRef.current?.leaveRoom();
            setOnlineRoom(null);
          }}
          onSwapSeat={(seat) => mpClientRef.current?.swapSeat(seat)}
          onUpdateRoomOptions={(opts) => mpClientRef.current?.updateRoomOptions(opts)}
          onStartMatch={() => {
            soundEngine.unlock();
            mpClientRef.current?.startMatch();
          }}
          onBackHome={() => {
            mpClientRef.current?.leaveRoom();
            setOnlineRoom(null);
            setScreen('home');
          }}
        />
      )}

      {screen === 'online-game' && onlineRoom?.match && (
        <GameTableView
          match={onlineRoom.match}
          playStyle={'online' as PlayStyleMode}
          roomCode={onlineRoom.code}
          slamShakeKey={slamShakeKey}
          activeShout={activeShout}
          muted={muted}
          privacyLockedForSeat={null}
          onUnlockPrivacy={() => {}}
          onToggleMute={handleToggleMute}
          onOpenRules={() => setRulesOpen(true)}
          onPlayTile={(tileId, end, intensity) =>
            mpClientRef.current?.playTile(tileId, end, intensity)
          }
          onPassTurn={() => mpClientRef.current?.passTurn()}
          onNextRound={() => mpClientRef.current?.nextRound()}
          onRematch={() => mpClientRef.current?.rematch()}
          onSendCall={(callId) => mpClientRef.current?.sendEmote(callId)}
          onLeave={() => {
            mpClientRef.current?.leaveRoom();
            setOnlineRoom(null);
            setScreen('home');
          }}
        />
      )}

      {rulesOpen && <RulesModal onClose={() => setRulesOpen(false)} />}
    </>
  );
}
