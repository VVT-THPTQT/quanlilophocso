import * as XLSX from 'xlsx';
import { Student, SubjectScore, ClassInfo, SubjectItem } from '../types';
import { GRADEBOOK_SUBJECTS, GradebookService } from '../services/gradebookService';

export type ExcelImportMode = 'subject_semester' | 'subject_year' | 'multi_subject_summary';

export type SubjectColKey =
  | 'tx1'
  | 'tx2'
  | 'tx3'
  | 'tx4'
  | 'tx5'
  | 'gk'
  | 'ck'
  | 'avgScore'
  | 'avgHK1'
  | 'avgHK2'
  | 'avgYear'
  | 'comment';

export interface ExcelColumnOption {
  index: number;
  label: string;
}

export interface DetectedSheetInfo {
  sheetName: string;
  headerRowIndex: number;
  columns: ExcelColumnOption[];
  detectedMode: ExcelImportMode;
  studentCodeCol: number | null;
  fullNameCol: number | null;
  lastNameCol: number | null;
  firstNameCol: number | null;
  dobCol: number | null;
  subjectFieldCols: Partial<Record<SubjectColKey, number | null>>;
  multiSubjectCols: Record<string, number | null>; // subjectId -> columnIndex
  rawRows: any[][];
}

export interface ParsedExcelStudentMatch {
  rowNumber: number; // 1-based Excel row index
  rawStudentCode: string;
  rawFullName: string;
  rawDob: string;
  matchedStudent: Student | null;
  matchMethod: 'code' | 'name+dob' | 'name' | 'unmatched';
  parsedValues: Partial<Record<SubjectColKey, number | string | null>>;
  parsedMultiSubjects: Record<string, number | string | null>; // subjectId -> score or 'Đ'/'CĐ'
  hasAnyValue: boolean;
  warnings: string[];
}

export function normalizeTextVN(input: any): string {
  if (input === null || input === undefined) return '';
  return String(input)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function compactKey(input: any): string {
  return normalizeTextVN(input).replace(/[^a-z0-9]/g, '');
}

export function parseScoreCell(raw: any): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0 || raw > 10) return null;
    return Math.round(raw * 10) / 10;
  }
  const str = String(raw).trim();
  if (!str || str === '-' || str === '--') return null;
  const normalized = str.replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const num = parseFloat(normalized);
  if (!Number.isFinite(num) || num < 0 || num > 10) return null;
  return Math.round(num * 10) / 10;
}

export function parseEvaluatedRemarkCell(raw: any): 'Đạt' | 'Chưa đạt' | null {
  if (raw === null || raw === undefined) return null;
  const norm = compactKey(raw);
  if (!norm) return null;
  if (norm === 'cd' || norm === 'chuadat' || norm === 'kdat' || norm === 'khongdat') {
    return 'Chưa đạt';
  }
  if (norm === 'd' || norm === 'dat') {
    return 'Đạt';
  }
  return null;
}

function parseExcelDob(val: any): string {
  if (val === null || val === undefined || val === '') return '';
  if (val instanceof Date && !isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  if (typeof val === 'number' && val > 1000 && val < 90000) {
    const dateObj = new Date(Math.round((val - 25569) * 86400 * 1000));
    if (!isNaN(dateObj.getTime())) {
      const y = dateObj.getFullYear();
      const m = String(dateObj.getMonth() + 1).padStart(2, '0');
      const d = String(dateObj.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }
  }
  const str = String(val).trim();
  const vnMatch = str.match(/^(\d{1,2})[\/\-\.](\d{1,2})[\/\-\.](\d{4})$/);
  if (vnMatch) {
    return `${vnMatch[3]}-${vnMatch[2].padStart(2, '0')}-${vnMatch[1].padStart(2, '0')}`;
  }
  const isoMatch = str.match(/^(\d{4})[\/\-\.](\d{1,2})[\/\-\.](\d{1,2})/);
  if (isoMatch) {
    return `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
  }
  return str;
}

const SUBJECT_HEADER_ALIASES: Record<string, string[]> = {
  toan: ['toan', 'toanhoc'],
  van: ['van', 'nguvan'],
  anh: ['anh', 'tienganh', 'ngoaingu'],
  li: ['li', 'ly', 'vatli', 'vatly'],
  hoa: ['hoa', 'hoahoc'],
  sinh: ['sinh', 'sinhhoc'],
  su: ['su', 'lichsu'],
  dia: ['dia', 'diali', 'dialy'],
  ktpl: ['ktpl', 'gdktpl', 'kinhtevaphapluat', 'giaoduckinhtevaphapluat', 'gdcd'],
  tin: ['tin', 'tinhoc'],
  cn: ['cn', 'congnghe'],
  gdtc: ['gdtc', 'theduc', 'giaoducthechat'],
  gdqp: ['gdqp', 'gdqpan', 'quocphong', 'giaoducquocphongvaanninh'],
  hdtn: ['hdtn', 'hdtnhn', 'trainghiem', 'hoatdongtrainghiemhuongnghiep'],
  gddp: ['gddp', 'diaphuong', 'giaoducdiaphuong', 'noidunggiaoduccuadiaphuong', 'ndgddp', 'ndgdcdp'],
};

function matchSubjectColumn(headerNorm: string): string | null {
  if (!headerNorm) return null;
  for (const [subId, aliases] of Object.entries(SUBJECT_HEADER_ALIASES)) {
    if (aliases.includes(headerNorm)) {
      return subId;
    }
  }
  return null;
}

function scoreHeaderRowCandidate(row: any[]): number {
  if (!Array.isArray(row)) return 0;
  let score = 0;
  for (const cell of row) {
    const c = compactKey(cell);
    if (!c) continue;
    if (c === 'stt') score += 2;
    if (['mahs', 'mahocsinh', 'madinhdanh', 'mshs', 'studentcode'].includes(c)) score += 5;
    if (['hovaten', 'hoten', 'hotenhocsinh', 'tensinhvien', 'tenhocsinh', 'hodem', 'ho'].includes(c)) score += 5;
    if (c === 'ten') score += 3;
    if (['ngaysinh', 'dob', 'namsinh'].includes(c)) score += 2;
    if (['tx1', 'tx2', 'tx3', 'tx4', 'tx5', 'ddgtx', 'gk', 'ddggk', 'ck', 'ddgck', 'dtbmhk', 'dtb', 'tbm', 'kqdanhgia', 'ketqua'].includes(c)) score += 4;
    if (['dtbhk1', 'dtbhk2', 'dtbcanam', 'dtbmcn', 'kqhk1', 'kqhk2', 'kqcanam', 'nhanxet'].includes(c)) score += 4;
    if (matchSubjectColumn(c)) score += 3;
  }
  return score;
}

function getColumnHeadersForRow(rawRows: any[][], headerRowIdx: number): string[] {
  const row = rawRows[headerRowIdx] || [];
  const nextRow = rawRows[headerRowIdx + 1] || [];
  const maxCols = Math.max(row.length, nextRow.length);

  // Check if nextRow is a sub-header (e.g. TX1 | TX2 | TX3 | TX4 | TX5)
  const nextRowHasSubHeaders = nextRow.some((cell) => {
    const c = compactKey(cell);
    return (
      ['tx1', 'tx2', 'tx3', 'tx4', 'tx5', '1', '2', '3', '4', '5', 'm1', 'm2', '15p1', '15p2', 'gk', 'ck'].includes(c) ||
      c.startsWith('tx') ||
      c.startsWith('ddg')
    );
  });

  // Check if nextRow looks like an actual student row (starts with STT = 1 or has a student code/name)
  const nextFirstCompact = compactKey(nextRow[0]);
  const nextLooksLikeData = nextFirstCompact === '1' || /^\d{6,}$/.test(String(nextRow[1] || '').trim());

  const headers: string[] = [];
  let effectiveSubRowUsed = false;

  if (nextRowHasSubHeaders && !nextLooksLikeData) {
    effectiveSubRowUsed = true;
  }

  for (let c = 0; c < maxCols; c++) {
    const top = String(row[c] ?? '').trim();
    const sub = effectiveSubRowUsed ? String(nextRow[c] ?? '').trim() : '';
    if (sub && top && compactKey(sub) !== compactKey(top)) {
      headers.push(sub);
    } else {
      headers.push(sub || top || `Cột ${c + 1}`);
    }
  }

  return headers;
}

export function analyzeWorksheet(
  workbook: XLSX.WorkBook,
  sheetName: string,
  preferredMode?: ExcelImportMode,
  preferredSemester?: 1 | 2 | 'year'
): DetectedSheetInfo {
  const ws = workbook.Sheets[sheetName];
  const rawRows: any[][] = ws
    ? (XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }) as any[][])
    : [];

  // Find best header row in top 25 rows
  let headerRowIndex = 0;
  let bestScore = -1;
  const scanLimit = Math.min(25, rawRows.length);
  for (let i = 0; i < scanLimit; i++) {
    const sc = scoreHeaderRowCandidate(rawRows[i]);
    if (sc > bestScore) {
      bestScore = sc;
      headerRowIndex = i;
    }
  }

  // Check if the row immediately below headerRowIndex is a sub-header row (e.g., TX1..TX5 under ĐĐGtx)
  const headers = getColumnHeadersForRow(rawRows, headerRowIndex);
  const subRow = rawRows[headerRowIndex + 1] || [];
  const subRowIsSubHeader =
    rawRows.length > headerRowIndex + 1 &&
    subRow.some((cell) => {
      const c = compactKey(cell);
      return ['tx1', 'tx2', 'tx3', 'tx4', 'tx5'].includes(c);
    }) &&
    compactKey(subRow[0]) !== '1';

  const effectiveDataStartRow = subRowIsSubHeader ? headerRowIndex + 2 : headerRowIndex + 1;

  const columns: ExcelColumnOption[] = headers.map((label, index) => ({
    index,
    label: label || `Cột ${index + 1}`,
  }));

  let studentCodeCol: number | null = null;
  let fullNameCol: number | null = null;
  let lastNameCol: number | null = null;
  let firstNameCol: number | null = null;
  let dobCol: number | null = null;

  const subjectFieldCols: Partial<Record<SubjectColKey, number | null>> = {};
  const multiSubjectCols: Record<string, number | null> = {};

  let txFallbackCount = 0;

  columns.forEach(({ index, label }) => {
    const c = compactKey(label);
    if (!c) return;

    // Student identity
    if (studentCodeCol === null && ['mahs', 'mahocsinh', 'madinhdanh', 'mshs', 'studentcode', 'mahsbn', 'sobaodanh'].includes(c)) {
      studentCodeCol = index;
      return;
    }
    if (fullNameCol === null && ['hovaten', 'hoten', 'hotenhocsinh', 'tenhocsinh', 'fullname', 'hovatenhs'].includes(c)) {
      fullNameCol = index;
      return;
    }
    if (lastNameCol === null && ['ho', 'hodem', 'holot'].includes(c)) {
      lastNameCol = index;
      return;
    }
    if (firstNameCol === null && ['ten', 'tenhs'].includes(c)) {
      firstNameCol = index;
      return;
    }
    if (dobCol === null && ['ngaysinh', 'dob', 'namsinh', 'ngaythangnamsinh'].includes(c)) {
      dobCol = index;
      return;
    }

    // Subject semester / year columns
    if (c === 'tx1' || c.startsWith('tx1') || c === 'ddgtx1' || c === 'diemtx1' || c === 'heso11' || c === 'cot1') {
      subjectFieldCols.tx1 = index;
      return;
    }
    if (c === 'tx2' || c.startsWith('tx2') || c === 'ddgtx2' || c === 'diemtx2' || c === 'heso12' || c === 'cot2') {
      subjectFieldCols.tx2 = index;
      return;
    }
    if (c === 'tx3' || c.startsWith('tx3') || c === 'ddgtx3' || c === 'diemtx3' || c === 'heso13' || c === 'cot3') {
      subjectFieldCols.tx3 = index;
      return;
    }
    if (c === 'tx4' || c.startsWith('tx4') || c === 'ddgtx4' || c === 'diemtx4' || c === 'heso14' || c === 'cot4') {
      subjectFieldCols.tx4 = index;
      return;
    }
    if (c === 'tx5' || c.startsWith('tx5') || c === 'ddgtx5' || c === 'diemtx5' || c === 'heso15' || c === 'cot5') {
      subjectFieldCols.tx5 = index;
      return;
    }
    if (c.includes('ddgtx') || c === 'tx' || c === 'thuongxuyen' || c === 'mieng' || c === '15phut' || c === '15p') {
      txFallbackCount += 1;
      if (txFallbackCount === 1 && subjectFieldCols.tx1 == null) subjectFieldCols.tx1 = index;
      else if (txFallbackCount === 2 && subjectFieldCols.tx2 == null) subjectFieldCols.tx2 = index;
      else if (txFallbackCount === 3 && subjectFieldCols.tx3 == null) subjectFieldCols.tx3 = index;
      else if (txFallbackCount === 4 && subjectFieldCols.tx4 == null) subjectFieldCols.tx4 = index;
      else if (txFallbackCount === 5 && subjectFieldCols.tx5 == null) subjectFieldCols.tx5 = index;
      return;
    }
    if (
      c === 'gk' ||
      c.includes('ddggk') ||
      c.includes('giuaky') ||
      c.includes('giuaki') ||
      c === '1tiet' ||
      c === 'heso2'
    ) {
      if (subjectFieldCols.gk == null) subjectFieldCols.gk = index;
      return;
    }
    if (
      c === 'ck' ||
      c.includes('ddgck') ||
      c.includes('cuoiky') ||
      c.includes('cuoiki') ||
      c.includes('thihk') ||
      c === 'heso3'
    ) {
      if (subjectFieldCols.ck == null) subjectFieldCols.ck = index;
      return;
    }
    if (c === 'dtbhk1' || c === 'tbmhk1' || c === 'hk1' || c === 'diemhk1' || c.startsWith('kqhk1')) {
      subjectFieldCols.avgHK1 = index;
      return;
    }
    if (c === 'dtbhk2' || c === 'tbmhk2' || c === 'hk2' || c === 'diemhk2' || c.startsWith('kqhk2')) {
      subjectFieldCols.avgHK2 = index;
      return;
    }
    if (c === 'dtbcanam' || c === 'dtbmcn' || c === 'tbmcn' || c === 'canam' || c.startsWith('kqcanam') || c === 'kqcn') {
      subjectFieldCols.avgYear = index;
      return;
    }
    if (
      c === 'dtbmhk' ||
      c === 'dtb' ||
      c === 'tbm' ||
      c === 'diemtb' ||
      c === 'trungbinhmon' ||
      c === 'kqdanhgia' ||
      c === 'kq' ||
      c === 'ketqua' ||
      c === 'ketquadanhgia'
    ) {
      subjectFieldCols.avgScore = index;
      return;
    }
    if (c.includes('nhanxet') || c === 'ghichu' || c === 'danhgia') {
      if (subjectFieldCols.comment == null) subjectFieldCols.comment = index;
      return;
    }

    // Multi-subject summary columns
    const matchedSubId = matchSubjectColumn(c);
    if (matchedSubId && multiSubjectCols[matchedSubId] == null) {
      multiSubjectCols[matchedSubId] = index;
    }
  });

  // Detect VNEDU split "Họ và tên" merged across 2 adjacent columns (e.g., col 1 = "Họ và tên" [Họ đệm], col 2 = empty header [Tên])
  if (fullNameCol !== null && firstNameCol === null) {
    const nextIdx = fullNameCol + 1;
    const nextColHeader = columns[nextIdx]?.label || '';
    const nextColIsUnnamed =
      !nextColHeader ||
      /^cột\s+\d+$/i.test(nextColHeader.trim()) ||
      compactKey(nextColHeader) === compactKey(columns[fullNameCol]?.label || '');
    const nextIsNotMappedToScore =
      !Object.values(subjectFieldCols).includes(nextIdx) &&
      !Object.values(multiSubjectCols).includes(nextIdx) &&
      dobCol !== nextIdx &&
      studentCodeCol !== nextIdx;

    if (nextColIsUnnamed && nextIsNotMappedToScore) {
      let textSamples = 0;
      const sampleEnd = Math.min(rawRows.length, effectiveDataStartRow + 10);
      for (let r = effectiveDataStartRow; r < sampleEnd; r++) {
        const v = String(rawRows[r]?.[nextIdx] ?? '').trim();
        if (v && /^[A-Za-zÀ-ỹ\s]+$/.test(v) && v.length <= 25 && !['đ', 'đạt', 'cđ', 'chưa đạt'].includes(v.toLowerCase())) {
          textSamples++;
        }
      }
      if (textSamples >= 2) {
        lastNameCol = fullNameCol;
        firstNameCol = nextIdx;
        fullNameCol = null;
      }
    }
  }

  // Determine detected mode
  const multiSubjectCount = Object.keys(multiSubjectCols).length;
  const hasSubjectComponentCols =
    subjectFieldCols.tx1 != null ||
    subjectFieldCols.tx2 != null ||
    subjectFieldCols.gk != null ||
    subjectFieldCols.ck != null;
  const hasYearCols = subjectFieldCols.avgHK1 != null || subjectFieldCols.avgHK2 != null || subjectFieldCols.avgYear != null;

  let detectedMode: ExcelImportMode = preferredMode || 'subject_semester';
  if (multiSubjectCount >= 3) {
    detectedMode = 'multi_subject_summary';
  } else if (hasYearCols && !hasSubjectComponentCols) {
    detectedMode = 'subject_year';
  } else if (hasSubjectComponentCols || preferredSemester !== 'year') {
    detectedMode = preferredMode === 'multi_subject_summary' && multiSubjectCount >= 1
      ? 'multi_subject_summary'
      : preferredSemester === 'year'
      ? 'subject_year'
      : 'subject_semester';
  }

  return {
    sheetName,
    headerRowIndex: effectiveDataStartRow - 1,
    columns,
    detectedMode,
    studentCodeCol,
    fullNameCol,
    lastNameCol,
    firstNameCol,
    dobCol,
    subjectFieldCols,
    multiSubjectCols,
    rawRows,
  };
}

export function matchExcelRowsToStudents(
  sheetInfo: DetectedSheetInfo,
  students: Student[],
  mode: ExcelImportMode,
  isSubjectScored: boolean
): ParsedExcelStudentMatch[] {
  const {
    rawRows,
    headerRowIndex,
    studentCodeCol,
    fullNameCol,
    lastNameCol,
    firstNameCol,
    dobCol,
    subjectFieldCols,
    multiSubjectCols,
  } = sheetInfo;

  // Build fast lookup maps for students
  const byCode = new Map<string, Student>();
  const byFullNameNorm = new Map<string, Student[]>();

  students.forEach((st) => {
    if (st.studentCode) {
      byCode.set(st.studentCode.trim().toLowerCase(), st);
    }
    const nameNorm = normalizeTextVN(st.fullName);
    if (nameNorm) {
      const list = byFullNameNorm.get(nameNorm) || [];
      list.push(st);
      byFullNameNorm.set(nameNorm, list);
    }
  });

  const results: ParsedExcelStudentMatch[] = [];
  const dataStart = headerRowIndex + 1;

  for (let r = dataStart; r < rawRows.length; r++) {
    const row = rawRows[r];
    if (!Array.isArray(row) || row.every((c) => String(c ?? '').trim() === '')) {
      continue;
    }

    const rawCode = studentCodeCol !== null ? String(row[studentCodeCol] ?? '').trim() : '';
    let rawName = '';
    if (fullNameCol !== null) {
      rawName = String(row[fullNameCol] ?? '').trim();
    } else if (lastNameCol !== null || firstNameCol !== null) {
      const last = lastNameCol !== null ? String(row[lastNameCol] ?? '').trim() : '';
      const first = firstNameCol !== null ? String(row[firstNameCol] ?? '').trim() : '';
      rawName = `${last} ${first}`.trim();
    }

    const rawDob = dobCol !== null ? parseExcelDob(row[dobCol]) : '';

    // Skip footer/summary rows like "Tổng số", "Thống kê học kỳ", "Số học sinh đạt", "Giáo viên bộ môn", "Ghi chú"
    const nameNorm = normalizeTextVN(rawName);
    const firstCellNorm = normalizeTextVN(row[0]);
    if (
      firstCellNorm.startsWith('thong ke') ||
      firstCellNorm.startsWith('so hoc sinh') ||
      firstCellNorm.startsWith('so luong') ||
      nameNorm.startsWith('thong ke') ||
      nameNorm.startsWith('so hoc sinh') ||
      nameNorm.startsWith('so luong') ||
      (!rawCode &&
        (!nameNorm ||
          nameNorm === 'dat' ||
          nameNorm === 'chua' ||
          nameNorm === 'chua dat' ||
          nameNorm.startsWith('tong ') ||
          nameNorm.startsWith('si so') ||
          nameNorm.startsWith('ghi chu') ||
          nameNorm.startsWith('giao vien') ||
          nameNorm.startsWith('nguoi lap')))
    ) {
      continue;
    }

    let matchedStudent: Student | null = null;
    let matchMethod: ParsedExcelStudentMatch['matchMethod'] = 'unmatched';
    const warnings: string[] = [];

    // 1. Try matching by Student Code
    if (rawCode) {
      const byCodeMatch = byCode.get(rawCode.toLowerCase());
      if (byCodeMatch) {
        matchedStudent = byCodeMatch;
        matchMethod = 'code';
      }
    }

    // 2. Fallback to Normalized Full Name (+ DOB disambiguation)
    if (!matchedStudent && nameNorm) {
      const candidates = byFullNameNorm.get(nameNorm) || [];
      if (candidates.length === 1) {
        matchedStudent = candidates[0];
        matchMethod = 'name';
      } else if (candidates.length > 1) {
        if (rawDob) {
          const dobMatch = candidates.find((c) => c.dob === rawDob);
          if (dobMatch) {
            matchedStudent = dobMatch;
            matchMethod = 'name+dob';
          }
        }
        if (!matchedStudent) {
          matchedStudent = candidates[0];
          matchMethod = 'name';
          warnings.push('Trùng họ tên trong lớp, đã chọn theo thứ tự danh sách.');
        }
      }
    }

    const parsedValues: Partial<Record<SubjectColKey, number | string | null>> = {};
    const parsedMultiSubjects: Record<string, number | string | null> = {};
    let hasAnyValue = false;

    if (mode === 'multi_subject_summary') {
      for (const subj of GRADEBOOK_SUBJECTS) {
        const colIdx = multiSubjectCols[subj.id];
        if (colIdx === null || colIdx === undefined) continue;
        const cellVal = row[colIdx];
        if (subj.isScored) {
          const num = parseScoreCell(cellVal);
          if (num !== null) {
            parsedMultiSubjects[subj.id] = num;
            hasAnyValue = true;
          }
        } else {
          const rem = parseEvaluatedRemarkCell(cellVal);
          if (rem) {
            parsedMultiSubjects[subj.id] = rem;
            hasAnyValue = true;
          }
        }
      }
    } else if (mode === 'subject_year') {
      const yearKeys: Array<{ key: 'avgHK1' | 'avgHK2' | 'avgYear'; label: string }> = [
        { key: 'avgHK1', label: 'HK1' },
        { key: 'avgHK2', label: 'HK2' },
        { key: 'avgYear', label: 'Cả năm' },
      ];

      yearKeys.forEach(({ key, label }) => {
        const colIdx = subjectFieldCols[key];
        if (colIdx === null || colIdx === undefined) return;
        const rawCell = row[colIdx];
        if (String(rawCell ?? '').trim() === '') return;

        if (!isSubjectScored) {
          const qVal = GradebookService.parseQualitativeGrade(rawCell);
          if (qVal !== null) {
            parsedValues[key] = qVal;
            hasAnyValue = true;
          } else {
            warnings.push(`Giá trị "${String(rawCell).trim()}" ở cột ${label} không hợp lệ (chỉ nhận Đ / Đạt hoặc CĐ / Chưa đạt).`);
          }
        } else {
          const num = parseScoreCell(rawCell);
          if (num !== null) {
            parsedValues[key] = num;
            hasAnyValue = true;
          } else {
            warnings.push(`Giá trị "${String(rawCell).trim()}" ở cột ${label} không hợp lệ (0–10).`);
          }
        }
      });

      const cmt = subjectFieldCols.comment != null ? String(row[subjectFieldCols.comment] ?? '').trim() : '';
      if (cmt) {
        parsedValues.comment = cmt;
        hasAnyValue = true;
      }
    } else {
      // subject_semester
      const scoreKeys: SubjectColKey[] = ['tx1', 'tx2', 'tx3', 'tx4', 'tx5', 'gk', 'ck', 'avgScore'];
      scoreKeys.forEach((k) => {
        const colIdx = subjectFieldCols[k];
        if (colIdx === null || colIdx === undefined) return;
        const rawCell = row[colIdx];
        if (String(rawCell ?? '').trim() === '') return;

        if (!isSubjectScored) {
          const qVal = GradebookService.parseQualitativeGrade(rawCell);
          if (qVal !== null) {
            parsedValues[k] = qVal;
            hasAnyValue = true;
          } else {
            warnings.push(
              `Giá trị "${String(rawCell).trim()}" ở cột ${k.toUpperCase()} không hợp lệ (chỉ nhận Đ / Đạt hoặc CĐ / Chưa đạt).`
            );
          }
          return;
        }

        const num = parseScoreCell(rawCell);
        if (num !== null) {
          parsedValues[k] = num;
          hasAnyValue = true;
        } else {
          warnings.push(`Giá trị "${String(rawCell).trim()}" ở cột ${k.toUpperCase()} không hợp lệ (0–10).`);
        }
      });

      if (subjectFieldCols.comment != null) {
        const cmt = String(row[subjectFieldCols.comment] ?? '').trim();
        if (cmt) {
          parsedValues.comment = cmt;
          hasAnyValue = true;
        }
      }
    }

    if (!matchedStudent) {
      warnings.push('Không tìm thấy học sinh khớp trong lớp.');
    }

    results.push({
      rowNumber: r + 1,
      rawStudentCode: rawCode,
      rawFullName: rawName,
      rawDob,
      matchedStudent,
      matchMethod,
      parsedValues,
      parsedMultiSubjects,
      hasAnyValue,
      warnings,
    });
  }

  return results;
}

export function applyMatchedRowsToSubjectScores(
  existingScores: SubjectScore[],
  matches: ParsedExcelStudentMatch[],
  mode: 'subject_semester' | 'subject_year',
  isSubjectScored: boolean,
  overwriteEmptyCells: boolean
): { updatedScores: SubjectScore[]; updatedStudentsCount: number; updatedCellsCount: number } {
  const matchByStudentId = new Map<string, ParsedExcelStudentMatch>();
  matches.forEach((m) => {
    if (m.matchedStudent && (m.hasAnyValue || overwriteEmptyCells)) {
      matchByStudentId.set(m.matchedStudent.id, m);
    }
  });

  const nowIso = new Date().toISOString();
  let updatedStudentsCount = 0;
  let updatedCellsCount = 0;

  const updatedScores = existingScores.map((row) => {
    const match = matchByStudentId.get(row.studentId);
    if (!match) return row;

    const next: SubjectScore = { ...row, updatedAt: nowIso };
    let rowModified = false;

    if (mode === 'subject_year') {
      if (!isSubjectScored) {
        const h1 = GradebookService.parseQualitativeGrade(match.parsedValues.avgHK1);
        const h2 = GradebookService.parseQualitativeGrade(match.parsedValues.avgHK2);
        const y = GradebookService.parseQualitativeGrade(match.parsedValues.avgYear);

        if (h1 !== null) {
          next.avgHK1 = h1;
          updatedCellsCount++;
          rowModified = true;
        } else if (overwriteEmptyCells) {
          next.avgHK1 = null;
        }

        if (h2 !== null) {
          next.avgHK2 = h2;
          updatedCellsCount++;
          rowModified = true;
        } else if (overwriteEmptyCells) {
          next.avgHK2 = null;
        }

        const calculatedYear = GradebookService.calculateYearRemark(next.avgHK1 ?? null, next.avgHK2 ?? null);
        if (y !== null && (h2 === null || calculatedYear === null)) {
          next.avgYear = y;
          next.avgScore = y;
          updatedCellsCount++;
          rowModified = true;
        } else {
          next.avgYear = calculatedYear;
          next.avgScore = calculatedYear;
        }
      } else {
        const h1 = typeof match.parsedValues.avgHK1 === 'number' ? match.parsedValues.avgHK1 : undefined;
        const h2 = typeof match.parsedValues.avgHK2 === 'number' ? match.parsedValues.avgHK2 : undefined;
        const y = typeof match.parsedValues.avgYear === 'number' ? match.parsedValues.avgYear : undefined;

        if (h1 !== undefined) {
          next.avgHK1 = h1;
          updatedCellsCount++;
          rowModified = true;
        } else if (overwriteEmptyCells) {
          next.avgHK1 = null;
        }

        if (h2 !== undefined) {
          next.avgHK2 = h2;
          updatedCellsCount++;
          rowModified = true;
        } else if (overwriteEmptyCells) {
          next.avgHK2 = null;
        }

        const calculatedYear = GradebookService.calculateYearTBM(next.avgHK1 ?? null, next.avgHK2 ?? null);
        if (y !== undefined && calculatedYear === null) {
          next.avgYear = y;
          next.avgScore = y;
          updatedCellsCount++;
          rowModified = true;
        } else if (y !== undefined && (h1 === undefined || h2 === undefined)) {
          next.avgYear = y;
          next.avgScore = y;
          updatedCellsCount++;
          rowModified = true;
        } else {
          next.avgYear = calculatedYear;
          next.avgScore = calculatedYear;
        }
      }

      if (typeof match.parsedValues.comment === 'string') {
        next.comment = match.parsedValues.comment;
        updatedCellsCount++;
        rowModified = true;
      }
    } else {
      const scoreKeys: Array<'tx1' | 'tx2' | 'tx3' | 'tx4' | 'tx5' | 'gk' | 'ck'> = [
        'tx1',
        'tx2',
        'tx3',
        'tx4',
        'tx5',
        'gk',
        'ck',
      ];
      scoreKeys.forEach((k) => {
        const val = match.parsedValues[k];
        if (!isSubjectScored) {
          const qVal = GradebookService.parseQualitativeGrade(val);
          if (qVal !== null) {
            next[k] = qVal;
            updatedCellsCount++;
            rowModified = true;
          } else if (overwriteEmptyCells) {
            next[k] = null;
          }
        } else if (typeof val === 'number') {
          next[k] = val;
          updatedCellsCount++;
          rowModified = true;
        } else if (overwriteEmptyCells) {
          next[k] = null;
        }
      });

      if (!isSubjectScored) {
        const calculatedRemark = GradebookService.calculateRemarkResultHK(next);
        const importedAvg = GradebookService.parseQualitativeGrade(match.parsedValues.avgScore);
        if (calculatedRemark !== null) {
          next.avgScore = calculatedRemark;
        } else if (importedAvg !== null) {
          next.avgScore = importedAvg;
          updatedCellsCount++;
          rowModified = true;
        } else if (overwriteEmptyCells) {
          next.avgScore = null;
        }
      } else {
        const calculatedAvg = GradebookService.calculateTBMHK(next, isSubjectScored);
        if (calculatedAvg !== null) {
          next.avgScore = calculatedAvg;
        } else if (typeof match.parsedValues.avgScore === 'number') {
          next.avgScore = match.parsedValues.avgScore;
          updatedCellsCount++;
          rowModified = true;
        } else if (overwriteEmptyCells) {
          next.avgScore = null;
        }
      }

      if (typeof match.parsedValues.comment === 'string') {
        next.comment = match.parsedValues.comment;
        updatedCellsCount++;
        rowModified = true;
      } else if (overwriteEmptyCells) {
        next.comment = '';
      }
    }

    if (rowModified || overwriteEmptyCells) {
      updatedStudentsCount++;
    }
    return next;
  });

  return { updatedScores, updatedStudentsCount, updatedCellsCount };
}

export function applyMultiSubjectSummaryImport(
  classId: string,
  semester: 1 | 2 | 'year',
  students: Student[],
  classInfo: ClassInfo | undefined,
  matches: ParsedExcelStudentMatch[]
): { updatedSubjectsCount: number; updatedCellsCount: number } {
  const matchByStudentId = new Map<string, ParsedExcelStudentMatch>();
  matches.forEach((m) => {
    if (m.matchedStudent && m.hasAnyValue) {
      matchByStudentId.set(m.matchedStudent.id, m);
    }
  });

  const nowIso = new Date().toISOString();
  let updatedSubjectsCount = 0;
  let updatedCellsCount = 0;

  GRADEBOOK_SUBJECTS.forEach((subj) => {
    // Check if any matched row has data for this subject
    const hasAnyForSubject = Array.from(matchByStudentId.values()).some(
      (m) => m.parsedMultiSubjects[subj.id] !== undefined
    );
    if (!hasAnyForSubject) return;

    const currentScores = GradebookService.getSubjectScores(
      classId,
      semester,
      subj.id,
      students,
      classInfo
    );

    let subjModified = false;
    const updatedScores = currentScores.map((row) => {
      const m = matchByStudentId.get(row.studentId);
      if (!m) return row;
      const incomingVal = m.parsedMultiSubjects[subj.id];
      if (incomingVal === undefined || incomingVal === null) return row;

      subjModified = true;
      updatedCellsCount++;

      if (subj.isScored && typeof incomingVal === 'number') {
        if (semester === 'year') {
          return {
            ...row,
            avgYear: incomingVal,
            avgScore: incomingVal,
            updatedAt: nowIso,
          };
        }
        return {
          ...row,
          avgScore: incomingVal,
          updatedAt: nowIso,
        };
      }

      if (!subj.isScored && typeof incomingVal === 'string') {
        const qVal = GradebookService.parseQualitativeGrade(incomingVal);
        const label = qVal === 'CĐ' ? 'Chưa đạt' : qVal === 'Đ' ? 'Đạt' : incomingVal;
        const existingCommentIsGeneric =
          !row.comment ||
          row.comment.trim() === '' ||
          GradebookService.parseQualitativeGrade(row.comment) !== null;

        if (semester === 'year') {
          return {
            ...row,
            avgYear: qVal,
            avgScore: qVal,
            comment: existingCommentIsGeneric ? label : row.comment,
            updatedAt: nowIso,
          };
        }
        return {
          ...row,
          avgScore: qVal,
          comment: existingCommentIsGeneric ? label : row.comment,
          updatedAt: nowIso,
        };
      }

      return row;
    });

    if (subjModified) {
      updatedSubjectsCount++;
      GradebookService.saveSubjectScores(classId, semester, subj.id, updatedScores, true);
    }
  });

  return { updatedSubjectsCount, updatedCellsCount };
}

export function downloadGradebookTemplateExcel(
  mode: ExcelImportMode,
  classInfo: ClassInfo,
  students: Student[],
  subject: SubjectItem,
  semester: 1 | 2 | 'year'
): void {
  const wb = XLSX.utils.book_new();
  const semText = semester === 'year' ? 'Ca_Nam' : `HK${semester}`;

  if (mode === 'multi_subject_summary') {
    const headers = [
      'STT',
      'Mã HS',
      'Họ và tên',
      'Ngày sinh',
      ...GRADEBOOK_SUBJECTS.map((s) => {
        if (s.id === 'li') return 'Lí';
        if (s.id === 'hoa') return 'Hóa';
        if (s.id === 'sinh') return 'Sinh';
        if (s.id === 'su') return 'Sử';
        if (s.id === 'dia') return 'Địa';
        if (s.id === 'ktpl') return 'KTPL';
        if (s.id === 'tin') return 'Tin';
        if (s.id === 'cn') return 'CN';
        if (s.id === 'gdtc') return 'GDTC';
        if (s.id === 'gdqp') return 'GDQP';
        if (s.id === 'hdtn') return 'HĐTN';
        if (s.id === 'gddp') return 'GDĐP';
        if (s.id === 'toan') return 'Toán';
        if (s.id === 'van') return 'Văn';
        if (s.id === 'anh') return 'Anh';
        return s.name;
      }),
    ];
    const rows = students.map((st, idx) => [
      idx + 1,
      st.studentCode,
      st.fullName,
      GradebookService.formatDateVN(st.dob),
      ...GRADEBOOK_SUBJECTS.map(() => ''),
    ]);
    const ws = XLSX.utils.aoa_to_sheet([
      [`MẪU NHẬP ĐIỂM TRUNG BÌNH CÁC MÔN - LỚP ${classInfo.name} (${semText})`],
      [],
      headers,
      ...rows,
    ]);
    XLSX.utils.book_append_sheet(wb, ws, `Mau_DTB_${semText}`);
    XLSX.writeFile(wb, `Mau_Nhap_Diem_TB_Cac_Mon_Lop_${classInfo.name}_${semText}.xlsx`);
    return;
  }

  if (mode === 'subject_year') {
    const headers = subject.isScored
      ? ['STT', 'Mã HS', 'Họ và tên', 'Ngày sinh', 'ĐTB HK1', 'ĐTB HK2', 'ĐTB Cả năm', 'Nhận xét cả năm']
      : ['STT', 'Mã HS', 'Họ và tên', 'Ngày sinh', 'KQ HK1 (Đ/CĐ)', 'KQ HK2 (Đ/CĐ)', 'KQ Cả năm (Đ/CĐ)', 'Nhận xét cả năm'];
    const rows = students.map((st, idx) => [
      idx + 1,
      st.studentCode,
      st.fullName,
      GradebookService.formatDateVN(st.dob),
      '',
      '',
      '',
      '',
    ]);
    const ws = XLSX.utils.aoa_to_sheet([
      [`MẪU SỔ ĐIỂM CẢ NĂM - MÔN ${subject.name.toUpperCase()} - LỚP ${classInfo.name}`],
      [],
      headers,
      ...rows,
    ]);
    XLSX.utils.book_append_sheet(wb, ws, `Mau_${subject.code}_CN`);
    XLSX.writeFile(wb, `Mau_So_Diem_${subject.code}_Lop_${classInfo.name}_CN.xlsx`);
    return;
  }

  const headers = subject.isScored
    ? [
        'STT',
        'Mã HS',
        'Họ và tên',
        'Ngày sinh',
        'TX1',
        'TX2',
        'TX3',
        'TX4',
        'TX5',
        'ĐĐGgk (Hệ số 2)',
        'ĐĐGck (Hệ số 3)',
        'ĐTBmhk',
        'Nhận xét',
      ]
    : [
        'STT',
        'Mã HS',
        'Họ và tên',
        'Ngày sinh',
        'TX1',
        'TX2',
        'TX3',
        'TX4',
        'TX5',
        'ĐĐGgk',
        'ĐĐGck',
        'ĐTBmhk',
        'Nhận xét',
      ];
  const rows = students.map((st, idx) => [
    idx + 1,
    st.studentCode,
    st.fullName,
    GradebookService.formatDateVN(st.dob),
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
    '',
  ]);
  const subjectTitle =
    subject.id === 'gddp' ? 'NỘI DUNG GIÁO DỤC CỦA ĐỊA PHƯƠNG' : subject.name.toUpperCase();
  const ws = XLSX.utils.aoa_to_sheet([
    ['SỞ GIÁO DỤC VÀ ĐÀO TẠO AN GIANG'],
    ['TRƯỜNG THPT QUỐC THÁI'],
    [`BẢNG ĐIỂM CHI TIẾT - MÔN ${subjectTitle} - ${semester === 'year' ? 'CẢ NĂM' : `HỌC KỲ ${semester}`} - NĂM HỌC ${classInfo.academicYear}`],
    [`Khối ${classInfo.grade || 11} - Lớp ${classInfo.name}${!subject.isScored ? ' (Nhập Đ hoặc CĐ cho TX1-TX5, ĐĐGgk, ĐĐGck, ĐTBmhk)' : ''}`],
    [],
    headers,
    ...rows,
  ]);
  XLSX.utils.book_append_sheet(wb, ws, `Mau_${subject.code}_${semText}`);
  XLSX.writeFile(wb, `Mau_So_Diem_${subject.code}_Lop_${classInfo.name}_${semText}.xlsx`);
}
