// FIREBASE SDK IMPORTS: Auth para sa accounts/session, at Firestore naman para sa cloud conversation storage.
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  setPersistence,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  getFirestore,
  orderBy,
  query,
  serverTimestamp,
  setDoc
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

// Chine-check muna kung kumpleto yung Web App config bago mag-initialize ng Firebase services.
export const firebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
  firebaseConfig.authDomain &&
  firebaseConfig.projectId &&
  firebaseConfig.appId
);

// Kapag configured lang yung project saka gagawa ng Firebase app instance; kung hindi, guest mode muna.
const app = firebaseConfigured ? initializeApp(firebaseConfig) : null;

// Ibinibigay natin sa main script yung Auth at Firestore instances, plus yung functions na kailangan nitong gamitin.
export const auth = app ? getAuth(app) : null;
export const db = app ? getFirestore(app) : null;

export {
  collection,
  createUserWithEmailAndPassword,
  deleteDoc,
  doc,
  getDocs,
  onAuthStateChanged,
  orderBy,
  query,
  sendEmailVerification,
  sendPasswordResetEmail,
  serverTimestamp,
  setDoc,
  signInWithEmailAndPassword,
  signOut,
  setPersistence,
  updateProfile,
  browserLocalPersistence,
};
