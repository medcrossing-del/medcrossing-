// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDYxuPhIkCk7tLK-g95Cxh3LFmSr8pp-G0",
  authDomain: "medcrossing-30.firebaseapp.com",
  projectId: "medcrossing-30",
  storageBucket: "medcrossing-30.firebasestorage.app",
  messagingSenderId: "880116581603",
  appId: "1:880116581603:web:9267cc31c08c81e921b1d6",
  measurementId: "G-61FLVMGZ83",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Firebase Authentication and get a reference to the service
export const auth = getAuth(app);

// Initialize Cloud Firestore and get a reference to the service
export const db = getFirestore(app);

// Initialize Firebase Storage and get a reference to the service
export const storage = getStorage(app);

export default app;
