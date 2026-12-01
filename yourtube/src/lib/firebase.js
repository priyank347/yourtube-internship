// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyD_B-MnQNPaDIkOz_jcGOq9BFvxjF39b-g",
  authDomain: "yourtube-8cda9-d4bb8.firebaseapp.com",
  projectId: "yourtube-8cda9-d4bb8",
  storageBucket: "yourtube-8cda9-d4bb8.firebasestorage.app",
  messagingSenderId: "131182548936",
  appId: "1:131182548936:web:67f7ce1e949ad814af92fd",
  measurementId: "G-XW15KK6QZP"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);