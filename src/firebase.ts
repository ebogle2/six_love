import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { GameRuleMode, PlayStyleMode, SlamIntensity } from './shared/dominoTypes';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export const JAMAICAN_PARISHES = [
  'Kingston',
  'St. Andrew',
  'St. Catherine',
  'St. James',
  'Manchester',
  'Clarendon',
  'St. Ann',
  'Westmoreland',
  'Portland',
  'St. Elizabeth',
  'St. Mary',
  'St. Thomas',
  'Trelawny',
  'Hanover',
  'Diaspora',
] as const;

export interface PlayerProfile {
  uid: string;
  displayName: string;
  parish: string;
  favoriteCall: string;
  defaultSlamIntensity: SlamIntensity;
  soundVolume: number;
  soundMuted: boolean;
  matchesPlayed: number;
  matchesWon: number;
  sixLoves: number;
  brukUps: number;
  isGuest?: boolean;
}

export interface MatchHistoryItem {
  id: string;
  ownerId: string;
  ruleMode: GameRuleMode;
  playStyle: PlayStyleMode;
  outcome: 'win' | 'loss' | 'brukup';
  targetScore: 3 | 6;
  isSixLove: boolean;
  playedAtMs: number;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export function clampDisplayName(raw: string): string {
  const cleaned = raw.trim().replace(/\s+/g, ' ').slice(0, 24);
  return cleaned.length > 0 ? cleaned : 'Yard Player';
}

export function clampParish(raw: string): string {
  const cleaned = raw.trim().slice(0, 32);
  return cleaned.length > 0 ? cleaned : 'Kingston';
}

export function clampFavoriteCall(raw: string): string {
  const cleaned = raw.trim().slice(0, 32);
  return cleaned.length > 0 ? cleaned : 'Buss a Bone!';
}

export async function signInWithGooglePopup(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

export async function getFreshIdToken(forceRefresh = false): Promise<string | null> {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken(forceRefresh);
  } catch {
    return null;
  }
}

export async function loadOrCreateUserProfile(
  user: User,
  overrides?: { displayName?: string; parish?: string }
): Promise<PlayerProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        uid: user.uid,
        displayName: typeof data.displayName === 'string' ? data.displayName : clampDisplayName(user.displayName || 'Yard Player'),
        parish: typeof data.parish === 'string' ? data.parish : 'Kingston',
        favoriteCall: typeof data.favoriteCall === 'string' ? data.favoriteCall : 'Buss a Bone!',
        defaultSlamIntensity:
          data.defaultSlamIntensity === 'soft' || data.defaultSlamIntensity === 'firm'
            ? data.defaultSlamIntensity
            : 'slam',
        soundVolume: typeof data.soundVolume === 'number' ? data.soundVolume : 0.85,
        soundMuted: Boolean(data.soundMuted),
        matchesPlayed: typeof data.matchesPlayed === 'number' ? data.matchesPlayed : 0,
        matchesWon: typeof data.matchesWon === 'number' ? data.matchesWon : 0,
        sixLoves: typeof data.sixLoves === 'number' ? data.sixLoves : 0,
        brukUps: typeof data.brukUps === 'number' ? data.brukUps : 0,
      };
    }

    const initial: PlayerProfile = {
      uid: user.uid,
      displayName: clampDisplayName(overrides?.displayName || user.displayName || 'Yard Player'),
      parish: clampParish(overrides?.parish || 'Kingston'),
      favoriteCall: 'Buss a Bone!',
      defaultSlamIntensity: 'slam',
      soundVolume: 0.85,
      soundMuted: false,
      matchesPlayed: 0,
      matchesWon: 0,
      sixLoves: 0,
      brukUps: 0,
    };

    await setDoc(ref, {
      ...initial,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return initial;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserProfileDetails(
  uid: string,
  updates: {
    displayName: string;
    parish: string;
    favoriteCall: string;
  }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clampDisplayName(updates.displayName),
      parish: clampParish(updates.parish),
      favoriteCall: clampFavoriteCall(updates.favoriteCall),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserAudioPreferences(
  uid: string,
  prefs: {
    defaultSlamIntensity: SlamIntensity;
    soundVolume: number;
    soundMuted: boolean;
  }
): Promise<void> {
  const path = `users/${uid}`;
  const clampedVol = Math.max(0, Math.min(1, Number(prefs.soundVolume) || 0));
  try {
    await updateDoc(doc(db, 'users', uid), {
      defaultSlamIntensity: prefs.defaultSlamIntensity,
      soundVolume: clampedVol,
      soundMuted: Boolean(prefs.soundMuted),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordMatchOutcomeToCloud(
  profile: PlayerProfile,
  entry: {
    matchId: string;
    ruleMode: GameRuleMode;
    playStyle: PlayStyleMode;
    outcome: 'win' | 'loss' | 'brukup';
    targetScore: 3 | 6;
    isSixLove: boolean;
  }
): Promise<PlayerProfile> {
  const safeMatchId = entry.matchId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `m_${Date.now()}`;
  const nextProfile: PlayerProfile = {
    ...profile,
    matchesPlayed: profile.matchesPlayed + 1,
    matchesWon: profile.matchesWon + (entry.outcome === 'win' ? 1 : 0),
    sixLoves: profile.sixLoves + (entry.outcome === 'win' && entry.isSixLove ? 1 : 0),
    brukUps: profile.brukUps + (entry.outcome === 'brukup' ? 1 : 0),
  };

  if (profile.isGuest || !auth.currentUser) {
    return nextProfile;
  }

  const uid = auth.currentUser.uid;
  const batchPath = `users/${uid} + users/${uid}/matchHistory/${safeMatchId}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid), {
      matchesPlayed: nextProfile.matchesPlayed,
      matchesWon: nextProfile.matchesWon,
      sixLoves: nextProfile.sixLoves,
      brukUps: nextProfile.brukUps,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'users', uid, 'matchHistory', safeMatchId), {
      ownerId: uid,
      ruleMode: entry.ruleMode,
      playStyle: entry.playStyle,
      outcome: entry.outcome,
      targetScore: entry.targetScore,
      isSixLove: entry.isSixLove,
      playedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, batchPath);
  }

  return nextProfile;
}

export async function fetchRecentMatchHistory(uid: string): Promise<MatchHistoryItem[]> {
  const path = `users/${uid}/matchHistory`;
  try {
    const q = query(
      collection(db, 'users', uid, 'matchHistory'),
      where('ownerId', '==', uid),
      limit(20)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d): MatchHistoryItem => {
        const data = d.data();
        const ts = data.playedAt;
        const ms =
          ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? uid),
          ruleMode:
            data.ruleMode === 'partner' || data.ruleMode === 'brukup'
              ? data.ruleMode
              : 'cutthroat',
          playStyle:
            data.playStyle === 'online' || data.playStyle === 'local-pass'
              ? data.playStyle
              : 'solo',
          outcome:
            data.outcome === 'win' || data.outcome === 'brukup'
              ? data.outcome
              : 'loss',
          targetScore: data.targetScore === 3 ? 3 : 6,
          isSixLove: Boolean(data.isSixLove),
          playedAtMs: ms,
        };
      })
      .sort((a, b) => b.playedAtMs - a.playedAtMs)
      .slice(0, 12);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
