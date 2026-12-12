import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.0/firebase-app.js";
import {
  getAuth,
  signInAnonymously,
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

/**
 * Ensures an authenticated user session (via Anonymous Auth) and resolves with the user's UID.
 * @returns {Promise<string>}
 */
export function ensureAuthenticatedUser() {
  return new Promise((resolve, reject) => {
    const unsubscribe = onAuthStateChanged(
      auth,
      async (user) => {
        if (user) {
          unsubscribe();
          resolve(user.uid);
        } else {
          try {
            const cred = await signInAnonymously(auth);
            unsubscribe();
            resolve(cred.user.uid);
          } catch (error) {
            unsubscribe();
            reject(error);
          }
        }
      },
      (error) => {
        unsubscribe();
        reject(error);
      }
    );
  });
}

export { app, auth, db };
