import React, { Component, useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { soundEngine } from './audio/dominoSoundEngine';
import { AppBanner } from './components/AppBanner';
import { GameTableView } from './components/GameTableView';
import { HomeScreen } from './components/HomeScreen';
import {
  normalizeAvatarIcon,
  type JamaicanAvatarIconId,
} from './components/JamaicanAvatarIcon';
import { LeaderboardScreen } from './components/LeaderboardScreen';
import { LoginScreen } from './components/LoginScreen';
import { MenuScreen } from './components/MenuScreen';
import { OnlineLobbyView } from './components/OnlineLobbyView';
import { ProfileScreen } from './components/ProfileScreen';
import { RulesModal } from './components/RulesModal';
import { SettingsScreen } from './components/SettingsScreen';
import { SplashScreen } from './components/SplashScreen';
import {
  auth,
  clampDisplayName,
  clampFavoriteCall,
  clampParish,
  getFreshIdToken,
  loadOrCreateUserProfile,
  recordMatchOutcomeToCloud,
  signInWithGooglePopup,
  signOutAccount,
  updateUserAudioPreferences,
  updateUserProfileDetails,
  type PlayerProfile,
} from './firebase';
import {
  MultiplayerClient,
  type OnlineRoomSnapshot,
  type WsAuthStatus,
} from './services/multiplayerClient';
import {
  DEFAULT_BOT_PERSONAS,
  applyPassTurn,
  applyPlayTile,
  chooseAiMove,
  computeHumanLikeAiDelayMs,
  createMatchState,
  getNextRoundStarterSeat,
  startNewRound,
  toPublicMatchView,
} from './shared/dominoEngine';
import { JAMAICAN_CALLS, TURN_TIMER_MS } from './shared/dominoTypes';
import type {
  AiPlayTiming,
  BoardEnd,
  GameRuleMode,
  MatchState,
  OnlineRoomSummary,
  PauseStateView,
  PlayStyleMode,
  PublicMatchView,
  SeatPlayer,
  SlamIntensity,
  TableEmote,
} from './shared/dominoTypes';

type AppScreen =
  | 'login'
  | 'home'
  | 'menu'
  | 'online-lobby'
  | 'local-game'
  | 'online-game'
  | 'profile'
  | 'leaderboard'
  | 'settings';

const GUEST_PROFILE_KEY = 'sixlove_guest_profile_v2';
const AI_TIMING_KEY = 'sixlove_ai_play_timing_v1';

function loadAiPlayTiming(): AiPlayTiming {
  try {
    const saved = localStorage.getItem(AI_TIMING_KEY);
    return saved === 'immediate' ? 'immediate' : 'human';
  } catch {
    return 'human';
  }
}

function saveAiPlayTiming(timing: AiPlayTiming): void {
  try {
    localStorage.setItem(AI_TIMING_KEY, timing);
  } catch {
    // ignore storage failures
  }
}

function loadGuestProfile(): PlayerProfile | null {
  try {
    const raw = localStorage.getItem(GUEST_PROFILE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.displayName !== 'string') return null;
    return {
      uid: 'guest-local',
      displayName: clampDisplayName(parsed.displayName),
      parish: clampParish(parsed.parish || 'Kingston'),
      avatarIcon: normalizeAvatarIcon(parsed.avatarIcon),
      favoriteCall: clampFavoriteCall(parsed.favoriteCall || 'Buss a Bone!'),
      defaultSlamIntensity:
        parsed.defaultSlamIntensity === 'soft' || parsed.defaultSlamIntensity === 'firm'
          ? parsed.defaultSlamIntensity
          : 'slam',
      soundVolume: typeof parsed.soundVolume === 'number' ? parsed.soundVolume : 0.85,
      soundMuted: Boolean(parsed.soundMuted),
      matchesPlayed: Number(parsed.matchesPlayed) || 0,
      matchesWon: Number(parsed.matchesWon) || 0,
      onlineWins: Number(parsed.onlineWins) || 0,
      sixLoves: Number(parsed.sixLoves) || 0,
      brukUps: Number(parsed.brukUps) || 0,
      isGuest: true,
    };
  } catch {
    return null;
  }
}

function saveGuestProfile(profile: PlayerProfile): void {
  try {
    localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage failures
  }
}

class AppErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#130E0B] p-6 text-center text-amber-50">
          <h1 className="font-display text-2xl font-bold text-amber-300">
            Something went wrong
          </h1>
          <p className="mt-2 max-w-md text-xs text-amber-100/75 break-words">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-5 min-h-[44px] rounded-xl bg-amber-500 px-5 text-sm font-bold text-[#18100A] cursor-pointer"
          >
            Return to App
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function SixLoveApp() {
  const [splashFading, setSplashFading] = useState(false);
  const [splashDone, setSplashDone] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);

  const [screen, setScreen] = useState<AppScreen>('login');
  const [returnScreen, setReturnScreen] = useState<AppScreen>('home');

  const [rulesOpen, setRulesOpen] = useState(false);
  const [aiPlayTiming, setAiPlayTiming] = useState<AiPlayTiming>(() => loadAiPlayTiming());
  const [slamShakeKey, setSlamShakeKey] = useState(0);
  const [activeShout, setActiveShout] = useState<TableEmote | null>(null);
  const shoutTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRegOverridesRef = useRef<{ displayName?: string; parish?: string } | undefined>(
    undefined
  );

  // Initial 3-second themed launch splash screen
  useEffect(() => {
    const fadeTimer = setTimeout(() => {
      setSplashFading(true);
    }, 2700);
    const doneTimer = setTimeout(() => {
      setSplashDone(true);
    }, 3000);
    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(doneTimer);
    };
  }, []);

  // Local Match State
  const [localPlayStyle, setLocalPlayStyle] = useState<'solo' | 'local-pass'>('solo');
  const [localMatch, setLocalMatch] = useState<MatchState | null>(null);
  const [localViewerSeat, setLocalViewerSeat] = useState<number>(0);
  const [privacyLockedForSeat, setPrivacyLockedForSeat] = useState<number | null>(null);
  const [localPaused, setLocalPaused] = useState(false);
  const [localTurnDeadlineMs, setLocalTurnDeadlineMs] = useState<number | null>(null);
  const localPausedTurnRemainingRef = useRef<number | null>(null);
  const recordedMatchIdRef = useRef<string | null>(null);

  // Online Multiplayer State
  const mpClientRef = useRef<MultiplayerClient | null>(null);
  const [wsStatus, setWsStatus] = useState<'disconnected' | 'connecting' | 'connected'>(
    'disconnected'
  );
  const [wsAuthStatus, setWsAuthStatus] = useState<WsAuthStatus>('unauthenticated');
  const [publicRooms, setPublicRooms] = useState<OnlineRoomSummary[]>([]);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoomSnapshot | null>(null);
  const [onlineTurnDeadlineMs, setOnlineTurnDeadlineMs] = useState<number | null>(null);
  const [onlinePauseDeadlineMs, setOnlinePauseDeadlineMs] = useState<number | null>(null);
  const [onlineError, setOnlineError] = useState<string | null>(null);
  const [initialInviteCode, setInitialInviteCode] = useState<string>('');

  // Keep a ref to latest profile so async callbacks always see current data
  const profileRef = useRef<PlayerProfile | null>(profile);
  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  // Sync sound engine whenever profile audio preferences change
  useEffect(() => {
    if (!profile) return;
    soundEngine.setMuted(profile.soundMuted);
    soundEngine.setVolume(profile.soundVolume);
  }, [profile]);

  // Check URL for ?room=CODE invite link
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code && code.trim().length > 0) {
      setInitialInviteCode(code.trim().toUpperCase());
    }
  }, []);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setAuthLoading(true);
        try {
          const loaded = await loadOrCreateUserProfile(
            user,
            pendingRegOverridesRef.current
          );
          pendingRegOverridesRef.current = undefined;
          setProfile(loaded);
          setAuthError(null);
          setScreen((prev) =>
            prev === 'login' ? (initialInviteCode ? 'online-lobby' : 'home') : prev
          );
        } catch (err) {
          setAuthError(
            err instanceof Error ? err.message : 'Unable to load your profile.'
          );
        } finally {
          setAuthLoading(false);
          setAuthReady(true);
        }
      } else {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [initialInviteCode]);

  const handleGoogleAuth = async (overrides?: {
    displayName?: string;
    parish?: string;
  }) => {
    soundEngine.unlock();
    setAuthError(null);
    setOnlineError(null);
    setAuthLoading(true);
    pendingRegOverridesRef.current = overrides;
    try {
      await signInWithGooglePopup();
    } catch (err) {
      pendingRegOverridesRef.current = undefined;
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      const friendlyMsg = msg.includes('popup-closed-by-user')
        ? 'Sign-in popup was closed. Try again or continue as Guest.'
        : msg;
      setAuthError(friendlyMsg);
      if (screen === 'online-lobby') {
        setOnlineError(friendlyMsg);
      }
      setAuthLoading(false);
    }
  };

  const handleGuestContinue = (name: string, parish: string) => {
    soundEngine.unlock();
    const existing = loadGuestProfile();
    const guest: PlayerProfile = existing
      ? {
          ...existing,
          displayName: name !== 'Yard Player' ? clampDisplayName(name) : existing.displayName,
          parish: parish ? clampParish(parish) : existing.parish,
        }
      : {
          uid: 'guest-local',
          displayName: clampDisplayName(name),
          parish: clampParish(parish),
          avatarIcon: 'double-six',
          favoriteCall: 'Buss a Bone!',
          defaultSlamIntensity: 'slam',
          soundVolume: 0.85,
          soundMuted: false,
          matchesPlayed: 0,
          matchesWon: 0,
          onlineWins: 0,
          sixLoves: 0,
          brukUps: 0,
          isGuest: true,
        };
    saveGuestProfile(guest);
    setProfile(guest);
    setScreen(initialInviteCode ? 'online-lobby' : 'home');
  };

  const handleSignOut = async () => {
    mpClientRef.current?.leaveRoom();
    mpClientRef.current?.disconnect();
    setOnlineRoom(null);
    setOnlinePauseDeadlineMs(null);
    setOnlineTurnDeadlineMs(null);
    setLocalMatch(null);
    setLocalPaused(false);
    localPausedTurnRemainingRef.current = null;
    if (!profile?.isGuest) {
      await signOutAccount();
    }
    setProfile(null);
    setScreen('login');
  };

  const handleSaveProfile = async (updates: {
    displayName: string;
    parish: string;
    avatarIcon: JamaicanAvatarIconId;
    favoriteCall: string;
  }) => {
    if (!profile) return;
    const next: PlayerProfile = {
      ...profile,
      displayName: clampDisplayName(updates.displayName),
      parish: clampParish(updates.parish),
      avatarIcon: normalizeAvatarIcon(updates.avatarIcon),
      favoriteCall: clampFavoriteCall(updates.favoriteCall),
    };
    setProfile(next);
    if (next.isGuest) {
      saveGuestProfile(next);
    } else {
      await updateUserProfileDetails(next.uid, updates);
    }
  };

  const persistAudioPrefs = useCallback(
    (patch: Partial<Pick<PlayerProfile, 'soundMuted' | 'soundVolume' | 'defaultSlamIntensity'>>) => {
      setProfile((prev) => {
        if (!prev) return prev;
        const next: PlayerProfile = { ...prev, ...patch };
        if (next.isGuest) {
          saveGuestProfile(next);
        } else {
          updateUserAudioPreferences(next.uid, {
            defaultSlamIntensity: next.defaultSlamIntensity,
            soundVolume: next.soundVolume,
            soundMuted: next.soundMuted,
          }).catch(() => {});
        }
        return next;
      });
    },
    []
  );

  const handleAiPlayTimingChange = useCallback((timing: AiPlayTiming) => {
    setAiPlayTiming(timing);
    saveAiPlayTiming(timing);
  }, []);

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
    (
      match: Pick<MatchState, 'id' | 'status' | 'roundSummary' | 'ruleMode' | 'targetScore'>,
      viewerSeat: number,
      playStyle: PlayStyleMode
    ) => {
      if (match.status !== 'match-over' || !match.roundSummary) return;
      const key = `${match.id}-${match.roundSummary.roundNumber}`;
      if (recordedMatchIdRef.current === key) return;
      recordedMatchIdRef.current = key;

      const currentProfile = profileRef.current;
      if (!currentProfile) return;

      const outcome: 'win' | 'loss' | 'brukup' = match.roundSummary.isBrukUp
        ? 'brukup'
        : match.roundSummary.winnerSeats.includes(viewerSeat)
        ? 'win'
        : 'loss';

      recordMatchOutcomeToCloud(currentProfile, {
        matchId: `${match.id}_${Date.now()}`,
        ruleMode: match.ruleMode,
        playStyle,
        outcome,
        targetScore: match.targetScore,
        isSixLove: match.roundSummary.isSixLove,
      })
        .then((updated) => {
          setProfile(updated);
          if (updated.isGuest) saveGuestProfile(updated);
        })
        .catch(() => {});
    },
    []
  );

  // Initialize WebSocket client when entering online screens
  useEffect(() => {
    if (screen !== 'online-lobby' && screen !== 'online-game') return;
    if (!mpClientRef.current) {
      mpClientRef.current = new MultiplayerClient({
        getIdToken: () => getFreshIdToken(false),
        onStatusChange: (status) => setWsStatus(status),
        onAuthStatusChange: (status) => setWsAuthStatus(status),
        onRoomsList: (rooms) => setPublicRooms(rooms),
        onRoomState: (snapshot) => {
          setOnlineError(null);
          setOnlineRoom(snapshot);
          if (snapshot.pauseState?.isPaused) {
            setOnlineTurnDeadlineMs(null);
            if (typeof snapshot.pauseState.activePauseRemainingMs === 'number') {
              setOnlinePauseDeadlineMs(Date.now() + snapshot.pauseState.activePauseRemainingMs);
            } else {
              setOnlinePauseDeadlineMs(null);
            }
          } else {
            setOnlinePauseDeadlineMs(null);
            if (
              snapshot.match &&
              snapshot.match.status === 'playing' &&
              typeof snapshot.turnRemainingMs === 'number'
            ) {
              setOnlineTurnDeadlineMs(Date.now() + snapshot.turnRemainingMs);
            } else {
              setOnlineTurnDeadlineMs(null);
            }
          }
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
                  } else if (
                    snapshot.match?.roundSummary?.reason === 'blocked' ||
                    snapshot.match?.roundSummary?.isBrukUp
                  ) {
                    soundEngine.playBlockedGame();
                  } else {
                    soundEngine.playDominoVictory();
                  }
                }, 260);
              }
            }
            if (snapshot.match.status === 'match-over') {
              recordStatsIfMatchEnded(snapshot.match, snapshot.seat, 'online');
            }
          } else {
            setScreen((prev) => (prev === 'online-game' ? 'online-lobby' : prev));
          }
        },
        onEmote: (emote) => triggerShout(emote),
        onLeftRoom: () => {
          setOnlineRoom(null);
          setOnlineTurnDeadlineMs(null);
          setOnlinePauseDeadlineMs(null);
          setScreen((prev) => (prev === 'online-game' ? 'online-lobby' : prev));
        },
        onError: (message) => setOnlineError(message),
      });
    }
    mpClientRef.current.connect();
  }, [screen, triggerShout, triggerSlamFeedback, recordStatsIfMatchEnded]);

  // Upgrade active WebSocket authentication immediately when user signs in with Google
  useEffect(() => {
    if (profile && !profile.isGuest && mpClientRef.current) {
      setOnlineError(null);
      void mpClientRef.current.authenticateSocket();
    }
  }, [profile?.uid, profile?.isGuest]);

  useEffect(() => {
    return () => {
      mpClientRef.current?.disconnect();
      if (shoutTimerRef.current) clearTimeout(shoutTimerRef.current);
    };
  }, []);

  // Local Game: Handle AI Turns automatically (pauses indefinitely when localPaused is true)
  useEffect(() => {
    if (screen !== 'local-game' || !localMatch || localMatch.status !== 'playing' || localPaused) {
      return;
    }
    const activeSeat = localMatch.currentTurn;
    const activePlayer = localMatch.players[activeSeat];
    if (!activePlayer.isBot) {
      if (localPlayStyle === 'local-pass' && activeSeat !== localViewerSeat) {
        setLocalViewerSeat(activeSeat);
        setPrivacyLockedForSeat(activeSeat);
      }
      return;
    }

    const delay =
      aiPlayTiming === 'immediate'
        ? 720 + Math.floor(Math.random() * 380)
        : computeHumanLikeAiDelayMs(localMatch, activeSeat);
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
              recordStatsIfMatchEnded(res.nextState, 0, localPlayStyle);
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
              } else if (res.nextState.roundSummary?.isBrukUp) {
                soundEngine.playBlockedGame();
              } else {
                soundEngine.playDominoVictory();
              }
            }, 260);
            if (res.nextState.status === 'match-over') {
              recordStatsIfMatchEnded(res.nextState, 0, localPlayStyle);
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
    localPaused,
    localPlayStyle,
    localViewerSeat,
    aiPlayTiming,
    triggerSlamFeedback,
    recordStatsIfMatchEnded,
  ]);

  // Local Game: 30-Second Human Turn Timer with Automatic Move Selection (freezes while paused)
  useEffect(() => {
    if (
      screen !== 'local-game' ||
      !localMatch ||
      localMatch.status !== 'playing' ||
      privacyLockedForSeat !== null ||
      localPaused
    ) {
      setLocalTurnDeadlineMs(null);
      return;
    }

    const activeSeat = localMatch.currentTurn;
    const activePlayer = localMatch.players[activeSeat];
    if (!activePlayer || activePlayer.isBot) {
      setLocalTurnDeadlineMs(null);
      return;
    }

    const durationMs = localPausedTurnRemainingRef.current ?? TURN_TIMER_MS;
    localPausedTurnRemainingRef.current = null;
    const deadline = Date.now() + durationMs;
    setLocalTurnDeadlineMs(deadline);

    const timer = setTimeout(() => {
      setLocalMatch((prev) => {
        if (!prev || prev.status !== 'playing' || prev.currentTurn !== activeSeat) return prev;
        const decision = chooseAiMove(prev, activeSeat);
        if (decision.action === 'pass') {
          const res = applyPassTurn(prev, activeSeat);
          if (!res.ok) return prev;
          const nextState: MatchState = {
            ...res.nextState,
            lastAction: res.nextState.lastAction
              ? {
                  ...res.nextState.lastAction,
                  message: `Time up — ${prev.players[activeSeat].name} auto-knocked (Pass)`,
                }
              : null,
          };
          soundEngine.playTableKnock();
          if (nextState.status === 'round-over' || nextState.status === 'match-over') {
            setTimeout(() => {
              if (nextState.roundSummary?.isSixLove) {
                soundEngine.playSixLoveHorn();
              } else {
                soundEngine.playBlockedGame();
              }
            }, 260);
            if (nextState.status === 'match-over') {
              recordStatsIfMatchEnded(nextState, 0, localPlayStyle);
            }
          }
          return nextState;
        } else {
          const res = applyPlayTile(prev, activeSeat, decision.tileId, decision.end, 'firm');
          if (!res.ok) return prev;
          const played = res.nextState.lastAction?.tile;
          const nextState: MatchState = {
            ...res.nextState,
            lastAction: res.nextState.lastAction
              ? {
                  ...res.nextState.lastAction,
                  message: played
                    ? `Time up — ${prev.players[activeSeat].name} auto-played [${played.a}|${played.b}]`
                    : `Time up — ${prev.players[activeSeat].name} auto-played`,
                }
              : null,
          };
          triggerSlamFeedback('firm');
          if (nextState.status === 'round-over' || nextState.status === 'match-over') {
            setTimeout(() => {
              if (nextState.roundSummary?.isSixLove) {
                soundEngine.playSixLoveHorn();
              } else if (nextState.roundSummary?.isBrukUp) {
                soundEngine.playBlockedGame();
              } else {
                soundEngine.playDominoVictory();
              }
            }, 260);
            if (nextState.status === 'match-over') {
              recordStatsIfMatchEnded(nextState, 0, localPlayStyle);
            }
          }
          return nextState;
        }
      });
    }, durationMs);

    return () => clearTimeout(timer);
  }, [
    screen,
    localMatch?.id,
    localMatch?.roundNumber,
    localMatch?.board.length,
    localMatch?.currentTurn,
    localMatch?.consecutivePasses,
    localMatch?.status,
    privacyLockedForSeat,
    localPaused,
    localPlayStyle,
    triggerSlamFeedback,
    recordStatsIfMatchEnded,
  ]);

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
    localPausedTurnRemainingRef.current = null;
    setLocalPaused(false);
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

  const handleLocalPause = () => {
    if (!localMatch || localMatch.status !== 'playing' || localPaused) return;
    if (localTurnDeadlineMs !== null) {
      localPausedTurnRemainingRef.current = Math.max(1000, localTurnDeadlineMs - Date.now());
    }
    setLocalPaused(true);
    setLocalTurnDeadlineMs(null);
  };

  const handleLocalResume = () => {
    setLocalPaused(false);
  };

  const handleQuickDeal = () => {
    const name = profile?.displayName || 'You';
    handleStartLocalGame({
      playStyle: 'solo',
      ruleMode: 'partner',
      targetScore: 6,
      humanCount: 1,
      playerNames: [name, 'Buju', 'Rasta Roy', 'Miss Pat'],
    });
  };

  const handleLocalPlayTile = (
    tileId: string,
    end: BoardEnd,
    slamIntensity: SlamIntensity
  ) => {
    if (!localMatch || localPaused) return;
    localPausedTurnRemainingRef.current = null;
    const res = applyPlayTile(localMatch, localViewerSeat, tileId, end, slamIntensity);
    if (!res.ok) return;

    triggerSlamFeedback(slamIntensity);
    setLocalMatch(res.nextState);

    if (res.nextState.status === 'round-over' || res.nextState.status === 'match-over') {
      setTimeout(() => {
        if (res.nextState.roundSummary?.isSixLove) {
          soundEngine.playSixLoveHorn();
        } else if (res.nextState.roundSummary?.isBrukUp) {
          soundEngine.playBlockedGame();
        } else {
          soundEngine.playDominoVictory();
        }
      }, 260);
      if (res.nextState.status === 'match-over') {
        recordStatsIfMatchEnded(res.nextState, 0, localPlayStyle);
      }
    }
  };

  const handleLocalPass = () => {
    if (!localMatch || localPaused) return;
    localPausedTurnRemainingRef.current = null;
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
        recordStatsIfMatchEnded(res.nextState, 0, localPlayStyle);
      }
    }
  };

  const handleLocalNextRound = () => {
    if (!localMatch) return;
    soundEngine.playBoneShuffle();
    localPausedTurnRemainingRef.current = null;
    setLocalPaused(false);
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
    localPausedTurnRemainingRef.current = null;
    setLocalPaused(false);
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

  // Navigate to Profile, Leaderboard, or Settings while remembering where to return
  const openOverlayScreen = (target: 'profile' | 'leaderboard' | 'settings') => {
    if (screen === target) {
      setScreen(returnScreen);
      return;
    }
    if (
      screen !== 'profile' &&
      screen !== 'leaderboard' &&
      screen !== 'settings' &&
      screen !== 'login'
    ) {
      setReturnScreen(screen);
    }
    setScreen(target);
  };

  // Initial 3-second themed launch splash screen (also waits for Firebase auth bootstrap)
  if (!splashDone || !authReady) {
    return <SplashScreen fadingOut={splashFading && authReady} />;
  }

  // Login / Register Entry Screen (NO persistent banner)
  if (!profile || screen === 'login') {
    return (
      <LoginScreen
        loading={authLoading}
        errorMsg={authError}
        onGoogleAuth={handleGoogleAuth}
        onGuestContinue={handleGuestContinue}
      />
    );
  }

  const activeLocalPublicView: PublicMatchView | null = localMatch
    ? toPublicMatchView(localMatch, localViewerSeat)
    : null;

  const bannerSection =
    screen === 'local-game' || screen === 'online-game' ? 'game' : screen;

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#130E0B]">
      {/* Persistent Top Banner on EVERY screen after Login/Register */}
      <AppBanner
        profile={profile}
        activeSection={bannerSection}
        onOpenProfile={() => openOverlayScreen('profile')}
        onOpenLeaderboard={() => openOverlayScreen('leaderboard')}
        onOpenSettings={() => openOverlayScreen('settings')}
        onTapBrand={() => {
          if (screen === 'local-game' || screen === 'online-game') return;
          setScreen('home');
        }}
      />

      {screen === 'home' && (
        <HomeScreen
          profile={profile}
          onQuickDeal={handleQuickDeal}
          onOpenMenu={() => setScreen('menu')}
        />
      )}

      {screen === 'menu' && (
        <MenuScreen
          playerName={profile.displayName}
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
          onBackHome={() => setScreen('home')}
        />
      )}

      {screen === 'online-lobby' && (
        <OnlineLobbyView
          connectionStatus={wsStatus}
          authStatus={wsAuthStatus}
          isGuest={Boolean(profile.isGuest)}
          authLoading={authLoading}
          playerName={profile.displayName}
          publicRooms={publicRooms}
          activeRoom={onlineRoom}
          errorMsg={onlineError}
          initialJoinCode={initialInviteCode}
          onSignInGoogle={() => handleGoogleAuth()}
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
          onBackMenu={() => {
            if (onlineRoom) {
              mpClientRef.current?.leaveRoom();
              setOnlineRoom(null);
            }
            setScreen('menu');
          }}
        />
      )}

      {screen === 'local-game' && activeLocalPublicView && (
        <GameTableView
          match={activeLocalPublicView}
          playStyle={localPlayStyle}
          defaultSlamIntensity={profile.defaultSlamIntensity}
          turnDeadlineMs={localTurnDeadlineMs}
          pauseState={
            {
              isPaused: localPaused,
              pausedBySeat: localPaused ? localViewerSeat : null,
              pausedByName: localPaused
                ? activeLocalPublicView.players[localViewerSeat]?.name ?? profile.displayName
                : null,
              pauseBudgetsMs: null,
              activePauseRemainingMs: null,
            } satisfies PauseStateView
          }
          pauseDeadlineMs={null}
          canResume={true}
          onPauseGame={handleLocalPause}
          onResumeGame={handleLocalResume}
          slamShakeKey={slamShakeKey}
          activeShout={activeShout}
          privacyLockedForSeat={privacyLockedForSeat}
          onUnlockPrivacy={() => setPrivacyLockedForSeat(null)}
          onPlayTile={handleLocalPlayTile}
          onPassTurn={handleLocalPass}
          onNextRound={handleLocalNextRound}
          onRematch={handleLocalRematch}
          onSendCall={handleLocalCall}
          onLeave={() => {
            setLocalMatch(null);
            setLocalTurnDeadlineMs(null);
            setLocalPaused(false);
            localPausedTurnRemainingRef.current = null;
            setPrivacyLockedForSeat(null);
            setScreen('home');
          }}
        />
      )}

      {screen === 'online-game' && onlineRoom?.match && (
        <GameTableView
          match={onlineRoom.match}
          playStyle={'online' as PlayStyleMode}
          defaultSlamIntensity={profile.defaultSlamIntensity}
          roomCode={onlineRoom.code}
          turnDeadlineMs={onlineTurnDeadlineMs}
          pauseState={onlineRoom.pauseState ?? null}
          pauseDeadlineMs={onlinePauseDeadlineMs}
          canResume={Boolean(
            onlineRoom.isHost || onlineRoom.pauseState?.pausedBySeat === onlineRoom.seat
          )}
          tableError={onlineError}
          onPauseGame={() => {
            setOnlineError(null);
            mpClientRef.current?.pauseGame();
          }}
          onResumeGame={() => {
            setOnlineError(null);
            mpClientRef.current?.resumeGame();
          }}
          slamShakeKey={slamShakeKey}
          activeShout={activeShout}
          privacyLockedForSeat={null}
          onUnlockPrivacy={() => {}}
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
            setOnlineTurnDeadlineMs(null);
            setOnlinePauseDeadlineMs(null);
            setScreen('home');
          }}
        />
      )}

      {screen === 'profile' && (
        <ProfileScreen
          profile={profile}
          onSaveProfile={handleSaveProfile}
          onSignOut={handleSignOut}
          onBack={() => setScreen(returnScreen)}
        />
      )}

      {screen === 'leaderboard' && (
        <LeaderboardScreen
          profile={profile}
          onGoOnline={() => {
            soundEngine.unlock();
            setOnlineError(null);
            setScreen('online-lobby');
          }}
          onBack={() => setScreen(returnScreen)}
        />
      )}

      {screen === 'settings' && (
        <SettingsScreen
          muted={profile.soundMuted}
          volume={profile.soundVolume}
          defaultSlamIntensity={profile.defaultSlamIntensity}
          aiPlayTiming={aiPlayTiming}
          onToggleMute={() => persistAudioPrefs({ soundMuted: !profile.soundMuted })}
          onVolumeChange={(soundVolume) => persistAudioPrefs({ soundVolume })}
          onDefaultSlamChange={(defaultSlamIntensity) =>
            persistAudioPrefs({ defaultSlamIntensity })
          }
          onAiPlayTimingChange={handleAiPlayTimingChange}
          onOpenRules={() => setRulesOpen(true)}
          onBack={() => setScreen(returnScreen)}
        />
      )}

      {rulesOpen && <RulesModal onClose={() => setRulesOpen(false)} />}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <SixLoveApp />
    </AppErrorBoundary>
  );
}
