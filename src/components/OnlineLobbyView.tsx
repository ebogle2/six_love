import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Lock,
  RefreshCw,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { OnlineRoomSnapshot, WsAuthStatus } from '../services/multiplayerClient';
import type { GameRuleMode, OnlineRoomSummary } from '../shared/dominoTypes';

interface OnlineLobbyViewProps {
  connectionStatus: 'disconnected' | 'connecting' | 'connected';
  authStatus: WsAuthStatus;
  isGuest: boolean;
  authLoading?: boolean;
  playerName: string;
  publicRooms: OnlineRoomSummary[];
  activeRoom: OnlineRoomSnapshot | null;
  errorMsg: string | null;
  initialJoinCode?: string;
  onSignInGoogle: () => Promise<void>;
  onRefreshRooms: () => void;
  onCreateRoom: (opts: {
    playerName: string;
    ruleMode: GameRuleMode;
    targetScore: 6 | 3;
    isPublic: boolean;
    fillWithBots: boolean;
  }) => void;
  onJoinRoom: (code: string, playerName: string) => void;
  onLeaveRoom: () => void;
  onSwapSeat: (seat: number) => void;
  onUpdateRoomOptions: (opts: {
    fillWithBots?: boolean;
    ruleMode?: GameRuleMode;
    targetScore?: 6 | 3;
  }) => void;
  onStartMatch: () => void;
  onBackMenu: () => void;
}

const RULE_LABELS: Record<GameRuleMode, string> = {
  partner: 'Partner 2v2',
  cutthroat: 'Cut-Throat',
  brukup: 'Bruk-up',
};

export const OnlineLobbyView: React.FC<OnlineLobbyViewProps> = ({
  connectionStatus,
  authStatus,
  isGuest,
  authLoading = false,
  playerName,
  publicRooms,
  activeRoom,
  errorMsg,
  initialJoinCode = '',
  onSignInGoogle,
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSwapSeat,
  onUpdateRoomOptions,
  onStartMatch,
  onBackMenu,
}) => {
  const [joinCode, setJoinCode] = useState(initialJoinCode);
  const [ruleMode, setRuleMode] = useState<GameRuleMode>('partner');
  const [targetScore, setTargetScore] = useState<6 | 3>(6);
  const [isPublic, setIsPublic] = useState(true);
  const [fillWithBots, setFillWithBots] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleCopyInvite = async (code: string) => {
    try {
      const url = `${window.location.origin}${window.location.pathname}?room=${code}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <main className="flex-1 w-full overflow-y-auto bg-[#130E0B] text-amber-50">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6">
        {/* Compact Sub-Header Bar */}
        <div className="flex items-center justify-between gap-4 border-b border-amber-100/10 pb-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={activeRoom ? onLeaveRoom : onBackMenu}
              aria-label="Go back"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-amber-100/12 bg-[#1B1410] text-amber-100/85 hover:bg-amber-100/10 cursor-pointer shrink-0"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-amber-50 truncate">
                {activeRoom ? `Waiting Room · ${activeRoom.code}` : 'Online Yard Lounge'}
              </h1>
              <p className="text-xs text-amber-100/60 truncate">
                Playing as {playerName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-medium whitespace-nowrap shrink-0">
            {connectionStatus === 'connected' ? (
              <>
                {authStatus === 'verified' ? (
                  <ShieldCheck className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Wifi className="h-4 w-4 text-emerald-400" />
                )}
                <span className="text-emerald-300">
                  {authStatus === 'verified'
                    ? 'Live · Verified'
                    : authStatus === 'verifying'
                    ? 'Live · Verifying'
                    : 'Live · Guest'}
                </span>
              </>
            ) : (
              <>
                <WifiOff className="h-4 w-4 text-amber-400" />
                <span className="text-amber-300">
                  {connectionStatus === 'connecting' ? 'Connecting' : 'Offline'}
                </span>
              </>
            )}
          </div>
        </div>

        {isGuest && !activeRoom && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-amber-400/30 bg-amber-500/10 p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-5 w-5 text-amber-300 shrink-0" />
              <div>
                <h2 className="font-display text-sm font-bold text-amber-100">
                  Google Sign-In Required for Online Tables
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-amber-100/75">
                  You can browse live tables as a Guest, but hosting or taking a seat online
                  requires a verified Google account to protect player seats and match stats.
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={authLoading}
              onClick={() => void onSignInGoogle()}
              className="min-h-[44px] rounded-xl bg-amber-500 px-5 py-2.5 text-xs font-bold text-[#18100A] transition-colors hover:bg-amber-400 disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
            >
              {authLoading ? 'Signing in...' : 'Sign In with Google'}
            </button>
          </div>
        )}

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl border border-red-500/35 bg-red-950/35 px-4 py-3 text-sm text-red-200"
          >
            {errorMsg}
          </div>
        )}

        {/* Active Waiting Room View */}
        {activeRoom ? (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 rounded-2xl border border-amber-100/12 bg-[#1B1410] p-5">
              <div>
                <p className="text-xs font-medium text-amber-400">
                  {RULE_LABELS[activeRoom.ruleMode]} · First to {activeRoom.targetScore} ·{' '}
                  {activeRoom.isPublic ? 'Public Table' : 'Private Table'}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <span className="font-mono text-3xl sm:text-4xl font-bold tracking-[0.18em] text-amber-50 tabular-nums">
                    {activeRoom.code}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyInvite(activeRoom.code)}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-300/25 bg-amber-500/10 px-4 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
                  >
                    {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiedLink ? 'Invite Copied' : 'Copy Invite Link'}
                  </button>
                </div>
                <p className="mt-2 text-xs text-amber-100/65">
                  Share this 4-character code with friends. Tap any open seat below to switch
                  chairs before dealing.
                </p>
              </div>

              {activeRoom.isHost && (
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="min-h-[48px] rounded-xl bg-emerald-600 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-500 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Wash & Deal Bones
                </button>
              )}
            </div>

            {/* 4-Seat Table Arrangement */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {activeRoom.slots.map((slot) => {
                  const isMe = slot.seat === activeRoom.seat;
                  const teamLabel =
                    activeRoom.ruleMode === 'partner'
                      ? slot.seat % 2 === 0
                        ? 'Team 1 (Seats 1 & 3)'
                        : 'Team 2 (Seats 2 & 4)'
                      : `Seat ${slot.seat + 1}`;
                  const canTakeSeat = !slot.occupied;
                  return (
                    <div
                      key={slot.seat}
                      className={`rounded-2xl border p-4 transition-colors ${
                        isMe
                          ? 'bg-[#261C15] border-amber-400/50'
                          : 'bg-[#1B1410] border-amber-100/12'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-amber-100/55">
                        <span className="min-w-0 truncate">{teamLabel}</span>
                        <span className="shrink-0 whitespace-nowrap">
                          {slot.isHost
                            ? 'Host'
                            : slot.occupied
                            ? isMe
                              ? 'You'
                              : 'Ready'
                            : activeRoom.fillWithBots
                            ? 'AI Reserve'
                            : 'Open'}
                        </span>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between gap-3">
                        <span className="font-display text-base font-bold text-amber-50 truncate">
                          {slot.occupied
                            ? slot.name
                            : activeRoom.fillWithBots
                            ? 'Yard AI (Auto-Fill)'
                            : 'Waiting for Player'}
                        </span>
                        {canTakeSeat && (
                          <button
                            type="button"
                            onClick={() => onSwapSeat(slot.seat)}
                            className="min-h-[40px] rounded-lg border border-amber-200/20 px-3 text-xs font-semibold text-amber-200 hover:bg-amber-500/15 cursor-pointer whitespace-nowrap"
                          >
                            Sit Here
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Host Settings Panel */}
              <div className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-5 space-y-4">
                <h2 className="font-display text-base font-bold text-amber-50">
                  Table Ruleset
                </h2>

                <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#130E0B] p-1">
                  {(['partner', 'cutthroat', 'brukup'] as GameRuleMode[]).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      disabled={!activeRoom.isHost}
                      onClick={() => onUpdateRoomOptions({ ruleMode: mode })}
                      className={`min-h-[40px] rounded-lg px-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default whitespace-nowrap ${
                        activeRoom.ruleMode === mode
                          ? 'bg-amber-500 text-[#18100A]'
                          : 'text-amber-100/70 hover:text-amber-50'
                      }`}
                    >
                      {RULE_LABELS[mode]}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#130E0B] p-1">
                  {([6, 3] as Array<6 | 3>).map((pts) => (
                    <button
                      key={pts}
                      type="button"
                      disabled={!activeRoom.isHost}
                      onClick={() => onUpdateRoomOptions({ targetScore: pts })}
                      className={`min-h-[40px] rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                        activeRoom.targetScore === pts
                          ? 'bg-amber-100/18 text-amber-50'
                          : 'text-amber-100/65 hover:text-amber-100'
                      }`}
                    >
                      {pts === 6 ? 'First to 6' : 'Quick 3'}
                    </button>
                  ))}
                </div>

                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!activeRoom.isHost}
                    checked={activeRoom.fillWithBots}
                    onChange={(e) =>
                      onUpdateRoomOptions({ fillWithBots: e.target.checked })
                    }
                    className="mt-0.5 h-4 w-4 accent-amber-500"
                  />
                  <span className="text-xs leading-relaxed text-amber-100/80">
                    Fill empty seats with Yard AI bots when starting with fewer than 4 human players.
                  </span>
                </label>

                {!activeRoom.isHost && (
                  <p className="text-xs text-amber-300/85">
                    Waiting for the table host to deal the bones.
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Pre-Room Online Browser & Host Form */
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            {/* Column 1: Host New Table */}
            <section className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-amber-50">
                  Host a New Table
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-amber-100/65">
                  Generate a 4-character invite code for friends or open seats in the live lounge.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <span className="block text-xs font-medium text-amber-100/65 mb-2">
                    Ruleset
                  </span>
                  <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#130E0B] p-1">
                    {(['partner', 'cutthroat', 'brukup'] as GameRuleMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => setRuleMode(mode)}
                        className={`min-h-[44px] rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          ruleMode === mode
                            ? 'bg-amber-500 text-[#18100A]'
                            : 'text-amber-100/70 hover:text-amber-50'
                        }`}
                      >
                        {RULE_LABELS[mode]}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-amber-100/65 mb-2">
                    Match Target
                  </span>
                  <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#130E0B] p-1">
                    <button
                      type="button"
                      onClick={() => setTargetScore(6)}
                      className={`min-h-[44px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        targetScore === 6
                          ? 'bg-amber-100/18 text-amber-50'
                          : 'text-amber-100/65 hover:text-amber-100'
                      }`}
                    >
                      First to 6 (Six-Love)
                    </button>
                    <button
                      type="button"
                      onClick={() => setTargetScore(3)}
                      className={`min-h-[44px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        targetScore === 3
                          ? 'bg-amber-100/18 text-amber-50'
                          : 'text-amber-100/65 hover:text-amber-100'
                      }`}
                    >
                      Quick 3
                    </button>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPublic}
                    onChange={(e) => setIsPublic(e.target.checked)}
                    className="h-4 w-4 accent-amber-500"
                  />
                  <span className="text-xs text-amber-100/80">
                    List table publicly in the live lounge
                  </span>
                </label>
                <label className="flex items-center gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fillWithBots}
                    onChange={(e) => setFillWithBots(e.target.checked)}
                    className="h-4 w-4 accent-amber-500"
                  />
                  <span className="text-xs text-amber-100/80">
                    Allow starting with Yard AI filling remaining seats
                  </span>
                </label>
              </div>

              <button
                type="button"
                disabled={isGuest}
                onClick={() =>
                  onCreateRoom({
                    playerName: playerName.trim() || 'Yard Host',
                    ruleMode,
                    targetScore,
                    isPublic,
                    fillWithBots,
                  })
                }
                className="min-h-[48px] w-full rounded-xl bg-emerald-600 px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-emerald-500 disabled:bg-emerald-950/60 disabled:text-emerald-200/45 cursor-pointer disabled:cursor-not-allowed"
              >
                {isGuest ? 'Sign In to Create Table' : 'Create Online Table'}
              </button>
            </section>

            {/* Column 2: Join by Code & Live Public Rooms */}
            <section className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-5 sm:p-6 space-y-5">
              <div>
                <h2 className="font-display text-lg font-bold text-amber-50">
                  Join a Table
                </h2>
                <p className="mt-1 text-xs text-amber-100/65">
                  Enter a 4-character table code or join an open game below.
                </p>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!joinCode.trim()) return;
                    onJoinRoom(joinCode, playerName.trim() || 'Yard Guest');
                  }}
                  className="mt-3.5 flex gap-2"
                >
                  <input
                    type="text"
                    maxLength={6}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="CODE (e.g. KGN7)"
                    className="min-h-[46px] flex-1 min-w-0 rounded-xl border border-amber-100/15 bg-[#130E0B] px-3.5 font-mono text-sm uppercase tracking-widest text-amber-50 placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isGuest || !joinCode.trim()}
                    className="min-h-[46px] rounded-xl bg-amber-500 px-5 text-sm font-bold text-[#18100A] transition-colors hover:bg-amber-400 disabled:bg-amber-100/10 disabled:text-amber-100/40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    Join
                  </button>
                </form>
              </div>

              <div className="border-t border-amber-100/10 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-semibold text-amber-100/75">
                    Open Public Tables ({publicRooms.length})
                  </span>
                  <button
                    type="button"
                    onClick={onRefreshRooms}
                    className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Refresh
                  </button>
                </div>

                {publicRooms.length === 0 ? (
                  <div className="rounded-xl bg-[#130E0B] p-5 text-center text-xs text-amber-100/55">
                    No open public tables right now. Host a table to invite friends.
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                    {publicRooms.map((room) => {
                      const joinable = room.status === 'lobby' && room.humanCount < 4;
                      return (
                        <div
                          key={room.code}
                          className="flex items-center justify-between gap-3 rounded-xl bg-[#130E0B] px-4 py-3 border border-amber-100/8"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-sm font-bold text-amber-300">
                                {room.code}
                              </span>
                              <span className="text-xs font-medium text-amber-50 truncate">
                                {room.hostName}’s Table
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-amber-100/55">
                              <span>{RULE_LABELS[room.ruleMode]}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                First to {room.targetScore}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                <Users className="h-3 w-3" />
                                {room.humanCount}/4
                              </span>
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={!joinable || isGuest}
                            onClick={() =>
                              onJoinRoom(room.code, playerName.trim() || 'Yard Guest')
                            }
                            className="min-h-[40px] rounded-lg bg-amber-500/90 px-3.5 text-xs font-bold text-[#18100A] transition-colors hover:bg-amber-400 disabled:bg-amber-100/10 disabled:text-amber-100/40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                          >
                            {!joinable ? 'In Play' : isGuest ? 'Sign In' : 'Join'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
};
