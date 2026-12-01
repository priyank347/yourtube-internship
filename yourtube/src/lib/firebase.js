import { initializeApp, getApps } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getAnalytics, isSupported } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyD_B-MnQNPaDIkOz_jcGOq9BFvxjF39b-g",
  authDomain: "yourtube-8cda9-d4bb8.firebaseapp.com",
  projectId: "yourtube-8cda9-d4bb8",
  storageBucket: "yourtube-8cda9-d4bb8.firebasestorage.app",
  messagingSenderId: "131182548936",
  appId: "1:131182548936:web:67f7ce1e949ad814af92fd",
  measurementId: "G-XW15KK6QZP"
};

const app = getApps().length
  ? getApps()[0]
  : initializeApp(firebaseConfig);

export const auth = getAuth(app);

export const provider = new GoogleAuthProvider();

export let analytics = null;

if (typeof window !== "undefined") {
  isSupported().then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  });
}