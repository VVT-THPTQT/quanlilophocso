import { CompetitionLog, Student, Violation } from '../types';

export interface DuplicateViolationMatch {
  studentId: string;
  studentName: string;
  date: string;
  existingId: string;
  existingSource: 'violation' | 'competitionLog' | 'batch';
  existingType: string;
  existingContent: string;
  existingPoints: number;
  existingReporter?: string;
  existingStatus?: string;
}

export interface IncomingViolationCandidate {
  studentId: string;
  studentName: string;
  date: string;
  type?: string;
  content?: string;
}

/**
 * Normalize Vietnamese text to compare violation titles/descriptions reliably:
 * - lowercase, strip accents, convert đ -> d
 * - remove trailing/inline point annotations like "(-3đ)", "(-2đ/lần)", "[Sổ đầu bài]"
 * - collapse whitespace and punctuation
 */
export function normalizeViolationText(raw?: string): string {
  if (!raw) return '';
  return String(raw)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
    // Strip point annotations like "(-3đ)", "(-2d/lan)", "-3đ"
    .replace(/\([^)]*\d+\s*d[^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[-+]?\d+(\.\d+)?\s*(d|diem)(\/lan)?/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Map common QĐ 88 / THPT Quốc Thái violation phrases to canonical category keys
 * so that equivalent phrasings (e.g. "Đi học muộn" vs "Trễ học vào lớp",
 * "Nói chuyện riêng" vs "Mất trật tự trong giờ học") are detected as the same violation.
 */
export function getCanonicalViolationCategory(type?: string, content?: string): string | null {
  const combined = `${normalizeViolationText(type)} ${normalizeViolationText(content)}`.trim();
  if (!combined) return null;

  // Phone during exam vs phone in regular class (distinct severities in QĐ 88)
  if (
    (combined.includes('dien thoai') || combined.includes('dung dt') || combined.includes('su dung dt')) &&
    (combined.includes('kiem tra') || combined.includes('thi '))
  ) {
    return 'phone_exam';
  }
  if (combined.includes('dien thoai') || combined.includes('dung dt') || combined.includes('su dung dt')) {
    return 'phone_class';
  }

  // Unexcused absence
  if (
    combined.includes('vang khong phep') ||
    combined.includes('vang hoc khong phep') ||
    combined.includes('vang kp') ||
    combined.includes('cup tiet') ||
    combined.includes('tron tiet') ||
    combined.includes('bo tiet')
  ) {
    return 'absent_unexcused';
  }

  // Late arrival (gate or class)
  if (
    combined.includes('tre hoc') ||
    combined.includes('di tre') ||
    combined.includes('di hoc tre') ||
    combined.includes('di hoc muon') ||
    combined.includes('di muon') ||
    combined.includes('vao lop tre') ||
    combined.includes('tre gio')
  ) {
    return 'late_arrival';
  }

  // Not studying / not doing homework / working on unrelated things / poor grade (<5)
  if (
    combined.includes('khong thuoc bai') ||
    combined.includes('chua thuoc bai') ||
    combined.includes('khong lam bai') ||
    combined.includes('chua lam bai') ||
    combined.includes('lam viec rieng') ||
    combined.includes('quen tap') ||
    combined.includes('quen sach') ||
    combined.includes('quen vo')
  ) {
    return 'study_unprepared';
  }

  // Classroom disorder / talking
  if (
    combined.includes('mat trat tu') ||
    combined.includes('noi chuyen') ||
    combined.includes('gay on') ||
    combined.includes('on ao')
  ) {
    return 'disorder';
  }

  // Uniform / grooming / littering / name badge
  if (
    combined.includes('sai dong phuc') ||
    combined.includes('dong phuc') ||
    combined.includes('tac phong') ||
    combined.includes('phu hieu') ||
    combined.includes('khuyen tai') ||
    combined.includes('xa rac') ||
    combined.includes('nhuom toc')
  ) {
    return 'uniform_grooming';
  }

  // Duty / classroom hygiene
  if (combined.includes('truc nhat') || combined.includes('ve sinh')) {
    return 'duty_hygiene';
  }

  // Swearing
  if (combined.includes('noi tuc') || combined.includes('chui the')) {
    return 'swearing';
  }

  // Disrespect
  if (combined.includes('vo le') || combined.includes('xuc pham')) {
    return 'disrespect';
  }

  // False name reporting
  if (combined.includes('sai ho ten') || combined.includes('khai sai ten')) {
    return 'false_name';
  }

  // Serious violations
  if (
    combined.includes('danh nhau') ||
    combined.includes('thuoc la') ||
    combined.includes('ma tuy') ||
    combined.includes('atgt') ||
    combined.includes('an toan giao thong')
  ) {
    return 'serious_violation';
  }

  return null;
}

/**
 * Extract meaningful word tokens for fuzzy overlap check on custom violation text.
 */
function tokenize(norm: string): Set<string> {
  const stopWords = new Set(['trong', 'gio', 'hoc', 'lop', 'bi', 'vi', 'pham', 'ne', 'nep', 'tai', 'cua', 'va', 'o', 'khi', 'da', 'vao']);
  const tokens = norm.split(' ').filter((t) => t.length >= 2 && !stopWords.has(t));
  return new Set(tokens);
}

/**
 * Determine whether two violation entries represent the same violation.
 */
export function isSameViolationReason(
  incomingType?: string,
  incomingContent?: string,
  existingType?: string,
  existingContent?: string
): boolean {
  const incTypeNorm = normalizeViolationText(incomingType);
  const incContentNorm = normalizeViolationText(incomingContent);
  const exTypeNorm = normalizeViolationText(existingType);
  const exContentNorm = normalizeViolationText(existingContent);

  const incPrimary = incContentNorm || incTypeNorm;
  const exPrimary = exContentNorm || exTypeNorm;

  if (!incPrimary || !exPrimary) return false;

  // 1. Exact normalized match on type or content
  if (incTypeNorm && exTypeNorm && incTypeNorm === exTypeNorm && incTypeNorm !== 'khac' && incTypeNorm !== 'vi pham ne nep') {
    return true;
  }
  if (incPrimary === exPrimary) {
    return true;
  }

  // 2. Canonical QĐ 88 violation category match
  const incCat = getCanonicalViolationCategory(incomingType, incomingContent);
  const exCat = getCanonicalViolationCategory(existingType, existingContent);
  if (incCat && exCat && incCat === exCat) {
    return true;
  }

  // 3. Substring containment for sufficiently specific phrases (>= 6 chars)
  const genericTerms = new Set(['khac', 'vi pham', 'vi pham ne nep', 'tru diem']);
  if (
    incPrimary.length >= 6 &&
    exPrimary.length >= 6 &&
    !genericTerms.has(incPrimary) &&
    !genericTerms.has(exPrimary) &&
    (incPrimary.includes(exPrimary) || exPrimary.includes(incPrimary))
  ) {
    return true;
  }

  // 4. Token Jaccard similarity >= 0.65 for custom free-text errors
  const incTokens = tokenize(incPrimary);
  const exTokens = tokenize(exPrimary);
  if (incTokens.size >= 2 && exTokens.size >= 2) {
    let intersection = 0;
    incTokens.forEach((t) => {
      if (exTokens.has(t)) intersection++;
    });
    const union = incTokens.size + exTokens.size - intersection;
    if (union > 0 && intersection / union >= 0.65) {
      return true;
    }
  }

  return false;
}

export function normalizeDateStr(date?: string): string {
  if (!date) return '';
  return String(date).trim().slice(0, 10);
}

export function formatDateShortVN(isoDate?: string): string {
  const d = normalizeDateStr(isoDate);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

function isSameStudent(
  studentIdA?: string,
  studentNameA?: string,
  studentIdB?: string,
  studentNameB?: string
): boolean {
  if (studentIdA && studentIdB && String(studentIdA).trim() === String(studentIdB).trim()) {
    return true;
  }
  const nA = normalizeViolationText(studentNameA);
  const nB = normalizeViolationText(studentNameB);
  return Boolean(nA && nB && nA === nB);
}

/**
 * Find any existing violation or negative competition log for the given students
 * on the exact same date with the same violation reason.
 */
export function findDuplicateViolationsForStudents(params: {
  targetStudents: Pick<Student, 'id' | 'fullName'>[];
  date: string;
  type?: string;
  content?: string;
  existingViolations: Violation[];
  existingCompetitionLogs: CompetitionLog[];
  excludeViolationId?: string;
  excludeCompetitionLogId?: string;
}): DuplicateViolationMatch[] {
  const {
    targetStudents,
    date,
    type,
    content,
    existingViolations,
    existingCompetitionLogs,
    excludeViolationId,
    excludeCompetitionLogId,
  } = params;

  const targetDate = normalizeDateStr(date);
  if (!targetDate || targetStudents.length === 0) return [];
  if (!normalizeViolationText(type) && !normalizeViolationText(content)) return [];

  const matches: DuplicateViolationMatch[] = [];
  const matchedStudentIds = new Set<string>();

  for (const st of targetStudents) {
    // 1. Check Violations table (ignore rejected entries and currently-edited entry)
    const dupVio = (existingViolations || []).find((v) => {
      if (!v) return false;
      if (excludeViolationId && v.id === excludeViolationId) return false;
      if (v.status === 'Từ chối') return false;
      if (normalizeDateStr(v.date) !== targetDate) return false;
      if (!isSameStudent(st.id, st.fullName, v.studentId, v.studentName)) return false;
      return isSameViolationReason(type, content, v.type, v.content);
    });

    if (dupVio) {
      matchedStudentIds.add(st.id);
      matches.push({
        studentId: st.id,
        studentName: st.fullName,
        date: targetDate,
        existingId: dupVio.id,
        existingSource: 'violation',
        existingType: dupVio.type || 'Vi phạm nề nếp',
        existingContent: dupVio.content || dupVio.type || 'Vi phạm nề nếp',
        existingPoints: Math.abs(Number(dupVio.pointsDeducted) || 0),
        existingReporter: dupVio.reportedBy,
        existingStatus: dupVio.status,
      });
      continue;
    }

    // 2. Check standalone negative CompetitionLogs (penalties) on the same date
    const dupLog = (existingCompetitionLogs || []).find((l) => {
      if (!l) return false;
      if (excludeCompetitionLogId && l.id === excludeCompetitionLogId) return false;
      if (excludeViolationId && l.reportId === excludeViolationId) return false;
      if (!(l.points < 0 || l.type === 'penalty')) return false;
      if (normalizeDateStr(l.date) !== targetDate) return false;
      if (!isSameStudent(st.id, st.fullName, l.studentId, l.studentName)) return false;
      return isSameViolationReason(type, content, l.title, l.note || l.title);
    });

    if (dupLog && !matchedStudentIds.has(st.id)) {
      matchedStudentIds.add(st.id);
      matches.push({
        studentId: st.id,
        studentName: st.fullName,
        date: targetDate,
        existingId: dupLog.id,
        existingSource: 'competitionLog',
        existingType: dupLog.title || 'Điểm trừ thi đua',
        existingContent: dupLog.title || dupLog.note || 'Điểm trừ thi đua',
        existingPoints: Math.abs(Number(dupLog.points) || 0),
        existingReporter: dupLog.recordedBy,
        existingStatus: 'Đã ghi sổ thi đua',
      });
    }
  }

  return matches;
}

/**
 * Find duplicate violation drafts inside a batch import (SmartImportScoresModal):
 * detects BOTH duplicates against existing records AND duplicates within the batch itself.
 */
export function findDuplicateDraftViolations(params: {
  drafts: Array<{
    id: string;
    selected: boolean;
    kind: string;
    matchedStudentId: string;
    rawStudentName: string;
    date: string;
    titleOrType: string;
    content: string;
    points: number;
  }>;
  students: Pick<Student, 'id' | 'fullName'>[];
  existingViolations: Violation[];
  existingCompetitionLogs: CompetitionLog[];
}): Map<string, DuplicateViolationMatch> {
  const { drafts, students, existingViolations, existingCompetitionLogs } = params;
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const result = new Map<string, DuplicateViolationMatch>();

  // Track earlier violation rows in the same batch
  const seenBatchRows: Array<{
    rowNumber: number;
    id: string;
    studentId: string;
    studentName: string;
    date: string;
    type: string;
    content: string;
    points: number;
  }> = [];

  drafts.forEach((row, idx) => {
    if (row.kind !== 'violation' || !row.matchedStudentId) return;
    const st = studentMap.get(row.matchedStudentId);
    if (!st) return;

    const targetDate = normalizeDateStr(row.date);
    if (!targetDate) return;

    // 1. Check against already saved violations / penalty competition logs
    const existingDups = findDuplicateViolationsForStudents({
      targetStudents: [st],
      date: targetDate,
      type: row.titleOrType,
      content: row.content,
      existingViolations,
      existingCompetitionLogs,
    });

    if (existingDups.length > 0) {
      result.set(row.id, existingDups[0]);
      seenBatchRows.push({
        rowNumber: idx + 1,
        id: row.id,
        studentId: st.id,
        studentName: st.fullName,
        date: targetDate,
        type: row.titleOrType,
        content: row.content,
        points: row.points,
      });
      return;
    }

    // 2. Check against earlier rows inside the same pasted/scanned batch
    const earlierDup = seenBatchRows.find(
      (prev) =>
        prev.studentId === st.id &&
        prev.date === targetDate &&
        isSameViolationReason(row.titleOrType, row.content, prev.type, prev.content)
    );

    if (earlierDup) {
      result.set(row.id, {
        studentId: st.id,
        studentName: st.fullName,
        date: targetDate,
        existingId: earlierDup.id,
        existingSource: 'batch',
        existingType: earlierDup.type,
        existingContent: `Trùng với dòng #${earlierDup.rowNumber} ở trên (${earlierDup.content})`,
        existingPoints: earlierDup.points,
        existingStatus: `Trùng ngay trong danh sách đang nhập`,
      });
    }

    seenBatchRows.push({
      rowNumber: idx + 1,
      id: row.id,
      studentId: st.id,
      studentName: st.fullName,
      date: targetDate,
      type: row.titleOrType,
      content: row.content,
      points: row.points,
    });
  });

  return result;
}
