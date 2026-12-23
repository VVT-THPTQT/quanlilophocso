import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

// Initialize Firebase App singleton
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// CRITICAL: Connect to the exact provisioned Firestore database ID
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
    userId: string | undefined;
    email: string | null | undefined;
    emailVerified: boolean | undefined;
    isAnonymous: boolean | undefined;
    tenantId: string | null | undefined;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  };
}

/**
 * Extracts the raw error message/code even if wrapped inside a JSON-serialized FirestoreErrorInfo string.
 */
function extractRawErrorText(error: unknown): string {
  if (!error) return '';
  const code = typeof error === 'object' && error !== null && 'code' in error ? String((error as any).code || '') : '';
  const msg =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
      ? error
      : typeof error === 'object' && error !== null && 'message' in error
      ? String((error as any).message || '')
      : String(error);

  let unwrapped = msg;
  if (msg.trim().startsWith('{')) {
    try {
      const parsed = JSON.parse(msg);
      if (parsed && typeof parsed.error === 'string') {
        unwrapped = parsed.error;
      }
    } catch {
      // keep original msg
    }
  }
  return `${code} ${unwrapped}`.trim();
}

/**
 * Returns true if the error indicates Firestore free daily quota / resource-exhausted limit.
 */
export function isFirestoreQuotaError(error: unknown): boolean {
  const text = extractRawErrorText(error).toLowerCase();
  return (
    text.includes('resource-exhausted') ||
    text.includes('resource_exhausted') ||
    text.includes('quota limit exceeded') ||
    text.includes('quota exceeded') ||
    text.includes('free daily read units') ||
    text.includes('free daily write units') ||
    text.includes('too many requests')
  );
}

/**
 * Converts raw Firebase/Firestore errors (including JSON-wrapped FirestoreErrorInfo)
 * into concise, friendly Vietnamese text for the user interface.
 */
export function formatFriendlyFirestoreError(error: unknown): string {
  const raw = extractRawErrorText(error);
  const lower = raw.toLowerCase();

  if (isFirestoreQuotaError(error)) {
    return 'Hệ thống đồng bộ đám mây đã tạm hết hạn mức lượt đọc/ghi miễn phí trong ngày (sẽ tự động đặt lại vào ngày mai). Dữ liệu của bạn vẫn được lưu an toàn trong bộ nhớ thiết bị và sẽ đồng bộ lại sau.';
  }

  if (
    lower.includes('permission-denied') ||
    lower.includes('missing or insufficient permissions')
  ) {
    return 'Tài khoản hiện tại chưa được cấp quyền truy cập dữ liệu đồng bộ đám mây. Vui lòng đăng nhập bằng tài khoản Google GVCN (votrietqt@gmail.com).';
  }

  if (
    lower.includes('unavailable') ||
    lower.includes('the client is offline') ||
    lower.includes('failed to get document because the client is offline') ||
    lower.includes('network-request-failed')
  ) {
    return 'Không thể kết nối tới máy chủ đám mây (mạng yếu hoặc ngoại tuyến). Ứng dụng đang sử dụng dữ liệu lưu tạm trên thiết bị.';
  }

  if (lower.includes('deadline-exceeded') || lower.includes('timeout')) {
    return 'Kết nối đồng bộ đám mây phản hồi chậm. Vui lòng bấm nút "Đồng bộ" lại sau ít phút.';
  }

  // Never leak raw JSON strings to end users
  if (!raw || raw.trim().startsWith('{')) {
    return 'Đồng bộ đám mây tạm thời gián đoạn. Dữ liệu vẫn được lưu an toàn trên thiết bị này.';
  }

  return raw.length > 220 ? `${raw.slice(0, 217)}...` : raw;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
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
        auth.currentUser?.providerData.map((provider) => ({
          providerId: provider.providerId,
          displayName: provider.displayName,
          email: provider.email,
          photoUrl: provider.photoURL,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Validate live connection to Firestore once per browser session (avoids wasting reads on reload)
const CONNECTION_TEST_SESSION_KEY = 'thpt_fb_conn_tested_v1';

async function testConnection() {
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(CONNECTION_TEST_SESSION_KEY) === '1') {
      return;
    }
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(CONNECTION_TEST_SESSION_KEY, '1');
    }
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isFirestoreQuotaError(error)) {
      console.warn('Firestore quota limit reached during connection check.');
      return;
    }
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    // Other errors (such as permission-denied before sign-in) are expected and safe to ignore here
  }
}

if (typeof window !== 'undefined') {
  testConnection();
}

export const FIRESTORE_QUOTA_CONSOLE_URL = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data?openUpgradeDialog=true`;

export { firebaseConfig };
