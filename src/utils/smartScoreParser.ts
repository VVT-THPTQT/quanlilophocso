import { Student } from '../types';

export interface ParsedScoreDraft {
  id: string;
  selected: boolean;
  kind: 'violation' | 'achievement';
  rawStudentName: string;
  matchedStudentId: string;
  date: string;
  titleOrType: string;
  content: string;
  points: number;
  confidence: 'high' | 'medium' | 'low';
}

export interface SmartParseDefaults {
  defaultKind: 'auto' | 'violation' | 'achievement';
  defaultDate: string;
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
    let givenNameBonus = sGivenName === rGivenName ? 0.45 : 0;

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
  'tre gio',
  'vang',
  'nghi hoc',
  'khong dong phuc',
  'dong phuc',
  'bang ten',
  'noi chuyen',
  'mat trat tu',
  'khong lam bai',
  'thieu bai',
  'quen vo',
  'quen sach',
  'dien thoai',
  'an vat',
  'xa rac',
  'khong truc nhat',
  'truc nhat',
  'ngu gat',
  'hoc yeu',
  'diem kem',
  'tru diem',
  'diem tru',
  'ky luat',
  'nhac nho',
  'bo tiet',
  'cup tiet',
];

const ACHIEVEMENT_KEYWORDS = [
  'khen thuong',
  'thanh tich',
  'phat bieu',
  'xay dung bai',
  'diem tot',
  'diem cao',
  'diem 9',
  'diem 10',
  'hoa diem tot',
  'tich cuc',
  'guong mau',
  'giup ban',
  'nhat duoc',
  'phong trao',
  'van nghe',
  'the thao',
  'hsg',
  'hoc sinh gioi',
  'cong diem',
  'diem cong',
  'diem thuong',
  'xuat sac',
  'tuyen duong',
];

function extractDateFromText(line: string, defaultDate: string): { date: string; cleaned: string } {
  const defaultYear = defaultDate.slice(0, 4) || String(new Date().getFullYear());

  // YYYY-MM-DD
  const isoMatch = line.match(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    const d = `${isoMatch[1]}-${isoMatch[2].padStart(2, '0')}-${isoMatch[3].padStart(2, '0')}`;
    return { date: d, cleaned: line.replace(isoMatch[0], ' ').trim() };
  }

  // DD/MM/YYYY or DD-MM-YYYY
  const vnFull = line.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/);
  if (vnFull) {
    const day = Number(vnFull[1]);
    const month = Number(vnFull[2]);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      const d = `${vnFull[3]}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return { date: d, cleaned: line.replace(vnFull[0], ' ').trim() };
    }
  }

  // DD/MM (assume defaultYear)
  const vnShort = line.match(/(?:ngày\s*)?\b(\d{1,2})\/(\d{1,2})\b/i);
  if (vnShort) {
    const day = Number(vnShort[1]);
    const month = Number(vnShort[2]);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      const d = `${defaultYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      return { date: d, cleaned: line.replace(vnShort[0], ' ').trim() };
    }
  }

  return { date: defaultDate, cleaned: line };
}

function extractPointsAndSign(
  text: string,
  defaultPoints: number
): { points: number; sign: '+' | '-' | null; cleaned: string } {
  // Match explicit signed points like "+5đ", "-2 điểm", "cộng 3đ", "trừ 5 điểm"
  const signedWordMatch = text.match(/(cộng|cong|thưởng|thuong|trừ|tru)\s*(\d{1,3})\s*(?:đ|diem|điểm)?\b/i);
  if (signedWordMatch) {
    const word = normalizeVietnameseText(signedWordMatch[1]);
    const sign: '+' | '-' = word.startsWith('tru') ? '-' : '+';
    const pts = Math.max(1, Math.min(100, Number(signedWordMatch[2]) || defaultPoints));
    return { points: pts, sign, cleaned: text.replace(signedWordMatch[0], ' ').trim() };
  }

  const signedNumMatch = text.match(/([+-])\s*(\d{1,3})\s*(?:đ|d|diem|điểm)?(?=\s|$|[.,;)])/i);
  if (signedNumMatch) {
    const sign = signedNumMatch[1] as '+' | '-';
    const pts = Math.max(1, Math.min(100, Number(signedNumMatch[2]) || defaultPoints));
    return { points: pts, sign, cleaned: text.replace(signedNumMatch[0], ' ').trim() };
  }

  const unsignedPtsMatch = text.match(/\b(\d{1,2})\s*(?:đ|diem|điểm)\b/i);
  if (unsignedPtsMatch) {
    const pts = Math.max(1, Math.min(100, Number(unsignedPtsMatch[1]) || defaultPoints));
    return { points: pts, sign: null, cleaned: text.replace(unsignedPtsMatch[0], ' ').trim() };
  }

  return { points: Math.max(1, Math.min(100, Number(defaultPoints) || 2)), sign: null, cleaned: text };
}

function detectKind(
  text: string,
  sign: '+' | '-' | null,
  sectionKind: 'auto' | 'violation' | 'achievement'
): 'violation' | 'achievement' {
  if (sign === '+') return 'achievement';
  if (sign === '-') return 'violation';
  const norm = normalizeVietnameseText(text);
  const hasAch = ACHIEVEMENT_KEYWORDS.some((kw) => norm.includes(kw));
  const hasVio = VIOLATION_KEYWORDS.some((kw) => norm.includes(kw));
  if (hasAch && !hasVio) return 'achievement';
  if (hasVio && !hasAch) return 'violation';
  if (sectionKind === 'achievement') return 'achievement';
  return 'violation';
}

/**
 * Instant client-side parser for pasted Vietnamese lists (Zalo, Excel, Word, Notes).
 * Works completely offline with 0 API calls and matches names against the active class roster.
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
  let activeKind: 'auto' | 'violation' | 'achievement' = defaults.defaultKind;
  let activeSectionReason = defaults.defaultReason || '';

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];

    // Check if this line is a section header (e.g., "VI PHẠM NGÀY 12/12:", "KHEN THƯỞNG:", "Ngày 12/12/2026")
    const normLine = normalizeVietnameseText(line);
    const { date: lineDate, cleaned: lineWithoutDate } = extractDateFromText(line, activeDate);
    if (lineDate !== activeDate && normalizeVietnameseText(lineWithoutDate).replace(/ngay/g, '').trim().length <= 2) {
      activeDate = lineDate;
      continue;
    }

    if (
      (normLine.startsWith('vi pham') || normLine.startsWith('danh sach vi pham') || normLine.startsWith('diem tru')) &&
      !line.includes('\t') &&
      line.length < 60 &&
      !findBestStudentMatch(line, students).student
    ) {
      activeKind = 'violation';
      if (lineDate !== activeDate) activeDate = lineDate;
      continue;
    }
    if (
      (normLine.startsWith('khen thuong') ||
        normLine.startsWith('danh sach khen thuong') ||
        normLine.startsWith('thanh tich') ||
        normLine.startsWith('diem cong')) &&
      !line.includes('\t') &&
      line.length < 60 &&
      !findBestStudentMatch(line, students).student
    ) {
      activeKind = 'achievement';
      if (lineDate !== activeDate) activeDate = lineDate;
      continue;
    }

    // Strip leading numbering / bullets (e.g. "1.", "2)", "-", "•", "*")
    line = line.replace(/^\s*(?:\d+[.):\-\s]+|[-•*+]\s+)/, '').trim();
    if (!line) continue;

    // Handle grouped format: "Đi trễ (-2đ): Nguyễn Văn An, Trần Thị Bình"
    const colonIdx = line.indexOf(':');
    if (colonIdx > 1 && colonIdx < 60 && !line.includes('\t')) {
      const left = line.slice(0, colonIdx).trim();
      const right = line.slice(colonIdx + 1).trim();
      const leftMatch = findBestStudentMatch(left, students);
      if (!leftMatch.student && right.length > 0) {
        // Left side is likely a reason/category, right side is 1 or more student names
        const { date: groupDate, cleaned: leftNoDate } = extractDateFromText(left, activeDate);
        const { points: groupPts, sign: groupSign, cleaned: leftReason } = extractPointsAndSign(
          leftNoDate,
          defaults.defaultPoints
        );
        const groupKind = detectKind(left, groupSign, activeKind);
        const studentChunks = right
          .split(/[,;]+/)
          .map((s) => s.trim())
          .filter(Boolean);

        if (studentChunks.length > 0) {
          for (const chunk of studentChunks) {
            const { points: itemPts, sign: itemSign, cleaned: nameClean } = extractPointsAndSign(chunk, groupPts);
            const finalKind = itemSign ? detectKind(chunk, itemSign, groupKind) : groupKind;
            const match = findBestStudentMatch(nameClean, students);
            const reasonText =
              leftReason.replace(/[:\-–—]+$/, '').trim() ||
              activeSectionReason ||
              (finalKind === 'achievement' ? 'Khen thưởng học tập / nề nếp' : 'Vi phạm nề nếp');

            drafts.push({
              id: `draft-${Date.now()}-${drafts.length}-${Math.random().toString(36).slice(2, 6)}`,
              selected: true,
              kind: finalKind,
              rawStudentName: nameClean || chunk,
              matchedStudentId: match.student?.id || '',
              date: groupDate,
              titleOrType: reasonText.slice(0, 80),
              content: reasonText,
              points: itemPts,
              confidence: match.confidence,
            });
          }
          continue;
        }
      }
    }

    // Standard single-row format (Excel tabs, " - ", " | ", or comma separated)
    const { date: parsedDate, cleaned: noDateLine } = extractDateFromText(line, activeDate);
    const { points: parsedPts, sign: parsedSign, cleaned: noPtsLine } = extractPointsAndSign(
      noDateLine,
      defaults.defaultPoints
    );

    let namePart = noPtsLine;
    let reasonPart = '';

    if (noPtsLine.includes('\t')) {
      const cols = noPtsLine
        .split('\t')
        .map((c) => c.trim())
        .filter(Boolean);
      // Skip leading STT column if numeric
      const startCol = cols.length > 1 && /^\d+$/.test(cols[0]) ? 1 : 0;
      namePart = cols[startCol] || '';
      reasonPart = cols.slice(startCol + 1).join(' - ');
    } else if (/\s+[-–—|]\s+/.test(noPtsLine)) {
      const parts = noPtsLine.split(/\s+[-–—|]\s+/).map((p) => p.trim());
      namePart = parts[0] || '';
      reasonPart = parts.slice(1).join(' - ');
    } else if (noPtsLine.includes(',')) {
      const parts = noPtsLine.split(',').map((p) => p.trim()).filter(Boolean);
      // Check if ALL comma parts look like student names (e.g., "Nguyễn Văn An, Lê Thị Bình")
      const allPartsAreStudents =
        parts.length >= 2 && parts.every((p) => Boolean(findBestStudentMatch(p, students).student));
      if (allPartsAreStudents) {
        const finalKind = detectKind(line, parsedSign, activeKind);
        const fallbackReason =
          activeSectionReason ||
          (finalKind === 'achievement' ? 'Khen thưởng học tập / nề nếp' : 'Vi phạm nề nếp');
        for (const p of parts) {
          const match = findBestStudentMatch(p, students);
          drafts.push({
            id: `draft-${Date.now()}-${drafts.length}-${Math.random().toString(36).slice(2, 6)}`,
            selected: true,
            kind: finalKind,
            rawStudentName: p,
            matchedStudentId: match.student?.id || '',
            date: parsedDate,
            titleOrType: fallbackReason.slice(0, 80),
            content: fallbackReason,
            points: parsedPts,
            confidence: match.confidence,
          });
        }
        continue;
      }
      namePart = parts[0] || '';
      reasonPart = parts.slice(1).join(', ');
    } else if (colonIdx > 0) {
      namePart = noPtsLine.slice(0, colonIdx).trim();
      reasonPart = noPtsLine.slice(colonIdx + 1).trim();
    }

    const match = findBestStudentMatch(namePart, students);
    const kind = detectKind(`${reasonPart} ${line}`, parsedSign, activeKind);
    const finalReason =
      reasonPart.replace(/^[-–—:,\s]+/, '').trim() ||
      activeSectionReason ||
      (kind === 'achievement' ? 'Khen thưởng học tập / nề nếp' : 'Vi phạm nề nếp');

    drafts.push({
      id: `draft-${Date.now()}-${drafts.length}-${Math.random().toString(36).slice(2, 6)}`,
      selected: true,
      kind,
      rawStudentName: namePart || line,
      matchedStudentId: match.student?.id || '',
      date: parsedDate,
      titleOrType: finalReason.slice(0, 80),
      content: finalReason,
      points: parsedPts,
      confidence: match.confidence,
    });
  }

  return drafts;
}

/**
 * Compresses and resizes an uploaded/captured photo on an HTML canvas (max 1600px, JPEG 0.85)
 * so it uploads fast on mobile networks and stays safely below serverless payload limits.
 */
export function compressImageForAI(file: File | Blob): Promise<{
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
        const MAX_DIM = 1600;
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
        const compressedUrl = canvas.toDataURL('image/jpeg', 0.86);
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
