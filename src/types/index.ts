export type UserRole = 'GVCN' | 'CANBOLOP' | 'HOCSINH' | 'PHUHUYNH' | 'BGH' | 'BCH' | 'ADMIN';

export type ClassOfficerRole =
  | 'Lớp trưởng'
  | 'Lớp phó học tập'
  | 'Lớp phó lao động'
  | 'Lớp phó kỷ luật'
  | 'Lớp phó phong trào'
  | 'Lớp phó phong trào - văn thể'
  | 'Tổ trưởng Tổ 1'
  | 'Tổ trưởng Tổ 2'
  | 'Tổ trưởng Tổ 3'
  | 'Tổ trưởng Tổ 4'
  | 'Ban thi đua - Sao đỏ'
  | 'Thủ quỹ lớp'
  | 'Bí thư Chi đoàn';

export interface ClassOfficerAppointment {
  id: string;
  classId: string;
  role: ClassOfficerRole;
  studentId: string;
  studentName: string;
  studentCode: string;
  group: string;
  avatar?: string;
  appointedAt: string; // YYYY-MM-DD
  appointedBy: string; // Tên GVCN
  responsibilities?: string;
  term?: string; // e.g. "Học kỳ II (2026 - 2027)"
  decisionNumber?: string;
  appointmentDate?: string;
}

export interface User {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  officerRole?: ClassOfficerRole;
  classId?: string;
  className?: string;
  schoolId?: string;
  studentId?: string;
  studentCode?: string;
  phoneNumber?: string;
  email?: string;
  avatar?: string;
  parentType?: 'Cha' | 'Mẹ' | 'Người giám hộ';
  parentName?: string;
  isPhoneVerified?: boolean;
}

export interface AuthSession {
  currentUser: User;
  activeRole: UserRole;
  isLoggedIn: boolean;
  activeTab?: string;
  selectedClassId?: string;
  rememberMe?: boolean;
  deviceType?: 'mobile' | 'desktop' | 'tablet';
  lastActive: string;
  user?: User;
  role?: UserRole;
  selectedStudentId?: string;
  savedAt?: string;
}

export interface Teacher {
  id: string;
  teacherCode?: string; // e.g. "GV01", "1211A2", "GV11A2"
  fullName: string;
  gender?: 'Nam' | 'Nữ';
  subject: string; // Môn giảng dạy: Toán, Ngữ văn, Tiếng Anh, Vật lý, Tin học...
  phoneNumber: string;
  email: string;
  classId?: string; // ID lớp chủ nhiệm (nếu có)
  className?: string; // Tên lớp: "11A2", "10A1", etc.
  assignedClassId?: string; // alias for classId
  assignedClassName?: string; // alias for className
  assignedGrade?: number;
  status: 'Đang công tác' | 'Nghỉ phép' | 'Đã chuyển trường';
  appointedAt?: string;
  academicYear?: string;
  notes?: string;
  accountId?: string;
  username?: string;
  password?: string;
  canEditScores?: boolean; // Quyền sửa điểm do Admin phân quyền (mặc định cho phép khi Admin cấp quyền toàn trường)
  department?: string; // Tổ chuyên môn: Tổ Toán - Tin, Tổ Ngữ văn, Tổ Ngoại ngữ, Tổ KHTN, Tổ KHXH...
  teacherType?: 'GVCN' | 'GVBM' | 'BGH_KIEM_GIANG'; // Phân loại: Giáo viên chủ nhiệm, Giáo viên bộ môn
}

// Phân công Giáo viên bộ môn (GVBM) theo từng lớp chủ nhiệm
export interface ClassSubjectTeacher {
  id: string;
  classId: string;
  className: string;
  subjectId: string; // 'toan', 'van', 'anh', 'li', 'hoa', 'sinh', 'su', 'dia', 'ktpl', 'tin', 'cn', 'gdtc', 'gdqp', 'hdtn', 'gddp'
  subjectName: string; // Tên môn học hiển thị
  subjectCode?: string; // Mã viết tắt môn: TOAN, VAN, ANH...
  teacherName: string; // Họ và tên Giáo viên bộ môn
  gender?: 'Nam' | 'Nữ';
  phoneNumber?: string;
  email?: string;
  notes?: string;
  academicYear?: string;
  canEditScores?: boolean;
  assignedAt?: string;
  assignedBy?: string;
}

export interface UserAccount {
  id: string;
  username: string;
  password: string;
  fullName: string;
  role: UserRole;
  officerRole?: ClassOfficerRole;
  classId?: string;
  className?: string;
  studentCode?: string;
  studentId?: string;
  phoneNumber?: string;
  email?: string;
  teacherId?: string;
  plainPassword?: string;
  isActive?: boolean;
  canEditScores?: boolean; // Phân quyền sửa điểm cho tài khoản này
  lastUpdated?: string;
  updatedBy?: string;
}

export interface School {
  id: string;
  name: string;
  code: string; // e.g. "12"
  address: string;
  academicYear: string; // "2026 - 2027"
  department?: string; // "SỞ GIÁO DỤC VÀ ĐÀO TẠO AN GIANG"
}

export interface ClassInfo {
  id: string;
  name: string; // "11A2"
  grade: number; // 10 | 11 | 12
  schoolCode: string; // "12"
  classCode: string; // "1211A2"
  homeroomTeacher: string; // "Võ Văn Triết"
  teacherPhone: string;
  teacherEmail: string;
  academicYear: string; // "2026 - 2027"
  room: string;
  totalStudents: number;
  slogan?: string;
  avgScore?: number;
  attendanceRate?: number;
  status?: 'Xuất sắc' | 'Tốt' | 'Khá' | 'Cần cố gắng' | 'Cảnh báo nề nếp' | 'Không thi đua';
  isCompeting?: boolean;
  rank?: number;
  note?: string;
  headTeacher?: string;
  totalPoints?: number;
  weeklyPoints?: number;
  teacherUpdatedAt?: string;
  updatedAt?: string;
}

export interface Student {
  id: string;
  studentCode: string; // "HS11A201"
  fullName: string;
  dob: string; // "2008-04-15"
  gender: 'Nam' | 'Nữ';
  classId: string;
  group: 'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4';
  phoneNumber: string;
  email: string;
  address: string;
  fatherName: string;
  fatherPhone: string;
  motherName: string;
  motherPhone: string;
  note: string;
  status: 'Đang học' | 'Nghỉ học' | 'Chuyển trường';
  avatar?: string;
  totalScore: number;
  weeklyScore: number;
  monthlyScore: number;
  officerRole?: ClassOfficerRole;
  officerAppointedAt?: string;
  officerAppointedBy?: string;
  officerResponsibilities?: string;
}

export type AttendanceStatus = 'present' | 'late' | 'excused' | 'unexcused';
export type AttendanceSession = 'morning' | 'afternoon';

export interface AttendanceRecord {
  id: string;
  classId: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  session?: AttendanceSession; // 'morning' (Buổi Sáng) | 'afternoon' (Buổi Chiều)
  status: AttendanceStatus;
  lateMinutes?: number;
  reason?: string;
  penaltyApplied?: number; // Điểm thi đua đã trừ theo QĐ 88
  recordedBy: string;
  updatedAt: string;
}

export type RuleCategory = 'attendance' | 'study' | 'discipline' | 'activities' | 'activity' | 'hygiene' | 'academic' | 'recovery' | 'other';

export interface CompetitionRule {
  id: string;
  title: string;
  type: 'bonus' | 'penalty' | 'recovery';
  points: number;
  category: RuleCategory | string;
  description: string;
  proof?: string; // Minh chứng / Căn cứ xác nhận theo QĐ 88
  approvedBy?: string; // Người xác nhận (Đoàn trường, GVBM, GVCN, PHT, Hội đồng kỷ luật)
  applicableCondition?: string; // Điều kiện áp dụng (đặc biệt cho điểm phục hồi Điều 7)
  groupName?: string; // Tên nhóm theo Điều 3 QĐ 88
  article?: string; // "Điều 5" | "Điều 6" | "Điều 7"
  decisionRef?: string; // "Quyết định 88/QĐ-THPTQT"
  isDefault?: boolean;
}

export interface CompetitionLog {
  id: string;
  reportId?: string;
  classId?: string;
  studentId: string;
  studentName: string;
  group: string;
  date: string; // YYYY-MM-DD
  ruleId?: string;
  title: string;
  type?: 'bonus' | 'penalty' | 'recovery';
  points: number;
  category?: RuleCategory | string;
  note?: string;
  proofImageUrl?: string;
  recordedBy: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Violation {
  id: string;
  classId?: string;
  className?: string;
  studentId: string;
  studentName: string;
  group: string;
  date: string;
  type: string;
  pointsDeducted: number;
  content: string;
  note: string;
  proofImageUrl?: string;
  proofImages?: string[];
  proofType?: string;
  status: 'Chờ xử lý' | 'Đã xử lý' | 'Đã nhắc nhở' | 'Chờ GVCN duyệt' | 'Đã duyệt' | 'Từ chối';
  reportedBy: string;
  recordedBy?: string;
  reporterRole?: string;
  reporterStudentId?: string;
  approvedBy?: string;
  approvedAt?: string;
  actionTaken?: string;
  notifyParent?: boolean;
  appealed?: boolean;
  appealReason?: string;
  appealedBy?: string;
  appealedAt?: string;
  appealStatus?: 'none' | 'pending' | 'accepted' | 'rejected';
  appealResponse?: string;
  bchApproved?: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface Achievement {
  id: string;
  classId?: string;
  studentId: string;
  studentName: string;
  group: string;
  date: string;
  category?: 'Điểm cao' | 'Học sinh giỏi' | 'Thể thao' | 'Văn nghệ' | 'Đoàn Đội' | 'STEM' | 'Tình nguyện' | 'Khác' | string;
  title: string;
  description: string;
  pointsBonus: number;
  level?: 'Lớp' | 'Trường' | 'Huyện' | 'Tỉnh';
  proofImageUrl?: string;
  status?: 'Chờ GVCN duyệt' | 'Đã duyệt' | 'Từ chối';
  reportedBy?: string;
  reporterRole?: string;
  reporterStudentId?: string;
  approvedBy?: string;
  approvedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface NotificationItem {
  id: string;
  classId?: string;
  title: string;
  content: string;
  publishedDate?: string;
  date?: string;
  expiresDate?: string;
  targetAudience?: 'students' | 'parents' | 'both';
  priority?: 'normal' | 'high' | 'urgent';
  author: string;
  sender?: string;
  senderRole?: string;
  type?: string;
  isGlobal?: boolean;
  readBy: string[]; // user IDs
  isCompleted?: boolean; // Trạng thái GVCN đã thực hiện xong / giải quyết xong
  completedAt?: string;
  completedByTeacher?: string;
}

export interface AssignmentItem {
  id: string;
  classId: string;
  title: string;
  content: string;
  description?: string;
  assignedBy?: string;
  assignedDate: string;
  dueDate: string;
  targetGroup: 'all' | 'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4';
  attachments?: { name: string; size: string; url?: string }[];
  completedBy: ({ studentId: string; completedAt: string; note?: string } | string)[];
  isCompleted?: boolean; // GVCN đánh dấu đã hoàn thành / thực hiện xong
  completedAt?: string;
}

export interface AuditLog {
  id: string;
  action: string;
  details: string;
  userId: string;
  userName: string;
  role: string;
  timestamp: string;
}

export interface ClassRuleConfig {
  schoolCodePrefix: string;
  baseScore: number; // 100 theo QĐ 88
  penaltyForLate: number; // -2 (giờ tập trung) / -3 (vào lớp)
  penaltyForExcused: number; // 0
  penaltyForUnexcused: number; // -10 theo Điều 5 QĐ 88
  allowStudentSelfReport: boolean;
  decisionNumber?: string; // "88/QĐ-THPTQT"
  decisionDate?: string; // "30/08/2026"
  maxBonusPerMonth?: number; // 15 theo Điều 6 QĐ 88
  maxRecoveryPerMonth?: number; // 5 theo Điều 7 QĐ 88
  allowTeachersEditScores?: boolean; // Admin phân quyền cho phép tất cả GVCN chỉnh sửa điểm thưởng, điểm trừ
  scoreEditScope?: 'all_gvcn' | 'assigned_only' | 'locked'; // Phạm vi phân quyền: toàn bộ GVCN, theo chỉ định, hoặc tạm khóa
  authorizedTeacherIds?: string[]; // Danh sách mã / ID GVCN được cấp quyền cụ thể
}

export interface StudentWeeklyScore {
  studentId: string;
  studentCode: string;
  fullName: string;
  dob?: string;
  gender: string;
  group: string;
  avatar?: string;
  baseScore: number; // Điểm khởi điểm tuần: 100đ theo QĐ 88
  deductions: number; // Tổng điểm trừ vi phạm trong tuần (-)
  bonuses: number; // Tổng điểm cộng khen thưởng trong tuần (+)
  weeklyScore: number; // Điểm tổng kết tuần = 100 - deductions + bonuses (min 0, max 100)
  totalCumulativeScore: number; // Điểm tích lũy hiện tại
  rank: number; // Thứ hạng trong lớp
  rating: 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt' | 'Cần rèn luyện';
  violationsCount: number;
  achievementsCount: number;
  violations: Violation[];
  achievements: Achievement[];
  attendancePenalties: {
    date: string;
    session?: string;
    status: string;
    penalty: number;
    reason?: string;
  }[];
}

export interface WeeklyReport {
  id: string;
  classId: string;
  weekNumber: number; // 1 to 37
  semester: 1 | 2; // 1: weeks 1-19, 2: weeks 20-37
  title: string; // e.g. "Tuần 1", "Tuần 2"
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  dateRangeText: string; // e.g. "01/09/2026 - 06/09/2026"
  theme?: string; // e.g. "Ổn định nề nếp đầu năm", "Thi đua 20/11",...
  totalStudents: number;
  attendanceRate: number;
  avgScore: number;
  totalViolations: number;
  totalAchievements: number;
  topStudentName?: string;
  topStudentScore?: number;
  leadingGroup?: string;
  groupScores: { group: 'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4'; score: number; rank: number; violationsCount: number; achievementsCount: number }[];
  totalAbsents?: number;
  excusedAbsents?: number;
  unexcusedAbsents?: number;
  lateCount?: number;
  attendanceDetails?: {
    date: string;
    session: 'morning' | 'afternoon';
    studentId: string;
    studentName: string;
    studentCode: string;
    group: string;
    status: 'late' | 'excused' | 'unexcused';
    lateMinutes?: number;
    reason?: string;
    penalty: number;
    note: string;
  }[];
  studentWeeklyScores?: StudentWeeklyScore[];
  teacherFeedback: string;
  strengths: string;
  weaknesses: string;
  nextWeekPlan: string;
  status: 'draft' | 'completed' | 'approved';
  updatedAt: string;
  updatedBy?: string;
}

export interface MonthlyReport {
  id: string;
  classId: string;
  monthNumber?: number; // 9, 10, 11, 12, 1, 2, 3, 4, 5
  monthName: string; // e.g. "Tháng 9", "Tháng 10" hoặc "Giai đoạn"
  title: string; // e.g. "Báo Cáo Thi Đua Tháng 9 (Tuần 1 - Tuần 4)"
  startWeek: number; // 1 to 37
  endWeek: number; // 1 to 37
  semester: 1 | 2;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  dateRangeText: string; // e.g. "07/09/2026 - 04/10/2026"
  totalStudents: number;
  attendanceRate: number;
  avgScore: number;
  totalViolations: number;
  totalAchievements: number;
  totalAbsents: number;
  excusedAbsents: number;
  unexcusedAbsents: number;
  lateCount: number;
  topStudentName?: string;
  topStudentScore?: number;
  leadingGroup?: string;
  groupScores: { group: 'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4'; score: number; rank: number; violationsCount: number; achievementsCount: number }[];
  attendanceDetails: {
    date: string;
    session: 'morning' | 'afternoon';
    studentId: string;
    studentName: string;
    studentCode: string;
    group: string;
    status: 'late' | 'excused' | 'unexcused';
    lateMinutes?: number;
    reason?: string;
    penalty: number;
    note: string;
  }[];
  studentMonthlyScores: StudentWeeklyScore[];
  violations: Violation[];
  achievements: Achievement[];
  teacherFeedback: string;
  strengths: string;
  weaknesses: string;
  nextMonthPlan: string;
  status: 'draft' | 'completed' | 'approved';
  updatedAt: string;
  updatedBy?: string;
}

export interface StudentSemesterEvaluation {
  studentId: string;
  studentCode: string;
  fullName: string;
  group: string;
  gender: string;
  avatar?: string;
  monthlyScores: { monthNumber: number; monthName: string; score: number }[];
  avgScore: number;
  rating: 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt';
  ratingFullText: string;
  violationsCount: number;
  hasSevereViolation: boolean;
  downgradeReason?: string;
  rank: number;
}

export interface SemesterEvaluationReport {
  id: string;
  classId: string;
  semester: 1 | 2;
  title: string;
  monthsText: string;
  months: number[];
  totalStudents: number;
  avgScore: number;
  summaryCounts: {
    tot: number;
    kha: number;
    dat: number;
    chuaDat: number;
  };
  topStudentName: string;
  topStudentScore: number;
  leadingGroup: string;
  groupScores: { group: 'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4'; avgScore: number; rank: number }[];
  studentEvaluations: StudentSemesterEvaluation[];
  teacherFeedback: string;
  status: 'draft' | 'completed' | 'approved';
  updatedAt: string;
}

export interface StudentYearlyEvaluation {
  studentId: string;
  studentCode: string;
  fullName: string;
  group: string;
  gender: string;
  avatar?: string;
  sem1AvgScore: number;
  sem1Rating: 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt';
  sem2AvgScore: number;
  sem2Rating: 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt';
  yearlyAvgScore: number;
  yearlyRating: 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt';
  explanation: string;
  circularRef: string;
  rank: number;
}

export interface YearlyEvaluationReport {
  id: string;
  classId: string;
  academicYear: string;
  title: string;
  totalStudents: number;
  summaryCounts: {
    tot: number;
    kha: number;
    dat: number;
    chuaDat: number;
  };
  studentEvaluations: StudentYearlyEvaluation[];
  teacherFeedback: string;
  updatedAt: string;
}

// =========================================================================
// SỔ ĐIỂM BỘ MÔN (GRADEBOOK) THEO THÔNG TƯ 22/2021/TT-BGDĐT
// =========================================================================

export type QualitativeGrade = 'Đ' | 'CĐ';
export type GradeCellValue = number | QualitativeGrade | null;

export interface SubjectScore {
  id: string; // e.g. `${classId}_hk${semester}_${subjectId}_${studentId}`
  studentId: string;
  studentCode: string;
  fullName: string;
  dob: string;
  classId: string;
  subjectId: string;
  subjectName: string;
  semester: 1 | 2 | 'year';
  academicYear: string;

  // ĐĐGtx (Đánh giá thường xuyên - 5 cột TX1 đến TX5; số 0-10 hoặc 'Đ'/'CĐ' cho môn nhận xét)
  tx1?: GradeCellValue;
  tx2?: GradeCellValue;
  tx3?: GradeCellValue;
  tx4?: GradeCellValue;
  tx5?: GradeCellValue;

  // ĐĐGgk (Đánh giá giữa kỳ - Hệ số 2 cho môn tính điểm, hoặc 'Đ'/'CĐ' cho môn nhận xét)
  gk?: GradeCellValue;

  // ĐĐGck (Đánh giá cuối kỳ - Hệ số 3 cho môn tính điểm, hoặc 'Đ'/'CĐ' cho môn nhận xét)
  ck?: GradeCellValue;

  // ĐTBmhk / ĐTBmcn (hoặc 'Đ'/'CĐ' cho môn đánh giá bằng nhận xét)
  avgScore?: GradeCellValue;
  avgHK1?: GradeCellValue;
  avgHK2?: GradeCellValue;
  avgYear?: GradeCellValue;

  // Nhận xét giáo viên
  comment?: string;

  // Khóa điểm / Chưa khóa
  isLocked?: boolean;

  // Trạng thái đã gửi tin nhắn liên lạc cho Phụ huynh
  isNotifiedParent?: boolean;
  notifiedAt?: string;

  updatedAt?: string;
  updatedBy?: string;
}

export interface SubjectItem {
  id: string;
  name: string;
  code: string;
  teacherName: string;
  authorizedTeachersCount: number;
  grade: number;
  isScored: boolean; // true = cho điểm số (Toán, Văn...), false = đánh giá bằng nhận xét Đ/CĐ (GDTC, GDĐP, HĐTN)
  txCount: number; // số lượng cột TX (thường là 4 hoặc 5)
}

// Bảng tổng hợp Điểm TB các môn (Toán, Văn, Anh...) cho cả lớp theo HK1, HK2, Cả Năm
export interface StudentSubjectSummary {
  studentId: string;
  studentCode: string;
  fullName: string;
  dob: string;
  group: string;
  subjectAverages: Record<string, number | null>; // subjectId -> avgScore
  subjectRemarks: Record<string, string>; // subjectId -> Đạt / Chưa đạt (cho GDTC, GDĐP, HĐTN)
  overallAvg: number | null; // Điểm trung bình tất cả các môn tính điểm
  academicRank: 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt' | 'Chưa đủ điểm'; // Xếp loại học tập theo TT 22
  conductRank?: 'Tốt' | 'Khá' | 'Đạt' | 'Chưa đạt'; // Xếp loại rèn luyện theo QĐ 88
  title?: 'Học sinh Xuất sắc' | 'Học sinh Giỏi' | 'Học sinh Tiên tiến' | 'Đạt chuẩn' | 'Chưa xếp loại';
}

