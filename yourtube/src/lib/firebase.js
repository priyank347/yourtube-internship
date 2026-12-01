// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyB6-0P7Y0nLSWJ-rbLdMVw0eyJrPxzuw_E",
  authDomain: "yourtube-8cda9-1d64f.firebaseapp.com",
  projectId: "yourtube-8cda9-1d64f",
  storageBucket: "yourtube-8cda9-1d64f.firebasestorage.app",
  messagingSenderId: "535845232426",
  appId: "1:535845232426:web:2055c71a9b5ab7f4a8c853",
  measurementId: "G-YSJ0RM9Y8R"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
