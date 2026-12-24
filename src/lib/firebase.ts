import { initializeApp } from '@firebase/app';
import {
  FacebookAuthProvider,
  getAuth,
  GoogleAuthProvider,
  TwitterAuthProvider,
} from '@firebase/auth';
import {
  doc,
  enableNetwork,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  type Firestore,
  type Unsubscribe,
} from '@firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { reportClientConnectionError } from './clientMonitor';

const app = initializeApp(firebaseConfig);

function createFirestoreInstance(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
      },
      firebaseConfig.firestoreDatabaseId,
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export const facebookProvider = new FacebookAuthProvider();
export const twitterProvider = new TwitterAuthProvider();

let lastWakeAt = 0;
const reconnectHandlers = new Set<() => void>();

export function wakeFirestoreNetwork(): void {
  const now = Date.now();
  if (now - lastWakeAt < 1500) return;
  lastWakeAt = now;
  enableNetwork(db).catch(() => {
    // Ignore transient network wake failures
  });
  for (const fn of reconnectHandlers) {
    try {
      fn();
    } catch {
      // Ignore handler errors
    }
  }
}

export function resilientOnSnapshot(
  label: string,
  attach: (markHealthy: () => void, onError: (error: Error) => void) => Unsubscribe,
  onError?: (error: Error) => void,
): Unsubscribe {
  let active = true;
  let innerUnsub: Unsubscribe | null = null;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let attempt = 0;

  const clearRetry = () => {
    if (retryTimer !== null) {
      clearTimeout(retryTimer);
      retryTimer = null;
    }
  };

  const detach = () => {
    clearRetry();
    if (innerUnsub) {
      try {
        innerUnsub();
      } catch {
        // Ignore unsubscribe error
      }
      innerUnsub = null;
    }
  };

  const connect = () => {
    if (!active) return;
    detach();
    let failed = false;
    try {
      innerUnsub = attach(
        () => {
          attempt = 0;
        },
        (err) => {
          if (!active || failed) return;
          failed = true;
          const code = (err as { code?: string })?.code;
          const isPermissionDenied =
            code === 'permission-denied' || err.message.includes('Missing or insufficient permissions');
          console.warn(`${label} live sync paused:`, err.message);
          reportClientConnectionError({
            source: 'firestore',
            code: code || 'snapshot_error',
            message: `${label}: ${err.message}`,
          });
          onError?.(err);
          detach();
          if (isPermissionDenied && attempt >= 2) {
            return;
          }
          const delay = Math.min(20000, 1500 * Math.pow(2, Math.min(attempt, 4)));
          attempt += 1;
          retryTimer = setTimeout(connect, delay);
        },
      );
    } catch (err) {
      if (!active) return;
      const error = err instanceof Error ? err : new Error(String(err));
      const code = (error as { code?: string })?.code;
      const isPermissionDenied =
        code === 'permission-denied' || error.message.includes('Missing or insufficient permissions');
      console.warn(`${label} live sync attach failed:`, error.message);
      reportClientConnectionError({
        source: 'firestore',
        code: code || 'snapshot_attach_error',
        message: `${label}: ${error.message}`,
      });
      onError?.(error);
      if (isPermissionDenied && attempt >= 2) {
        return;
      }
      const delay = Math.min(20000, 1500 * Math.pow(2, Math.min(attempt, 4)));
      attempt += 1;
      retryTimer = setTimeout(connect, delay);
    }
  };

  const handleReconnect = () => {
    if (!active) return;
    if (!innerUnsub || retryTimer !== null) {
      attempt = 0;
      connect();
    }
  };

  reconnectHandlers.add(handleReconnect);
  connect();

  return () => {
    active = false;
    reconnectHandlers.delete(handleReconnect);
    detach();
  };
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  reportClientConnectionError({
    source: 'firestore',
    code: operationType,
    message: `${path || 'firestore'}: ${errInfo.error}`,
  });
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
