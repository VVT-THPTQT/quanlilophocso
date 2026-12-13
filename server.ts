import express from "express";
import path from "path";
import fs from "fs";
import zlib from "zlib";
import { GoogleGenAI, Type } from "@google/genai";

// Disable HMR in AI Studio environment to prevent WebSocket port conflicts and flickering
process.env.DISABLE_HMR = "true";

// Global process error handlers to prevent sudden process exit
process.on("uncaughtException", (err) => {
  console.error("[Uncaught Exception]", err);
});

process.on("unhandledRejection", (reason) => {
  console.error("[Unhandled Rejection]", reason);
});

const IS_VERCEL = process.env.VERCEL === "1" || Boolean(process.env.VERCEL_ENV);
const SEED_SYNC_FILE_PATH = path.resolve(process.cwd(), "data", "cloud_sync_state.json");
const TMP_SYNC_FILE_PATH = "/tmp/cloud_sync_state.json";
const REDIS_STATE_KEY = "std_cloud_sync_state_v1";
const REDIS_META_KEY = "std_cloud_sync_meta_v1";
const BLOB_STATE_PATH = "std_cloud_sync_state_v1.json.gz";
const BLOB_META_PATH = "std_cloud_sync_meta_v1.json";

type CloudStorageBackend = "redis" | "vercel-blob" | "firebase-rtdb" | "disk" | "vercel-tmp";

function resolveRedisConfig(): { url: string; token: string } | null {
  const directPairs: Array<[string | undefined, string | undefined]> = [
    [process.env.KV_REST_API_URL, process.env.KV_REST_API_TOKEN],
    [process.env.UPSTASH_REDIS_REST_URL, process.env.UPSTASH_REDIS_REST_TOKEN],
    [process.env.REDIS_REST_API_URL, process.env.REDIS_REST_API_TOKEN],
  ];
  for (const [rawUrl, rawToken] of directPairs) {
    if (rawUrl && rawToken) {
      return { url: rawUrl.trim().replace(/\/+$/, ""), token: rawToken.trim() };
    }
  }
  // Auto-detect prefixed Vercel Marketplace Redis / KV env vars (e.g., STORAGE_KV_REST_API_URL)
  for (const key of Object.keys(process.env)) {
    if (key.endsWith("_KV_REST_API_URL") || key.endsWith("_UPSTASH_REDIS_REST_URL") || key.endsWith("_REDIS_REST_API_URL")) {
      const tokenKey = key.replace(/_URL$/, "_TOKEN");
      const rawUrl = process.env[key];
      const rawToken = process.env[tokenKey];
      if (rawUrl && rawToken) {
        return { url: rawUrl.trim().replace(/\/+$/, ""), token: rawToken.trim() };
      }
    }
  }
  return null;
}

function resolveBlobToken(): string | null {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    return process.env.BLOB_READ_WRITE_TOKEN.trim();
  }
  for (const key of Object.keys(process.env)) {
    if (key.endsWith("_BLOB_READ_WRITE_TOKEN") && process.env[key]) {
      return String(process.env[key]).trim();
    }
  }
  return null;
}

function resolveFirebaseRtdbConfig(): { url: string; auth?: string } | null {
  const rawUrl = process.env.FIREBASE_DATABASE_URL || process.env.VITE_FIREBASE_DATABASE_URL || "";
  if (!rawUrl.trim()) return null;
  const auth = (process.env.FIREBASE_DATABASE_SECRET || process.env.FIREBASE_AUTH_TOKEN || "").trim() || undefined;
  return { url: rawUrl.trim().replace(/\/+$/, ""), auth };
}

const REDIS_CFG = resolveRedisConfig();
const BLOB_TOKEN = resolveBlobToken();
const FIREBASE_RTDB_CFG = resolveFirebaseRtdbConfig();

function isRedisConfigured(): boolean {
  return Boolean(REDIS_CFG);
}

function isBlobConfigured(): boolean {
  return Boolean(BLOB_TOKEN);
}

function isFirebaseRtdbConfigured(): boolean {
  return Boolean(FIREBASE_RTDB_CFG);
}

function hasRemoteCloudStorage(): boolean {
  return isRedisConfigured() || isBlobConfigured() || isFirebaseRtdbConfigured();
}

function getStorageBackendName(): CloudStorageBackend {
  if (isRedisConfigured()) return "redis";
  if (isBlobConfigured()) return "vercel-blob";
  if (isFirebaseRtdbConfigured()) return "firebase-rtdb";
  if (IS_VERCEL) return "vercel-tmp";
  return "disk";
}

function isPersistentStorageConfigured(): boolean {
  return getStorageBackendName() !== "vercel-tmp";
}

interface CloudPersistResult {
  ok: boolean;
  backend: CloudStorageBackend;
  error?: string;
  at: number;
}

let memorySyncState: any | null = null;
let memoryInitialized = false;
let pendingCloudWritePromise: Promise<CloudPersistResult> | null = null;
let lastRemoteMetaCheckAt = 0;
let lastCloudPersistResult: CloudPersistResult = {
  ok: isPersistentStorageConfigured(),
  backend: getStorageBackendName(),
  error: isPersistentStorageConfigured()
    ? undefined
    : "Chưa kết nối Upstash Redis hoặc Vercel Blob trên Vercel",
  at: 0,
};

function encodeStateForCloud(data: any): string {
  const json = JSON.stringify(data);
  const compressed = zlib.gzipSync(Buffer.from(json, "utf8"));
  return "gz:" + compressed.toString("base64");
}

function decodeStateFromCloud(raw: string): any | null {
  if (!raw || typeof raw !== "string") return null;
  try {
    if (raw.startsWith("gz:")) {
      const buf = Buffer.from(raw.slice(3), "base64");
      const json = zlib.gunzipSync(buf).toString("utf8");
      return JSON.parse(json);
    }
    return JSON.parse(raw);
  } catch (err) {
    console.error("[Cloud State Decode Error]", err);
    return null;
  }
}

async function redisGet(key: string): Promise<string | null> {
  if (!REDIS_CFG) return null;
  try {
    const res = await fetch(`${REDIS_CFG.url}/get/${encodeURIComponent(key)}`, {
      headers: { Authorization: `Bearer ${REDIS_CFG.token}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json: any = await res.json();
    return typeof json?.result === "string" ? json.result : null;
  } catch (err) {
    console.warn("[Redis GET Error]", err);
    return null;
  }
}

async function redisPersistState(data: any): Promise<CloudPersistResult> {
  if (!REDIS_CFG || !data) {
    return { ok: false, backend: "redis", error: "Redis chưa cấu hình", at: Date.now() };
  }
  try {
    const encoded = encodeStateForCloud(data);
    const meta = JSON.stringify({
      serverTimestamp: data.serverTimestamp || Date.now(),
      syncedAt: data.syncedAt || data.lastUpdated || new Date().toISOString(),
    });
    const res = await fetch(`${REDIS_CFG.url}/pipeline`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${REDIS_CFG.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["SET", REDIS_STATE_KEY, encoded],
        ["SET", REDIS_META_KEY, meta],
      ]),
    });
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const error = `Redis HTTP ${res.status}${errText ? `: ${errText.slice(0, 120)}` : ""}`;
      console.warn("[Redis Pipeline SET Failed]", error);
      return { ok: false, backend: "redis", error, at: Date.now() };
    }
    const body: any = await res.json().catch(() => null);
    if (Array.isArray(body)) {
      const failedCmd = body.find((entry: any) => entry && entry.error);
      if (failedCmd) {
        const error = `Redis command error: ${failedCmd.error}`;
        console.warn("[Redis Pipeline Cmd Failed]", error);
        return { ok: false, backend: "redis", error, at: Date.now() };
      }
    }
    return { ok: true, backend: "redis", at: Date.now() };
  } catch (err: any) {
    const error = err?.message || "Lỗi kết nối Redis";
    console.warn("[Redis SET Error]", error);
    return { ok: false, backend: "redis", error, at: Date.now() };
  }
}

async function blobFindUrl(pathname: string): Promise<string | null> {
  if (!BLOB_TOKEN) return null;
  try {
    const listUrl = `https://blob.vercel-storage.com?prefix=${encodeURIComponent(pathname)}&limit=10`;
    const res = await fetch(listUrl, {
      headers: {
        Authorization: `Bearer ${BLOB_TOKEN}`,
        "x-api-version": "7",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json: any = await res.json();
    const blobs: any[] = Array.isArray(json?.blobs) ? json.blobs : [];
    const exact = blobs.find((b) => b?.pathname === pathname) || blobs[0];
    return exact?.url || null;
  } catch (err) {
    console.warn("[Vercel Blob List Error]", err);
    return null;
  }
}

async function blobLoadMeta(): Promise<{ serverTimestamp: number } | null> {
  const url = await blobFindUrl(BLOB_META_PATH);
  if (!url) return null;
  try {
    const sep = url.includes("?") ? "&" : "?";
    const res = await fetch(`${url}${sep}t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const json: any = await res.json();
    return { serverTimestamp: Number(json?.serverTimestamp || 0) };
  } catch (err) {
    console.warn("[Vercel Blob Meta GET Error]", err);
    return null;
  }
}

async function blobLoadState(): Promise<any | null> {
  const url = await blobFindUrl(BLOB_STATE_PATH);
  if (!url) return null;
  try {
    const sep = url.includes("?") ? "&" : "?";
    const res = await fetch(`${url}${sep}t=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) return null;
    const arrayBuf = await res.arrayBuffer();
    const buf = Buffer.from(arrayBuf);
    try {
      const json = zlib.gunzipSync(buf).toString("utf8");
      return JSON.parse(json);
    } catch {
      return decodeStateFromCloud(buf.toString("utf8"));
    }
  } catch (err) {
    console.warn("[Vercel Blob State GET Error]", err);
    return null;
  }
}

async function blobPersistState(data: any): Promise<CloudPersistResult> {
  if (!BLOB_TOKEN || !data) {
    return { ok: false, backend: "vercel-blob", error: "Vercel Blob chưa cấu hình", at: Date.now() };
  }
  try {
    const compressed = zlib.gzipSync(Buffer.from(JSON.stringify(data), "utf8"));
    const metaJson = JSON.stringify({
      serverTimestamp: data.serverTimestamp || Date.now(),
      syncedAt: data.syncedAt || data.lastUpdated || new Date().toISOString(),
    });
    const stateRes = await fetch(`https://blob.vercel-storage.com/${BLOB_STATE_PATH}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${BLOB_TOKEN}`,
        "x-api-version": "7",
        "x-add-random-suffix": "0",
        "x-allow-overwrite": "1",
        "x-cache-control-max-age": "0",
        "content-type": "application/octet-stream",
      },
      body: compressed,
    });
    if (!stateRes.ok) {
      const errText = await stateRes.text().catch(() => "");
      return {
        ok: false,
        backend: "vercel-blob",
        error: `Vercel Blob HTTP ${stateRes.status}${errText ? `: ${errText.slice(0, 120)}` : ""}`,
        at: Date.now(),
      };
    }
    const metaRes = await fetch(`https://blob.vercel-storage.com/${BLOB_META_PATH}`, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${BLOB_TOKEN}`,
        "x-api-version": "7",
        "x-add-random-suffix": "0",
        "x-allow-overwrite": "1",
        "x-cache-control-max-age": "0",
        "content-type": "application/json",
      },
      body: metaJson,
    });
    if (!metaRes.ok) {
      console.warn("[Vercel Blob Meta PUT Warning]", metaRes.status);
    }
    return { ok: true, backend: "vercel-blob", at: Date.now() };
  } catch (err: any) {
    const error = err?.message || "Lỗi kết nối Vercel Blob";
    console.warn("[Vercel Blob PUT Error]", error);
    return { ok: false, backend: "vercel-blob", error, at: Date.now() };
  }
}

function buildFirebaseUrl(nodePath: string): string {
  if (!FIREBASE_RTDB_CFG) return "";
  const base = `${FIREBASE_RTDB_CFG.url}/${nodePath}.json`;
  return FIREBASE_RTDB_CFG.auth ? `${base}?auth=${encodeURIComponent(FIREBASE_RTDB_CFG.auth)}` : base;
}

async function firebaseLoadMeta(): Promise<{ serverTimestamp: number } | null> {
  if (!FIREBASE_RTDB_CFG) return null;
  try {
    const res = await fetch(buildFirebaseUrl(REDIS_META_KEY), { cache: "no-store" });
    if (!res.ok) return null;
    const json: any = await res.json();
    if (!json || typeof json !== "object") return null;
    return { serverTimestamp: Number(json.serverTimestamp || 0) };
  } catch (err) {
    console.warn("[Firebase RTDB Meta GET Error]", err);
    return null;
  }
}

async function firebaseLoadState(): Promise<any | null> {
  if (!FIREBASE_RTDB_CFG) return null;
  try {
    const res = await fetch(buildFirebaseUrl(REDIS_STATE_KEY), { cache: "no-store" });
    if (!res.ok) return null;
    const json: any = await res.json();
    if (!json) return null;
    if (typeof json === "string") return decodeStateFromCloud(json);
    if (typeof json?.payload === "string") return decodeStateFromCloud(json.payload);
    return typeof json === "object" ? json : null;
  } catch (err) {
    console.warn("[Firebase RTDB State GET Error]", err);
    return null;
  }
}

async function firebasePersistState(data: any): Promise<CloudPersistResult> {
  if (!FIREBASE_RTDB_CFG || !data) {
    return { ok: false, backend: "firebase-rtdb", error: "Firebase RTDB chưa cấu hình", at: Date.now() };
  }
  try {
    const encoded = encodeStateForCloud(data);
    const meta = {
      serverTimestamp: data.serverTimestamp || Date.now(),
      syncedAt: data.syncedAt || data.lastUpdated || new Date().toISOString(),
    };
    const stateRes = await fetch(buildFirebaseUrl(REDIS_STATE_KEY), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ payload: encoded, ...meta }),
    });
    if (!stateRes.ok) {
      const errText = await stateRes.text().catch(() => "");
      return {
        ok: false,
        backend: "firebase-rtdb",
        error: `Firebase RTDB HTTP ${stateRes.status}${errText ? `: ${errText.slice(0, 120)}` : ""}`,
        at: Date.now(),
      };
    }
    await fetch(buildFirebaseUrl(REDIS_META_KEY), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(meta),
    }).catch(() => {});
    return { ok: true, backend: "firebase-rtdb", at: Date.now() };
  } catch (err: any) {
    const error = err?.message || "Lỗi kết nối Firebase RTDB";
    console.warn("[Firebase RTDB PUT Error]", error);
    return { ok: false, backend: "firebase-rtdb", error, at: Date.now() };
  }
}

async function fetchRemoteMetaTimestamp(): Promise<number> {
  if (isRedisConfigured()) {
    const metaRaw = await redisGet(REDIS_META_KEY);
    if (metaRaw) {
      try {
        return Number(JSON.parse(metaRaw)?.serverTimestamp || 0);
      } catch {}
    }
    return 0;
  }
  if (isBlobConfigured()) {
    const meta = await blobLoadMeta();
    return Number(meta?.serverTimestamp || 0);
  }
  if (isFirebaseRtdbConfigured()) {
    const meta = await firebaseLoadMeta();
    return Number(meta?.serverTimestamp || 0);
  }
  return 0;
}

async function fetchRemoteCloudState(): Promise<any | null> {
  if (isRedisConfigured()) {
    const raw = await redisGet(REDIS_STATE_KEY);
    return raw ? decodeStateFromCloud(raw) : null;
  }
  if (isBlobConfigured()) {
    return await blobLoadState();
  }
  if (isFirebaseRtdbConfigured()) {
    return await firebaseLoadState();
  }
  return null;
}

async function persistStateToCloud(data: any): Promise<CloudPersistResult> {
  let result: CloudPersistResult;
  if (isRedisConfigured()) {
    result = await redisPersistState(data);
  } else if (isBlobConfigured()) {
    result = await blobPersistState(data);
  } else if (isFirebaseRtdbConfigured()) {
    result = await firebasePersistState(data);
  } else if (IS_VERCEL) {
    result = {
      ok: false,
      backend: "vercel-tmp",
      error: "Vercel chưa kết nối Kho lưu trữ đám mây (Upstash Redis hoặc Vercel Blob)",
      at: Date.now(),
    };
  } else {
    result = { ok: true, backend: "disk", at: Date.now() };
  }
  lastCloudPersistResult = result;
  return result;
}

function readLocalDiskState(): any | null {
  try {
    if (IS_VERCEL && fs.existsSync(TMP_SYNC_FILE_PATH)) {
      return JSON.parse(fs.readFileSync(TMP_SYNC_FILE_PATH, "utf-8"));
    }
    if (fs.existsSync(SEED_SYNC_FILE_PATH)) {
      return JSON.parse(fs.readFileSync(SEED_SYNC_FILE_PATH, "utf-8"));
    }
  } catch (err) {
    console.error("Error reading server sync file:", err);
  }
  return null;
}

async function ensureSyncStateInitialized(checkRemoteMeta = true, forceRemoteCheck = false): Promise<void> {
  if (hasRemoteCloudStorage()) {
    const now = Date.now();
    const shouldCheckMeta =
      !memoryInitialized || forceRemoteCheck || (checkRemoteMeta && now - lastRemoteMetaCheckAt > 300);
    if (shouldCheckMeta) {
      lastRemoteMetaCheckAt = now;
      const remoteTimestamp = await fetchRemoteMetaTimestamp();
      const localTimestamp = Number(memorySyncState?.serverTimestamp || 0);
      if (
        !memoryInitialized ||
        !memorySyncState ||
        (remoteTimestamp > 0 && remoteTimestamp > localTimestamp)
      ) {
        const decoded = await fetchRemoteCloudState();
        if (decoded && typeof decoded === "object") {
          memorySyncState = decoded;
          memoryInitialized = true;
          return;
        }
      }
    }
  }

  if (!memoryInitialized) {
    const diskData = readLocalDiskState();
    if (diskData) {
      memorySyncState = diskData;
      // Seed remote cloud store automatically on first deploy if empty
      if (hasRemoteCloudStorage()) {
        const seedTask = persistStateToCloud(diskData);
        pendingCloudWritePromise = seedTask.finally(() => {
          if (pendingCloudWritePromise === seedTask) {
            pendingCloudWritePromise = null;
          }
        });
        await seedTask;
      }
    }
    memoryInitialized = true;
  }
}

// Ensure data directory exists
function ensureDataDir() {
  if (IS_VERCEL) return;
  const dir = path.dirname(SEED_SYNC_FILE_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// Read sync state from memory cache or server disk
function readServerSyncState(): any | null {
  if (memorySyncState) return memorySyncState;
  const diskData = readLocalDiskState();
  if (diskData) {
    memorySyncState = diskData;
    memoryInitialized = true;
  }
  return memorySyncState;
}

// Save sync state to memory, disk (if writable), and Cloud Storage (Redis / Vercel Blob / Firebase RTDB)
function writeServerSyncState(data: any): boolean {
  try {
    if (data && typeof data === "object") {
      data.serverTimestamp = Date.now();
      if (!data.lastUpdated) {
        data.lastUpdated = new Date().toISOString();
      }
    }
    memorySyncState = data;
    memoryInitialized = true;

    if (IS_VERCEL) {
      try {
        fs.writeFileSync(TMP_SYNC_FILE_PATH, JSON.stringify(data), "utf-8");
      } catch (tmpErr) {
        console.warn("[Vercel /tmp write skipped]", tmpErr);
      }
    } else {
      ensureDataDir();
      fs.writeFileSync(SEED_SYNC_FILE_PATH, JSON.stringify(data, null, 2), "utf-8");
    }

    if (hasRemoteCloudStorage()) {
      const writeTask = persistStateToCloud(data);
      pendingCloudWritePromise = writeTask.finally(() => {
        if (pendingCloudWritePromise === writeTask) {
          pendingCloudWritePromise = null;
        }
      });
    } else if (IS_VERCEL) {
      lastCloudPersistResult = {
        ok: false,
        backend: "vercel-tmp",
        error: "Vercel chưa kết nối Kho lưu trữ đám mây (Upstash Redis hoặc Vercel Blob)",
        at: Date.now(),
      };
    } else {
      lastCloudPersistResult = { ok: true, backend: "disk", at: Date.now() };
    }

    return true;
  } catch (err) {
    console.error("Error writing server sync file:", err);
    return false;
  }
}

// Đảm bảo những học sinh trên 1 lớp trùng nhau thì chỉ lưu 1 học sinh duy nhất trên máy chủ
function deduplicateStudentsServer(studentsList: any[]): any[] {
  if (!Array.isArray(studentsList) || studentsList.length <= 1) {
    return studentsList || [];
  }

  const normalizeStr = (val: any) => String(val || '').trim().toLowerCase();
  const normalizeName = (val: any) =>
    String(val || '')
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');

  const classBuckets = new Map<string, any[]>();
  studentsList.forEach((s) => {
    if (!s) return;
    const classId = s.classId || 'cls-11a2';
    if (!classBuckets.has(classId)) {
      classBuckets.set(classId, []);
    }
    classBuckets.get(classId)!.push(s);
  });

  const finalResult: any[] = [];

  classBuckets.forEach((cStudents, classId) => {
    const uniqueInClass: any[] = [];

    cStudents.forEach((student) => {
      const sId = normalizeStr(student.id);
      const sCode = normalizeStr(student.studentCode);
      const sName = normalizeName(student.fullName);
      const sDob = normalizeStr(student.dob).replace(/[\/\-\.]/g, '');

      const matchIdx = uniqueInClass.findIndex((u) => {
        // 1. Trùng ID
        if (sId && normalizeStr(u.id) === sId) return true;

        // 2. Trùng mã học sinh trong lớp
        const uCode = normalizeStr(u.studentCode);
        if (sCode && uCode && sCode === uCode) return true;

        // 3. Trùng họ và tên trong lớp
        const uName = normalizeName(u.fullName);
        if (sName && uName && sName === uName) {
          const uDob = normalizeStr(u.dob).replace(/[\/\-\.]/g, '');
          if (sDob && uDob) {
            return sDob === uDob;
          }
          return true; // Trùng họ tên trong lớp => gộp lại thành 1 học sinh duy nhất
        }

        return false;
      });

      if (matchIdx >= 0) {
        // Gộp dữ liệu, giữ 1 học sinh duy nhất
        const existing = uniqueInClass[matchIdx];
        uniqueInClass[matchIdx] = {
          ...existing,
          ...student,
          id: existing.id || student.id,
          studentCode: existing.studentCode || student.studentCode,
          fullName: existing.fullName || student.fullName,
          classId: existing.classId || student.classId || classId,
          dob: existing.dob || student.dob || '',
          gender: existing.gender || student.gender || 'Nam',
          group: existing.group && existing.group !== 'Tổ 1' ? existing.group : student.group || existing.group || 'Tổ 1',
          phoneNumber: existing.phoneNumber || student.phoneNumber || '',
          email: existing.email || student.email || '',
          address: existing.address || student.address || '',
          avatar: existing.avatar || student.avatar || '',
          fatherName: existing.fatherName || student.fatherName || '',
          fatherPhone: existing.fatherPhone || student.fatherPhone || '',
          motherName: existing.motherName || student.motherName || '',
          motherPhone: existing.motherPhone || student.motherPhone || '',
          status: existing.status || student.status || 'Đang học',
          officerRole: existing.officerRole || student.officerRole,
          totalScore: student.totalScore !== undefined ? student.totalScore : (existing.totalScore ?? 100),
          weeklyScore: student.weeklyScore !== undefined ? student.weeklyScore : (existing.weeklyScore ?? 100),
          monthlyScore: student.monthlyScore !== undefined ? student.monthlyScore : (existing.monthlyScore ?? 100),
        };
      } else {
        uniqueInClass.push({ ...student, classId: student.classId || classId });
      }
    });

    finalResult.push(...uniqueInClass);
  });

  return finalResult;
}

const normalizeServerStr = (s?: string) =>
  String(s || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .replace(/\s+/g, ' ');

// Helper matching functions for reports & logs
// CRITICAL: Never cross-match logs belonging to a different reportId, and never
// fuzzily match standalone GVCN direct score logs against unrelated reports!
const isStandaloneManualLog = (l: any): boolean => {
  if (!l) return false;
  if (l.reportId) return false;
  const idStr = String(l.id || '').trim();
  if (idStr.startsWith('log-ach-') || idStr.startsWith('log-vio-') || idStr.startsWith('vio-att-') || idStr.startsWith('log-att-')) {
    return false;
  }
  if (l.category === 'attendance') return false;
  const titleStr = String(l.title || '').trim();
  if (
    titleStr.startsWith('[Duyệt') ||
    titleStr.startsWith('Vi phạm:') ||
    titleStr.startsWith('Khen thưởng:') ||
    titleStr.startsWith('Thành tích:') ||
    titleStr.includes('Điểm danh')
  ) {
    return false;
  }
  return true;
};

const isLogMatchingAch = (l: any, a: any) => {
  if (!l || !a) return false;
  const aId = String(a.id || a.reportId || '').trim();
  const lRepId = String(l.reportId || '').trim();
  const lId = String(l.id || '').trim();

  if (aId && (lRepId === aId || lId === `log-ach-${aId}`)) return true;

  // Negative ID guards: if log is explicitly linked to ANOTHER report, never match!
  if (lRepId && aId && lRepId !== aId) return false;
  if (lId.startsWith('log-ach-') && aId && lId !== `log-ach-${aId}`) return false;
  if (lId.startsWith('log-vio-')) return false;

  // Never fuzzily match standalone GVCN direct score logs against achievements
  if (isStandaloneManualLog(l)) return false;

  const sIdMatch = l.studentId && a.studentId && String(l.studentId).toLowerCase() === String(a.studentId).toLowerCase();
  const sNameMatch = normalizeServerStr(l.studentName) && normalizeServerStr(l.studentName) === normalizeServerStr(a.studentName);
  const dMatch = Boolean(a.date && l.date && String(l.date).trim() === String(a.date).trim());
  if ((sIdMatch || sNameMatch) && dMatch && (l.type === 'bonus' || l.category === 'achievement' || l.category === 'activities')) {
    const lT = normalizeServerStr(l.title).replace(/^\[.*?\]\s*/, '').replace(/^(khen thuong|thanh tich)\s*:\s*/, '').trim();
    const aT = normalizeServerStr(a.title);
    if (aT.length >= 4 && lT.length >= 4 && lT === aT) return true;
  }
  return false;
};

const isLogMatchingVio = (l: any, v: any) => {
  if (!l || !v) return false;
  const vId = String(v.id || v.reportId || '').trim();
  const lRepId = String(l.reportId || '').trim();
  const lId = String(l.id || '').trim();

  if (vId && (lRepId === vId || lId === `log-vio-${vId}`)) return true;
  if (vId.startsWith('vio-att-')) {
    if (lRepId === vId || lId === vId || lId === vId.replace('vio-', 'log-')) return true;
  }

  // Negative ID guards: if log is explicitly linked to ANOTHER report, never match!
  if (lRepId && vId && lRepId !== vId) return false;
  if (lId.startsWith('log-vio-') && vId && lId !== `log-vio-${vId}`) return false;
  if (lId.startsWith('log-ach-')) return false;

  // Never fuzzily match standalone GVCN direct score logs against violations
  if (isStandaloneManualLog(l)) return false;

  const sIdMatch = l.studentId && v.studentId && String(l.studentId).toLowerCase() === String(v.studentId).toLowerCase();
  const sNameMatch = normalizeServerStr(l.studentName) && normalizeServerStr(l.studentName) === normalizeServerStr(v.studentName);
  const dMatch = Boolean(v.date && l.date && String(l.date).trim() === String(v.date).trim());
  if ((sIdMatch || sNameMatch) && dMatch) {
    if (vId.startsWith('vio-att-')) {
      const isVioAfternoon = vId.includes('afternoon') || String(v.content || '').includes('Chiều');
      const isLogAfternoon = String(l.title || '').includes('Chiều');
      if (isVioAfternoon === isLogAfternoon && (l.category === 'attendance' || String(l.title || '').includes('Điểm danh'))) {
        return true;
      }
    }
    if (l.type === 'penalty' || l.category === 'discipline') {
      const lT = normalizeServerStr(l.title).replace(/^\[.*?\]\s*/, '').replace(/^vi pham\s*:\s*/, '').trim();
      const vC = normalizeServerStr(v.content);
      const vT = normalizeServerStr(v.type);
      const fullExpected = normalizeServerStr(`${v.type || ''} - ${v.content || ''}`);
      if (fullExpected.length >= 4 && lT === fullExpected) return true;
      if (vC.length >= 4 && lT === vC) return true;
      if (vT.length >= 4 && vC.length >= 4 && lT.includes(vT) && lT.includes(vC)) return true;
    }
  }
  return false;
};

const parseAttendanceTimestamp = (dateStr?: string): number => {
  if (!dateStr) return 0;
  const t = new Date(dateStr).getTime();
  if (!isNaN(t) && t > 0) return t;
  const clean = String(dateStr).replace(' ', 'T');
  const t2 = new Date(clean).getTime();
  return !isNaN(t2) ? t2 : 0;
};

// Hàm chuẩn hóa, loại bỏ trùng lặp và tính toán chuẩn xác điểm thi đua trên máy chủ
function recalibrateServerScoresAndDeduplicate(state: any): boolean {
  if (!state || typeof state !== 'object') return false;
  let changed = false;

  const deletedAchSet = new Set(Array.isArray(state.deletedAchievementIds) ? state.deletedAchievementIds.map((id: string) => String(id).trim().toLowerCase()) : []);
  const deletedVioSet = new Set(Array.isArray(state.deletedViolationIds) ? state.deletedViolationIds.map((id: string) => String(id).trim().toLowerCase()) : []);

  // 1. Loại bỏ vi phạm trùng lặp và các vi phạm đã bị xóa
  if (Array.isArray(state.violations)) {
    const uniqueVios: any[] = [];
    const seenIds = new Set<string>();
    const seenPendingKeys = new Set<string>();

    for (const v of state.violations) {
      if (!v) continue;
      const vId = String(v.id || '').trim();
      if (vId && (seenIds.has(vId) || deletedVioSet.has(vId.toLowerCase()))) {
        changed = true;
        continue;
      }
      if (vId) seenIds.add(vId);

      // Nếu bản ghi đang ở trạng thái 'Chờ GVCN duyệt', chỉ loại bỏ khi trùng học sinh, cùng ngày, cùng loại, cùng nội dung VÀ cùng người báo cáo
      if (v.status === 'Chờ GVCN duyệt') {
        const sId = String(v.studentId || v.studentName || '').trim().toLowerCase();
        const vDate = String(v.date || '').trim();
        const vType = String(v.type || '').trim().toLowerCase();
        const vContent = String(v.content || '').trim().toLowerCase();
        const vReporter = String(v.reportedBy || v.reporterRole || '').trim().toLowerCase();
        const pKey = `${sId}_${vDate}_${vType}_${vContent}_${vReporter}`;
        if (seenPendingKeys.has(pKey)) {
          changed = true;
          continue;
        }
        seenPendingKeys.add(pKey);
      }

      uniqueVios.push(v);
    }
    state.violations = uniqueVios;
  }

  // 2. Loại bỏ khen thưởng trùng lặp và khen thưởng đã bị xóa
  if (Array.isArray(state.achievements)) {
    const uniqueAchs: any[] = [];
    const seenIds = new Set<string>();
    const seenPendingKeys = new Set<string>();

    for (const a of state.achievements) {
      if (!a) continue;
      const aId = String(a.id || '').trim();
      if (aId && (seenIds.has(aId) || deletedAchSet.has(aId.toLowerCase()))) {
        changed = true;
        continue;
      }
      if (aId) seenIds.add(aId);

      if (a.status === 'Chờ GVCN duyệt') {
        const isWholeClass = a.group === 'Toàn lớp' || a.studentName === 'Tập thể Lớp' || a.studentName === 'Tập thể Lớp 11A2';
        const sId = isWholeClass ? 'toan_lop' : String(a.studentId || a.studentName || '').trim().toLowerCase();
        const aDate = String(a.date || '').trim();
        const aTitle = String(a.title || '').trim().toLowerCase();
        const aDesc = String(a.description || '').trim().toLowerCase();
        const aReporter = String(a.reportedBy || a.reporterRole || '').trim().toLowerCase();
        const pKey = `${sId}_${aDate}_${aTitle}_${aDesc}_${aReporter}`;
        if (seenPendingKeys.has(pKey)) {
          changed = true;
          continue;
        }
        seenPendingKeys.add(pKey);
      }

      uniqueAchs.push(a);
    }
    state.achievements = uniqueAchs;
  }

  // 3. Purge logs of rejected / pending reports & synchronize canonical log points
  if (Array.isArray(state.competitionLogs)) {
    const achs = Array.isArray(state.achievements) ? state.achievements : [];
    const vios = Array.isArray(state.violations) ? state.violations : [];

    const rejectedAchs = achs.filter((a: any) => a && (a.status === 'Từ chối' || a.status === 'Chờ GVCN duyệt'));
    const rejectedVios = vios.filter((v: any) => v && (v.status === 'Từ chối' || v.status === 'Chờ GVCN duyệt'));
    const approvedAchs = achs.filter((a: any) => a && (a.status === 'Đã duyệt' || !a.status));
    const approvedVios = vios.filter((v: any) => v && (v.status === 'Đã duyệt' || v.status === 'Đã xử lý'));

    // Bỏ toàn bộ log của các báo cáo bị Từ chối hoặc chưa duyệt hoặc đã bị xóa
    const deletedLogSet = new Set(Array.isArray(state.deletedCompetitionLogIds) ? state.deletedCompetitionLogIds.map((id: string) => String(id).trim().toLowerCase()) : []);

    let logs = state.competitionLogs.filter((l: any) => {
      if (!l) return false;
      const logIdLower = String(l.id || '').trim().toLowerCase();
      if (logIdLower && deletedLogSet.has(logIdLower)) {
        changed = true;
        return false;
      }
      const repId = String(l.reportId || '').trim().toLowerCase();
      if (repId && (deletedAchSet.has(repId) || deletedVioSet.has(repId))) {
        changed = true;
        return false;
      }
      for (const a of rejectedAchs) {
        if (isLogMatchingAch(l, a)) {
          changed = true;
          return false;
        }
      }
      for (const v of rejectedVios) {
        if (isLogMatchingVio(l, v)) {
          changed = true;
          return false;
        }
      }
      return true;
    });

    // Đồng bộ số điểm chuẩn xác cho các khen thưởng đã duyệt
    for (const a of approvedAchs) {
      if (deletedAchSet.has(String(a.id || '').trim().toLowerCase())) continue;
      const matchingIdxs: number[] = [];
      logs.forEach((l: any, idx: number) => {
        if (isLogMatchingAch(l, a)) matchingIdxs.push(idx);
      });
      const isWholeClass = a.group === 'Toàn lớp' || a.studentName === 'Tập thể Lớp' || a.studentName === 'Tập thể Lớp 11A2';
      const expectedPts = isWholeClass ? 0 : Math.abs(Number(a.pointsBonus) || 0);

      if (matchingIdxs.length > 0) {
        const keepIdx = matchingIdxs[0];
        const log = logs[keepIdx];
        if (log.points !== expectedPts || log.reportId !== a.id || log.id !== `log-ach-${a.id}`) {
          logs[keepIdx] = {
            ...log,
            id: `log-ach-${a.id}`,
            reportId: a.id,
            points: expectedPts,
            title: `[Duyệt] Khen thưởng: ${a.title}`,
          };
          changed = true;
        }
        if (matchingIdxs.length > 1) {
          const dupIdxs = new Set(matchingIdxs.slice(1));
          logs = logs.filter((_: any, idx: number) => !dupIdxs.has(idx));
          changed = true;
        }
      } else if (expectedPts > 0) {
        const matchedStudent = (state.students || []).find((s: any) => s.id === a.studentId || s.studentCode === a.studentId || s.fullName === a.studentName);
        logs.unshift({
          id: `log-ach-${a.id}`,
          reportId: a.id,
          classId: a.classId || matchedStudent?.classId || 'cls-11a2',
          studentId: a.studentId,
          studentName: a.studentName,
          group: a.group || 'Tổ 1',
          date: a.date,
          title: `[Duyệt] Khen thưởng: ${a.title}`,
          type: 'bonus',
          points: expectedPts,
          category: 'achievement',
          note: a.description || 'Khen thưởng đã duyệt',
          recordedBy: a.approvedBy || a.reportedBy || 'GVCN',
          createdAt: a.approvedAt || a.createdAt || new Date().toISOString(),
        });
        changed = true;
      }
    }

    // Đồng bộ số điểm chuẩn xác cho các vi phạm đã duyệt
    for (const v of approvedVios) {
      if (deletedVioSet.has(String(v.id || '').trim().toLowerCase())) continue;
      const matchingIdxs: number[] = [];
      logs.forEach((l: any, idx: number) => {
        if (isLogMatchingVio(l, v)) matchingIdxs.push(idx);
      });
      const expectedPts = -Math.abs(Number(v.pointsDeducted) || 0);

      if (matchingIdxs.length > 0) {
        const keepIdx = matchingIdxs[0];
        const log = logs[keepIdx];
        if (log.points !== expectedPts || log.reportId !== v.id || log.id !== `log-vio-${v.id}`) {
          logs[keepIdx] = {
            ...log,
            id: `log-vio-${v.id}`,
            reportId: v.id,
            points: expectedPts,
            title: `[Duyệt] Vi phạm: ${v.type} - ${v.content}`,
          };
          changed = true;
        }
        if (matchingIdxs.length > 1) {
          const dupIdxs = new Set(matchingIdxs.slice(1));
          logs = logs.filter((_: any, idx: number) => !dupIdxs.has(idx));
          changed = true;
        }
      } else if (expectedPts < 0) {
        const matchedStudent = (state.students || []).find((s: any) => s.id === v.studentId || s.studentCode === v.studentId || s.fullName === v.studentName);
        logs.unshift({
          id: `log-vio-${v.id}`,
          reportId: v.id,
          classId: v.classId || matchedStudent?.classId || 'cls-11a2',
          studentId: v.studentId,
          studentName: v.studentName,
          group: v.group || 'Tổ 1',
          date: v.date,
          title: `[Duyệt] Vi phạm: ${v.type} - ${v.content}`,
          type: 'penalty',
          points: expectedPts,
          category: 'discipline',
          note: v.note || 'Vi phạm đã duyệt',
          recordedBy: v.approvedBy || v.reportedBy || 'GVCN',
          createdAt: v.approvedAt || v.createdAt || new Date().toISOString(),
        });
        changed = true;
      }
    }

    // 4. Khử trùng lặp điểm danh: Giữ đúng 1 bản ghi điểm danh mới nhất cho mỗi học sinh theo ngày và buổi
    const attMap = new Map<string, any>();
    const nonAttLogs: any[] = [];
    logs.forEach((l: any) => {
      const isAtt = l.category === 'attendance' || String(l.title || '').includes('Điểm danh');
      if (isAtt) {
        const sKey = String(l.studentId || l.studentName || '').toLowerCase().trim();
        const dKey = String(l.date || '').trim();
        const sessionKey = String(l.title || '').includes('Chiều') ? 'afternoon' : 'morning';
        const key = `att_${sKey}_${dKey}_${sessionKey}`;
        if (!attMap.has(key)) {
          attMap.set(key, l);
        } else {
          const existing = attMap.get(key);
          const lCreated = String(l.createdAt || '');
          const exCreated = String(existing.createdAt || '');
          if (lCreated > exCreated) {
            attMap.set(key, l);
            changed = true;
          } else {
            changed = true;
          }
        }
      } else {
        nonAttLogs.push(l);
      }
    });

    const combinedLogs = [...nonAttLogs, ...Array.from(attMap.values())];

    // 5. Khử trùng lặp an toàn: chỉ gộp các bản ghi có cùng reportId, cùng ID, hoặc trùng điểm danh cùng buổi.
    // TUYỆT ĐỐI KHÔNG gộp các bản ghi cộng/trừ điểm trực tiếp (standalone) theo tiêu đề để GVCN có thể nhập nhiều lượt trong cùng ngày!
    const uniqueLogs: any[] = [];
    const seenLogKeys = new Set<string>();

    for (const log of combinedLogs) {
      if (!log) continue;
      const sId = String(log.studentId || log.studentName || '').trim().toLowerCase();
      const lDate = String(log.date || '').trim();
      const lId = String(log.id || '').trim();

      let canonicalKey = '';
      if (log.reportId) {
        canonicalKey = `rep_${log.reportId}`;
      } else if (lId.startsWith('log-ach-') || lId.startsWith('log-vio-')) {
        canonicalKey = `id_${lId}`;
      } else if (log.category === 'attendance' || String(log.title || '').includes('Điểm danh')) {
        const sessionKey = String(log.title || '').includes('Chiều') ? 'afternoon' : 'morning';
        canonicalKey = `att_${sId}_${lDate}_${sessionKey}`;
      } else if (lId) {
        canonicalKey = `id_${lId}`;
      } else {
        const lType = String(log.type || '').trim();
        const lTitleClean = normalizeServerStr(log.title);
        canonicalKey = `c_${sId}_${lDate}_${lType}_${lTitleClean}_${String(log.createdAt || '')}`;
      }

      if (!seenLogKeys.has(canonicalKey)) {
        seenLogKeys.add(canonicalKey);
        uniqueLogs.push(log);
      } else {
        changed = true;
      }
    }
    state.competitionLogs = uniqueLogs;
  }

  // 6. Tính toán chuẩn xác điểm thi đua học sinh theo Quyết định 88 (100đ gốc)
  if (Array.isArray(state.students) && Array.isArray(state.competitionLogs)) {
    state.students.forEach((st: any) => {
      const sId = String(st.id || '').trim().toLowerCase();
      const sCode = String(st.studentCode || '').trim().toLowerCase();
      const sNormName = normalizeServerStr(st.fullName);
      const sClassId = String(st.classId || '').trim().toLowerCase();

      let netDelta = 0;
      state.competitionLogs.forEach((l: any) => {
        if (!l) return;
        const lId = String(l.studentId || '').trim().toLowerCase();
        const lNormName = normalizeServerStr(l.studentName);
        const lClassId = String(l.classId || '').trim().toLowerCase();

        let isMatch = false;
        if (sId && lId === sId) {
          isMatch = true;
        } else if (sCode && lId === sCode) {
          isMatch = true;
        } else if (sNormName && lNormName === sNormName) {
          if (!lClassId || !sClassId || lClassId === sClassId) {
            isMatch = true;
          }
        }

        if (isMatch) {
          netDelta += Number(l.points) || 0;
        }
      });

      const calculatedScore = Math.max(0, Math.min(100, 100 + netDelta));
      const monthlyRating = calculatedScore >= 90 ? 'Loại Tốt' : calculatedScore >= 70 ? 'Loại Khá' : calculatedScore >= 50 ? 'Đạt' : 'Chưa đạt';

      if (st.totalScore !== calculatedScore || st.weeklyScore !== calculatedScore || st.monthlyScore !== calculatedScore || st.conduct !== monthlyRating || st.evaluationRating !== monthlyRating) {
        st.totalScore = calculatedScore;
        st.weeklyScore = calculatedScore;
        st.monthlyScore = calculatedScore;
        st.conduct = monthlyRating;
        st.evaluationRating = monthlyRating;
        changed = true;
      }
    });
  }

  // 7. Khử trùng lặp danh sách điểm danh (attendance): Giữ đúng 1 bản ghi mới nhất cho mỗi học sinh theo ngày và buổi
  if (Array.isArray(state.attendance)) {
    const canonicalAttMap = new Map<string, any>();
    state.attendance.forEach((r: any) => {
      if (r && r.studentId && r.date) {
        const session = r.session || 'morning';
        const key = `${r.date}_${session}_${String(r.studentId).toLowerCase().trim()}`;
        const existing = canonicalAttMap.get(key);
        if (!existing) {
          canonicalAttMap.set(key, { ...r, session });
        } else {
          const rTime = parseAttendanceTimestamp(r.updatedAt);
          const exTime = parseAttendanceTimestamp(existing.updatedAt);
          if (rTime >= exTime) {
            canonicalAttMap.set(key, { ...existing, ...r, session });
            changed = true;
          } else {
            changed = true;
          }
        }
      }
    });
    const deduplicatedAtt = Array.from(canonicalAttMap.values());
    if (deduplicatedAtt.length !== state.attendance.length) {
      changed = true;
    }
    state.attendance = deduplicatedAtt;
  }

  return changed;
}

export async function createApp(options?: { skipVite?: boolean; skipListen?: boolean }) {
  const app = express();

  const portArgIdx = process.argv.indexOf("--port");
  const parsedPort = portArgIdx !== -1 && process.argv[portArgIdx + 1] ? parseInt(process.argv[portArgIdx + 1], 10) : NaN;
  const envPort = process.env.PORT ? parseInt(process.env.PORT, 10) : NaN;
  const PORT = !isNaN(parsedPort) && parsedPort > 0 ? parsedPort : (!isNaN(envPort) && envPort > 0 ? envPort : 3000);

  const hostArgIdx = process.argv.indexOf("--host");
  const HOST = hostArgIdx !== -1 && process.argv[hostArgIdx + 1] ? process.argv[hostArgIdx + 1] : "0.0.0.0";

  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ extended: true, limit: "50mb" }));

  // Ensure cloud state is hydrated from Cloud Storage/disk, disable HTTP caching, and await cloud writes in Serverless
  app.use("/api", async (req, res, next) => {
    if (req.path !== "/sync/events") {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
      res.setHeader("Pragma", "no-cache");
      res.setHeader("Expires", "0");
      res.setHeader("CDN-Cache-Control", "no-store");
      res.setHeader("Vercel-CDN-Cache-Control", "no-store");
    }
    const isWriteRequest = req.method !== "GET" && req.method !== "HEAD";
    try {
      await ensureSyncStateInitialized(req.path !== "/health", isWriteRequest);
    } catch (err) {
      console.warn("[API State Init Warning]", err);
    }
    if (isWriteRequest) {
      const origJson = res.json.bind(res);
      (res as any).json = (body: any) => {
        const finalize = (persistRes?: CloudPersistResult) => {
          if (body && typeof body === "object" && !Array.isArray(body)) {
            const effectiveRes = persistRes || lastCloudPersistResult;
            const storageBackend = getStorageBackendName();
            const isPersistent = isPersistentStorageConfigured() && effectiveRes.ok;
            body.storage = storageBackend;
            body.persistent = isPersistent;
            if (!isPersistent) {
              body.persistenceWarning =
                effectiveRes.error ||
                "Vercel chưa kết nối Kho lưu trữ đám mây (Upstash Redis hoặc Vercel Blob) nên dữ liệu chưa đồng bộ sang thiết bị khác.";
            }
          }
          return origJson(body);
        };
        if (pendingCloudWritePromise) {
          pendingCloudWritePromise
            .then((persistRes) => finalize(persistRes))
            .catch(() => finalize());
          return res;
        }
        return finalize();
      };
    }
    next();
  });

  // Health check endpoints for Cloud Run, Vercel, monitoring and control plane
  app.get(["/health", "/_health", "/healthz", "/api/health"], (_req, res) => {
    const storageBackend = getStorageBackendName();
    const persistent = isPersistentStorageConfigured() && lastCloudPersistResult.ok;
    res.status(200).json({
      status: "ok",
      port: PORT,
      platform: IS_VERCEL ? "vercel" : "node",
      storage: storageBackend,
      persistent,
      cloudError: !persistent ? lastCloudPersistResult.error || null : null,
      timestamp: new Date().toISOString(),
    });
  });

  // Client SSE connections for real-time synchronization across all devices
  const sseClients = new Set<express.Response>();

  function broadcastSyncEvent(eventData: any) {
    if (sseClients.size === 0) return;
    const payload = `data: ${JSON.stringify(eventData)}\n\n`;
    sseClients.forEach((client) => {
      try {
        client.write(payload);
      } catch (err) {
        sseClients.delete(client);
      }
    });
  }

  // GET Server-Sent Events (SSE) stream for instant synchronization
  app.get("/api/sync/events", (req, res) => {
    // Critical headers for SSE through reverse proxies (Nginx / Cloud Run / Vercel)
    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no"); // Prevent Nginx from buffering SSE events
    res.setHeader("Content-Encoding", "none");

    if (typeof (res as any).flushHeaders === "function") {
      (res as any).flushHeaders();
    }

    // In Vercel Serverless, long-lived connections hit timeout limits; signal client to use polling cleanly
    if (IS_VERCEL) {
      try {
        res.write(`data: ${JSON.stringify({ type: "SERVERLESS_MODE", timestamp: Date.now() })}\n\n`);
      } catch {}
      return res.end();
    }

    sseClients.add(res);

    // Initial greeting payload
    try {
      res.write(`data: ${JSON.stringify({ type: "CONNECTED", timestamp: Date.now() })}\n\n`);
    } catch {
      sseClients.delete(res);
      return;
    }

    let isCleanedUp = false;
    const cleanup = () => {
      if (isCleanedUp) return;
      isCleanedUp = true;
      clearInterval(keepAlive);
      sseClients.delete(res);
    };

    // Keep-alive ping every 15 seconds to maintain proxy connection without truncating stream
    const keepAlive = setInterval(() => {
      try {
        res.write(": keep-alive\n\n");
      } catch {
        cleanup();
      }
    }, 15000);

    req.on("close", cleanup);
    req.on("error", cleanup);
    res.on("error", cleanup);
    res.on("finish", cleanup);
  });

  // Dedicated endpoint to download official Emulation Rules Word document
  app.get("/api/download/emulation-rules-word", (req, res) => {
    const docPath = path.resolve(process.cwd(), "public/docs/Quy_Dinh_Tinh_Diem_Thi_Dua_Hoc_Sinh_THPT_Quoc_Thai.docx");
    if (fs.existsSync(docPath)) {
      res.setHeader("Content-Disposition", 'attachment; filename="Quy_Dinh_Tinh_Diem_Thi_Dua_Hoc_Sinh_THPT_Quoc_Thai.docx"');
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
      return res.sendFile(docPath);
    }
    return res.status(404).json({ error: "File not found" });
  });

  // Serve static files from public directory
  app.use("/docs", express.static(path.resolve(process.cwd(), "public/docs")));

  // Multimedia uploads directory & static serving for synced photos, proofs, and avatars (safe on read-only Vercel FS)
  const UPLOADS_DIR = IS_VERCEL
    ? "/tmp/uploads"
    : path.resolve(process.cwd(), "data", "uploads");
  try {
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  } catch (dirErr) {
    console.warn("[Uploads Dir Init Warning]", dirErr);
  }
  app.use("/uploads", express.static(UPLOADS_DIR));

  // POST multimedia upload (evidence photos, achievements, avatars, attachments)
  app.post("/api/media/upload", (req, res) => {
    try {
      const { fileName, fileType, base64Data, category } = req.body || {};
      if (!base64Data || typeof base64Data !== "string") {
        return res.status(400).json({ success: false, message: "Thiếu dữ liệu đa phương tiện base64" });
      }

      // Extract raw data from base64 data URL
      const matches = base64Data.match(/^data:([A-Za-z-+/]+);base64,(.+)$/);
      let buffer: Buffer;
      let mime = fileType || "image/jpeg";
      if (matches && matches.length === 3) {
        mime = matches[1];
        buffer = Buffer.from(matches[2], "base64");
      } else {
        buffer = Buffer.from(base64Data, "base64");
      }

      // Extension from mime
      let ext = "jpg";
      if (mime.includes("png")) ext = "png";
      else if (mime.includes("webp")) ext = "webp";
      else if (mime.includes("gif")) ext = "gif";
      else if (mime.includes("pdf")) ext = "pdf";

      const cleanName = (fileName || `media-${Date.now()}`)
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .replace(/\.[^/.]+$/, "");
      const uniqueFileName = `${Date.now()}-${cleanName}.${ext}`;

      let publicUrl = base64Data;
      if (!IS_VERCEL) {
        try {
          if (!fs.existsSync(UPLOADS_DIR)) {
            fs.mkdirSync(UPLOADS_DIR, { recursive: true });
          }
          const filePath = path.join(UPLOADS_DIR, uniqueFileName);
          fs.writeFileSync(filePath, buffer);
          publicUrl = `/uploads/${uniqueFileName}`;
        } catch (fsErr) {
          console.warn("[Media Disk Write Fallback]", fsErr);
        }
      }

      return res.json({
        success: true,
        url: IS_VERCEL ? base64Data : publicUrl,
        dataUrl: (IS_VERCEL || base64Data.length < 350000) ? base64Data : publicUrl,
        fileName: uniqueFileName,
        mimeType: mime,
        size: buffer.length,
        category: category || "general",
        uploadedAt: new Date().toISOString(),
        message: "Tải lên và đồng bộ đa phương tiện thành công",
      });
    } catch (err: any) {
      console.error("[Media Upload Error]", err);
      return res.status(500).json({ success: false, message: "Lỗi lưu tệp đa phương tiện: " + err.message });
    }
  });

  // GET multimedia sync status
  app.get("/api/media/status", (_req, res) => {
    try {
      let totalFiles = 0;
      let totalBytes = 0;
      if (fs.existsSync(UPLOADS_DIR)) {
        const files = fs.readdirSync(UPLOADS_DIR);
        totalFiles = files.length;
        files.forEach((f) => {
          try {
            const st = fs.statSync(path.join(UPLOADS_DIR, f));
            totalBytes += st.size;
          } catch {}
        });
      }
      return res.json({
        success: true,
        isReady: true,
        totalFiles,
        totalSizeKB: Math.round(totalBytes / 1024),
        uploadsDir: "/uploads",
        platform: IS_VERCEL ? "vercel" : "node",
        storage: getStorageBackendName(),
        persistent: isPersistentStorageConfigured() && lastCloudPersistResult.ok,
        statusText: isPersistentStorageConfigured()
          ? "Đồng bộ đa phương tiện sẵn sàng trên mọi thiết bị"
          : "Cần kết nối Upstash Redis hoặc Vercel Blob trên Vercel để đồng bộ đa thiết bị",
      });
    } catch (err: any) {
      return res.json({ success: true, isReady: true, totalFiles: 0, totalSizeKB: 0, error: err.message });
    }
  });

  // GET lightweight check endpoint to see if remote state changed
  app.get("/api/sync/check", (req, res) => {
    const state = readServerSyncState();
    const storageBackend = getStorageBackendName();
    const persistent = isPersistentStorageConfigured() && lastCloudPersistResult.ok;
    if (!state) {
      return res.json({
        exists: false,
        timestamp: null,
        lastUpdated: null,
        storage: storageBackend,
        persistent,
      });
    }
    return res.json({
      exists: true,
      timestamp: state.serverTimestamp || Date.now(),
      lastUpdated: state.syncedAt || state.lastUpdated || null,
      storage: storageBackend,
      persistent,
    });
  });

  // POST reset all scoring data (violations, achievements, competitionLogs) to clean 100 points
  app.post("/api/sync/reset-scoring", (req, res) => {
    const state = readServerSyncState();
    if (state) {
      state.violations = [];
      state.achievements = [];
      state.competitionLogs = [];
      if (Array.isArray(state.students)) {
        state.students.forEach((st: any) => {
          st.totalScore = 100;
          st.weeklyScore = 100;
          st.monthlyScore = 100;
          st.conduct = "Loại Tốt";
          st.conductAssessment = "Đạt chuẩn rèn luyện";
          st.evaluationRating = "Loại Tốt";
        });
      }
      state.serverTimestamp = Date.now();
      state.syncedAt = new Date().toISOString();
      writeServerSyncState(state);
      broadcastSyncEvent({
        type: "SYNC_UPDATE",
        timestamp: state.serverTimestamp,
        lastUpdated: state.syncedAt,
        version: state.version || "1.3.0",
        data: state,
      });
    }
    return res.json({
      success: true,
      message: "Đã làm mới toàn bộ điểm cộng, điểm trừ và thiết lập 100 điểm ban đầu cho học sinh",
    });
  });

  // GET latest synchronized state across all devices
  app.get("/api/sync/state", (req, res) => {
    const state = readServerSyncState();
    const storageBackend = getStorageBackendName();
    const persistent = isPersistentStorageConfigured() && lastCloudPersistResult.ok;
    if (!state) {
      return res.json({
        exists: false,
        message: "Chưa có bản đồng bộ nào trên máy chủ",
        lastUpdated: null,
        storage: storageBackend,
        persistent,
      });
    }
    return res.json({
      exists: true,
      lastUpdated: state.syncedAt || state.lastUpdated,
      serverTimestamp: state.serverTimestamp || Date.now(),
      version: state.version || "1.3.0",
      storage: storageBackend,
      persistent,
      data: state,
    });
  });

  // POST direct report submission from Class Officers (instant & atomic, supports single item or batch array)
  app.post("/api/reports/submit", (req, res) => {
    const reportType = (req.body?.reportType || req.body?.type || "").trim();
    const rawPayload = req.body?.items || req.body?.data || req.body?.report;
    const items: any[] = Array.isArray(rawPayload)
      ? rawPayload.filter(Boolean)
      : rawPayload
      ? [rawPayload]
      : [];

    if (!reportType || items.length === 0) {
      return res.status(400).json({ success: false, message: "Dữ liệu báo cáo không hợp lệ" });
    }

    const currentState = readServerSyncState() || {};
    const now = new Date().toISOString();
    const serverTimestamp = Date.now();

    if (reportType === "violation") {
      const existing = Array.isArray(currentState.violations) ? currentState.violations : [];
      const logs = Array.isArray(currentState.competitionLogs) ? currentState.competitionLogs : [];

      for (const data of items) {
        if (!data.id) {
          data.id = `vio-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        }
        if (!data.createdAt) {
          data.createdAt = now.replace("T", " ").substring(0, 19);
        }
        if (!data.status) {
          data.status = "Chờ GVCN duyệt";
        }

        const sId = String(data.studentId || data.studentName || "").trim().toLowerCase();
        const vDate = String(data.date || "").trim();
        const vType = String(data.type || "").trim().toLowerCase();
        const vContent = String(data.content || "").trim().toLowerCase();
        const vReporter = String(data.reportedBy || data.reporterRole || "").trim().toLowerCase();

        const dupIdx = existing.findIndex((v: any) => {
          if (v?.id === data.id) return true;
          const matchStudent = String(v?.studentId || v?.studentName || "").trim().toLowerCase() === sId;
          const matchDate = String(v?.date || "").trim() === vDate;
          const matchType = String(v?.type || "").trim().toLowerCase() === vType;
          const matchContent = String(v?.content || "").trim().toLowerCase() === vContent;
          const matchReporter = !vReporter || !v?.reportedBy || String(v?.reportedBy || v?.reporterRole || "").trim().toLowerCase() === vReporter;
          return matchStudent && matchDate && matchType && matchContent && matchReporter && v?.status === "Chờ GVCN duyệt";
        });

        if (dupIdx >= 0) {
          existing[dupIdx] = { ...existing[dupIdx], ...data, id: existing[dupIdx].id };
        } else {
          existing.unshift(data);
        }

        // Nếu báo cáo vi phạm có trạng thái Đã duyệt hoặc Đã xử lý (do GVCN ghi nhận), tự động đồng bộ điểm trừ ngay tức thì
        if (data.status === "Đã duyệt" || data.status === "Đã xử lý") {
          const deterministicLogId = `log-vio-${data.id}`;
          const pts = -Math.abs(Number(data.pointsDeducted) || 0);
          const logIdx = logs.findIndex((l: any) => l?.id === deterministicLogId || l?.reportId === data.id);
          const matchedStudent = (currentState.students || []).find(
            (s: any) => s.id === data.studentId || s.studentCode === data.studentId || s.fullName === data.studentName
          );
          const targetClassId = data.classId || matchedStudent?.classId || "cls-11a2";
          const newLog = {
            id: deterministicLogId,
            reportId: data.id,
            classId: targetClassId,
            studentId: data.studentId,
            studentName: data.studentName,
            group: data.group || "Tổ 1",
            date: data.date,
            title: `Vi phạm: ${data.type} - ${data.content}`,
            type: "penalty",
            points: pts,
            category: "discipline",
            note: data.note || data.content,
            recordedBy: data.reportedBy || "GVCN",
            createdAt: now.replace("T", " ").substring(0, 19),
          };
          if (logIdx >= 0) {
            logs[logIdx] = newLog;
          } else {
            logs.unshift(newLog);
          }
        }
      }

      currentState.violations = existing;
      currentState.competitionLogs = logs;
    } else if (reportType === "achievement") {
      const existing = Array.isArray(currentState.achievements) ? currentState.achievements : [];
      const logs = Array.isArray(currentState.competitionLogs) ? currentState.competitionLogs : [];

      for (const data of items) {
        if (!data.id) {
          data.id = `ach-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
        }
        if (!data.createdAt) {
          data.createdAt = now.replace("T", " ").substring(0, 19);
        }
        if (!data.status) {
          data.status = "Chờ GVCN duyệt";
        }

        const isWholeClass = data.group === "Toàn lớp" || data.studentName === "Tập thể Lớp" || String(data.studentName || "").startsWith("Tập thể Lớp");
        const sId = isWholeClass ? "toan_lop" : String(data.studentId || data.studentName || "").trim().toLowerCase();
        const aDate = String(data.date || "").trim();
        const aTitle = String(data.title || "").trim().toLowerCase();
        const aDesc = String(data.description || "").trim().toLowerCase();
        const aReporter = String(data.reportedBy || data.reporterRole || "").trim().toLowerCase();

        const dupIdx = existing.findIndex((a: any) => {
          if (a?.id === data.id) return true;
          const aIsWholeClass = a?.group === "Toàn lớp" || a?.studentName === "Tập thể Lớp" || String(a?.studentName || "").startsWith("Tập thể Lớp");
          const matchStudent = (isWholeClass && aIsWholeClass) || String(a?.studentId || a?.studentName || "").trim().toLowerCase() === sId;
          const matchDate = String(a?.date || "").trim() === aDate;
          const matchTitle = String(a?.title || "").trim().toLowerCase() === aTitle;
          const matchDesc = String(a?.description || "").trim().toLowerCase() === aDesc;
          const matchReporter = !aReporter || !a?.reportedBy || String(a?.reportedBy || a?.reporterRole || "").trim().toLowerCase() === aReporter;
          return matchStudent && matchDate && matchTitle && matchDesc && matchReporter && a?.status === "Chờ GVCN duyệt";
        });

        if (dupIdx >= 0) {
          existing[dupIdx] = { ...existing[dupIdx], ...data, id: existing[dupIdx].id };
        } else {
          existing.unshift(data);
        }

        // Nếu khen thưởng có hiệu lực (Đã duyệt), tự động đồng bộ điểm cộng vào sổ thi đua
        const isEffective = data.status === "Đã duyệt" && !isWholeClass;
        if (isEffective) {
          const deterministicLogId = `log-ach-${data.id}`;
          const pts = Math.abs(Number(data.pointsBonus) || 0);
          const logIdx = logs.findIndex((l: any) => l?.id === deterministicLogId || l?.reportId === data.id);
          const matchedStudent = (currentState.students || []).find(
            (s: any) => s.id === data.studentId || s.studentCode === data.studentId || s.fullName === data.studentName
          );
          const targetClassId = data.classId || matchedStudent?.classId || "cls-11a2";
          const newLog = {
            id: deterministicLogId,
            reportId: data.id,
            classId: targetClassId,
            studentId: data.studentId,
            studentName: data.studentName,
            group: data.group || "Tổ 1",
            date: data.date,
            title: `Khen thưởng: ${data.title}`,
            type: "bonus",
            points: pts,
            category: "achievement",
            note: data.description || data.title,
            recordedBy: data.reportedBy || "GVCN",
            createdAt: now.replace("T", " ").substring(0, 19),
          };
          if (logIdx >= 0) {
            logs[logIdx] = newLog;
          } else {
            logs.unshift(newLog);
          }
        }
      }

      currentState.achievements = existing;
      currentState.competitionLogs = logs;
    }

    currentState.syncedAt = now;
    currentState.lastUpdated = now;
    currentState.serverTimestamp = serverTimestamp;

    recalibrateServerScoresAndDeduplicate(currentState);
    const saved = writeServerSyncState(currentState);
    if (!saved) {
      return res.status(500).json({ success: false, message: "Lỗi lưu báo cáo lên máy chủ" });
    }

    broadcastSyncEvent({
      type: "NEW_REPORT_SUBMITTED",
      reportType,
      data: items.length === 1 ? items[0] : items,
      items,
      state: currentState,
      timestamp: serverTimestamp,
    });

    console.log(`[Report Submit] Đã lưu ${items.length} báo cáo ${reportType} tức thì lúc ${now}`);
    return res.json({
      success: true,
      message: "Báo cáo cán bộ lớp đã được lưu và đồng bộ tức thì cho GVCN!",
      report: items[0],
      items,
      state: currentState,
      serverTimestamp,
      syncedAt: now,
    });
  });

  // POST atomic attendance record update / save (instant sync across devices)
  app.post("/api/attendance/record", (req, res) => {
    const rawRecords = Array.isArray(req.body?.records)
      ? req.body.records
      : (req.body?.record ? [req.body.record] : []);

    if (rawRecords.length === 0) {
      return res.status(400).json({ success: false, message: "Dữ liệu điểm danh không hợp lệ" });
    }

    const currentState = readServerSyncState() || {};
    const now = new Date().toISOString();
    const serverTimestamp = Date.now();
    const existingAttendance = Array.isArray(currentState.attendance) ? currentState.attendance : [];

    const attMap = new Map<string, any>();
    existingAttendance.forEach((r: any) => {
      if (r && r.studentId && r.date) {
        const session = r.session || 'morning';
        const key = `${r.date}_${session}_${String(r.studentId).toLowerCase().trim()}`;
        attMap.set(key, { ...r, session });
      }
    });

    rawRecords.forEach((rec: any) => {
      if (rec && rec.studentId && rec.date) {
        const session = rec.session || 'morning';
        const key = `${rec.date}_${session}_${String(rec.studentId).toLowerCase().trim()}`;
        const existing = attMap.get(key);
        const enriched = {
          ...existing,
          ...rec,
          session,
          updatedAt: rec.updatedAt || now,
        };
        attMap.set(key, enriched);
      }
    });

    currentState.attendance = Array.from(attMap.values());
    currentState.syncedAt = now;
    currentState.lastUpdated = now;
    currentState.serverTimestamp = serverTimestamp;

    recalibrateServerScoresAndDeduplicate(currentState);
    const saved = writeServerSyncState(currentState);
    if (!saved) {
      return res.status(500).json({ success: false, message: "Lỗi lưu điểm danh lên máy chủ" });
    }

    broadcastSyncEvent({
      type: "ATTENDANCE_UPDATED",
      records: rawRecords,
      state: currentState,
      timestamp: serverTimestamp,
    });

    return res.json({
      success: true,
      message: `Đã lưu và đồng bộ điểm danh cho ${rawRecords.length} học sinh thành công!`,
      state: currentState,
      serverTimestamp,
      syncedAt: now,
    });
  });

  // GET pending officer reports for instant sync check
  app.get("/api/reports/officer-pending", (_req, res) => {
    const currentState = readServerSyncState() || {};
    const violations = Array.isArray(currentState.violations) ? currentState.violations : [];
    const achievements = Array.isArray(currentState.achievements) ? currentState.achievements : [];
    const isPendingStatus = (s: string) => {
      if (!s) return false;
      const clean = s.trim().toLowerCase();
      return clean === "chờ gvcn duyệt" || clean === "chờ xử lý" || clean === "chờ duyệt" || clean.includes("chờ");
    };
    const pendingViolations = violations.filter((v: any) => v && isPendingStatus(v.status));
    const pendingAchievements = achievements.filter((a: any) => a && isPendingStatus(a.status));
    return res.json({
      success: true,
      pendingViolations,
      pendingAchievements,
      totalPending: pendingViolations.length + pendingAchievements.length,
      timestamp: Date.now(),
    });
  });

  // POST approve report (GVCN) - Atomic, Idempotent & Instant across ALL devices
  app.post("/api/reports/approve", (req, res) => {
    const { reportType, reportId, approvedBy, overridePoints } = req.body || {};
    if (!reportType || !reportId) {
      return res.status(400).json({ success: false, message: "Thiếu thông tin reportType hoặc reportId" });
    }

    const state = readServerSyncState() || {};
    const now = new Date().toISOString();
    const serverTimestamp = Date.now();
    const reviewer = approvedBy || "VÕ VĂN TRIẾT (GVCN)";

    let targetReport: any = null;
    let isAlreadyApproved = false;

    if (reportType === "violation") {
      const violations = Array.isArray(state.violations) ? state.violations : [];
      targetReport = violations.find((v: any) => v?.id === reportId);
      if (!targetReport) {
        return res.status(404).json({ success: false, message: "Không tìm thấy vi phạm với ID: " + reportId });
      }

      if (targetReport.status === "Đã duyệt" || targetReport.status === "Đã xử lý") {
        isAlreadyApproved = true;
      }

      const deterministicLogId = `log-vio-${targetReport.id}`;
      const logs = Array.isArray(state.competitionLogs) ? state.competitionLogs : [];
      const hasLog = logs.some((l: any) => l?.id === deterministicLogId || l?.reportId === targetReport.id);

      if (isAlreadyApproved || hasLog) {
        targetReport.status = "Đã duyệt";
        targetReport.approvedBy = targetReport.approvedBy || reviewer;
        targetReport.approvedAt = targetReport.approvedAt || now.replace("T", " ").substring(0, 19);

        // Chỉ xóa bản ghi pending trùng lặp tuyệt đối cùng ngày và nội dung của học sinh này
        const sName = String(targetReport.studentName || "").trim().toLowerCase();
        const vDate = String(targetReport.date || "").trim();
        const vContent = String(targetReport.content || "").trim().toLowerCase();
        state.violations = violations.filter((v: any) => {
          if (v.id === targetReport.id) return true;
          const matchStudent = String(v.studentName || "").trim().toLowerCase() === sName;
          const matchDate = String(v.date || "").trim() === vDate;
          const matchContent = String(v.content || "").trim().toLowerCase() === vContent;
          return !(matchStudent && matchDate && matchContent && v.status === "Chờ GVCN duyệt");
        });

        recalibrateServerScoresAndDeduplicate(state);
        writeServerSyncState(state);
        broadcastSyncEvent({ type: "REPORT_APPROVED", reportType, reportId, approvedBy: reviewer, state, timestamp: serverTimestamp });

        return res.json({
          success: true,
          alreadyApproved: true,
          message: "Báo cáo này đã được duyệt trước đó trên thiết bị khác. Không tính trùng điểm.",
          report: targetReport,
          state,
          serverTimestamp,
        });
      }

      targetReport.status = "Đã duyệt";
      targetReport.approvedBy = reviewer;
      targetReport.approvedAt = now.replace("T", " ").substring(0, 19);

      const pts = overridePoints !== undefined ? Number(overridePoints) : Number(targetReport.pointsDeducted || 0);

      const matchedStudent = (state.students || []).find((s: any) => s.id === targetReport.studentId || s.studentCode === targetReport.studentId || s.fullName === targetReport.studentName);
      const targetClassId = targetReport.classId || matchedStudent?.classId || "cls-11a2";

      const newLog = {
        id: deterministicLogId,
        reportId: targetReport.id,
        classId: targetClassId,
        studentId: targetReport.studentId,
        studentName: targetReport.studentName,
        group: targetReport.group || "Tổ 1",
        date: targetReport.date,
        title: `[Duyệt từ Cán bộ lớp] Vi phạm: ${targetReport.type} - ${targetReport.content}`,
        type: "penalty",
        points: -Math.abs(pts),
        category: "discipline",
        note: `Duyệt báo cáo của ${targetReport.reportedBy || "Cán bộ lớp"}`,
        recordedBy: reviewer,
        createdAt: now.replace("T", " ").substring(0, 19),
      };

      const existingLogs = Array.isArray(state.competitionLogs) ? state.competitionLogs : [];
      state.competitionLogs = [newLog, ...existingLogs.filter((l: any) => l?.id !== deterministicLogId && l?.reportId !== targetReport.id)];

      // Chỉ xóa bản ghi vi phạm pending trùng tuyệt đối cùng ngày và nội dung
      const sName = String(targetReport.studentName || "").trim().toLowerCase();
      const vDate = String(targetReport.date || "").trim();
      const vContent = String(targetReport.content || "").trim().toLowerCase();
      state.violations = violations.filter((v: any) => {
        if (v.id === targetReport.id) return true;
        const matchStudent = String(v.studentName || "").trim().toLowerCase() === sName;
        const matchDate = String(v.date || "").trim() === vDate;
        const matchContent = String(v.content || "").trim().toLowerCase() === vContent;
        return !(matchStudent && matchDate && matchContent && v.status === "Chờ GVCN duyệt");
      });

    } else if (reportType === "achievement") {
      const achievements = Array.isArray(state.achievements) ? state.achievements : [];
      targetReport = achievements.find((a: any) => a?.id === reportId);
      if (!targetReport) {
        return res.status(404).json({ success: false, message: "Không tìm thấy khen thưởng với ID: " + reportId });
      }

      if (targetReport.status === "Đã duyệt") {
        isAlreadyApproved = true;
      }

      const deterministicLogId = `log-ach-${targetReport.id}`;
      const logs = Array.isArray(state.competitionLogs) ? state.competitionLogs : [];
      const hasLog = logs.some((l: any) => l?.id === deterministicLogId || l?.reportId === targetReport.id);

      if (isAlreadyApproved || hasLog) {
        targetReport.status = "Đã duyệt";
        targetReport.approvedBy = targetReport.approvedBy || reviewer;
        targetReport.approvedAt = targetReport.approvedAt || now.replace("T", " ").substring(0, 19);

        const isWholeClass = targetReport.group === "Toàn lớp" || targetReport.studentName === "Tập thể Lớp" || targetReport.studentName === "Tập thể Lớp 11A2";
        const sName = isWholeClass ? "toan_lop" : String(targetReport.studentName || "").trim().toLowerCase();
        const aTitle = isWholeClass ? "bao_cao_ne_nep_tuan" : String(targetReport.title || "").trim().toLowerCase().slice(0, 20);

        state.achievements = achievements.filter((a: any) => {
          if (a.id === targetReport.id) return true;
          const aIsWholeClass = a.group === "Toàn lớp" || a.studentName === "Tập thể Lớp" || a.studentName === "Tập thể Lớp 11A2";
          const matchStudent = (isWholeClass && aIsWholeClass) || String(a.studentName || "").trim().toLowerCase() === sName;
          const matchTitle = isWholeClass || String(a.title || "").trim().toLowerCase().includes(aTitle);
          return !(matchStudent && matchTitle && a.status === "Chờ GVCN duyệt");
        });

        recalibrateServerScoresAndDeduplicate(state);
        writeServerSyncState(state);
        broadcastSyncEvent({ type: "REPORT_APPROVED", reportType, reportId, approvedBy: reviewer, timestamp: serverTimestamp });

        return res.json({
          success: true,
          alreadyApproved: true,
          message: "Khen thưởng này đã được duyệt trước đó trên thiết bị khác. Không tính trùng điểm.",
          report: targetReport,
          state,
          serverTimestamp,
        });
      }

      targetReport.status = "Đã duyệt";
      targetReport.approvedBy = reviewer;
      targetReport.approvedAt = now.replace("T", " ").substring(0, 19);

      const isWholeClass = targetReport.group === "Toàn lớp" || targetReport.studentName === "Tập thể Lớp" || targetReport.studentName === "Tập thể Lớp 11A2";
      const pts = isWholeClass ? 0 : (overridePoints !== undefined ? Number(overridePoints) : Number(targetReport.pointsBonus || 0));

      if (pts > 0 && !isWholeClass) {
        const matchedStudent = (state.students || []).find((s: any) => s.id === targetReport.studentId || s.studentCode === targetReport.studentId || s.fullName === targetReport.studentName);
        const targetClassId = targetReport.classId || matchedStudent?.classId || "cls-11a2";

        const newLog = {
          id: deterministicLogId,
          reportId: targetReport.id,
          classId: targetClassId,
          studentId: targetReport.studentId,
          studentName: targetReport.studentName,
          group: targetReport.group || "Tổ 1",
          date: targetReport.date,
          title: `[Duyệt từ Cán bộ lớp] Khen thưởng: ${targetReport.title}`,
          type: "bonus",
          points: Math.abs(pts),
          category: "activities",
          note: `Duyệt đề xuất của ${targetReport.reportedBy || "Cán bộ lớp"}`,
          recordedBy: reviewer,
          createdAt: now.replace("T", " ").substring(0, 19),
        };
        const existingLogs = Array.isArray(state.competitionLogs) ? state.competitionLogs : [];
        state.competitionLogs = [newLog, ...existingLogs.filter((l: any) => l?.id !== deterministicLogId && l?.reportId !== targetReport.id)];
      }

      // Xóa các bản ghi khen thưởng pending trùng
      const sName = isWholeClass ? "toan_lop" : String(targetReport.studentName || "").trim().toLowerCase();
      const aTitle = isWholeClass ? "bao_cao_ne_nep_tuan" : String(targetReport.title || "").trim().toLowerCase().slice(0, 20);
      const aDate = String(targetReport.date || "").trim();
      state.achievements = achievements.filter((a: any) => {
        if (a.id === targetReport.id) return true;
        const aIsWholeClass = a.group === "Toàn lớp" || a.studentName === "Tập thể Lớp" || a.studentName === "Tập thể Lớp 11A2";
        const matchStudent = (isWholeClass && aIsWholeClass) || String(a.studentName || "").trim().toLowerCase() === sName;
        const matchTitle = isWholeClass || String(a.title || "").trim().toLowerCase().includes(aTitle);
        const matchDate = String(a.date || "").trim() === aDate;
        return !(matchStudent && matchDate && matchTitle && a.status === "Chờ GVCN duyệt");
      });
    }

    state.syncedAt = now;
    state.lastUpdated = now;
    state.serverTimestamp = serverTimestamp;

    recalibrateServerScoresAndDeduplicate(state);
    writeServerSyncState(state);

    broadcastSyncEvent({
      type: "REPORT_APPROVED",
      reportType,
      reportId,
      approvedBy: reviewer,
      state,
      timestamp: serverTimestamp,
    });

    console.log(`[Report Approved] ${reportType} (${reportId} - ${targetReport.studentName}) đã duyệt và đồng bộ tức thì cho mọi thiết bị.`);
    return res.json({
      success: true,
      alreadyApproved: false,
      message: `Đã duyệt ${reportType === "violation" ? "vi phạm" : "khen thưởng"} và đồng bộ tức thì tới tất cả các thiết bị.`,
      report: targetReport,
      state,
      serverTimestamp,
    });
  });

  // POST reject report (GVCN) - Atomic across ALL devices
  app.post("/api/reports/reject", (req, res) => {
    const { reportType, reportId, rejectedBy } = req.body || {};
    if (!reportType || !reportId) {
      return res.status(400).json({ success: false, message: "Thiếu thông tin reportType hoặc reportId" });
    }

    const state = readServerSyncState() || {};
    const now = new Date().toISOString();
    const serverTimestamp = Date.now();
    const reviewer = rejectedBy || "VÕ VĂN TRIẾT (GVCN)";

    let targetReport: any = null;

    if (reportType === "violation") {
      const violations = Array.isArray(state.violations) ? state.violations : [];
      targetReport = violations.find((v: any) => v?.id === reportId);
      if (!targetReport) return res.status(404).json({ success: false, message: "Không tìm thấy vi phạm" });

      targetReport.status = "Từ chối";
      targetReport.rejectedBy = reviewer;
      targetReport.rejectedAt = now.replace("T", " ").substring(0, 19);

      if (Array.isArray(state.competitionLogs)) {
        state.competitionLogs = state.competitionLogs.filter(
          (l: any) => !isLogMatchingVio(l, targetReport)
        );
      }
    } else if (reportType === "achievement") {
      const achievements = Array.isArray(state.achievements) ? state.achievements : [];
      targetReport = achievements.find((a: any) => a?.id === reportId);
      if (!targetReport) return res.status(404).json({ success: false, message: "Không tìm thấy khen thưởng" });

      targetReport.status = "Từ chối";
      targetReport.rejectedBy = reviewer;
      targetReport.rejectedAt = now.replace("T", " ").substring(0, 19);

      if (Array.isArray(state.competitionLogs)) {
        state.competitionLogs = state.competitionLogs.filter(
          (l: any) => !isLogMatchingAch(l, targetReport)
        );
      }
    }

    state.syncedAt = now;
    state.lastUpdated = now;
    state.serverTimestamp = serverTimestamp;

    recalibrateServerScoresAndDeduplicate(state);
    writeServerSyncState(state);

    broadcastSyncEvent({
      type: "REPORT_REJECTED",
      reportType,
      reportId,
      rejectedBy: reviewer,
      timestamp: serverTimestamp,
    });

    return res.json({
      success: true,
      message: `Đã từ chối ${reportType === "violation" ? "vi phạm" : "khen thưởng"} và đồng bộ tới tất cả các thiết bị.`,
      report: targetReport,
      state,
      serverTimestamp,
    });
  });

  // POST update report (GVCN sửa điểm trừ hoặc điểm thưởng) - Atomic & Synced across ALL devices
  app.post("/api/reports/update", (req, res) => {
    const { reportType, report, updatedBy } = req.body || {};
    if (!reportType || !report || !report.id) {
      return res.status(400).json({ success: false, message: "Thiếu dữ liệu báo cáo cần cập nhật" });
    }

    const state = readServerSyncState() || {};
    const now = new Date().toISOString();
    const serverTimestamp = Date.now();
    const reviewer = updatedBy || "VÕ VĂN TRIẾT (GVCN)";

    let updatedItem: any = null;

    if (!Array.isArray(state.deletedViolationIds)) state.deletedViolationIds = [];
    if (!Array.isArray(state.deletedAchievementIds)) state.deletedAchievementIds = [];

    if (reportType === "violation") {
      state.deletedViolationIds = state.deletedViolationIds.filter((id: string) => String(id).toLowerCase() !== String(report.id).toLowerCase());
      const violations = Array.isArray(state.violations) ? state.violations : [];
      const idx = violations.findIndex((v: any) => v?.id === report.id);
      const isEffective = report.status === "Đã duyệt" || report.status === "Đã xử lý";

      if (idx >= 0) {
        violations[idx] = { ...violations[idx], ...report, updatedAt: now };
        updatedItem = violations[idx];
      } else {
        violations.unshift({ ...report, updatedAt: now });
        updatedItem = report;
      }
      state.violations = violations;

      // Cập nhật competitionLogs
      const deterministicLogId = `log-vio-${report.id}`;
      let logs = Array.isArray(state.competitionLogs) ? state.competitionLogs : [];
      logs = logs.filter((l: any) => !isLogMatchingVio(l, report) && String(l?.reportId) !== String(report.id) && String(l?.id) !== deterministicLogId);

      if (isEffective) {
        const pts = -Math.abs(Number(report.pointsDeducted) || 0);
        const matchedStudent = (state.students || []).find((s: any) => s.id === report.studentId || s.studentCode === report.studentId || s.fullName === report.studentName);
        const targetClassId = report.classId || matchedStudent?.classId || "cls-11a2";
        logs.unshift({
          id: deterministicLogId,
          reportId: report.id,
          classId: targetClassId,
          studentId: report.studentId,
          studentName: report.studentName,
          group: report.group || "Tổ 1",
          date: report.date,
          title: `Vi phạm: ${report.type} - ${report.content}`,
          type: "penalty",
          points: pts,
          category: "discipline",
          note: report.note || `GVCN đã điều chỉnh điểm`,
          recordedBy: reviewer,
          createdAt: now.replace("T", " ").substring(0, 19),
        });
      }
      state.competitionLogs = logs;
    } else if (reportType === "achievement") {
      state.deletedAchievementIds = state.deletedAchievementIds.filter((id: string) => String(id).toLowerCase() !== String(report.id).toLowerCase());
      const achievements = Array.isArray(state.achievements) ? state.achievements : [];
      const idx = achievements.findIndex((a: any) => a?.id === report.id);
      const isEffective = report.status === "Đã duyệt" || !report.status;

      if (idx >= 0) {
        achievements[idx] = { ...achievements[idx], ...report, updatedAt: now };
        updatedItem = achievements[idx];
      } else {
        achievements.unshift({ ...report, updatedAt: now });
        updatedItem = report;
      }
      state.achievements = achievements;

      // Cập nhật competitionLogs
      const deterministicLogId = `log-ach-${report.id}`;
      let logs = Array.isArray(state.competitionLogs) ? state.competitionLogs : [];
      const isWholeClass = report.group === "Toàn lớp" || report.studentName === "Tập thể Lớp" || report.studentName === "Tập thể Lớp 11A2";

      logs = logs.filter((l: any) => !isLogMatchingAch(l, report) && String(l?.reportId) !== String(report.id) && String(l?.id) !== deterministicLogId);

      if (isEffective) {
        const pts = isWholeClass ? 0 : Math.abs(Number(report.pointsBonus) || 0);
        const matchedStudent = (state.students || []).find((s: any) => s.id === report.studentId || s.studentCode === report.studentId || s.fullName === report.studentName);
        const targetClassId = report.classId || matchedStudent?.classId || "cls-11a2";
        logs.unshift({
          id: deterministicLogId,
          reportId: report.id,
          classId: targetClassId,
          studentId: report.studentId,
          studentName: report.studentName,
          group: report.group || "Tổ 1",
          date: report.date,
          title: `Khen thưởng: ${report.title}`,
          type: "bonus",
          points: pts,
          category: "achievement",
          note: report.description || `GVCN đã điều chỉnh điểm`,
          recordedBy: reviewer,
          createdAt: now.replace("T", " ").substring(0, 19),
        });
      }
      state.competitionLogs = logs;
    }

    state.syncedAt = now;
    state.lastUpdated = now;
    state.serverTimestamp = serverTimestamp;

    recalibrateServerScoresAndDeduplicate(state);
    writeServerSyncState(state);

    broadcastSyncEvent({
      type: "REPORT_UPDATED",
      reportType,
      reportId: report.id,
      updatedBy: reviewer,
      state,
      timestamp: serverTimestamp,
    });

    return res.json({
      success: true,
      message: `Đã cập nhật ${reportType === "violation" ? "điểm trừ vi phạm" : "điểm thưởng"} và tính toán lại điểm số cho học sinh.`,
      report: updatedItem,
      state,
      serverTimestamp,
    });
  });

  // POST delete report (GVCN xóa điểm trừ hoặc điểm thưởng) - Atomic & Synced across ALL devices
  app.post("/api/reports/delete", (req, res) => {
    const { reportType, reportId, deletedBy } = req.body || {};
    if (!reportType || !reportId) {
      return res.status(400).json({ success: false, message: "Thiếu reportType hoặc reportId cần xóa" });
    }

    const state = readServerSyncState() || {};
    const now = new Date().toISOString();
    const serverTimestamp = Date.now();
    const reviewer = deletedBy || "VÕ VĂN TRIẾT (GVCN)";

    if (!Array.isArray(state.deletedViolationIds)) state.deletedViolationIds = [];
    if (!Array.isArray(state.deletedAchievementIds)) state.deletedAchievementIds = [];

    const strReportId = String(reportId).trim();

    if (reportType === "violation") {
      if (!state.deletedViolationIds.includes(strReportId)) {
        state.deletedViolationIds.push(strReportId);
      }
      const targetVio = (state.violations || []).find((v: any) => v?.id === reportId);
      if (Array.isArray(state.violations)) {
        state.violations = state.violations.filter((v: any) => String(v?.id) !== strReportId);
      }
      if (Array.isArray(state.competitionLogs)) {
        state.competitionLogs = state.competitionLogs.filter(
          (l: any) => !isLogMatchingVio(l, targetVio || { id: reportId }) && String(l?.reportId) !== strReportId && String(l?.id) !== `log-vio-${strReportId}`
        );
      }
    } else if (reportType === "achievement") {
      if (!state.deletedAchievementIds.includes(strReportId)) {
        state.deletedAchievementIds.push(strReportId);
      }
      const targetAch = (state.achievements || []).find((a: any) => a?.id === reportId);
      if (Array.isArray(state.achievements)) {
        state.achievements = state.achievements.filter((a: any) => String(a?.id) !== strReportId);
      }
      if (Array.isArray(state.competitionLogs)) {
        state.competitionLogs = state.competitionLogs.filter(
          (l: any) => !isLogMatchingAch(l, targetAch || { id: reportId }) && String(l?.reportId) !== strReportId && String(l?.id) !== `log-ach-${strReportId}`
        );
      }
    }

    state.syncedAt = now;
    state.lastUpdated = now;
    state.serverTimestamp = serverTimestamp;

    recalibrateServerScoresAndDeduplicate(state);
    writeServerSyncState(state);

    broadcastSyncEvent({
      type: "REPORT_DELETED",
      reportType,
      reportId,
      deletedBy: reviewer,
      state,
      timestamp: serverTimestamp,
    });

    return res.json({
      success: true,
      message: `Đã xóa ${reportType === "violation" ? "điểm trừ" : "điểm thưởng"} và phục hồi điểm số học sinh trên toàn hệ thống.`,
      state,
      serverTimestamp,
    });
  });

  // POST atomic standalone competition score (add / batch_add / update / delete) - Instant sync across ALL devices
  app.post("/api/competition/score", (req, res) => {
    const { action, log, logs: incomingLogs, logId } = req.body || {};
    if (!action) {
      return res.status(400).json({ success: false, message: "Thiếu hành động đồng bộ điểm thi đua" });
    }

    const state = readServerSyncState() || {};
    const now = new Date().toISOString();
    const serverTimestamp = Date.now();
    if (!Array.isArray(state.competitionLogs)) state.competitionLogs = [];
    if (!Array.isArray(state.deletedCompetitionLogIds)) state.deletedCompetitionLogIds = [];

    const existingLogs: any[] = state.competitionLogs;

    if (action === "add" || action === "batch_add") {
      const items = action === "batch_add"
        ? (Array.isArray(incomingLogs) ? incomingLogs : [])
        : (log ? [log] : []);

      for (const item of items) {
        if (!item || !item.id) continue;
        const cleanId = String(item.id).trim();
        const cleanIdLower = cleanId.toLowerCase();
        state.deletedCompetitionLogIds = state.deletedCompetitionLogIds.filter(
          (id: any) => String(id).trim().toLowerCase() !== cleanIdLower
        );
        const matchedStudent = (state.students || []).find(
          (s: any) => s.id === item.studentId || s.studentCode === item.studentId || s.fullName === item.studentName
        );
        const normalizedLog = {
          ...item,
          id: cleanId,
          classId: item.classId || matchedStudent?.classId || "cls-11a2",
          updatedAt: item.updatedAt || now,
          createdAt: item.createdAt || now.replace("T", " ").substring(0, 19),
        };
        const idx = existingLogs.findIndex((l: any) => l?.id === cleanId);
        if (idx >= 0) {
          existingLogs[idx] = { ...existingLogs[idx], ...normalizedLog };
        } else {
          existingLogs.unshift(normalizedLog);
        }
      }
      state.competitionLogs = existingLogs;
    } else if (action === "update") {
      if (!log || !log.id) {
        return res.status(400).json({ success: false, message: "Thiếu bản ghi điểm cần cập nhật" });
      }
      const cleanId = String(log.id).trim();
      const cleanIdLower = cleanId.toLowerCase();
      state.deletedCompetitionLogIds = state.deletedCompetitionLogIds.filter(
        (id: any) => String(id).trim().toLowerCase() !== cleanIdLower
      );
      const updatedEntry = { ...log, id: cleanId, updatedAt: log.updatedAt || now };
      const idx = existingLogs.findIndex((l: any) => l?.id === cleanId);
      if (idx >= 0) {
        existingLogs[idx] = { ...existingLogs[idx], ...updatedEntry };
      } else {
        existingLogs.unshift(updatedEntry);
      }
      state.competitionLogs = existingLogs;
    } else if (action === "delete") {
      const targetId = String(logId || log?.id || "").trim();
      if (!targetId) {
        return res.status(400).json({ success: false, message: "Thiếu ID bản ghi điểm cần xóa" });
      }
      if (!state.deletedCompetitionLogIds.some((id: any) => String(id).trim().toLowerCase() === targetId.toLowerCase())) {
        state.deletedCompetitionLogIds.push(targetId);
      }
      state.competitionLogs = existingLogs.filter((l: any) => String(l?.id || "").trim() !== targetId);
    } else {
      return res.status(400).json({ success: false, message: "Hành động không hợp lệ" });
    }

    state.syncedAt = now;
    state.lastUpdated = now;
    state.serverTimestamp = serverTimestamp;

    recalibrateServerScoresAndDeduplicate(state);
    const saved = writeServerSyncState(state);
    if (!saved) {
      return res.status(500).json({ success: false, message: "Lỗi lưu điểm thi đua lên máy chủ" });
    }

    broadcastSyncEvent({
      type: "STATE_CHANGED",
      action,
      state,
      timestamp: serverTimestamp,
    });

    return res.json({
      success: true,
      syncedAt: now,
      serverTimestamp,
      state,
      message: "Đã lưu và đồng bộ điểm thi đua tức thì lên máy chủ!",
    });
  });

  // POST admin delegate/manage permissions for GVCN score editing
  app.post("/api/admin/permissions", (req, res) => {
    const { allowTeachersEditScores, scoreEditScope, teacherId, canEditScores, updatedBy } = req.body || {};
    const state = readServerSyncState() || {};
    const now = new Date().toISOString();
    const serverTimestamp = Date.now();
    const reviewer = updatedBy || "Admin (BGH)";

    if (!state.config) state.config = {};

    if (allowTeachersEditScores !== undefined) {
      state.config.allowTeachersEditScores = Boolean(allowTeachersEditScores);
    }
    if (scoreEditScope !== undefined) {
      state.config.scoreEditScope = scoreEditScope;
    }

    if (teacherId && canEditScores !== undefined && Array.isArray(state.teachers)) {
      state.teachers = state.teachers.map((t: any) => {
        if (t.id === teacherId || t.assignedClassId === teacherId) {
          return { ...t, canEditScores: Boolean(canEditScores) };
        }
        return t;
      });
    } else if (allowTeachersEditScores !== undefined && Array.isArray(state.teachers)) {
      state.teachers = state.teachers.map((t: any) => ({
        ...t,
        canEditScores: Boolean(allowTeachersEditScores),
      }));
    }

    state.syncedAt = now;
    state.lastUpdated = now;
    state.serverTimestamp = serverTimestamp;

    recalibrateServerScoresAndDeduplicate(state);
    writeServerSyncState(state);

    broadcastSyncEvent({
      type: "PERMISSIONS_UPDATED",
      config: state.config,
      teachers: state.teachers,
      updatedBy: reviewer,
      state,
      timestamp: serverTimestamp,
    });

    console.log(`[Admin Permissions Updated] Phân quyền GVCN bởi ${reviewer}: allowAll=${state.config.allowTeachersEditScores}`);
    return res.json({
      success: true,
      message: "Đã cập nhật phân quyền chỉnh sửa điểm cho GVCN và đồng bộ toàn trường thành công!",
      config: state.config,
      teachers: state.teachers,
      state,
      serverTimestamp,
    });
  });

  // POST atomic class officer appointment (GVCN changes or assigns officer)
  app.post("/api/officers/appoint", (req, res) => {
    try {
      const { classId, role, studentId, appointedBy, responsibilities, term } = req.body || {};
      if (!role || !studentId) {
        return res.status(400).json({ success: false, message: "Thiếu chức vụ hoặc mã học sinh được bổ nhiệm" });
      }

      const state = readServerSyncState() || {};
      const now = new Date().toISOString();
      const targetClassId = classId || "cls-11a2";
      const appointments = Array.isArray(state.officerAppointments) ? state.officerAppointments : [];
      const students = Array.isArray(state.students) ? state.students : [];
      const targetStudent = students.find((s: any) => s.id === studentId || s.studentCode === studentId);

      if (!targetStudent) {
        return res.status(404).json({ success: false, message: "Không tìm thấy học sinh với ID: " + studentId });
      }

      // Track previous appointment with this role in this class
      const previousRoleAppointments = appointments.filter(
        (a: any) => (a.classId === targetClassId || (!a.classId && targetClassId === "cls-11a2")) && a.role === role
      );
      const previousStudentIds = new Set(previousRoleAppointments.map((a: any) => a.studentId));

      // 1. Remove previous appointment with this role in this class OR previous role held by this target student
      const filtered = appointments.filter(
        (a: any) =>
          !(
            (a.classId === targetClassId || (!a.classId && targetClassId === "cls-11a2")) &&
            (a.role === role || a.studentId === studentId)
          )
      );

      const newAppointment = {
        id: `apt-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        classId: targetClassId,
        role,
        studentId: targetStudent.id,
        studentName: targetStudent.fullName,
        studentCode: targetStudent.studentCode,
        group: targetStudent.group,
        avatar: targetStudent.avatar,
        appointedAt: now.substring(0, 10),
        appointedBy: appointedBy || "VÕ VĂN TRIẾT (GVCN)",
        responsibilities: responsibilities || `Được GVCN phân công nhiệm vụ ${role}`,
        term: term || "Năm học 2026 - 2027",
      };

      filtered.push(newAppointment);
      state.officerAppointments = filtered;

      // 2. Update students: targetStudent gets officerRole; previous officers if having no other role get cleared
      students.forEach((s: any) => {
        if (s.id === targetStudent.id) {
          s.officerRole = role;
          s.officerAppointedBy = newAppointment.appointedBy;
          s.officerAppointedAt = newAppointment.appointedAt;
          s.officerResponsibilities = newAppointment.responsibilities;
        } else if (previousStudentIds.has(s.id)) {
          const stillHas = filtered.some((a: any) => a.studentId === s.id);
          if (!stillHas) {
            s.officerRole = undefined;
            s.officerAppointedBy = undefined;
            s.officerAppointedAt = undefined;
            s.officerResponsibilities = undefined;
          }
        }
      });
      state.students = students;

      // 3. Update accounts: targetStudent becomes CANBOLOP; previous becomes HOCSINH
      if (Array.isArray(state.accounts)) {
        state.accounts.forEach((acc: any) => {
          if (
            acc.studentId === targetStudent.id ||
            acc.studentCode === targetStudent.studentCode ||
            acc.username === targetStudent.studentCode
          ) {
            acc.role = "CANBOLOP";
            acc.officerRole = role;
            acc.lastUpdated = now.substring(0, 10);
          } else if (previousStudentIds.has(acc.studentId)) {
            const stillHas = filtered.some((a: any) => a.studentId === acc.studentId || a.studentCode === acc.studentCode);
            if (!stillHas) {
              acc.role = "HOCSINH";
              acc.officerRole = undefined;
              acc.lastUpdated = now.substring(0, 10);
            }
          }
        });
      }

      state.syncedAt = now;
      state.lastUpdated = now;
      state.serverTimestamp = Date.now();
      writeServerSyncState(state);

      broadcastSyncEvent({
        type: "OFFICERS_UPDATED",
        action: "appoint",
        appointment: newAppointment,
        officerAppointments: state.officerAppointments,
        state,
        timestamp: state.serverTimestamp,
      });

      console.log(`[Officer Appointed] Bổ nhiệm ${role}: ${targetStudent.fullName} (${targetStudent.studentCode}) lúc ${now}`);
      return res.json({
        success: true,
        message: `Đã bổ nhiệm/thay đổi ${role}: ${targetStudent.fullName} thành công!`,
        appointment: newAppointment,
        officerAppointments: state.officerAppointments,
        state,
      });
    } catch (err: any) {
      console.error("[Appoint Officer Error]", err);
      return res.status(500).json({ success: false, message: "Lỗi bổ nhiệm cán bộ lớp: " + err.message });
    }
  });

  // POST atomic class officer removal (GVCN dismisses or removes officer)
  app.post("/api/officers/remove", (req, res) => {
    try {
      const { classId, role, studentId, removedBy } = req.body || {};
      if (!role && !studentId) {
        return res.status(400).json({ success: false, message: "Thiếu thông tin chức vụ hoặc học sinh cần miễn nhiệm" });
      }

      const state = readServerSyncState() || {};
      const now = new Date().toISOString();
      const targetClassId = classId || "cls-11a2";
      const appointments = Array.isArray(state.officerAppointments) ? state.officerAppointments : [];
      const students = Array.isArray(state.students) ? state.students : [];

      const targets = appointments.filter((a: any) => {
        const matchClass = a.classId === targetClassId || (!a.classId && targetClassId === "cls-11a2");
        if (!matchClass) return false;
        if (role && a.role === role) return true;
        if (studentId && a.studentId === studentId) return true;
        return false;
      });

      if (targets.length === 0) {
        return res.status(404).json({ success: false, message: "Không tìm thấy chức vụ cần miễn nhiệm" });
      }

      const removedStudentIds = new Set(targets.map((t: any) => t.studentId));
      const targetIds = new Set(targets.map((t: any) => t.id));

      const updatedAppointments = appointments.filter((a: any) => !targetIds.has(a.id));
      state.officerAppointments = updatedAppointments;

      // Clear officerRole on students
      students.forEach((s: any) => {
        if (removedStudentIds.has(s.id)) {
          const stillHas = updatedAppointments.some((a: any) => a.studentId === s.id);
          if (!stillHas) {
            s.officerRole = undefined;
            s.officerAppointedBy = undefined;
            s.officerAppointedAt = undefined;
            s.officerResponsibilities = undefined;
          }
        }
      });
      state.students = students;

      // Update accounts
      if (Array.isArray(state.accounts)) {
        state.accounts.forEach((acc: any) => {
          if (removedStudentIds.has(acc.studentId) || (acc.studentCode && removedStudentIds.has(acc.studentCode))) {
            const stillHas = updatedAppointments.some((a: any) => a.studentId === acc.studentId || a.studentCode === acc.studentCode);
            if (!stillHas) {
              acc.role = "HOCSINH";
              acc.officerRole = undefined;
              acc.lastUpdated = now.substring(0, 10);
            }
          }
        });
      }

      state.syncedAt = now;
      state.lastUpdated = now;
      state.serverTimestamp = Date.now();
      writeServerSyncState(state);

      broadcastSyncEvent({
        type: "OFFICERS_UPDATED",
        action: "remove",
        removedRole: role,
        officerAppointments: state.officerAppointments,
        state,
        timestamp: state.serverTimestamp,
      });

      console.log(`[Officer Removed] Miễn nhiệm chức vụ ${role || ''} bởi ${removedBy || 'GVCN'} lúc ${now}`);
      return res.json({
        success: true,
        message: `Đã miễn nhiệm/xóa bỏ thành công chức vụ ${role || ''} của cán bộ lớp!`,
        officerAppointments: state.officerAppointments,
        state,
      });
    } catch (err: any) {
      console.error("[Remove Officer Error]", err);
      return res.status(500).json({ success: false, message: "Lỗi miễn nhiệm cán bộ lớp: " + err.message });
    }
  });

  // POST push state from any laptop, PC, or mobile device
  app.post("/api/sync/state", (req, res) => {
    const payload = req.body;
    if (!payload || typeof payload !== "object") {
      return res.status(400).json({ success: false, message: "Dữ liệu đồng bộ không hợp lệ" });
    }

    const now = new Date().toISOString();
    const currentState = readServerSyncState() || {};

    // Safety: ensure any imported or existing student is never marked deleted
    const activeIds = new Set<string>();
    if (Array.isArray(payload.students)) {
      payload.students.forEach((s: any) => {
        if (s?.id) activeIds.add(String(s.id).toLowerCase());
        if (s?.studentCode) activeIds.add(String(s.studentCode).toLowerCase());
      });
    }
    if (Array.isArray(currentState.students)) {
      currentState.students.forEach((s: any) => {
        const cId = String(s?.classId || 'cls-11a2').toLowerCase();
        if (cId === 'cls-11a2') {
          if (s?.id) activeIds.add(String(s.id).toLowerCase());
          if (s?.studentCode) activeIds.add(String(s.studentCode).toLowerCase());
        }
      });
    }
    if (Array.isArray(payload.deletedStudentIds)) {
      payload.deletedStudentIds = payload.deletedStudentIds.filter(
        (id: any) => !activeIds.has(String(id).toLowerCase())
      );
    }

    // Safety: Smart merge students so a client with partial list doesn't erase un-synced other classes
    if (Array.isArray(payload.students)) {
      const existingStudents = Array.isArray(currentState.students) ? currentState.students : [];
      // Classes present in payload: the payload is the direct source of truth for these classes
      const classesInPayload = new Set(
        payload.students.map((s: any) => String(s.classId || 'cls-11a2').trim().toLowerCase())
      );
      const incomingIds = new Set(payload.students.map((s: any) => String(s.id).trim().toLowerCase()));
      const incomingCodes = new Set(
        payload.students.map((s: any) => String(s.studentCode || '').trim().toLowerCase()).filter(Boolean)
      );
      const deletedIds = new Set(
        Array.isArray(payload.deletedStudentIds)
          ? payload.deletedStudentIds.map((id: any) => String(id).trim().toLowerCase())
          : []
      );

      // Only preserve existing students if their class is NOT being updated in this payload
      const preserved = existingStudents.filter((s: any) => {
        const sClass = String(s.classId || 'cls-11a2').trim().toLowerCase();
        // If the incoming payload already contains students for this class, DO NOT resurrect old/replaced students of this class!
        if (classesInPayload.has(sClass)) {
          return false;
        }
        const sId = String(s.id || '').trim().toLowerCase();
        const sCode = String(s.studentCode || '').trim().toLowerCase();
        if (incomingIds.has(sId) || (sCode && incomingCodes.has(sCode))) return false;
        if (deletedIds.has(sId) || (sCode && deletedIds.has(sCode))) return false;
        return true;
      });

      payload.students = deduplicateStudentsServer([...payload.students, ...preserved]);
    } else if (currentState.students) {
      payload.students = deduplicateStudentsServer(currentState.students);
    }

    // Smart merge attendance by date, session (morning/afternoon) and studentId to avoid overwriting attendance between devices
    if (Array.isArray(payload.attendance)) {
      const existingAttendance = Array.isArray(currentState.attendance) ? currentState.attendance : [];
      const attMap = new Map<string, any>();
      existingAttendance.forEach((r: any) => {
        if (r && r.studentId && r.date) {
          const session = r.session || 'morning';
          const key = `${r.date}_${session}_${String(r.studentId).toLowerCase().trim()}`;
          attMap.set(key, { ...r, session });
        }
      });
      payload.attendance.forEach((r: any) => {
        if (r && r.studentId && r.date) {
          const session = r.session || 'morning';
          const key = `${r.date}_${session}_${String(r.studentId).toLowerCase().trim()}`;
          const existing = attMap.get(key);
          if (!existing) {
            attMap.set(key, { ...r, session });
          } else {
            const pTime = parseAttendanceTimestamp(r.updatedAt);
            const exTime = parseAttendanceTimestamp(existing.updatedAt);
            if (pTime >= exTime) {
              attMap.set(key, { ...existing, ...r, session });
            }
          }
        }
      });
      payload.attendance = Array.from(attMap.values());
    } else if (currentState.attendance) {
      payload.attendance = currentState.attendance;
    }

    // Smart merge violations by id with GVCN status preservation & updatedAt conflict resolution
    if (Array.isArray(payload.violations)) {
      const existingViolations = Array.isArray(currentState.violations) ? currentState.violations : [];
      const vioMap = new Map<string, any>();
      const isFinalStatus = (s: string) => s === "Đã duyệt" || s === "Từ chối" || s === "Đã xử lý";

      existingViolations.forEach((v: any) => {
        if (v?.id) vioMap.set(v.id, v);
      });

      payload.violations.forEach((v: any) => {
        if (!v?.id) return;
        const existing = vioMap.get(v.id);
        if (!existing) {
          vioMap.set(v.id, v);
        } else {
          // If existing is already approved or rejected by GVCN, never let older client payload revert it to 'Chờ GVCN duyệt'
          let resolvedStatus = v.status || existing.status;
          if (isFinalStatus(existing.status) && !isFinalStatus(v.status)) {
            resolvedStatus = existing.status;
          }
          const inTime = parseAttendanceTimestamp(v.updatedAt || v.createdAt);
          const exTime = parseAttendanceTimestamp(existing.updatedAt || existing.createdAt);
          const merged = inTime >= exTime ? { ...existing, ...v } : { ...v, ...existing };
          vioMap.set(v.id, {
            ...merged,
            status: resolvedStatus,
            approvedBy: existing.approvedBy || v.approvedBy,
            approvedAt: existing.approvedAt || v.approvedAt,
          });
        }
      });
      payload.violations = Array.from(vioMap.values());
    } else if (currentState.violations) {
      payload.violations = currentState.violations;
    }

    // Smart merge achievements by id with GVCN status preservation & updatedAt conflict resolution
    if (Array.isArray(payload.achievements)) {
      const existingAchievements = Array.isArray(currentState.achievements) ? currentState.achievements : [];
      const achMap = new Map<string, any>();
      const isFinalStatus = (s: string) => s === "Đã duyệt" || s === "Từ chối";

      existingAchievements.forEach((a: any) => {
        if (a?.id) achMap.set(a.id, a);
      });

      payload.achievements.forEach((a: any) => {
        if (!a?.id) return;
        const existing = achMap.get(a.id);
        if (!existing) {
          achMap.set(a.id, a);
        } else {
          let resolvedStatus = a.status || existing.status;
          if (isFinalStatus(existing.status) && !isFinalStatus(a.status)) {
            resolvedStatus = existing.status;
          }
          const inTime = parseAttendanceTimestamp(a.updatedAt || a.createdAt);
          const exTime = parseAttendanceTimestamp(existing.updatedAt || existing.createdAt);
          const merged = inTime >= exTime ? { ...existing, ...a } : { ...a, ...existing };
          achMap.set(a.id, {
            ...merged,
            status: resolvedStatus,
            approvedBy: existing.approvedBy || a.approvedBy,
            approvedAt: existing.approvedAt || a.approvedAt,
          });
        }
      });
      payload.achievements = Array.from(achMap.values());
    } else if (currentState.achievements) {
      payload.achievements = currentState.achievements;
    }

    // Smart merge competition logs by id with updatedAt conflict resolution
    if (Array.isArray(payload.competitionLogs)) {
      const existingLogs = Array.isArray(currentState.competitionLogs) ? currentState.competitionLogs : [];
      const logMap = new Map<string, any>();
      existingLogs.forEach((l: any) => { if (l?.id) logMap.set(l.id, l); });
      payload.competitionLogs.forEach((l: any) => {
        if (!l?.id) return;
        const existing = logMap.get(l.id);
        if (!existing) {
          logMap.set(l.id, l);
        } else {
          const inTime = parseAttendanceTimestamp(l.updatedAt || l.createdAt);
          const exTime = parseAttendanceTimestamp(existing.updatedAt || existing.createdAt);
          logMap.set(l.id, inTime >= exTime ? { ...existing, ...l } : { ...l, ...existing });
        }
      });
      payload.competitionLogs = Array.from(logMap.values());
    } else if (currentState.competitionLogs) {
      payload.competitionLogs = currentState.competitionLogs;
    }

    // Smart merge accounts by username or id
    if (Array.isArray(payload.accounts)) {
      const deletedIds = new Set(
        Array.isArray(payload.deletedStudentIds)
          ? payload.deletedStudentIds.map((id: any) => String(id).trim().toLowerCase())
          : []
      );
      const existingAccounts = Array.isArray(currentState.accounts) ? currentState.accounts : [];
      const accMap = new Map<string, any>();
      existingAccounts.forEach((a: any) => {
        const key = (a.username || a.id || '').toLowerCase().trim();
        const studentId = String(a.studentId || '').toLowerCase().trim();
        const studentCode = String(a.studentCode || '').toLowerCase().trim();
        if (key && !deletedIds.has(key) && !deletedIds.has(studentId) && !deletedIds.has(studentCode)) {
          accMap.set(key, a);
        }
      });
      payload.accounts.forEach((a: any) => {
        const key = (a.username || a.id || '').toLowerCase().trim();
        const studentId = String(a.studentId || '').toLowerCase().trim();
        const studentCode = String(a.studentCode || '').toLowerCase().trim();
        if (key && !deletedIds.has(key) && !deletedIds.has(studentId) && !deletedIds.has(studentCode)) {
          const existing = accMap.get(key);
          if (existing) {
            const defaultPasswords = ['admin123', 'gvcn123', 'bch123', 'bgh123', '123456'];
            const isExistingDefault = defaultPasswords.includes(String(existing.password || '').trim().toLowerCase());
            const isPayloadDefault = defaultPasswords.includes(String(a.password || '').trim().toLowerCase());

            let chosenPassword = a.password || existing.password;
            if (!isPayloadDefault && isExistingDefault) {
              chosenPassword = a.password;
            } else if (!isExistingDefault && isPayloadDefault) {
              chosenPassword = existing.password;
            } else if (a.lastUpdated && existing.lastUpdated && a.lastUpdated >= existing.lastUpdated) {
              chosenPassword = a.password;
            } else if (existing.lastUpdated && a.lastUpdated && existing.lastUpdated > a.lastUpdated) {
              chosenPassword = existing.password;
            }

            accMap.set(key, {
              ...existing,
              ...a,
              password: chosenPassword,
              lastUpdated: a.lastUpdated || existing.lastUpdated,
              updatedBy: a.updatedBy || existing.updatedBy,
            });
          } else {
            accMap.set(key, a);
          }
        }
      });
      // Deduplicate GVCN accounts: ensure only 1 GVCN account per class and unique username
      const uniqueAccounts: any[] = [];
      const seenGvcnClasses = new Set<string>();
      const seenUsernames = new Set<string>();
      for (const a of Array.from(accMap.values())) {
        const u = String(a.username || '').toLowerCase().trim();
        if (a.role === "GVCN") {
          const cId = String(a.classId || a.className || '').toLowerCase().trim();
          if (cId && seenGvcnClasses.has(cId)) continue;
          if (u && seenUsernames.has(u)) continue;
          if (cId) seenGvcnClasses.add(cId);
          if (u) seenUsernames.add(u);
          uniqueAccounts.push(a);
        } else {
          if (u && seenUsernames.has(u)) continue;
          if (u) seenUsernames.add(u);
          uniqueAccounts.push(a);
        }
      }
      payload.accounts = uniqueAccounts;
    } else if (currentState.accounts) {
      payload.accounts = currentState.accounts;
    }

    // Smart merge deletedStudentIds tombstones
    if (Array.isArray(payload.deletedStudentIds)) {
      const existingDeleted = Array.isArray(currentState.deletedStudentIds) ? currentState.deletedStudentIds : [];
      payload.deletedStudentIds = Array.from(new Set([...existingDeleted, ...payload.deletedStudentIds]));
    } else if (currentState.deletedStudentIds) {
      payload.deletedStudentIds = currentState.deletedStudentIds;
    }

    // Smart merge deletedAssignmentIds tombstones
    if (Array.isArray(payload.deletedAssignmentIds)) {
      const existingDeleted = Array.isArray(currentState.deletedAssignmentIds) ? currentState.deletedAssignmentIds : [];
      payload.deletedAssignmentIds = Array.from(new Set([...existingDeleted, ...payload.deletedAssignmentIds]));
    } else if (currentState.deletedAssignmentIds) {
      payload.deletedAssignmentIds = currentState.deletedAssignmentIds;
    }

    // Smart merge deletedClassIds tombstones
    if (Array.isArray(payload.deletedClassIds)) {
      const existingDeleted = Array.isArray(currentState.deletedClassIds) ? currentState.deletedClassIds : [];
      payload.deletedClassIds = Array.from(new Set([...existingDeleted, ...payload.deletedClassIds]));
    } else if (currentState.deletedClassIds) {
      payload.deletedClassIds = currentState.deletedClassIds;
    }

    // Smart merge deletedViolationIds tombstones
    if (Array.isArray(payload.deletedViolationIds)) {
      const existingDeleted = Array.isArray(currentState.deletedViolationIds) ? currentState.deletedViolationIds : [];
      payload.deletedViolationIds = Array.from(new Set([...existingDeleted, ...payload.deletedViolationIds]));
    } else if (currentState.deletedViolationIds) {
      payload.deletedViolationIds = currentState.deletedViolationIds;
    }

    // Smart merge deletedAchievementIds tombstones
    if (Array.isArray(payload.deletedAchievementIds)) {
      const existingDeleted = Array.isArray(currentState.deletedAchievementIds) ? currentState.deletedAchievementIds : [];
      payload.deletedAchievementIds = Array.from(new Set([...existingDeleted, ...payload.deletedAchievementIds]));
    } else if (currentState.deletedAchievementIds) {
      payload.deletedAchievementIds = currentState.deletedAchievementIds;
    }

    // Smart merge deletedCompetitionLogIds tombstones
    if (Array.isArray(payload.deletedCompetitionLogIds)) {
      const existingDeleted = Array.isArray(currentState.deletedCompetitionLogIds) ? currentState.deletedCompetitionLogIds : [];
      payload.deletedCompetitionLogIds = Array.from(new Set([...existingDeleted, ...payload.deletedCompetitionLogIds]));
    } else if (currentState.deletedCompetitionLogIds) {
      payload.deletedCompetitionLogIds = currentState.deletedCompetitionLogIds;
    }

    const activeDeletedVios = new Set(
      Array.isArray(payload.deletedViolationIds)
        ? payload.deletedViolationIds.map((id: any) => String(id).trim().toLowerCase())
        : []
    );
    const activeDeletedAchs = new Set(
      Array.isArray(payload.deletedAchievementIds)
        ? payload.deletedAchievementIds.map((id: any) => String(id).trim().toLowerCase())
        : []
    );
    const activeDeletedLogs = new Set(
      Array.isArray(payload.deletedCompetitionLogIds)
        ? payload.deletedCompetitionLogIds.map((id: any) => String(id).trim().toLowerCase())
        : []
    );

    if (Array.isArray(payload.violations)) {
      payload.violations = payload.violations.filter(
        (v: any) => !activeDeletedVios.has(String(v?.id || '').trim().toLowerCase())
      );
    } else if (Array.isArray(currentState.violations)) {
      payload.violations = currentState.violations.filter(
        (v: any) => !activeDeletedVios.has(String(v?.id || '').trim().toLowerCase())
      );
    }

    if (Array.isArray(payload.achievements)) {
      payload.achievements = payload.achievements.filter(
        (a: any) => !activeDeletedAchs.has(String(a?.id || '').trim().toLowerCase())
      );
    } else if (Array.isArray(currentState.achievements)) {
      payload.achievements = currentState.achievements.filter(
        (a: any) => !activeDeletedAchs.has(String(a?.id || '').trim().toLowerCase())
      );
    }

    if (Array.isArray(payload.competitionLogs)) {
      payload.competitionLogs = payload.competitionLogs.filter(
        (l: any) =>
          !activeDeletedLogs.has(String(l?.id || '').trim().toLowerCase()) &&
          !activeDeletedVios.has(String(l?.reportId || '').trim().toLowerCase()) &&
          !activeDeletedAchs.has(String(l?.reportId || '').trim().toLowerCase())
      );
    } else if (Array.isArray(currentState.competitionLogs)) {
      payload.competitionLogs = currentState.competitionLogs.filter(
        (l: any) =>
          !activeDeletedLogs.has(String(l?.id || '').trim().toLowerCase()) &&
          !activeDeletedVios.has(String(l?.reportId || '').trim().toLowerCase()) &&
          !activeDeletedAchs.has(String(l?.reportId || '').trim().toLowerCase())
      );
    }

    const mergedDeletedClassIds = Array.from(new Set([
      ...(Array.isArray(currentState.deletedClassIds) ? currentState.deletedClassIds : []),
      ...(Array.isArray(payload.deletedClassIds) ? payload.deletedClassIds : []),
    ])).filter((id) => id !== 'cls-11a2' && id !== '11A2');
    payload.deletedClassIds = mergedDeletedClassIds;

    const activeDeletedClasses = new Set(
      mergedDeletedClassIds.map((id: any) => String(id).trim().toLowerCase())
    );

    // Filter assignments by deletedAssignmentIds
    const activeDeletedAsgs = new Set(
      Array.isArray(payload.deletedAssignmentIds)
        ? payload.deletedAssignmentIds.map((id: any) => String(id).trim().toLowerCase())
        : []
    );
    if (Array.isArray(payload.assignments)) {
      payload.assignments = payload.assignments.filter(
        (a: any) => !activeDeletedAsgs.has(String(a?.id || '').trim().toLowerCase())
      );
    } else if (Array.isArray(currentState.assignments)) {
      payload.assignments = currentState.assignments.filter(
        (a: any) => !activeDeletedAsgs.has(String(a?.id || '').trim().toLowerCase())
      );
    }

    // Smart merge officer appointments
    if (Array.isArray(payload.officerAppointments)) {
      // payload is authoritative
    } else if (currentState.officerAppointments) {
      payload.officerAppointments = currentState.officerAppointments;
    }

    // Auto-align officer appointments and accounts with students list by studentCode or name
    const effectiveStudents = Array.isArray(payload.students) && payload.students.length > 0
      ? payload.students
      : (Array.isArray(currentState.students) ? currentState.students : []);

    if (effectiveStudents.length > 0) {
      const codeMap = new Map<string, any>();
      const nameMap = new Map<string, any>();
      effectiveStudents.forEach((st: any) => {
        if (st?.studentCode) codeMap.set(String(st.studentCode).trim().toLowerCase(), st);
        if (st?.fullName) nameMap.set(String(st.fullName).trim().toLowerCase(), st);
      });

      if (Array.isArray(payload.officerAppointments)) {
        payload.officerAppointments = payload.officerAppointments.map((apt: any) => {
          const cCode = String(apt?.studentCode || '').trim().toLowerCase();
          const cName = String(apt?.studentName || '').trim().toLowerCase();
          const matched = (cCode && codeMap.get(cCode)) || (cName && nameMap.get(cName));
          if (matched) {
            return {
              ...apt,
              studentId: matched.id,
              studentCode: matched.studentCode || apt.studentCode,
              studentName: matched.fullName || apt.studentName,
            };
          }
          return apt;
        });
      }

      if (Array.isArray(payload.accounts)) {
        payload.accounts = payload.accounts.map((acc: any) => {
          if (acc?.role === 'CANBOLOP' || acc?.role === 'HOCSINH') {
            const cCode = String(acc?.studentCode || acc?.username || '').trim().toLowerCase();
            const cName = String(acc?.fullName || '').trim().toLowerCase();
            const matched = (cCode && codeMap.get(cCode)) || (cName && nameMap.get(cName));
            if (matched) {
              return {
                ...acc,
                studentId: matched.id,
                studentCode: matched.studentCode || acc.studentCode,
                username: matched.studentCode || acc.username,
                fullName: matched.fullName || acc.fullName,
                id: `acc-hs-${matched.id}`,
              };
            }
          }
          return acc;
        });
      }
    }

    // Smart merge allClasses: server existingClasses is the authority for active classes,
    // ensuring deleted classes are never resurrected from client caches
    if (Array.isArray(payload.allClasses) && payload.allClasses.length > 0) {
      const existingClasses = (Array.isArray(currentState.allClasses) ? currentState.allClasses : []).filter((c: any) => {
        const idKey = String(c?.id || '').trim().toLowerCase();
        const nameKey = String(c?.name || '').trim().toLowerCase();
        return !activeDeletedClasses.has(idKey) && !activeDeletedClasses.has(nameKey);
      });
      const classMap = new Map<string, any>();
      // Baseline is server's existing classes
      existingClasses.forEach((c: any) => {
        const key = String(c?.id || c?.name || '').trim().toLowerCase();
        if (key && !activeDeletedClasses.has(key)) {
          classMap.set(key, c);
        }
      });
      // Merge updates from client payload for existing classes or new valid classes
      payload.allClasses.forEach((c: any) => {
        const key = String(c?.id || c?.name || '').trim().toLowerCase();
        if (key && !activeDeletedClasses.has(key)) {
          if (classMap.has(key)) {
            const existing = classMap.get(key);
            classMap.set(key, {
              ...existing,
              ...c,
              status: c.status || existing.status,
              isCompeting: c.isCompeting !== undefined ? c.isCompeting : existing.isCompeting,
              homeroomTeacher: c.homeroomTeacher || existing.homeroomTeacher,
              teacherPhone: c.teacherPhone !== undefined && c.teacherPhone !== '' ? c.teacherPhone : existing.teacherPhone,
              teacherEmail: c.teacherEmail !== undefined && c.teacherEmail !== '' ? c.teacherEmail : existing.teacherEmail,
              room: c.room || existing.room,
              slogan: c.slogan || existing.slogan,
            });
          } else if (c.isNewClass || (c.id && String(c.id).startsWith('cls-') && !activeDeletedClasses.has(key))) {
            classMap.set(key, c);
          }
        }
      });
      // Safety: Ensure 11A2 of Thầy Võ Văn Triết is ALWAYS preserved
      const has11A2 = Array.from(classMap.values()).some((c: any) => String(c?.id) === 'cls-11a2' || String(c?.name) === '11A2');
      if (!has11A2) {
        const fallback11A2 = existingClasses.find((c: any) => c.id === 'cls-11a2' || c.name === '11A2');
        if (fallback11A2) classMap.set('cls-11a2', fallback11A2);
      }
      payload.allClasses = Array.from(classMap.values()).filter((c: any) => {
        const idKey = String(c?.id || '').trim().toLowerCase();
        const nameKey = String(c?.name || '').trim().toLowerCase();
        return !activeDeletedClasses.has(idKey) && !activeDeletedClasses.has(nameKey);
      });
    } else if (currentState.allClasses) {
      payload.allClasses = (currentState.allClasses as any[]).filter((c: any) => {
        const idKey = String(c?.id || '').trim().toLowerCase();
        const nameKey = String(c?.name || '').trim().toLowerCase();
        return !activeDeletedClasses.has(idKey) && !activeDeletedClasses.has(nameKey);
      });
    }

    // Smart merge teachers so older client payloads do not wipe out updated phone/email
    if (Array.isArray(payload.teachers) && payload.teachers.length > 0) {
      const existingTeachers = Array.isArray(currentState.teachers) ? currentState.teachers : [];
      const tchMap = new Map<string, any>();
      existingTeachers.forEach((t: any) => {
        const key = String(t?.id || t?.classId || t?.className || t?.teacherCode || '').trim().toLowerCase();
        if (key) tchMap.set(key, t);
      });
      payload.teachers.forEach((t: any) => {
        const key = String(t?.id || t?.classId || t?.className || t?.teacherCode || '').trim().toLowerCase();
        if (key) {
          const existing = tchMap.get(key);
          if (existing) {
            tchMap.set(key, {
              ...existing,
              ...t,
              fullName: t.fullName || existing.fullName,
              phoneNumber: t.phoneNumber !== undefined && t.phoneNumber !== '' ? t.phoneNumber : existing.phoneNumber,
              email: t.email !== undefined && t.email !== '' ? t.email : existing.email,
              subject: t.subject || existing.subject,
              gender: t.gender || existing.gender,
              canEditScores: t.canEditScores !== undefined ? t.canEditScores : (existing.canEditScores ?? true),
              notes: t.notes !== undefined ? t.notes : existing.notes,
              password: t.password || existing.password,
              lastUpdated: t.lastUpdated || now,
            });
          } else {
            tchMap.set(key, {
              ...t,
              canEditScores: t.canEditScores ?? true,
            });
          }
        }
      });
      // Deduplicate teachers: ensure only 1 teacher record per class
      const uniqueTeachers: any[] = [];
      const seenTeacherClasses = new Set<string>();
      for (const t of Array.from(tchMap.values())) {
        const cKey = String(t.assignedClassId || t.classId || t.id || '').trim().toLowerCase();
        if (cKey && !seenTeacherClasses.has(cKey)) {
          seenTeacherClasses.add(cKey);
          uniqueTeachers.push(t);
        } else if (!cKey) {
          uniqueTeachers.push(t);
        }
      }
      payload.teachers = uniqueTeachers;
    } else if (currentState.teachers) {
      payload.teachers = currentState.teachers;
    }

    // Smart merge classInfo with teacher timestamp priority
    if (payload.classInfo && currentState.classInfo) {
      const curCls = currentState.classInfo;
      const payCls = payload.classInfo;
      if (String(curCls.id || '').toLowerCase() === String(payCls.id || '').toLowerCase()) {
        const curTeacherTime = curCls.teacherUpdatedAt ? new Date(curCls.teacherUpdatedAt).getTime() : 0;
        const payTeacherTime = payCls.teacherUpdatedAt ? new Date(payCls.teacherUpdatedAt).getTime() : 0;
        const keepPayloadTeacher = payTeacherTime >= curTeacherTime || !curCls.homeroomTeacher;

        payload.classInfo = {
          ...curCls,
          ...payCls,
          homeroomTeacher: keepPayloadTeacher && payCls.homeroomTeacher ? payCls.homeroomTeacher : (curCls.homeroomTeacher || payCls.homeroomTeacher),
          teacherPhone: keepPayloadTeacher && payCls.teacherPhone !== undefined ? payCls.teacherPhone : (curCls.teacherPhone || payCls.teacherPhone),
          teacherEmail: keepPayloadTeacher && payCls.teacherEmail !== undefined ? payCls.teacherEmail : (curCls.teacherEmail || payCls.teacherEmail),
          room: payCls.room || curCls.room,
          slogan: payCls.slogan || curCls.slogan,
          teacherUpdatedAt: keepPayloadTeacher && payCls.teacherUpdatedAt ? payCls.teacherUpdatedAt : curCls.teacherUpdatedAt,
        };
      }
    } else if (!payload.classInfo && currentState.classInfo) {
      payload.classInfo = currentState.classInfo;
    }

    // Ensure payload.allClasses matches payload.classInfo for this class
    if (payload.classInfo && Array.isArray(payload.allClasses)) {
      payload.allClasses = payload.allClasses.map((c: any) => {
        if (c.id === payload.classInfo.id || c.name === payload.classInfo.name) {
          return {
            ...c,
            homeroomTeacher: payload.classInfo.homeroomTeacher || c.homeroomTeacher,
            teacherPhone: payload.classInfo.teacherPhone !== undefined ? payload.classInfo.teacherPhone : c.teacherPhone,
            teacherEmail: payload.classInfo.teacherEmail !== undefined ? payload.classInfo.teacherEmail : c.teacherEmail,
            room: payload.classInfo.room || c.room,
            slogan: payload.classInfo.slogan || c.slogan,
            teacherUpdatedAt: payload.classInfo.teacherUpdatedAt || c.teacherUpdatedAt,
          };
        }
        return c;
      });
    }

    // Smart merge gradebookMap (per table & student updatedAt timestamp)
    const mergedGradebookMap: Record<string, any[]> = {
      ...(currentState.gradebookMap && typeof currentState.gradebookMap === "object" ? currentState.gradebookMap : {}),
    };
    if (payload.gradebookMap && typeof payload.gradebookMap === "object") {
      Object.entries(payload.gradebookMap).forEach(([key, incomingScores]) => {
        if (!key.startsWith("thpt_gradebook_v1_") || !Array.isArray(incomingScores)) return;
        const existingScores = Array.isArray(mergedGradebookMap[key]) ? mergedGradebookMap[key] : [];
        if (existingScores.length === 0) {
          mergedGradebookMap[key] = incomingScores;
          return;
        }
        const scoreMap = new Map<string, any>();
        existingScores.forEach((s: any) => {
          const idKey = s?.studentId || s?.studentCode || s?.id;
          if (idKey) scoreMap.set(String(idKey), s);
        });
        incomingScores.forEach((s: any) => {
          const idKey = s?.studentId || s?.studentCode || s?.id;
          if (!idKey) return;
          const ex = scoreMap.get(String(idKey));
          if (!ex) {
            scoreMap.set(String(idKey), s);
            return;
          }
          const inTime = s?.updatedAt ? new Date(s.updatedAt).getTime() : 0;
          const exTime = ex?.updatedAt ? new Date(ex.updatedAt).getTime() : 0;
          if (inTime >= exTime) {
            scoreMap.set(String(idKey), s);
          }
        });
        mergedGradebookMap[key] = Array.from(scoreMap.values());
      });
    }

    // Smart merge reportRemarksMap (weekly & monthly remarks)
    const mergedRemarksMap: Record<string, any> = {
      ...(currentState.reportRemarksMap && typeof currentState.reportRemarksMap === "object" ? currentState.reportRemarksMap : {}),
    };
    if (payload.reportRemarksMap && typeof payload.reportRemarksMap === "object") {
      Object.entries(payload.reportRemarksMap).forEach(([key, val]) => {
        if (val !== undefined) {
          mergedRemarksMap[key] = val;
        }
      });
    }

    const updatedState = {
      ...currentState,
      ...payload,
      gradebookMap: mergedGradebookMap,
      reportRemarksMap: mergedRemarksMap,
      syncedAt: now,
      lastUpdated: now,
      serverTimestamp: Date.now(),
    };

    recalibrateServerScoresAndDeduplicate(updatedState);

    const saved = writeServerSyncState(updatedState);
    if (!saved) {
      return res.status(500).json({ success: false, message: "Lỗi ghi dữ liệu lên máy chủ" });
    }

    broadcastSyncEvent({
      type: "STATE_CHANGED",
      state: updatedState,
      timestamp: updatedState.serverTimestamp,
    });

    console.log(`[Cloud Sync] Dữ liệu trường đã đồng bộ thành công lúc ${now}`);
    return res.json({
      success: true,
      syncedAt: now,
      serverTimestamp: updatedState.serverTimestamp,
      message: "Đồng bộ lên máy chủ thành công! Mọi thiết bị khác có thể tải dữ liệu mới nhất.",
    });
  });

  // API xóa vĩnh viễn lớp học trên máy chủ (BGH / Admin)
  app.post("/api/sync/delete-class", (req, res) => {
    try {
      const { classId, className, deletedBy } = req.body;
      if (!classId && !className) {
        return res.status(400).json({ success: false, message: "Thiếu mã định danh hoặc tên lớp cần xóa" });
      }

      let state = readServerSyncState() || {};
      const now = new Date().toISOString();
      const cleanId = classId ? String(classId).trim().toLowerCase() : '';
      const cleanName = className ? String(className).trim().toLowerCase() : '';

      // Strictly protect 11A2 of Thầy Võ Văn Triết
      if (cleanId === 'cls-11a2' || cleanName === '11a2') {
        return res.status(400).json({ success: false, message: "Lớp 11A2 của GVCN Võ Văn Triết được bảo vệ cố định, không thể xóa." });
      }

      // Lọc targetClass
      const allClasses = Array.isArray(state.allClasses) ? state.allClasses : [];
      const targetClass = allClasses.find((c: any) => 
        (cleanId && String(c?.id || '').trim().toLowerCase() === cleanId) ||
        (cleanName && String(c?.name || '').trim().toLowerCase() === cleanName)
      );

      const targetId = targetClass?.id ? String(targetClass.id).trim().toLowerCase() : cleanId;
      const targetName = targetClass?.name ? String(targetClass.name).trim().toLowerCase() : cleanName;

      // Ghi nhận tombstone deletedClassIds
      const deletedClassIds: string[] = Array.isArray(state.deletedClassIds) ? state.deletedClassIds : [];
      if (classId && !deletedClassIds.includes(classId)) {
        deletedClassIds.push(classId);
      }
      if (className && !deletedClassIds.includes(className)) {
        deletedClassIds.push(className);
      }
      if (targetId && !deletedClassIds.includes(targetId)) {
        deletedClassIds.push(targetId);
      }
      if (targetName && !deletedClassIds.includes(targetName)) {
        deletedClassIds.push(targetName);
      }
      state.deletedClassIds = deletedClassIds;

      // Xóa triệt để khỏi state.allClasses
      state.allClasses = allClasses.filter((c: any) => {
        const cId = String(c?.id || '').trim().toLowerCase();
        const cName = String(c?.name || '').trim().toLowerCase();
        if (targetId && cId === targetId) return false;
        if (targetName && cName === targetName) return false;
        if (cleanId && cId === cleanId) return false;
        if (cleanName && cName === cleanName) return false;
        return true;
      });

      // Dọn dẹp tài khoản của lớp bị xóa
      if (Array.isArray(state.accounts)) {
        state.accounts = state.accounts.filter((a: any) => {
          if (a.role === 'ADMIN' || a.role === 'BGH' || a.role === 'BCH') return true;
          if (a.classId === 'cls-11a2' || a.className === '11A2') return true;
          const aClassId = String(a?.classId || '').trim().toLowerCase();
          const aClassName = String(a?.className || '').trim().toLowerCase();
          if (targetId && aClassId === targetId) return false;
          if (targetName && aClassName === targetName) return false;
          if (cleanId && aClassId === cleanId) return false;
          if (cleanName && aClassName === cleanName) return false;
          return true;
        });
      }

      // Dọn dẹp giáo viên được phân công lớp này
      if (Array.isArray(state.teachers)) {
        state.teachers = state.teachers.filter((t: any) => {
          if (String(t.fullName || '').includes('Triết') || t.assignedClassId === 'cls-11a2') return true;
          const tClassId = String(t?.assignedClassId || t?.classId || '').trim().toLowerCase();
          const tClassName = String(t?.assignedClassName || t?.className || '').trim().toLowerCase();
          if (targetId && tClassId === targetId) return false;
          if (targetName && tClassName === targetName) return false;
          if (cleanId && tClassId === cleanId) return false;
          if (cleanName && tClassName === cleanName) return false;
          return true;
        });
      }

      // Dọn dẹp học sinh của lớp này (bảo vệ 11A2)
      if (Array.isArray(state.students)) {
        state.students = state.students.filter((s: any) => {
          if (s.classId === 'cls-11a2' || (!s.classId && String(s.id).startsWith('hs-'))) return true;
          const sClassId = String(s?.classId || '').trim().toLowerCase();
          if (targetId && sClassId === targetId) return false;
          if (cleanId && sClassId === cleanId) return false;
          return true;
        });
      }

      // Nếu lớp đang chọn quản trị bị xóa, tự động chuyển về 11A2 hoặc lớp đầu tiên
      if (state.classInfo) {
        const activeId = String(state.classInfo.id || '').trim().toLowerCase();
        const activeName = String(state.classInfo.name || '').trim().toLowerCase();
        if ((targetId && activeId === targetId) || (targetName && activeName === targetName) ||
            (cleanId && activeId === cleanId) || (cleanName && activeName === cleanName)) {
          const fallback = state.allClasses.find((c: any) => c.id === 'cls-11a2') || state.allClasses[0];
          if (fallback) {
            state.classInfo = fallback;
          }
        }
      }

      // Thêm audit log
      const auditLogs = Array.isArray(state.auditLogs) ? state.auditLogs : [];
      auditLogs.unshift({
        id: `audit-${Date.now()}`,
        action: "BGH Xóa/Giải thể lớp",
        details: `${deletedBy || "Admin"} đã xóa vĩnh viễn lớp ${targetClass?.name || className || classId} (GVCN: ${targetClass?.homeroomTeacher || "Chưa rõ"})`,
        userId: "admin",
        userName: deletedBy || "Quản trị viên (BGH)",
        role: "BGH",
        timestamp: new Date().toLocaleString("vi-VN"),
      });
      state.auditLogs = auditLogs.slice(0, 100);
      state.lastUpdated = now;
      state.serverTimestamp = Date.now();

      const saved = writeServerSyncState(state);
      if (!saved) {
        return res.status(500).json({ success: false, message: "Lỗi ghi dữ liệu xóa lớp lên máy chủ" });
      }

      // Phát sự kiện SSE để tất cả thiết bị đồng bộ xóa ngay lập tức
      broadcastSyncEvent({
        type: "class_deleted",
        classId: targetClass?.id || classId,
        className: targetClass?.name || className,
        deletedBy: deletedBy || "Admin",
        state: {
          allClasses: state.allClasses,
          classInfo: state.classInfo,
          accounts: state.accounts,
          teachers: state.teachers,
          deletedClassIds: state.deletedClassIds,
        },
      });

      console.log(`[Cloud Sync] Đã xóa vĩnh viễn lớp ${targetClass?.name || classId} bởi ${deletedBy || 'Admin'}`);
      return res.json({
        success: true,
        message: `Đã xóa thành công lớp ${targetClass?.name || className || classId}`,
        remainingClasses: state.allClasses,
        classInfo: state.classInfo,
        state,
      });
    } catch (err: any) {
      console.error("[Cloud Sync] Lỗi khi xóa lớp:", err);
      return res.status(500).json({ success: false, message: err?.message || "Lỗi máy chủ khi xóa lớp" });
    }
  });

  // API tự động dọn dẹp lớp trùng lặp (trùng tên hoặc trùng GVCN)
  app.post("/api/sync/deduplicate-classes", (req, res) => {
    try {
      const { operator } = req.body;
      let state = readServerSyncState() || {};
      const allClasses = Array.isArray(state.allClasses) ? state.allClasses : [];
      const deletedClassIds: string[] = Array.isArray(state.deletedClassIds) ? state.deletedClassIds : [];

      // Nhóm theo tên lớp hoặc GVCN
      const keptClasses: any[] = [];
      const removedIds: string[] = [];

      for (const cls of allClasses) {
        const clsId = String(cls.id || '').trim().toLowerCase();
        // Kiểm tra xem đã có lớp tương tự được giữ chưa
        const duplicateIdx = keptClasses.findIndex((existing) => {
          const sameName = String(existing.name || '').trim().toLowerCase() === String(cls.name || '').trim().toLowerCase();
          const sameTeacher = existing.homeroomTeacher && cls.homeroomTeacher &&
            String(existing.homeroomTeacher).trim().toLowerCase() === String(cls.homeroomTeacher).trim().toLowerCase();
          return sameName || sameTeacher;
        });

        if (duplicateIdx >= 0) {
          const existing = keptClasses[duplicateIdx];
          // Ưu tiên giữ lớp có nhiều học sinh hơn hoặc có ID chính thống (cls-11a2)
          const existingStudents = Number(existing.totalStudents) || 0;
          const currentStudents = Number(cls.totalStudents) || 0;

          if (existing.id === 'cls-11a2') {
            removedIds.push(cls.id);
            if (!deletedClassIds.includes(cls.id)) deletedClassIds.push(cls.id);
          } else if (cls.id === 'cls-11a2' || currentStudents > existingStudents) {
            removedIds.push(existing.id);
            if (!deletedClassIds.includes(existing.id)) deletedClassIds.push(existing.id);
            keptClasses[duplicateIdx] = cls;
          } else {
            removedIds.push(cls.id);
            if (!deletedClassIds.includes(cls.id)) deletedClassIds.push(cls.id);
          }
        } else {
          keptClasses.push(cls);
        }
      }

      state.allClasses = keptClasses;
      state.deletedClassIds = deletedClassIds;
      state.lastUpdated = new Date().toISOString();
      state.serverTimestamp = Date.now();

      const saved = writeServerSyncState(state);
      if (!saved) {
        return res.status(500).json({ success: false, message: "Lỗi ghi dữ liệu dọn dẹp lớp lên máy chủ" });
      }

      return res.json({
        success: true,
        message: `Đã dọn dẹp xong ${removedIds.length} lớp trùng lặp`,
        removedIds,
        remainingClasses: keptClasses,
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, message: err?.message || "Lỗi máy chủ khi dọn dẹp lớp" });
    }
  });

  // API thêm GVCN và phân công lớp trực tiếp trên server
  app.post("/api/sync/add-teacher", (req, res) => {
    const { teacher, account, newClass } = req.body;
    if (!teacher || !teacher.fullName) {
      return res.status(400).json({ success: false, message: "Thiếu thông tin giáo viên chủ nhiệm" });
    }

    let state = readServerSyncState() || {};
    const now = new Date().toISOString();

    // 1. Add/Update teacher
    const teachers = Array.isArray(state.teachers) ? state.teachers : [];
    const teacherIndex = teachers.findIndex((t: any) => t.id === teacher.id || t.teacherCode === teacher.teacherCode);
    if (teacherIndex >= 0) {
      teachers[teacherIndex] = { ...teachers[teacherIndex], ...teacher };
    } else {
      teachers.push(teacher);
    }
    state.teachers = teachers;

    // 2. Add class if provided
    if (newClass) {
      const allClasses = Array.isArray(state.allClasses) ? state.allClasses : [];
      const classIdx = allClasses.findIndex((c: any) => c.id === newClass.id || c.name === newClass.name);
      if (classIdx >= 0) {
        allClasses[classIdx] = { ...allClasses[classIdx], ...newClass };
      } else {
        allClasses.push(newClass);
      }
      state.allClasses = allClasses;
    }

    // 3. Add account
    if (account) {
      const accounts = Array.isArray(state.accounts) ? state.accounts : [];
      const accIdx = accounts.findIndex((a: any) => a.username === account.username || a.id === account.id);
      if (accIdx >= 0) {
        accounts[accIdx] = { ...accounts[accIdx], ...account };
      } else {
        accounts.push(account);
      }
      state.accounts = accounts;
    }

    state.syncedAt = now;
    state.lastUpdated = now;
    writeServerSyncState(state);

    return res.json({
      success: true,
      message: `Đã thêm GVCN ${teacher.fullName} và đồng bộ lên toàn hệ thống.`,
      teacher,
      syncedAt: now,
    });
  });

  // API dành cho Admin/BGH cập nhật toàn diện thông tin GVCN
  app.post("/api/sync/admin-update-gvcn", (req, res) => {
    try {
      const {
        accountId,
        oldUsername,
        teacherId,
        classId,
        className,
        fullName,
        username,
        password,
        phoneNumber,
        email,
        subject,
        gender,
        room,
        slogan,
        status,
        updatedBy,
      } = req.body || {};

      if (!fullName || typeof fullName !== "string" || !fullName.trim()) {
        return res.status(400).json({ success: false, message: "Họ và tên GVCN không được để trống" });
      }

      let state = readServerSyncState() || {};
      const now = new Date().toISOString();
      const cleanFullName = fullName.trim();
      const cleanUsername = username ? String(username).trim().toLowerCase() : undefined;
      const cleanOldUsername = oldUsername ? String(oldUsername).trim().toLowerCase() : undefined;
      const cleanPassword = password ? String(password).trim() : undefined;
      const operator = updatedBy || "Admin (Quản trị viên)";

      // 1. Cập nhật state.allClasses
      if (Array.isArray(state.allClasses)) {
        state.allClasses = state.allClasses.map((c: any) => {
          if (classId && c.id === classId) {
            return {
              ...c,
              homeroomTeacher: cleanFullName,
              teacherPhone: phoneNumber !== undefined ? phoneNumber : c.teacherPhone,
              teacherEmail: email !== undefined ? email : c.teacherEmail,
              room: room !== undefined && room !== "" ? room : c.room,
              slogan: slogan !== undefined && slogan !== "" ? slogan : c.slogan,
            };
          }
          return c;
        });
      }

      // 2. Cập nhật state.classInfo nếu lớp được cập nhật trùng khớp
      if (state.classInfo && (classId && state.classInfo.id === classId)) {
        state.classInfo = {
          ...state.classInfo,
          homeroomTeacher: cleanFullName,
          teacherPhone: phoneNumber !== undefined ? phoneNumber : state.classInfo.teacherPhone,
          teacherEmail: email !== undefined ? email : state.classInfo.teacherEmail,
          room: room !== undefined && room !== "" ? room : state.classInfo.room,
          slogan: slogan !== undefined && slogan !== "" ? slogan : state.classInfo.slogan,
        };
      }

      // 3. Cập nhật & deduplicate state.teachers
      if (!Array.isArray(state.teachers)) state.teachers = [];
      let teacherFound = false;
      state.teachers = state.teachers.map((t: any) => {
        const isMatch =
          (teacherId && (t.id === teacherId || t.teacherCode === teacherId)) ||
          (classId && (t.classId === classId || t.assignedClassId === classId)) ||
          (cleanOldUsername && (t.username || "").toLowerCase() === cleanOldUsername) ||
          (cleanUsername && (t.username || "").toLowerCase() === cleanUsername) ||
          (t.id === accountId);

        if (isMatch) {
          teacherFound = true;
          return {
            ...t,
            fullName: cleanFullName,
            phoneNumber: phoneNumber !== undefined ? phoneNumber : t.phoneNumber,
            email: email !== undefined ? email : t.email,
            subject: subject || t.subject || "Chủ nhiệm lớp",
            gender: gender || t.gender || "Nam",
            status: status || t.status || "Đang công tác",
            classId: classId || t.classId,
            assignedClassId: classId || t.assignedClassId,
            className: className || t.className,
            assignedClassName: className || t.assignedClassName,
            username: cleanUsername || t.username,
            password: cleanPassword || t.password,
            lastUpdated: now,
          };
        }
        return t;
      });

      if (!teacherFound) {
        state.teachers.push({
          id: teacherId || (classId ? `tch-${classId}` : `tch-${Date.now()}`),
          teacherCode: className ? `GV${className.replace(/\s+/g, '')}` : `GV${Date.now()}`,
          fullName: cleanFullName,
          phoneNumber: phoneNumber || "",
          email: email || "",
          subject: subject || "Chủ nhiệm lớp",
          gender: gender || "Nam",
          status: status || "Đang công tác",
          classId,
          assignedClassId: classId,
          className,
          assignedClassName: className,
          username: cleanUsername || (className ? `12${className.replace(/\s+/g, '')}` : `gv_${Date.now()}`),
          password: cleanPassword || "123456",
          academicYear: "2026 - 2027",
          appointedAt: now.substring(0, 10),
          lastUpdated: now,
        });
      }

      // Deduplicate teachers: ensure only 1 teacher record per class
      const uniqueTeachers: any[] = [];
      const seenTeacherClasses = new Set<string>();
      for (const t of state.teachers) {
        const cKey = String(t.assignedClassId || t.classId || t.id || '').trim().toLowerCase();
        if (cKey && !seenTeacherClasses.has(cKey)) {
          seenTeacherClasses.add(cKey);
          uniqueTeachers.push(t);
        } else if (!cKey) {
          uniqueTeachers.push(t);
        }
      }
      state.teachers = uniqueTeachers;

      // 4. Cập nhật & deduplicate state.accounts
      if (!Array.isArray(state.accounts)) state.accounts = [];

      // Filter out old username duplicate if username was changed
      if (cleanOldUsername && cleanUsername && cleanOldUsername !== cleanUsername) {
        state.accounts = state.accounts.filter(
          (a: any) => (a.username || "").toLowerCase() !== cleanOldUsername
        );
      }

      let accountFound = false;
      state.accounts = state.accounts.map((a: any) => {
        const isMatch =
          (accountId && a.id === accountId) ||
          (cleanOldUsername && (a.username || "").toLowerCase() === cleanOldUsername) ||
          (cleanUsername && (a.username || "").toLowerCase() === cleanUsername) ||
          (teacherId && a.teacherId === teacherId) ||
          (classId && a.classId === classId && a.role === "GVCN");

        if (isMatch) {
          accountFound = true;
          return {
            ...a,
            fullName: cleanFullName,
            username: cleanUsername || a.username,
            password: cleanPassword || a.password,
            phoneNumber: phoneNumber !== undefined ? phoneNumber : a.phoneNumber,
            email: email !== undefined ? email : a.email,
            classId: classId || a.classId,
            className: className || a.className,
            lastUpdated: now.substring(0, 10),
            updatedBy: operator,
          };
        }
        return a;
      });

      if (!accountFound) {
        state.accounts.push({
          id: accountId || (classId ? `acc-gvcn-${classId}` : `acc-gvcn-${Date.now()}`),
          username: cleanUsername || (className ? `12${className.replace(/\s+/g, '')}` : `gv_${Date.now()}`),
          password: cleanPassword || "123456",
          role: "GVCN",
          fullName: cleanFullName,
          classId,
          className,
          phoneNumber,
          email,
          isActive: true,
          lastUpdated: now.substring(0, 10),
          updatedBy: operator,
        });
      }

      // Deduplicate GVCN accounts: ensure only 1 GVCN account per class and unique username
      const uniqueAccounts: any[] = [];
      const seenGvcnClasses = new Set<string>();
      const seenUsernames = new Set<string>();
      for (const a of state.accounts) {
        const u = String(a.username || '').toLowerCase().trim();
        if (a.role === "GVCN") {
          const cId = String(a.classId || a.className || '').toLowerCase().trim();
          if (cId && seenGvcnClasses.has(cId)) continue;
          if (u && seenUsernames.has(u)) continue;
          if (cId) seenGvcnClasses.add(cId);
          if (u) seenUsernames.add(u);
          uniqueAccounts.push(a);
        } else {
          if (u && seenUsernames.has(u)) continue;
          if (u) seenUsernames.add(u);
          uniqueAccounts.push(a);
        }
      }
      state.accounts = uniqueAccounts;

      // 5. Thêm audit log
      if (!Array.isArray(state.auditLogs)) state.auditLogs = [];
      state.auditLogs.unshift({
        id: `audit-${Date.now()}`,
        action: "Admin cập nhật thông tin GVCN",
        details: `${operator} đã cập nhật thông tin GVCN ${cleanFullName} (Lớp: ${className || classId || "N/A"}, SĐT: ${phoneNumber || "N/A"})`,
        timestamp: now,
        performedBy: operator,
        role: "ADMIN",
      });

      state.syncedAt = now;
      state.lastUpdated = now;
      state.serverTimestamp = Date.now();
      writeServerSyncState(state);

      console.log(`[Admin Update GVCN] ${operator} cập nhật thành công GVCN ${cleanFullName} lúc ${now}`);
      return res.json({
        success: true,
        message: `Đã cập nhật thành công thông tin GVCN ${cleanFullName} và lưu vĩnh viễn trên máy chủ!`,
        syncedAt: now,
      });
    } catch (err: any) {
      console.error("[Admin Update GVCN] Error:", err);
      return res.status(500).json({ success: false, message: err.message || "Lỗi máy chủ" });
    }
  });

  // API cho GVCN tự cập nhật thông tin cá nhân và lưu trực tiếp lên máy chủ
  app.post("/api/sync/update-teacher-profile", (req, res) => {
    const {
      teacherId,
      classId,
      className,
      fullName,
      phoneNumber,
      email,
      subject,
      gender,
      room,
      slogan,
      notes,
      password,
    } = req.body || {};

    if (!fullName || typeof fullName !== "string" || !fullName.trim()) {
      return res.status(400).json({ success: false, message: "Họ và tên GVCN không được để trống" });
    }

    const cleanFullName = fullName.trim();
    let state = readServerSyncState() || {};
    const now = new Date().toISOString();

    // 1. Cập nhật trong danh sách giáo viên (state.teachers)
    const teachers = Array.isArray(state.teachers) ? state.teachers : [];
    let teacherUpdated = false;
    for (let i = 0; i < teachers.length; i++) {
      const t = teachers[i];
      const matchId = teacherId && (t.id === teacherId || t.teacherCode === teacherId);
      const matchClass =
        (classId && (t.classId === classId || t.assignedClassId === classId)) ||
        (className && (t.className === className || t.assignedClassName === className));
      const matchName = cleanFullName.toLowerCase() === (t.fullName || "").toLowerCase().trim();

      if (matchId || matchClass || matchName) {
        teachers[i] = {
          ...t,
          fullName: cleanFullName,
          phoneNumber: phoneNumber !== undefined ? phoneNumber : t.phoneNumber,
          email: email !== undefined ? email : t.email,
          subject: subject !== undefined ? subject : t.subject,
          gender: gender !== undefined ? gender : t.gender,
          notes: notes !== undefined ? notes : t.notes,
          password: password ? password : t.password,
          lastUpdated: now,
        };
        teacherUpdated = true;
        break;
      }
    }

    if (!teacherUpdated) {
      teachers.push({
        id: teacherId || `gv-${Date.now()}`,
        fullName: cleanFullName,
        phoneNumber: phoneNumber || "",
        email: email || "",
        subject: subject || "Giáo viên chủ nhiệm",
        gender: gender || "Nam",
        classId: classId || "",
        className: className || "",
        notes: notes || "",
        status: "Đang công tác",
        lastUpdated: now,
      });
    }
    state.teachers = teachers;

    // 2. Cập nhật trong danh sách lớp học (state.allClasses)
    if (Array.isArray(state.allClasses)) {
      state.allClasses = state.allClasses.map((c: any) => {
        const isMatch = (classId && c.id === classId) || (className && c.name === className);
        if (isMatch) {
          return {
            ...c,
            homeroomTeacher: cleanFullName,
            teacherPhone: phoneNumber !== undefined && phoneNumber !== "" ? phoneNumber : c.teacherPhone,
            teacherEmail: email !== undefined && email !== "" ? email : c.teacherEmail,
            room: room !== undefined && room !== "" ? room : c.room,
            slogan: slogan !== undefined && slogan !== "" ? slogan : c.slogan,
            teacherUpdatedAt: now,
            updatedAt: now,
          };
        }
        return c;
      });
    }

    // 3. Cập nhật classInfo chính (nếu có trong state)
    if (state.classInfo) {
      const isMatch =
        !classId || state.classInfo.id === classId || (className && state.classInfo.name === className);
      if (isMatch) {
        state.classInfo = {
          ...state.classInfo,
          homeroomTeacher: cleanFullName,
          teacherPhone: phoneNumber !== undefined && phoneNumber !== "" ? phoneNumber : state.classInfo.teacherPhone,
          teacherEmail: email !== undefined && email !== "" ? email : state.classInfo.teacherEmail,
          room: room !== undefined && room !== "" ? room : state.classInfo.room,
          slogan: slogan !== undefined && slogan !== "" ? slogan : state.classInfo.slogan,
          teacherUpdatedAt: now,
          updatedAt: now,
        };
      }
    }

    // 4. Cập nhật tài khoản đăng nhập của GVCN (state.accounts)
    if (Array.isArray(state.accounts)) {
      state.accounts = state.accounts.map((a: any) => {
        const isMatch =
          (teacherId && a.teacherId === teacherId) ||
          (classId && a.classId === classId && a.role === "GVCN") ||
          (className && a.className === className && a.role === "GVCN") ||
          (a.role === "GVCN" && (a.fullName || "").toLowerCase() === cleanFullName.toLowerCase());
        if (isMatch) {
          return {
            ...a,
            fullName: cleanFullName,
            phoneNumber: phoneNumber !== undefined && phoneNumber !== "" ? phoneNumber : a.phoneNumber,
            email: email !== undefined && email !== "" ? email : a.email,
            password: password ? password : a.password,
            lastUpdated: now,
            updatedBy: `GVCN ${cleanFullName}`,
          };
        }
        return a;
      });
    }

    // 5. Thêm nhật ký kiểm toán (state.auditLogs)
    if (!Array.isArray(state.auditLogs)) {
      state.auditLogs = [];
    }
    state.auditLogs.unshift({
      id: `audit-${Date.now()}`,
      action: "GVCN tự cập nhật thông tin cá nhân",
      details: `GVCN ${cleanFullName} đã cập nhật thông tin cá nhân (SĐT: ${phoneNumber || "N/A"}, Môn: ${subject || "N/A"}) và lưu trên máy chủ`,
      timestamp: now,
      performedBy: cleanFullName,
      role: "GVCN",
    });

    state.syncedAt = now;
    state.lastUpdated = now;
    state.serverTimestamp = Date.now();
    writeServerSyncState(state);

    // Broadcast changes to all connected SSE clients immediately
    broadcastSyncEvent({
      type: "STATE_CHANGED",
      state,
    });

    console.log(`[GVCN Profile] Cập nhật thông tin GVCN ${cleanFullName} thành công lúc ${now}`);
    return res.json({
      success: true,
      message: `Đã cập nhật thông tin GVCN ${cleanFullName} và lưu vĩnh viễn trên máy chủ.`,
      syncedAt: now,
    });
  });

  // Dedicated endpoint: Đổi mật khẩu tài khoản trực tiếp trên máy chủ đám mây
  app.post("/api/sync/update-account-password", (req, res) => {
    try {
      const { accountId, username, studentId, studentCode, newPassword, updatedBy, role, classId } = req.body || {};
      if (!newPassword || (!accountId && !username && !studentId && !studentCode)) {
        return res.status(400).json({ success: false, message: "Thiếu thông tin tài khoản hoặc mật khẩu mới" });
      }

      let state = readServerSyncState() || {};
      const now = new Date().toISOString();
      const cleanPass = String(newPassword).trim();
      const cleanUser = String(username || "").toLowerCase().trim();
      const cleanId = String(accountId || "").trim();
      const cleanStId = String(studentId || "").trim();
      const cleanStCode = String(studentCode || "").toLowerCase().trim();
      const strippedId = cleanId.replace(/^acc-hs-/, "").replace(/^acc-gvcn-/, "").replace(/^acc-/, "");

      let accountUpdated = false;
      let targetAccount: any = null;

      if (!Array.isArray(state.accounts)) {
        state.accounts = [];
      }

      state.accounts = state.accounts.map((a: any) => {
        const aId = String(a.id || "").trim();
        const aUser = String(a.username || "").toLowerCase().trim();
        const aStId = String(a.studentId || "").trim();
        const aStCode = String(a.studentCode || "").toLowerCase().trim();
        const aStripped = aId.replace(/^acc-hs-/, "").replace(/^acc-gvcn-/, "").replace(/^acc-/, "");

        const isAdminMatch =
          (cleanUser === "admin" && (aUser === "admin" || a.role === "ADMIN")) ||
          (cleanId === "acc-admin" && (aId === "acc-admin" || a.role === "ADMIN"));

        const isMatch =
          isAdminMatch ||
          (cleanId && aId === cleanId) ||
          (cleanUser && aUser === cleanUser) ||
          (cleanStId && aStId === cleanStId) ||
          (cleanStCode && (aStCode === cleanStCode || aUser === cleanStCode)) ||
          (cleanUser && aStCode === cleanUser) ||
          (cleanId && (aStId === cleanId || aStCode === cleanId.toLowerCase())) ||
          (strippedId && (aStId === strippedId || aStripped === strippedId || aStCode === strippedId.toLowerCase()));

        if (isMatch) {
          accountUpdated = true;
          targetAccount = {
            ...a,
            password: cleanPass,
            fullName: req.body?.fullName !== undefined ? String(req.body.fullName).trim() : a.fullName,
            phoneNumber: req.body?.phoneNumber !== undefined ? String(req.body.phoneNumber).trim() : a.phoneNumber,
            email: req.body?.email !== undefined ? String(req.body.email).trim() : a.email,
            lastUpdated: now,
            updatedBy: updatedBy || (isAdminMatch ? "Admin (Quản trị viên)" : "GVCN (Võ Văn Triết)"),
          };
          return targetAccount;
        }
        return a;
      });

      // Nếu tài khoản chưa có trong state.accounts, tìm trong state.students để tạo tài khoản mới
      if (!accountUpdated) {
        let matchedStudent: any = null;
        if (Array.isArray(state.students)) {
          matchedStudent = state.students.find((s: any) => {
            const sId = String(s.id || "").trim();
            const sCode = String(s.studentCode || "").toLowerCase().trim();
            return (
              (cleanStId && sId === cleanStId) ||
              (cleanStCode && sCode === cleanStCode) ||
              (cleanId && (sId === cleanId || sCode === cleanId.toLowerCase())) ||
              (cleanUser && sCode === cleanUser) ||
              (strippedId && (sId === strippedId || sCode === strippedId.toLowerCase()))
            );
          });
        }

        if (matchedStudent) {
          targetAccount = {
            id: `acc-hs-${matchedStudent.id}`,
            username: matchedStudent.studentCode,
            password: cleanPass,
            fullName: matchedStudent.fullName,
            role: matchedStudent.officerRole ? "CANBOLOP" : "HOCSINH",
            officerRole: matchedStudent.officerRole,
            studentId: matchedStudent.id,
            studentCode: matchedStudent.studentCode,
            classId: matchedStudent.classId || classId || "cls-11a2",
            className: "11A2",
            lastUpdated: now.substring(0, 10),
            updatedBy: updatedBy || "GVCN Võ Văn Triết",
          };
          state.accounts.push(targetAccount);
          accountUpdated = true;
        } else {
          // Tạo tài khoản độc lập với mã cung cấp
          targetAccount = {
            id: cleanId || `acc-${Date.now()}`,
            username: cleanUser || cleanStCode || cleanId,
            password: cleanPass,
            fullName: cleanUser || cleanStCode || cleanId,
            role: (role as any) || "HOCSINH",
            studentId: cleanStId || strippedId,
            studentCode: cleanStCode || cleanUser,
            classId: classId || "cls-11a2",
            lastUpdated: now.substring(0, 10),
            updatedBy: updatedBy || "GVCN Võ Văn Triết",
          };
          state.accounts.push(targetAccount);
          accountUpdated = true;
        }
      }

      // Nếu là tài khoản GVCN, đồng bộ mật khẩu cả trong danh sách teachers
      if (targetAccount && (targetAccount.role === "GVCN" || targetAccount.teacherId)) {
        if (Array.isArray(state.teachers)) {
          state.teachers = state.teachers.map((t: any) => {
            const matchId = targetAccount.teacherId && (t.id === targetAccount.teacherId || t.teacherCode === targetAccount.teacherId);
            const matchClass = targetAccount.classId && (t.classId === targetAccount.classId || t.assignedClassId === targetAccount.classId);
            const matchName = targetAccount.fullName && (t.fullName || "").toLowerCase().trim() === (targetAccount.fullName || "").toLowerCase().trim();

            if (matchId || matchClass || matchName) {
              return {
                ...t,
                password: cleanPass,
                lastUpdated: now,
              };
            }
            return t;
          });
        }
      }

      // Thêm audit log
      if (!Array.isArray(state.auditLogs)) {
        state.auditLogs = [];
      }
      state.auditLogs.unshift({
        id: `audit-pass-${Date.now()}`,
        action: "Đổi mật khẩu tài khoản",
        details: `Cấp/Đổi mật khẩu cho tài khoản "${targetAccount?.username || username || accountId}" (${targetAccount?.fullName || "Hệ thống"} - ${targetAccount?.role || "USER"}) thành công`,
        timestamp: now,
        performedBy: updatedBy || "Admin (Quản trị viên)",
        role: "ADMIN",
      });

      state.syncedAt = now;
      state.lastUpdated = now;
      state.serverTimestamp = Date.now();
      const saved = writeServerSyncState(state);

      if (!saved) {
        return res.status(500).json({ success: false, message: "Lỗi ghi dữ liệu lên máy chủ" });
      }

      console.log(`[Account Password] Đã đổi mật khẩu cho tài khoản "${targetAccount?.username || username}" thành công lúc ${now}`);
      return res.json({
        success: true,
        message: `Đã cập nhật mật khẩu cho tài khoản "${targetAccount?.username || username}" thành công và lưu trên máy chủ!`,
        syncedAt: now,
      });
    } catch (err: any) {
      console.error("Lỗi khi đổi mật khẩu:", err);
      return res.status(500).json({ success: false, message: "Lỗi máy chủ: " + err.message });
    }
  });

  // Dedicated endpoint: Quản lý danh sách Giáo viên bộ môn (GVBM) của từng lớp
  app.post("/api/sync/class-subject-teachers", (req, res) => {
    try {
      const { classSubjectTeachers, classId, updatedBy } = req.body || {};
      if (!Array.isArray(classSubjectTeachers)) {
        return res.status(400).json({ success: false, message: "Danh sách giáo viên bộ môn không hợp lệ" });
      }

      let state = readServerSyncState() || {};
      const now = new Date().toISOString();

      if (classId) {
        // Replace only for this classId, keep other classes
        const existing = Array.isArray(state.classSubjectTeachers) ? state.classSubjectTeachers : [];
        const filtered = existing.filter((item: any) => item.classId !== classId);
        state.classSubjectTeachers = [...filtered, ...classSubjectTeachers];
      } else {
        // Replace full list
        state.classSubjectTeachers = classSubjectTeachers;
      }

      // Add audit log
      if (!Array.isArray(state.auditLogs)) {
        state.auditLogs = [];
      }
      state.auditLogs.unshift({
        id: `audit-gvbm-${Date.now()}`,
        action: "Cập nhật phân công GVBM",
        details: `${updatedBy || "Ban Giám Hiệu"} đã cập nhật danh sách giáo viên bộ môn ${classId ? `cho lớp ${classId}` : "toàn trường"} (${classSubjectTeachers.length} phân công)`,
        timestamp: now,
        performedBy: updatedBy || "BGH / Admin",
        role: "ADMIN",
      });

      state.syncedAt = now;
      state.lastUpdated = now;
      state.serverTimestamp = Date.now();
      const saved = writeServerSyncState(state);

      if (!saved) {
        return res.status(500).json({ success: false, message: "Lỗi ghi dữ liệu lên máy chủ" });
      }

      broadcastSyncEvent({
        type: "STATE_CHANGED",
        state,
      });

      console.log(`[Class Subject Teachers] Đã lưu danh sách GVBM thành công (${state.classSubjectTeachers.length} bản ghi) lúc ${now}`);
      return res.json({
        success: true,
        message: "Đã cập nhật danh sách giáo viên bộ môn thành công trên máy chủ!",
        count: state.classSubjectTeachers.length,
        syncedAt: now,
      });
    } catch (err: any) {
      console.error("Lỗi khi lưu danh sách GVBM:", err);
      return res.status(500).json({ success: false, message: "Lỗi máy chủ: " + err.message });
    }
  });

  // =========================================================================
  // SERVER-SIDE GEMINI AI: SCAN IMAGE / PARSE PASTED LIST OF VIOLATIONS & ACHIEVEMENTS
  // =========================================================================
  app.post("/api/ai/parse-scores", async (req, res) => {
    try {
      const apiKey = (process.env.GEMINI_API_KEY || "").trim();
      if (!apiKey) {
        return res.status(503).json({
          success: false,
          code: "MISSING_API_KEY",
          message:
            "Chưa cấu hình khóa GEMINI_API_KEY trên máy chủ. Bạn vẫn có thể dùng chức năng \"Phân tích nhanh (tức thì)\" ở mục Dán danh sách, hoặc cấu hình GEMINI_API_KEY trong Settings > Secrets / Vercel Environment Variables để bật quét ảnh AI.",
        });
      }

      const {
        mode,
        imageBase64,
        mimeType,
        rawText,
        defaultKind = "auto",
        defaultDate,
        defaultSession = "morning",
        defaultPoints = 2,
        defaultReason = "",
        className = "11A2",
        students = [],
      } = req.body || {};

      const safeDefaultSession: "morning" | "afternoon" =
        defaultSession === "afternoon" ? "afternoon" : "morning";

      const isImageMode = mode === "image" || Boolean(imageBase64);
      const cleanText = typeof rawText === "string" ? rawText.trim() : "";

      if (isImageMode) {
        if (!imageBase64 || typeof imageBase64 !== "string" || imageBase64.length < 32) {
          return res.status(400).json({
            success: false,
            message: "Vui lòng chọn hoặc chụp một hình ảnh rõ nét để quét.",
          });
        }
        if (imageBase64.length > 14_000_000) {
          return res.status(413).json({
            success: false,
            message: "Ảnh có dung lượng quá lớn. Vui lòng chọn ảnh nhỏ hơn 10MB.",
          });
        }
      } else if (!cleanText) {
        return res.status(400).json({
          success: false,
          message: "Vui lòng dán nội dung danh sách học sinh cần phân tích.",
        });
      }

      const safeStudents = Array.isArray(students)
        ? students.slice(0, 120).map((s: any) => ({
            id: String(s?.id || ""),
            code: String(s?.studentCode || ""),
            name: String(s?.fullName || ""),
            group: String(s?.group || ""),
          }))
        : [];

      const todayIso =
        typeof defaultDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(defaultDate)
          ? defaultDate
          : new Date().toISOString().split("T")[0];

      const rosterLines = safeStudents
        .map((s) => `- id="${s.id}" | mã="${s.code}" | tên="${s.name}" | tổ="${s.group}"`)
        .join("\n");

      const systemInstruction = [
        `Bạn là trợ lý trích xuất dữ liệu sổ theo dõi thi đua - nề nếp và điểm danh trường THPT Quốc Thái (Lớp ${className}), áp dụng CHÍNH XÁC QUYẾT ĐỊNH SỐ 88/QĐ-THPTQT.`,
        "Nhiệm vụ: Đọc chính xác danh sách học sinh từ hình ảnh hoặc văn bản dán vào và phân loại vào 1 trong 5 loại (`kind`):",
        "- `absent_excused`: Vắng có phép (ký hiệu: P, CP, có phép, nghỉ phép, xin phép, ốm có đơn...). KHÔNG trừ điểm (`points` = 0), tự động điểm danh.",
        "- `absent_unexcused`: Vắng không phép (ký hiệu: K, KP, không phép, trốn học, vắng không có phép...). Bị trừ 10 điểm (`points` = 10), tự động điểm danh.",
        "- `achievement`: Khen thưởng / điểm cộng theo Điều 6 & Điều 7 QĐ 88:",
        "  + Đạt điểm 8, 9, 10 kiểm tra thường xuyên / trả bài / làm bài tập / điểm môn học (từ 8.0 đến 10.0) => `kind` = 'achievement', `points` = 2 (CỰC KỲ LƯU Ý: số 8, 9, 10 là điểm bài kiểm tra môn học, KHÔNG PHẢI điểm thi đua; mức thưởng theo Điều 6 QĐ 88 là +2 điểm!).",
        "  + Nhặt được của rơi trả lại: +3 điểm.",
        "  + Tham gia phong trào thi đua, lao động công ích: +3 điểm.",
        "  + Đạt giải phong trào cấp trường (văn nghệ, thể thao, báo tường...): +5 điểm.",
        "  + Đạt giải cấp Tỉnh / Quốc gia (HSG, KHKT, STEM, TDTT...): +15 điểm.",
        "  + Tự nguyện trực nhật / vệ sinh gương mẫu: +2 điểm; Hỗ trợ GV/lớp xuất sắc: +3 điểm; Phát biểu xây dựng bài tích cực: +1 điểm.",
        "- `neutral`: KHÔNG cộng điểm và KHÔNG trừ điểm (`points` = 0) theo QĐ 88:",
        "  + Điểm kiểm tra / trả bài / môn học từ 5.0 đến dưới 8.0 (ví dụ: 5 điểm, 6 điểm, 7 điểm, 7.5 điểm môn Toán học) => `kind` = 'neutral', `points` = 0. TUYỆT ĐỐI KHÔNG gán là 'violation' và KHÔNG trừ điểm!",
        "- `violation`: Vi phạm nề nếp theo Điều 5 QĐ 88:",
        "  + Điểm kiểm tra dưới 5 (0, 1, 2, 3, 4 điểm) do không thuộc bài, không làm bài tập, làm việc riêng trong giờ học => `points` = 3.",
        "  + Trễ học giờ tập trung đầu buổi / trực cổng => `points` = 2; Trễ học khi đã vào lớp => `points` = 3.",
        "  + Mất trật tự, nói chuyện trong giờ học => `points` = 2.",
        "  + Không đúng trang phục, đồng phục, tác phong, xả rác bừa bãi, nam đeo khuyên tai => `points` = 3.",
        "  + Sử dụng điện thoại trong giờ học => `points` = 5; Sử dụng điện thoại trong giờ kiểm tra (gian lận) => `points` = 20.",
        "  + Nói tục, chửi thề => `points` = 5.",
        "  + Báo cáo sai họ tên / không dừng lại khi đội nề nếp kiểm tra => `points` = 10.",
        "  + Vô lễ, xúc phạm nhân phẩm / đánh nhau, ATGT, thuốc lá, ma túy, lừa dối GV => `points` = 50.",
        "Quy tắc bắt buộc:",
        "1. Chỉ trích xuất các dòng thực sự có trong ảnh hoặc văn bản đầu vào. Không tự bịa thêm học sinh.",
        "2. Đối chiếu tên học sinh với danh sách lớp chính thức bên dưới để điền đúng `matchedStudentId` (trùng khớp kể cả viết tắt, thiếu dấu hoặc chỉ ghi tên/tên đệm). Nếu không chắc chắn, để rỗng \"\".",
        `3. Nếu người dùng chọn loại mặc định là "${defaultKind}": khi là "auto" thì phân loại chính xác theo bảng Quyết định 88 ở trên; nếu người dùng chọn cố định một loại khác "auto" thì ưu tiên loại đó trừ khi nội dung ghi rõ khác.`,
        `4. Định dạng ngày luôn là YYYY-MM-DD. Nếu chỉ ghi ngày/tháng (VD: 02/11) thì dùng năm của ngày mặc định (${todayIso.slice(0, 4)}). Nếu không ghi ngày thì dùng "${todayIso}".`,
        `5. Giá trị \`points\`: 'absent_excused' = 0; 'neutral' = 0; 'absent_unexcused' = 10; nếu nội dung có ghi rõ điểm thi đua cộng/trừ (VD: +5đ, -3đ) thì lấy số đó, còn lại tra theo đúng mức điểm QĐ 88 ở trên (mặc định nếu không rõ là ${Math.max(1, Math.min(100, Number(defaultPoints) || 2))}).`,
        `6. Trường \`session\`: trả về "afternoon" nếu ghi buổi chiều, "morning" nếu ghi buổi sáng hoặc mặc định "${safeDefaultSession}".`,
        "7. Nếu một dòng liệt kê nhiều học sinh cùng một lỗi, trạng thái vắng hoặc thành tích, hãy tách thành từng bản ghi riêng cho mỗi học sinh.",
        "8. Giữ ngôn ngữ tiếng Việt chuẩn, rõ ràng, súc tích.",
      ].join("\n");

      const userPrompt = [
        `DANH SÁCH HỌC SINH LỚP ${className} (${safeStudents.length} em):`,
        rosterLines || "(Chưa có danh sách lớp)",
        "",
        `Ngữ cảnh mặc định: loại="${defaultKind}", ngày="${todayIso}", buổi="${safeDefaultSession === "afternoon" ? "Buổi chiều" : "Buổi sáng"}", điểm mặc định=${defaultPoints}, ghi chú mặc định="${defaultReason}".`,
        isImageMode
          ? "Hãy đọc kỹ toàn bộ nội dung trong ảnh đính kèm (cả chữ viết tay, bảng điểm danh, sổ đầu bài, ảnh chụp tin nhắn Zalo/Excel) và trích xuất đầy đủ theo đúng Quyết định 88/QĐ-THPTQT và schema JSON."
          : `Hãy phân tích đoạn danh sách sau theo đúng Quyết định 88/QĐ-THPTQT và trích xuất từng bản ghi theo đúng schema JSON:\n"""\n${cleanText.slice(0, 12000)}\n"""`,
      ].join("\n");

      const parts: any[] = [];
      if (isImageMode) {
        const safeMime =
          typeof mimeType === "string" && /^image\/(jpeg|jpg|png|webp|gif|heic|heif)$/i.test(mimeType)
            ? mimeType
            : "image/jpeg";
        parts.push({
          inlineData: {
            mimeType: safeMime,
            data: imageBase64,
          },
        });
      }
      parts.push({ text: userPrompt });

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description: "Tóm tắt ngắn gọn 1 câu bằng tiếng Việt về những gì đọc được theo QĐ 88.",
          },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                kind: {
                  type: Type.STRING,
                  description:
                    "Chỉ nhận 1 trong 5 giá trị: 'absent_excused' (vắng CP, 0đ), 'absent_unexcused' (vắng KP, -10đ), 'achievement' (khen thưởng/điểm 8-10 +2đ), 'neutral' (điểm 5-7 hoặc không cộng/trừ, 0đ), hoặc 'violation' (vi phạm QĐ 88).",
                },
                rawStudentName: {
                  type: Type.STRING,
                  description: "Tên học sinh đúng như đọc được trong ảnh hoặc văn bản.",
                },
                matchedStudentId: {
                  type: Type.STRING,
                  description: "ID chính xác của học sinh trong danh sách lớp đã cung cấp, hoặc rỗng nếu không khớp.",
                },
                date: {
                  type: Type.STRING,
                  description: "Ngày xảy ra định dạng YYYY-MM-DD.",
                },
                session: {
                  type: Type.STRING,
                  description: "Buổi học cho điểm danh: 'morning' (Buổi sáng) hoặc 'afternoon' (Buổi chiều).",
                },
                titleOrType: {
                  type: Type.STRING,
                  description: "Loại ngắn gọn (VD: Đạt 8 điểm môn Toán học, Vắng có phép, Vắng không phép, Đi trễ).",
                },
                content: {
                  type: Type.STRING,
                  description: "Nội dung chi tiết lý do vắng, điểm môn học, vi phạm hoặc khen thưởng.",
                },
                points: {
                  type: Type.INTEGER,
                  description:
                    "Điểm thi đua QĐ 88: 0 cho absent_excused/neutral, 10 cho absent_unexcused, 2 cho điểm 8-10 môn học, 3 cho điểm <5 môn học, số nguyên dương cho violation/achievement.",
                },
                confidence: {
                  type: Type.STRING,
                  description: "Độ tin cậy nhận diện: 'high', 'medium', hoặc 'low'.",
                },
              },
              required: ["kind", "rawStudentName", "matchedStudentId", "date", "titleOrType", "content", "points"],
            },
          },
        },
        required: ["items"],
      };

      const callGeminiWithRetry = async (attempt = 0): Promise<any> => {
        try {
          return await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: { parts },
            config: {
              systemInstruction,
              responseMimeType: "application/json",
              responseSchema,
            },
          });
        } catch (err: any) {
          const status = Number(err?.status || err?.code || 0);
          if (attempt < 1 && (status === 429 || status >= 500)) {
            await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
            return callGeminiWithRetry(attempt + 1);
          }
          throw err;
        }
      };

      const aiResponse = await callGeminiWithRetry();
      const rawJsonText = (aiResponse?.text ?? "{}").trim();

      let parsed: any = {};
      try {
        parsed = JSON.parse(rawJsonText);
      } catch {
        const jsonMatch = rawJsonText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsed = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("AI trả về định dạng không hợp lệ. Vui lòng thử chụp ảnh rõ nét hơn.");
        }
      }

      const detectAcademicGradeServer = (text: string): number | null => {
        const norm = String(text || "")
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[đĐ]/g, "d")
          .toLowerCase();
        const m1 = norm.match(
          /(?:^|[\s,;:–—(])(?![+-])(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:diem|d)\s+(?:mon|toan|ngu van|van|tieng anh|anh|vat ly|vat li|ly|li|hoa|sinh|lich su|su|dia|gdcd|ktpl|tin|cong nghe|gdtc|gdqp|hdtn|gddp|kiem tra|kt\b|tra bai|mieng|thuong xuyen|15p|15 phut|1 tiet|giua ky|cuoi ky)/i
        );
        if (m1) {
          const prefix = norm.slice(0, m1.index || 0).trim();
          if (!/(?:cong|tru|thuong|phat|[+-])$/.test(prefix)) {
            const val = parseFloat(m1[1].replace(",", "."));
            if (!Number.isNaN(val) && val >= 0 && val <= 10) return val;
          }
        }
        const m2 = norm.match(/(?:^|[\s,;:–—(])diem\s+(\d{1,2}(?:[.,]\d{1,2})?)(?=\s|$|[.,;):–—-])/i);
        if (m2) {
          const val = parseFloat(m2[1].replace(",", "."));
          if (!Number.isNaN(val) && val >= 0 && val <= 10) return val;
        }
        return null;
      };

      const rawItems = Array.isArray(parsed?.items) ? parsed.items : [];
      const normalizedItems = rawItems
        .filter((it: any) => it && (it.rawStudentName || it.matchedStudentId))
        .slice(0, 150)
        .map((it: any) => {
          const rawKind = String(it.kind || "").toLowerCase().trim();
          const combinedRaw = `${it.titleOrType || ""} ${it.content || ""}`;
          const combinedText = combinedRaw
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[đĐ]/g, "d")
            .toLowerCase();

          let kind: "violation" | "achievement" | "absent_excused" | "absent_unexcused" | "neutral";
          let enforcedPoints: number | null = null;

          if (
            rawKind === "absent_excused" ||
            rawKind === "excused" ||
            rawKind.includes("co phep") ||
            rawKind === "cp" ||
            /(vang|nghi).{0,15}(co phep|xin phep|\bcp\b|\(p\))|\bco phep\b/.test(combinedText)
          ) {
            kind = "absent_excused";
            enforcedPoints = 0;
          } else if (
            rawKind === "absent_unexcused" ||
            rawKind === "unexcused" ||
            rawKind.includes("khong phep") ||
            rawKind === "kp" ||
            /(vang|nghi).{0,15}(khong phep|\bkp\b|\(k\))|\bkhong phep\b/.test(combinedText)
          ) {
            kind = "absent_unexcused";
            enforcedPoints = 10;
          } else {
            // Safeguard: enforce Decision 88 on academic grades (8-10 => +2đ, 5-7 => 0đ neutral, <5 => -3đ)
            const academicGrade = detectAcademicGradeServer(combinedRaw);
            if (academicGrade !== null) {
              if (academicGrade >= 8) {
                kind = "achievement";
                enforcedPoints = 2;
              } else if (academicGrade >= 5) {
                kind = "neutral";
                enforcedPoints = 0;
              } else {
                kind = "violation";
                enforcedPoints = 3;
              }
            } else if (rawKind === "neutral" || rawKind === "none" || rawKind === "khong tinh") {
              kind = "neutral";
              enforcedPoints = 0;
            } else if (rawKind === "achievement" || rawKind === "khen thưởng" || rawKind === "bonus") {
              kind = "achievement";
            } else if (rawKind === "violation" || rawKind === "vi phạm") {
              kind = "violation";
            } else if (
              defaultKind === "achievement" ||
              defaultKind === "absent_excused" ||
              defaultKind === "absent_unexcused" ||
              defaultKind === "neutral"
            ) {
              kind = defaultKind;
            } else {
              kind = "violation";
            }
          }

          const dateVal =
            typeof it.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(it.date.trim())
              ? it.date.trim()
              : todayIso;

          const itemSession: "morning" | "afternoon" =
            String(it.session || "").toLowerCase().trim() === "afternoon" ||
            combinedText.includes("buoi chieu")
              ? "afternoon"
              : safeDefaultSession;

          const pts =
            enforcedPoints !== null
              ? enforcedPoints
              : kind === "absent_excused" || kind === "neutral"
              ? 0
              : kind === "absent_unexcused"
              ? 10
              : Math.max(1, Math.min(100, Math.round(Math.abs(Number(it.points) || Number(defaultPoints) || 2))));

          const defaultTitle =
            kind === "absent_excused"
              ? "Vắng có phép"
              : kind === "absent_unexcused"
              ? "Vắng không phép"
              : kind === "neutral"
              ? "Không cộng/trừ theo QĐ 88"
              : kind === "achievement"
              ? "Khen thưởng nề nếp / học tập"
              : "Vi phạm nề nếp";

          const titleOrType = String(it.titleOrType || "").trim() || defaultTitle;
          const content = String(it.content || "").trim() || defaultReason || titleOrType;
          const conf = String(it.confidence || "medium").toLowerCase();

          return {
            kind,
            rawStudentName: String(it.rawStudentName || "").trim(),
            matchedStudentId: String(it.matchedStudentId || "").trim(),
            date: dateVal,
            session: itemSession,
            titleOrType,
            content,
            points: pts,
            confidence: conf === "high" || conf === "low" ? conf : "medium",
          };
        });

      return res.json({
        success: true,
        summary: typeof parsed?.summary === "string" ? parsed.summary : `Đã nhận diện ${normalizedItems.length} bản ghi.`,
        items: normalizedItems,
      });
    } catch (err: any) {
      console.error("[AI Parse Scores Error]", err);
      const errText = String(err?.message || "");
      const status = Number(err?.status || 0);

      if (status === 403 || errText.includes("API_KEY_INVALID") || errText.includes("PERMISSION_DENIED")) {
        return res.status(403).json({
          success: false,
          message:
            "Khóa GEMINI_API_KEY trên máy chủ chưa hợp lệ hoặc chưa được cấp quyền. Vui lòng kiểm tra lại GEMINI_API_KEY trong Settings > Secrets (hoặc Vercel Environment Variables).",
        });
      }
      if (status === 429 || errText.includes("RESOURCE_EXHAUSTED")) {
        return res.status(429).json({
          success: false,
          message:
            "Dịch vụ AI đang tạm hết hạn mức yêu cầu. Vui lòng thử lại sau ít phút hoặc dùng tính năng \"Phân tích nhanh (tức thì)\" cho danh sách văn bản.",
        });
      }

      return res.status(500).json({
        success: false,
        message: "Không thể phân tích ảnh/văn bản lúc này: " + (errText || "Lỗi kết nối máy chủ AI."),
      });
    }
  });

  // =========================================================================
  // SERVER-SIDE GEMINI AI: SCAN VNEDU GRADEBOOK / REPORT CARD SCREENSHOT
  // =========================================================================
  app.post("/api/ai/parse-vnedu-gradebook", async (req, res) => {
    try {
      const apiKey = (process.env.GEMINI_API_KEY || "").trim();
      if (!apiKey) {
        return res.status(503).json({
          success: false,
          code: "MISSING_API_KEY",
          message:
            "Chưa cấu hình khóa GEMINI_API_KEY trên máy chủ. Vui lòng thiết lập GEMINI_API_KEY trong Settings > Secrets (hoặc Vercel Environment Variables) để bật quét ảnh phiếu điểm VNEDU.",
        });
      }

      const {
        imageBase64,
        mimeType,
        expectedMode = "auto",
        subjectName = "Toán học",
        subjectId = "toan",
        semester = 1,
        className = "11A2",
        students = [],
      } = req.body || {};

      if (!imageBase64 || typeof imageBase64 !== "string" || imageBase64.length < 32) {
        return res.status(400).json({
          success: false,
          message: "Vui lòng chọn file PDF hoặc dán/chọn hình ảnh phiếu điểm VNEDU rõ nét.",
        });
      }
      if (imageBase64.length > 15_000_000) {
        return res.status(413).json({
          success: false,
          message: "Tệp PDF hoặc ảnh có dung lượng quá lớn. Vui lòng chọn tệp nhỏ hơn 10MB.",
        });
      }

      const safeStudents = Array.isArray(students)
        ? students.slice(0, 120).map((s: any) => ({
            id: String(s?.id || ""),
            code: String(s?.studentCode || ""),
            name: String(s?.fullName || ""),
            dob: String(s?.dob || ""),
          }))
        : [];

      const rosterLines = safeStudents
        .map((s) => `- id="${s.id}" | mã="${s.code}" | tên="${s.name}" | ngày_sinh="${s.dob}"`)
        .join("\n");

      const systemInstruction = [
        `Bạn là trợ lý trích xuất chính xác dữ liệu Bảng điểm / Phiếu điểm (file PDF hoặc ảnh chụp) từ hệ thống VNEDU (hoặc SMAS / Excel) cho Lớp ${className}.`,
        "Các mã môn học chuẩn (`subjectId`) hợp lệ của trường THPT Quốc Thái:",
        "- `toan`: Toán / Toán học",
        "- `van`: Ngữ văn / Văn",
        "- `anh`: Tiếng Anh / Anh / Ngoại ngữ",
        "- `li`: Vật lí / Vật lý / Lí / Lý",
        "- `hoa`: Hóa học / Hóa",
        "- `sinh`: Sinh học / Sinh",
        "- `su`: Lịch sử / Sử",
        "- `dia`: Địa lí / Địa lý / Địa",
        "- `ktpl`: Giáo dục kinh tế và pháp luật / GDKTPL / KTPL / GDCD",
        "- `tin`: Tin học / Tin",
        "- `cn`: Công nghệ / CN",
        "- `gdtc`: Giáo dục thể chất / GDTC / Thể dục (đánh giá bằng nhận xét: Đ / Đạt hoặc CĐ / Chưa đạt)",
        "- `gdqp`: Giáo dục quốc phòng và an ninh / GDQP / GDQPAN",
        "- `hdtn`: Hoạt động trải nghiệm, hướng nghiệp / HĐTN / HĐTNHN (đánh giá bằng nhận xét: Đ / Đạt hoặc CĐ / Chưa đạt)",
        "- `gddp`: Nội dung giáo dục của địa phương / Giáo dục địa phương / GDĐP (đánh giá bằng nhận xét: Đ / Đạt hoặc CĐ / Chưa đạt)",
        "",
        "QUY TRÌNH BẮT BUỘC KHI ĐỌC BẢNG ĐIỂM / FILE PDF VNEDU (CHỐNG NHẦM CỘT ĐĐGgk VÀO TX5):",
        "BƯỚC 1 — Đọc kỹ hàng tiêu đề cột (thường gồm 2 dòng tiêu đề gộp ô trên VNEDU; trong file PDF tiêu đề có thể bị xuống dòng như `ĐĐG\\ngk`, `ĐĐGc\\nk`, `ĐTB\\nmhk`) trước khi đọc điểm:",
        "- Ghi lại toàn bộ tên cột từ trái sang phải vào `detectedColumns`.",
        "- LƯU Ý CỘT HỌ VÀ TÊN TRONG PDF VNEDU: Cột `Họ và tên` thường chia thành 2 cột nhỏ cạnh nhau (Họ đệm | Tên, VD: `Mai Diệp Tuấn` | `Anh`). Hãy ghép lại đầy đủ thành `rawStudentName` (`\"Mai Diệp Tuấn Anh\"`).",
        "- Đếm CHÍNH XÁC số cột con nằm dưới nhóm tiêu đề `ĐĐGtx` (hoặc `Thường xuyên` / `TX` / `Miệng / 15p`) và điền vào `txSubColumnCount` (thường trên VNEDU chỉ có 3 hoặc 4 cột con đánh số 1, 2, 3, 4; một số môn có 5 cột).",
        "- Xác định ranh giới đường kẻ dọc kết thúc nhóm `ĐĐGtx`: cột ngay bên phải sau ranh giới nhóm `ĐĐGtx` có tiêu đề **`ĐĐGgk`** (hoặc `Giữa kỳ`, `GK`, `ĐĐG gk`, `HS 2`) -> ĐÂY LÀ TRƯỜNG `gk`, KHÔNG PHẢI `tx5`!",
        "- Cột tiếp theo sau `ĐĐGgk` có tiêu đề **`ĐĐGck`** (hoặc `Cuối kỳ`, `CK`, `ĐĐG ck`, `HS 3`) -> ĐÂY LÀ TRƯỜNG `ck`.",
        "- Cột tiếp theo sau `ĐĐGck` có tiêu đề **`ĐTBmhk`** / `ĐTB` / `TBM` -> ĐÂY LÀ TRƯỜNG `avgScore`.",
        "",
        "BƯỚC 2 — Căn thẳng theo đường kẻ dọc của từng cột từ tiêu đề xuống từng học sinh:",
        "- TUYỆT ĐỐI KHÔNG đếm dồn các con điểm từ trái sang phải để điền lần lượt vào `tx1 -> tx2 -> tx3 -> tx4 -> tx5`!",
        "- CẢNH BÁO ĐẶC BIỆT (RẤT HAY GẶP TRÊN VNEDU): Nhiều bảng điểm chỉ nhập `TX1`, `TX2` (hoặc bỏ trống `TX1` ở một số em), còn các cột `TX3`, `TX4`, `TX5` ĐỂ TRỐNG HOÀN TOÀN (tạo thành khoảng trống rộng ở giữa bảng, chỉ có tam giác xanh nhỏ ở góc ô), trong khi cột **`ĐĐGgk`** ở bên phải sau khoảng trống VẪN CÓ ĐẦY ĐỦ ĐIỂM (VD: 7.3, 7.0, 6.1...).",
        "- TUYỆT ĐỐI KHÔNG ĐƯỢC dừng đọc khi thấy `TX3`, `TX4`, `TX5` trống hay bỏ sót cột `ĐĐGgk`! Với MỖI dòng học sinh, phải dò hết sang bên phải qua các ô trống để đọc bằng được giá trị ở cột `ĐĐGgk` (và `ĐĐGck`, `ĐTBmhk` nếu có).",
        "- Nếu dưới `ĐĐGtx` chỉ có 4 cột (hoặc 3 cột), thì `tx5` (hoặc `tx4, tx5`) BẮT BUỘC để chuỗi rỗng `\"\"`, còn điểm ở cột `ĐĐGgk` BẮT BUỘC điền vào `gk`!",
        "- Nếu dưới `ĐĐGtx` có 5 cột nhưng các ô `TX3`, `TX4`, `TX5` của học sinh bị bỏ trống, còn ô dưới cột `ĐĐGgk` có điểm -> `tx3/tx4/tx5` để `\"\"`, còn điểm dưới `ĐĐGgk` BẮT BUỘC điền vào `gk`!",
        "- Tương tự, nếu điểm nằm thẳng dưới cột `ĐĐGck`, BẮT BUỘC điền vào `ck`, không điền nhầm sang `gk` hay `tx5`.",
        "",
        "Các dạng bảng được hỗ trợ (`detectedMode`):",
        "1. `subject_semester`: Ảnh sổ điểm chi tiết 1 môn (có `ĐĐGtx`, `ĐĐGgk`, `ĐĐGck`, `ĐTBmhk`, `Nhận xét`).",
        "2. `subject_year`: Ảnh sổ điểm cả năm 1 môn (có `ĐTB HK1`, `ĐTB HK2`, `ĐTB Cả năm` / `ĐTBmcn`, `Nhận xét`).",
        "3. `multi_subject_summary`: Ảnh bảng tổng hợp điểm TB nhiều môn của cả lớp HOẶC phiếu điểm cá nhân VNEDU của 1 học sinh liệt kê điểm nhiều môn.",
        "   - Nếu là Phiếu điểm cá nhân của 1 học sinh (hàng là các môn học, tên học sinh nằm ở phần tiêu đề phiếu): trả về 1 phần tử trong `rows` cho học sinh đó và điền đầy đủ điểm từng môn vào `multiSubjects` (ưu tiên ĐTBmhk / ĐTBm nếu có; nếu đang ở chế độ 1 môn `subject_semester` khớp tên môn `subjectName` thì đồng thời điền đúng `tx1..tx5`, `gk`, `ck`, `avgScore` của môn đó).",
        "Quy tắc bổ sung:",
        "- TUYỆT ĐỐI KHÔNG tự bịa ra điểm cho các ô trống. Ô nào trống trên ảnh thì trả về chuỗi rỗng \"\".",
        "- Chuyển dấu phẩy thập phân kiểu Việt Nam (VD: 8,5 -> \"8.5\"). Riêng 3 môn đánh giá bằng nhận xét là Giáo dục thể chất (`gdtc`), Hoạt động trải nghiệm, hướng nghiệp (`hdtn`), và Nội dung giáo dục của địa phương / Giáo dục địa phương (`gddp`): TẤT CẢ các cột (`tx1..tx5`, `gk`, `ck`, `avgScore`, `avgHK1`, `avgHK2`, `avgYear`) chỉ trả về \"Đ\" / \"Đạt\" hoặc \"CĐ\" / \"Chưa đạt\" (hoặc rỗng \"\" nếu ô trống), KHÔNG trả về điểm số. Giữ đúng nhận xét chữ ở cột `Nhận xét` (VD: \"Tham gia\", \"Hoàn thành tốt\"...) vào trường `comment`.",
        "- Bỏ qua các dòng thống kê chân trang cuối bảng (như `THỐNG KÊ HỌC KỲ 1`, `Số học sinh đạt`, `Số lượng - Tỉ lệ (%)`, `Đạt`, `Chưa`, trang trắng).",
        "- Đối chiếu Mã HS hoặc Họ tên (và Ngày sinh nếu trùng tên) với DANH SÁCH LỚP để điền đúng `matchedStudentId`. Nếu không tìm thấy trong danh sách thì để \"\".",
        "- Đọc đủ toàn bộ học sinh hiển thị trong tệp PDF/ảnh, giữ đúng thứ tự từ trên xuống dưới.",
      ].join("\n");

      const semText = semester === "year" ? "Cả năm" : `Học kỳ ${semester}`;
      const userPrompt = [
        `DANH SÁCH HỌC SINH LỚP ${className} (${safeStudents.length} em):`,
        rosterLines || "(Chưa có danh sách lớp)",
        "",
        `Ngữ cảnh người dùng đang mở: chế_độ="${expectedMode}", môn_đang_chọn="${subjectName}" (id="${subjectId}"), học_kỳ="${semText}".`,
        "Hãy kiểm tra kỹ toàn bộ chiều ngang bảng từ trái sang phải, đặc biệt chú ý vùng bên phải sau các cột TX trống (TX2, TX3, TX4, TX5) để đọc đầy đủ không sót bất kỳ giá trị nào ở cột ĐĐGgk (Giữa kỳ), ĐĐGck (Cuối kỳ), ĐTBmhk và Nhận xét.",
      ].join("\n");

      const isPdf = typeof mimeType === "string" && /^application\/pdf$/i.test(mimeType);
      const safeMime = isPdf
        ? "application/pdf"
        : typeof mimeType === "string" && /^image\/(jpeg|jpg|png|webp|gif|heic|heif)$/i.test(mimeType)
        ? mimeType
        : "image/jpeg";

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });

      const responseSchema = {
        type: Type.OBJECT,
        properties: {
          detectedColumns: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Danh sách chính xác tên các tiêu đề cột từ trái sang phải trên ảnh (VD: ['STT', 'Mã HS', 'Họ và tên', 'Ngày sinh', 'TX1', 'TX2', 'TX3', 'TX4', 'TX5', 'ĐĐGgk', 'ĐĐGck']).",
          },
          txSubColumnCount: {
            type: Type.INTEGER,
            description: "Số lượng cột con thực tế nằm dưới nhóm ĐĐGtx trên ảnh (ví dụ: 3, 4 hoặc 5; 0 nếu là bảng tổng hợp nhiều môn).",
          },
          gkColumnHasScores: {
            type: Type.BOOLEAN,
            description: "Có điểm số nào xuất hiện dưới cột ĐĐGgk (Giữa kỳ) ở phía bên phải bảng hay không? Hãy nhìn kỹ cột ĐĐGgk trước khi trả lời.",
          },
          gkPreviewFirstRows: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "Liệt kê tối đa 5 con điểm đầu tiên đọc được từ trên xuống dưới ngay dưới cột ĐĐGgk (trả về [] nếu cột ĐĐGgk trống hoàn toàn).",
          },
          detectedMode: {
            type: Type.STRING,
            description: "Chỉ nhận 1 trong 3 giá trị: 'subject_semester', 'subject_year', hoặc 'multi_subject_summary'.",
          },
          detectedSubjectName: {
            type: Type.STRING,
            description: "Tên môn học đọc được trên ảnh (nếu là bảng 1 môn), hoặc 'Nhiều môn'.",
          },
          summary: {
            type: Type.STRING,
            description: "Tóm tắt ngắn gọn 1 câu những gì đọc được từ ảnh VNEDU.",
          },
          rows: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                rawStudentCode: { type: Type.STRING, description: "Mã học sinh trên ảnh (hoặc rỗng)." },
                rawStudentName: { type: Type.STRING, description: "Họ và tên học sinh trên ảnh." },
                rawDob: { type: Type.STRING, description: "Ngày sinh trên ảnh nếu có (DD/MM/YYYY hoặc rỗng)." },
                matchedStudentId: { type: Type.STRING, description: "ID khớp trong danh sách lớp hoặc rỗng." },
                tx1: { type: Type.STRING, description: "Điểm cột con thứ 1 của ĐĐGtx hoặc rỗng." },
                tx2: { type: Type.STRING, description: "Điểm cột con thứ 2 của ĐĐGtx hoặc rỗng." },
                tx3: { type: Type.STRING, description: "Điểm cột con thứ 3 của ĐĐGtx hoặc rỗng (KHÔNG điền nhầm điểm ĐĐGgk vào đây)." },
                tx4: { type: Type.STRING, description: "Điểm cột con thứ 4 của ĐĐGtx (để rỗng nếu ĐĐGtx chỉ có 3 cột hoặc ô TX4 trống) hoặc rỗng." },
                tx5: { type: Type.STRING, description: "Điểm cột con thứ 5 của ĐĐGtx (BẮT BUỘC để rỗng nếu ĐĐGtx chỉ có <= 4 cột hoặc ô TX5 trống) hoặc rỗng." },
                gk: { type: Type.STRING, description: "Điểm cột ĐĐGgk (Giữa kỳ - Hệ số 2) nằm bên phải nhóm ĐĐGtx; để rỗng nếu ô ĐĐGgk của HS này trống." },
                ck: { type: Type.STRING, description: "Điểm cột ĐĐGck (Cuối kỳ - Hệ số 3) hoặc rỗng." },
                avgScore: { type: Type.STRING, description: "Điểm trung bình môn học kỳ ĐTBmhk hoặc rỗng." },
                avgHK1: { type: Type.STRING, description: "Điểm TB HK1 (nếu có) hoặc rỗng." },
                avgHK2: { type: Type.STRING, description: "Điểm TB HK2 (nếu có) hoặc rỗng." },
                avgYear: { type: Type.STRING, description: "Điểm TB Cả năm (nếu có) hoặc rỗng." },
                comment: { type: Type.STRING, description: "Nhận xét giáo viên (nếu có) hoặc rỗng." },
                multiSubjects: {
                  type: Type.ARRAY,
                  description: "Danh sách điểm từng môn nếu ảnh là bảng điểm nhiều môn hoặc phiếu điểm VNEDU.",
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      subjectId: {
                        type: Type.STRING,
                        description: "Mã môn chuẩn: toan, van, anh, li, hoa, sinh, su, dia, ktpl, tin, cn, gdtc, gdqp, hdtn, gddp.",
                      },
                      scoreText: {
                        type: Type.STRING,
                        description: "Điểm số (VD: '8.5') hoặc 'Đ'/'Đạt'/'CĐ'/'Chưa đạt'.",
                      },
                    },
                    required: ["subjectId", "scoreText"],
                  },
                },
              },
              required: ["rawStudentName", "matchedStudentId", "gk"],
            },
          },
        },
        required: ["detectedColumns", "txSubColumnCount", "gkColumnHasScores", "detectedMode", "rows"],
      };

      const callGeminiWithRetry = async (attempt = 0): Promise<any> => {
        try {
          return await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: safeMime,
                    data: imageBase64,
                  },
                },
                { text: userPrompt },
              ],
            },
            config: {
              systemInstruction,
              responseMimeType: "application/json",
              responseSchema,
            },
          });
        } catch (err: any) {
          const status = Number(err?.status || err?.code || 0);
          if (attempt < 1 && (status === 429 || status >= 500)) {
            await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
            return callGeminiWithRetry(attempt + 1);
          }
          throw err;
        }
      };

      const aiResponse = await callGeminiWithRetry();
      const rawJsonText = (aiResponse?.text ?? "{}").trim();

      let parsed: any = {};
      try {
        parsed = JSON.parse(rawJsonText);
      } catch {
        const jsonMatch = rawJsonText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          parsed = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error("AI trả về định dạng không hợp lệ. Vui lòng chụp lại ảnh phiếu điểm VNEDU rõ nét hơn.");
        }
      }

      const detectedMode =
        parsed?.detectedMode === "subject_year" || parsed?.detectedMode === "multi_subject_summary"
          ? parsed.detectedMode
          : "subject_semester";

      const detectedColumns: string[] = Array.isArray(parsed?.detectedColumns)
        ? parsed.detectedColumns.map((c: any) => String(c || "").trim()).filter(Boolean)
        : [];
      const txSubColumnCount = Number(parsed?.txSubColumnCount || 0);
      const gkColumnHasScores = Boolean(parsed?.gkColumnHasScores);
      const gkPreviewFirstRows: string[] = Array.isArray(parsed?.gkPreviewFirstRows)
        ? parsed.gkPreviewFirstRows.map((v: any) => String(v || "").trim()).filter(Boolean)
        : [];

      const hasExplicitGkColumn = detectedColumns.some((c) => {
        const norm = c
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[đĐ]/g, "d")
          .toLowerCase();
        return norm.includes("gk") || norm.includes("giua ky") || norm.includes("giua ki");
      });
      const hasExplicitCkColumn = detectedColumns.some((c) => {
        const norm = c
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/[đĐ]/g, "d")
          .toLowerCase();
        return norm.includes("ck") || norm.includes("cuoi ky") || norm.includes("cuoi ki");
      });

      const rawRows = Array.isArray(parsed?.rows) ? parsed.rows : [];
      let rows = rawRows.map((row: any) => {
        if (!row || typeof row !== "object") return row;
        const copy = { ...row };
        // Server-side safeguard: if the VNEDU image explicitly has <= 4 TX sub-columns and a GK column,
        // tx5 cannot legally contain a TX score, so move shifted columns back to gk (and ck if applicable).
        if (detectedMode === "subject_semester" && hasExplicitGkColumn && txSubColumnCount > 0 && txSubColumnCount <= 4) {
          const tx5Val = String(copy.tx5 ?? "").trim();
          const gkVal = String(copy.gk ?? "").trim();
          const ckVal = String(copy.ck ?? "").trim();
          if (txSubColumnCount === 4 && tx5Val) {
            if (!gkVal) {
              copy.gk = tx5Val;
              copy.tx5 = "";
            } else if (hasExplicitCkColumn && !ckVal) {
              copy.ck = gkVal;
              copy.gk = tx5Val;
              copy.tx5 = "";
            }
          } else if (txSubColumnCount === 3) {
            const tx4Val = String(copy.tx4 ?? "").trim();
            if (tx4Val && !gkVal) {
              copy.gk = tx4Val;
              copy.tx4 = "";
              if (tx5Val && !ckVal) {
                copy.ck = tx5Val;
                copy.tx5 = "";
              }
            } else if (tx5Val) {
              if (!gkVal) {
                copy.gk = tx5Val;
                copy.tx5 = "";
              } else if (hasExplicitCkColumn && !ckVal) {
                copy.ck = gkVal;
                copy.gk = tx5Val;
                copy.tx5 = "";
              }
            }
          }
        }
        return copy;
      });

      // Pass 2 safeguard: VNEDU screenshots with many blank TX columns (e.g. TX3-TX5 empty across 40+ rows)
      // sometimes cause Pass 1 to drop the ĐĐGgk column or get sparse GK coverage. Run a focused GK/CK read if missing.
      const gkFilledCount = rows.filter((r: any) => String(r?.gk ?? "").trim() !== "").length;
      const shouldRunGkRecovery =
        detectedMode === "subject_semester" &&
        rows.length >= 2 &&
        (hasExplicitGkColumn || gkColumnHasScores || gkPreviewFirstRows.length > 0) &&
        (gkFilledCount === 0 ||
          ((gkColumnHasScores || gkPreviewFirstRows.length > 0) &&
            gkFilledCount < Math.ceil(rows.length * 0.5)));

      let recoveredGkCount = 0;
      if (shouldRunGkRecovery) {
        try {
          const recoverySchema = {
            type: Type.OBJECT,
            properties: {
              rows: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    rowNumber: { type: Type.INTEGER, description: "Số thứ tự dòng từ trên xuống dưới (1, 2, 3...)." },
                    rawStudentCode: { type: Type.STRING, description: "Mã học sinh trên dòng này (hoặc rỗng)." },
                    rawStudentName: { type: Type.STRING, description: "Họ và tên học sinh trên dòng này." },
                    gk: { type: Type.STRING, description: "Điểm nằm thẳng dưới cột tiêu đề ĐĐGgk (Giữa kỳ) trên dòng này, hoặc rỗng nếu ô ĐĐGgk trống." },
                    ck: { type: Type.STRING, description: "Điểm nằm thẳng dưới cột tiêu đề ĐĐGck (Cuối kỳ) trên dòng này, hoặc rỗng nếu ô ĐĐGck trống." },
                  },
                  required: ["rowNumber", "rawStudentName", "gk"],
                },
              },
            },
            required: ["rows"],
          };

          const expectedRowList = rows
            .slice(0, 80)
            .map(
              (r: any, i: number) =>
                `${i + 1}. Mã="${String(r?.rawStudentCode || "").trim()}" | Tên="${String(r?.rawStudentName || "").trim()}"`
            )
            .join("\n");

          const recoveryPrompt = [
            "NHIỆM VỤ ĐỐI CHIẾU CỘT ĐĐGgk (ĐIỂM GIỮA KỲ) CHÍNH XÁC:",
            "Trong ảnh bảng điểm VNEDU này, hãy BỎ QUA hoàn toàn các cột TX1, TX2, TX3, TX4, TX5 (kể cả khi TX3-TX5 để trống).",
            "Chỉ tập trung nhìn thẳng từ tiêu đề cột **`ĐĐGgk`** (và **`ĐĐGck`** nếu có) ở phía bên phải bảng, gióng thẳng theo đường kẻ dọc xuống từng dòng học sinh từ STT 1 đến hết bảng.",
            "Đọc chính xác giá trị trong ô `ĐĐGgk` của TỪNG học sinh (điểm số VD: 7.3, 7.0, 6.1... hoặc Đ / Đạt / CĐ / Chưa đạt đối với các môn đánh giá bằng nhận xét như GDTC, GDĐP, HĐTN). Nếu ô `ĐĐGgk` thực sự để trống thì trả về \"\". Tuyệt đối không lấy nhầm giá trị từ cột TX1 hay TX2.",
            "",
            "Danh sách các dòng cần đối chiếu theo đúng thứ tự từ trên xuống:",
            expectedRowList,
          ].join("\n");

          const recoveryResp = await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: {
              parts: [
                {
                  inlineData: {
                    mimeType: safeMime,
                    data: imageBase64,
                  },
                },
                { text: recoveryPrompt },
              ],
            },
            config: {
              responseMimeType: "application/json",
              responseSchema: recoverySchema,
            },
          });

          const recParsed = JSON.parse((recoveryResp?.text ?? "{}").trim());
          const recRows: any[] = Array.isArray(recParsed?.rows) ? recParsed.rows : [];

          if (recRows.length > 0) {
            const normName = (v: any) =>
              String(v || "")
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .replace(/[đĐ]/g, "d")
                .toLowerCase()
                .replace(/\s+/g, " ")
                .trim();

            const recByCode = new Map<string, any>();
            const recByName = new Map<string, any>();
            recRows.forEach((rr: any) => {
              const c = String(rr?.rawStudentCode || "").trim().toLowerCase();
              const n = normName(rr?.rawStudentName);
              if (c) recByCode.set(c, rr);
              if (n) recByName.set(n, rr);
            });

            const matchedRecs: Array<{ idx: number; recGk: string; recCk: string }> = rows.map(
              (r: any, idx: number) => {
                const code = String(r?.rawStudentCode || "").trim().toLowerCase();
                const name = normName(r?.rawStudentName);
                let hit =
                  (code && recByCode.get(code)) ||
                  (name && recByName.get(name)) ||
                  (recRows.length === rows.length ? recRows[idx] : undefined);
                if (!hit && recRows[idx] && Number(recRows[idx]?.rowNumber) === idx + 1) {
                  hit = recRows[idx];
                }
                return {
                  idx,
                  recGk: String(hit?.gk ?? "").trim(),
                  recCk: String(hit?.ck ?? "").trim(),
                };
              }
            );

            // Detect if Pass 1 accidentally shifted ĐĐGgk into tx5/tx4/tx3 (when Pass 1 gk was empty)
            const normScoreVal = (v: any) => String(v ?? "").trim().replace(",", ".");
            const shiftCandidates: Array<"tx5" | "tx4" | "tx3"> = ["tx5", "tx4", "tx3"];
            let shiftedSourceCol: "tx5" | "tx4" | "tx3" | null = null;
            for (const col of shiftCandidates) {
              const laterColsEmpty =
                col === "tx5" ||
                (col === "tx4" && rows.every((r: any) => !String(r?.tx5 ?? "").trim())) ||
                (col === "tx3" &&
                  rows.every((r: any) => !String(r?.tx4 ?? "").trim() && !String(r?.tx5 ?? "").trim()));
              if (!laterColsEmpty) continue;

              let eligible = 0;
              let exactMatches = 0;
              matchedRecs.forEach(({ idx, recGk }) => {
                const origGk = normScoreVal(rows[idx]?.gk);
                const colVal = normScoreVal(rows[idx]?.[col]);
                if (!origGk && colVal && recGk) {
                  eligible++;
                  if (colVal === normScoreVal(recGk)) exactMatches++;
                }
              });
              if (eligible >= 3 && exactMatches / eligible >= 0.65) {
                shiftedSourceCol = col;
                break;
              }
            }

            rows = rows.map((r: any, idx: number) => {
              const copy = { ...r };
              const { recGk, recCk } = matchedRecs[idx];
              if (!String(copy.gk ?? "").trim() && recGk) {
                copy.gk = recGk;
                recoveredGkCount++;
                if (shiftedSourceCol && normScoreVal(copy[shiftedSourceCol]) === normScoreVal(recGk)) {
                  copy[shiftedSourceCol] = "";
                }
              }
              if (!String(copy.ck ?? "").trim() && recCk) {
                copy.ck = recCk;
              }
              return copy;
            });
          }
        } catch (recErr) {
          console.warn("[AI Parse VNEDU Gradebook] GK recovery pass skipped:", recErr);
        }
      }

      const baseSummary =
        typeof parsed?.summary === "string"
          ? parsed.summary
          : `Đã đọc được ${rows.length} dòng học sinh từ ảnh phiếu điểm VNEDU.`;
      const finalSummary =
        recoveredGkCount > 0
          ? `${baseSummary} (Đã tự động rà soát bổ sung ${recoveredGkCount} điểm cột ĐĐGgk)`
          : baseSummary;

      return res.json({
        success: true,
        detectedMode,
        detectedColumns,
        txSubColumnCount,
        detectedSubjectName: typeof parsed?.detectedSubjectName === "string" ? parsed.detectedSubjectName : "",
        summary: finalSummary,
        rows,
      });
    } catch (err: any) {
      console.error("[AI Parse VNEDU Gradebook Error]", err);
      const errText = String(err?.message || "");
      const status = Number(err?.status || 0);

      if (status === 403 || errText.includes("API_KEY_INVALID") || errText.includes("PERMISSION_DENIED")) {
        return res.status(403).json({
          success: false,
          message:
            "Khóa GEMINI_API_KEY trên máy chủ chưa hợp lệ hoặc chưa được cấp quyền. Vui lòng kiểm tra lại GEMINI_API_KEY trong Settings > Secrets.",
        });
      }
      if (status === 429 || errText.includes("RESOURCE_EXHAUSTED")) {
        return res.status(429).json({
          success: false,
          message: "Dịch vụ AI đang tạm hết hạn mức yêu cầu. Vui lòng thử lại sau ít phút.",
        });
      }

      return res.status(500).json({
        success: false,
        message: "Không thể quét ảnh phiếu điểm VNEDU lúc này: " + (errText || "Lỗi kết nối máy chủ AI."),
      });
    }
  });

  if (!options?.skipVite) {
    const distPath = path.resolve(process.cwd(), "dist");
    const hasDist = fs.existsSync(path.join(distPath, "index.html"));
    const isDevMode = process.env.NODE_ENV === "development" || process.env.VITE_DEV === "true";

    if (hasDist && !isDevMode) {
      console.log("[Server] Serving production static files from dist/");
      app.use(express.static(distPath, { maxAge: "1d", index: false }));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    } else {
      try {
        const vitePkg = "vite";
        const { createServer: createViteServer } = await import(/* @vite-ignore */ vitePkg);
        const vite = await createViteServer({
          server: { middlewareMode: true, hmr: false, allowedHosts: true },
          appType: "spa",
        });
        app.use(vite.middlewares);
      } catch (viteErr) {
        console.error("[Vite Server Error]", viteErr);
        if (hasDist) {
          app.use(express.static(distPath));
          app.get("*", (_req, res) => {
            res.sendFile(path.join(distPath, "index.html"));
          });
        }
      }
    }
  }

  try {
    await ensureSyncStateInitialized(false);
    const initialState = readServerSyncState();
    if (initialState) {
      const changed = recalibrateServerScoresAndDeduplicate(initialState);
      if (changed) {
        writeServerSyncState(initialState);
        if (pendingCloudWritePromise) await pendingCloudWritePromise;
        console.log("[Server Startup] Đã chuẩn hóa dữ liệu thi đua và đồng bộ điểm số ban đầu trên máy chủ thành công.");
      }
    }
  } catch (e) {
    console.error("[Server Startup] Lỗi chuẩn hóa dữ liệu:", e);
  }

  return { app, PORT, HOST, sseClients };
}

export async function startServer() {
  const { app, PORT, HOST, sseClients } = await createApp({ skipVite: false, skipListen: false });

  const server = app.listen(PORT, HOST, () => {
    console.log(`[Dev Server] Quản lý lớp học số running on http://${HOST}:${PORT}`);
  });

  server.on("error", (err: any) => {
    if (err.code === "EADDRINUSE") {
      console.warn(`[Dev Server] Port ${PORT} is already in use.`);
    } else {
      console.error("[Dev Server] Listen error:", err);
    }
  });

  // Graceful shutdown handling for Cloud Run container lifecycle
  const handleShutdown = (signal: string) => {
    console.log(`[Server] Received ${signal}, closing server gracefully...`);
    sseClients.forEach((client) => {
      try {
        client.write(`data: ${JSON.stringify({ type: "SERVER_SHUTDOWN" })}\n\n`);
        client.end();
      } catch {}
    });
    sseClients.clear();

    server.close(() => {
      console.log("[Server] HTTP server closed cleanly.");
      process.exit(0);
    });

    setTimeout(() => {
      process.exit(0);
    }, 5000);
  };

  process.on("SIGTERM", () => handleShutdown("SIGTERM"));
  process.on("SIGINT", () => handleShutdown("SIGINT"));
}

const isServerlessRuntime = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.NETLIFY);
if (!isServerlessRuntime) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err);
  });
}
