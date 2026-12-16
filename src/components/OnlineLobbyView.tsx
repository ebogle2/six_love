import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, RefreshCw, Users, Wifi, WifiOff } from 'lucide-react';
import type { OnlineRoomSnapshot } from '../services/multiplayerClient';
import type { GameRuleMode, OnlineRoomSummary } from '../shared/dominoTypes';

interface OnlineLobbyViewProps {
  connectionStatus: 'disconnected' | 'connecting' | 'connected';
  playerName: string;
  onPlayerNameChange: (name: string) => void;
  publicRooms: OnlineRoomSummary[];
  activeRoom: OnlineRoomSnapshot | null;
  errorMsg: string | null;
  initialJoinCode?: string;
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
  onBackHome: () => void;
}

export const OnlineLobbyView: React.FC<OnlineLobbyViewProps> = ({
  connectionStatus,
  playerName,
  onPlayerNameChange,
  publicRooms,
  activeRoom,
  errorMsg,
  initialJoinCode = '',
  onRefreshRooms,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onSwapSeat,
  onUpdateRoomOptions,
  onStartMatch,
  onBackHome,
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
    <div className="min-h-screen bg-[#130E0B] text-amber-50">
      {/* Top Bar */}
      <header className="border-b border-amber-100/10 bg-[#18120E]">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-5 sm:px-8">
          <button
            type="button"
            onClick={activeRoom ? onLeaveRoom : onBackHome}
            className="inline-flex items-center gap-2 text-sm font-medium text-amber-100/80 transition-colors hover:text-amber-50 whitespace-nowrap cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            {activeRoom ? 'Leave Waiting Room' : 'Back to Home'}
          </button>

          <span className="font-display text-lg font-bold tracking-tight text-amber-50 whitespace-nowrap">
            Online Yard Lounge
          </span>

          <div className="flex items-center gap-2 text-xs font-medium whitespace-nowrap">
            {connectionStatus === 'connected' ? (
              <>
                <Wifi className="h-4 w-4 text-emerald-400" />
                <span className="text-emerald-300">Live Server</span>
              </>
            ) : (
              <>
                <WifiOff className="h-4 w-4 text-amber-400" />
                <span className="text-amber-300">
                  {connectionStatus === 'connecting' ? 'Connecting...' : 'Reconnecting...'}
                </span>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-5 sm:px-8 py-8 sm:py-10">
        {errorMsg && (
          <div
            role="alert"
            className="mb-6 rounded-xl border border-red-500/35 bg-red-950/35 px-4 py-3 text-sm text-red-200"
          >
            {errorMsg}
          </div>
        )}

        {/* Active Waiting Room View */}
        {activeRoom ? (
          <div className="space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-amber-100/10 pb-6">
              <div>
                <p className="text-xs font-medium text-amber-400">
                  {activeRoom.ruleMode === 'partner' ? 'Partner 2v2' : 'Cut-Throat'} · First to{' '}
                  {activeRoom.targetScore} · {activeRoom.isPublic ? 'Public Table' : 'Private Table'}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-4">
                  <h1 className="font-mono text-4xl font-bold tracking-[0.18em] text-amber-50 tabular-nums">
                    {activeRoom.code}
                  </h1>
                  <button
                    type="button"
                    onClick={() => handleCopyInvite(activeRoom.code)}
                    className="inline-flex items-center gap-2 rounded-lg border border-amber-300/25 bg-amber-500/10 px-4 py-2 text-xs font-semibold text-amber-200 transition-colors hover:bg-amber-500/20 cursor-pointer whitespace-nowrap"
                  >
                    {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copiedLink ? 'Invite Link Copied' : 'Copy Invite Link'}
                  </button>
                </div>
                <p className="mt-2 text-sm text-amber-100/65">
                  Share this 4-character table code with friends on another device or browser tab.
                  Click any open seat to switch partners before dealing.
                </p>
              </div>

              {activeRoom.isHost && (
                <button
                  type="button"
                  onClick={onStartMatch}
                  className="rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 cursor-pointer whitespace-nowrap shrink-0"
                >
                  Wash & Deal Bones
                </button>
              )}
            </div>

            {/* 4-Seat Table Arrangement */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
              <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                      className={`rounded-xl border p-5 transition-colors ${
                        isMe
                          ? 'bg-[#261C15] border-amber-400/50'
                          : 'bg-[#1B1410] border-amber-100/12'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs text-amber-100/55">
                        <span>{teamLabel}</span>
                        <span>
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

                      <div className="mt-3 flex items-center justify-between gap-3">
                        <span className="font-display text-lg font-bold text-amber-50 truncate">
                          {slot.occupied
                            ? slot.name
                            : activeRoom.fillWithBots
                            ? 'Yard AI Bot (Auto-Fill)'
                            : 'Waiting for Player'}
                        </span>
                        {canTakeSeat && (
                          <button
                            type="button"
                            onClick={() => onSwapSeat(slot.seat)}
                            className="rounded-lg border border-amber-200/20 px-3 py-1.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/15 cursor-pointer whitespace-nowrap"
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
              <div className="rounded-xl border border-amber-100/12 bg-[#1B1410] p-5 space-y-5">
                <h2 className="font-display text-base font-bold text-amber-50">
                  Table Settings
                </h2>

                <div>
                  <label className="block text-xs font-medium text-amber-100/65 mb-2">
                    Format
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#130E0B] p-1">
                    {(['partner', 'cutthroat'] as GameRuleMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        disabled={!activeRoom.isHost}
                        onClick={() => onUpdateRoomOptions({ ruleMode: mode })}
                        className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                          activeRoom.ruleMode === mode
                            ? 'bg-amber-500 text-[#18100A]'
                            : 'text-amber-100/70 hover:text-amber-50'
                        }`}
                      >
                        {mode === 'partner' ? 'Partner 2v2' : 'Cut-Throat'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-amber-100/65 mb-2">
                    Winning Score
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#130E0B] p-1">
                    {([6, 3] as Array<6 | 3>).map((pts) => (
                      <button
                        key={pts}
                        type="button"
                        disabled={!activeRoom.isHost}
                        onClick={() => onUpdateRoomOptions({ targetScore: pts })}
                        className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                          activeRoom.targetScore === pts
                            ? 'bg-amber-500 text-[#18100A]'
                            : 'text-amber-100/70 hover:text-amber-50'
                        }`}
                      >
                        {pts === 6 ? 'First to 6' : 'Quick 3'}
                      </button>
                    ))}
                  </div>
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
                  <p className="text-xs text-amber-300/80">
                    Waiting for the table host to wash and deal the bones.
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          /* Pre-Room Online Browser & Host Form */
          <div className="space-y-8">
            <div className="max-w-md">
              <label
                htmlFor="online-player-name"
                className="block text-xs font-medium text-amber-100/70 mb-2"
              >
                Your Table Name
              </label>
              <input
                id="online-player-name"
                type="text"
                maxLength={18}
                value={playerName}
                onChange={(e) => onPlayerNameChange(e.target.value)}
                placeholder="Enter your name"
                className="w-full rounded-xl border border-amber-100/15 bg-[#1B1410] px-4 py-2.5 text-sm text-amber-50 placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
              {/* Column 1: Host New Table */}
              <section className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-6 space-y-5">
                <div>
                  <h2 className="font-display text-xl font-bold text-amber-50">
                    Host a New Table
                  </h2>
                  <p className="mt-1 text-sm text-amber-100/65">
                    Generate a 4-character code to invite friends or open seats to the yard.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <span className="block text-xs font-medium text-amber-100/65 mb-2">
                      Ruleset
                    </span>
                    <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#130E0B] p-1">
                      <button
                        type="button"
                        onClick={() => setRuleMode('partner')}
                        className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          ruleMode === 'partner'
                            ? 'bg-amber-500 text-[#18100A]'
                            : 'text-amber-100/70 hover:text-amber-50'
                        }`}
                      >
                        Partner 2v2
                      </button>
                      <button
                        type="button"
                        onClick={() => setRuleMode('cutthroat')}
                        className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          ruleMode === 'cutthroat'
                            ? 'bg-amber-500 text-[#18100A]'
                            : 'text-amber-100/70 hover:text-amber-50'
                        }`}
                      >
                        Cut-Throat
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-amber-100/65 mb-2">
                      Match Target
                    </span>
                    <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#130E0B] p-1">
                      <button
                        type="button"
                        onClick={() => setTargetScore(6)}
                        className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          targetScore === 6
                            ? 'bg-amber-500 text-[#18100A]'
                            : 'text-amber-100/70 hover:text-amber-50'
                        }`}
                      >
                        Six-Love (6)
                      </button>
                      <button
                        type="button"
                        onClick={() => setTargetScore(3)}
                        className={`rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                          targetScore === 3
                            ? 'bg-amber-500 text-[#18100A]'
                            : 'text-amber-100/70 hover:text-amber-50'
                        }`}
                      >
                        Quick (3)
                      </button>
                    </div>
                  </div>
                </div>

                <div className="space-y-3 pt-1">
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
                  onClick={() =>
                    onCreateRoom({
                      playerName: playerName.trim() || 'Yard Host',
                      ruleMode,
                      targetScore,
                      isPublic,
                      fillWithBots,
                    })
                  }
                  className="w-full rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 cursor-pointer"
                >
                  Create Online Table
                </button>
              </section>

              {/* Column 2: Join by Code & Live Public Rooms */}
              <section className="rounded-2xl border border-amber-100/12 bg-[#1B1410] p-6 space-y-6">
                <div>
                  <h2 className="font-display text-xl font-bold text-amber-50">
                    Join a Table
                  </h2>
                  <p className="mt-1 text-sm text-amber-100/65">
                    Enter a friend’s table code or pick an open game below.
                  </p>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!joinCode.trim()) return;
                      onJoinRoom(joinCode, playerName.trim() || 'Yard Guest');
                    }}
                    className="mt-4 flex gap-2.5"
                  >
                    <input
                      type="text"
                      maxLength={6}
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder="CODE (e.g. KGN7)"
                      className="flex-1 rounded-xl border border-amber-100/15 bg-[#130E0B] px-4 py-2.5 font-mono text-sm uppercase tracking-widest text-amber-50 placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-[#18100A] transition-colors hover:bg-amber-400 cursor-pointer whitespace-nowrap"
                    >
                      Join Table
                    </button>
                  </form>
                </div>

                <div className="border-t border-amber-100/10 pt-5">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold text-amber-100/75">
                      Open Public Tables ({publicRooms.length})
                    </span>
                    <button
                      type="button"
                      onClick={onRefreshRooms}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Refresh
                    </button>
                  </div>

                  {publicRooms.length === 0 ? (
                    <div className="rounded-xl bg-[#130E0B] p-6 text-center text-xs text-amber-100/55">
                      No open public tables right now. Host a table on the left and share the code.
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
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
                              <div className="mt-0.5 flex items-center gap-2 text-[11px] text-amber-100/55">
                                <span>
                                  {room.ruleMode === 'partner' ? 'Partner 2v2' : 'Cut-Throat'}
                                </span>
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
                              disabled={!joinable}
                              onClick={() =>
                                onJoinRoom(room.code, playerName.trim() || 'Yard Guest')
                              }
                              className="rounded-lg bg-amber-500/90 px-3.5 py-1.5 text-xs font-semibold text-[#18100A] transition-colors hover:bg-amber-400 disabled:bg-amber-100/10 disabled:text-amber-100/40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                            >
                              {joinable ? 'Join' : 'In Play'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
