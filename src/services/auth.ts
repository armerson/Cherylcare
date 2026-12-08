import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged as firebaseOnAuthStateChanged,
  updateProfile,
  User,
  NextOrObserver,
} from 'firebase/auth';
import { doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, db } from './firebase';
import type { UserProfile } from '../types';

export async function signUp(
  email: string,
  password: string,
  displayName: string,
): Promise<User> {
  const credential = await createUserWithEmailAndPassword(auth, email, password);
  await updateProfile(credential.user, { displayName });

  const profile: Omit<UserProfile, 'createdAt' | 'updatedAt'> & { createdAt: unknown; updatedAt: unknown } = {
    userId: credential.user.uid,
    displayName,
    name: displayName,
    email,
    diagnosedConditions: [],
    onboardingCompleted: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  await setDoc(doc(db, 'users', credential.user.uid, 'profile', 'data'), profile);

  const defaultSettings = {
    christianModeEnabled: false,
    notificationsEnabled: true,
    checkInReminderEnabled: true,
    checkInReminderHour: 8,
    checkInReminderMinute: 0,
    cycleAlertsEnabled: true,
    cycleAlertDaysAhead: 3,
    medicationRemindersEnabled: true,
    averageCycleLength: 28,
    averagePeriodLength: 5,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    units: 'metric' as const,
    insightsEnabled: true,
    updatedAt: serverTimestamp(),
  };

  await setDoc(doc(db, 'users', credential.user.uid, 'settings', 'data'), defaultSettings);

  return credential.user;
}

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  // Deliberately identical so the form doesn't reveal which emails have accounts.
  'auth/invalid-credential': 'Incorrect email or password.',
  'auth/invalid-login-credentials': 'Incorrect email or password.',
  'auth/user-not-found': 'Incorrect email or password.',
  'auth/wrong-password': 'Incorrect email or password.',
  'auth/invalid-email': 'Please enter a valid email address.',
  'auth/user-disabled': 'This account has been disabled.',
  'auth/too-many-requests': 'Too many attempts. Please wait a few minutes and try again.',
  'auth/email-already-in-use': 'Could not create an account with that email. Try signing in instead.',
  'auth/weak-password': 'Please choose a stronger password (at least 8 characters).',
  'auth/password-does-not-meet-requirements': 'Please choose a stronger password.',
  'auth/network-request-failed': 'Network error. Check your connection and try again.',
  'auth/firebase-app-check-token-is-invalid': 'Security check failed. Please refresh the page and try again.',
};

/** Turn a Firebase Auth error into a safe, user-friendly message. */
export function getAuthErrorMessage(err: unknown, fallback: string): string {
  const code = (err as { code?: unknown } | null)?.code;
  if (typeof code === 'string' && AUTH_ERROR_MESSAGES[code]) {
    return AUTH_ERROR_MESSAGES[code];
  }
  return fallback;
}

export async function signIn(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

export async function signOut(): Promise<void> {
  await firebaseSignOut(auth);
}

export function onAuthStateChanged(observer: NextOrObserver<User | null>) {
  return firebaseOnAuthStateChanged(auth, observer);
}

export function getCurrentUser(): User | null {
  return auth.currentUser;
}
