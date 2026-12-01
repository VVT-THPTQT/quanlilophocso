/**
 * Utility chuẩn hóa và xác thực ngày tháng năm sinh (DOB) cho học sinh đăng nhập
 * Hỗ trợ tất cả định dạng mà học sinh hoặc GVCN nhập vào:
 * - DD/MM/YYYY (vd: 22/01/2010, 01/08/2010)
 * - D/M/YYYY (vd: 1/8/2010, 3/4/2010)
 * - DD-MM-YYYY (vd: 22-01-2010, 01-08-2010)
 * - D-M-YYYY (vd: 1-8-2010)
 * - DD.MM.YYYY (vd: 22.01.2010, 01.08.2010)
 * - DDMMYYYY (vd: 22012010, 01082010)
 * - DMMYYYY (vd: 1082010, 3042010)
 * - DMYYYY (vd: 182010, 342010, 332010)
 * - YYYY-MM-DD (vd: 2010-01-22, 2010-08-01)
 * - YYYY/MM/DD (vd: 2010/01/22, 2010/08/01)
 * - YYYYMMDD (vd: 20100122, 20100801)
 * - DDMMYY, DD/MM/YY (vd: 220110, 22/01/10)
 * - ISO string: 2010-12-24T00:00:00.000Z
 * - Ngày tháng có khoảng trắng: 24 12 2010, 24 / 12 / 2010
 */

export interface ParsedDateParts {
  y: number;
  m: number;
  d: number;
}

export function parseDateParts(raw?: string | null): ParsedDateParts | null {
  if (!raw) return null;
  // Bỏ phần giờ nếu là ISO string (2010-12-24T00:00:00.000Z)
  const s = String(raw).trim().split('T')[0].trim();
  if (!s) return null;

  // 1. Nếu có dấu phân cách: /, -, ., hoặc khoảng trắng
  const parts = s.split(/[\/\-\.\s]+/);
  if (parts.length === 3) {
    const p0 = parseInt(parts[0], 10);
    const p1 = parseInt(parts[1], 10);
    const p2 = parseInt(parts[2], 10);
    if (!isNaN(p0) && !isNaN(p1) && !isNaN(p2)) {
      if (p0 > 1000) {
        // YYYY-MM-DD
        return { y: p0, m: p1, d: p2 };
      } else {
        // DD-MM-YYYY hoặc MM-DD-YYYY
        let y = p2;
        if (y < 100) y += y > 50 ? 1900 : 2000;
        let d = p0;
        let m = p1;
        // Nếu m > 12 và d <= 12 (định dạng tháng trước ngày), đổi lại
        if (m > 12 && d <= 12) {
          const tmp = d;
          d = m;
          m = tmp;
        }
        return { y, m, d };
      }
    }
  }

  // 2. Chuỗi chỉ chứa chữ số
  const digits = s.replace(/\D/g, '');
  if (digits.length === 8) {
    const start4 = parseInt(digits.substring(0, 4), 10);
    if (start4 >= 1900 && start4 <= 2100) {
      // YYYYMMDD
      return {
        y: start4,
        m: parseInt(digits.substring(4, 6), 10),
        d: parseInt(digits.substring(6, 8), 10),
      };
    } else {
      // DDMMYYYY
      return {
        d: parseInt(digits.substring(0, 2), 10),
        m: parseInt(digits.substring(2, 4), 10),
        y: parseInt(digits.substring(4, 8), 10),
      };
    }
  } else if (digits.length === 7) {
    // DMMYYYY (vd: 1082010 -> d=1, m=8, y=2010)
    const y = parseInt(digits.substring(3, 7), 10);
    const d1 = parseInt(digits.substring(0, 1), 10);
    const m1 = parseInt(digits.substring(1, 3), 10);
    if (m1 >= 1 && m1 <= 12) return { y, m: m1, d: d1 };

    const d2 = parseInt(digits.substring(0, 2), 10);
    const m2 = parseInt(digits.substring(2, 3), 10);
    return { y, m: m2, d: d2 };
  } else if (digits.length === 6) {
    const end4 = parseInt(digits.substring(2, 6), 10);
    if (end4 >= 1900 && end4 <= 2100) {
      // DMYYYY (vd: 332010 -> d=3, m=3, y=2010)
      return {
        d: parseInt(digits.substring(0, 1), 10),
        m: parseInt(digits.substring(1, 2), 10),
        y: end4,
      };
    } else {
      // DDMMYY (vd: 241210 -> d=24, m=12, y=2010)
      let y = parseInt(digits.substring(4, 6), 10);
      y += y > 50 ? 1900 : 2000;
      return {
        d: parseInt(digits.substring(0, 2), 10),
        m: parseInt(digits.substring(2, 4), 10),
        y,
      };
    }
  }

  return null;
}

export function matchesDateOfBirth(input?: string | null, dob?: string | null): boolean {
  if (!input || !dob) return false;
  const cleanInput = String(input).trim();
  const cleanDob = String(dob).trim();
  if (!cleanInput || !cleanDob) return false;

  // 1. So khớp trực tiếp chuỗi
  if (cleanInput === cleanDob) return true;

  // 2. So khớp chữ số (nếu có cùng độ dài chữ số)
  const inputDigits = cleanInput.replace(/\D/g, '');
  const dobDigits = cleanDob.split('T')[0].replace(/\D/g, '');
  if (inputDigits && dobDigits && inputDigits === dobDigits) return true;

  // 3. Phân tích chi tiết ngày / tháng / năm theo bộ bóc tách chuyên dụng
  const pIn = parseDateParts(cleanInput);
  const pDob = parseDateParts(cleanDob);

  if (pIn && pDob) {
    if (
      pIn.d === pDob.d &&
      pIn.m === pDob.m &&
      (pIn.y === pDob.y || pIn.y === pDob.y % 100)
    ) {
      return true;
    }
  }

  // 4. Fallback: Sinh tập hợp tất cả các biến thể khả dĩ của ngày sinh từ pDob
  if (pDob && pDob.y > 0 && pDob.m > 0 && pDob.d > 0) {
    const yStr = String(pDob.y);
    const mStr2 = String(pDob.m).padStart(2, '0');
    const mStr1 = String(pDob.m);
    const dStr2 = String(pDob.d).padStart(2, '0');
    const dStr1 = String(pDob.d);
    const shortYear = yStr.slice(-2);

    const validVariants = new Set<string>([
      // DDMMYYYY & biến thể có/không có số 0
      `${dStr2}${mStr2}${yStr}`,
      `${dStr1}${mStr2}${yStr}`,
      `${dStr2}${mStr1}${yStr}`,
      `${dStr1}${mStr1}${yStr}`,

      // DD/MM/YYYY & biến thể
      `${dStr2}/${mStr2}/${yStr}`,
      `${dStr1}/${mStr1}/${yStr}`,
      `${dStr1}/${mStr2}/${yStr}`,
      `${dStr2}/${mStr1}/${yStr}`,

      // DD-MM-YYYY & biến thể
      `${dStr2}-${mStr2}-${yStr}`,
      `${dStr1}-${mStr1}-${yStr}`,
      `${dStr1}-${mStr2}-${yStr}`,
      `${dStr2}-${mStr1}-${yStr}`,

      // DD.MM.YYYY & biến thể
      `${dStr2}.${mStr2}.${yStr}`,
      `${dStr1}.${mStr1}.${yStr}`,
      `${dStr1}.${mStr2}.${yStr}`,
      `${dStr2}.${mStr1}.${yStr}`,

      // Khoảng cách
      `${dStr2} ${mStr2} ${yStr}`,
      `${dStr1} ${mStr1} ${yStr}`,

      // YYYYMMDD & YYYY-MM-DD
      `${yStr}${mStr2}${dStr2}`,
      `${yStr}-${mStr2}-${dStr2}`,
      `${yStr}/${mStr2}/${dStr2}`,
      `${yStr}.${mStr2}.${dStr2}`,

      // Với 2 chữ số năm cuối (YY)
      `${dStr2}${mStr2}${shortYear}`,
      `${dStr1}${mStr1}${shortYear}`,
      `${dStr2}/${mStr2}/${shortYear}`,
      `${dStr1}/${mStr1}/${shortYear}`,
      `${dStr2}-${mStr2}-${shortYear}`,
      `${dStr1}-${mStr1}-${shortYear}`,
    ]);

    if (validVariants.has(cleanInput)) return true;
    if (inputDigits && validVariants.has(inputDigits)) return true;
  }

  return false;
}
