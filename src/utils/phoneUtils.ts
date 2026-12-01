import { Student } from '../types';

/**
 * Chuẩn hóa số điện thoại Việt Nam
 * Loại bỏ khoảng trắng, dấu chấm, gạch ngang, ngoặc đơn
 * Chuyển đổi đầu số quốc tế +84 hoặc 84 về 0
 */
export const normalizePhoneNumber = (phone?: string | null): string => {
  if (!phone) return '';
  let cleaned = phone.toString().replace(/[\s.\-()]/g, '');
  if (cleaned.startsWith('+84')) {
    cleaned = '0' + cleaned.slice(3);
  } else if (cleaned.startsWith('84') && cleaned.length >= 11) {
    cleaned = '0' + cleaned.slice(2);
  }
  return cleaned;
};

/**
 * Ẩn một phần số điện thoại để gợi ý cho phụ huynh một cách bảo mật
 * Ví dụ: "0339990804" -> "033***0804" hoặc "***0804"
 */
export const maskPhoneNumber = (phone?: string | null): string => {
  if (!phone) return 'Chưa cập nhật';
  const clean = normalizePhoneNumber(phone);
  if (clean.length < 7) return clean;
  const start = clean.slice(0, 3);
  const end = clean.slice(-3);
  return `${start}****${end}`;
};

export interface ParentPhoneVerificationResult {
  isValid: boolean;
  parentType?: 'Cha' | 'Mẹ' | 'Người giám hộ';
  parentName?: string;
  matchedPhone?: string;
  errorMessage?: string;
}

/**
 * Kiểm tra xem số điện thoại nhập vào có trùng khớp với SĐT Cha hoặc SĐT Mẹ của học sinh hay không
 */
export const verifyParentPhone = (
  student: Student | null | undefined,
  inputPhone: string
): ParentPhoneVerificationResult => {
  if (!student) {
    return {
      isValid: false,
      errorMessage: 'Không tìm thấy thông tin học sinh để xác thực!',
    };
  }

  const cleanInput = normalizePhoneNumber(inputPhone);
  if (!cleanInput) {
    return {
      isValid: false,
      errorMessage: 'Vui lòng nhập số điện thoại Cha hoặc Mẹ của học sinh!',
    };
  }

  if (cleanInput.length < 9 || cleanInput.length > 11) {
    return {
      isValid: false,
      errorMessage: 'Số điện thoại không hợp lệ (yêu cầu từ 9 đến 11 chữ số)!',
    };
  }

  const cleanFatherPhone = normalizePhoneNumber(student.fatherPhone);
  const cleanMotherPhone = normalizePhoneNumber(student.motherPhone);
  const cleanStudentPhone = normalizePhoneNumber(student.phoneNumber);

  // 1. So khớp với số điện thoại của Cha
  if (cleanFatherPhone && cleanInput === cleanFatherPhone) {
    return {
      isValid: true,
      parentType: 'Cha',
      parentName: student.fatherName || 'Bố/Cha',
      matchedPhone: student.fatherPhone,
    };
  }

  // 2. So khớp với số điện thoại của Mẹ
  if (cleanMotherPhone && cleanInput === cleanMotherPhone) {
    return {
      isValid: true,
      parentType: 'Mẹ',
      parentName: student.motherName || 'Mẹ',
      matchedPhone: student.motherPhone,
    };
  }

  // 3. Dự phòng trường hợp hồ sơ chưa cập nhật riêng SĐT Cha/Mẹ mà lưu chung ở SĐT liên lạc học sinh
  if (!cleanFatherPhone && !cleanMotherPhone && cleanStudentPhone && cleanInput === cleanStudentPhone) {
    return {
      isValid: true,
      parentType: 'Người giám hộ',
      parentName: student.fatherName || student.motherName || 'Phụ huynh',
      matchedPhone: student.phoneNumber,
    };
  }

  // Nếu không khớp
  const fatherInfo = student.fatherName ? `Cha (${student.fatherName})` : 'Cha';
  const motherInfo = student.motherName ? `Mẹ (${student.motherName})` : 'Mẹ';

  return {
    isValid: false,
    errorMessage: `Số điện thoại "${inputPhone}" không khớp với số điện thoại của ${fatherInfo} hoặc ${motherInfo} trong hồ sơ học sinh em ${student.fullName}.`,
  };
};

const STORAGE_PREFIX = 'sodiem_ph_verified_';

/**
 * Lưu trạng thái xác thực SĐT phụ huynh vào sessionStorage
 */
export const markParentPhoneAsVerified = (studentId: string, phone: string) => {
  try {
    sessionStorage.setItem(`${STORAGE_PREFIX}${studentId}`, normalizePhoneNumber(phone));
  } catch (e) {
    // Ignore storage issues
  }
};

/**
 * Kiểm tra xem học sinh này đã được phụ huynh xác thực SĐT trong phiên làm việc hiện tại chưa
 */
export const checkIsParentPhoneVerified = (
  student: Student | null | undefined,
  currentVerifiedPhone?: string | null
): boolean => {
  if (!student) return false;

  // 1. Kiểm tra từ verifiedPhone truyền từ session/user
  if (currentVerifiedPhone) {
    const res = verifyParentPhone(student, currentVerifiedPhone);
    if (res.isValid) return true;
  }

  // 2. Kiểm tra từ sessionStorage
  try {
    const stored = sessionStorage.getItem(`${STORAGE_PREFIX}${student.id}`);
    if (stored) {
      const res = verifyParentPhone(student, stored);
      if (res.isValid) return true;
    }
  } catch (e) {
    // Ignore
  }

  return false;
};

/**
 * Xóa trạng thái xác thực khi phụ huynh đổi học sinh hoặc đăng xuất
 */
export const clearParentPhoneVerification = (studentId?: string) => {
  try {
    if (studentId) {
      sessionStorage.removeItem(`${STORAGE_PREFIX}${studentId}`);
    } else {
      // Clear all
      Object.keys(sessionStorage).forEach((k) => {
        if (k.startsWith(STORAGE_PREFIX)) {
          sessionStorage.removeItem(k);
        }
      });
    }
  } catch (e) {
    // Ignore
  }
};

/**
 * Tìm kiếm học sinh dựa trên số điện thoại của Cha hoặc Mẹ trong danh sách học sinh
 */
export const findStudentByParentPhone = (
  students: Student[],
  phoneInput: string
): { student: Student; parentType: 'Cha' | 'Mẹ' | 'Người giám hộ'; parentName: string; matchedPhone: string } | null => {
  const cleanInput = normalizePhoneNumber(phoneInput);
  if (!cleanInput || cleanInput.length < 9) return null;

  for (const st of students) {
    const cleanFather = normalizePhoneNumber(st.fatherPhone);
    const cleanMother = normalizePhoneNumber(st.motherPhone);
    const cleanStudent = normalizePhoneNumber(st.phoneNumber);

    if (cleanFather && cleanFather === cleanInput) {
      return {
        student: st,
        parentType: 'Cha',
        parentName: st.fatherName || 'Bố/Cha',
        matchedPhone: st.fatherPhone || cleanFather,
      };
    }
    if (cleanMother && cleanMother === cleanInput) {
      return {
        student: st,
        parentType: 'Mẹ',
        parentName: st.motherName || 'Mẹ',
        matchedPhone: st.motherPhone || cleanMother,
      };
    }
    if (!cleanFather && !cleanMother && cleanStudent && cleanStudent === cleanInput) {
      return {
        student: st,
        parentType: 'Người giám hộ',
        parentName: st.fatherName || st.motherName || 'Phụ huynh',
        matchedPhone: st.phoneNumber || cleanStudent,
      };
    }
  }

  return null;
};

