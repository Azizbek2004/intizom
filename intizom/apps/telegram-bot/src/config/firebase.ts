import * as admin from 'firebase-admin';
import * as dotenv from 'dotenv';

dotenv.config();

// Require a service account key passed via env variables for production
// For local dev, you could use a local file, but env vars are safer for Render/Railway
const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;

if (!serviceAccountKey) {
  console.warn("FIREBASE_SERVICE_ACCOUNT_KEY is not set. Bot will not be able to connect to Firestore if outside GCP.");
}

try {
  admin.initializeApp({
    credential: serviceAccountKey ? admin.credential.cert(JSON.parse(serviceAccountKey)) : admin.credential.applicationDefault()
  });
  console.log("Firebase Admin initialized successfully.");
} catch (error) {
  console.error("Firebase Admin initialization error", error);
}

export const db = admin.firestore();
