import { Student, Violation, Achievement, CompetitionLog, AttendanceRecord } from '../types';

export interface StudentStatsSummary {
  bonuses: number;
  deductions: number;
  violationsCount: number;
  achievementsCount: number;
  isClean: boolean;
}

/**
 * Calculates bonus points, deduction points and violation counts for a list of students.
 */
export function getStudentStatsMap(
  students: Student[],
  violations: Violation[],
  achievements: Achievement[],
  competitionLogs: CompetitionLog[],
  attendance?: AttendanceRecord[],
  startDate?: string,
  endDate?: string
): Map<string, StudentStatsSummary> {
  const map = new Map<string, StudentStatsSummary>();

  (students || []).forEach((s) => {
    map.set(s.id, {
      bonuses: 0,
      deductions: 0,
      violationsCount: 0,
      achievementsCount: 0,
      isClean: true,
    });
  });

  const filterDate = (d?: string) => {
    if (!d) return true;
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    return true;
  };

  // Set of IDs already counted from achievements/violations to avoid double counting from competitionLogs
  const countedAchievementIds = new Set<string>();
  const countedViolationIds = new Set<string>();

  // 1. Process violations (approved)
  (violations || []).forEach((v) => {
    if (v.status === 'Từ chối' || v.status === 'Chờ GVCN duyệt') return;
    if (!filterDate(v.date)) return;
    countedViolationIds.add(v.id);
    const entry = map.get(v.studentId);
    if (entry) {
      entry.deductions += Math.abs(Number(v.pointsDeducted) || 0);
      entry.violationsCount += 1;
      entry.isClean = false;
    }
  });

  // 2. Process achievements (approved)
  (achievements || []).forEach((a) => {
    if (a.status === 'Từ chối' || a.status === 'Chờ GVCN duyệt') return;
    if (!filterDate(a.date)) return;
    countedAchievementIds.add(a.id);
    const entry = map.get(a.studentId);
    if (entry) {
      entry.bonuses += Math.abs(Number(a.pointsBonus) || 0);
      entry.achievementsCount += 1;
    }
  });

  // 3. Process standalone competitionLogs (exclude already counted reportId)
  (competitionLogs || []).forEach((l) => {
    if (!filterDate(l.date)) return;
    if (l.reportId && (countedAchievementIds.has(l.reportId) || countedViolationIds.has(l.reportId))) {
      return;
    }
    if (l.id && (l.id.startsWith('log-vio-') || l.id.startsWith('log-ach-'))) {
      const extractedId = l.id.replace(/^log-(vio|ach)-/, '');
      if (countedViolationIds.has(extractedId) || countedAchievementIds.has(extractedId)) {
        return;
      }
    }
    const entry = map.get(l.studentId);
    if (entry) {
      if (l.points > 0 || l.type === 'bonus' || l.type === 'recovery') {
        const pts = Math.abs(l.points || 0);
        entry.bonuses += pts;
        entry.achievementsCount += 1;
      } else if (l.points < 0 || l.type === 'penalty') {
        const pts = Math.abs(l.points || 0);
        entry.deductions += pts;
        entry.violationsCount += 1;
        entry.isClean = false;
      }
    }
  });

  // 4. Process attendance penalties if provided
  if (attendance && attendance.length > 0) {
    attendance.forEach((at) => {
      if (!filterDate(at.date)) return;
      if (at.status === 'present' || at.status === 'excused') return;
      const entry = map.get(at.studentId);
      if (entry) {
        const pen =
          at.penaltyApplied !== undefined
            ? Math.abs(at.penaltyApplied)
            : at.status === 'unexcused'
            ? 10
            : at.lateMinutes && at.lateMinutes > 15
            ? 3
            : 2;
        if (pen > 0) {
          entry.deductions += pen;
          entry.violationsCount += 1;
          entry.isClean = false;
        }
      }
    });
  }

  return map;
}

/**
 * Universal sorting rule requested by user:
 * "Những học sinh không vi phạm nề nếp và có số điểm cộng nhiều nhất sẽ xếp được hạng nhất,
 * theo thứ tự đó xếp tiếp theo cho các học sinh còn lại."
 */
export function sortStudentsByDisciplineAndBonus(
  students: Student[],
  statsMap: Map<string, StudentStatsSummary>,
  scoreSelector: (s: Student) => number = (s) => s.totalScore ?? 100
): Student[] {
  return [...students].sort((a, b) => {
    const statsA = statsMap.get(a.id) || { bonuses: 0, deductions: 0, violationsCount: 0, achievementsCount: 0, isClean: true };
    const statsB = statsMap.get(b.id) || { bonuses: 0, deductions: 0, violationsCount: 0, achievementsCount: 0, isClean: true };

    const isCleanA = statsA.isClean && statsA.deductions === 0 && statsA.violationsCount === 0;
    const isCleanB = statsB.isClean && statsB.deductions === 0 && statsB.violationsCount === 0;

    // 1. Học sinh không vi phạm nề nếp luôn xếp trên học sinh có vi phạm
    if (isCleanA && !isCleanB) return -1;
    if (!isCleanA && isCleanB) return 1;

    // 2. Trong nhóm học sinh không vi phạm nề nếp:
    // Học sinh có số điểm cộng nhiều nhất xếp hạng nhất, tiếp theo xếp tiếp theo
    if (isCleanA && isCleanB) {
      if (statsB.bonuses !== statsA.bonuses) {
        return statsB.bonuses - statsA.bonuses; // Điểm cộng nhiều nhất xếp trên
      }
      const scoreA = scoreSelector(a);
      const scoreB = scoreSelector(b);
      if (scoreB !== scoreA) {
        return scoreB - scoreA;
      }
      return a.fullName.localeCompare(b.fullName, 'vi');
    }

    // 3. Đối với các học sinh còn lại (nhóm có vi phạm nề nếp):
    // Theo thứ tự đó xếp tiếp theo:
    // a) Ít điểm trừ vi phạm hơn xếp trước
    if (statsA.deductions !== statsB.deductions) {
      return statsA.deductions - statsB.deductions; // Ít điểm trừ hơn xếp trước
    }
    // b) Ít số lần vi phạm hơn xếp trước
    if (statsA.violationsCount !== statsB.violationsCount) {
      return statsA.violationsCount - statsB.violationsCount;
    }
    // c) Nhiều điểm cộng hơn xếp trước
    if (statsB.bonuses !== statsA.bonuses) {
      return statsB.bonuses - statsA.bonuses; // Nhiều điểm cộng hơn xếp trước
    }
    // d) Tổng điểm cao hơn xếp trước
    const scoreA = scoreSelector(a);
    const scoreB = scoreSelector(b);
    if (scoreB !== scoreA) {
      return scoreB - scoreA;
    }
    return a.fullName.localeCompare(b.fullName, 'vi');
  });
}
