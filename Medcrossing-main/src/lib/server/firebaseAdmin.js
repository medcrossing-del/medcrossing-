import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { createRequire } from "module";

const require = createRequire(import.meta.url);

export const getAdminDb = () => {
  if (getApps().length === 0) {
    try {
      const serviceAccount = require("../../../service-account-key.json");
      initializeApp({ credential: cert(serviceAccount) });
    } catch (error) {
      initializeApp({
        credential: cert({
          projectId: process.env.FIREBASE_PROJECT_ID,
          clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
          privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
        }),
      });
    }
  }

  return getFirestore();
};
