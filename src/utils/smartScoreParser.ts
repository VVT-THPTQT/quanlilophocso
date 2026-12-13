import JSZip from 'jszip';
import { Student } from '../types';

export type ParsedScoreKind =
  | 'violation'
  | 'achievement'
  | 'absent_excused'
  | 'absent_unexcused'
  | 'neutral';

export interface ParsedScoreDraft {
  id: string;
  selected: boolean;
  kind: ParsedScoreKind;
  rawStudentName: string;
  matchedStudentId: string;
  date: string;
  session?: 'morning' | 'afternoon';
  titleOrType: string;
  content: string;
  points: number;
  confidence: 'high' | 'medium' | 'low';
}

export interface SmartParseDefaults {
  defaultKind: 'auto' | ParsedScoreKind;
  defaultDate: string;
  defaultSession?: 'morning' | 'afternoon';
  defaultPoints: number;
  defaultReason: string;
}

/**
 * Normalizes Vietnamese text (lowercase, strips diacritics, collapses spaces) for fuzzy name matching.
 */
export function normalizeVietnameseText(text: string): string {
  return String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Matches a raw name or student code string against the active class student roster.
 */
export function findBestStudentMatch(
  rawName: string,
  students: Student[],
  preferredId?: string
): { student: Student | null; confidence: 'high' | 'medium' | 'low' } {
  if (preferredId) {
    const exactById = students.find((s) => s.id === preferredId);
    if (exactById) return { student: exactById, confidence: 'high' };
  }

  const cleanNorm = normalizeVietnameseText(rawName);
  if (!cleanNorm || students.length === 0) {
    return { student: null, confidence: 'low' };
  }

  // 1. Exact full name or studentCode match
  for (const s of students) {
    const sNorm = normalizeVietnameseText(s.fullName);
    const codeNorm = normalizeVietnameseText(s.studentCode || '');
    if (sNorm === cleanNorm || (codeNorm && codeNorm === cleanNorm)) {
      return { student: s, confidence: 'high' };
    }
  }

  // 2. Suffix match (e.g., "Minh Khang" matches "Nguyễn Minh Khang") or substring containment
  const suffixMatches: Student[] = [];
  const containsMatches: Student[] = [];
  const rawTokens = cleanNorm.split(' ').filter(Boolean);

  for (const s of students) {
    const sNorm = normalizeVietnameseText(s.fullName);
    if (sNorm.endsWith(` ${cleanNorm}`) || cleanNorm.endsWith(` ${sNorm}`)) {
      suffixMatches.push(s);
    } else if (sNorm.includes(cleanNorm) || cleanNorm.includes(sNorm)) {
      containsMatches.push(s);
    }
  }

  if (suffixMatches.length === 1) {
    return { student: suffixMatches[0], confidence: 'high' };
  }
  if (containsMatches.length === 1) {
    return { student: containsMatches[0], confidence: 'medium' };
  }

  // 3. Token overlap scoring (handles slight OCR typos or reversed middle/last names)
  let bestStudent: Student | null = null;
  let bestScore = 0;
  let secondBestScore = 0;

  for (const s of students) {
    const sTokens = normalizeVietnameseText(s.fullName).split(' ').filter(Boolean);
    if (sTokens.length === 0) continue;

    let matchedTokens = 0;
    const sGivenName = sTokens[sTokens.length - 1];
    const rGivenName = rawTokens[rawTokens.length - 1];
    const givenNameBonus = sGivenName === rGivenName ? 0.45 : 0;

    for (const rt of rawTokens) {
      if (sTokens.includes(rt)) {
        matchedTokens += 1;
      }
    }

    const overlapRatio = matchedTokens / Math.max(rawTokens.length, 1);
    const coverageRatio = matchedTokens / Math.max(sTokens.length, 1);
    const score = overlapRatio * 0.65 + coverageRatio * 0.35 + givenNameBonus;

    if (score > bestScore) {
      secondBestScore = bestScore;
      bestScore = score;
      bestStudent = s;
    } else if (score > secondBestScore) {
      secondBestScore = score;
    }
  }

  if (bestStudent && bestScore >= 0.85 && bestScore - secondBestScore >= 0.12) {
    return { student: bestStudent, confidence: bestScore >= 1.1 ? 'high' : 'medium' };
  }
  if (bestStudent && bestScore >= 0.72) {
    return { student: bestStudent, confidence: 'low' };
  }

  return { student: null, confidence: 'low' };
}

const VIOLATION_KEYWORDS = [
  'vi pham',
  'di tre',
  'di muon',
  'tre hoc',
  'tre gio',
  'khong dong phuc',
  'sai dong phuc',
  'dong phuc',
  'trang phuc',
  'tac phong',
  'bang ten',
  'khuyen tai',
  'noi chuyen',
  'mat trat tu',
  'khong thuoc bai',
  'khong lam bai',
  'thieu bai',
  'lam viec rieng',
  'quen vo',
  'quen sach',
  'dien thoai',
  'an vat',
  'xa rac',
  'khong truc nhat',
  'ngu gat',
  'hoc yeu',
  'diem kem',
  'tru diem',
  'diem tru',
  'ky luat',
  'nhac nho',
  'bo tiet',
  'cup tiet',
  'noi tuc',
  'chui the',
  'vo le',
  'xuc pham',
  'danh nhau',
  'atgt',
  'thuoc la',
  'ma tuy',
  'lua doi',
  'gian lan',
  'bao cao sai',
  'khong dung lai',
];

const EXCUSED_ABSENCE_PATTERNS = [
  /\bvang\s+co\s+phep\b/,
  /\bnghi\s+co\s+phep\b/,
  /\bvang\s+phep\b/,
  /\bnghi\s+phep\b/,
  /\bco\s+phep\b/,
  /\bxin\s+phep\b/,
  /\bvang\s+cp\b/,
  /\bnghi\s+cp\b/,
  /\bcp\b/,
  /\bvang\s+p\b/,
  /\bnghi\s+p\b/,
  /\bco\s+don\b/,
];

const UNEXCUSED_ABSENCE_PATTERNS = [
  /\bvang\s+khong\s+phep\b/,
  /\bnghi\s+khong\s+phep\b/,
  /\bkhong\s+phep\b/,
  /\bvang\s+kp\b/,
  /\bnghi\s+kp\b/,
  /\bkp\b/,
  /\bvang\s+k\b/,
  /\bnghi\s+k\b/,
  /\btron\s+hoc\b/,
  /\bvang\s+hoc\b/,
  /\bnghi\s+hoc\b/,
];

const ACHIEVEMENT_KEYWORDS = [
  'khen thuong',
  'thanh tich',
  'phat bieu',
  'xay dung bai',
  'diem tot',
  'diem cao',
  'diem 8',
  'diem 9',
  'diem 10',
  'hoa diem tot',
  'hoa diem 10',
  'tich cuc',
  'guong mau',
  'giup ban',
  'nhat duoc',
  'cua roi',
  'phong trao',
  'lao dong cong ich',
  'van nghe',
  'the thao',
  'bao tuong',
  'hsg',
  'hoc sinh gioi',
  'dat giai',
  'cong diem',
  'diem cong',
  'diem thuong',
  'xuat sac',
  'tuyen duong',
  'tu nguyen truc nhat',
  'ho tro giao vien',
  'ho tro gv',
  'phuc hoi diem',
];

const SUBJECT_OR_EXAM_CONTEXT_REGEX =
  /\b(mon|toan|ngu van|van|tieng anh|anh|vat ly|vat li|ly|li|hoa|hoa hoc|sinh|sinh hoc|lich su|su|dia|dia ly|dia li|gdcd|ktpl|kinh te|phap luat|tin|tin hoc|cong nghe|gdtc|the duc|gdqp|quoc phong|hdtn|gddp|kiem tra|tra bai|mieng|thuong xuyen|15p|15 phut|1 tiet|giua ky|cuoi ky|bai tap)\b/i;

/**
 * Extracts a 0–10 academic test/subject grade (e.g., "8 điểm môn Toán học", "7,5 điểm Văn", "điểm 9 kiểm tra miệng")
 * WITHOUT confusing explicit emulation score deltas like "+2đ", "-3 điểm", "trừ 5đ", "cộng 3 điểm".
 */
export function extractAcademicGrade(text: string): number | null {
  const raw = String(text || '').trim();
  if (!raw) return null;

  const norm = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase();

  // Pattern A: "<number> diem <subject/exam>" (e.g., "8 diem mon toan hoc", "7,5 diem van", "10d kiem tra")
  const patternA =
    /(?:^|[\s,;:–—(])(?![+-])(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:diem|d)\s+(?:mon|toan|ngu van|van|tieng anh|anh|vat ly|vat li|ly|li|hoa|sinh|lich su|su|dia|gdcd|ktpl|tin|cong nghe|gdtc|gdqp|hdtn|gddp|kiem tra|kt\b|tra bai|mieng|thuong xuyen|15p|15 phut|1 tiet|giua ky|cuoi ky)/i;
  const matchA = norm.match(patternA);
  if (matchA) {
    // Ensure not preceded by "cong" / "tru" / "thuong" / "phat"
    const prefix = norm.slice(0, matchA.index || 0).trim();
    if (!/(?:cong|tru|thuong|phat|[+-])$/.test(prefix)) {
      const val = parseFloat(matchA[1].replace(',', '.'));
      if (!Number.isNaN(val) && val >= 0 && val <= 10) return val;
    }
  }

  // Pattern B: "diem <number>" (e.g., "dat diem 8", "diem 9 mon ly", "diem 7.5 toan", "diem 4 kiem tra")
  const patternB = /(?:^|[\s,;:–—(])diem\s+(\d{1,2}(?:[.,]\d{1,2})?)(?=\s|$|[.,;):–—-])/i;
  const matchB = norm.match(patternB);
  if (matchB) {
    const val = parseFloat(matchB[1].replace(',', '.'));
    if (!Number.isNaN(val) && val >= 0 && val <= 10) return val;
  }

  // Pattern C: "<subject/exam> ... <number> diem" (e.g., "mon toan 8 diem", "tra bai 7 diem", "kt mieng: 9.5 diem")
  if (SUBJECT_OR_EXAM_CONTEXT_REGEX.test(norm)) {
    const patternC = /(?:^|[\s,;:–—(])(?![+-])(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:diem|d)(?=\s|$|[.,;):–—-])/i;
    const matchC = norm.match(patternC);
    if (matchC) {
      const prefix = norm.slice(0, matchC.index || 0).trim();
      if (!/(?:cong|tru|thuong|phat|[+-])$/.test(prefix)) {
        const val = parseFloat(matchC[1].replace(',', '.'));
        if (!Number.isNaN(val) && val >= 0 && val <= 10) return val;
      }
    }
  }

  return null;
}

/**
 * Evaluates a line/reason according to Quyết định số 88/QĐ-THPTQT (Trường THPT Quốc Thái):
 * - Điểm kiểm tra / môn học (thang 10):
 *   + 8, 9, 10 điểm => Điều 6 QĐ 88: Khen thưởng (+2 điểm)
 *   + 5 đến dưới 8 điểm (VD: 7 điểm môn Toán học) => Không cộng, không trừ (0 điểm, 'neutral')
 *   + Dưới 5 điểm (0–4.9 điểm) => Điều 5 QĐ 88: Không thuộc bài (-3 điểm)
 * - Điểm danh:
 *   + Vắng có phép => 0 điểm ('absent_excused')
 *   + Vắng không phép => -10 điểm ('absent_unexcused')
 * - Các lỗi Điều 5 và khen thưởng Điều 6–7 theo đúng mức điểm chuẩn QĐ 88.
 */
export function evaluateDecision88Rule(
  text: string,
  options?: {
    explicitSign?: '+' | '-' | null;
    explicitPoints?: number | null;
    sectionKind?: 'auto' | ParsedScoreKind;
    defaultPoints?: number;
  }
): {
  kind: ParsedScoreKind;
  points: number;
  selected: boolean;
  ruleTag?: string;
} {
  const raw = String(text || '').trim();
  const norm = normalizeVietnameseText(raw);
  const explicitSign = options?.explicitSign ?? null;
  const explicitPoints = options?.explicitPoints ?? null;
  const sectionKind = options?.sectionKind ?? 'auto';
  const fallbackPts = Math.max(1, Math.min(100, Number(options?.defaultPoints) || 2));

  // 1. Vắng có phép / không phép (ưu tiên cao nhất — tự động điểm danh)
  const absenceKind = detectAbsenceKind(raw);
  if (absenceKind === 'absent_excused') {
    return {
      kind: 'absent_excused',
      points: 0,
      selected: true,
      ruleTag: 'Điểm danh: Vắng có phép (0đ)',
    };
  }
  if (absenceKind === 'absent_unexcused') {
    return {
      kind: 'absent_unexcused',
      points: 10,
      selected: true,
      ruleTag: 'Điều 5 QĐ 88: Vắng không phép (-10đ)',
    };
  }

  // 2. Điểm kiểm tra / trả bài / môn học (thang 10) theo Điều 6 & Điều 5 QĐ 88
  if (!explicitSign) {
    const academicGrade = extractAcademicGrade(raw);
    if (academicGrade !== null) {
      if (academicGrade >= 8) {
        return {
          kind: 'achievement',
          points: 2,
          selected: true,
          ruleTag: 'Điều 6 QĐ 88: Điểm 8–10 (+2đ)',
        };
      }
      if (academicGrade >= 5) {
        return {
          kind: 'neutral',
          points: 0,
          selected: false,
          ruleTag: 'QĐ 88: Điểm 5–7 (0đ, không cộng/trừ)',
        };
      }
      return {
        kind: 'violation',
        points: 3,
        selected: true,
        ruleTag: 'Điều 5 QĐ 88: Điểm dưới 5 / không thuộc bài (-3đ)',
      };
    }
  }

  // 3. Nếu ghi rõ dấu (+/-) và điểm thi đua cụ thể
  if (explicitSign === '+') {
    return {
      kind: 'achievement',
      points: Math.max(1, Math.min(100, explicitPoints || fallbackPts)),
      selected: true,
    };
  }
  if (explicitSign === '-') {
    return {
      kind: sectionKind === 'absent_unexcused' ? 'absent_unexcused' : 'violation',
      points:
        sectionKind === 'absent_unexcused'
          ? 10
          : Math.max(1, Math.min(100, explicitPoints || fallbackPts)),
      selected: true,
    };
  }

  // 4. Tra cứu bảng tiêu chí chuẩn Điều 5 (Vi phạm) Quyết định 88/QĐ-THPTQT
  if (/(danh nhau|atgt|an toan giao thong|thuoc la|ma tuy|lua doi|vi pham phap luat)/.test(norm)) {
    return { kind: 'violation', points: explicitPoints || 50, selected: true };
  }
  if (/(vo le|xuc pham)/.test(norm)) {
    return { kind: 'violation', points: explicitPoints || 50, selected: true };
  }
  if (/(dien thoai|dt).{0,20}(kiem tra|gian lan)|(gian lan).{0,20}(kiem tra|thi)/.test(norm)) {
    return { kind: 'violation', points: explicitPoints || 20, selected: true };
  }
  if (/(bao cao sai|sai ho ten|khong dung lai)/.test(norm)) {
    return { kind: 'violation', points: explicitPoints || 10, selected: true };
  }
  if (/(dien thoai|su dung dt|dung dt)/.test(norm)) {
    return { kind: 'violation', points: explicitPoints || 5, selected: true };
  }
  if (/(noi tuc|chui the)/.test(norm)) {
    return { kind: 'violation', points: explicitPoints || 5, selected: true };
  }
  if (/(tre hoc|di tre|di muon).{0,20}(vao lop|trong gio)/.test(norm)) {
    return { kind: 'violation', points: explicitPoints || 3, selected: true };
  }
  if (/(khong thuoc bai|khong lam bai|thieu bai|lam viec rieng|khong chuan bi bai|quen vo|quen sach)/.test(norm)) {
    return { kind: 'violation', points: explicitPoints || 3, selected: true };
  }
  if (/(dong phuc|trang phuc|tac phong|xa rac|khuyen tai|bang ten)/.test(norm)) {
    return { kind: 'violation', points: explicitPoints || 3, selected: true };
  }
  if (/(di tre|di muon|tre hoc|tre gio|truc cong)/.test(norm)) {
    return { kind: 'violation', points: explicitPoints || 2, selected: true };
  }
  if (/(mat trat tu|noi chuyen|ngu gat)/.test(norm)) {
    return { kind: 'violation', points: explicitPoints || 2, selected: true };
  }

  // 5. Tra cứu bảng tiêu chí chuẩn Điều 6 & 7 (Khen thưởng / Phục hồi) Quyết định 88/QĐ-THPTQT
  if (/(cap tinh|quoc gia|hsg tinh|giai tinh)/.test(norm)) {
    return { kind: 'achievement', points: explicitPoints || 15, selected: true };
  }
  if (/(giai.{0,20}cap truong|dat giai|giai nhat|giai nhi|giai ba|van nghe|the thao|bao tuong)/.test(norm)) {
    return { kind: 'achievement', points: explicitPoints || 5, selected: true };
  }
  if (/(nhat duoc|cua roi|lao dong cong ich|phong trao|ho tro giao vien|ho tro gv|ho tro lop)/.test(norm)) {
    return { kind: 'achievement', points: explicitPoints || 3, selected: true };
  }
  if (/(tu nguyen truc nhat|don ve sinh|hoa diem 10|hoa diem tot|diem 8|diem 9|diem 10|diem cao|diem tot)/.test(norm)) {
    return { kind: 'achievement', points: explicitPoints || 2, selected: true };
  }
  if (/(phat bieu|xay dung bai|tich cuc|guong mau|giup ban|tuyen duong|khen thuong|thanh tich|xuat sac)/.test(norm)) {
    return { kind: 'achievement', points: explicitPoints || 1, selected: true };
  }

  // 6. Fallback keyword / section classification
  const hasAch = ACHIEVEMENT_KEYWORDS.some((kw) => norm.includes(kw));
  const hasVio = VIOLATION_KEYWORDS.some((kw) => norm.includes(kw));
  if (hasAch && !hasVio) {
    return { kind: 'achievement', points: explicitPoints || fallbackPts, selected: true };
  }
  if (hasVio && !hasAch) {
    return { kind: 'violation', points: explicitPoints || fallbackPts, selected: true };
  }

  if (sectionKind === 'absent_excused') {
    return { kind: 'absent_excused', points: 0, selected: true };
  }
  if (sectionKind === 'absent_unexcused') {
    return { kind: 'absent_unexcused', points: 10, selected: true };
  }
  if (sectionKind === 'neutral') {
    return { kind: 'neutral', points: 0, selected: false };
  }
  if (sectionKind === 'achievement') {
    return { kind: 'achievement', points: explicitPoints || fallbackPts, selected: true };
  }

  return { kind: 'violation', points: explicitPoints || fallbackPts, selected: true };
}

function stripWeekdayTokens(text: string): string {
  return String(text || '')
    .replace(/\(\s*(?:thứ\s*[2-7]|t[2-7]|chủ\s*nhật|cn)\s*\)/gi, ' ')
    .replace(/\s+[-–—|]\s+(?:[-–—|]\s+)+/g, ' - ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function extractDateFromText(line: string, defaultDate: string): { date: string; cleaned: string } {
  const defaultYear = defaultDate.slice(0, 4) || String(new Date().getFullYear());

  // YYYY-MM-DD
  const isoMatch = line.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const d = `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
    return { date: d, cleaned: stripWeekdayTokens(line.replace(isoMatch[0], ' ')) };
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const vnFull = line.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/);
  if (vnFull) {
    const day = Number(vnFull[1]);
    const month = Number(vnFull[2]);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      const d = `${vnFull[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return { date: d, cleaned: stripWeekdayTokens(line.replace(vnFull[0], ' ')) };
    }
  }

  // DD/MM (assume defaultYear)
  const vnShort = line.match(/(?:ngày\s*)?\b(\d{1,2})\/(\d{1,2})\b/i);
  if (vnShort) {
    const day = Number(vnShort[1]);
    const month = Number(vnShort[2]);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      const d = `${defaultYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return { date: d, cleaned: stripWeekdayTokens(line.replace(vnShort[0], ' ')) };
    }
  }

  return { date: defaultDate, cleaned: line };
}

/**
 * Extracts ONLY explicit emulation points (e.g., "+5đ", "-2 điểm", "cộng 3đ", "trừ 5 điểm").
 * Deliberately leaves academic grades like "8 điểm môn Toán học" untouched so they are
 * evaluated via Quyết định 88/QĐ-THPTQT (8–10 => +2đ, 5–7 => 0đ, <5 => -3đ).
 */
function extractPointsAndSign(text: string): {
  points: number | null;
  sign: '+' | '-' | null;
  cleaned: string;
} {
  // Match explicit signed words like "cộng 3đ", "thưởng 5 điểm", "trừ 2đ", "phạt 5 điểm"
  const signedWordMatch = text.match(/(cộng|cong|thưởng|thuong|trừ|tru|phạt|phat)\s*(\d{1,3})\s*(?:đ|diem|điểm)?\b/i);
  if (signedWordMatch) {
    const word = normalizeVietnameseText(signedWordMatch[1]);
    const sign: '+' | '-' = word.startsWith('tru') || word.startsWith('phat') ? '-' : '+';
    const pts = Math.max(1, Math.min(100, Number(signedWordMatch[2]) || 2));
    return { points: pts, sign, cleaned: text.replace(signedWordMatch[0], ' ').replace(/\s{2,}/g, ' ').trim() };
  }

  // Match explicit +/- signed numbers with NO space between sign and number (e.g. "+5đ", "-2 điểm", "(-10đ)")
  // so separator dashes like "Tên HS - 8 điểm môn Toán" are NEVER mistaken for negative points!
  const signedNumMatch = text.match(/(?:^|[\s,:(])([+-])(\d{1,3})\s*(?:đ|d|diem|điểm)?(?=\s|$|[.,;)])/i);
  if (signedNumMatch) {
    const sign = signedNumMatch[1] as '+' | '-';
    const pts = Math.max(1, Math.min(100, Number(signedNumMatch[2]) || 2));
    const tokenToRemove = `${signedNumMatch[1]}${signedNumMatch[2]}`;
    const fullToken = signedNumMatch[0].replace(/^[\s,:(]+/, '');
    return {
      points: pts,
      sign,
      cleaned: text.replace(fullToken || tokenToRemove, ' ').replace(/\s{2,}/g, ' ').trim(),
    };
  }

  // Do NOT strip unsigned "X điểm" when it is an academic subject/exam grade!
  if (extractAcademicGrade(text) !== null) {
    return { points: null, sign: null, cleaned: text };
  }

  // Unsigned emulation points (only when clearly not a subject/exam grade, e.g. "Đi trễ 2đ")
  const unsignedPtsMatch = text.match(/\b(\d{1,2})\s*(?:đ|diem|điểm)\b/i);
  if (unsignedPtsMatch) {
    const numVal = Number(unsignedPtsMatch[1]);
    // Only treat as explicit emulation points if there is no subject context
    if (!SUBJECT_OR_EXAM_CONTEXT_REGEX.test(normalizeVietnameseText(text)) && numVal >= 1 && numVal <= 100) {
      return {
        points: numVal,
        sign: null,
        cleaned: text.replace(unsignedPtsMatch[0], ' ').replace(/\s{2,}/g, ' ').trim(),
      };
    }
  }

  return { points: null, sign: null, cleaned: text };
}

function detectSession(
  text: string,
  defaultSession: 'morning' | 'afternoon' = 'morning'
): 'morning' | 'afternoon' {
  const norm = normalizeVietnameseText(text);
  if (/\bbuoi\s+chieu\b|\bchieu\b/.test(norm)) return 'afternoon';
  if (/\bbuoi\s+sang\b|\bsang\b/.test(norm)) return 'morning';
  return defaultSession;
}

export function detectAbsenceKind(text: string): 'absent_excused' | 'absent_unexcused' | null {
  const raw = String(text || '');
  const norm = normalizeVietnameseText(raw);
  // Check explicit bracket shorthand like "(P)" / "(CP)" vs "(K)" / "(KP)"
  if (/\(\s*(?:c?p)\s*\)/i.test(raw) || EXCUSED_ABSENCE_PATTERNS.some((rx) => rx.test(norm))) {
    return 'absent_excused';
  }
  if (/\(\s*(?:k?p|k)\s*\)/i.test(raw) || UNEXCUSED_ABSENCE_PATTERNS.some((rx) => rx.test(norm))) {
    return 'absent_unexcused';
  }
  if (/\bvang\b/.test(norm)) {
    return 'absent_unexcused';
  }
  return null;
}

export function getDefaultReasonForKind(kind: ParsedScoreKind): string {
  if (kind === 'absent_excused') return 'Vắng học có phép';
  if (kind === 'absent_unexcused') return 'Vắng học không phép';
  if (kind === 'neutral') return 'Không thuộc diện cộng/trừ theo QĐ 88';
  if (kind === 'achievement') return 'Khen thưởng học tập / nề nếp';
  return 'Vi phạm nề nếp';
}

/**
 * Instant client-side parser for pasted Vietnamese lists (Zalo, Excel, Word, Notes).
 * Follows Quyết định số 88/QĐ-THPTQT (Trường THPT Quốc Thái) and matches names against the active class roster.
 */
export function parsePastedScoreList(
  rawText: string,
  students: Student[],
  defaults: SmartParseDefaults
): ParsedScoreDraft[] {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const drafts: ParsedScoreDraft[] = [];
  let activeDate = defaults.defaultDate || new Date().toISOString().split('T')[0];
  let activeSession: 'morning' | 'afternoon' = defaults.defaultSession || 'morning';
  let activeKind: 'auto' | ParsedScoreKind = defaults.defaultKind;
  const activeSectionReason = defaults.defaultReason || '';

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    // Check if this line is a section header (e.g., "VI PHẠM NGÀY 12/12:", "VẮNG CÓ PHÉP:", "KHEN THƯỞNG:")
    const normLine = normalizeVietnameseText(line);
    const { date: lineDate, cleaned: lineWithoutDate } = extractDateFromText(line, activeDate);
    const lineSession = detectSession(line, activeSession);
    if (
      lineDate !== activeDate &&
      normalizeVietnameseText(lineWithoutDate).replace(/ngay|buoi|sang|chieu|thu\s*[2-7]/g, '').trim().length <= 2
    ) {
      activeDate = lineDate;
      activeSession = lineSession;
      continue;
    }

    const hasRowSeparator = line.includes('\t') || /\s+[-–—|]\s+/.test(line);
    const headerHasNoStudent = !hasRowSeparator && line.length < 65 && !findBestStudentMatch(line, students).student;
    const colonInHeader = line.indexOf(':');
    const hasRightSideStudents = colonInHeader > 0 && line.slice(colonInHeader + 1).trim().length > 0;

    if (headerHasNoStudent && !hasRightSideStudents) {
      if (
        /^(?:danh sach\s+)?(?:vang|nghi)\s+(?:hoc\s+)?(?:co phep|phep|cp\b|p\b)/.test(normLine)
      ) {
        activeKind = 'absent_excused';
        if (lineDate !== activeDate) activeDate = lineDate;
        activeSession = lineSession;
        continue;
      }
      if (
        /^(?:danh sach\s+)?(?:vang|nghi)\s+(?:hoc\s+)?(?:khong phep|kp\b|k\b)/.test(normLine)
      ) {
        activeKind = 'absent_unexcused';
        if (lineDate !== activeDate) activeDate = lineDate;
        activeSession = lineSession;
        continue;
      }
      if (
        normLine.startsWith('vi pham') ||
        normLine.startsWith('danh sach vi pham') ||
        normLine.startsWith('diem tru')
      ) {
        activeKind = 'violation';
        if (lineDate !== activeDate) activeDate = lineDate;
        activeSession = lineSession;
        continue;
      }
      if (
        normLine.startsWith('khen thuong') ||
        normLine.startsWith('danh sach khen thuong') ||
        normLine.startsWith('thanh tich') ||
        normLine.startsWith('diem cong')
      ) {
        activeKind = 'achievement';
        if (lineDate !== activeDate) activeDate = lineDate;
        activeSession = lineSession;
        continue;
      }
    }

    // Skip obvious Word document banners & table header rows (when no student matches)
    const isLikelyTableOrDocHeader =
      !findBestStudentMatch(line, students).student &&
      (/(?:ho\s*va\s*ten|ho\s*ten|ten\s*hoc\s*sinh)/.test(normLine) &&
        /(?:stt|ngay|noi\s*dung|ly\s*do|vi\s*pham|ghi\s*chu|diem|loai|xep\s*loai)/.test(normLine) ||
        /^(?:cong hoa xa hoi|doc lap tu do|so giao duc|truong thpt|nam hoc|lop\s+\d+[a-z]\d+|so theo doi|bao cao thi dua|tong hop thi dua)/.test(
          normLine
        ));
    if (isLikelyTableOrDocHeader) {
      if (lineDate !== activeDate) activeDate = lineDate;
      continue;
    }

    // Strip leading numbering / bullets (e.g. "1.", "2)", "-", "•", "*")
    line = line.replace(/^\s*(?:\d+[.):\-\s]+|[-•*+]\s+)/, '').trim();
    if (!line) continue;

    // Handle grouped format: "Vắng có phép: Nguyễn Văn An, Trần Thị Bình" or "Đi trễ (-2đ): An, Bình"
    const colonIdx = line.indexOf(':');
    if (colonIdx > 1 && colonIdx < 60 && !line.includes('\t')) {
      const left = line.slice(0, colonIdx).trim();
      const right = line.slice(colonIdx + 1).trim();
      const leftMatch = findBestStudentMatch(left, students);
      if (!leftMatch.student && right.length > 0) {
        const { date: groupDate, cleaned: leftNoDate } = extractDateFromText(left, activeDate);
        const groupSession = detectSession(left, activeSession);
        const { points: groupPts, sign: groupSign, cleaned: leftReason } = extractPointsAndSign(leftNoDate);
        const groupEval = evaluateDecision88Rule(leftNoDate, {
          explicitSign: groupSign,
          explicitPoints: groupPts,
          sectionKind: activeKind,
          defaultPoints: defaults.defaultPoints,
        });
        const studentChunks = right
          .split(/[,;]+/)
          .map((s) => s.trim())
          .filter(Boolean);

        if (studentChunks.length > 0) {
          for (const chunk of studentChunks) {
            const { points: itemPts, sign: itemSign, cleaned: nameClean } = extractPointsAndSign(chunk);
            const itemEval = evaluateDecision88Rule(`${leftReason} ${chunk}`, {
              explicitSign: itemSign || groupSign,
              explicitPoints: itemPts ?? groupPts,
              sectionKind: groupEval.kind,
              defaultPoints: defaults.defaultPoints,
            });
            const cleanedNameForMatch = nameClean
              .replace(/\(\s*(?:c?p|k?p|k|có phép|không phép)\s*\)/gi, '')
              .replace(/\b(?:vắng|nghỉ)?\s*(?:có phép|không phép|cp|kp)\b/gi, '')
              .trim();
            const match = findBestStudentMatch(cleanedNameForMatch || nameClean, students);
            const reasonText =
              leftReason.replace(/[:\-–—]+$/, '').trim() ||
              activeSectionReason ||
              getDefaultReasonForKind(itemEval.kind);

            drafts.push({
              id: `draft-${Date.now()}-${drafts.length}-${Math.random().toString(36).slice(2, 6)}`,
              selected: itemEval.selected,
              kind: itemEval.kind,
              rawStudentName: cleanedNameForMatch || nameClean || chunk,
              matchedStudentId: match.student?.id || '',
              date: groupDate,
              session: detectSession(chunk, groupSession),
              titleOrType: reasonText.slice(0, 80),
              content: reasonText,
              points: itemEval.points,
              confidence: match.confidence,
            });
          }
          continue;
        }
      }
    }

    // Standard single-row format (Excel tabs, " - ", " – ", " | ", or comma separated)
    // Split into namePart & reasonPart BEFORE extracting +/- emulation points so separator dashes never collide!
    const { date: parsedDate, cleaned: noDateLine } = extractDateFromText(line, activeDate);
    const parsedSession = detectSession(line, activeSession);

    let namePart = noDateLine;
    let rawReasonPart = '';

    if (noDateLine.includes('\t')) {
      const cols = noDateLine
        .split('\t')
        .map((c) => c.trim())
        .filter(Boolean);
      const startCol = cols.length > 1 && /^\d+$/.test(cols[0]) ? 1 : 0;
      namePart = cols[startCol] || '';
      rawReasonPart = cols.slice(startCol + 1).join(' - ');
    } else if (/\s+[-–—|]\s+/.test(noDateLine)) {
      const parts = noDateLine
        .split(/\s+[-–—|]\s+/)
        .map((p) => p.trim())
        .filter(Boolean);
      namePart = parts[0] || '';
      rawReasonPart = parts.slice(1).join(' - ');
    } else if (noDateLine.includes(',')) {
      const { points: linePts, sign: lineSign, cleaned: noPtsComma } = extractPointsAndSign(noDateLine);
      const parts = noPtsComma
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean);
      const allPartsAreStudents =
        parts.length >= 2 && parts.every((p) => Boolean(findBestStudentMatch(p, students).student));
      if (allPartsAreStudents) {
        const evalRes = evaluateDecision88Rule(line, {
          explicitSign: lineSign,
          explicitPoints: linePts,
          sectionKind: activeKind,
          defaultPoints: defaults.defaultPoints,
        });
        const fallbackReason = activeSectionReason || getDefaultReasonForKind(evalRes.kind);
        for (const p of parts) {
          const match = findBestStudentMatch(p, students);
          drafts.push({
            id: `draft-${Date.now()}-${drafts.length}-${Math.random().toString(36).slice(2, 6)}`,
            selected: evalRes.selected,
            kind: evalRes.kind,
            rawStudentName: p,
            matchedStudentId: match.student?.id || '',
            date: parsedDate,
            session: parsedSession,
            titleOrType: fallbackReason.slice(0, 80),
            content: fallbackReason,
            points: evalRes.points,
            confidence: match.confidence,
          });
        }
        continue;
      }
      namePart = parts[0] || '';
      rawReasonPart = parts.slice(1).join(', ');
    } else if (colonIdx > 0) {
      const cIdx = noDateLine.indexOf(':');
      if (cIdx > 0) {
        namePart = noDateLine.slice(0, cIdx).trim();
        rawReasonPart = noDateLine.slice(cIdx + 1).trim();
      }
    } else {
      // Handle single-line shorthand like "Nguyễn Văn An (CP)" or "Trần Thị Bình vắng không phép" or "Võ Thị Mai +5đ Phát biểu"
      const inlineAbsenceMatch = noDateLine.match(
        /(\(\s*(?:c?p|k?p|k|có phép|không phép)\s*\)|(?:vắng|nghỉ)\s*(?:học\s*)?(?:có phép|không phép|cp|kp|phép).*)$/i
      );
      const inlineSignedMatch = noDateLine.match(/(\s+[+-]\d{1,3}\s*(?:đ|d|diem|điểm)?.*)$/i);
      if (inlineAbsenceMatch && inlineAbsenceMatch.index && inlineAbsenceMatch.index > 1) {
        namePart = noDateLine.slice(0, inlineAbsenceMatch.index).trim();
        rawReasonPart = inlineAbsenceMatch[1].trim();
      } else if (inlineSignedMatch && inlineSignedMatch.index && inlineSignedMatch.index > 1) {
        namePart = noDateLine.slice(0, inlineSignedMatch.index).trim();
        rawReasonPart = inlineSignedMatch[1].trim();
      }
    }

    const { points: parsedPts, sign: parsedSign, cleaned: cleanedReasonPart } = extractPointsAndSign(
      rawReasonPart || noDateLine
    );

    const match = findBestStudentMatch(namePart, students);
    const evalRes = evaluateDecision88Rule(rawReasonPart || noDateLine, {
      explicitSign: parsedSign,
      explicitPoints: parsedPts,
      sectionKind: activeKind,
      defaultPoints: defaults.defaultPoints,
    });

    const reasonBase = rawReasonPart
      ? (extractAcademicGrade(rawReasonPart) !== null ? rawReasonPart : cleanedReasonPart)
      : '';
    const cleanedReason = reasonBase.replace(/^[-–—:,\s]+/, '').trim();
    const finalReason = cleanedReason || activeSectionReason || getDefaultReasonForKind(evalRes.kind);

    drafts.push({
      id: `draft-${Date.now()}-${drafts.length}-${Math.random().toString(36).slice(2, 6)}`,
      selected: evalRes.selected,
      kind: evalRes.kind,
      rawStudentName: namePart || line,
      matchedStudentId: match.student?.id || '',
      date: parsedDate,
      session: parsedSession,
      titleOrType: finalReason.slice(0, 80),
      content: finalReason,
      points: evalRes.points,
      confidence: match.confidence,
    });
  }

  return drafts;
}

/**
 * Compresses and resizes an uploaded/captured photo on an HTML canvas (max 1600px, JPEG 0.85)
 * so it uploads fast on mobile networks and stays safely below serverless payload limits.
 */
export function compressImageForAI(
  file: File | Blob,
  maxDim = 1600,
  quality = 0.86
): Promise<{
  base64: string;
  mimeType: string;
  previewUrl: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh này.'));
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('Tệp không phải là định dạng hình ảnh hợp lệ.'));
      img.onload = () => {
        const MAX_DIM = maxDim;
        let { width, height } = img;
        if (width > MAX_DIM || height > MAX_DIM) {
          if (width >= height) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          } else {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          const base64 = dataUrl.split(',')[1] || '';
          resolve({ base64, mimeType: file.type || 'image/jpeg', previewUrl: dataUrl });
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        const compressedUrl = canvas.toDataURL('image/jpeg', quality);
        const base64 = compressedUrl.split(',')[1] || '';
        resolve({
          base64,
          mimeType: 'image/jpeg',
          previewUrl: compressedUrl,
        });
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

function extractParagraphXmlText(pEl: Element): string {
  const chunks: string[] = [];
  const walk = (node: Node) => {
    if (node.nodeType === 1) {
      const el = node as Element;
      const local = (el.localName || el.nodeName.split(':').pop() || '').toLowerCase();
      if (local === 't') {
        chunks.push(el.textContent || '');
        return;
      }
      if (local === 'tab') {
        chunks.push('\t');
        return;
      }
      if (local === 'br' || local === 'cr') {
        chunks.push('\n');
        return;
      }
    }
    for (let i = 0; i < node.childNodes.length; i++) {
      walk(node.childNodes[i]);
    }
  };
  walk(pEl);
  return chunks.join('').replace(/\u00A0/g, ' ').trim();
}

function isTableHeaderLine(line: string): boolean {
  const norm = normalizeVietnameseText(line);
  return (
    /(?:ho\s*va\s*ten|ho\s*ten|ten\s*hoc\s*sinh)/.test(norm) &&
    /(?:stt|ngay|noi\s*dung|ly\s*do|vi\s*pham|ghi\s*chu|diem|loai|xep\s*loai)/.test(norm)
  );
}

/**
 * Extracts clean line-by-line text (preserving both paragraphs and Word table rows as tab-separated columns)
 * from an uploaded .docx, HTML-based .doc, or .txt file directly in the browser.
 */
export async function extractTextFromWordFile(file: File): Promise<string> {
  const fileName = (file?.name || '').toLowerCase();

  if (fileName.endsWith('.txt')) {
    const text = await file.text();
    const cleaned = text.replace(/\r\n/g, '\n').trim();
    if (!cleaned) throw new Error('Tệp văn bản trống, không có dữ liệu học sinh.');
    return cleaned;
  }

  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);

  // Check ZIP magic bytes "PK" (standard .docx OpenXML format)
  const isZipDocx = bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b;

  if (isZipDocx) {
    const zip = await JSZip.loadAsync(buffer);
    const docEntry = zip.file('word/document.xml');
    if (!docEntry) {
      throw new Error('Tệp .docx không hợp lệ hoặc không chứa nội dung văn bản (word/document.xml).');
    }
    const xmlStr = await docEntry.async('string');
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlStr, 'application/xml');
    const body =
      xmlDoc.getElementsByTagName('w:body')[0] ||
      xmlDoc.getElementsByTagName('body')[0] ||
      xmlDoc.documentElement;

    const lines: string[] = [];

    const collectBlock = (el: Element) => {
      const local = (el.localName || el.nodeName.split(':').pop() || '').toLowerCase();
      if (local === 'p') {
        const text = extractParagraphXmlText(el);
        if (text) {
          text
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean)
            .forEach((l) => lines.push(l));
        }
        return;
      }
      if (local === 'tbl') {
        for (let r = 0; r < el.children.length; r++) {
          const rowEl = el.children[r];
          const rLocal = (rowEl.localName || rowEl.nodeName.split(':').pop() || '').toLowerCase();
          if (rLocal !== 'tr') continue;
          const cells: string[] = [];
          for (let c = 0; c < rowEl.children.length; c++) {
            const cellEl = rowEl.children[c];
            const cLocal = (cellEl.localName || cellEl.nodeName.split(':').pop() || '').toLowerCase();
            if (cLocal !== 'tc') continue;
            const cellParagraphs: string[] = [];
            for (let p = 0; p < cellEl.children.length; p++) {
              const pNode = cellEl.children[p];
              const pLocal = (pNode.localName || pNode.nodeName.split(':').pop() || '').toLowerCase();
              if (pLocal === 'p') {
                const pText = extractParagraphXmlText(pNode);
                if (pText) cellParagraphs.push(pText);
              }
            }
            const joinedCell = cellParagraphs.join(' - ').replace(/\s+/g, ' ').trim();
            if (joinedCell) cells.push(joinedCell);
          }
          if (cells.length > 0) {
            const rowLine = cells.join('\t');
            if (!isTableHeaderLine(rowLine)) {
              lines.push(rowLine);
            }
          }
        }
        return;
      }
      // Recurse into containers (e.g. w:sdt, w:sdtContent)
      for (let i = 0; i < el.children.length; i++) {
        collectBlock(el.children[i]);
      }
    };

    for (let i = 0; i < body.children.length; i++) {
      collectBlock(body.children[i]);
    }

    const result = lines.join('\n').trim();
    if (!result) {
      throw new Error('Không tìm thấy nội dung chữ trong file Word này. Vui lòng kiểm tra lại file.');
    }
    return result;
  }

  // Fallback for HTML-saved .doc files (commonly exported from web portals)
  const decodedText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  if (/<html|<body|<table|<p[\s>]/i.test(decodedText)) {
    const parser = new DOMParser();
    const htmlDoc = parser.parseFromString(decodedText, 'text/html');
    const lines: string[] = [];

    const tables = Array.from(htmlDoc.querySelectorAll('table'));
    if (tables.length > 0) {
      tables.forEach((tbl) => {
        Array.from(tbl.querySelectorAll('tr')).forEach((tr) => {
          const cells = Array.from(tr.querySelectorAll('th, td'))
            .map((td) => (td.textContent || '').replace(/\s+/g, ' ').trim())
            .filter(Boolean);
          if (cells.length > 0) {
            const rowLine = cells.join('\t');
            if (!isTableHeaderLine(rowLine)) lines.push(rowLine);
          }
        });
      });
    } else {
      Array.from(htmlDoc.querySelectorAll('p, li, div')).forEach((el) => {
        if (el.children.length === 0 || el.tagName === 'P' || el.tagName === 'LI') {
          const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
          if (t) lines.push(t);
        }
      });
    }

    const htmlResult = lines.join('\n').trim();
    if (htmlResult) return htmlResult;
  }

  // Legacy Word 97-2003 binary OLE (.doc)
  throw new Error(
    'Tệp .doc định dạng Word cũ (97-2003) chưa hỗ trợ đọc trực tiếp trên trình duyệt. Vui lòng mở file bằng Word rồi chọn Lưu dưới dạng .docx (File → Save As → .docx) hoặc sao chép và dán trực tiếp vào ô bên dưới.'
  );
}

