import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyB8DJzb-KyN5jIrAiLIYmBRIe_YeOBOGl0",
  authDomain: "deadline-assign-ai-8f526.firebaseapp.com",
  projectId: "deadline-assign-ai-8f526",
  storageBucket: "deadline-assign-ai-8f526.firebasestorage.app",
  messagingSenderId: "191943118714",
  appId: "1:191943118714:web:5bdcdc41517202c58410c3",
  measurementId: "G-EX7L1NDNDQ"
};

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const provider = new GoogleAuthProvider();
export const db = getFirestore(app);
export const storage = getStorage(app);
