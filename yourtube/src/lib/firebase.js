import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
apiKey: "AIzaSyB6-0P7Y0nLSWJ-rbLdMVw0eyJrPxzuw_E",
  authDomain: "yourtube-8cda9-1d64f.firebaseapp.com",
  projectId: "yourtube-8cda9-1d64f",
  storageBucket: "yourtube-8cda9-1d64f.firebasestorage.app",
  messagingSenderId: "535845232426",
  appId: "1:535845232426:web:2055c71a9b5ab7f4a8c853",
  measurementId: "G-YSJ0RM9Y8R"
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();
export { auth, provider };
