import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInAnonymously, signInWithPopup, onAuthStateChanged, type User } from 'firebase/auth';
import { getDatabase } from 'firebase/database';
import { getFirestore } from 'firebase/firestore';
import { getFunctions } from 'firebase/functions';

const firebaseConfig = {
  apiKey: 'AIzaSyAivJVoqhrDQzuslEAoizhb5ByGhpQGHzE',
  authDomain: 'aptrank-cc61b.firebaseapp.com',
  databaseURL: 'https://aptrank-cc61b-default-rtdb.firebaseio.com',
  projectId: 'aptrank-cc61b',
  storageBucket: 'aptrank-cc61b.appspot.com',
  messagingSenderId: '987401326011',
  appId: '1:987401326011:web:d5a08de82a2aa2aed7489e',
  measurementId: 'G-LSBHV7N1ND',
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const rtdb = getDatabase(app);
export const firestore = getFirestore(app);
export const functions = getFunctions(app, 'asia-northeast3');
export const googleProvider = new GoogleAuthProvider();

export async function signInGuest(): Promise<User> {
  const cred = await signInAnonymously(auth);
  return cred.user;
}

export async function signInGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export { onAuthStateChanged, type User };
