import * as XLSX from 'xlsx';
import {
  Student,
  SubjectItem,
  SubjectScore,
  ClassInfo,
  StudentSubjectSummary,
  QualitativeGrade,
  GradeCellValue,
} from '../types';

export const GRADEBOOK_SUBJECTS: SubjectItem[] = [
  { id: 'toan', name: 'Toán học', code: 'TOAN', teacherName: 'Võ Văn Triết', authorizedTeachersCount: 0, grade: 11, isScored: true, txCount: 5 },
  { id: 'van', name: 'Ngữ văn', code: 'VAN', teacherName: 'Nguyễn Thị Mai', authorizedTeachersCount: 0, grade: 11, isScored: true, txCount: 5 },
  { id: 'anh', name: 'Tiếng Anh', code: 'ANH', teacherName: 'Lê Hoàng Nam', authorizedTeachersCount: 0, grade: 11, isScored: true, txCount: 5 },
  { id: 'li', name: 'Vật lí', code: 'LI', teacherName: 'Trần Quốc Dũng', authorizedTeachersCount: 0, grade: 11, isScored: true, txCount: 5 },
  { id: 'hoa', name: 'Hóa học', code: 'HOA', teacherName: 'Đỗ Bích Thảo', authorizedTeachersCount: 0, grade: 11, isScored: true, txCount: 5 },
  { id: 'sinh', name: 'Sinh học', code: 'SINH', teacherName: 'Phạm Thị Hạnh', authorizedTeachersCount: 0, grade: 11, isScored: true, txCount: 5 },
  { id: 'su', name: 'Lịch sử', code: 'SU', teacherName: 'Vũ Hồng Phúc', authorizedTeachersCount: 0, grade: 11, isScored: true, txCount: 5 },
  { id: 'dia', name: 'Địa lí', code: 'DIA', teacherName: 'Phan Thành Đạt', authorizedTeachersCount: 0, grade: 11, isScored: true, txCount: 5 },
  { id: 'ktpl', name: 'Giáo dục kinh tế và pháp luật', code: 'KTPL', teacherName: 'Bùi Văn Quý', authorizedTeachersCount: 0, grade: 11, isScored: true, txCount: 5 },
  { id: 'tin', name: 'Tin học', code: 'TIN', teacherName: 'Hoàng Minh Quân', authorizedTeachersCount: 0, grade: 11, isScored: true, txCount: 5 },
  { id: 'cn', name: 'Công nghệ', code: 'CN', teacherName: 'Đoàn Văn Tới', authorizedTeachersCount: 0, grade: 11, isScored: true, txCount: 5 },
  { id: 'gdtc', name: 'Giáo dục thể chất', code: 'GDTC', teacherName: 'Nguyễn Đức Thắng', authorizedTeachersCount: 0, grade: 11, isScored: false, txCount: 4 },
  { id: 'gdqp', name: 'Giáo dục quốc phòng và an ninh', code: 'GDQP', teacherName: 'Trần Thanh Sơn', authorizedTeachersCount: 0, grade: 11, isScored: true, txCount: 4 },
  { id: 'hdtn', name: 'Hoạt động trải nghiệm, hướng nghiệp', code: 'HDTN', teacherName: 'Võ Văn Triết (GVCN)', authorizedTeachersCount: 0, grade: 11, isScored: false, txCount: 5 },
  { id: 'gddp', name: 'Giáo dục địa phương', code: 'GDDP', teacherName: 'Lâm Văn Hiền', authorizedTeachersCount: 0, grade: 11, isScored: false, txCount: 5 },
];

// Initial screenshot data specifically matching Lớp 11A2 - Toán học - Học kỳ 1
const SCREENSHOT_MATH_SEMESTER_1: Record<string, { tx1?: number; tx2?: number; tx3?: number; tx4?: number; tx5?: number; gk?: number; ck?: number; comment?: string }> = {
  '2307211386': { tx2: 7.3, comment: 'Nắm được các công thức lượng giác cơ bản' },
  '2308396156': { tx2: 6.3, comment: 'Cần chú ý cẩn thận khi rút gọn biểu thức' },
  '2208092206': { tx2: 6.4, comment: 'Có tiến bộ trong giải phương trình' },
  '2208092287': { tx2: 6.1, comment: 'Cần tích cực phát biểu xây dựng bài' },
  '2307211811': { tx2: 9.4, comment: 'Tư duy hình không gian rất tốt' },
  '2302048459': { tx1: 9.0, tx2: 7.3, comment: 'Nắm chắc kiến thức, bài làm sạch sẽ' },
  '2208092250': { tx2: 5.2, comment: 'Cần ôn lại bảng giá trị lượng giác' },
  '2208092085': { tx2: 5.6, comment: 'Cần làm thêm bài tập về nhà' },
  '2307211391': { tx1: 10.0, tx2: 9.5, comment: 'Học tập xuất sắc, tư duy logic nhanh' },
  '2103482977': { tx2: 7.0, comment: 'Tiếp thu bài tốt' },
  '2307211392': { tx2: 7.7, comment: 'Chăm chỉ, làm bài nghiêm túc' },
  '2302048503': { tx2: 5.8, comment: 'Cần chú ý nghe giảng kỹ hơn' },
  '2307211394': { tx2: 7.9, comment: 'Có năng khiếu môn Toán' },
  '2305237709': { tx2: 7.2, comment: 'Ý thức tự giác học bài tốt' },
  '2208092298': { tx2: 7.8, comment: 'Làm bài cẩn thận, rõ ràng' },
  '2208092216': { tx2: 8.9, comment: 'Kỹ năng giải toán nhanh, chính xác' },
  // Remaining students of 11A2:
  '2307211819': { tx2: 8.0, comment: 'Nắm vững kiến thức' },
  '2208092054': { tx2: 7.5, comment: 'Có cố gắng trong học tập' },
  '2208092217': { tx2: 8.5, comment: 'Bài kiểm tra tốt' },
  '2307211822': { tx2: 7.6, comment: 'Hoàn thành tốt nhiệm vụ' },
  '2302048671': { tx2: 8.2, comment: 'Tư duy tốt' },
  '2303150184': { tx2: 7.4, comment: 'Cần chú ý phần đồ thị' },
  '2208092263': { tx2: 8.6, comment: 'Chăm chỉ, tiến bộ rõ rệt' },
  '2302048514': { tx2: 7.0, comment: 'Nắm cơ bản kiến thức' },
  '2208092064': { tx2: 8.4, comment: 'Học tập nghiêm túc' },
  '2307211832': { tx2: 7.5, comment: 'Có sự cố gắng' },
  '2208092393': { tx2: 8.0, comment: 'Làm bài kiểm tra đạt yêu cầu' },
  '2208092147': { tx2: 7.8, comment: 'Tích cực làm bài tập' },
  '2302048677': { tx2: 7.1, comment: 'Cần rèn thêm kỹ năng tính toán' },
  '2208110404': { tx2: 8.7, comment: 'Tiếp thu bài nhanh' },
  '2208092351': { tx2: 9.0, comment: 'Làm bài xuất sắc' },
  '2305237724': { tx2: 8.1, comment: 'Học lực khá, đều' },
  '2307211842': { tx2: 7.9, comment: 'Có tinh thần học tập tốt' },
  '2302048528': { tx2: 7.3, comment: 'Cần rèn luyện thêm' },
  '2208092074': { tx2: 8.3, comment: 'Ý thức tự giác cao' },
  '2208092158': { tx2: 7.6, comment: 'Nắm chắc kiến thức' },
  '2208092284': { tx2: 7.8, comment: 'Chăm chỉ, làm bài đầy đủ' },
  '2302048651': { tx2: 8.4, comment: 'Có tiến bộ' },
  '2208092075': { tx2: 8.0, comment: 'Học tập ổn định' },
  '2208092197': { tx2: 7.7, comment: 'Làm bài cẩn thận' },
  '2208092198': { tx2: 8.8, comment: 'Tư duy toán học rất tốt' },
  '2208092364': { tx2: 8.1, comment: 'Có nhiều tiến bộ trong kỳ' },
};

export class GradebookService {
  private static STORAGE_PREFIX = 'thpt_gradebook_v1';

  private static getStorageKey(classId: string, semester: 1 | 2 | 'year', subjectId: string): string {
    return `${this.STORAGE_PREFIX}_${classId || 'cls-11a2'}_hk${semester}_${subjectId}`;
  }

  // Parse qualitative grade ('Đ' | 'CĐ') for non-scored subjects (GDTC, GDĐP, HĐTN)
  static parseQualitativeGrade(raw: unknown): QualitativeGrade | null {
    if (raw === null || raw === undefined) return null;
    const norm = String(raw)
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[đĐ]/g, 'd')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    if (!norm) return null;
    if (
      norm === 'cd' ||
      norm === 'chuadat' ||
      norm === 'kd' ||
      norm === 'kdat' ||
      norm === 'khongdat'
    ) {
      return 'CĐ';
    }
    if (norm === 'd' || norm === 'dat') {
      return 'Đ';
    }
    return null;
  }

  static formatQualitativeLabel(val: unknown): string {
    const parsed = this.parseQualitativeGrade(val);
    if (parsed === 'Đ') return 'Đạt';
    if (parsed === 'CĐ') return 'Chưa đạt';
    return '';
  }

  // Semester qualitative result according to Circular 22/2021/TT-BGDĐT (Điều 9):
  // Only finalized once ĐĐGck is recorded; 'Đ' if all recorded assessments are 'Đ', else 'CĐ'.
  static calculateRemarkResultHK(score: Partial<SubjectScore>): QualitativeGrade | null {
    const ckVal = this.parseQualitativeGrade(score.ck);
    if (!ckVal) return null;
    const allVals = [
      score.tx1,
      score.tx2,
      score.tx3,
      score.tx4,
      score.tx5,
      score.gk,
      score.ck,
    ]
      .map((v) => this.parseQualitativeGrade(v))
      .filter((v): v is QualitativeGrade => v !== null);
    if (allVals.length === 0) return null;
    return allVals.includes('CĐ') ? 'CĐ' : 'Đ';
  }

  // Preview qualitative result (even before ĐĐGck is recorded)
  static calculatePreviewRemarkResultHK(score: Partial<SubjectScore>): QualitativeGrade | null {
    const allVals = [
      score.tx1,
      score.tx2,
      score.tx3,
      score.tx4,
      score.tx5,
      score.gk,
      score.ck,
    ]
      .map((v) => this.parseQualitativeGrade(v))
      .filter((v): v is QualitativeGrade => v !== null);
    if (allVals.length === 0) return null;
    return allVals.includes('CĐ') ? 'CĐ' : 'Đ';
  }

  // Whole-year qualitative result according to Circular 22/2021/TT-BGDĐT:
  // Kết quả cả năm của môn đánh giá bằng nhận xét dựa theo kết quả Học kỳ 2 (tạm dùng HK1 nếu chưa có HK2).
  static calculateYearRemark(
    hk1: GradeCellValue | undefined,
    hk2: GradeCellValue | undefined
  ): QualitativeGrade | null {
    const q2 = this.parseQualitativeGrade(hk2);
    if (q2) return q2;
    const q1 = this.parseQualitativeGrade(hk1);
    if (q1) return q1;
    return null;
  }

  // Calculate ĐTBmcn (Whole year average) according to Circular 22/2021/TT-BGDĐT
  // Formula: (ĐTBmhk1 + 2 * ĐTBmhk2) / 3
  static calculateYearTBM(
    hk1Avg: GradeCellValue | undefined,
    hk2Avg: GradeCellValue | undefined
  ): number | null {
    const n1 = typeof hk1Avg === 'number' && !isNaN(hk1Avg) ? hk1Avg : null;
    const n2 = typeof hk2Avg === 'number' && !isNaN(hk2Avg) ? hk2Avg : null;
    if (n1 === null && n2 === null) return null;
    if (n1 !== null && n2 === null) {
      // Temporary preview when only HK1 is recorded
      return n1;
    }
    if (n1 === null && n2 !== null) {
      return n2;
    }
    const val = (n1! + 2 * n2!) / 3;
    return Math.round(val * 10) / 10;
  }

  // Format date DD/MM/YYYY
  static formatDateVN(dobStr?: string): string {
    if (!dobStr) return '';
    if (dobStr.includes('/')) return dobStr;
    const parts = dobStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dobStr;
  }

  // Calculate ĐTBmhk according to Circular 22/2021/TT-BGDĐT
  static calculateTBMHK(score: Partial<SubjectScore>, isSubjectScored: boolean = true): number | null {
    if (!isSubjectScored) return null;

    // As noted in SMAS/vnEdu screenshot:
    // "Sau khi có điểm thi học kỳ hệ thống mới tính Điểm TBMhk của môn học."
    if (typeof score.ck !== 'number' || isNaN(score.ck)) {
      return null;
    }

    const txScores: number[] = [
      score.tx1,
      score.tx2,
      score.tx3,
      score.tx4,
      score.tx5,
    ].filter((s): s is number => typeof s === 'number' && !isNaN(s));

    const gk = typeof score.gk === 'number' && !isNaN(score.gk) ? score.gk : null;
    const ck = typeof score.ck === 'number' && !isNaN(score.ck) ? score.ck : null;

    if (txScores.length === 0 && gk === null && ck === null) {
      return null;
    }

    let sum = 0;
    let totalWeight = 0;

    txScores.forEach((s) => {
      sum += s;
      totalWeight += 1;
    });

    if (gk !== null) {
      sum += gk * 2;
      totalWeight += 2;
    }

    if (ck !== null) {
      sum += ck * 3;
      totalWeight += 3;
    }

    if (totalWeight === 0) return null;
    return Math.round((sum / totalWeight) * 10) / 10;
  }

  // Calculate temporary preview average (even before CK is recorded)
  static calculatePreviewTBM(score: Partial<SubjectScore>): number | null {
    const txScores: number[] = [
      score.tx1,
      score.tx2,
      score.tx3,
      score.tx4,
      score.tx5,
    ].filter((s): s is number => typeof s === 'number' && !isNaN(s));

    const gk = typeof score.gk === 'number' && !isNaN(score.gk) ? score.gk : null;
    const ck = typeof score.ck === 'number' && !isNaN(score.ck) ? score.ck : null;

    if (txScores.length === 0 && gk === null && ck === null) return null;

    let sum = 0;
    let totalWeight = 0;

    txScores.forEach((s) => {
      sum += s;
      totalWeight += 1;
    });

    if (gk !== null) {
      sum += gk * 2;
      totalWeight += 2;
    }

    if (ck !== null) {
      sum += ck * 3;
      totalWeight += 3;
    }

    if (totalWeight === 0) return null;
    return Math.round((sum / totalWeight) * 10) / 10;
  }

  // Get or initialize subject scores for a class, semester, and subject
  static getSubjectScores(
    classId: string,
    semester: 1 | 2 | 'year',
    subjectId: string,
    students: Student[],
    classInfo?: ClassInfo
  ): SubjectScore[] {
    const key = this.getStorageKey(classId, semester, subjectId);
    const targetSubject = GRADEBOOK_SUBJECTS.find((s) => s.id === subjectId) || GRADEBOOK_SUBJECTS[0];

    // If 'year' (Cả Năm) is selected for a subject, calculate from HK1 and HK2
    if (semester === 'year') {
      const hk1Scores = this.getSubjectScores(classId, 1, subjectId, students, classInfo);
      const hk2Scores = this.getSubjectScores(classId, 2, subjectId, students, classInfo);

      let storedYearScores: SubjectScore[] = [];
      try {
        const stored = localStorage.getItem(key);
        if (stored) {
          storedYearScores = JSON.parse(stored);
        }
      } catch (e) {
        console.warn('Error reading year scores:', e);
      }

      return students.map((st) => {
        const s1 = hk1Scores.find((s) => s.studentId === st.id || s.studentCode === st.studentCode);
        const s2 = hk2Scores.find((s) => s.studentId === st.id || s.studentCode === st.studentCode);
        const storedItem = storedYearScores.find((s) => s.studentId === st.id || s.studentCode === st.studentCode);

        if (!targetSubject.isScored) {
          const hk1Res =
            this.parseQualitativeGrade(s1?.avgScore) ??
            (s1 ? this.calculatePreviewRemarkResultHK(s1) : null) ??
            this.parseQualitativeGrade(storedItem?.avgHK1) ??
            null;
          const hk2Res =
            this.parseQualitativeGrade(s2?.avgScore) ??
            (s2 ? this.calculatePreviewRemarkResultHK(s2) : null) ??
            this.parseQualitativeGrade(storedItem?.avgHK2) ??
            null;
          const yearRes =
            this.calculateYearRemark(hk1Res, hk2Res) ??
            this.parseQualitativeGrade(storedItem?.avgYear) ??
            null;

          return {
            id: `${classId}_year_${subjectId}_${st.id}`,
            studentId: st.id,
            studentCode: st.studentCode,
            fullName: st.fullName,
            dob: st.dob,
            classId,
            subjectId: targetSubject.id,
            subjectName: targetSubject.name,
            semester: 'year' as const,
            academicYear: classInfo?.academicYear || '2026 - 2027',
            tx1: null,
            tx2: null,
            tx3: null,
            tx4: null,
            tx5: null,
            gk: null,
            ck: null,
            avgHK1: hk1Res,
            avgHK2: hk2Res,
            avgYear: yearRes,
            avgScore: yearRes,
            comment:
              storedItem?.comment ||
              (yearRes === 'Đ'
                ? 'Đạt yêu cầu môn học cả năm'
                : yearRes === 'CĐ'
                ? 'Chưa đạt yêu cầu môn học, cần rèn luyện thêm'
                : ''),
            isLocked: storedItem?.isLocked || false,
            isNotifiedParent: storedItem?.isNotifiedParent || false,
            updatedAt: storedItem?.updatedAt || new Date().toISOString(),
            updatedBy: targetSubject.teacherName,
          };
        }

        const avgHK1 =
          (typeof s1?.avgScore === 'number' ? s1.avgScore : null) ??
          (s1 ? this.calculatePreviewTBM(s1) : null) ??
          (typeof storedItem?.avgHK1 === 'number' ? storedItem.avgHK1 : null) ??
          null;
        const avgHK2 =
          (typeof s2?.avgScore === 'number' ? s2.avgScore : null) ??
          (s2 ? this.calculatePreviewTBM(s2) : null) ??
          (typeof storedItem?.avgHK2 === 'number' ? storedItem.avgHK2 : null) ??
          null;
        const avgYear =
          this.calculateYearTBM(avgHK1, avgHK2) ??
          (typeof storedItem?.avgYear === 'number' ? storedItem.avgYear : null) ??
          null;

        return {
          id: `${classId}_year_${subjectId}_${st.id}`,
          studentId: st.id,
          studentCode: st.studentCode,
          fullName: st.fullName,
          dob: st.dob,
          classId,
          subjectId: targetSubject.id,
          subjectName: targetSubject.name,
          semester: 'year' as const,
          academicYear: classInfo?.academicYear || '2026 - 2027',
          tx1: null,
          tx2: null,
          tx3: null,
          tx4: null,
          tx5: null,
          gk: null,
          ck: null,
          avgHK1,
          avgHK2,
          avgYear,
          avgScore: avgYear,
          comment:
            storedItem?.comment ||
            (avgYear !== null && avgYear >= 8.0
              ? 'Hoàn thành xuất sắc chương trình năm học'
              : avgYear !== null && avgYear >= 6.5
              ? 'Hoàn thành tốt chương trình'
              : avgYear !== null && avgYear >= 5.0
              ? 'Đạt yêu cầu chương trình'
              : avgYear !== null
              ? 'Cần rèn luyện thêm'
              : ''),
          isLocked: storedItem?.isLocked || false,
          isNotifiedParent: storedItem?.isNotifiedParent || false,
          updatedAt: storedItem?.updatedAt || new Date().toISOString(),
          updatedBy: targetSubject.teacherName,
        };
      });
    }

    try {
      const stored = localStorage.getItem(key);
      if (stored) {
        const parsed: SubjectScore[] = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Sync with any student changes
          return students.map((st) => {
            const found = parsed.find((p) => p.studentId === st.id || p.studentCode === st.studentCode);
            if (found) {
              if (!targetSubject.isScored) {
                const sanitized: SubjectScore = {
                  ...found,
                  fullName: st.fullName,
                  studentCode: st.studentCode,
                  dob: st.dob,
                  tx1: this.parseQualitativeGrade(found.tx1),
                  tx2: this.parseQualitativeGrade(found.tx2),
                  tx3: this.parseQualitativeGrade(found.tx3),
                  tx4: this.parseQualitativeGrade(found.tx4),
                  tx5: this.parseQualitativeGrade(found.tx5),
                  gk: this.parseQualitativeGrade(found.gk),
                  ck: this.parseQualitativeGrade(found.ck),
                };
                sanitized.avgScore =
                  this.calculateRemarkResultHK(sanitized) ??
                  this.parseQualitativeGrade(found.avgScore) ??
                  null;
                return sanitized;
              }
              return {
                ...found,
                fullName: st.fullName,
                studentCode: st.studentCode,
                dob: st.dob,
                avgScore: this.calculateTBMHK(found, targetSubject.isScored) ?? found.avgScore ?? null,
              };
            }
            return this.createEmptyScore(st, classId, semester, targetSubject, classInfo);
          });
        }
      }
    } catch (e) {
      console.warn('Error reading stored gradebook:', e);
    }

    // Default Seed Data: If Toán học - HK1 on 11A2, use the exact screenshot numbers
    const initialScores: SubjectScore[] = students.map((st) => {
      const base = this.createEmptyScore(st, classId, semester, targetSubject, classInfo);
      if (subjectId === 'toan' && semester === 1) {
        const shot = SCREENSHOT_MATH_SEMESTER_1[st.studentCode];
        if (shot) {
          base.tx1 = shot.tx1 ?? null;
          base.tx2 = shot.tx2 ?? null;
          base.tx3 = shot.tx3 ?? null;
          base.tx4 = shot.tx4 ?? null;
          base.tx5 = shot.tx5 ?? null;
          base.gk = shot.gk ?? null;
          base.ck = shot.ck ?? null;
          base.comment = shot.comment || '';
          base.avgScore = this.calculateTBMHK(base, targetSubject.isScored);
        }
      }
      return base;
    });

    this.saveSubjectScores(classId, semester, subjectId, initialScores, false);
    return initialScores;
  }

  // Retrieve all subject scores for a single student (useful for Parent & Student portals)
  static getStudentAllSubjectScores(
    studentId: string,
    studentCode: string,
    classId: string,
    semester: 1 | 2 | 'year',
    students: Student[],
    classInfo?: ClassInfo
  ): { subject: SubjectItem; score: SubjectScore }[] {
    return GRADEBOOK_SUBJECTS.map((subj) => {
      const allScores = this.getSubjectScores(classId, semester, subj.id, students, classInfo);
      const studentScore = allScores.find(
        (s) => s.studentId === studentId || s.studentCode === studentCode
      ) || this.createEmptyScore(
        students.find((s) => s.id === studentId || s.studentCode === studentCode) || ({
          id: studentId,
          studentCode,
          fullName: 'Học sinh',
          dob: '2010-01-01',
          gender: 'Nam',
          classId: classId || 'cls-11a2',
          group: 'Tổ 1',
          phoneNumber: '',
          email: '',
          address: '',
          fatherName: '',
          fatherPhone: '',
          motherName: '',
          motherPhone: '',
          note: '',
          status: 'Đang học',
          totalScore: 100,
          weeklyScore: 0,
          monthlyScore: 100,
          avatar: '',
        } as Student),
        classId,
        semester,
        subj,
        classInfo
      );

      return {
        subject: subj,
        score: studentScore,
      };
    });
  }

  // Create an empty SubjectScore record for a student
  private static createEmptyScore(
    st: Student,
    classId: string,
    semester: 1 | 2 | 'year',
    subject: SubjectItem,
    classInfo?: ClassInfo
  ): SubjectScore {
    return {
      id: `${classId}_hk${semester}_${subject.id}_${st.id}`,
      studentId: st.id,
      studentCode: st.studentCode,
      fullName: st.fullName,
      dob: st.dob,
      classId,
      subjectId: subject.id,
      subjectName: subject.name,
      semester,
      academicYear: classInfo?.academicYear || '2026 - 2027',
      tx1: null,
      tx2: null,
      tx3: null,
      tx4: null,
      tx5: null,
      gk: null,
      ck: null,
      avgScore: null,
      avgHK1: null,
      avgHK2: null,
      avgYear: null,
      comment: '',
      isLocked: false,
      isNotifiedParent: false,
      updatedAt: new Date().toISOString(),
      updatedBy: subject.teacherName,
    };
  }

  // Save subject scores
  static saveSubjectScores(
    classId: string,
    semester: 1 | 2 | 'year',
    subjectId: string,
    scores: SubjectScore[],
    triggerCloudSync: boolean = true
  ): void {
    const key = this.getStorageKey(classId, semester, subjectId);
    try {
      localStorage.setItem(key, JSON.stringify(scores));
      if (triggerCloudSync && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('so_thi_dua_local_mutation', { detail: { source: 'gradebook', key } }));
      }
    } catch (e) {
      console.error('Error saving subject scores:', e);
    }
  }

  // Apply predefined remarks to all or selected students
  static applyQuickRemarks(
    scores: SubjectScore[],
    type: 'classification' | 'range',
    overrideExisting: boolean = false,
    isSubjectScored: boolean = true
  ): SubjectScore[] {
    return scores.map((s) => {
      if (s.comment && !overrideExisting) return s;

      if (!isSubjectScored) {
        const res =
          this.parseQualitativeGrade(s.avgScore) ??
          this.calculatePreviewRemarkResultHK(s) ??
          this.parseQualitativeGrade(s.avgYear);
        const comment =
          res === 'CĐ'
            ? 'Chưa đạt yêu cầu môn học, cần tích cực tham gia và rèn luyện thêm.'
            : 'Tham gia đầy đủ, hoàn thành tốt các nội dung yêu cầu của môn học.';
        return { ...s, comment };
      }

      const previewAvg = this.calculatePreviewTBM(s);
      const tx2Num = typeof s.tx2 === 'number' ? s.tx2 : null;
      const tx1Num = typeof s.tx1 === 'number' ? s.tx1 : null;
      const repScore = previewAvg ?? tx2Num ?? tx1Num ?? 7.0;

      let comment = '';
      if (type === 'classification') {
        if (repScore >= 8.0) {
          comment = 'Nắm vững kiến thức, tư duy tốt, tích cực phát biểu xây dựng bài.';
        } else if (repScore >= 6.5) {
          comment = 'Tiếp thu bài khá, cần rèn luyện thêm kỹ năng làm bài tập nâng cao.';
        } else if (repScore >= 5.0) {
          comment = 'Đạt yêu cầu cơ bản, cần tăng cường ôn tập và làm bài tập về nhà.';
        } else {
          comment = 'Cần cố gắng nhiều hơn, chú ý nghe giảng và hỏi thầy cô khi chưa hiểu bài.';
        }
      } else {
        // Range-based
        if (repScore >= 9.0) {
          comment = 'Học tập xuất sắc, hoàn thành bài kiểm tra rất tốt.';
        } else if (repScore >= 8.0) {
          comment = 'Nắm chắc kiến thức bộ môn, chăm chỉ, tiến bộ.';
        } else if (repScore >= 7.0) {
          comment = 'Ý thức học tập tốt, có sự cố gắng đều đặn.';
        } else if (repScore >= 5.0) {
          comment = 'Hoàn thành cơ bản các yêu cầu môn học.';
        } else {
          comment = 'Cần phụ đạo thêm kiến thức trọng tâm, nỗ lực hơn.';
        }
      }

      return {
        ...s,
        comment,
      };
    });
  }

  // Export official SMAS / vnEdu formatted Excel
  static exportGradebookExcel(
    subject: SubjectItem,
    classInfo: ClassInfo,
    semester: 1 | 2 | 'year',
    scores: SubjectScore[]
  ): void {
    const wb = XLSX.utils.book_new();
    const semLabel = semester === 'year' ? 'Cả năm' : `Học kỳ ${semester}`;

    const subjectOfficialTitle =
      subject.id === 'gddp' ? 'NỘI DUNG GIÁO DỤC CỦA ĐỊA PHƯƠNG' : subject.name.toUpperCase();
    const semUpper = semester === 'year' ? 'CẢ NĂM' : `HỌC KỲ ${semester}`;

    const deptRow = ['SỞ GIÁO DỤC VÀ ĐÀO TẠO AN GIANG'];
    const schoolRow = ['TRƯỜNG THPT QUỐC THÁI'];
    const titleRow = [
      `BẢNG ĐIỂM CHI TIẾT - MÔN ${subjectOfficialTitle} - ${semUpper} - NĂM HỌC ${classInfo.academicYear}`,
    ];
    const subTitleRow = [
      `Khối ${classInfo.grade || 11} - Lớp ${classInfo.name} | Giáo viên dạy: ${subject.teacherName} | Sĩ số: ${scores.length} học sinh`,
    ];
    const noteRow = [
      subject.isScored
        ? `(Ghi chú: Sau khi có điểm thi học kỳ hệ thống mới tính Điểm TBMhk của môn học. Giáo viên giảng dạy chỉ có thể sửa các con điểm chưa bị khóa)`
        : `(Ghi chú: Môn đánh giá bằng nhận xét theo TT22 — ký hiệu Đ: Đạt, CĐ: Chưa đạt cho các cột ĐĐGtx, ĐĐGgk, ĐĐGck, ĐTBmhk)`,
    ];

    let headers: string[];
    let dataRows: (string | number)[][];

    if (semester === 'year') {
      headers = [
        'STT',
        'Mã HS',
        'Họ và tên',
        'Ngày sinh',
        subject.isScored ? 'ĐTB HK1' : 'KQ HK1',
        subject.isScored ? 'ĐTB HK2' : 'KQ HK2',
        subject.isScored ? 'ĐTB Cả năm' : 'KQ Cả năm',
        'Nhận xét cả năm',
        'Liên lạc',
      ];
      dataRows = scores.map((s, idx) => [
        idx + 1,
        s.studentCode,
        s.fullName,
        this.formatDateVN(s.dob),
        s.avgHK1 !== null && s.avgHK1 !== undefined ? s.avgHK1 : '',
        s.avgHK2 !== null && s.avgHK2 !== undefined ? s.avgHK2 : '',
        s.avgYear !== null && s.avgYear !== undefined
          ? s.avgYear
          : s.avgScore !== null && s.avgScore !== undefined
          ? s.avgScore
          : '',
        s.comment || '',
        s.isNotifiedParent ? 'Đã gửi' : 'Chưa gửi',
      ]);
    } else {
      headers = [
        'STT',
        'Mã HS',
        'Họ và tên',
        'Ngày sinh',
        'TX1',
        'TX2',
        'TX3',
        'TX4',
        'TX5',
        subject.isScored ? 'ĐĐGgk (Hệ số 2)' : 'ĐĐGgk',
        subject.isScored ? 'ĐĐGck (Hệ số 3)' : 'ĐĐGck',
        'ĐTBmhk',
        'Nhận xét',
        'Liên lạc',
      ];
      dataRows = scores.map((s, idx) => [
        idx + 1,
        s.studentCode,
        s.fullName,
        this.formatDateVN(s.dob),
        s.tx1 ?? '',
        s.tx2 ?? '',
        s.tx3 ?? '',
        s.tx4 ?? '',
        s.tx5 ?? '',
        s.gk ?? '',
        s.ck ?? '',
        s.avgScore !== null && s.avgScore !== undefined ? s.avgScore : '',
        s.comment || '',
        s.isNotifiedParent ? 'Đã gửi' : 'Chưa gửi',
      ]);
    }

    const summaryRows: (string | number)[][] = [];
    if (!subject.isScored) {
      let passCount = 0;
      let failCount = 0;
      scores.forEach((s) => {
        const res =
          semester === 'year'
            ? this.parseQualitativeGrade(s.avgYear ?? s.avgScore)
            : this.parseQualitativeGrade(s.avgScore) ?? this.calculatePreviewRemarkResultHK(s);
        if (res === 'Đ') passCount++;
        else if (res === 'CĐ') failCount++;
      });
      const total = scores.length;
      const passPct = total > 0 ? `${Math.round((passCount / total) * 1000) / 10}%` : '0%';
      const failPct = total > 0 ? `${Math.round((failCount / total) * 1000) / 10}%` : '0%';
      summaryRows.push(
        [],
        ['', '', `THỐNG KÊ ${semUpper}`],
        ['', 'Số học sinh đạt', 'Đạt', passCount, '-', passPct],
        ['', 'Số lượng - Tỉ lệ (%)', 'Chưa đạt', failCount, '-', failPct]
      );
    }

    const wsData = [
      deptRow,
      schoolRow,
      titleRow,
      subTitleRow,
      noteRow,
      [], // blank row
      headers,
      ...dataRows,
      ...summaryRows,
    ];

    const ws = XLSX.utils.aoa_to_sheet(wsData);

    ws['!cols'] = [
      { wch: 6 },  // STT
      { wch: 14 }, // Mã HS
      { wch: 26 }, // Họ tên
      { wch: 13 }, // Ngày sinh
      { wch: 8 },  // Col 1
      { wch: 8 },  // Col 2
      { wch: 8 },  // Col 3
      { wch: 8 },  // Col 4
      { wch: 8 },  // Col 5
      { wch: 15 }, // GK
      { wch: 15 }, // CK
      { wch: 12 }, // ĐTB / KQ
      { wch: 38 }, // Nhận xét
      { wch: 10 }, // Liên lạc
    ];

    const sheetTag = semester === 'year' ? 'CN' : `HK${semester}`;
    XLSX.utils.book_append_sheet(wb, ws, `So_Diem_${subject.code}_${sheetTag}`);
    const fileName = `So_Diem_${subject.code}_Lop_${classInfo.name}_${sheetTag}.xlsx`;
    XLSX.writeFile(wb, fileName);
  }

  // Generate comprehensive class summary across ALL 15 subjects (Điểm TB các môn)
  static getComprehensiveClassSummary(
    classId: string,
    semester: 1 | 2 | 'year',
    students: Student[],
    classInfo?: ClassInfo
  ): StudentSubjectSummary[] {
    const subjectScoresMap: Record<string, SubjectScore[]> = {};
    GRADEBOOK_SUBJECTS.forEach((subj) => {
      subjectScoresMap[subj.id] = this.getSubjectScores(classId, semester, subj.id, students, classInfo);
    });

    return students.map((st) => {
      const subjectAverages: Record<string, number | null> = {};
      const subjectRemarks: Record<string, string> = {};

      let totalScoredPoints = 0;
      let scoredSubjectsCount = 0;
      const scoredAveragesList: number[] = [];

      GRADEBOOK_SUBJECTS.forEach((subj) => {
        const studentRow = subjectScoresMap[subj.id]?.find(
          (s) => s.studentId === st.id || s.studentCode === st.studentCode
        );

        if (subj.isScored) {
          const rawAvg = typeof studentRow?.avgScore === 'number' ? studentRow.avgScore : null;
          const avg = rawAvg ?? (studentRow ? this.calculatePreviewTBM(studentRow) : null);
          subjectAverages[subj.id] = avg;
          if (avg !== null && !isNaN(avg)) {
            totalScoredPoints += avg;
            scoredSubjectsCount += 1;
            scoredAveragesList.push(avg);
          }
        } else {
          // Subject evaluated by remarks (GDTC, GDĐP, HĐTN)
          const qVal =
            this.parseQualitativeGrade(studentRow?.avgScore) ??
            this.parseQualitativeGrade(studentRow?.avgYear) ??
            (studentRow ? this.calculatePreviewRemarkResultHK(studentRow) : null) ??
            this.parseQualitativeGrade(studentRow?.comment);
          if (qVal === 'CĐ') {
            subjectRemarks[subj.id] = 'Chưa đạt';
          } else if (qVal === 'Đ') {
            subjectRemarks[subj.id] = 'Đạt';
          } else if (studentRow?.comment?.toLowerCase().includes('chưa đạt')) {
            subjectRemarks[subj.id] = 'Chưa đạt';
          } else {
            subjectRemarks[subj.id] = '';
          }
        }
      });

      const overallAvg = scoredSubjectsCount > 0
        ? Math.round((totalScoredPoints / scoredSubjectsCount) * 10) / 10
        : null;

      // Academic classification according to Circular 22/2021/TT-BGDĐT
      let academicRank: 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt' | 'Chưa đủ điểm' = 'Chưa đủ điểm';

      if (scoredAveragesList.length > 0) {
        const countGte8 = scoredAveragesList.filter((s) => s >= 8.0).length;
        const countGte65 = scoredAveragesList.filter((s) => s >= 6.5).length;
        const countGte50 = scoredAveragesList.filter((s) => s >= 5.0).length;
        const countLt35 = scoredAveragesList.filter((s) => s < 3.5).length;
        const notPassedRemarksCount = Object.values(subjectRemarks).filter((r) => r === 'Chưa đạt').length;
        const allRemarksPassed = notPassedRemarksCount === 0;

        if (allRemarksPassed && scoredAveragesList.every((s) => s >= 6.5) && countGte8 >= 6) {
          academicRank = 'Tốt';
        } else if (allRemarksPassed && scoredAveragesList.every((s) => s >= 5.0) && countGte65 >= 6) {
          academicRank = 'Khá';
        } else if (notPassedRemarksCount <= 1 && countGte50 >= 6 && countLt35 === 0) {
          academicRank = 'Đạt';
        } else {
          academicRank = 'Chưa đạt';
        }
      }

      // Conduct rank according to QĐ 88
      const conductScore = st.totalScore ?? 100;
      let conductRank: 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt' = 'Tốt';
      if (conductScore >= 90) conductRank = 'Tốt';
      else if (conductScore >= 70) conductRank = 'Khá';
      else if (conductScore >= 50) conductRank = 'Đạt';
      else conductRank = 'Chưa đạt';

      // Emulation title according to TT 22
      let title: 'Học sinh Xuất sắc' | 'Học sinh Giỏi' | 'Học sinh Tiên tiến' | 'Đạt chuẩn' | 'Chưa xếp loại' = 'Chưa xếp loại';
      if (academicRank === 'Tốt' && conductRank === 'Tốt') {
        const countGte9 = scoredAveragesList.filter((s) => s >= 9.0).length;
        if (countGte9 >= 6) {
          title = 'Học sinh Xuất sắc';
        } else {
          title = 'Học sinh Giỏi';
        }
      } else if (
        (academicRank === 'Tốt' || academicRank === 'Khá') &&
        (conductRank === 'Tốt' || conductRank === 'Khá')
      ) {
        title = 'Học sinh Tiên tiến';
      } else if (academicRank !== 'Chưa đủ điểm') {
        title = 'Đạt chuẩn';
      }

      return {
        studentId: st.id,
        studentCode: st.studentCode,
        fullName: st.fullName,
        dob: st.dob,
        group: st.group,
        subjectAverages,
        subjectRemarks,
        overallAvg,
        academicRank,
        conductRank,
        title,
      };
    });
  }

  // Export comprehensive summary table to Excel
  static exportComprehensiveSummaryExcel(
    classInfo: ClassInfo,
    semester: 1 | 2 | 'year',
    summaries: StudentSubjectSummary[]
  ): void {
    const wb = XLSX.utils.book_new();
    const semText = semester === 'year' ? 'CẢ NĂM' : `HỌC KỲ ${semester}`;
    const titleRow = [`BẢNG TỔNG HỢP ĐIỂM TRUNG BÌNH CÁC MÔN HỌC - ${semText}`];
    const subTitleRow = [`Lớp: ${classInfo.name} - Năm học: ${classInfo.academicYear} | GVCN: ${classInfo.homeroomTeacher}`];
    const blankRow: string[] = [];

    const headers = [
      'STT',
      'Mã HS',
      'Họ và tên',
      'Ngày sinh',
      'Tổ',
      ...GRADEBOOK_SUBJECTS.map((s) => s.name),
      'ĐTB các môn',
      'KQ Học tập (TT22)',
      'KQ Rèn luyện (QĐ88)',
      'Danh hiệu thi đua',
    ];

    const dataRows = summaries.map((st, idx) => [
      idx + 1,
      st.studentCode,
      st.fullName,
      this.formatDateVN(st.dob),
      st.group,
      ...GRADEBOOK_SUBJECTS.map((subj) => {
        if (subj.isScored) {
          const val = st.subjectAverages[subj.id];
          return val !== null && val !== undefined ? val : '';
        }
        return st.subjectRemarks[subj.id] || '';
      }),
      st.overallAvg !== null && st.overallAvg !== undefined ? st.overallAvg : '',
      st.academicRank,
      st.conductRank || '',
      st.title || '',
    ]);

    const wsData = [titleRow, subTitleRow, blankRow, headers, ...dataRows];
    const ws = XLSX.utils.aoa_to_sheet(wsData);
    const sheetName = `DiemTB_${semText.replace(/\s+/g, '_')}`;
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    const fileName = `Bang_Tong_Hop_DiemTB_Lop_${classInfo.name}_${semText.replace(/\s+/g, '_')}.xlsx`;
    XLSX.writeFile(wb, fileName);
  }

  // Helper to parse pasted clipboard text (from Excel, Google Sheets, or plain text)
  static parseClipboardScores(text: string): { matrix: string[][]; totalRows: number; totalCols: number } {
    if (!text) return { matrix: [], totalRows: 0, totalCols: 0 };
    const rawLines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
    if (rawLines.length > 0 && rawLines[rawLines.length - 1].trim() === '') {
      rawLines.pop();
    }
    const matrix = rawLines.map((line) => line.split('\t').map((cell) => cell.trim()));
    const totalRows = matrix.length;
    const totalCols = matrix.reduce((max, row) => Math.max(max, row.length), 0);
    return { matrix, totalRows, totalCols };
  }
}

