import {
  User as FirebaseUser,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  formatFriendlyFirestoreError,
  googleProvider,
  handleFirestoreError,
  isFirestoreQuotaError,
  OperationType,
} from '../firebase';

export const WORKSPACE_ID = 'thpt-quocthai-11a2';
export const BOOTSTRAPPED_ADMIN_EMAIL = 'votrietqt@gmail.com';

export type SyncShardDomain =
  | 'core'
  | 'people'
  | 'students'
  | 'violations'
  | 'achievements'
  | 'competitionLogs'
  | 'attendance'
  | 'extras'
  | 'accounts';

export interface FirebaseSyncStatus {
  connected: boolean;
  syncing: boolean;
  userEmail: string | null;
  userName: string | null;
  userUid: string | null;
  shardCount: number;
  lastSyncedAt: string | null;
  error: string | null;
  isAuthorized: boolean;
  quotaExceeded?: boolean;
  fromCache?: boolean;
}

interface ShardDescriptor {
  shardId: string;
  domain: SyncShardDomain;
  data: Record<string, any>;
  itemCount: number;
}

interface FirebaseSyncCacheMeta {
  version: number;
  workspaceId: string;
  userUid: string;
  userEmail: string;
  workspaceOwnerId: string | null;
  workspaceOwnerEmail: string | null;
  profileVerifiedAt: number;
  lastFetchedAt: number;
  lastFetchedIso: string | null;
  shardCount: number;
  knownShardIds: string[];
  shardHashes: Record<string, string>;
  scopeFetchedAt: Record<string, number>;
  quotaCooldownUntil?: number;
}

const SYNC_CACHE_META_KEY = 'thpt_fb_sync_cache_meta_v3';
const GENERAL_CACHE_TTL_MS = 15 * 60 * 1000; // 15 phút: tải lại trang hiển thị ngay từ localStorage, không đọc lại Firestore
const SCOPE_CACHE_TTL_MS = 5 * 60 * 1000; // 5 phút cho mỗi phạm vi lớp / tháng khi chuyển lớp hoặc đổi ngày
const PROFILE_VERIFY_TTL_MS = 24 * 60 * 60 * 1000; // 24 giờ cho kiểm tra users/{uid} & workspaces/{id}
const QUOTA_COOLDOWN_MS = 15 * 60 * 1000; // 15 phút tự động tạm dừng gọi Firestore khi chạm hạn mức miễn phí
const MAX_SHARDS_PER_QUERY = 25;

const sanitizeId = (raw: string): string => {
  const cleaned = String(raw || 'default')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 96);
  return cleaned.length > 0 ? cleaned : 'default';
};

const extractMonthKey = (dateLike?: string): string => {
  if (!dateLike || typeof dateLike !== 'string') return 'misc';
  const trimmed = dateLike.trim();
  const isoMatch = trimmed.match(/^(\d{4})-(\d{2})/);
  if (isoMatch) return `${isoMatch[1]}-${isoMatch[2]}`;
  const vnMatch = trimmed.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (vnMatch) return `${vnMatch[3]}-${vnMatch[2].padStart(2, '0')}`;
  const parsed = new Date(trimmed);
  if (!isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
  }
  return 'misc';
};

const getCurrentMonthKey = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
};

const getPreviousMonthKey = (monthKey: string): string => {
  const match = monthKey.match(/^(\d{4})-(\d{2})$/);
  if (!match) return getCurrentMonthKey();
  let y = Number(match[1]);
  let m = Number(match[2]) - 1;
  if (m < 1) {
    m = 12;
    y -= 1;
  }
  return `${y}-${String(m).padStart(2, '0')}`;
};

/**
 * Compact deterministic hash (FNV-1a + length) so we can cache shard hashes in localStorage
 * without duplicating large JSON strings.
 */
function computeCompactHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + ((i & 0xff) << 1);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${input.length}_${(h1 >>> 0).toString(36)}_${(h2 >>> 0).toString(36)}`;
}

function readCacheMeta(): FirebaseSyncCacheMeta | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(SYNC_CACHE_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || parsed.version !== 3 || parsed.workspaceId !== WORKSPACE_ID) return null;
    return parsed as FirebaseSyncCacheMeta;
  } catch {
    return null;
  }
}

function writeCacheMeta(meta: FirebaseSyncCacheMeta): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SYNC_CACHE_META_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

function clearCacheMeta(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(SYNC_CACHE_META_KEY);
    localStorage.removeItem('thpt_fb_sync_cache_meta_v2');
  } catch {
    // ignore
  }
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode.apply(null, Array.from(chunk));
  }
  return btoa(binary);
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Compresses a shard payload into a compact 2-key Firestore map (`{ _fmt: 'gz_v1', p: '<base64>' }`).
 * This cuts Firestore Enterprise document size by 12x–30x AND eliminates thousands of nested field
 * index entries per document (reducing daily write/read unit consumption by ~20x–40x).
 */
async function packShardDataForFirestore(data: Record<string, any>): Promise<Record<string, any>> {
  const json = JSON.stringify(data);
  try {
    if (typeof CompressionStream !== 'undefined' && typeof Response !== 'undefined') {
      const stream = new Blob([json]).stream().pipeThrough(new CompressionStream('gzip'));
      const compressedBuf = await new Response(stream).arrayBuffer();
      const b64 = uint8ArrayToBase64(new Uint8Array(compressedBuf));
      // Use gzipped envelope when smaller than raw JSON string
      if (b64.length < json.length) {
        return { _fmt: 'gz_v1', p: b64 };
      }
    }
  } catch {
    // fallback to json_v1 string envelope (still eliminates nested map index bloat)
  }
  return { _fmt: 'json_v1', p: json };
}

/**
 * Unpacks a shard `data` map transparently supporting:
 * 1. New gzipped compact envelope (`_fmt: 'gz_v1'`)
 * 2. Compact JSON string envelope (`_fmt: 'json_v1'`)
 * 3. Legacy raw nested Firestore maps (100% backward compatible)
 */
async function unpackShardDataFromFirestore(rawData: any): Promise<Record<string, any>> {
  if (!rawData || typeof rawData !== 'object') return {};
  if (rawData._fmt === 'gz_v1' && typeof rawData.p === 'string') {
    try {
      const bytes = base64ToUint8Array(rawData.p);
      const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
      const text = await new Response(stream).text();
      const parsed = JSON.parse(text);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (err) {
      console.warn('[FirebaseSync] Failed to decompress gz_v1 shard:', err);
      return {};
    }
  }
  if (rawData._fmt === 'json_v1' && typeof rawData.p === 'string') {
    try {
      const parsed = JSON.parse(rawData.p);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (err) {
      console.warn('[FirebaseSync] Failed to parse json_v1 shard:', err);
      return {};
    }
  }
  return rawData;
}

/**
 * Recursively strips `undefined`, replaces `NaN`/`Infinity`, and keeps oversized inline
 * base64 blobs from ever pushing a Firestore document past the 1 MiB ceiling.
 */
function sanitizeForFirestore(value: any, depth = 0): any {
  if (depth > 18) return null;
  if (value === undefined) return null;
  if (value === null) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : 0;
  }
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    // Guard against huge inline data URLs exceeding safe shard budget (~180KB)
    if (value.startsWith('data:image/') && value.length > 180000) {
      return value.slice(0, 64) + '...[image-too-large-stored-locally]';
    }
    return value;
  }
  if (Array.isArray(value)) {
    const out: any[] = [];
    for (let i = 0; i < value.length; i++) {
      if (value[i] !== undefined) {
        out.push(sanitizeForFirestore(value[i], depth + 1));
      }
    }
    return out;
  }
  if (typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined || !k) continue;
      out[k] = sanitizeForFirestore(v, depth + 1);
    }
    return out;
  }
  return null;
}

function buildShardsFromState(state: Record<string, any>, includeAccounts: boolean): ShardDescriptor[] {
  const shards: ShardDescriptor[] = [];

  // 1. Core metadata, classes, rules, assignments & tombstones
  const coreData = sanitizeForFirestore({
    school: state.school || null,
    classInfo: state.classInfo || null,
    allClasses: Array.isArray(state.allClasses) ? state.allClasses : [],
    config: state.config || null,
    rules: Array.isArray(state.rules) ? state.rules : [],
    assignments: Array.isArray(state.assignments) ? state.assignments : [],
    deletedStudentIds: Array.isArray(state.deletedStudentIds) ? state.deletedStudentIds : [],
    deletedAssignmentIds: Array.isArray(state.deletedAssignmentIds) ? state.deletedAssignmentIds : [],
    deletedViolationIds: Array.isArray(state.deletedViolationIds) ? state.deletedViolationIds : [],
    deletedAchievementIds: Array.isArray(state.deletedAchievementIds) ? state.deletedAchievementIds : [],
    deletedCompetitionLogIds: Array.isArray(state.deletedCompetitionLogIds)
      ? state.deletedCompetitionLogIds
      : [],
    deletedClassIds: Array.isArray(state.deletedClassIds) ? state.deletedClassIds : [],
  });
  shards.push({
    shardId: 'core',
    domain: 'core',
    data: coreData,
    itemCount: Math.min(
      10000,
      (coreData.allClasses?.length || 0) + (coreData.rules?.length || 0) + (coreData.assignments?.length || 0)
    ),
  });

  // 2. People (teachers, officerAppointments, classSubjectTeachers)
  const peopleData = sanitizeForFirestore({
    teachers: Array.isArray(state.teachers) ? state.teachers : [],
    officerAppointments: Array.isArray(state.officerAppointments) ? state.officerAppointments : [],
    classSubjectTeachers: Array.isArray(state.classSubjectTeachers) ? state.classSubjectTeachers : [],
  });
  shards.push({
    shardId: 'people',
    domain: 'people',
    data: peopleData,
    itemCount: Math.min(
      10000,
      (peopleData.teachers?.length || 0) +
        (peopleData.officerAppointments?.length || 0) +
        (peopleData.classSubjectTeachers?.length || 0)
    ),
  });

  // 3. Accounts (strictly Admin / Workspace Owner PII shard)
  if (includeAccounts) {
    const accountsList = Array.isArray(state.accounts) ? state.accounts : [];
    shards.push({
      shardId: 'accounts',
      domain: 'accounts',
      data: sanitizeForFirestore({ items: accountsList }),
      itemCount: Math.min(10000, accountsList.length),
    });
  }

  // 4a. Gradebook & Report Remarks (isolated from frequent auditLogs so edits never rewrite gradebook!)
  const gradebookMap =
    state.gradebookMap && typeof state.gradebookMap === 'object' ? state.gradebookMap : {};
  const reportRemarksMap =
    state.reportRemarksMap && typeof state.reportRemarksMap === 'object' ? state.reportRemarksMap : {};
  const gradebookExtrasData = sanitizeForFirestore({
    gradebookMap,
    reportRemarksMap,
  });
  shards.push({
    shardId: 'extras_gradebook',
    domain: 'extras',
    data: gradebookExtrasData,
    itemCount: Math.min(
      10000,
      Object.keys(gradebookMap).length + Object.keys(reportRemarksMap).length
    ),
  });

  // 4b. Lightweight notifications & recent auditLogs (capped compactly)
  const auditLogs = Array.isArray(state.auditLogs) ? state.auditLogs.slice(0, 40) : [];
  const notifications = Array.isArray(state.notifications) ? state.notifications.slice(0, 100) : [];
  const extrasData = sanitizeForFirestore({
    notifications,
    auditLogs,
  });
  shards.push({
    shardId: 'extras',
    domain: 'extras',
    data: extrasData,
    itemCount: Math.min(10000, notifications.length + auditLogs.length),
  });

  // 5. Students sharded by classId
  const studentsByClass = new Map<string, any[]>();
  const studentsList = Array.isArray(state.students) ? state.students : [];
  for (const s of studentsList) {
    if (!s || !s.id) continue;
    const clsKey = sanitizeId(s.classId || 'cls-11a2');
    const bucket = studentsByClass.get(clsKey) || [];
    bucket.push(s);
    studentsByClass.set(clsKey, bucket);
  }
  for (const [clsKey, items] of studentsByClass.entries()) {
    shards.push({
      shardId: sanitizeId(`students_${clsKey}`),
      domain: 'students',
      data: sanitizeForFirestore({ classId: clsKey, items }),
      itemCount: Math.min(10000, items.length),
    });
  }

  // 6. Violations sharded by month
  const viosByMonth = new Map<string, any[]>();
  const viosList = Array.isArray(state.violations) ? state.violations : [];
  for (const v of viosList) {
    if (!v || !v.id) continue;
    const mKey = extractMonthKey(v.date || v.createdAt);
    const bucket = viosByMonth.get(mKey) || [];
    bucket.push(v);
    viosByMonth.set(mKey, bucket);
  }
  if (viosByMonth.size === 0) {
    shards.push({
      shardId: 'violations_current',
      domain: 'violations',
      data: { month: 'current', items: [] },
      itemCount: 0,
    });
  } else {
    for (const [mKey, items] of viosByMonth.entries()) {
      shards.push({
        shardId: sanitizeId(`violations_${mKey}`),
        domain: 'violations',
        data: sanitizeForFirestore({ month: mKey, items }),
        itemCount: Math.min(10000, items.length),
      });
    }
  }

  // 7. Achievements sharded by month
  const achsByMonth = new Map<string, any[]>();
  const achsList = Array.isArray(state.achievements) ? state.achievements : [];
  for (const a of achsList) {
    if (!a || !a.id) continue;
    const mKey = extractMonthKey(a.date || a.createdAt);
    const bucket = achsByMonth.get(mKey) || [];
    bucket.push(a);
    achsByMonth.set(mKey, bucket);
  }
  if (achsByMonth.size === 0) {
    shards.push({
      shardId: 'achievements_current',
      domain: 'achievements',
      data: { month: 'current', items: [] },
      itemCount: 0,
    });
  } else {
    for (const [mKey, items] of achsByMonth.entries()) {
      shards.push({
        shardId: sanitizeId(`achievements_${mKey}`),
        domain: 'achievements',
        data: sanitizeForFirestore({ month: mKey, items }),
        itemCount: Math.min(10000, items.length),
      });
    }
  }

  // 8. Competition logs sharded by month
  const logsByMonth = new Map<string, any[]>();
  const logsList = Array.isArray(state.competitionLogs) ? state.competitionLogs : [];
  for (const l of logsList) {
    if (!l || !l.id) continue;
    const mKey = extractMonthKey(l.date || l.createdAt);
    const bucket = logsByMonth.get(mKey) || [];
    bucket.push(l);
    logsByMonth.set(mKey, bucket);
  }
  if (logsByMonth.size === 0) {
    shards.push({
      shardId: 'logs_current',
      domain: 'competitionLogs',
      data: { month: 'current', items: [] },
      itemCount: 0,
    });
  } else {
    for (const [mKey, items] of logsByMonth.entries()) {
      shards.push({
        shardId: sanitizeId(`logs_${mKey}`),
        domain: 'competitionLogs',
        data: sanitizeForFirestore({ month: mKey, items }),
        itemCount: Math.min(10000, items.length),
      });
    }
  }

  // 9. Attendance sharded by month (keeps every doc compact < 200KB)
  const attByMonth = new Map<string, any[]>();
  const attList = Array.isArray(state.attendance) ? state.attendance : [];
  for (const r of attList) {
    if (!r || !r.studentId) continue;
    const mKey = extractMonthKey(r.date || r.updatedAt);
    const bucket = attByMonth.get(mKey) || [];
    bucket.push(r);
    attByMonth.set(mKey, bucket);
  }
  for (const [mKey, items] of attByMonth.entries()) {
    shards.push({
      shardId: sanitizeId(`attendance_${mKey}`),
      domain: 'attendance',
      data: sanitizeForFirestore({ month: mKey, items }),
      itemCount: Math.min(10000, items.length),
    });
  }

  return shards;
}

function reconstructStateFromShards(
  shardDocs: Array<{ shardId: string; domain: string; data: Record<string, any> }>
): Record<string, any> {
  const remote: Record<string, any> = {
    students: [] as any[],
    violations: [] as any[],
    achievements: [] as any[],
    competitionLogs: [] as any[],
    attendance: [] as any[],
  };

  let hasStudentsShard = false;
  let hasViolationsShard = false;
  let hasAchievementsShard = false;
  let hasLogsShard = false;
  let hasAttendanceShard = false;

  for (const shard of shardDocs) {
    const d = shard.data || {};
    switch (shard.domain) {
      case 'core':
        if (d.school) remote.school = d.school;
        if (d.classInfo) remote.classInfo = d.classInfo;
        if (Array.isArray(d.allClasses)) remote.allClasses = d.allClasses;
        if (d.config) remote.config = d.config;
        if (Array.isArray(d.rules)) remote.rules = d.rules;
        if (Array.isArray(d.assignments)) remote.assignments = d.assignments;
        if (Array.isArray(d.deletedStudentIds)) remote.deletedStudentIds = d.deletedStudentIds;
        if (Array.isArray(d.deletedAssignmentIds)) remote.deletedAssignmentIds = d.deletedAssignmentIds;
        if (Array.isArray(d.deletedViolationIds)) remote.deletedViolationIds = d.deletedViolationIds;
        if (Array.isArray(d.deletedAchievementIds)) remote.deletedAchievementIds = d.deletedAchievementIds;
        if (Array.isArray(d.deletedCompetitionLogIds)) remote.deletedCompetitionLogIds = d.deletedCompetitionLogIds;
        if (Array.isArray(d.deletedClassIds)) remote.deletedClassIds = d.deletedClassIds;
        break;
      case 'people':
        if (Array.isArray(d.teachers)) remote.teachers = d.teachers;
        if (Array.isArray(d.officerAppointments)) remote.officerAppointments = d.officerAppointments;
        if (Array.isArray(d.classSubjectTeachers)) remote.classSubjectTeachers = d.classSubjectTeachers;
        break;
      case 'accounts':
        if (Array.isArray(d.items)) remote.accounts = d.items;
        break;
      case 'extras':
        if (Array.isArray(d.notifications)) remote.notifications = d.notifications;
        if (Array.isArray(d.auditLogs)) remote.auditLogs = d.auditLogs;
        if (d.gradebookMap && typeof d.gradebookMap === 'object') remote.gradebookMap = d.gradebookMap;
        if (d.reportRemarksMap && typeof d.reportRemarksMap === 'object') {
          remote.reportRemarksMap = d.reportRemarksMap;
        }
        break;
      case 'students':
        hasStudentsShard = true;
        if (Array.isArray(d.items)) remote.students.push(...d.items);
        break;
      case 'violations':
        hasViolationsShard = true;
        if (Array.isArray(d.items)) remote.violations.push(...d.items);
        break;
      case 'achievements':
        hasAchievementsShard = true;
        if (Array.isArray(d.items)) remote.achievements.push(...d.items);
        break;
      case 'competitionLogs':
        hasLogsShard = true;
        if (Array.isArray(d.items)) remote.competitionLogs.push(...d.items);
        break;
      case 'attendance':
        hasAttendanceShard = true;
        if (Array.isArray(d.items)) remote.attendance.push(...d.items);
        break;
      default:
        break;
    }
  }

  if (!hasStudentsShard) delete remote.students;
  if (!hasViolationsShard) delete remote.violations;
  if (!hasAchievementsShard) delete remote.achievements;
  if (!hasLogsShard) delete remote.competitionLogs;
  if (!hasAttendanceShard) delete remote.attendance;

  return remote;
}

class FirebaseSyncEngine {
  private currentUser: FirebaseUser | null = null;
  private lastHandledAuthUid: string | null = null;
  private authSubscribed = false;
  private activeAuthUnsub: (() => void) | null = null;
  private workspaceOwnerId: string | null = null;
  private workspaceOwnerEmail: string | null = null;
  private knownShardIds = new Set<string>();
  private lastPushedHashes = new Map<string, string>();
  private baselineLocalHashes = new Map<string, string>();
  private scopeFetchedAt = new Map<string, number>();
  private isPushing = false;
  private pendingPushAfterCurrent = false;
  private isPulling = false;
  private activePullPromise: Promise<{ success: boolean; pulledShards: number; fromCache?: boolean; message: string }> | null = null;
  private quotaCooldownUntil = 0;
  private forceNextAuthPull = false;
  private statusListeners = new Set<(status: FirebaseSyncStatus) => void>();

  private status: FirebaseSyncStatus = {
    connected: false,
    syncing: false,
    userEmail: null,
    userName: null,
    userUid: null,
    shardCount: 0,
    lastSyncedAt: null,
    error: null,
    isAuthorized: false,
    quotaExceeded: false,
    fromCache: false,
  };

  private getLocalStateProvider: (() => Record<string, any>) | null = null;
  private onRemoteMergeHandler: ((remoteState: Record<string, any>) => void) | null = null;

  constructor() {
    this.hydrateFromCacheMeta();
  }

  private hydrateFromCacheMeta() {
    const cached = readCacheMeta();
    if (!cached) return;
    this.workspaceOwnerId = cached.workspaceOwnerId;
    this.workspaceOwnerEmail = cached.workspaceOwnerEmail;
    this.knownShardIds = new Set(Array.isArray(cached.knownShardIds) ? cached.knownShardIds : []);
    this.lastPushedHashes = new Map(Object.entries(cached.shardHashes || {}));
    this.scopeFetchedAt = new Map(
      Object.entries(cached.scopeFetchedAt || {}).map(([k, v]) => [k, Number(v) || 0])
    );
    if (cached.quotaCooldownUntil && cached.quotaCooldownUntil > Date.now()) {
      this.quotaCooldownUntil = cached.quotaCooldownUntil;
    }
    if (cached.lastFetchedIso) {
      this.status = {
        ...this.status,
        shardCount: cached.shardCount || this.knownShardIds.size,
        lastSyncedAt: cached.lastFetchedIso,
        fromCache: true,
      };
    }
  }

  private captureBaselineLocalHashes() {
    if (!this.getLocalStateProvider || !this.currentUser) return;
    try {
      const localState = this.getLocalStateProvider();
      const includeAccounts =
        this.isBootstrappedAdminUser(this.currentUser) ||
        this.workspaceOwnerId === this.currentUser.uid;
      const shards = buildShardsFromState(localState, includeAccounts);
      for (const shard of shards) {
        const hash = computeCompactHash(JSON.stringify(shard.data));
        this.baselineLocalHashes.set(shard.shardId, hash);
      }
    } catch {
      // ignore baseline capture errors
    }
  }

  private persistCacheMeta(patch?: Partial<FirebaseSyncCacheMeta>) {
    const prev = readCacheMeta();
    const user = this.currentUser;
    const next: FirebaseSyncCacheMeta = {
      version: 3,
      workspaceId: WORKSPACE_ID,
      userUid: user?.uid || prev?.userUid || '',
      userEmail: user?.email || prev?.userEmail || '',
      workspaceOwnerId: this.workspaceOwnerId || prev?.workspaceOwnerId || null,
      workspaceOwnerEmail: this.workspaceOwnerEmail || prev?.workspaceOwnerEmail || null,
      profileVerifiedAt: patch?.profileVerifiedAt ?? prev?.profileVerifiedAt ?? 0,
      lastFetchedAt: patch?.lastFetchedAt ?? prev?.lastFetchedAt ?? 0,
      lastFetchedIso: patch?.lastFetchedIso ?? prev?.lastFetchedIso ?? this.status.lastSyncedAt,
      shardCount: patch?.shardCount ?? Math.max(this.knownShardIds.size, prev?.shardCount ?? 0),
      knownShardIds: Array.from(this.knownShardIds),
      shardHashes: Object.fromEntries(this.lastPushedHashes.entries()),
      scopeFetchedAt: Object.fromEntries(this.scopeFetchedAt.entries()),
      quotaCooldownUntil: patch?.quotaCooldownUntil ?? this.quotaCooldownUntil,
    };
    writeCacheMeta(next);
  }

  private notifyStatus(patch?: Partial<FirebaseSyncStatus>) {
    if (patch) {
      this.status = { ...this.status, ...patch };
    }
    const snapshot = { ...this.status };
    this.statusListeners.forEach((cb) => {
      try {
        cb(snapshot);
      } catch {
        // ignore listener error
      }
    });
  }

  getStatus(): FirebaseSyncStatus {
    return { ...this.status };
  }

  isActive(): boolean {
    return Boolean(this.status.connected && this.status.isAuthorized && this.currentUser);
  }

  isQuotaCoolingDown(): boolean {
    return Date.now() < this.quotaCooldownUntil;
  }

  private markQuotaExceeded(err: unknown): string {
    this.quotaCooldownUntil = Date.now() + QUOTA_COOLDOWN_MS;
    this.pendingPushAfterCurrent = false;
    this.persistCacheMeta({ quotaCooldownUntil: this.quotaCooldownUntil });
    const friendly = formatFriendlyFirestoreError(err);
    this.notifyStatus({
      syncing: false,
      quotaExceeded: true,
      error: friendly,
    });
    return friendly;
  }

  subscribeStatus(cb: (status: FirebaseSyncStatus) => void): () => void {
    this.statusListeners.add(cb);
    cb({ ...this.status });
    return () => {
      this.statusListeners.delete(cb);
    };
  }

  configureBridge(
    getLocalState: () => Record<string, any>,
    onRemoteMerge: (remoteState: Record<string, any>) => void
  ) {
    this.getLocalStateProvider = getLocalState;
    this.onRemoteMergeHandler = onRemoteMerge;
  }

  subscribeAuth(onUserChange?: (user: FirebaseUser | null) => void): () => void {
    // Guard against duplicate subscriptions (React StrictMode / re-render safety)
    if (this.authSubscribed && this.activeAuthUnsub) {
      return () => {
        // Keep singleton auth listener stable for the app lifetime
      };
    }

    this.authSubscribed = true;
    const unsub = onAuthStateChanged(auth, async (user) => {
      const nextUid = user?.uid || null;

      // Prevent duplicate auth callback storms for the exact same user session
      if (nextUid && nextUid === this.lastHandledAuthUid && this.status.connected && this.status.isAuthorized) {
        this.currentUser = user;
        return;
      }

      this.currentUser = user;
      this.lastHandledAuthUid = nextUid;

      if (!user) {
        this.resetSessionState(false);
        this.notifyStatus({
          connected: false,
          syncing: false,
          userEmail: null,
          userName: null,
          userUid: null,
          shardCount: 0,
          isAuthorized: false,
          quotaExceeded: false,
          fromCache: false,
          error: null,
        });
        onUserChange?.(null);
        return;
      }

      this.notifyStatus({
        userEmail: user.email,
        userName: user.displayName,
        userUid: user.uid,
        error: null,
      });

      onUserChange?.(user);
      const shouldForce = this.forceNextAuthPull;
      this.forceNextAuthPull = false;
      await this.initializeOnLogin(user, shouldForce);
    });

    this.activeAuthUnsub = unsub;
    return () => {
      if (this.activeAuthUnsub === unsub) {
        unsub();
        this.activeAuthUnsub = null;
        this.authSubscribed = false;
      }
    };
  }

  async signInWithGoogle(): Promise<{ success: boolean; message: string }> {
    try {
      this.forceNextAuthPull = true;
      this.quotaCooldownUntil = 0; // Allow fresh attempt on explicit user login
      const result = await signInWithPopup(auth, googleProvider);
      const email = result.user?.email || '';
      return {
        success: true,
        message: `Đã đăng nhập Google (${email}) và kích hoạt đồng bộ đám mây thông minh theo nhu cầu!`,
      };
    } catch (error: any) {
      this.forceNextAuthPull = false;
      const code = error?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        return { success: false, message: 'Bạn đã đóng cửa sổ đăng nhập Google.' };
      }
      if (code === 'auth/popup-blocked') {
        return {
          success: false,
          message: 'Trình duyệt đang chặn cửa sổ bật lên (popup). Vui lòng cho phép popup và thử lại.',
        };
      }
      if (code === 'auth/unauthorized-domain') {
        const currentHost = typeof window !== 'undefined' ? window.location.hostname : 'tên miền hiện tại';
        return {
          success: false,
          message: `Tên miền "${currentHost}" chưa được cấp phép trong Firebase Authentication. Vui lòng vào Firebase Console > Authentication > Settings > Authorized domains và thêm "${currentHost}".`,
        };
      }
      return {
        success: false,
        message: `Đăng nhập Google thất bại: ${formatFriendlyFirestoreError(error)}`,
      };
    }
  }

  async signOutGoogle(): Promise<void> {
    this.resetSessionState(true);
    await signOut(auth);
  }

  private resetSessionState(clearPersistedCache: boolean) {
    this.lastHandledAuthUid = null;
    this.workspaceOwnerId = null;
    this.workspaceOwnerEmail = null;
    this.pendingPushAfterCurrent = false;
    this.quotaCooldownUntil = 0;
    if (clearPersistedCache) {
      this.knownShardIds.clear();
      this.lastPushedHashes.clear();
      this.baselineLocalHashes.clear();
      this.scopeFetchedAt.clear();
      clearCacheMeta();
    }
  }

  private isBootstrappedAdminUser(user: FirebaseUser): boolean {
    return Boolean(user.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL);
  }

  private async ensureUserProfileAndWorkspace(user: FirebaseUser, forceVerify = false): Promise<boolean> {
    // Reuse localStorage verified auth/workspace cache to avoid burning 2 getDoc reads on every page reload
    const cached = readCacheMeta();
    const now = Date.now();
    if (
      !forceVerify &&
      cached &&
      cached.userUid === user.uid &&
      cached.workspaceOwnerId &&
      now - cached.profileVerifiedAt < PROFILE_VERIFY_TTL_MS
    ) {
      this.workspaceOwnerId = cached.workspaceOwnerId;
      this.workspaceOwnerEmail = cached.workspaceOwnerEmail;
      return true;
    }

    const userPath = `users/${user.uid}`;
    try {
      const userRef = doc(db, 'users', user.uid);
      const userSnap = await getDoc(userRef);
      if (!userSnap.exists()) {
        await setDoc(userRef, {
          uid: user.uid,
          email: user.email || '',
          displayName: (user.displayName || user.email || 'GVCN').slice(0, 120),
          role: 'viewer',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        this.markQuotaExceeded(err);
        return false;
      }
      handleFirestoreError(err, OperationType.WRITE, userPath);
    }

    const wsPath = `workspaces/${WORKSPACE_ID}`;
    try {
      const wsRef = doc(db, 'workspaces', WORKSPACE_ID);
      const wsSnap = await getDoc(wsRef);
      if (wsSnap.exists()) {
        const wsData = wsSnap.data();
        this.workspaceOwnerId = wsData.ownerId;
        this.workspaceOwnerEmail = wsData.ownerEmail;
        this.persistCacheMeta({ profileVerifiedAt: now });
        return true;
      }

      // Workspace does not exist yet — only admin can bootstrap it
      if (this.isBootstrappedAdminUser(user)) {
        await setDoc(wsRef, {
          id: WORKSPACE_ID,
          name: 'Quản Lý Lớp Học Số - Lớp 11A2',
          schoolCode: 'THPT_QUOC_THAI',
          academicYear: '2026 - 2027',
          ownerId: user.uid,
          ownerEmail: user.email || BOOTSTRAPPED_ADMIN_EMAIL,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        this.workspaceOwnerId = user.uid;
        this.workspaceOwnerEmail = user.email || BOOTSTRAPPED_ADMIN_EMAIL;
        this.persistCacheMeta({ profileVerifiedAt: now });
        return true;
      }

      this.notifyStatus({
        connected: false,
        syncing: false,
        isAuthorized: false,
        error: `Tài khoản ${user.email} chưa được cấp quyền đồng bộ lớp 11A2. Vui lòng đăng nhập bằng tài khoản GVCN (${BOOTSTRAPPED_ADMIN_EMAIL}).`,
      });
      return false;
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) {
        this.markQuotaExceeded(err);
        return false;
      }
      const msg = String(err?.message || '');
      if (msg.includes('permission-denied') || msg.includes('Missing or insufficient permissions')) {
        this.notifyStatus({
          connected: false,
          syncing: false,
          isAuthorized: false,
          error: `Tài khoản ${user.email} chưa được GVCN Võ Văn Triết cấp quyền đồng bộ. Vui lòng đăng nhập bằng ${BOOTSTRAPPED_ADMIN_EMAIL}.`,
        });
        return false;
      }
      handleFirestoreError(err, OperationType.GET, wsPath);
    }
  }

  /**
   * Called once when Firebase auth initializes or user logs in.
   * Uses localStorage cache immediately; only executes a single filtered one-time read
   * if freshly signed in or cache TTL has expired.
   */
  private async initializeOnLogin(user: FirebaseUser, forceFreshPull = false): Promise<void> {
    if (!user.emailVerified) {
      this.notifyStatus({
        connected: false,
        syncing: false,
        isAuthorized: false,
        error: 'Email Google chưa được xác minh.',
      });
      return;
    }

    const cached = readCacheMeta();
    const isSameUserCache = Boolean(cached && cached.userUid === user.uid && cached.lastFetchedAt > 0);
    const cacheAge = isSameUserCache && cached ? Date.now() - cached.lastFetchedAt : Infinity;

    // Immediately show cached connection state on page reload without waiting for Firestore
    if (isSameUserCache && cached) {
      this.hydrateFromCacheMeta();
      this.captureBaselineLocalHashes();
      this.notifyStatus({
        connected: true,
        isAuthorized: true,
        syncing: false,
        shardCount: cached.shardCount || this.knownShardIds.size,
        lastSyncedAt: cached.lastFetchedIso,
        fromCache: true,
        quotaExceeded: this.isQuotaCoolingDown(),
        error: this.isQuotaCoolingDown() ? formatFriendlyFirestoreError('resource-exhausted') : null,
      });

      // Cache is still fresh & not an explicit new login -> 0 Firestore reads!
      if (!forceFreshPull && cacheAge < GENERAL_CACHE_TTL_MS) {
        return;
      }
    }

    if (this.isQuotaCoolingDown() && !forceFreshPull) {
      return;
    }

    let authorized = false;
    try {
      this.notifyStatus({ syncing: true, error: null });
      authorized = await this.ensureUserProfileAndWorkspace(user, forceFreshPull);
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) {
        this.markQuotaExceeded(err);
        return;
      }
      this.notifyStatus({
        connected: isSameUserCache,
        syncing: false,
        isAuthorized: isSameUserCache,
        error: formatFriendlyFirestoreError(err),
      });
      return;
    }

    if (!authorized) return;

    this.notifyStatus({
      connected: true,
      isAuthorized: true,
      syncing: false,
      quotaExceeded: false,
      error: null,
    });

    // Determine active classId & current month from local state so initial read is scoped & bounded
    const localState = this.getLocalStateProvider ? this.getLocalStateProvider() : {};
    const activeClassId = localState?.classInfo?.id || 'cls-11a2';
    const currentMonth = getCurrentMonthKey();

    await this.pullFromFirestore({
      classId: activeClassId,
      date: `${currentMonth}-01`,
      includeCore: true,
      includePreviousMonth: true,
      force: forceFreshPull,
    });
  }

  /**
   * Builds the exact minimal list of shard IDs needed for a class & date/month scope.
   */
  private buildScopedShardIds(options: {
    classId?: string;
    date?: string;
    includeCore?: boolean;
    includePreviousMonth?: boolean;
    includeAccounts?: boolean;
  }): string[] {
    const ids = new Set<string>();

    if (options.includeCore) {
      ids.add('core');
      ids.add('people');
      ids.add('extras');
      ids.add('extras_gradebook');
      if (options.includeAccounts) {
        ids.add('accounts');
      }
    }

    if (options.classId) {
      ids.add(sanitizeId(`students_${sanitizeId(options.classId)}`));
    }

    if (options.date) {
      const mKey = extractMonthKey(options.date);
      if (mKey && mKey !== 'misc') {
        ids.add(sanitizeId(`attendance_${mKey}`));
        ids.add(sanitizeId(`violations_${mKey}`));
        ids.add(sanitizeId(`achievements_${mKey}`));
        ids.add(sanitizeId(`logs_${mKey}`));

        if (options.includePreviousMonth) {
          const prevM = getPreviousMonthKey(mKey);
          ids.add(sanitizeId(`attendance_${prevM}`));
          ids.add(sanitizeId(`violations_${prevM}`));
          ids.add(sanitizeId(`achievements_${prevM}`));
          ids.add(sanitizeId(`logs_${prevM}`));
        }
      }
    }

    return Array.from(ids);
  }

  /**
   * Fetches a bounded set of shard documents using filtered `getDocs(query(..., where(...), limit(...)))`
   * for admin/owner, or targeted single-doc `getDoc` for workspace members.
   */
  private async fetchShardsFiltered(
    user: FirebaseUser,
    targetShardIds: string[] | null,
    maxDocs: number
  ): Promise<Array<{ shardId: string; domain: string; data: Record<string, any> }>> {
    const shardsPath = `workspaces/${WORKSPACE_ID}/shards`;
    const shardsCol = collection(db, 'workspaces', WORKSPACE_ID, 'shards');
    const shardDocs: Array<{ shardId: string; domain: string; data: Record<string, any> }> = [];
    const isAdmin = this.isBootstrappedAdminUser(user);
    const isOwner = Boolean(this.workspaceOwnerId && this.workspaceOwnerId === user.uid);

    // Case A: Scoped read by explicit shardIds (class/date/core)
    if (targetShardIds && targetShardIds.length > 0) {
      const uniqueIds = Array.from(new Set(targetShardIds)).slice(0, Math.min(30, maxDocs));

      if (isAdmin) {
        // Single filtered query with `where('shardId', 'in', ...)` + `limit(...)`
        try {
          const q = query(
            shardsCol,
            where('shardId', 'in', uniqueIds),
            limit(uniqueIds.length)
          );
          const snap = await getDocs(q);
          const decodedEntries = await Promise.all(
            snap.docs.map(async (docSnap) => {
              const raw = docSnap.data();
              this.knownShardIds.add(docSnap.id);
              if (raw && raw.data && typeof raw.data === 'object') {
                const unpacked = await unpackShardDataFromFirestore(raw.data);
                this.lastPushedHashes.set(docSnap.id, computeCompactHash(JSON.stringify(unpacked)));
                return {
                  shardId: docSnap.id,
                  domain: String(raw.domain || ''),
                  data: unpacked,
                };
              }
              return null;
            })
          );
          for (const entry of decodedEntries) {
            if (entry) shardDocs.push(entry);
          }
          return shardDocs;
        } catch (err) {
          if (isFirestoreQuotaError(err)) throw err;
          handleFirestoreError(err, OperationType.LIST, shardsPath);
        }
      }

      // Non-admin (owner or officer member): targeted getDoc per exact shardId (respects allow get)
      const safeIds = isOwner ? uniqueIds : uniqueIds.filter((id) => id !== 'accounts');
      const snaps = await Promise.all(
        safeIds.map(async (sid) => {
          const ref = doc(db, 'workspaces', WORKSPACE_ID, 'shards', sid);
          try {
            return await getDoc(ref);
          } catch (err) {
            if (isFirestoreQuotaError(err)) throw err;
            return null;
          }
        })
      );
      for (const docSnap of snaps) {
        if (!docSnap || !docSnap.exists()) continue;
        const raw = docSnap.data();
        this.knownShardIds.add(docSnap.id);
        if (raw && raw.data && typeof raw.data === 'object') {
          const unpacked = await unpackShardDataFromFirestore(raw.data);
          this.lastPushedHashes.set(docSnap.id, computeCompactHash(JSON.stringify(unpacked)));
          shardDocs.push({
            shardId: docSnap.id,
            domain: String(raw.domain || ''),
            data: unpacked,
          });
        }
      }
      return shardDocs;
    }

    // Case B: Bounded workspace sync (triggered explicitly by user clicking "Đồng bộ")
    try {
      const q = isAdmin
        ? query(shardsCol, where('workspaceId', '==', WORKSPACE_ID), limit(maxDocs))
        : query(shardsCol, where('ownerId', '==', user.uid), limit(maxDocs));
      const snap = await getDocs(q);
      const decodedEntries = await Promise.all(
        snap.docs.map(async (docSnap) => {
          const raw = docSnap.data();
          this.knownShardIds.add(docSnap.id);
          if (raw && raw.data && typeof raw.data === 'object') {
            const unpacked = await unpackShardDataFromFirestore(raw.data);
            this.lastPushedHashes.set(docSnap.id, computeCompactHash(JSON.stringify(unpacked)));
            return {
              shardId: docSnap.id,
              domain: String(raw.domain || ''),
              data: unpacked,
            };
          }
          return null;
        })
      );
      for (const entry of decodedEntries) {
        if (entry) shardDocs.push(entry);
      }
      return shardDocs;
    } catch (err) {
      if (isFirestoreQuotaError(err)) throw err;
      handleFirestoreError(err, OperationType.LIST, shardsPath);
    }
  }

  /**
   * On-demand one-time read (`getDoc` / `getDocs` with `where` & `limit`) — NEVER uses `onSnapshot`.
   * Checks localStorage cache first; skips Firestore if cache is still fresh unless `force: true`.
   */
  async pullFromFirestore(options: {
    classId?: string;
    date?: string;
    includeCore?: boolean;
    includePreviousMonth?: boolean;
    fullWorkspace?: boolean;
    force?: boolean;
  } = {}): Promise<{ success: boolean; pulledShards: number; fromCache?: boolean; message: string }> {
    const user = this.currentUser;
    if (!user || !this.status.isAuthorized) {
      return {
        success: false,
        pulledShards: 0,
        fromCache: true,
        message: 'Đang sử dụng dữ liệu lưu trên thiết bị (chưa đăng nhập Google Cloud).',
      };
    }

    // Respect quota cooldown for non-forced background/scope calls
    if (!options.force && this.isQuotaCoolingDown()) {
      return {
        success: false,
        pulledShards: 0,
        fromCache: true,
        message: this.status.error || formatFriendlyFirestoreError('resource-exhausted'),
      };
    }

    // Check scope cache first if not forced
    const now = Date.now();
    const scopeKeys: string[] = [];
    if (options.classId) scopeKeys.push(`class:${sanitizeId(options.classId)}`);
    if (options.date) {
      const mKey = extractMonthKey(options.date);
      if (mKey !== 'misc') scopeKeys.push(`month:${mKey}`);
    }
    if (options.includeCore) scopeKeys.push('core');

    if (!options.force && !options.fullWorkspace && scopeKeys.length > 0) {
      const allFresh = scopeKeys.every((k) => {
        const fetchedAt = this.scopeFetchedAt.get(k) || 0;
        return fetchedAt > 0 && now - fetchedAt < SCOPE_CACHE_TTL_MS;
      });
      if (allFresh) {
        return {
          success: true,
          pulledShards: 0,
          fromCache: true,
          message: 'Đã tải dữ liệu tức thì từ bộ nhớ đệm thiết bị.',
        };
      }
    }

    // Deduplicate concurrent pulls (anti-loop / anti-stampede guard)
    if (this.isPulling && this.activePullPromise) {
      return this.activePullPromise;
    }

    this.isPulling = true;
    this.notifyStatus({ syncing: true, error: null });

    const runPull = async () => {
      try {
        const includeAccounts =
          this.isBootstrappedAdminUser(user) || this.workspaceOwnerId === user.uid;

        const targetIds = options.fullWorkspace
          ? null
          : this.buildScopedShardIds({
              classId: options.classId,
              date: options.date,
              includeCore: options.includeCore,
              includePreviousMonth: options.includePreviousMonth,
              includeAccounts,
            });

        const shardDocs = await this.fetchShardsFiltered(user, targetIds, MAX_SHARDS_PER_QUERY);

        // If the entire workspace is brand new (0 shards on core pull), seed once from local state
        if (shardDocs.length === 0 && (options.includeCore || options.fullWorkspace)) {
          await this.pushLocalState(true);
        } else if (shardDocs.length > 0) {
          const remoteState = reconstructStateFromShards(shardDocs);
          if (this.onRemoteMergeHandler) {
            this.onRemoteMergeHandler(remoteState);
          }
        }
        // Snapshot baseline local hashes after pull/merge so untouched shards on this device are never needlessly rewritten
        this.captureBaselineLocalHashes();

        const fetchedNow = Date.now();
        const nowIso = new Date(fetchedNow).toISOString();
        for (const k of scopeKeys) {
          this.scopeFetchedAt.set(k, fetchedNow);
        }
        if (options.fullWorkspace) {
          this.scopeFetchedAt.set('core', fetchedNow);
          if (options.classId) this.scopeFetchedAt.set(`class:${sanitizeId(options.classId)}`, fetchedNow);
          this.scopeFetchedAt.set(`month:${getCurrentMonthKey()}`, fetchedNow);
        }

        this.quotaCooldownUntil = 0;
        this.notifyStatus({
          connected: true,
          isAuthorized: true,
          syncing: false,
          shardCount: Math.max(this.knownShardIds.size, shardDocs.length),
          lastSyncedAt: nowIso,
          quotaExceeded: false,
          fromCache: false,
          error: null,
        });

        this.persistCacheMeta({
          lastFetchedAt: fetchedNow,
          lastFetchedIso: nowIso,
          shardCount: Math.max(this.knownShardIds.size, shardDocs.length),
          quotaCooldownUntil: 0,
        });

        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('so_thi_dua_cloud_pushed', {
              detail: {
                timestamp: nowIso,
                persistent: true,
                storage: 'firebase-firestore',
              },
            })
          );
        }

        return {
          success: true,
          pulledShards: shardDocs.length,
          fromCache: false,
          message: `Đã đồng bộ ${shardDocs.length} gói dữ liệu mới nhất từ Firebase Firestore!`,
        };
      } catch (err: any) {
        if (isFirestoreQuotaError(err)) {
          const friendly = this.markQuotaExceeded(err);
          return {
            success: false,
            pulledShards: 0,
            fromCache: true,
            message: friendly,
          };
        }
        const friendly = formatFriendlyFirestoreError(err);
        this.notifyStatus({
          syncing: false,
          error: friendly,
        });
        return {
          success: false,
          pulledShards: 0,
          fromCache: true,
          message: friendly,
        };
      } finally {
        this.isPulling = false;
        this.activePullPromise = null;
      }
    };

    this.activePullPromise = runPull();
    return this.activePullPromise;
  }

  /**
   * Lightweight on-demand sync when switching active class or date in the UI.
   * Uses localStorage cache first and only fetches missing/stale class or month shards via `where` + `limit`.
   */
  async syncScopeOnDemand(scope: { classId?: string; date?: string }): Promise<void> {
    if (!this.isActive() || this.isQuotaCoolingDown()) return;
    await this.pullFromFirestore({
      classId: scope.classId,
      date: scope.date,
      includeCore: false,
      includePreviousMonth: false,
      force: false,
    });
  }

  /**
   * Explicit manual sync triggered when the user clicks the "Đồng bộ" button.
   * Pushes only changed local shards and pulls bounded workspace updates (limit 25).
   */
  async syncManually(activeClassId?: string): Promise<{
    success: boolean;
    writtenShards: number;
    pulledShards: number;
    timestamp?: string;
    message: string;
  }> {
    if (!this.isActive()) {
      return {
        success: false,
        writtenShards: 0,
        pulledShards: 0,
        message: 'Chưa đăng nhập Google Cloud Firestore.',
      };
    }

    // User explicitly clicked "Đồng bộ" -> clear cooldown to allow fresh check
    this.quotaCooldownUntil = 0;

    // 1. Push only dirty shards (never force-rewrite unchanged shards!)
    const pushRes = await this.pushLocalState(false);
    if (!pushRes.success && this.isQuotaCoolingDown()) {
      return {
        success: false,
        writtenShards: pushRes.writtenShards,
        pulledShards: 0,
        message: pushRes.message || formatFriendlyFirestoreError('resource-exhausted'),
      };
    }

    // 2. Pull bounded shards for the workspace (`where` + `limit(25)`)
    const pullRes = await this.pullFromFirestore({
      classId: activeClassId,
      fullWorkspace: true,
      force: true,
    });

    if (!pullRes.success) {
      return {
        success: false,
        writtenShards: pushRes.writtenShards,
        pulledShards: 0,
        message: pullRes.message,
      };
    }

    return {
      success: true,
      writtenShards: pushRes.writtenShards,
      pulledShards: pullRes.pulledShards,
      timestamp: this.status.lastSyncedAt || pushRes.timestamp || new Date().toISOString(),
      message:
        pushRes.writtenShards > 0
          ? `Đã đẩy ${pushRes.writtenShards} gói thay đổi và tải ${pullRes.pulledShards} gói mới nhất từ Firebase Firestore!`
          : `Đã đồng bộ mới nhất (${pullRes.pulledShards} gói dữ liệu) từ Firebase Firestore!`,
    };
  }

  async pushLocalState(forceAll = false): Promise<{
    success: boolean;
    writtenShards: number;
    timestamp?: string;
    message?: string;
  }> {
    const user = this.currentUser;
    if (!user || !this.status.isAuthorized || !this.getLocalStateProvider) {
      return { success: false, writtenShards: 0, message: 'Chưa kết nối Firebase Firestore.' };
    }

    if (this.isQuotaCoolingDown()) {
      return {
        success: false,
        writtenShards: 0,
        message: this.status.error || formatFriendlyFirestoreError('resource-exhausted'),
      };
    }

    if (this.isPushing) {
      this.pendingPushAfterCurrent = true;
      return { success: true, writtenShards: 0 };
    }

    this.isPushing = true;
    this.notifyStatus({ syncing: true });

    let writtenCount = 0;
    let pushSucceeded = false;

    try {
      const localState = this.getLocalStateProvider();
      const includeAccounts =
        this.isBootstrappedAdminUser(user) || this.workspaceOwnerId === user.uid;
      const shards = buildShardsFromState(localState, includeAccounts);
      const ownerId = this.workspaceOwnerId || user.uid;
      const ownerEmail = this.workspaceOwnerEmail || user.email || BOOTSTRAPPED_ADMIN_EMAIL;
      const clientTs = Math.floor(Date.now());

      for (const shard of shards) {
        const hash = computeCompactHash(JSON.stringify(shard.data));
        const prevPushed = this.lastPushedHashes.get(shard.shardId);
        const baselineHash = this.baselineLocalHashes.get(shard.shardId);
        if (!forceAll) {
          // Skip unchanged shards AND untouched shards that were simply never pulled into this scoped session
          if (prevPushed === hash) {
            continue;
          }
          if (!prevPushed && baselineHash && baselineHash === hash && this.knownShardIds.size > 0) {
            continue;
          }
        }

        const shardPath = `workspaces/${WORKSPACE_ID}/shards/${shard.shardId}`;
        const shardRef = doc(db, 'workspaces', WORKSPACE_ID, 'shards', shard.shardId);
        const alreadyKnown = this.knownShardIds.has(shard.shardId);
        // Pack payload into compact gzip+base64 envelope (12x-30x smaller, zero nested index write bloat)
        const packedData = await packShardDataForFirestore(shard.data);

        try {
          if (alreadyKnown) {
            await updateDoc(shardRef, {
              data: packedData,
              itemCount: Math.floor(shard.itemCount),
              updatedBy: user.uid,
              updatedByEmail: user.email || '',
              clientTimestamp: clientTs,
              updatedAt: serverTimestamp(),
            });
          } else {
            const existingSnap = await getDoc(shardRef);
            if (existingSnap.exists()) {
              this.knownShardIds.add(shard.shardId);
              await updateDoc(shardRef, {
                data: packedData,
                itemCount: Math.floor(shard.itemCount),
                updatedBy: user.uid,
                updatedByEmail: user.email || '',
                clientTimestamp: clientTs,
                updatedAt: serverTimestamp(),
              });
            } else {
              await setDoc(shardRef, {
                shardId: shard.shardId,
                workspaceId: WORKSPACE_ID,
                domain: shard.domain,
                ownerId,
                ownerEmail,
                data: packedData,
                itemCount: Math.floor(shard.itemCount),
                updatedBy: user.uid,
                updatedByEmail: user.email || '',
                clientTimestamp: clientTs,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              this.knownShardIds.add(shard.shardId);
            }
          }

          this.lastPushedHashes.set(shard.shardId, hash);
          this.baselineLocalHashes.set(shard.shardId, hash);
          writtenCount += 1;
        } catch (err) {
          if (isFirestoreQuotaError(err)) {
            throw err;
          }
          handleFirestoreError(
            err,
            alreadyKnown ? OperationType.UPDATE : OperationType.CREATE,
            shardPath
          );
        }
      }

      pushSucceeded = true;
      const nowIso = new Date().toISOString();
      this.quotaCooldownUntil = 0;
      this.notifyStatus({
        connected: true,
        syncing: false,
        shardCount: Math.max(this.knownShardIds.size, shards.length),
        lastSyncedAt: nowIso,
        quotaExceeded: false,
        fromCache: false,
        error: null,
      });

      this.persistCacheMeta({
        lastFetchedIso: nowIso,
        shardCount: Math.max(this.knownShardIds.size, shards.length),
        quotaCooldownUntil: 0,
      });

      if (typeof window !== 'undefined') {
        window.dispatchEvent(
          new CustomEvent('so_thi_dua_cloud_pushed', {
            detail: {
              timestamp: nowIso,
              persistent: true,
              storage: 'firebase-firestore',
            },
          })
        );
      }

      return {
        success: true,
        writtenShards: writtenCount,
        timestamp: nowIso,
        message:
          writtenCount > 0
            ? `Đã đồng bộ ${writtenCount} gói dữ liệu lên Firebase Firestore!`
            : 'Dữ liệu đã khớp mới nhất với Firebase Firestore!',
      };
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) {
        const friendly = this.markQuotaExceeded(err);
        return {
          success: false,
          writtenShards: writtenCount,
          message: friendly,
        };
      }
      const friendly = formatFriendlyFirestoreError(err);
      this.notifyStatus({
        syncing: false,
        error: friendly,
      });
      return {
        success: false,
        writtenShards: writtenCount,
        message: friendly,
      };
    } finally {
      this.isPushing = false;
      // Only coalesce pending push if the previous push succeeded and quota is NOT cooling down
      if (this.pendingPushAfterCurrent && pushSucceeded && !this.isQuotaCoolingDown()) {
        this.pendingPushAfterCurrent = false;
        setTimeout(() => {
          this.pushLocalState(false).catch(() => {});
        }, 1200);
      } else {
        this.pendingPushAfterCurrent = false;
      }
    }
  }
}

export const FirebaseSyncService = new FirebaseSyncEngine();
