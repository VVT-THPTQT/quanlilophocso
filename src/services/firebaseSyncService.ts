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
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  Unsubscribe,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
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
}

interface ShardDescriptor {
  shardId: string;
  domain: SyncShardDomain;
  data: Record<string, any>;
  itemCount: number;
}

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

  // 4. Extras (notifications, recent auditLogs, gradebookMap, reportRemarksMap)
  const auditLogs = Array.isArray(state.auditLogs) ? state.auditLogs.slice(0, 350) : [];
  const notifications = Array.isArray(state.notifications) ? state.notifications.slice(0, 200) : [];
  const extrasData = sanitizeForFirestore({
    notifications,
    auditLogs,
    gradebookMap: state.gradebookMap && typeof state.gradebookMap === 'object' ? state.gradebookMap : {},
    reportRemarksMap:
      state.reportRemarksMap && typeof state.reportRemarksMap === 'object' ? state.reportRemarksMap : {},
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

  // 9. Attendance sharded by month (critical: keeps every doc < 200KB instead of 672KB+ combined)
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

function reconstructStateFromShards(shardDocs: Array<{ shardId: string; domain: string; data: Record<string, any> }>): Record<string, any> {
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
  private workspaceOwnerId: string | null = null;
  private workspaceOwnerEmail: string | null = null;
  private unsubscribeShards: Unsubscribe | null = null;
  private knownShardIds = new Set<string>();
  private lastPushedHashes = new Map<string, string>();
  private isPushing = false;
  private pendingPushAfterCurrent = false;
  private hasInitialSnapshot = false;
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
  };

  private getLocalStateProvider: (() => Record<string, any>) | null = null;
  private onRemoteMergeHandler: ((remoteState: Record<string, any>) => void) | null = null;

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
    return onAuthStateChanged(auth, async (user) => {
      this.currentUser = user;
      if (!user) {
        this.stopRealtimeSync();
        this.notifyStatus({
          connected: false,
          syncing: false,
          userEmail: null,
          userName: null,
          userUid: null,
          shardCount: 0,
          isAuthorized: false,
          error: null,
        });
        onUserChange?.(null);
        return;
      }

      this.notifyStatus({
        userEmail: user.email,
        userName: user.displayName,
        userUid: user.uid,
        syncing: true,
        error: null,
      });

      onUserChange?.(user);
      await this.startRealtimeSync(user);
    });
  }

  async signInWithGoogle(): Promise<{ success: boolean; message: string }> {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const email = result.user?.email || '';
      return {
        success: true,
        message: `Đã đăng nhập Google (${email}) và kích hoạt đồng bộ đa thiết bị thời gian thực!`,
      };
    } catch (error: any) {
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
      return {
        success: false,
        message: `Đăng nhập Google thất bại: ${error?.message || 'Lỗi xác thực'}`,
      };
    }
  }

  async signOutGoogle(): Promise<void> {
    this.stopRealtimeSync();
    await signOut(auth);
  }

  private stopRealtimeSync() {
    if (this.unsubscribeShards) {
      this.unsubscribeShards();
      this.unsubscribeShards = null;
    }
    this.knownShardIds.clear();
    this.lastPushedHashes.clear();
    this.hasInitialSnapshot = false;
    this.workspaceOwnerId = null;
    this.workspaceOwnerEmail = null;
  }

  private isBootstrappedAdminUser(user: FirebaseUser): boolean {
    return Boolean(user.emailVerified && user.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL);
  }

  private async ensureUserProfileAndWorkspace(user: FirebaseUser): Promise<boolean> {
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

  async startRealtimeSync(user: FirebaseUser): Promise<void> {
    this.stopRealtimeSync();
    if (!user.emailVerified) {
      this.notifyStatus({
        connected: false,
        syncing: false,
        isAuthorized: false,
        error: 'Email Google chưa được xác minh.',
      });
      return;
    }

    let authorized = false;
    try {
      authorized = await this.ensureUserProfileAndWorkspace(user);
    } catch (err: any) {
      this.notifyStatus({
        connected: false,
        syncing: false,
        isAuthorized: false,
        error: err?.message || 'Không thể kết nối Firebase Firestore.',
      });
      return;
    }

    if (!authorized) return;

    const shardsPath = `workspaces/${WORKSPACE_ID}/shards`;
    const shardsCol = collection(db, 'workspaces', WORKSPACE_ID, 'shards');

    this.notifyStatus({
      connected: true,
      isAuthorized: true,
      syncing: true,
      error: null,
    });

    this.unsubscribeShards = onSnapshot(
      shardsCol,
      async (snapshot) => {
        // Ignore pure local latency-compensated echo while writes are still in-flight
        if (snapshot.metadata.hasPendingWrites && this.hasInitialSnapshot) {
          return;
        }

        const shardDocs: Array<{ shardId: string; domain: string; data: Record<string, any> }> = [];
        snapshot.forEach((docSnap) => {
          const raw = docSnap.data();
          this.knownShardIds.add(docSnap.id);
          if (raw && raw.data && typeof raw.data === 'object') {
            this.lastPushedHashes.set(docSnap.id, JSON.stringify(raw.data));
            shardDocs.push({
              shardId: docSnap.id,
              domain: String(raw.domain || ''),
              data: raw.data,
            });
          }
        });

        const isFirstLoad = !this.hasInitialSnapshot;
        this.hasInitialSnapshot = true;

        if (shardDocs.length === 0) {
          // Empty Firestore database — seed immediately from local state
          await this.pushLocalState(true);
          return;
        }

        const remoteState = reconstructStateFromShards(shardDocs);

        // Detect if local device holds non-deleted items missing from Firestore (e.g., PC localStorage rescue)
        let needsLocalRescuePush = false;
        if (isFirstLoad && this.getLocalStateProvider) {
          const localState = this.getLocalStateProvider();
          const deletedVios = new Set(
            [...(remoteState.deletedViolationIds || []), ...(localState.deletedViolationIds || [])].map((x: any) =>
              String(x).trim().toLowerCase()
            )
          );
          const deletedAchs = new Set(
            [...(remoteState.deletedAchievementIds || []), ...(localState.deletedAchievementIds || [])].map((x: any) =>
              String(x).trim().toLowerCase()
            )
          );
          const deletedLogs = new Set(
            [...(remoteState.deletedCompetitionLogIds || []), ...(localState.deletedCompetitionLogIds || [])].map(
              (x: any) => String(x).trim().toLowerCase()
            )
          );

          const remoteVioIds = new Set((remoteState.violations || []).map((v: any) => v?.id));
          const remoteAchIds = new Set((remoteState.achievements || []).map((a: any) => a?.id));
          const remoteLogIds = new Set((remoteState.competitionLogs || []).map((l: any) => l?.id));
          const remoteAttKeys = new Set(
            (remoteState.attendance || []).map(
              (r: any) => `${r?.date}_${r?.session || 'morning'}_${String(r?.studentId || '').toLowerCase()}`
            )
          );

          const hasUnsyncedVio = (localState.violations || []).some(
            (v: any) => v?.id && !remoteVioIds.has(v.id) && !deletedVios.has(String(v.id).trim().toLowerCase())
          );
          const hasUnsyncedAch = (localState.achievements || []).some(
            (a: any) => a?.id && !remoteAchIds.has(a.id) && !deletedAchs.has(String(a.id).trim().toLowerCase())
          );
          const hasUnsyncedLog = (localState.competitionLogs || []).some(
            (l: any) => l?.id && !remoteLogIds.has(l.id) && !deletedLogs.has(String(l.id).trim().toLowerCase())
          );
          const hasUnsyncedAtt = (localState.attendance || []).some(
            (r: any) =>
              r?.studentId &&
              !remoteAttKeys.has(`${r.date}_${r.session || 'morning'}_${String(r.studentId).toLowerCase()}`)
          );

          if (hasUnsyncedVio || hasUnsyncedAch || hasUnsyncedLog || hasUnsyncedAtt) {
            needsLocalRescuePush = true;
          }
        }

        // Merge Firestore shards into local StorageService
        if (this.onRemoteMergeHandler) {
          this.onRemoteMergeHandler(remoteState);
        }

        const nowIso = new Date().toISOString();
        this.notifyStatus({
          connected: true,
          syncing: false,
          shardCount: shardDocs.length,
          lastSyncedAt: nowIso,
          error: null,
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

        // Push back any rescued local records so all other devices receive them immediately
        if (needsLocalRescuePush) {
          await this.pushLocalState(false);
        }
      },
      (err) => {
        this.notifyStatus({
          connected: false,
          syncing: false,
          error: err?.message || 'Lỗi lắng nghe đồng bộ Firestore.',
        });
        handleFirestoreError(err, OperationType.LIST, shardsPath);
      }
    );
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

    if (this.isPushing) {
      this.pendingPushAfterCurrent = true;
      return { success: true, writtenShards: 0 };
    }

    this.isPushing = true;
    this.notifyStatus({ syncing: true });

    let writtenCount = 0;
    try {
      const localState = this.getLocalStateProvider();
      const includeAccounts =
        this.isBootstrappedAdminUser(user) || this.workspaceOwnerId === user.uid;
      const shards = buildShardsFromState(localState, includeAccounts);
      const ownerId = this.workspaceOwnerId || user.uid;
      const ownerEmail = this.workspaceOwnerEmail || user.email || BOOTSTRAPPED_ADMIN_EMAIL;
      const clientTs = Math.floor(Date.now());

      for (const shard of shards) {
        const serialized = JSON.stringify(shard.data);
        if (!forceAll && this.lastPushedHashes.get(shard.shardId) === serialized) {
          continue;
        }

        const shardPath = `workspaces/${WORKSPACE_ID}/shards/${shard.shardId}`;
        const shardRef = doc(db, 'workspaces', WORKSPACE_ID, 'shards', shard.shardId);
        const alreadyKnown = this.knownShardIds.has(shard.shardId);

        try {
          if (alreadyKnown) {
            await updateDoc(shardRef, {
              data: shard.data,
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
                data: shard.data,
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
                data: shard.data,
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

          this.lastPushedHashes.set(shard.shardId, serialized);
          writtenCount += 1;
        } catch (err) {
          handleFirestoreError(
            err,
            alreadyKnown ? OperationType.UPDATE : OperationType.CREATE,
            shardPath
          );
        }
      }

      const nowIso = new Date().toISOString();
      this.notifyStatus({
        connected: true,
        syncing: false,
        shardCount: Math.max(this.knownShardIds.size, shards.length),
        lastSyncedAt: nowIso,
        error: null,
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
      this.notifyStatus({
        syncing: false,
        error: err?.message || 'Lỗi đẩy dữ liệu lên Firestore.',
      });
      return {
        success: false,
        writtenShards: writtenCount,
        message: err?.message || 'Đồng bộ Firebase Firestore thất bại.',
      };
    } finally {
      this.isPushing = false;
      if (this.pendingPushAfterCurrent) {
        this.pendingPushAfterCurrent = false;
        setTimeout(() => {
          this.pushLocalState(false).catch(() => {});
        }, 150);
      }
    }
  }
}

export const FirebaseSyncService = new FirebaseSyncEngine();
