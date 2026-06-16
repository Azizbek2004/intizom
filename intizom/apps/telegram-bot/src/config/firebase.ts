import * as admin from 'firebase-admin';
import * as dotenv from 'dotenv';
import * as fs from 'fs';

dotenv.config();

/**
 * Loads the Admin SDK credential. Order of preference, secret-store first:
 *   1. FIREBASE_SERVICE_ACCOUNT_KEY — raw JSON in an env var (Cloud Run secret).
 *   2. GOOGLE_APPLICATION_CREDENTIALS — path to a key file, set by the operator.
 *   3. applicationDefault() — Cloud Run / GCP metadata-server identity (no key file).
 *
 * The service-account key is NEVER read from inside the repo tree: a committed or
 * stray key must not be silently picked up. Provide it via env / secret manager.
 */
function loadServiceAccount(): admin.ServiceAccount | undefined {
  const fromEnv = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (fromEnv) return JSON.parse(fromEnv) as admin.ServiceAccount;

  const fromFile = process.env.GOOGLE_APPLICATION_CREDENTIALS;
  if (fromFile && fs.existsSync(fromFile)) {
    return JSON.parse(fs.readFileSync(fromFile, 'utf8')) as admin.ServiceAccount;
  }
  return undefined;
}

const serviceAccount = loadServiceAccount();

if (!serviceAccount) {
  console.warn(
    '[Firebase] No explicit service account. Falling back to applicationDefault() ' +
      '(works on Cloud Run). For local dev set FIREBASE_SERVICE_ACCOUNT_KEY or ' +
      'GOOGLE_APPLICATION_CREDENTIALS — never place a key file inside the repo.'
  );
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
