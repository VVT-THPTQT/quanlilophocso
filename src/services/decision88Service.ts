/**
 * DỊCH VỤ CHUẨN HÓA QUYẾT ĐỊNH SỐ 88/QĐ-THPTQT
 * 
 * Ban hành ngày 30 tháng 08 năm 2026 bởi Hiệu trưởng Trường THPT Quốc Thái
 * Cơ quan chủ quản: SỞ GIÁO DỤC VÀ ĐÀO TẠO AN GIANG
 * Áp dụng: Quy định đánh giá, rèn luyện học sinh và thi đua nề nếp
 */

export const DECISION_88_LEGAL_INFO = {
  department: 'SỞ GIÁO DỤC VÀ ĐÀO TẠO AN GIANG',
  schoolName: 'TRƯỜNG TRUNG HỌC PHỔ THÔNG QUỐC THÁI',
  schoolShortName: 'THPT Quốc Thái',
  schoolCode: '12',
  decisionNumber: '88/QĐ-THPTQT',
  decisionDate: '30/08/2026',
  signedLocation: 'Quốc Thái, An Phú, An Giang',
  signatory: 'Thầy Nguyễn Quốc Thanh (Hiệu trưởng)',
  homeroomTeacher: 'Thầy Võ Văn Triết',
  classCode: '11A2',
  academicYear: '2026 - 2027',
  baseScore: 100,
  maxBonusPerMonth: 15,
};

export type ConductRating = 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt';

export interface ConductEvaluationResult {
  rating: ConductRating;
  ratingFullText: 'TỐT (XUẤT SẮC)' | 'KHÁ' | 'ĐẠT' | 'CHƯA ĐẠT';
  score: number;
  maxDeductionSingleViolation: number;
  isDowngradedDueToDiscipline: boolean;
  downgradeReason?: string;
  educationalMeasure: string;
  badgeClass: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
}

/**
 * ĐIỀU 4 & ĐIỀU 8: TIÊU CHUẨN XẾP LOẠI RÈN LUYỆN / THI ĐUA HÀNG THÁNG
 * (Theo Quyết định số 88/QĐ-THPTQT mới bổ sung)
 * 
 * - LOẠI TỐT: Từ 90 điểm trở lên VÀ Không vi phạm lỗi nặng có biên bản xử lý hoặc bị trừ từ 20 điểm trở lên.
 *   Biện pháp: Khen thưởng tháng, Bảng Vàng.
 * 
 * - LOẠI KHÁ: Từ 70 đến dưới 90 điểm VÀ Không vi phạm lỗi bị trừ từ 20 điểm trở lên.
 *   Biện pháp: Đạt chuẩn nề nếp tiên tiến.
 * 
 * - ĐẠT: Từ 50 đến dưới 70 điểm VÀ Không vi phạm lỗi bị trừ từ 50 điểm trở lên.
 *   (Học sinh có điểm >= 70 nhưng có lỗi bị trừ từ 20đ đến <50đ sẽ bị hạ xếp loại xuống Đạt).
 *   Biện pháp: Nhắc nhở, giao nhiệm vụ sửa sai.
 * 
 * - CHƯA ĐẠT: Dưới 50 điểm HOẶC vi phạm bất kỳ lỗi nào bị trừ từ 50 điểm trở lên (vô lễ, đánh nhau, ATGT...).
 *   Biện pháp: Kiểm điểm, mời phụ huynh làm việc.
 */
export function evaluateConductQD88(
  score: number,
  violations: Array<{
    pointsDeducted?: number;
    points?: number;
    type?: string;
    title?: string;
    content?: string;
    note?: string;
    actionTaken?: string;
    proof?: string;
  }> = []
): ConductEvaluationResult {
  // Tìm mức trừ điểm lớn nhất trong số các vi phạm của học sinh
  const maxSingleDeduction = violations.reduce((max, v) => {
    const pts = Math.abs(v.pointsDeducted ?? v.points ?? 0);
    return pts > max ? pts : max;
  }, 0);

  // Kiểm tra lỗi nặng có biên bản xử lý
  const hasSevereViolationWithReport = violations.some((v) => {
    const text = `${v.type || ''} ${v.title || ''} ${v.content || ''} ${v.note || ''} ${v.actionTaken || ''} ${v.proof || ''}`.toLowerCase();
    const hasReport = text.includes('biên bản') && (
      text.includes('xử lý') ||
      text.includes('kỷ luật') ||
      text.includes('làm việc') ||
      text.includes('quy chế') ||
      text.includes('vi phạm')
    );
    const hasDisciplineRecord = text.includes('hồ sơ kỷ luật') || text.includes('hội đồng kỷ luật');
    return hasReport || hasDisciplineRecord;
  });

  // 1. Trường hợp CHƯA ĐẠT: Điểm < 50 HOẶC có lỗi vi phạm bị trừ từ 50đ trở lên
  if (score < 50 || maxSingleDeduction >= 50) {
    const isDowngraded = score >= 50 && maxSingleDeduction >= 50;
    return {
      rating: 'Chưa đạt',
      ratingFullText: 'CHƯA ĐẠT',
      score,
      maxDeductionSingleViolation: maxSingleDeduction,
      isDowngradedDueToDiscipline: isDowngraded,
      downgradeReason: isDowngraded
        ? 'Vi phạm lỗi đặc biệt nghiêm trọng (bị trừ từ 50 điểm trở lên: vô lễ/đánh nhau/ATGT)'
        : undefined,
      educationalMeasure: 'Kiểm điểm, mời phụ huynh làm việc',
      badgeClass: 'bg-rose-600 text-white',
      textClass: 'text-rose-700',
      bgClass: 'bg-rose-50',
      borderClass: 'border-rose-300',
    };
  }

  // 2. Điểm từ 90 trở lên (Loại Tốt)
  // Điều kiện: Không vi phạm lỗi nặng có biên bản xử lý hoặc bị trừ từ 20 điểm trở lên
  if (score >= 90) {
    if (maxSingleDeduction >= 20) {
      // Bị hạ xuống ĐẠT vì có lỗi bị trừ từ 20đ
      return {
        rating: 'Đạt',
        ratingFullText: 'ĐẠT',
        score,
        maxDeductionSingleViolation: maxSingleDeduction,
        isDowngradedDueToDiscipline: true,
        downgradeReason: `Điểm đạt ${score}đ nhưng có lỗi vi phạm bị trừ ${maxSingleDeduction}đ (≥ 20đ) nên bị hạ xuống loại Đạt`,
        educationalMeasure: 'Nhắc nhở, giao nhiệm vụ sửa sai',
        badgeClass: 'bg-amber-600 text-white',
        textClass: 'text-amber-700',
        bgClass: 'bg-amber-50',
        borderClass: 'border-amber-300',
      };
    }

    if (hasSevereViolationWithReport) {
      // Bị hạ xuống KHÁ vì có lỗi nặng có biên bản xử lý
      return {
        rating: 'Khá',
        ratingFullText: 'KHÁ',
        score,
        maxDeductionSingleViolation: maxSingleDeduction,
        isDowngradedDueToDiscipline: true,
        downgradeReason: `Điểm đạt ${score}đ nhưng có lỗi vi phạm nặng có biên bản xử lý nên không được xếp loại Tốt`,
        educationalMeasure: 'Đạt chuẩn nề nếp tiên tiến (cần khắc phục lỗi vi phạm)',
        badgeClass: 'bg-blue-600 text-white',
        textClass: 'text-blue-700',
        bgClass: 'bg-blue-50',
        borderClass: 'border-blue-300',
      };
    }

    // Đạt LOẠI TỐT chuẩn
    return {
      rating: 'Tốt',
      ratingFullText: 'TỐT (XUẤT SẮC)',
      score,
      maxDeductionSingleViolation: maxSingleDeduction,
      isDowngradedDueToDiscipline: false,
      educationalMeasure: 'Khen thưởng tháng, Bảng Vàng',
      badgeClass: 'bg-emerald-600 text-white',
      textClass: 'text-emerald-700',
      bgClass: 'bg-emerald-50',
      borderClass: 'border-emerald-300',
    };
  }

  // 3. Điểm từ 70 đến dưới 90 (Loại Khá)
  if (score >= 70) {
    if (maxSingleDeduction >= 20) {
      return {
        rating: 'Đạt',
        ratingFullText: 'ĐẠT',
        score,
        maxDeductionSingleViolation: maxSingleDeduction,
        isDowngradedDueToDiscipline: true,
        downgradeReason: `Điểm đạt ${score}đ nhưng có lỗi vi phạm bị trừ ${maxSingleDeduction}đ (≥ 20đ) nên bị hạ xuống loại Đạt`,
        educationalMeasure: 'Nhắc nhở, giao nhiệm vụ sửa sai',
        badgeClass: 'bg-amber-600 text-white',
        textClass: 'text-amber-700',
        bgClass: 'bg-amber-50',
        borderClass: 'border-amber-300',
      };
    }

    return {
      rating: 'Khá',
      ratingFullText: 'KHÁ',
      score,
      maxDeductionSingleViolation: maxSingleDeduction,
      isDowngradedDueToDiscipline: false,
      educationalMeasure: 'Đạt chuẩn nề nếp tiên tiến',
      badgeClass: 'bg-blue-600 text-white',
      textClass: 'text-blue-700',
      bgClass: 'bg-blue-50',
      borderClass: 'border-blue-300',
    };
  }

  // 4. Điểm từ 50 đến dưới 70 (Loại Đạt)
  return {
    rating: 'Đạt',
    ratingFullText: 'ĐẠT',
    score,
    maxDeductionSingleViolation: maxSingleDeduction,
    isDowngradedDueToDiscipline: false,
    educationalMeasure: 'Nhắc nhở, giao nhiệm vụ sửa sai',
    badgeClass: 'bg-amber-600 text-white',
    textClass: 'text-amber-700',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-300',
  };
}

/**
 * ĐIỀU 2, ĐIỀU 4: CÔNG THỨC TÍNH ĐIỂM RÈN LUYỆN
 * 
 * - Điểm cơ sở: 100 điểm ban đầu.
 * - Thưởng tối đa: 15 điểm / tháng (hoặc tuần).
 * - Quy về tối đa: 100 điểm, không dưới 0 điểm.
 */
export function calculateStudentPeriodScoreQD88(
  baseScore: number = 100,
  totalDeductions: number = 0,
  totalBonuses: number = 0,
  totalRecoveries: number = 0
): { finalScore: number; effectiveBonuses: number; excessBonuses: number } {
  const rawPositive = totalBonuses + totalRecoveries;
  const effectiveBonuses = Math.min(DECISION_88_LEGAL_INFO.maxBonusPerMonth, rawPositive);
  const excessBonuses = Math.max(0, rawPositive - effectiveBonuses);

  const calculated = baseScore - totalDeductions + effectiveBonuses;
  const finalScore = Math.max(0, Math.min(100, calculated));

  return {
    finalScore,
    effectiveBonuses,
    excessBonuses,
  };
}

/**
 * ĐIỀU 9: ĐÁNH GIÁ HỌC KỲ (QUYẾT ĐỊNH 88/QĐ-THPTQT BỔ SUNG)
 * 
 * Căn cứ vào thang điểm rèn luyện đạt được của học sinh hằng tháng để thực hiện tính
 * điểm trung bình cộng các tháng trong học kỳ:
 * - HKI: 4 tháng (tháng 9 đến tháng 12)
 * - HKII: 5 tháng (tháng 1 đến tháng 5)
 * 
 * Kết quả xét:
 * - Tốt: Có điểm tổng trung bình từ 90 – 100 điểm, không có vi phạm các quy định được nêu tại Điều 2.
 * - Khá: Có điểm tổng trung bình từ 70 – 89 điểm, không có vi phạm xác lập thành biên bản xử lý kỷ luật có mức thấp hơn.
 * - Đạt: Có điểm tổng trung bình từ 50 – 69 điểm, không có vi phạm xác lập thành biên bản xử lý kỷ luật có mức thấp hơn.
 * - Chưa đạt: Có điểm tổng trung bình thấp hơn 50 điểm hoặc vi phạm nghiêm trọng chưa khắc phục hoặc vi phạm xác lập thành biên bản xử lý kỷ luật có mức chưa Đạt ở học kỳ.
 */
export const DECISION_88_SEMESTERS_CONFIG = {
  semester1: {
    semester: 1 as const,
    months: [9, 10, 11, 12],
    monthNames: ['Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'],
    totalMonths: 4,
    title: 'Học kỳ I (4 tháng: Tháng 9 đến Tháng 12)',
    shortTitle: 'Học kỳ I',
  },
  semester2: {
    semester: 2 as const,
    months: [1, 2, 3, 4, 5],
    monthNames: ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5'],
    totalMonths: 5,
    title: 'Học kỳ II (5 tháng: Tháng 1 đến Tháng 5)',
    shortTitle: 'Học kỳ II',
  },
};

export function evaluateSemesterConductQD88(
  avgScore: number,
  violationsInSemester: Array<{
    pointsDeducted?: number;
    points?: number;
    type?: string;
    title?: string;
    content?: string;
    note?: string;
    actionTaken?: string;
    proof?: string;
  }> = []
): ConductEvaluationResult {
  const maxSingleDeduction = violationsInSemester.reduce((max, v) => {
    const pts = Math.abs(v.pointsDeducted ?? v.points ?? 0);
    return pts > max ? pts : max;
  }, 0);

  const hasDisciplineRecord = violationsInSemester.some((v) => {
    const text = `${v.type || ''} ${v.title || ''} ${v.content || ''} ${v.note || ''} ${v.actionTaken || ''} ${v.proof || ''}`.toLowerCase();
    return (
      (text.includes('biên bản') && (text.includes('xử lý') || text.includes('kỷ luật') || text.includes('hội đồng'))) ||
      text.includes('hồ sơ kỷ luật') ||
      maxSingleDeduction >= 50
    );
  });

  const hasModerateDiscipline = violationsInSemester.some((v) => {
    const text = `${v.type || ''} ${v.title || ''} ${v.content || ''} ${v.note || ''} ${v.actionTaken || ''} ${v.proof || ''}`.toLowerCase();
    return text.includes('biên bản') || maxSingleDeduction >= 20;
  });

  // 1. Chưa đạt: điểm TB < 50 hoặc vi phạm nghiêm trọng chưa khắc phục / xác lập biên bản chưa Đạt
  if (avgScore < 50 || maxSingleDeduction >= 50) {
    const isDowngraded = avgScore >= 50 && maxSingleDeduction >= 50;
    return {
      rating: 'Chưa đạt',
      ratingFullText: 'CHƯA ĐẠT',
      score: avgScore,
      maxDeductionSingleViolation: maxSingleDeduction,
      isDowngradedDueToDiscipline: isDowngraded,
      downgradeReason: isDowngraded ? 'Có vi phạm xác lập thành biên bản xử lý kỷ luật mức chưa Đạt ở học kỳ' : undefined,
      educationalMeasure: 'Kiểm điểm học kỳ, thông báo gia đình và lưu hồ sơ rèn luyện',
      badgeClass: 'bg-rose-600 text-white',
      textClass: 'text-rose-700',
      bgClass: 'bg-rose-50',
      borderClass: 'border-rose-300',
    };
  }

  // 2. Tốt: điểm TB từ 90 – 100 điểm, không có vi phạm Điều 2
  if (avgScore >= 90) {
    if (hasDisciplineRecord) {
      return {
        rating: 'Chưa đạt',
        ratingFullText: 'CHƯA ĐẠT',
        score: avgScore,
        maxDeductionSingleViolation: maxSingleDeduction,
        isDowngradedDueToDiscipline: true,
        downgradeReason: 'Điểm TB ≥ 90đ nhưng có vi phạm nghiêm trọng bị lập biên bản xử lý',
        educationalMeasure: 'Hạ mức xếp loại học kỳ theo Điều 9 QĐ 88',
        badgeClass: 'bg-rose-600 text-white',
        textClass: 'text-rose-700',
        bgClass: 'bg-rose-50',
        borderClass: 'border-rose-300',
      };
    }
    if (hasModerateDiscipline) {
      return {
        rating: 'Khá',
        ratingFullText: 'KHÁ',
        score: avgScore,
        maxDeductionSingleViolation: maxSingleDeduction,
        isDowngradedDueToDiscipline: true,
        downgradeReason: 'Điểm TB ≥ 90đ nhưng có vi phạm xác lập thành biên bản xử lý nên xếp loại Khá',
        educationalMeasure: 'Đạt chuẩn nề nếp tiên tiến (cần khắc phục dứt điểm vi phạm)',
        badgeClass: 'bg-blue-600 text-white',
        textClass: 'text-blue-700',
        bgClass: 'bg-blue-50',
        borderClass: 'border-blue-300',
      };
    }
    return {
      rating: 'Tốt',
      ratingFullText: 'TỐT (XUẤT SẮC)',
      score: avgScore,
      maxDeductionSingleViolation: maxSingleDeduction,
      isDowngradedDueToDiscipline: false,
      educationalMeasure: 'Tuyên dương khen thưởng học kỳ, ghi danh Bảng Vàng',
      badgeClass: 'bg-emerald-600 text-white',
      textClass: 'text-emerald-700',
      bgClass: 'bg-emerald-50',
      borderClass: 'border-emerald-300',
    };
  }

  // 3. Khá: điểm TB từ 70 – 89 điểm, không vi phạm mức thấp hơn
  if (avgScore >= 70) {
    if (hasModerateDiscipline) {
      return {
        rating: 'Đạt',
        ratingFullText: 'ĐẠT',
        score: avgScore,
        maxDeductionSingleViolation: maxSingleDeduction,
        isDowngradedDueToDiscipline: true,
        downgradeReason: 'Có vi phạm xác lập biên bản xử lý kỷ luật nên xếp loại Đạt',
        educationalMeasure: 'Nhắc nhở, rèn luyện bổ sung trong học kỳ tiếp theo',
        badgeClass: 'bg-amber-600 text-white',
        textClass: 'text-amber-700',
        bgClass: 'bg-amber-50',
        borderClass: 'border-amber-300',
      };
    }
    return {
      rating: 'Khá',
      ratingFullText: 'KHÁ',
      score: avgScore,
      maxDeductionSingleViolation: maxSingleDeduction,
      isDowngradedDueToDiscipline: false,
      educationalMeasure: 'Đạt chuẩn rèn luyện tiên tiến học kỳ',
      badgeClass: 'bg-blue-600 text-white',
      textClass: 'text-blue-700',
      bgClass: 'bg-blue-50',
      borderClass: 'border-blue-300',
    };
  }

  // 4. Đạt: điểm TB từ 50 – 69 điểm
  return {
    rating: 'Đạt',
    ratingFullText: 'ĐẠT',
    score: avgScore,
    maxDeductionSingleViolation: maxSingleDeduction,
    isDowngradedDueToDiscipline: false,
    educationalMeasure: 'Đạt yêu cầu rèn luyện cơ bản, cần tăng cường ý thức tự quản',
    badgeClass: 'bg-amber-600 text-white',
    textClass: 'text-amber-700',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-300',
  };
}

/**
 * ĐIỀU 10: ĐÁNH GIÁ CẢ NĂM (THEO THÔNG TƯ 22/2021/TT-BGDĐT)
 * 
 * Dựa trên kết quả rèn luyện Học kỳ I và Học kỳ II theo quy định của Bộ GDĐT:
 * - Tốt: HKII Tốt VÀ HKI từ Khá trở lên (Tốt + Tốt -> Tốt; Khá + Tốt -> Tốt)
 * - Khá:
 *   + HKII Khá VÀ HKI từ Đạt trở lên (Đạt + Khá -> Khá; Khá + Khá -> Khá; Tốt + Khá -> Khá)
 *   + Hoặc HKII Tốt nhưng HKI chỉ Đạt (Đạt + Tốt -> Khá)
 * - Đạt:
 *   + HKII Đạt VÀ HKI từ Đạt trở lên (Đạt + Đạt -> Đạt; Khá + Đạt -> Đạt; Tốt + Đạt -> Đạt)
 *   + Hoặc HKII Khá/Tốt nhưng HKI Chưa đạt (Chưa đạt + Khá -> Đạt; Chưa đạt + Tốt -> Đạt)
 * - Chưa đạt: Các trường hợp còn lại (đặc biệt khi HKII Chưa đạt)
 */
export function evaluateYearlyConductQD88(
  sem1Rating: ConductRating,
  sem2Rating: ConductRating
): {
  rating: ConductRating;
  ratingFullText: 'TỐT (XUẤT SẮC)' | 'KHÁ' | 'ĐẠT' | 'CHƯA ĐẠT';
  explanation: string;
  circularRef: string;
  badgeClass: string;
  textClass: string;
  bgClass: string;
  borderClass: string;
} {
  // Mức Tốt: HKII Tốt VÀ HKI từ Khá trở lên
  if (sem2Rating === 'Tốt' && (sem1Rating === 'Tốt' || sem1Rating === 'Khá')) {
    return {
      rating: 'Tốt',
      ratingFullText: 'TỐT (XUẤT SẮC)',
      explanation: `HKI (${sem1Rating}) + HKII (${sem2Rating}) => Đạt chuẩn rèn luyện Cả năm loại TỐT theo Thông tư 22/2021/TT-BGDĐT`,
      circularRef: 'Thông tư 22/2021/TT-BGDĐT (Điều 9 Khoản 2a)',
      badgeClass: 'bg-emerald-600 text-white',
      textClass: 'text-emerald-700',
      bgClass: 'bg-emerald-50',
      borderClass: 'border-emerald-300',
    };
  }

  // Mức Khá:
  // - HKII Khá VÀ HKI từ Đạt trở lên
  // - Hoặc HKII Tốt nhưng HKI Đạt
  if (
    (sem2Rating === 'Khá' && (sem1Rating === 'Tốt' || sem1Rating === 'Khá' || sem1Rating === 'Đạt')) ||
    (sem2Rating === 'Tốt' && sem1Rating === 'Đạt')
  ) {
    return {
      rating: 'Khá',
      ratingFullText: 'KHÁ',
      explanation: `HKI (${sem1Rating}) + HKII (${sem2Rating}) => Đạt chuẩn rèn luyện Cả năm loại KHÁ theo Thông tư 22/2021/TT-BGDĐT`,
      circularRef: 'Thông tư 22/2021/TT-BGDĐT (Điều 9 Khoản 2b)',
      badgeClass: 'bg-blue-600 text-white',
      textClass: 'text-blue-700',
      bgClass: 'bg-blue-50',
      borderClass: 'border-blue-300',
    };
  }

  // Mức Đạt:
  // - HKII Đạt VÀ HKI từ Đạt trở lên
  // - Hoặc HKII Khá/Tốt nhưng HKI Chưa đạt
  if (
    (sem2Rating === 'Đạt' && (sem1Rating === 'Tốt' || sem1Rating === 'Khá' || sem1Rating === 'Đạt')) ||
    ((sem2Rating === 'Khá' || sem2Rating === 'Tốt') && sem1Rating === 'Chưa đạt')
  ) {
    return {
      rating: 'Đạt',
      ratingFullText: 'ĐẠT',
      explanation: `HKI (${sem1Rating}) + HKII (${sem2Rating}) => Đạt chuẩn rèn luyện Cả năm loại ĐẠT theo Thông tư 22/2021/TT-BGDĐT`,
      circularRef: 'Thông tư 22/2021/TT-BGDĐT (Điều 9 Khoản 2c)',
      badgeClass: 'bg-amber-600 text-white',
      textClass: 'text-amber-700',
      bgClass: 'bg-amber-50',
      borderClass: 'border-amber-300',
    };
  }

  // Mức Chưa đạt: các trường hợp còn lại
  return {
    rating: 'Chưa đạt',
    ratingFullText: 'CHƯA ĐẠT',
    explanation: `HKI (${sem1Rating}) + HKII (${sem2Rating}) => Chưa đạt chuẩn rèn luyện Cả năm theo Thông tư 22/2021/TT-BGDĐT (do HKII Chưa đạt)`,
    circularRef: 'Thông tư 22/2021/TT-BGDĐT (Điều 9 Khoản 2d)',
    badgeClass: 'bg-rose-600 text-white',
    textClass: 'text-rose-700',
    bgClass: 'bg-rose-50',
    borderClass: 'border-rose-300',
  };
}

/**
 * ĐIỀU 11: QUY ĐỊNH KHIẾU NẠI (QUYẾT ĐỊNH 88/QĐ-THPTQT)
 * 
 * Học sinh/Phụ huynh có quyền yêu cầu xem minh chứng trong 03 ngày kể từ khi công bố điểm tháng.
 * GVCN giải quyết cấp 1, lãnh đạo trường giải quyết cấp 2.
 */
export const DECISION_88_APPEAL_INFO = {
  article: 'Điều 11',
  title: 'Quy định Khiếu nại kết quả rèn luyện',
  deadlineDays: 3,
  deadlineText: '03 ngày kể từ khi công bố điểm tháng',
  level1Handler: 'Giáo viên chủ nhiệm (GVCN - Thầy Võ Văn Triết)',
  level1Role: 'Giải quyết cấp 1: Tiếp nhận, kiểm tra sổ theo dõi, minh chứng và trả lời phản hồi cho HS/PH trong vòng 03 ngày',
  level2Handler: 'Lãnh đạo nhà trường (Ban Giám Hiệu THPT Quốc Thái)',
  level2Role: 'Giải quyết cấp 2: Trọng tài xem xét và đưa ra quyết định xử lý cuối cùng',
  fullNoticeText: 'Học sinh/Phụ huynh có quyền yêu cầu xem minh chứng trong 03 ngày kể từ khi công bố điểm tháng. GVCN giải quyết cấp 1, lãnh đạo trường giải quyết cấp 2.',
};

/**
 * TÍNH ĐIỂM THI ĐUA VÀ XẾP HẠNG 4 TỔ (TỔ 1 - TỔ 4)
 * 
 * - Điểm Trung Bình Tổ = (Tổng điểm rèn luyện các thành viên) ÷ (Sĩ số học sinh của Tổ)
 * - Tự động làm tròn đến 1 chữ số thập phân.
 */
export function calculateGroupAverageQD88(
  studentsInGroup: Array<{ totalScore: number }>
): { avgScore: number; totalScore: number; count: number } {
  const count = studentsInGroup.length;
  if (count === 0) return { avgScore: 100, totalScore: 0, count: 0 };
  const total = studentsInGroup.reduce((sum, s) => sum + s.totalScore, 0);
  const avgScore = Math.round((total / count) * 10) / 10;
  return { avgScore, totalScore: total, count };
}

/**
 * BẢNG 12 LỖI VI PHẠM CHUẨN THEO ĐIỀU 5 QUYẾT ĐỊNH 88
 */
export const DECISION_88_CRITERIA_VIOLATIONS = [
  {
    id: 'crit-p01',
    name: 'Trễ học giờ tập trung đầu buổi',
    points: -2,
    unit: 'điểm/lần',
    category: 'Ý thức học tập',
    proof: 'Kết quả trực cổng',
    approver: 'Đoàn trường',
  },
  {
    id: 'crit-p02',
    name: 'Trễ học khi đã vào lớp',
    points: -3,
    unit: 'điểm/lần',
    category: 'Ý thức học tập',
    proof: 'Sổ đầu bài',
    approver: 'GVCN, GVBM',
  },
  {
    id: 'crit-p03',
    name: 'Vắng học không phép',
    points: -10,
    unit: 'điểm/buổi',
    category: 'Ý thức học tập',
    proof: 'Sổ đầu bài',
    approver: 'GVCN, GVBM',
  },
  {
    id: 'crit-p04',
    name: 'Không thuộc bài, không làm bài tập, làm việc riêng trong giờ học',
    points: -3,
    unit: 'điểm/lần',
    category: 'Ý thức học tập',
    proof: 'Sổ đầu bài',
    approver: 'GVBM, GVCN',
  },
  {
    id: 'crit-p05',
    name: 'Mất trật tự trong giờ học',
    points: -2,
    unit: 'điểm/lần',
    category: 'Ý thức học tập',
    proof: 'Sổ đầu bài',
    approver: 'GVBM, GVCN',
  },
  {
    id: 'crit-p06',
    name: 'Không đúng trang phục, tác phong; xả rác bừa bãi; nam đeo khuyên tai',
    points: -3,
    unit: 'điểm/lần',
    category: 'Chấp hành nội quy',
    proof: 'Hình ảnh, Sổ trực',
    approver: 'Đoàn trường, GV',
  },
  {
    id: 'crit-p07',
    name: 'Sử dụng điện thoại sai quy định trong giờ học',
    points: -5,
    unit: 'điểm/lần',
    category: 'Chấp hành nội quy',
    proof: 'Sổ đầu bài, Thiết bị',
    approver: 'GVBM, GVCN',
  },
  {
    id: 'crit-p08',
    name: 'Sử dụng điện thoại trong giờ kiểm tra (Gian lận)',
    points: -20,
    unit: 'điểm/lần',
    category: 'Chấp hành nội quy',
    proof: 'Sổ đầu bài, Biên bản',
    approver: 'GVBM, GVCN',
  },
  {
    id: 'crit-p09',
    name: 'Nói tục, chửi thề trong khuôn viên nhà trường',
    points: -5,
    unit: 'điểm/lần',
    category: 'Đạo đức, ứng xử',
    proof: 'Sổ đầu bài, Phản ánh',
    approver: 'GVCN, GVBM',
  },
  {
    id: 'crit-p10',
    name: 'Vô lễ, xúc phạm nhân phẩm người khác (Hành vi nghiêm trọng)',
    points: -50,
    unit: 'điểm/lần',
    category: 'Đạo đức, ứng xử',
    proof: 'Biên bản làm việc',
    approver: 'PHT, GVCN',
  },
  {
    id: 'crit-p11',
    name: 'Báo cáo sai họ tên khi vi phạm nề nếp. Không dừng lại khi đội nề nếp kiểm tra.',
    points: -10,
    unit: 'điểm/lần',
    category: 'Đạo đức, ứng xử',
    proof: 'DS ghi nhận của đội nề nếp',
    approver: 'Đoàn trường',
  },
  {
    id: 'crit-p12',
    name: 'Đánh nhau, vi phạm ATGT, vi phạm pháp luật, thuốc lá, ma túy, lừa dối GV',
    points: -50,
    unit: 'điểm/lần',
    category: 'Chấp hành nội quy',
    proof: 'Biên bản, Hồ sơ kỷ luật',
    approver: 'Hội đồng kỷ luật',
  },
];

/**
 * BẢNG ĐIỂM THƯỞNG KHEN THƯỞNG THEO ĐIỀU 6 QUYẾT ĐỊNH 88 (Tối đa 15 điểm/tháng)
 */
export const DECISION_88_CRITERIA_ACHIEVEMENTS = [
  {
    id: 'crit-b01',
    name: 'Đạt điểm 8, 9, 10 kiểm tra thường xuyên trước khi học bài mới (trả bài, làm bài tập)',
    points: 2,
    unit: 'điểm/lần',
    category: 'Ý thức học tập',
    proof: 'Sổ đầu bài, Bài KT',
    approver: 'GVBM, GVCN',
  },
  {
    id: 'crit-b02',
    name: 'Nhặt được của rơi và nộp trả lại cho người đánh mất',
    points: 3,
    unit: 'điểm/lần',
    category: 'Đạo đức, ứng xử',
    proof: 'Ghi nhận việc tốt',
    approver: 'Giáo viên',
  },
  {
    id: 'crit-b03',
    name: 'Tham gia phong trào thi đua, lao động công ích của trường/lớp',
    points: 3,
    unit: 'điểm/lần',
    category: 'Hoạt động phong trào',
    proof: 'Danh sách tham gia',
    approver: 'Đoàn trường, GVCN',
  },
  {
    id: 'crit-b04',
    name: 'Đạt giải phong trào thi đua cấp trường (Văn nghệ, Thể thao, Báo tường...)',
    points: 5,
    unit: 'điểm/lần',
    category: 'Hoạt động phong trào',
    proof: 'Danh sách đạt giải',
    approver: 'Đoàn trường, Các PHT',
  },
  {
    id: 'crit-b05',
    name: 'Đạt giải cấp Tỉnh, Quốc gia (HSG văn hóa, KHKT, STEM, TDTT...)',
    points: 15,
    unit: 'điểm/lần',
    category: 'Hoạt động phong trào',
    proof: 'QĐ khen thưởng',
    approver: 'Các Phó Hiệu Trưởng',
  },
];

/**
 * BẢNG CƠ CHẾ SỬA SAI VÀ PHỤC HỒI ĐIỂM THEO ĐIỀU 7 QUYẾT ĐỊNH 88
 */
export const DECISION_88_CRITERIA_RECOVERIES = [
  {
    id: 'crit-r01',
    name: 'Tự nguyện trực nhật, dọn vệ sinh phòng học sạch sẽ gương mẫu',
    points: 2,
    unit: 'điểm/lần',
    category: 'Vệ sinh, tác phong',
    proof: 'Không tái phạm trong tuần',
    approver: 'Lớp phó LĐ, GVCN',
  },
  {
    id: 'crit-r02',
    name: 'Nhận nhiệm vụ hỗ trợ Giáo viên hoặc tập thể lớp hoàn thành xuất sắc',
    points: 3,
    unit: 'điểm/lần',
    category: 'Tinh thần tự quản',
    proof: 'Hoàn thành tốt nhiệm vụ',
    approver: 'GVCN xác nhận',
  },
];

export { getWeekInfoForDate } from './weeklyReportService';

