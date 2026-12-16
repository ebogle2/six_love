import React, { useState } from 'react';
import { LogIn, UserPlus } from 'lucide-react';
import { JAMAICAN_PARISHES } from '../firebase';

const HERO_IMAGE = '/src/assets/images/hero_yard_dominoes_1797380901405.jpg';
const CREST_IMAGE = '/src/assets/images/emblem_domino_crest_1797380902751.jpg';

interface LoginScreenProps {
  loading: boolean;
  errorMsg: string | null;
  onGoogleAuth: (opts?: { displayName?: string; parish?: string }) => Promise<void>;
  onGuestContinue: (displayName: string, parish: string) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  loading,
  errorMsg,
  onGoogleAuth,
  onGuestContinue,
}) => {
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [displayName, setDisplayName] = useState('');
  const [parish, setParish] = useState<string>('Kingston');

  const handlePrimaryGoogle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (tab === 'register') {
      await onGoogleAuth({
        displayName: displayName.trim() || undefined,
        parish,
      });
    } else {
      await onGoogleAuth();
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] w-full flex-col items-center justify-center overflow-hidden bg-[#130E0B] px-5 py-8 text-amber-50">
      {/* Full-bleed responsive verandah backdrop */}
      <img
        src={HERO_IMAGE}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center opacity-45 select-none"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#130E0B]/75 via-[#130E0B]/80 to-[#130E0B]"
      />

      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* Crest & Title */}
        <div className="flex flex-col items-center text-center">
          <img
            src={CREST_IMAGE}
            alt="Six-Love Jamaican Dominoes crest"
            referrerPolicy="no-referrer"
            className="h-20 w-20 rounded-2xl border border-amber-300/35 object-cover shadow-2xl"
          />
          <h1 className="mt-4 font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-amber-50">
            Six-Love
          </h1>
          <p className="mt-1 text-sm text-amber-100/70">
            Authentic Jamaican Double-Six Dominoes
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-3xl border border-amber-200/15 bg-[#1B1410]/95 p-6 shadow-2xl backdrop-blur-md">
          {/* Login / Register Switcher */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#130E0B] p-1">
            <button
              type="button"
              onClick={() => setTab('login')}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                tab === 'login'
                  ? 'bg-amber-500 text-[#18100A]'
                  : 'text-amber-100/70 hover:text-amber-50'
              }`}
            >
              Login
            </button>
            <button
              type="button"
              onClick={() => setTab('register')}
              className={`min-h-[44px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                tab === 'register'
                  ? 'bg-amber-500 text-[#18100A]'
                  : 'text-amber-100/70 hover:text-amber-50'
              }`}
            >
              Register
            </button>
          </div>

          <form onSubmit={handlePrimaryGoogle} className="mt-5 space-y-4">
            {tab === 'login' ? (
              <p className="text-sm leading-relaxed text-amber-100/75">
                Sign in with your Google account to sync your yard profile, audio settings, and
                lifetime match record across devices.
              </p>
            ) : (
              <div className="space-y-3.5">
                <p className="text-xs leading-relaxed text-amber-100/70">
                  Pick your table name and home parish, then register with Google to save your
                  Six-Love profile.
                </p>
                <div>
                  <label
                    htmlFor="reg-display-name"
                    className="block text-xs font-medium text-amber-100/75 mb-1.5"
                  >
                    Yard Display Name
                  </label>
                  <input
                    id="reg-display-name"
                    type="text"
                    maxLength={24}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Yard Boss"
                    className="w-full min-h-[44px] rounded-xl border border-amber-100/15 bg-[#130E0B] px-3.5 py-2.5 text-sm text-amber-50 placeholder:text-amber-100/35 focus:border-amber-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-parish"
                    className="block text-xs font-medium text-amber-100/75 mb-1.5"
                  >
                    Home Parish
                  </label>
                  <select
                    id="reg-parish"
                    value={parish}
                    onChange={(e) => setParish(e.target.value)}
                    className="w-full min-h-[44px] rounded-xl border border-amber-100/15 bg-[#130E0B] px-3.5 py-2.5 text-sm text-amber-50 focus:border-amber-400 focus:outline-none"
                  >
                    {JAMAICAN_PARISHES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/35 bg-red-950/40 px-3.5 py-2.5 text-xs text-red-200"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
            >
              {tab === 'login' ? (
                <LogIn className="h-4 w-4" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              <span>
                {loading
                  ? 'Connecting...'
                  : tab === 'login'
                  ? 'Sign In with Google'
                  : 'Register with Google'}
              </span>
            </button>
          </form>

          <div className="mt-4 border-t border-amber-100/10 pt-4">
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                onGuestContinue(displayName.trim() || 'Yard Player', parish)
              }
              className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-amber-200/15 bg-[#241B15] px-4 py-2.5 text-xs font-semibold text-amber-100/85 transition-colors hover:bg-amber-100/10 cursor-pointer"
            >
              Continue as Guest (Local Device)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
