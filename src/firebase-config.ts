import type { FirebaseOptions } from 'firebase/app';
import { onPhone } from './native';

export const EMULATOR = import.meta.env.MODE === 'emulator';

/** Not secrets: these only name the project. What each person may touch is decided by firestore.rules. */
const LIVE: FirebaseOptions = {
  projectId: 'ween-raho',
  appId: '1:331007706065:web:84d7344cfacddb961956f0',
  apiKey: 'AIzaSyAVNC8z-NP24VOPelBWJlgFeM174fvhoBA',
  authDomain: 'ween-raho.firebaseapp.com',
};

/** Google only opens its window on the published address, so a local copy says so instead of failing. The Android app has the phone's own window. */
export const CAN_SIGN_IN = EMULATOR || onPhone || !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(globalThis.location?.hostname ?? '');
export const firebaseConfig: FirebaseOptions = EMULATOR
  ? { projectId: 'demo-weenraho', apiKey: 'demo', authDomain: 'localhost', appId: 'demo' }
  : LIVE;
