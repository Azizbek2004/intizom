import * as admin from 'firebase-admin';
import * as dotenv from 'dotenv';
import * as fs from 'fs';
import * as path from 'path';

dotenv.config();

function loadServiceAccount(): admin.ServiceAccount | undefined {
  const fromEnv = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (fromEnv) return JSON.parse(fromEnv) as admin.ServiceAccount;

  const candidates = [
    process.env.GOOGLE_APPLICATION_CREDENTIALS,
    path.resolve(process.cwd(), 'startup-odat-adminsdk.json'),
    path.resolve(__dirname, '../../startup-odat-adminsdk.json'),
  ].filter((p): p is string => Boolean(p));

  for (const filePath of candidates) {
    if (fs.existsSync(filePath)) {
      return JSON.parse(fs.readFileSync(filePath, 'utf8')) as admin.ServiceAccount;
    }
  }
  return undefined;
}

const serviceAccount = loadServiceAccount();

if (!serviceAccount) {
  console.warn('Firebase service account not found. Set FIREBASE_SERVICE_ACCOUNT_KEY or place startup-odat-adminsdk.json in apps/telegram-bot/.');
}

try {
  admin.initializeApp({
    credential: serviceAccount
      ? admin.credential.cert(serviceAccount)
      : admin.credential.applicationDefault(),
  });
  console.log('Firebase Admin initialized successfully.');
} catch (error) {
  console.error('Firebase Admin initialization error', error);
}

export const db = admin.firestore();
