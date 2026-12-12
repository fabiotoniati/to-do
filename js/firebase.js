import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBeGvVd5nRxN28h9KlfUaVkt_b3skzRMuo",
  authDomain: "to-do-98a7e.firebaseapp.com",
  projectId: "to-do-98a7e",
  storageBucket: "to-do-98a7e.firebasestorage.app",
  messagingSenderId: "152722918308",
  appId: "1:152722918308:web:f56b93915b284713cacf31"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

export function subscribeToAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function registerWithEmail(email, password) {
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  return cred.user;
}

export async function loginWithEmail(email, password) {
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

const googleProvider = new GoogleAuthProvider();

export async function loginWithGoogle() {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function logoutUser() {
  await signOut(auth);
}

export { app, auth, db };
