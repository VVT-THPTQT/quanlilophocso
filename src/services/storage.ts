import {
  Student,
  AttendanceRecord,
  CompetitionRule,
  CompetitionLog,
  Violation,
  Achievement,
  NotificationItem,
  AssignmentItem,
  ClassInfo,
  School,
  AuditLog,
  ClassRuleConfig,
  UserAccount,
  ClassOfficerRole,
  ClassOfficerAppointment,
  Teacher,
  User,
  AuthSession,
  UserRole,
  ClassSubjectTeacher,
} from '../types';
import {
  INITIAL_SCHOOL,
  INITIAL_CLASS,
  INITIAL_STUDENTS,
  INITIAL_COMPETITION_RULES,
  INITIAL_NOTIFICATIONS,
  INITIAL_ASSIGNMENTS,
  INITIAL_ACHIEVEMENTS,
  INITIAL_VIOLATIONS,
  INITIAL_COMPETITION_LOGS,
  INITIAL_ATTENDANCE_RECORDS,
  INITIAL_RULE_CONFIG,
  INITIAL_ALL_CLASSES,
  INITIAL_OFFICER_APPOINTMENTS,
} from '../data/mockData';
import { sortRecordsByEventDate } from '../utils/dateSort';
import { FirebaseSyncService } from './firebaseSyncService';

const STORAGE_KEYS = {
  SCHOOL: 'std_school_data',
  CLASS: 'std_class_data',
  ALL_CLASSES: 'std_all_classes_data',
  STUDENTS: 'std_students_data',
  RULES: 'std_rules_data',
  ATTENDANCE: 'std_attendance_data',
  COMPETITION_LOGS: 'std_comp_logs_data',
  VIOLATIONS: 'std_violations_data',
  ACHIEVEMENTS: 'std_achievements_data',
  NOTIFICATIONS: 'std_notifications_data',
  ASSIGNMENTS: 'std_assignments_data',
  AUDIT_LOGS: 'std_audit_logs_data',
  CONFIG: 'std_rule_config_data',
  ACCOUNTS: 'std_user_accounts_data',
  OFFICER_APPOINTMENTS: 'std_officer_appointments_data',
  TEACHERS: 'std_teachers_data',
  AUTH_SESSION: 'std_auth_session',
  SYNC_META: 'std_sync_meta',
  DELETED_STUDENT_IDS: 'std_deleted_student_ids',
  DELETED_ACCOUNT_USERNAMES: 'std_deleted_account_usernames',
  DELETED_ASSIGNMENT_IDS: 'std_deleted_assignment_ids',
  DELETED_VIOLATION_IDS: 'std_deleted_violation_ids',
  DELETED_ACHIEVEMENT_IDS: 'std_deleted_achievement_ids',
  DELETED_COMPETITION_LOG_IDS: 'std_deleted_competition_log_ids',
  DELETED_CLASS_IDS: 'std_deleted_class_ids',
  FILTER_COMPLETED_INFO: 'std_filter_completed_info',
  CLASS_SUBJECT_TEACHERS: 'std_class_subject_teachers_data',
};

export const STANDARD_SUBJECT_TEMPLATES: Array<{
  id: string;
  name: string;
  code: string;
  department: string;
  defaultTeacher: string;
  defaultPhone: string;
  defaultEmail: string;
}> = [
  { id: 'toan', name: 'Toán học', code: 'TOAN', department: 'Tổ Toán - Tin', defaultTeacher: 'Võ Văn Triết', defaultPhone: '0919566710', defaultEmail: 'votrietqt@gmail.com' },
  { id: 'van', name: 'Ngữ văn', code: 'VAN', department: 'Tổ Ngữ văn', defaultTeacher: 'Nguyễn Thị Mai', defaultPhone: '0912.345.602', defaultEmail: 'mai.nguyen@quocthai.edu.vn' },
  { id: 'anh', name: 'Tiếng Anh', code: 'ANH', department: 'Tổ Ngoại ngữ', defaultTeacher: 'Lê Hoàng Nam', defaultPhone: '0912.345.603', defaultEmail: 'nam.le@quocthai.edu.vn' },
  { id: 'li', name: 'Vật lí', code: 'LI', department: 'Tổ Vật lí - Hóa học', defaultTeacher: 'Trần Quốc Dũng', defaultPhone: '0912.345.604', defaultEmail: 'dung.tran@quocthai.edu.vn' },
  { id: 'hoa', name: 'Hóa học', code: 'HOA', department: 'Tổ Vật lí - Hóa học', defaultTeacher: 'Đỗ Bích Thảo', defaultPhone: '0912.345.605', defaultEmail: 'thao.do@quocthai.edu.vn' },
  { id: 'sinh', name: 'Sinh học', code: 'SINH', department: 'Tổ Sinh - CN', defaultTeacher: 'Phạm Thị Hạnh', defaultPhone: '0912.345.606', defaultEmail: 'hanh.pham@quocthai.edu.vn' },
  { id: 'su', name: 'Lịch sử', code: 'SU', department: 'Tổ Sử - Địa - GDKT&PL', defaultTeacher: 'Vũ Hồng Phúc', defaultPhone: '0912.345.607', defaultEmail: 'phuc.vu@quocthai.edu.vn' },
  { id: 'dia', name: 'Địa lí', code: 'DIA', department: 'Tổ Sử - Địa - GDKT&PL', defaultTeacher: 'Phan Thành Đạt', defaultPhone: '0912.345.608', defaultEmail: 'dat.phan@quocthai.edu.vn' },
  { id: 'ktpl', name: 'Giáo dục kinh tế và pháp luật', code: 'KTPL', department: 'Tổ Sử - Địa - GDKT&PL', defaultTeacher: 'Bùi Văn Quý', defaultPhone: '0912.345.609', defaultEmail: 'quy.bui@quocthai.edu.vn' },
  { id: 'tin', name: 'Tin học', code: 'TIN', department: 'Tổ Toán - Tin', defaultTeacher: 'Hoàng Minh Quân', defaultPhone: '0912.345.610', defaultEmail: 'quan.hoang@quocthai.edu.vn' },
  { id: 'cn', name: 'Công nghệ', code: 'CN', department: 'Tổ Sinh - CN', defaultTeacher: 'Đoàn Văn Tới', defaultPhone: '0912.345.611', defaultEmail: 'toi.doan@quocthai.edu.vn' },
  { id: 'gdtc', name: 'Giáo dục thể chất', code: 'GDTC', department: 'Tổ GDTC - GDQP&AN', defaultTeacher: 'Nguyễn Đức Thắng', defaultPhone: '0912.345.612', defaultEmail: 'thang.nguyen@quocthai.edu.vn' },
  { id: 'gdqp', name: 'Giáo dục quốc phòng và an ninh', code: 'GDQP', department: 'Tổ GDTC - GDQP&AN', defaultTeacher: 'Trần Thanh Sơn', defaultPhone: '0912.345.613', defaultEmail: 'son.tran@quocthai.edu.vn' },
  { id: 'hdtn', name: 'Hoạt động trải nghiệm, hướng nghiệp', code: 'HDTN', department: 'Tổ HĐTN - Hướng nghiệp', defaultTeacher: 'Võ Văn Triết (GVCN)', defaultPhone: '0919566710', defaultEmail: 'votrietqt@gmail.com' },
  { id: 'gddp', name: 'Giáo dục địa phương', code: 'GDDP', department: 'Tổ Sử - Địa - GDKT&PL', defaultTeacher: 'Lâm Văn Hiền', defaultPhone: '0912.345.615', defaultEmail: 'hien.lam@quocthai.edu.vn' },
];

function generateInitialClassSubjectTeachers(): ClassSubjectTeacher[] {
  const result: ClassSubjectTeacher[] = [];
  const classes = INITIAL_ALL_CLASSES;
  for (const cls of classes) {
    const is11A2 = cls.name === '11A2';
    const homeroomTeacher = cls.homeroomTeacher || (is11A2 ? 'Võ Văn Triết' : `GVCN ${cls.name}`);
    const homeroomPhone = cls.teacherPhone || (is11A2 ? '0919566710' : '0912.345.600');
    const homeroomEmail = cls.teacherEmail || (is11A2 ? 'votrietqt@gmail.com' : `gvcn.${cls.name.toLowerCase()}@quocthai.edu.vn`);

    for (const tmpl of STANDARD_SUBJECT_TEMPLATES) {
      const isHomeroomSubject = tmpl.id === 'hdtn' || (is11A2 && tmpl.id === 'toan');
      result.push({
        id: `cst-${cls.id}-${tmpl.id}`,
        classId: cls.id,
        className: cls.name,
        subjectId: tmpl.id,
        subjectName: tmpl.name,
        subjectCode: tmpl.code,
        teacherName: isHomeroomSubject ? homeroomTeacher : tmpl.defaultTeacher,
        gender: tmpl.id === 'van' || tmpl.id === 'hoa' || tmpl.id === 'sinh' ? 'Nữ' : 'Nam',
        phoneNumber: isHomeroomSubject ? homeroomPhone : tmpl.defaultPhone,
        email: isHomeroomSubject ? homeroomEmail : tmpl.defaultEmail,
        canEditScores: true,
        academicYear: '2026 - 2027',
        assignedAt: '2026-08-20',
        assignedBy: 'Ban Giám Hiệu',
        notes: isHomeroomSubject ? 'Giáo viên chủ nhiệm trực tiếp phụ trách' : 'Giáo viên bộ môn phân công chính thức',
      });
    }
  }
  return result;
}

// Hàm chuẩn hóa tên môn học theo 15 môn quy định của Bộ GD&ĐT (GDPT 2018)
export function normalizeSubjectToMinistryStandard(raw: string): {
  id: string;
  name: string;
  code: string;
  isStandard: boolean;
  department: string;
} {
  const clean = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g, 'a')
    .replace(/[èéẹẻẽêềếệểễ]/g, 'e')
    .replace(/[ìíịỉĩ]/g, 'i')
    .replace(/[òóọỏõôồốộổỗơờớợởỡ]/g, 'o')
    .replace(/[ùúụủũưừứựửữ]/g, 'u')
    .replace(/[ỳýỵỷỹ]/g, 'y')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9]/g, '');

  if (clean.includes('toan')) return { id: 'toan', name: 'Toán học', code: 'TOAN', isStandard: true, department: 'Tổ Toán - Tin' };
  if (clean.includes('van') || clean.includes('nguvan') || clean.includes('vanhoc')) return { id: 'van', name: 'Ngữ văn', code: 'VAN', isStandard: true, department: 'Tổ Ngữ văn' };
  if (clean.includes('anh') || clean.includes('tienganh') || clean.includes('english') || clean.includes('ngoaingu')) return { id: 'anh', name: 'Tiếng Anh', code: 'ANH', isStandard: true, department: 'Tổ Ngoại ngữ' };
  if (clean.includes('ly') || clean.includes('vatly') || clean.includes('vatli') || clean === 'li') return { id: 'li', name: 'Vật lí', code: 'LI', isStandard: true, department: 'Tổ KHTN (Lý - Hóa - Sinh)' };
  if (clean.includes('hoa') || clean.includes('hoahoc')) return { id: 'hoa', name: 'Hóa học', code: 'HOA', isStandard: true, department: 'Tổ KHTN (Lý - Hóa - Sinh)' };
  if (clean.includes('sinh') || clean.includes('sinhhoc')) return { id: 'sinh', name: 'Sinh học', code: 'SINH', isStandard: true, department: 'Tổ KHTN (Lý - Hóa - Sinh)' };
  if (clean.includes('su') || clean.includes('lichsu')) return { id: 'su', name: 'Lịch sử', code: 'SU', isStandard: true, department: 'Tổ KHXH (Sử - Địa - GDKT&PL)' };
  if (clean.includes('dia') || clean.includes('dialy') || clean.includes('diali')) return { id: 'dia', name: 'Địa lí', code: 'DIA', isStandard: true, department: 'Tổ KHXH (Sử - Địa - GDKT&PL)' };
  if (clean.includes('ktpl') || clean.includes('kinhte') || clean.includes('phapluat') || clean.includes('gdcd') || clean.includes('congdan')) return { id: 'ktpl', name: 'Giáo dục kinh tế và pháp luật', code: 'KTPL', isStandard: true, department: 'Tổ KHXH (Sử - Địa - GDKT&PL)' };
  if (clean.includes('tin') || clean.includes('tinhoc') || clean.includes('cntt')) return { id: 'tin', name: 'Tin học', code: 'TIN', isStandard: true, department: 'Tổ Toán - Tin' };
  if (clean.includes('cn') || clean.includes('congnghe') || clean.includes('kithuat')) return { id: 'cn', name: 'Công nghệ', code: 'CN', isStandard: true, department: 'Tổ Công nghệ' };
  if (clean.includes('gdtc') || clean.includes('theduc') || clean === 'td') return { id: 'gdtc', name: 'Giáo dục thể chất', code: 'GDTC', isStandard: true, department: 'Tổ Thể dục - GDQP' };
  if (clean.includes('gdqp') || clean.includes('quocphong') || clean.includes('anninh') || clean.includes('qpan')) return { id: 'gdqp', name: 'Giáo dục quốc phòng và an ninh', code: 'GDQP', isStandard: true, department: 'Tổ Thể dục - GDQP' };
  if (clean.includes('hdtn') || clean.includes('trainghiem') || clean.includes('huongnghiep')) return { id: 'hdtn', name: 'Hoạt động trải nghiệm, hướng nghiệp', code: 'HDTN', isStandard: true, department: 'Tổ Hoạt động trải nghiệm' };
  if (clean.includes('gddp') || clean.includes('diaphuong')) return { id: 'gddp', name: 'Giáo dục địa phương', code: 'GDDP', isStandard: true, department: 'Tổ Giáo dục địa phương' };
  if (clean.includes('amnhac') || clean.includes('mythuat') || clean.includes('nghethuat') || clean.includes('nhac')) return { id: 'nt', name: 'Nghệ thuật (Âm nhạc / Mỹ thuật)', code: 'NT', isStandard: true, department: 'Tổ Nghệ thuật' };

  return { id: 'other', name: raw || 'Môn khác', code: 'BM', isStandard: false, department: 'Bộ môn chung' };
}

function generateInitialTeachers(): Teacher[] {
  // 1. Giáo viên chủ nhiệm các lớp
  const homeroomTeachers: Teacher[] = INITIAL_ALL_CLASSES.map((cls, idx) => {
    const isTriet = cls.name === '11A2';
    const isThanh = cls.name === '11A6';
    return {
      id: `tch-${cls.id}`,
      teacherCode: `GVCN${cls.name}`,
      fullName: cls.homeroomTeacher || `GVCN ${cls.name}`,
      gender: idx % 2 === 0 ? 'Nam' : 'Nữ',
      subject: isTriet ? 'Toán học' : (isThanh ? 'Chủ nhiệm lớp' : (idx % 2 === 0 ? 'Toán học' : 'Ngữ văn')),
      phoneNumber: isTriet ? '0919566710' : cls.teacherPhone || `0912.345.${600 + idx + 1}`,
      email: isTriet ? 'votrietqt@gmail.com' : cls.teacherEmail || `gvcn.${cls.name.toLowerCase()}@quocthai.edu.vn`,
      classId: cls.id,
      className: cls.name,
      assignedClassId: cls.id,
      assignedClassName: cls.name,
      status: 'Đang công tác',
      appointedAt: isThanh ? '2026-09-15' : '2026-08-15',
      academicYear: '2026 - 2027',
      username: cls.classCode || `12${cls.name}`,
      password: isTriet ? 'gvcn123' : (isThanh ? 'gvcn786' : '123456'),
      canEditScores: true,
      department: isTriet ? 'Tổ Toán - Tin' : 'Tổ Chuyên Môn',
      teacherType: 'GVCN',
    };
  });

  // 2. Giáo viên bộ môn (GVBM) toàn trường theo 15 môn quy định của Bộ
  const subjectTeachers: Teacher[] = [
    {
      id: 'tch-bm-toan-01',
      teacherCode: 'GVBM-TOAN-01',
      fullName: 'Võ Văn Triết',
      gender: 'Nam',
      subject: 'Toán học',
      phoneNumber: '0919566710',
      email: 'votrietqt@gmail.com',
      classId: 'cls-11a2',
      className: '11A2',
      status: 'Đang công tác',
      department: 'Tổ Toán - Tin',
      teacherType: 'GVCN',
      canEditScores: true,
      username: '1211A2',
      password: 'gvcn123',
    },
    {
      id: 'tch-bm-van-01',
      teacherCode: 'GVBM-VAN-01',
      fullName: 'Nguyễn Thị Mai',
      gender: 'Nữ',
      subject: 'Ngữ văn',
      phoneNumber: '0919112233',
      email: 'ntmai@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ Ngữ văn',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_van_mai',
      password: '123456',
    },
    {
      id: 'tch-bm-van-02',
      teacherCode: 'GVBM-VAN-02',
      fullName: 'Trần Thị Bích Loan',
      gender: 'Nữ',
      subject: 'Ngữ văn',
      phoneNumber: '0919114477',
      email: 'ttbloan@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ Ngữ văn',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_van_loan',
      password: '123456',
    },
    {
      id: 'tch-bm-anh-01',
      teacherCode: 'GVBM-ANH-01',
      fullName: 'Trần Văn Hùng',
      gender: 'Nam',
      subject: 'Tiếng Anh',
      phoneNumber: '0919223344',
      email: 'tvhung@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ Ngoại ngữ',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_anh_hung',
      password: '123456',
    },
    {
      id: 'tch-bm-anh-02',
      teacherCode: 'GVBM-ANH-02',
      fullName: 'Huỳnh Thị Thúy Hằng',
      gender: 'Nữ',
      subject: 'Tiếng Anh',
      phoneNumber: '0919225588',
      email: 'htthang@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ Ngoại ngữ',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_anh_hang',
      password: '123456',
    },
    {
      id: 'tch-bm-ly-01',
      teacherCode: 'GVBM-LY-01',
      fullName: 'Lê Hoàng Nam',
      gender: 'Nam',
      subject: 'Vật lí',
      phoneNumber: '0919334455',
      email: 'lhnam@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ KHTN (Lý - Hóa - Sinh)',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_ly_nam',
      password: '123456',
    },
    {
      id: 'tch-bm-hoa-01',
      teacherCode: 'GVBM-HOA-01',
      fullName: 'Phạm Thị Lan',
      gender: 'Nữ',
      subject: 'Hóa học',
      phoneNumber: '0919445566',
      email: 'ptlan@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ KHTN (Lý - Hóa - Sinh)',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_hoa_lan',
      password: '123456',
    },
    {
      id: 'tch-bm-sinh-01',
      teacherCode: 'GVBM-SINH-01',
      fullName: 'Đặng Minh Tuấn',
      gender: 'Nam',
      subject: 'Sinh học',
      phoneNumber: '0919556677',
      email: 'dmtuan@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ KHTN (Lý - Hóa - Sinh)',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_sinh_tuan',
      password: '123456',
    },
    {
      id: 'tch-bm-su-01',
      teacherCode: 'GVBM-SU-01',
      fullName: 'Huỳnh Ngọc Bích',
      gender: 'Nữ',
      subject: 'Lịch sử',
      phoneNumber: '0919667788',
      email: 'hnbich@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ KHXH (Sử - Địa - GDKT&PL)',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_su_bich',
      password: '123456',
    },
    {
      id: 'tch-bm-dia-01',
      teacherCode: 'GVBM-DIA-01',
      fullName: 'Võ Văn Long',
      gender: 'Nam',
      subject: 'Địa lí',
      phoneNumber: '0919778899',
      email: 'vvlong@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ KHXH (Sử - Địa - GDKT&PL)',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_dia_long',
      password: '123456',
    },
    {
      id: 'tch-bm-gdqp-01',
      teacherCode: 'GVBM-GDQP-01',
      fullName: 'Phan Văn Đức',
      gender: 'Nam',
      subject: 'Giáo dục quốc phòng và an ninh',
      phoneNumber: '0919889900',
      email: 'pvduc@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ Thể dục - GDQP',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_gdqp_duc',
      password: '123456',
    },
    {
      id: 'tch-bm-ktpl-01',
      teacherCode: 'GVBM-KTPL-01',
      fullName: 'Vũ Thị Hạnh',
      gender: 'Nữ',
      subject: 'Giáo dục kinh tế và pháp luật',
      phoneNumber: '0919990011',
      email: 'vthanh@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ KHXH (Sử - Địa - GDKT&PL)',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_ktpl_hanh',
      password: '123456',
    },
    {
      id: 'tch-bm-tin-01',
      teacherCode: 'GVBM-TIN-01',
      fullName: 'Bùi Quốc Trọng',
      gender: 'Nam',
      subject: 'Tin học',
      phoneNumber: '0919001122',
      email: 'bqtrong@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ Toán - Tin',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_tin_trong',
      password: '123456',
    },
    {
      id: 'tch-bm-cn-01',
      teacherCode: 'GVBM-CN-01',
      fullName: 'Đỗ Thị Thu',
      gender: 'Nữ',
      subject: 'Công nghệ',
      phoneNumber: '0919113355',
      email: 'dtthu@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ Công nghệ',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_cn_thu',
      password: '123456',
    },
    {
      id: 'tch-bm-gdtc-01',
      teacherCode: 'GVBM-GDTC-01',
      fullName: 'Hoàng Văn Thái',
      gender: 'Nam',
      subject: 'Giáo dục thể chất',
      phoneNumber: '0919224466',
      email: 'hvthai@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ Thể dục - GDQP',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_gdtc_thai',
      password: '123456',
    },
    {
      id: 'tch-bm-nt-01',
      teacherCode: 'GVBM-NT-01',
      fullName: 'Nguyễn Thanh Tùng',
      gender: 'Nam',
      subject: 'Nghệ thuật (Âm nhạc / Mỹ thuật)',
      phoneNumber: '0919335577',
      email: 'nttung@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ Nghệ thuật',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_nt_tung',
      password: '123456',
    },
    {
      id: 'tch-bm-hdtn-01',
      teacherCode: 'GVBM-HDTN-01',
      fullName: 'Lâm Thị Hồng',
      gender: 'Nữ',
      subject: 'Hoạt động trải nghiệm, hướng nghiệp',
      phoneNumber: '0919448822',
      email: 'lthong@thptquocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ Hoạt động trải nghiệm',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_hdtn_hong',
      password: '123456',
    },
    {
      id: 'tch-bm-gddp-01',
      teacherCode: 'GVBM-GDDP-01',
      fullName: 'Lâm Văn Hiền',
      gender: 'Nam',
      subject: 'Giáo dục địa phương',
      phoneNumber: '0912.345.615',
      email: 'hien.lam@quocthai.edu.vn',
      status: 'Đang công tác',
      department: 'Tổ Giáo dục địa phương',
      teacherType: 'GVBM',
      canEditScores: true,
      username: 'gv_gddp_hien',
      password: '123456',
    },
  ];

  // Merge unique by fullName
  const seenNames = new Set<string>();
  const all: Teacher[] = [];
  [...homeroomTeachers, ...subjectTeachers].forEach((t) => {
    const key = t.fullName.toLowerCase().trim();
    if (!seenNames.has(key)) {
      seenNames.add(key);
      all.push(t);
    }
  });

  return all;
}

let cloudAutoSyncTimer: any = null;
let hasDirtyLocalChanges = false;
let isPushingToCloud = false;
let pushAgainAfterCurrent = false;
let activePushPromise: Promise<{
  success: boolean;
  message: string;
  timestamp?: string;
  persistent?: boolean;
  storage?: string;
  warning?: string;
}> | null = null;

function generateInitialAccounts(): UserAccount[] {
  const accounts: UserAccount[] = [
    {
      id: 'acc-admin',
      username: 'admin',
      password: 'admin123',
      fullName: 'Quản trị viên Toàn trường',
      phoneNumber: '0919566710',
      email: 'votrietqt@gmail.com',
      role: 'ADMIN',
      lastUpdated: new Date().toISOString().substring(0, 10),
      updatedBy: 'Hệ thống',
    },
    {
      id: 'acc-bch',
      username: 'bch_doantruong',
      password: 'bch123',
      fullName: 'BCH Đoàn Trường - Ban Thi Đua Cờ Đỏ',
      role: 'BCH',
      lastUpdated: new Date().toISOString().substring(0, 10),
      updatedBy: 'Hệ thống',
    },
    {
      id: 'acc-bgh-1',
      username: 'bgh_hieutruong',
      password: 'bgh123',
      fullName: 'Thầy Nguyễn Trọng Tín (Hiệu Trưởng)',
      role: 'BGH',
      lastUpdated: new Date().toISOString().substring(0, 10),
      updatedBy: 'Admin (Quản trị viên)',
    },
    {
      id: 'acc-bgh-2',
      username: 'bgh_phohieutruong1',
      password: 'bgh123',
      fullName: 'Cô Lê Thị Mai (Phó Hiệu Trưởng - Chuyên môn)',
      role: 'BGH',
      lastUpdated: new Date().toISOString().substring(0, 10),
      updatedBy: 'Admin (Quản trị viên)',
    },
    {
      id: 'acc-bgh-3',
      username: 'bgh_phohieutruong2',
      password: 'bgh123',
      fullName: 'Thầy Trần Minh Quân (Phó Hiệu Trưởng - Nề nếp & CSVC)',
      role: 'BGH',
      lastUpdated: new Date().toISOString().substring(0, 10),
      updatedBy: 'Admin (Quản trị viên)',
    },
  ];

  // Add GVCN for each class
  INITIAL_ALL_CLASSES.forEach((cls) => {
    const isTriet = cls.name === '11A2';
    const isThanh = cls.name === '11A6';
    accounts.push({
      id: `acc-gvcn-${cls.id}`,
      username: cls.classCode || `12${cls.name}`,
      password: isTriet ? 'gvcn123' : (isThanh ? 'gvcn786' : '123456'),
      fullName: cls.homeroomTeacher || `GVCN ${cls.name}`,
      role: 'GVCN',
      classId: cls.id,
      className: cls.name,
      phoneNumber: cls.teacherPhone,
      email: cls.teacherEmail,
      lastUpdated: new Date().toISOString().substring(0, 10),
      updatedBy: 'Admin (Quản trị viên)',
    });
  });

  // Known passwords issued by GVCN Thầy Võ Văn Triết for Class 11A2 officers
  const officerKnownPasswords: Record<string, string> = {
    '2208092351': '356669', // Nguyễn Thị Tú Quyên (Lớp trưởng)
    '2208092216': '130843', // Nguyễn Quốc Khang (Lớp phó học tập)
    '2103482977': '692945', // Nguyễn Đông Hạo (Lớp phó kỷ luật)
    '2302048459': '160020', // Nguyễn Duy Dung (Lớp phó phong trào)
    '2307211391': '532871', // Ngô Phúc Điền (Lớp phó lao động)
    '2302048503': '275539', // Phan Nguyễn Thị Chin Hee (Ban thi đua - Sao đỏ)
    '2307211819': '194871', // Trần Văn Khang (Tổ trưởng Tổ 1)
    '2305237709': '769578', // Nguyễn Trí Khải (Tổ trưởng Tổ 2)
    '2305237724': '335604', // Trần Phạm Ngọc Thảo (Tổ trưởng Tổ 3)
    '2208092198': '390678', // Trần Hà Phương Uyên (Tổ trưởng Tổ 4)
    '2208092074': '137874', // Nguyễn Phú Trọng (Bí thư Chi đoàn)
    '2208092263': '129335', // Nguyễn Thị Kim Ngân (Thủ quỹ lớp)
  };

  // Add student accounts for all initial students across classes
  INITIAL_STUDENTS.forEach((st) => {
    const matchedClass = INITIAL_ALL_CLASSES.find((c) => c.id === st.classId) || INITIAL_CLASS;
    const isOfficer = !!st.officerRole;
    const is11A6 = st.classId === 'cls-1789451549281' || matchedClass.name === '11A6';
    const defaultPassword = officerKnownPasswords[st.studentCode] || (is11A6 ? st.studentCode : '123456');
    accounts.push({
      id: `acc-hs-${st.id}`,
      username: st.studentCode,
      password: defaultPassword,
      fullName: st.fullName,
      role: isOfficer ? 'CANBOLOP' : 'HOCSINH',
      officerRole: st.officerRole,
      studentId: st.id,
      studentCode: st.studentCode,
      classId: st.classId,
      className: matchedClass.name,
      phoneNumber: st.phoneNumber || st.fatherPhone || st.motherPhone,
      lastUpdated: new Date().toISOString().substring(0, 10),
      updatedBy: matchedClass.homeroomTeacher || 'GVCN',
    });
  });

  return accounts;
}

function getItem<T>(key: string, defaultValue: T): T {
  try {
    const data = localStorage.getItem(key);
    if (!data || data === 'null' || data === 'undefined') return defaultValue;
    const parsed = JSON.parse(data);
    if (parsed === null || parsed === undefined) return defaultValue;
    return parsed;
  } catch (error) {
    console.error(`Error reading ${key} from storage:`, error);
    return defaultValue;
  }
}

function setItem<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    console.error(`Error saving ${key} to storage:`, error);
  }
}

// Helper matching functions for reports & logs in storage with full Vietnamese normalization
function normalizeScoreStrHelper(s?: string): string {
  return String(s || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .replace(/\s+/g, ' ');
}

function isStandaloneManualLogHelper(l: CompetitionLog): boolean {
  if (!l) return false;
  if (l.reportId) return false;
  const idStr = String(l.id || '').trim();
  if (idStr.startsWith('log-ach-') || idStr.startsWith('log-vio-') || idStr.startsWith('vio-att-') || idStr.startsWith('log-att-')) {
    return false;
  }
  if (l.category === 'attendance') return false;
  const titleStr = String(l.title || '').trim();
  if (
    titleStr.startsWith('[Duyệt') ||
    titleStr.startsWith('Vi phạm:') ||
    titleStr.startsWith('Khen thưởng:') ||
    titleStr.startsWith('Thành tích:') ||
    titleStr.includes('Điểm danh')
  ) {
    return false;
  }
  return true;
}

function isLogMatchingViolationHelper(l: CompetitionLog, v: Partial<Violation>): boolean {
  if (!l || !v) return false;
  const vId = String(v.id || '').trim();
  const lRepId = String(l.reportId || '').trim();
  const lId = String(l.id || '').trim();

  if (vId && (lRepId === vId || lId === `log-vio-${vId}`)) return true;
  if (vId.startsWith('vio-att-')) {
    if (lRepId === vId || lId === vId || lId === vId.replace('vio-', 'log-')) return true;
  }

  // Negative ID guards: never cross-match a log belonging to a different report!
  if (lRepId && vId && lRepId !== vId) return false;
  if (lId.startsWith('log-vio-') && vId && lId !== `log-vio-${vId}`) return false;
  if (lId.startsWith('log-ach-')) return false;

  // Never fuzzily match standalone GVCN direct score logs against violations
  if (isStandaloneManualLogHelper(l)) return false;

  const sIdMatch = l.studentId && v.studentId && String(l.studentId).toLowerCase() === String(v.studentId).toLowerCase();
  const sNameMatch = normalizeScoreStrHelper(l.studentName) && normalizeScoreStrHelper(l.studentName) === normalizeScoreStrHelper(v.studentName);
  const dMatch = Boolean(v.date && l.date && String(l.date).trim() === String(v.date).trim());
  if ((sIdMatch || sNameMatch) && dMatch) {
    if (vId.startsWith('vio-att-')) {
      const isVioAfternoon = vId.includes('afternoon') || String(v.content || '').includes('Chiều');
      const isLogAfternoon = String(l.title || '').includes('Chiều');
      if (isVioAfternoon === isLogAfternoon && (l.category === 'attendance' || String(l.title || '').includes('Điểm danh'))) {
        return true;
      }
    }
    if (l.type === 'penalty' || l.category === 'discipline') {
      const lT = normalizeScoreStrHelper(l.title).replace(/^\[.*?\]\s*/, '').replace(/^vi pham\s*:\s*/, '').trim();
      const vC = normalizeScoreStrHelper(v.content);
      const vT = normalizeScoreStrHelper(v.type);
      const fullExpected = normalizeScoreStrHelper(`${v.type || ''} - ${v.content || ''}`);
      if (fullExpected.length >= 4 && lT === fullExpected) return true;
      if (vC.length >= 4 && lT === vC) return true;
      if (vT.length >= 4 && vC.length >= 4 && lT.includes(vT) && lT.includes(vC)) return true;
    }
  }
  return false;
}

function isLogMatchingAchievementHelper(l: CompetitionLog, a: Partial<Achievement>): boolean {
  if (!l || !a) return false;
  const aId = String(a.id || '').trim();
  const lRepId = String(l.reportId || '').trim();
  const lId = String(l.id || '').trim();

  if (aId && (lRepId === aId || lId === `log-ach-${aId}`)) return true;

  // Negative ID guards: never cross-match a log belonging to a different report!
  if (lRepId && aId && lRepId !== aId) return false;
  if (lId.startsWith('log-ach-') && aId && lId !== `log-ach-${aId}`) return false;
  if (lId.startsWith('log-vio-')) return false;

  // Never fuzzily match standalone GVCN direct score logs against achievements
  if (isStandaloneManualLogHelper(l)) return false;

  const sIdMatch = l.studentId && a.studentId && String(l.studentId).toLowerCase() === String(a.studentId).toLowerCase();
  const sNameMatch = normalizeScoreStrHelper(l.studentName) && normalizeScoreStrHelper(l.studentName) === normalizeScoreStrHelper(a.studentName);
  const dMatch = Boolean(a.date && l.date && String(l.date).trim() === String(a.date).trim());
  if ((sIdMatch || sNameMatch) && dMatch && (l.type === 'bonus' || l.category === 'achievement' || l.category === 'activities')) {
    const lT = normalizeScoreStrHelper(l.title).replace(/^\[.*?\]\s*/, '').replace(/^(khen thuong|thanh tich)\s*:\s*/, '').trim();
    const aT = normalizeScoreStrHelper(a.title);
    if (aT.length >= 4 && lT.length >= 4 && lT === aT) return true;
  }
  return false;
}

export const parseAttendanceTimestamp = (dateStr?: string): number => {
  if (!dateStr) return 0;
  const t = new Date(dateStr).getTime();
  if (!isNaN(t) && t > 0) return t;
  const clean = String(dateStr).replace(' ', 'T');
  const t2 = new Date(clean).getTime();
  return !isNaN(t2) ? t2 : 0;
};

export const StorageService = {
  // Reset all data to factory demo state
  resetToDemo(): void {
    setItem(STORAGE_KEYS.SCHOOL, INITIAL_SCHOOL);
    setItem(STORAGE_KEYS.CLASS, INITIAL_CLASS);
    setItem(STORAGE_KEYS.ALL_CLASSES, INITIAL_ALL_CLASSES);
    setItem(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
    setItem(STORAGE_KEYS.RULES, INITIAL_COMPETITION_RULES);
    setItem(STORAGE_KEYS.ATTENDANCE, INITIAL_ATTENDANCE_RECORDS);
    setItem(STORAGE_KEYS.COMPETITION_LOGS, INITIAL_COMPETITION_LOGS);
    setItem(STORAGE_KEYS.VIOLATIONS, INITIAL_VIOLATIONS);
    setItem(STORAGE_KEYS.ACHIEVEMENTS, INITIAL_ACHIEVEMENTS);
    setItem(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    setItem(STORAGE_KEYS.ASSIGNMENTS, INITIAL_ASSIGNMENTS);
    setItem(STORAGE_KEYS.CONFIG, INITIAL_RULE_CONFIG);
    setItem(STORAGE_KEYS.ACCOUNTS, generateInitialAccounts());
    setItem(STORAGE_KEYS.OFFICER_APPOINTMENTS, INITIAL_OFFICER_APPOINTMENTS);
    setItem(STORAGE_KEYS.TEACHERS, generateInitialTeachers());
    
    const initialAudit: AuditLog[] = [
      {
        id: 'audit-01',
        action: 'Khởi tạo hệ thống',
        details: 'Nạp dữ liệu mẫu Lớp 11A2 & Khối 10, 11, 12 - THPT Quốc Thái',
        userId: 'gvcn-01',
        userName: 'Võ Văn Triết',
        role: 'GVCN',
        timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
      }
    ];
    setItem(STORAGE_KEYS.AUDIT_LOGS, initialAudit);
  },

  /**
   * Đặt lại toàn bộ điểm cộng, điểm trừ, thành tích, vi phạm và nhật ký thi đua
   * Thiết lập tất cả học sinh về 100 điểm ban đầu theo đúng yêu cầu GVCN Thầy Võ Văn Triết.
   */
  async resetScoringData(): Promise<void> {
    setItem(STORAGE_KEYS.VIOLATIONS, []);
    setItem(STORAGE_KEYS.ACHIEVEMENTS, []);
    setItem(STORAGE_KEYS.COMPETITION_LOGS, []);

    // Đưa toàn bộ học sinh về 100 điểm gốc theo QĐ 88
    const students = this.getStudents();
    const updatedStudents = students.map((st) => ({
      ...st,
      totalScore: 100,
      weeklyScore: 100,
      monthlyScore: 100,
      conduct: 'Tốt' as const,
      conductAssessment: 'Đạt chuẩn rèn luyện',
      evaluationRating: 'Tốt' as const,
    }));
    setItem(STORAGE_KEYS.STUDENTS, updatedStudents);

    // Xóa bộ nhớ đệm báo cáo tuần để tính toán lại từ đầu
    try {
      localStorage.removeItem('thpt_weekly_reports_state_37w_v7_sept07');
    } catch {}

    this.addAuditLog(
      'Làm mới dữ liệu thi đua',
      'GVCN Võ Văn Triết đã làm mới toàn bộ điểm cộng, điểm trừ và thiết lập 100 điểm ban đầu cho toàn bộ học sinh.'
    );

    try {
      await fetch('/api/sync/reset-scoring', { method: 'POST' });
    } catch {}

    this.scheduleCloudSync(0);
  },

  /**
   * Tự động kiểm tra và làm mới dữ liệu thi đua ban đầu nếu chưa chạy bản cập nhật
   */
  checkAndApplyCleanScoringMigration(): void {
    if (typeof window === 'undefined') return;
    const MIGRATION_KEY = 'std_clean_scoring_qd88_v1';
    try {
      if (localStorage.getItem(MIGRATION_KEY) !== 'done') {
        localStorage.setItem(MIGRATION_KEY, 'done');
      }
    } catch (e) {
      console.warn('Scoring migration check error:', e);
    }
  },

  // Cloud Auto-Sync Scheduler (debounced >= 1.5s to coalesce rapid edits and protect Firestore quota)
  scheduleCloudSync(delayMs = 1500): void {
    if (typeof window === 'undefined') return;
    hasDirtyLocalChanges = true;
    const meta = this.getSyncMeta();
    const hasPersistentServerBackend =
      meta.persistent === true &&
      (meta.storage === 'redis' ||
        meta.storage === 'vercel-blob' ||
        meta.storage === 'firebase-rtdb' ||
        meta.storage === 'disk');
    // Only skip auto-sync during Firebase quota cooldown when there is NO persistent server backend (e.g. vercel-tmp)
    if (FirebaseSyncService.isQuotaCoolingDown() && !hasPersistentServerBackend) {
      return;
    }
    if (cloudAutoSyncTimer) {
      clearTimeout(cloudAutoSyncTimer);
    }
    this.saveSyncMeta({ ...meta, status: 'syncing' });
    window.dispatchEvent(new Event('so_thi_dua_cloud_syncing'));
    const effectiveDelay = delayMs === 0 ? 50 : Math.max(1500, delayMs);
    cloudAutoSyncTimer = setTimeout(() => {
      cloudAutoSyncTimer = null;
      this.pushToCloudServer().catch(() => {});
    }, effectiveDelay);
  },

  hasPendingLocalChanges(): boolean {
    return Boolean(hasDirtyLocalChanges || cloudAutoSyncTimer || isPushingToCloud);
  },

  // Student Deletions Tombstone Tracking
  getDeletedStudentIds(): string[] {
    return getItem<string[]>(STORAGE_KEYS.DELETED_STUDENT_IDS, []);
  },

  addDeletedStudentId(id: string): void {
    if (!id) return;
    const cleanId = String(id).trim();
    if (!cleanId) return;
    const current = this.getDeletedStudentIds();
    const cleanLower = cleanId.toLowerCase();
    const hasMatch = current.some((item) => String(item).trim().toLowerCase() === cleanLower);
    if (!hasMatch) {
      const updated = [...current, cleanId];
      setItem(STORAGE_KEYS.DELETED_STUDENT_IDS, updated);
    }
  },

  removeDeletedStudentIds(ids: string[]): void {
    if (!ids || ids.length === 0) return;
    const removeSet = new Set(ids.map((id) => String(id).trim().toLowerCase()));
    const current = this.getDeletedStudentIds();
    const updated = current.filter((id) => !removeSet.has(String(id).trim().toLowerCase()));
    setItem(STORAGE_KEYS.DELETED_STUDENT_IDS, updated);
  },

  // Assignment Deletions Tombstone Tracking
  getDeletedAssignmentIds(): string[] {
    return getItem<string[]>(STORAGE_KEYS.DELETED_ASSIGNMENT_IDS, []);
  },

  addDeletedAssignmentId(id: string): void {
    if (!id) return;
    const cleanId = String(id).trim();
    if (!cleanId) return;
    const current = this.getDeletedAssignmentIds();
    const cleanLower = cleanId.toLowerCase();
    const hasMatch = current.some((item) => String(item).trim().toLowerCase() === cleanLower);
    if (!hasMatch) {
      const updated = [...current, cleanId];
      setItem(STORAGE_KEYS.DELETED_ASSIGNMENT_IDS, updated);
    }
  },

  removeDeletedAssignmentIds(ids: string[]): void {
    if (!ids || ids.length === 0) return;
    const removeSet = new Set(ids.map((id) => String(id).trim().toLowerCase()));
    const current = this.getDeletedAssignmentIds();
    const updated = current.filter((id) => !removeSet.has(String(id).trim().toLowerCase()));
    setItem(STORAGE_KEYS.DELETED_ASSIGNMENT_IDS, updated);
  },

  // Violation Deletions Tombstone Tracking
  getDeletedViolationIds(): string[] {
    return getItem<string[]>(STORAGE_KEYS.DELETED_VIOLATION_IDS, []);
  },

  addDeletedViolationId(id: string): void {
    if (!id) return;
    const cleanId = String(id).trim();
    if (!cleanId) return;
    const current = this.getDeletedViolationIds();
    const cleanLower = cleanId.toLowerCase();
    const hasMatch = current.some((item) => String(item).trim().toLowerCase() === cleanLower);
    if (!hasMatch) {
      const updated = [...current, cleanId];
      setItem(STORAGE_KEYS.DELETED_VIOLATION_IDS, updated);
    }
  },

  removeDeletedViolationIds(ids: string[]): void {
    if (!ids || ids.length === 0) return;
    const removeSet = new Set(ids.map((id) => String(id).trim().toLowerCase()));
    const current = this.getDeletedViolationIds();
    const updated = current.filter((id) => !removeSet.has(String(id).trim().toLowerCase()));
    setItem(STORAGE_KEYS.DELETED_VIOLATION_IDS, updated);
  },

  // Achievement Deletions Tombstone Tracking
  getDeletedAchievementIds(): string[] {
    return getItem<string[]>(STORAGE_KEYS.DELETED_ACHIEVEMENT_IDS, []);
  },

  addDeletedAchievementId(id: string): void {
    if (!id) return;
    const cleanId = String(id).trim();
    if (!cleanId) return;
    const current = this.getDeletedAchievementIds();
    const cleanLower = cleanId.toLowerCase();
    const hasMatch = current.some((item) => String(item).trim().toLowerCase() === cleanLower);
    if (!hasMatch) {
      const updated = [...current, cleanId];
      setItem(STORAGE_KEYS.DELETED_ACHIEVEMENT_IDS, updated);
    }
  },

  removeDeletedAchievementIds(ids: string[]): void {
    if (!ids || ids.length === 0) return;
    const removeSet = new Set(ids.map((id) => String(id).trim().toLowerCase()));
    const current = this.getDeletedAchievementIds();
    const updated = current.filter((id) => !removeSet.has(String(id).trim().toLowerCase()));
    setItem(STORAGE_KEYS.DELETED_ACHIEVEMENT_IDS, updated);
  },

  // Competition Log Deletions Tombstone Tracking
  getDeletedCompetitionLogIds(): string[] {
    return getItem<string[]>(STORAGE_KEYS.DELETED_COMPETITION_LOG_IDS, []);
  },

  addDeletedCompetitionLogId(id: string): void {
    if (!id) return;
    const cleanId = String(id).trim();
    if (!cleanId) return;
    const current = this.getDeletedCompetitionLogIds();
    const cleanLower = cleanId.toLowerCase();
    const hasMatch = current.some((item) => String(item).trim().toLowerCase() === cleanLower);
    if (!hasMatch) {
      const updated = [...current, cleanId];
      setItem(STORAGE_KEYS.DELETED_COMPETITION_LOG_IDS, updated);
    }
  },

  removeDeletedCompetitionLogIds(ids: string[]): void {
    if (!ids || ids.length === 0) return;
    const removeSet = new Set(ids.map((id) => String(id).trim().toLowerCase()));
    const current = this.getDeletedCompetitionLogIds();
    const updated = current.filter((id) => !removeSet.has(String(id).trim().toLowerCase()));
    setItem(STORAGE_KEYS.DELETED_COMPETITION_LOG_IDS, updated);
  },

  // Class Deletions Tombstone Tracking
  getDeletedClassIds(): string[] {
    return getItem<string[]>(STORAGE_KEYS.DELETED_CLASS_IDS, []);
  },

  addDeletedClassId(id: string): void {
    if (!id) return;
    const cleanId = String(id).trim();
    if (!cleanId) return;
    // Strictly protect 11A2 from tombstoning
    if (cleanId.toLowerCase() === '11a2' || cleanId.toLowerCase() === 'cls-11a2') return;
    const current = this.getDeletedClassIds();
    const cleanLower = cleanId.toLowerCase();
    const hasMatch = current.some((item) => String(item).trim().toLowerCase() === cleanLower);
    if (!hasMatch) {
      const updated = [...current, cleanId];
      setItem(STORAGE_KEYS.DELETED_CLASS_IDS, updated);
    }
  },

  removeDeletedClassIds(ids: string[]): void {
    if (!ids || ids.length === 0) return;
    const removeSet = new Set(ids.map((id) => String(id).trim().toLowerCase()));
    const current = this.getDeletedClassIds();
    const updated = current.filter((id) => !removeSet.has(String(id).trim().toLowerCase()));
    setItem(STORAGE_KEYS.DELETED_CLASS_IDS, updated);
  },

  // School & Class
  getSchool(): School {
    const school = getItem<School>(STORAGE_KEYS.SCHOOL, INITIAL_SCHOOL);
    if (!school || !school.name) {
      return INITIAL_SCHOOL;
    }
    if (!school.academicYear || school.academicYear === '2024 - 2025') {
      school.academicYear = '2026 - 2027';
      this.saveSchool(school);
    }
    return school;
  },
  saveSchool(school: School): void {
    setItem(STORAGE_KEYS.SCHOOL, school);
    this.scheduleCloudSync();
  },
  getClassInfo(): ClassInfo {
    const classInfo = getItem<ClassInfo>(STORAGE_KEYS.CLASS, INITIAL_CLASS);
    if (!classInfo || !classInfo.id || !classInfo.name) {
      return INITIAL_CLASS;
    }
    if (!classInfo.academicYear || classInfo.academicYear === '2024 - 2025') {
      classInfo.academicYear = '2026 - 2027';
    }
    // Ensure accurate student count and correct GVCN phone for 11A2 and 11A6
    if (classInfo.id === 'cls-11a2' || classInfo.name === '11A2') {
      let changed = false;
      if (!classInfo.teacherPhone || classInfo.teacherPhone === '0918.456.789') {
        classInfo.teacherPhone = '0919566710';
        changed = true;
      }
      const students = this.getStudents().filter(
        (s) => s.classId === 'cls-11a2' || (!s.classId && s.id.startsWith('hs-'))
      );
      if (students.length > 0 && classInfo.totalStudents !== students.length) {
        classInfo.totalStudents = students.length;
        changed = true;
      }
      if (changed) {
        setItem(STORAGE_KEYS.CLASS, classInfo);
      }
    } else if (classInfo.id === 'cls-1789451549281' || classInfo.name === '11A6') {
      const students = this.getStudents().filter(
        (s) => s.classId === 'cls-1789451549281'
      );
      if (students.length > 0 && classInfo.totalStudents !== students.length) {
        classInfo.totalStudents = students.length;
        setItem(STORAGE_KEYS.CLASS, classInfo);
      }
    }
    return classInfo;
  },

  /**
   * Centralized master synchronizer for teacher & class contact info.
   * Ensures phone numbers, emails, room, and names are 100% consistent across:
   * 1. allClasses (STORAGE_KEYS.ALL_CLASSES)
   * 2. classInfo (active class - STORAGE_KEYS.CLASS)
   * 3. teachers (STORAGE_KEYS.TEACHERS)
   * 4. accounts (GVCN login credentials - STORAGE_KEYS.ACCOUNTS)
   * 5. authSession (logged in user - STORAGE_KEYS.AUTH_SESSION)
   * 6. officerAppointments (appointedBy)
   */
  syncTeacherContactEverywhere(options: {
    teacherId?: string;
    classId?: string;
    className?: string;
    classCode?: string;
    teacherName?: string;
    phoneNumber?: string;
    email?: string;
    room?: string;
    slogan?: string;
    subject?: string;
    gender?: 'Nam' | 'Nữ';
  }): void {
    const cleanName = options.teacherName ? options.teacherName.trim() : undefined;
    const cleanPhone = options.phoneNumber !== undefined ? options.phoneNumber.trim() : undefined;
    const cleanEmail = options.email !== undefined ? options.email.trim() : undefined;
    const cleanRoom = options.room !== undefined ? options.room.trim() : undefined;
    const cleanSlogan = options.slogan !== undefined ? options.slogan.trim() : undefined;
    const currentClass = this.getClassInfo();
    const targetClassId = options.classId?.trim() || currentClass.id;
    const targetClassName = options.className?.trim() || currentClass.name;
    const targetClassCode = options.classCode?.trim() || currentClass.classCode;
    const targetTeacherId = options.teacherId?.trim();
    const nowIso = new Date().toISOString();

    // 1. Synchronize in allClasses
    const classes = this.getAllClasses();
    let classesChanged = false;
    const updatedClasses = classes.map((c) => {
      const isMatch =
        (targetClassId && c.id === targetClassId) ||
        (targetClassName && c.name.toLowerCase() === targetClassName.toLowerCase()) ||
        (targetClassCode && c.classCode && c.classCode.toLowerCase() === targetClassCode.toLowerCase()) ||
        (cleanName && c.homeroomTeacher && c.homeroomTeacher.toLowerCase().trim() === cleanName.toLowerCase());

      if (isMatch) {
        classesChanged = true;
        return {
          ...c,
          homeroomTeacher: cleanName || c.homeroomTeacher,
          teacherPhone: cleanPhone !== undefined ? cleanPhone : c.teacherPhone,
          teacherEmail: cleanEmail !== undefined ? cleanEmail : c.teacherEmail,
          room: cleanRoom !== undefined && cleanRoom !== '' ? cleanRoom : c.room,
          slogan: cleanSlogan !== undefined && cleanSlogan !== '' ? cleanSlogan : c.slogan,
          teacherUpdatedAt: nowIso,
          updatedAt: nowIso,
        };
      }
      return c;
    });

    if (classesChanged) {
      setItem(STORAGE_KEYS.ALL_CLASSES, updatedClasses);
    }

    // 2. Synchronize active classInfo
    const isCurrentClassMatch =
      (targetClassId && currentClass.id === targetClassId) ||
      (targetClassName && currentClass.name.toLowerCase() === targetClassName.toLowerCase()) ||
      (targetClassCode && currentClass.classCode && currentClass.classCode.toLowerCase() === targetClassCode.toLowerCase()) ||
      (cleanName && currentClass.homeroomTeacher && currentClass.homeroomTeacher.toLowerCase().trim() === cleanName.toLowerCase()) ||
      (!targetClassId && !targetClassName);

    if (isCurrentClassMatch) {
      const updatedCurrentClass: ClassInfo = {
        ...currentClass,
        homeroomTeacher: cleanName || currentClass.homeroomTeacher,
        teacherPhone: cleanPhone !== undefined ? cleanPhone : currentClass.teacherPhone,
        teacherEmail: cleanEmail !== undefined ? cleanEmail : currentClass.teacherEmail,
        room: cleanRoom !== undefined && cleanRoom !== '' ? cleanRoom : currentClass.room,
        slogan: cleanSlogan !== undefined && cleanSlogan !== '' ? cleanSlogan : currentClass.slogan,
        teacherUpdatedAt: nowIso,
        updatedAt: nowIso,
      };
      setItem(STORAGE_KEYS.CLASS, updatedCurrentClass);
    }

    // Resolve best class and teacher descriptors
    const matchedClass = updatedClasses.find(
      (c) =>
        (targetClassId && c.id === targetClassId) ||
        (targetClassName && c.name.toLowerCase() === targetClassName.toLowerCase()) ||
        (cleanName && c.homeroomTeacher && c.homeroomTeacher.toLowerCase().trim() === cleanName.toLowerCase())
    );
    const resolvedClassName = targetClassName || matchedClass?.name || currentClass.name;
    const resolvedClassId = targetClassId || matchedClass?.id || currentClass.id;
    const resolvedTeacherName = cleanName || matchedClass?.homeroomTeacher || currentClass.homeroomTeacher;
    const resolvedPhone = cleanPhone !== undefined ? cleanPhone : (matchedClass?.teacherPhone || currentClass.teacherPhone);
    const resolvedEmail = cleanEmail !== undefined ? cleanEmail : (matchedClass?.teacherEmail || currentClass.teacherEmail);

    // 3. Synchronize teachers list
    const teachers = this.getTeachers();
    let teacherMatched = false;
    const updatedTeachers = teachers.map((t) => {
      const isMatch =
        (targetTeacherId && (t.id === targetTeacherId || t.teacherCode === targetTeacherId)) ||
        (resolvedClassId && (t.classId === resolvedClassId || t.assignedClassId === resolvedClassId || t.id === `tch-${resolvedClassId}`)) ||
        (resolvedClassName && (t.className?.toLowerCase() === resolvedClassName.toLowerCase() || t.assignedClassName?.toLowerCase() === resolvedClassName.toLowerCase() || t.id === `gv-${resolvedClassName.toLowerCase().replace(/\s+/g, '')}`)) ||
        (resolvedTeacherName && t.fullName && t.fullName.toLowerCase().trim() === resolvedTeacherName.toLowerCase().trim());

      if (isMatch) {
        teacherMatched = true;
        return {
          ...t,
          fullName: resolvedTeacherName || t.fullName,
          phoneNumber: resolvedPhone !== undefined ? resolvedPhone : t.phoneNumber,
          email: resolvedEmail !== undefined ? resolvedEmail : t.email,
          classId: resolvedClassId || t.classId,
          assignedClassId: resolvedClassId || t.assignedClassId,
          className: resolvedClassName || t.className,
          assignedClassName: resolvedClassName || t.assignedClassName,
          subject: options.subject || t.subject || 'Chủ nhiệm lớp',
          gender: options.gender || t.gender || 'Nam',
        };
      }
      return t;
    });

    if (!teacherMatched && resolvedTeacherName) {
      updatedTeachers.push({
        id: targetTeacherId || (resolvedClassId ? `tch-${resolvedClassId}` : `gv-${Date.now()}`),
        teacherCode: resolvedClassName ? `GV${resolvedClassName.replace(/\s+/g, '')}` : `GV${Date.now()}`,
        fullName: resolvedTeacherName,
        subject: options.subject || 'Chủ nhiệm lớp',
        phoneNumber: resolvedPhone || '',
        email: resolvedEmail || '',
        classId: resolvedClassId,
        assignedClassId: resolvedClassId,
        className: resolvedClassName,
        assignedClassName: resolvedClassName,
        status: 'Đang công tác',
        academicYear: '2026 - 2027',
        appointedAt: new Date().toISOString().substring(0, 10),
        username: resolvedClassName ? `12${resolvedClassName.replace(/\s+/g, '')}` : `gv_${Date.now()}`,
        gender: options.gender || 'Nam',
      });
    }

    // Deduplicate teachers by class and unique name
    const uniqueTeachers: Teacher[] = [];
    const seenTeacherKeys = new Set<string>();
    for (const t of updatedTeachers) {
      const classKey = t.classId || t.assignedClassId || t.className || t.assignedClassName || '';
      const nameKey = (t.fullName || '').toLowerCase().trim();
      const uniqueKey = classKey ? `${classKey.toLowerCase()}_${nameKey}` : (t.id || nameKey);
      if (!seenTeacherKeys.has(uniqueKey)) {
        seenTeacherKeys.add(uniqueKey);
        uniqueTeachers.push(t);
      }
    }
    setItem(STORAGE_KEYS.TEACHERS, uniqueTeachers);

    // 4. Synchronize accounts list (UserAccount for GVCN)
    const accounts = this.getAccounts();
    let accountMatched = false;
    const updatedAccounts = accounts.map((a) => {
      const isMatch =
        a.role === 'GVCN' &&
        ((resolvedClassId && a.classId === resolvedClassId) ||
          (resolvedClassName && a.className?.toLowerCase() === resolvedClassName.toLowerCase()) ||
          (resolvedTeacherName && a.fullName && a.fullName.toLowerCase().trim() === resolvedTeacherName.toLowerCase().trim()) ||
          (targetClassCode && a.username && a.username.toLowerCase() === targetClassCode.toLowerCase()) ||
          (resolvedClassName && (
            a.username.toLowerCase() === `12${resolvedClassName.toLowerCase().replace(/\s+/g, '')}` ||
            a.username.toLowerCase() === `gv_${resolvedClassName.toLowerCase().replace(/\s+/g, '')}` ||
            a.username.toLowerCase() === `gvcn_${resolvedClassName.toLowerCase().replace(/\s+/g, '')}`
          )));

      if (isMatch) {
        accountMatched = true;
        return {
          ...a,
          fullName: resolvedTeacherName || a.fullName,
          phoneNumber: resolvedPhone !== undefined ? resolvedPhone : a.phoneNumber,
          email: resolvedEmail !== undefined ? resolvedEmail : a.email,
          classId: resolvedClassId || a.classId,
          className: resolvedClassName || a.className,
          lastUpdated: new Date().toISOString().substring(0, 10),
        };
      }
      return a;
    });

    if (!accountMatched && resolvedTeacherName && resolvedClassName) {
      updatedAccounts.push({
        id: `acc-gvcn-${resolvedClassId || Date.now()}`,
        username: targetClassCode || `12${resolvedClassName.replace(/\s+/g, '')}`,
        password: 'gvcn' + Math.floor(100 + Math.random() * 900),
        role: 'GVCN',
        fullName: resolvedTeacherName,
        classId: resolvedClassId,
        className: resolvedClassName,
        phoneNumber: resolvedPhone,
        email: resolvedEmail,
        isActive: true,
        lastUpdated: new Date().toISOString().substring(0, 10),
        updatedBy: 'Hệ thống (Đồng bộ)',
      });
    }
    setItem(STORAGE_KEYS.ACCOUNTS, updatedAccounts);

    // 5. Synchronize active session if logged in
    const session = this.getAuthSession();
    const currentUser = session?.currentUser || session?.user;
    if (session && currentUser && currentUser.role === 'GVCN') {
      const isSessionMatch =
        (resolvedClassId && currentUser.classId === resolvedClassId) ||
        (resolvedClassName && currentUser.className?.toLowerCase() === resolvedClassName.toLowerCase()) ||
        (resolvedTeacherName && currentUser.fullName?.toLowerCase().trim() === resolvedTeacherName.toLowerCase().trim()) ||
        !currentUser.classId;

      if (isSessionMatch) {
        const updatedUser: User = {
          ...currentUser,
          fullName: resolvedTeacherName || currentUser.fullName,
          phoneNumber: resolvedPhone !== undefined ? resolvedPhone : currentUser.phoneNumber,
          email: resolvedEmail !== undefined ? resolvedEmail : currentUser.email,
          classId: resolvedClassId || currentUser.classId,
          className: resolvedClassName || currentUser.className,
        };
        this.saveAuthSession({
          ...session,
          currentUser: updatedUser,
          user: updatedUser,
        });
      }
    }

    // 6. Synchronize officer appointments
    if (resolvedTeacherName && resolvedClassId) {
      const appointments = this.getOfficerAppointments();
      let appsChanged = false;
      const updatedApps = appointments.map((a) => {
        if (a.classId === resolvedClassId || (!a.classId && resolvedClassId === 'cls-11a2')) {
          appsChanged = true;
          return {
            ...a,
            appointedBy: `${resolvedTeacherName} (GVCN)`,
          };
        }
        return a;
      });
      if (appsChanged) {
        setItem(STORAGE_KEYS.OFFICER_APPOINTMENTS, updatedApps);
      }
    }

    this.scheduleCloudSync(0);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
    }
  },

  saveClassInfo(classInfo: ClassInfo): void {
    const nowIso = new Date().toISOString();
    const timestampedClass: ClassInfo = {
      ...classInfo,
      teacherUpdatedAt: classInfo.teacherUpdatedAt || nowIso,
      updatedAt: nowIso,
    };
    setItem(STORAGE_KEYS.CLASS, timestampedClass);

    // 1. Synchronize into allClasses list
    const classes = getItem<ClassInfo[]>(STORAGE_KEYS.ALL_CLASSES, INITIAL_ALL_CLASSES);
    if (Array.isArray(classes)) {
      const idx = classes.findIndex((c) => c.id === timestampedClass.id || c.name === timestampedClass.name);
      if (idx >= 0) {
        classes[idx] = { ...classes[idx], ...timestampedClass };
        setItem(STORAGE_KEYS.ALL_CLASSES, classes);
      }
    }

    // 2. Universal master synchronizer for GVCN contacts everywhere
    if (classInfo.homeroomTeacher || classInfo.teacherPhone) {
      this.syncTeacherContactEverywhere({
        classId: classInfo.id,
        className: classInfo.name,
        classCode: classInfo.classCode,
        teacherName: classInfo.homeroomTeacher,
        phoneNumber: classInfo.teacherPhone,
        email: classInfo.teacherEmail,
        room: classInfo.room,
        slogan: classInfo.slogan,
      });
    }

    this.addAuditLog(
      'Cập nhật thông tin GVCN & Lớp',
      `GVCN ${classInfo.homeroomTeacher} đã cập nhật thông tin lớp ${classInfo.name} (SĐT: ${classInfo.teacherPhone || 'Chưa cập nhật'})`
    );

    this.scheduleCloudSync(0);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
    }
  },

  // All Classes in School (BGH & System Administration)
  getAllClasses(): ClassInfo[] {
    const rawClasses = getItem<ClassInfo[]>(STORAGE_KEYS.ALL_CLASSES, INITIAL_ALL_CLASSES);
    const classes = Array.isArray(rawClasses) ? rawClasses : INITIAL_ALL_CLASSES;
    const deletedIds = new Set(this.getDeletedClassIds().map((id) => String(id).trim().toLowerCase()));
    const activeClasses = classes.filter((c) => {
      const cId = String(c?.id || '').trim().toLowerCase();
      const cName = String(c?.name || '').trim().toLowerCase();
      const cCode = String(c?.classCode || '').trim().toLowerCase();
      return !deletedIds.has(cId) && !deletedIds.has(cName) && (!cCode || !deletedIds.has(cCode));
    });
    if (activeClasses.length === 0) {
      this.saveAllClasses(INITIAL_ALL_CLASSES);
      return INITIAL_ALL_CLASSES;
    }
    // Ensure accurate student count for 11A2 and 11A6 in class list
    const st11A2 = this.getStudents().filter(
      (s) => s.classId === 'cls-11a2' || (!s.classId && s.id.startsWith('hs-'))
    );
    const st11A6 = this.getStudents().filter(
      (s) => s.classId === 'cls-1789451549281'
    );
    let needUpdate = false;
    const fixedClasses = activeClasses.map((c) => {
      if (c.id === 'cls-11a2' || c.name === '11A2') {
        let updatedC = { ...c };
        if (st11A2.length > 0 && updatedC.totalStudents !== st11A2.length) {
          needUpdate = true;
          updatedC.totalStudents = st11A2.length;
        }
        if (!updatedC.teacherPhone || updatedC.teacherPhone === '0918.456.789') {
          needUpdate = true;
          updatedC.teacherPhone = '0919566710';
        }
        return updatedC;
      }
      if ((c.id === 'cls-1789451549281' || c.name === '11A6') && st11A6.length > 0 && c.totalStudents !== st11A6.length) {
        needUpdate = true;
        return { ...c, totalStudents: st11A6.length };
      }
      return c;
    });
    if (needUpdate) {
      setItem(STORAGE_KEYS.ALL_CLASSES, fixedClasses);
      return fixedClasses;
    }
    return fixedClasses;
  },
  saveAllClasses(classes: ClassInfo[]): void {
    setItem(STORAGE_KEYS.ALL_CLASSES, classes);
    this.scheduleCloudSync();
  },
  addClass(classData: Omit<ClassInfo, 'id'>): ClassInfo {
    const classes = this.getAllClasses();
    const newClass: ClassInfo = {
      ...classData,
      id: `cls-${Date.now()}`,
      avgScore: classData.avgScore ?? 180,
      attendanceRate: classData.attendanceRate ?? 95.0,
      status: classData.status ?? 'Khá',
      academicYear: classData.academicYear || '2026 - 2027',
    };
    const updated = [...classes, newClass];
    this.saveAllClasses(updated);

    // Auto-create or link Teacher & UserAccount for this class homeroom teacher with universal synchronization
    if (newClass.homeroomTeacher || newClass.teacherPhone) {
      this.syncTeacherContactEverywhere({
        classId: newClass.id,
        className: newClass.name,
        classCode: newClass.classCode || `12${newClass.name}`,
        teacherName: newClass.homeroomTeacher,
        phoneNumber: newClass.teacherPhone,
        email: newClass.teacherEmail,
        room: newClass.room,
        slogan: newClass.slogan,
      });
    }

    this.addAuditLog('BGH Thêm lớp mới', `BGH đã mở lớp ${newClass.name} (Khối ${newClass.grade}) - GVCN: ${newClass.homeroomTeacher}`);
    this.scheduleCloudSync(1500);
    return newClass;
  },
  updateClass(updatedClass: ClassInfo): void {
    const classes = this.getAllClasses();
    const updated = classes.map((c) => (c.id === updatedClass.id ? updatedClass : c));
    this.saveAllClasses(updated);

    // 1. If the updated class is the currently active class in GVCN/student view, sync it as well
    const currentClass = this.getClassInfo();
    if (currentClass.id === updatedClass.id || currentClass.name === updatedClass.name) {
      this.saveClassInfo({ ...currentClass, ...updatedClass });
    }

    // 2. Master synchronization across Teachers, Accounts, AuthSession, and Appointments
    this.syncTeacherContactEverywhere({
      classId: updatedClass.id,
      className: updatedClass.name,
      classCode: updatedClass.classCode,
      teacherName: updatedClass.homeroomTeacher,
      phoneNumber: updatedClass.teacherPhone,
      email: updatedClass.teacherEmail,
      room: updatedClass.room,
      slogan: updatedClass.slogan,
    });

    this.addAuditLog(
      'BGH Cập nhật lớp',
      `BGH đã cập nhật thông tin lớp ${updatedClass.name} - GVCN: ${updatedClass.homeroomTeacher} (SĐT: ${updatedClass.teacherPhone || 'Chưa có'})`
    );

    // 3. Debounced push to Cloud Server
    this.scheduleCloudSync(1500);
  },
  async deleteClass(classId: string): Promise<{ success: boolean; message: string }> {
    const classes = this.getAllClasses();
    const target = classes.find((c) => c.id === classId || c.name === classId || c.classCode === classId);

    // Safety: Protect 11A2 of Thầy Võ Văn Triết
    if (classId === 'cls-11a2' || target?.name === '11A2' || String(classId).toLowerCase() === '11a2') {
      console.warn('Lớp 11A2 của Thầy Võ Văn Triết là lớp chủ nhiệm cố định, không thể xóa.');
      return { success: false, message: 'Lớp 11A2 là lớp chủ nhiệm cố định của Thầy Võ Văn Triết, được bảo vệ không thể xóa.' };
    }

    const cleanId = String(classId).trim().toLowerCase();
    const targetName = target?.name ? String(target.name).trim() : '';
    const targetId = target?.id ? String(target.id).trim() : cleanId;

    // 1. Add tombstones
    this.addDeletedClassId(cleanId);
    if (target?.id) this.addDeletedClassId(target.id);
    if (target?.name) this.addDeletedClassId(target.name);
    if (target?.classCode) this.addDeletedClassId(target.classCode);

    // 2. Remove from local classes
    const updated = classes.filter((c) => {
      const cId = String(c?.id || '').trim().toLowerCase();
      const cName = String(c?.name || '').trim().toLowerCase();
      if (cId === cleanId) return false;
      if (target?.id && cId === String(target.id).trim().toLowerCase()) return false;
      if (targetName && cName === targetName.toLowerCase()) return false;
      return true;
    });
    setItem(STORAGE_KEYS.ALL_CLASSES, updated);

    // 3. Update current active class if needed
    const currentClass = this.getClassInfo();
    const curId = String(currentClass?.id || '').trim().toLowerCase();
    const curName = String(currentClass?.name || '').trim().toLowerCase();
    if (curId === cleanId || (target?.id && curId === String(target.id).trim().toLowerCase()) || (targetName && curName === targetName.toLowerCase())) {
      const fallback = updated.find((c) => c.id === 'cls-11a2') || updated[0];
      if (fallback) {
        setItem(STORAGE_KEYS.CLASS, fallback);
      }
    }

    // 4. Remove student accounts for deleted class
    const accounts = this.getAccounts();
    const updatedAccounts = accounts.filter((a) => {
      if (a.role === 'ADMIN' || a.role === 'BGH' || a.role === 'BCH') return true;
      if (a.classId === 'cls-11a2' || a.className === '11A2') return true;
      const aClassId = String(a?.classId || '').trim().toLowerCase();
      const aClassName = String(a?.className || '').trim().toLowerCase();
      if (aClassId === cleanId || (target?.id && aClassId === String(target.id).trim().toLowerCase())) return false;
      if (targetName && aClassName === targetName.toLowerCase()) return false;
      return true;
    });
    this.saveAccounts(updatedAccounts);

    // 5. Clean up teachers assigned to this class
    const teachers = this.getTeachers();
    const updatedTeachers = teachers.filter((t) => {
      if (String(t.fullName || '').includes('Triết') || t.assignedClassId === 'cls-11a2') return true;
      const tClassId = String(t?.assignedClassId || t?.classId || '').trim().toLowerCase();
      const tClassName = String(t?.assignedClassName || t?.className || '').trim().toLowerCase();
      if (tClassId === cleanId || (target?.id && tClassId === String(target.id).trim().toLowerCase())) return false;
      if (targetName && tClassName === targetName.toLowerCase()) return false;
      return true;
    });
    this.saveTeachers(updatedTeachers);

    // 6. Clean up students of this class (protecting 11A2)
    const students = this.getStudents();
    const updatedStudents = students.filter((s) => {
      if (s.classId === 'cls-11a2' || (!s.classId && String(s.id).startsWith('hs-'))) return true;
      const sClassId = String(s?.classId || '').trim().toLowerCase();
      if (sClassId === cleanId || (target?.id && sClassId === String(target.id).trim().toLowerCase())) return false;
      return true;
    });
    setItem(STORAGE_KEYS.STUDENTS, updatedStudents);

    // 7. Add Audit Log
    this.addAuditLog('BGH Xóa/Giải thể lớp', `BGH đã xóa vĩnh viễn lớp ${target?.name || classId} khỏi danh sách các khối`);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
    }

    // 8. Fire instant server-side delete API and AWAIT
    try {
      if (typeof window !== 'undefined') {
        const res = await fetch('/api/sync/delete-class', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            classId: targetId,
            className: targetName,
            deletedBy: 'Admin (BGH)',
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (res.ok && data?.success) {
          if (data?.state) {
            this.mergeRemoteStateDirectly(data.state);
          }
          return {
            success: true,
            message: `Đã xóa bỏ hoàn toàn lớp ${targetName || classId} khỏi hệ thống và máy chủ!`,
          };
        } else {
          return {
            success: false,
            message: data?.message || 'Lỗi khi gửi yêu cầu xóa lớp lên máy chủ.',
          };
        }
      }
      return { success: true, message: 'Đã xóa lớp trên thiết bị.' };
    } catch (e: any) {
      console.warn('[delete-class api error]', e);
      return {
        success: false,
        message: 'Lỗi kết nối khi xóa lớp trên máy chủ: ' + (e?.message || 'Không xác định'),
      };
    }
  },
  resetClassesToDemo(): void {
    this.saveAllClasses(INITIAL_ALL_CLASSES);
    this.addAuditLog('BGH Khởi tạo lại danh sách lớp', 'Đã khôi phục danh sách lớp các Khối 10, 11, 12 về mặc định');
  },
  getRuleConfig(): ClassRuleConfig {
    const conf = getItem<ClassRuleConfig>(STORAGE_KEYS.CONFIG, INITIAL_RULE_CONFIG);
    if (conf && conf.allowTeachersEditScores === undefined) {
      conf.allowTeachersEditScores = true;
      conf.scoreEditScope = 'all_gvcn';
    }
    return conf;
  },
  saveRuleConfig(config: ClassRuleConfig): void {
    setItem(STORAGE_KEYS.CONFIG, config);
    this.scheduleCloudSync();
  },
  setTeacherScoreEditPermission(teacherId: string, canEdit: boolean): void {
    const teachers = this.getTeachers();
    const target = teachers.find((t) => t.id === teacherId || t.assignedClassId === teacherId);
    const updated = teachers.map((t) =>
      t.id === teacherId || t.assignedClassId === teacherId ? { ...t, canEditScores: canEdit } : t
    );
    this.saveTeachers(updated);
    this.addAuditLog(
      'Admin phân quyền GVCN',
      `Admin đã ${canEdit ? 'cấp quyền' : 'thu hồi quyền'} chỉnh sửa điểm thi đua cho GVCN ${target?.fullName || teacherId}`
    );

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
      fetch('/api/admin/permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherId,
          canEditScores: canEdit,
          updatedBy: 'Admin (BGH)',
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data?.state) this.mergeRemoteStateDirectly(data.state);
        })
        .catch((e) => console.warn('Admin permissions api error:', e));
    }
  },
  setAllTeachersScoreEditPermission(canEdit: boolean): void {
    const config = this.getRuleConfig();
    this.saveRuleConfig({
      ...config,
      allowTeachersEditScores: canEdit,
      scoreEditScope: canEdit ? 'all_gvcn' : 'locked',
    });
    const teachers = this.getTeachers();
    const updated = teachers.map((t) => ({ ...t, canEditScores: canEdit }));
    this.saveTeachers(updated);
    this.addAuditLog(
      'Admin phân quyền toàn trường',
      `Admin đã ${canEdit ? 'CẤP QUYỀN' : 'TẠM KHÓA'} chỉnh sửa điểm thưởng và điểm trừ cho toàn bộ Giáo viên chủ nhiệm các khối`
    );

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
      fetch('/api/admin/permissions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          allowTeachersEditScores: canEdit,
          scoreEditScope: canEdit ? 'all_gvcn' : 'locked',
          updatedBy: 'Admin (BGH)',
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data?.state) this.mergeRemoteStateDirectly(data.state);
        })
        .catch((e) => console.warn('Admin all permissions api error:', e));
    }
  },

  // Students
  getStudents(): Student[] {
    const rawData = localStorage.getItem(STORAGE_KEYS.STUDENTS);
    // If key does not exist at all in storage (first time app launch), initialize with default roster
    if (rawData === null || rawData === undefined) {
      setItem(STORAGE_KEYS.STUDENTS, INITIAL_STUDENTS);
      return INITIAL_STUDENTS;
    }
    const raw = getItem<Student[]>(STORAGE_KEYS.STUDENTS, []);
    if (!Array.isArray(raw)) {
      return [];
    }
    const deletedIds = new Set(
      this.getDeletedStudentIds().map((id) => String(id).trim().toLowerCase())
    );
    const filtered = raw.filter((s) => {
      const sId = String(s.id || '').trim().toLowerCase();
      const sCode = String(s.studentCode || '').trim().toLowerCase();
      if (deletedIds.has(sId)) return false;
      if (sCode && deletedIds.has(sCode)) return false;
      return true;
    });

    let deduplicated = this.deduplicateStudents(filtered);

    // BẢO VỆ DỮ LIỆU LỚP CHỦ NHIỆM 11A2 (GVCN VÕ VĂN TRIẾT):
    // Nếu lớp 11A2 không có học sinh nào (do bị lọc bởi tombstone cũ hoặc bị xóa ngoài ý muốn),
    // tự động khôi phục 42 học sinh chính thức của lớp 11A2 và dọn dẹp các mã tombstone bị lỗi.
    const st11a2 = deduplicated.filter(
      (s) => s.classId === 'cls-11a2' || (!s.classId && String(s.id).startsWith('hs-'))
    );
    if (st11a2.length === 0) {
      const official11A2 = INITIAL_STUDENTS.filter(
        (s) => s.classId === 'cls-11a2' || (!s.classId && String(s.id).startsWith('hs-'))
      );
      const codesToRestore = official11A2
        .flatMap((s) => [s.id, s.studentCode])
        .filter(Boolean) as string[];
      this.removeDeletedStudentIds(codesToRestore);

      deduplicated = this.deduplicateStudents([...deduplicated, ...official11A2]);
      setItem(STORAGE_KEYS.STUDENTS, deduplicated);
    }

    // BẢO VỆ DỮ LIỆU LỚP 11A6 (GVCN DƯƠNG MINH THÀNH):
    // Đảm bảo 41 học sinh chính thức của lớp 11A6 luôn được ghi nhớ và bảo vệ tuyệt đối
    const st11a6 = deduplicated.filter(
      (s) => s.classId === 'cls-1789451549281'
    );
    if (st11a6.length === 0) {
      const official11A6 = INITIAL_STUDENTS.filter(
        (s) => s.classId === 'cls-1789451549281'
      );
      if (official11A6.length > 0) {
        const codesToRestore11A6 = official11A6
          .flatMap((s) => [s.id, s.studentCode])
          .filter(Boolean) as string[];
        this.removeDeletedStudentIds(codesToRestore11A6);

        deduplicated = this.deduplicateStudents([...deduplicated, ...official11A6]);
        setItem(STORAGE_KEYS.STUDENTS, deduplicated);
      }
    }

    if (deduplicated.length !== raw.length) {
      setItem(STORAGE_KEYS.STUDENTS, deduplicated);
    }
    return deduplicated;
  },

  /**
   * Đảm bảo trên mỗi lớp, những học sinh trùng lặp (trùng mã học sinh hoặc trùng họ tên trong lớp)
   * chỉ được lưu lại 1 học sinh duy nhất, sáp nhập dữ liệu thông minh.
   */
  deduplicateStudents(studentsList: Student[]): Student[] {
    if (!Array.isArray(studentsList) || studentsList.length <= 1) {
      return studentsList || [];
    }

    const normalizeStr = (val: any) => String(val || '').trim().toLowerCase();
    const normalizeName = (val: any) =>
      String(val || '')
        .trim()
        .toLowerCase()
        .replace(/\s+/g, ' ');

    const classBuckets = new Map<string, Student[]>();

    // Nhóm học sinh theo từng lớp
    studentsList.forEach((s) => {
      if (!s) return;
      const classId = s.classId || 'cls-11a2';
      if (!classBuckets.has(classId)) {
        classBuckets.set(classId, []);
      }
      classBuckets.get(classId)!.push(s);
    });

    const finalResult: Student[] = [];
    const remappedIds = new Map<string, string>(); // duplicateId -> survivingId

    classBuckets.forEach((cStudents, classId) => {
      const uniqueInClass: Student[] = [];

      cStudents.forEach((student) => {
        const sId = normalizeStr(student.id);
        const sCode = normalizeStr(student.studentCode);
        const sName = normalizeName(student.fullName);
        const sDob = normalizeStr(student.dob).replace(/[\/\-\.]/g, '');

        // Tìm kiếm bản ghi trùng trong cùng lớp học này
        const matchIdx = uniqueInClass.findIndex((u) => {
          // 1. Trùng ID
          if (sId && normalizeStr(u.id) === sId) return true;

          // 2. Trùng mã học sinh (nếu có)
          const uCode = normalizeStr(u.studentCode);
          if (sCode && uCode && sCode === uCode) return true;

          // 3. Trùng họ và tên trong lớp
          const uName = normalizeName(u.fullName);
          if (sName && uName && sName === uName) {
            const uDob = normalizeStr(u.dob).replace(/[\/\-\.]/g, '');
            if (sDob && uDob) {
              return sDob === uDob;
            }
            // Trong cùng lớp, trùng họ tên, một hoặc cả hai không có ngày sinh => xem là trùng nhau!
            return true;
          }

          return false;
        });

        if (matchIdx >= 0) {
          // Phát hiện học sinh trùng lặp trong lớp: Chỉ lưu 1 học sinh duy nhất và gộp dữ liệu
          const existing = uniqueInClass[matchIdx];

          if (student.id && existing.id && student.id !== existing.id) {
            remappedIds.set(student.id, existing.id);
          }

          const merged: Student = {
            id: existing.id || student.id,
            studentCode: existing.studentCode || student.studentCode,
            fullName: existing.fullName || student.fullName,
            dob: existing.dob || student.dob || '',
            gender: existing.gender || student.gender || 'Nam',
            classId: existing.classId || student.classId || classId,
            group: existing.group && existing.group !== 'Tổ 1' ? existing.group : student.group || existing.group || 'Tổ 1',
            phoneNumber: existing.phoneNumber || student.phoneNumber || '',
            email: existing.email || student.email || '',
            address: existing.address || student.address || '',
            avatar: existing.avatar || student.avatar || '',
            fatherName: existing.fatherName || student.fatherName || '',
            fatherPhone: existing.fatherPhone || student.fatherPhone || '',
            motherName: existing.motherName || student.motherName || '',
            motherPhone: existing.motherPhone || student.motherPhone || '',
            status: existing.status || student.status || 'Đang học',
            officerRole: existing.officerRole || student.officerRole,
            note: existing.note || student.note || '',
            totalScore: Math.max(existing.totalScore ?? 100, student.totalScore ?? 100),
            weeklyScore: Math.max(existing.weeklyScore ?? 0, student.weeklyScore ?? 0),
            monthlyScore: Math.max(existing.monthlyScore ?? 0, student.monthlyScore ?? 0),
          };

          uniqueInClass[matchIdx] = merged;
        } else {
          uniqueInClass.push({ ...student, classId: student.classId || classId });
        }
      });

      finalResult.push(...uniqueInClass);
    });

    // Cập nhật tham chiếu điểm danh, vi phạm, tuyên dương nếu có ID trùng được gộp
    if (remappedIds.size > 0) {
      this.remapDuplicateStudentReferences(remappedIds);
    }

    return finalResult;
  },

  remapDuplicateStudentReferences(remappedIds: Map<string, string>): void {
    try {
      // 1. Điểm danh
      const rawAttendance = getItem<any[]>(STORAGE_KEYS.ATTENDANCE, []);
      if (Array.isArray(rawAttendance) && rawAttendance.length > 0) {
        let changed = false;
        const updatedAtt = rawAttendance.map((a) => {
          if (a && a.studentId && remappedIds.has(a.studentId)) {
            changed = true;
            return { ...a, studentId: remappedIds.get(a.studentId) };
          }
          return a;
        });
        if (changed) {
          setItem(STORAGE_KEYS.ATTENDANCE, updatedAtt);
        }
      }

      // 2. Vi phạm
      const rawViolations = getItem<any[]>(STORAGE_KEYS.VIOLATIONS, []);
      if (Array.isArray(rawViolations) && rawViolations.length > 0) {
        let changed = false;
        const updatedVio = rawViolations.map((v) => {
          if (v && v.studentId && remappedIds.has(v.studentId)) {
            changed = true;
            return { ...v, studentId: remappedIds.get(v.studentId) };
          }
          return v;
        });
        if (changed) {
          setItem(STORAGE_KEYS.VIOLATIONS, updatedVio);
        }
      }

      // 3. Tuyên dương
      const rawAchievements = getItem<any[]>(STORAGE_KEYS.ACHIEVEMENTS, []);
      if (Array.isArray(rawAchievements) && rawAchievements.length > 0) {
        let changed = false;
        const updatedAch = rawAchievements.map((ach) => {
          if (ach && ach.studentId && remappedIds.has(ach.studentId)) {
            changed = true;
            return { ...ach, studentId: remappedIds.get(ach.studentId) };
          }
          return ach;
        });
        if (changed) {
          setItem(STORAGE_KEYS.ACHIEVEMENTS, updatedAch);
        }
      }

      // 4. Tài khoản học sinh: đảm bảo mỗi học sinh chỉ có 1 tài khoản duy nhất
      const rawAccounts = getItem<any[]>(STORAGE_KEYS.ACCOUNTS, []);
      if (Array.isArray(rawAccounts) && rawAccounts.length > 0) {
        const seenUsernames = new Set<string>();
        const seenStudentIds = new Set<string>();
        const cleanAccounts = rawAccounts.filter((acc) => {
          if (acc.role !== 'HOCSINH' && acc.role !== 'CANBOLOP') return true;
          if (acc.studentId && remappedIds.has(acc.studentId)) {
            acc.studentId = remappedIds.get(acc.studentId);
          }
          const uName = String(acc.username || '').toLowerCase();
          const sId = String(acc.studentId || '').toLowerCase();
          if (uName && seenUsernames.has(uName)) return false;
          if (sId && seenStudentIds.has(sId)) return false;
          if (uName) seenUsernames.add(uName);
          if (sId) seenStudentIds.add(sId);
          return true;
        });
        if (cleanAccounts.length !== rawAccounts.length) {
          setItem(STORAGE_KEYS.ACCOUNTS, cleanAccounts);
        }
      }
    } catch (e) {
      console.warn('Error in remapDuplicateStudentReferences:', e);
    }
  },

  deduplicateClass(classId: string = 'cls-11a2'): Student[] {
    const allStudents = this.getStudents();
    const targetClassId = classId || 'cls-11a2';
    const otherStudents = allStudents.filter(
      (s) => s.classId !== targetClassId && (s.classId || targetClassId !== 'cls-11a2')
    );
    const thisClassStudents = allStudents.filter(
      (s) => s.classId === targetClassId || (!s.classId && targetClassId === 'cls-11a2')
    );

    const deduplicatedThisClass = this.deduplicateStudents(thisClassStudents);
    const combined = [...otherStudents, ...deduplicatedThisClass];
    this.saveStudents(combined);

    // Cập nhật sĩ số lớp
    const currentClass = this.getClassInfo();
    if (currentClass.id === targetClassId) {
      currentClass.totalStudents = deduplicatedThisClass.length;
      this.saveClassInfo(currentClass);
    }
    const allClasses = this.getAllClasses().map((c) =>
      c.id === targetClassId ? { ...c, totalStudents: deduplicatedThisClass.length } : c
    );
    this.saveAllClasses(allClasses);

    return deduplicatedThisClass;
  },

  saveStudents(students: Student[]): void {
    const deduplicated = this.deduplicateStudents(students);
    setItem(STORAGE_KEYS.STUDENTS, deduplicated);
    this.scheduleCloudSync();
  },
  restoreDefaultRoster(targetClassId: string = 'cls-11a2'): Student[] {
    const isTarget11A6 = targetClassId === 'cls-1789451549281' || targetClassId === '11A6';
    const effectiveClassId = isTarget11A6 ? 'cls-1789451549281' : targetClassId;
    const matchedClass = this.getAllClasses().find((c) => c.id === effectiveClassId) || { name: isTarget11A6 ? '11A6' : '11A2' };
    const studentsToRestore = INITIAL_STUDENTS.filter(
      (s) => s.classId === effectiveClassId || (!s.classId && effectiveClassId === 'cls-11a2')
    );
    // Clear tombstones for these students
    const codesAndIds = studentsToRestore.flatMap((s) => [s.id, s.studentCode]);
    this.removeDeletedStudentIds(codesAndIds);

    const currentStudents = this.getStudents().filter(
      (s) => s.classId !== effectiveClassId && (s.classId || effectiveClassId !== 'cls-11a2')
    );
    const updated = [...currentStudents, ...studentsToRestore];
    this.saveStudents(updated);

    // Ensure student accounts exist
    const accounts = this.getAccounts();
    const existingUsernames = new Set(accounts.map((a) => a.username?.toLowerCase()));
    const newAccounts: UserAccount[] = [];
    studentsToRestore.forEach((s) => {
      if (!existingUsernames.has(s.studentCode.toLowerCase())) {
        const isOfficer = !!s.officerRole;
        newAccounts.push({
          id: `acc-hs-${s.id}`,
          username: s.studentCode,
          password: s.studentCode,
          role: isOfficer ? 'CANBOLOP' : 'HOCSINH',
          officerRole: s.officerRole,
          fullName: s.fullName,
          classId: effectiveClassId,
          className: matchedClass.name,
          studentId: s.id,
          studentCode: s.studentCode,
          phoneNumber: s.phoneNumber || '',
          email: s.email || '',
          isActive: true,
          lastUpdated: new Date().toISOString().split('T')[0],
          updatedBy: 'Khôi phục danh sách',
        });
      }
    });
    if (newAccounts.length > 0) {
      this.saveAccounts([...accounts, ...newAccounts]);
    }

    this.scheduleCloudSync();
    return updated;
  },
  addStudents(
    studentsList: Omit<Student, 'id' | 'totalScore' | 'weeklyScore' | 'monthlyScore'>[],
    passwordOption?: {
      type: 'custom' | 'studentCode' | 'dob' | 'random' | 'default';
      customPassword?: string;
    },
    mode: 'replace' | 'append' = 'replace'
  ): Student[] {
    const existingStudents = this.getStudents();
    const currentClass = this.getClassInfo();
    const accounts = this.getAccounts();
    const allClasses = this.getAllClasses();

    // 1. Clear any tombstones (deletedStudentIds) for these student codes & IDs so they are NEVER filtered out
    const studentCodesToRestore = studentsList
      .flatMap((s) => [s.studentCode, (s as any).id])
      .filter(Boolean);
    this.removeDeletedStudentIds(studentCodesToRestore);

    const targetClassIds = Array.from(
      new Set(studentsList.map((s) => s.classId || currentClass.id))
    );

    let baseStudents: Student[] = [];
    if (mode === 'replace') {
      // Keep students that do NOT belong to the target classes being replaced
      baseStudents = existingStudents.filter(
        (s) => !targetClassIds.includes(s.classId || 'cls-11a2')
      );
    } else {
      baseStudents = [...existingStudents];
    }

    const createdStudents: Student[] = [];
    const finalStudentsList = [...baseStudents];

    studentsList.forEach((st, idx) => {
      const targetClassId = st.classId || currentClass.id;
      const matchedClass = allClasses.find((c) => c.id === targetClassId) || currentClass;

      const normCode = (st.studentCode || '').trim().toLowerCase();
      const normN = (st.fullName || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const normD = (st.dob || '').trim().replace(/[\/\-\.]/g, '');

      let newStudent: Student;

      // Tìm kiếm học sinh trùng nhau trong cùng lớp (trùng mã học sinh hoặc trùng họ tên)
      const existingIdx = finalStudentsList.findIndex((s) => {
        const sClass = s.classId || 'cls-11a2';
        const tClass = targetClassId || 'cls-11a2';
        if (sClass !== tClass) return false;

        const sCode = (s.studentCode || '').trim().toLowerCase();
        const sName = (s.fullName || '').trim().toLowerCase().replace(/\s+/g, ' ');

        // 1. Trùng mã học sinh
        if (sCode && normCode && sCode === normCode) {
          // Nếu trùng mã nhưng họ tên hoàn toàn khác biệt => không gộp nhầm nếu là mã tự sinh
          if (sName && normN && sName !== normN) {
            return false;
          }
          return true;
        }

        // 2. Cùng lớp, trùng họ tên
        if (sName && normN && sName === normN) {
          const sDob = (s.dob || '').trim().replace(/[\/\-\.]/g, '');
          // Nếu cả 2 đều có ngày sinh và khác nhau => 2 học sinh cùng tên khác ngày sinh
          if (sDob && normD && sDob !== normD) {
            return false;
          }
          return true; // Cùng lớp, cùng họ tên (và cùng hoặc không khai báo ngày sinh) => trùng học sinh
        }
        return false;
      });

      if (existingIdx >= 0) {
        // Đã có học sinh này trên lớp: Cập nhật thông tin, chỉ lưu 1 học sinh duy nhất
        newStudent = {
          ...finalStudentsList[existingIdx],
          ...st,
          id: finalStudentsList[existingIdx].id,
          classId: targetClassId,
        };
        finalStudentsList[existingIdx] = newStudent;
        createdStudents.push(newStudent);
      } else {
        // Đảm bảo studentCode không bị trùng lặp với học sinh khác có tên khác trong danh sách
        let finalCode = st.studentCode;
        const codeConflict = finalStudentsList.some(
          (s) => (s.studentCode || '').trim().toLowerCase() === normCode
        );
        if (codeConflict) {
          finalCode = `${st.studentCode}_${idx + 1}`;
        }

        newStudent = {
          ...st,
          studentCode: finalCode,
          id: `hs-${Date.now()}-${idx}-${Math.floor(Math.random() * 1000)}`,
          classId: targetClassId,
          totalScore: 100,
          weeklyScore: 0,
          monthlyScore: 0,
        };
        finalStudentsList.push(newStudent);
        createdStudents.push(newStudent);
      }

      // Determine password based on chosen option
      let studentPassword = '123456';
      if (passwordOption?.type === 'custom' && passwordOption.customPassword?.trim()) {
        studentPassword = passwordOption.customPassword.trim();
      } else if (passwordOption?.type === 'studentCode') {
        studentPassword = newStudent.studentCode;
      } else if (passwordOption?.type === 'dob') {
        studentPassword = (newStudent.dob || '123456').replace(/[\/\-\s]/g, '') || '123456';
      } else if (passwordOption?.type === 'random') {
        studentPassword = Math.floor(100000 + Math.random() * 900000).toString();
      }

      const isOfficer =
        newStudent.note?.toLowerCase().includes('lớp trưởng') ||
        newStudent.note?.toLowerCase().includes('lớp phó') ||
        newStudent.note?.toLowerCase().includes('tổ trưởng');

      const existingAccIndex = accounts.findIndex(
        (a) =>
          a.studentId === newStudent.id ||
          (a.username && a.username.toUpperCase() === newStudent.studentCode.toUpperCase())
      );

      if (existingAccIndex >= 0) {
        accounts[existingAccIndex].studentId = newStudent.id;
        accounts[existingAccIndex].fullName = newStudent.fullName;
        accounts[existingAccIndex].password = studentPassword;
        accounts[existingAccIndex].classId = targetClassId;
        accounts[existingAccIndex].className = matchedClass.name;
        accounts[existingAccIndex].role = isOfficer ? 'CANBOLOP' : 'HOCSINH';
        accounts[existingAccIndex].lastUpdated = new Date().toISOString().substring(0, 10);
      } else {
        accounts.push({
          id: `acc-hs-${newStudent.id}`,
          username: newStudent.studentCode,
          password: studentPassword,
          fullName: newStudent.fullName,
          role: isOfficer ? 'CANBOLOP' : 'HOCSINH',
          studentId: newStudent.id,
          studentCode: newStudent.studentCode,
          classId: targetClassId,
          className: matchedClass.name,
          phoneNumber: newStudent.phoneNumber || newStudent.fatherPhone || newStudent.motherPhone,
          lastUpdated: new Date().toISOString().substring(0, 10),
          updatedBy: matchedClass.homeroomTeacher || 'GVCN',
        });
      }
    });

    // 2. Save students and accounts locally
    this.saveStudents(finalStudentsList);
    this.saveAccounts(accounts);

    // 3. Update total counts (sĩ số) for all classes and persist
    let updatedAllClasses = [...allClasses];
    targetClassIds.forEach((cId) => {
      const classCount = finalStudentsList.filter(
        (s) => s.classId === cId || (!s.classId && cId === 'cls-11a2')
      ).length;
      updatedAllClasses = updatedAllClasses.map((c) =>
        c.id === cId ? { ...c, totalStudents: classCount } : c
      );
      if (currentClass.id === cId) {
        currentClass.totalStudents = classCount;
        this.saveClassInfo(currentClass);
      }
    });
    this.saveAllClasses(updatedAllClasses);

    // 4. Audit Log
    const targetNames = targetClassIds
      .map((id) => allClasses.find((c) => c.id === id)?.name || id)
      .join(', ');
    this.addAuditLog(
      'Import học sinh',
      `Đã ${mode === 'replace' ? 'thay thế' : 'nhập bổ sung'} và lưu ${createdStudents.length} học sinh lớp ${targetNames}. Sĩ số lớp được tự động cập nhật và lưu trữ.`
    );

    // 5. Debounced push to Cloud Server
    this.scheduleCloudSync(1500);

    return createdStudents;
  },
  addStudent(student: Omit<Student, 'id' | 'totalScore' | 'weeklyScore' | 'monthlyScore'>): Student {
    const students = this.getStudents();
    const currentClass = this.getClassInfo();
    const targetClassId = student.classId || currentClass.id;
    const allClasses = this.getAllClasses();
    const matchedClass = allClasses.find((c) => c.id === targetClassId) || currentClass;

    if (student.studentCode) {
      this.removeDeletedStudentIds([student.studentCode]);
    }

    const normCode = (student.studentCode || '').trim().toLowerCase();
    const normName = (student.fullName || '').trim().toLowerCase().replace(/\s+/g, ' ');
    const normDob = (student.dob || '').trim().replace(/[\/\-\.]/g, '');

    // Kiểm tra học sinh đã tồn tại trong lớp (trùng mã học sinh hoặc trùng họ tên)
    const existingIndex = students.findIndex((s) => {
      const sClass = s.classId || 'cls-11a2';
      const tClass = targetClassId || 'cls-11a2';
      if (sClass !== tClass) return false;

      const sCode = (s.studentCode || '').trim().toLowerCase();
      if (sCode && normCode && sCode === normCode) return true;

      const sName = (s.fullName || '').trim().toLowerCase().replace(/\s+/g, ' ');
      if (sName && normName && sName === normName) {
        const sDob = (s.dob || '').trim().replace(/[\/\-\.]/g, '');
        if (sDob && normDob) return sDob === normDob;
        return true;
      }
      return false;
    });

    let savedStudent: Student;

    if (existingIndex >= 0) {
      // Học sinh trùng nhau trên 1 lớp: Cập nhật thông tin, chỉ lưu 1 học sinh duy nhất
      const existing = students[existingIndex];
      savedStudent = {
        ...existing,
        ...student,
        id: existing.id,
        classId: targetClassId,
      };
      students[existingIndex] = savedStudent;
      this.saveStudents(students);
    } else {
      savedStudent = {
        ...student,
        id: `hs-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        classId: targetClassId,
        totalScore: 100,
        weeklyScore: 0,
        monthlyScore: 0,
      };
      const updated = [...students, savedStudent];
      this.saveStudents(updated);
    }
    
    // Update class total count for that class across all classes
    const currentAllStudents = this.getStudents();
    const classCount = currentAllStudents.filter((s) => s.classId === targetClassId || (!s.classId && targetClassId === 'cls-11a2')).length;
    const updatedAllClasses = allClasses.map((c) => (c.id === targetClassId ? { ...c, totalStudents: classCount } : c));
    this.saveAllClasses(updatedAllClasses);

    // If targetClass is current active classInfo, update classInfo too
    if (currentClass.id === targetClassId) {
      currentClass.totalStudents = classCount;
      this.saveClassInfo(currentClass);
    }

    // Automatically create or update student login account
    const accounts = this.getAccounts();
    const existingAcc = accounts.find((a) => a.studentId === savedStudent.id || a.username === savedStudent.studentCode);
    if (!existingAcc) {
      const isOfficer = savedStudent.note?.toLowerCase().includes('lớp trưởng') || savedStudent.note?.toLowerCase().includes('lớp phó');
      accounts.push({
        id: `acc-hs-${savedStudent.id}`,
        username: savedStudent.studentCode,
        password: '123456',
        fullName: savedStudent.fullName,
        role: isOfficer ? 'CANBOLOP' : 'HOCSINH',
        studentId: savedStudent.id,
        studentCode: savedStudent.studentCode,
        classId: targetClassId,
        className: matchedClass.name,
        phoneNumber: savedStudent.phoneNumber || savedStudent.fatherPhone || savedStudent.motherPhone,
        lastUpdated: new Date().toISOString().substring(0, 10),
        updatedBy: matchedClass.homeroomTeacher || 'GVCN',
      });
      this.saveAccounts(accounts);
    } else {
      existingAcc.fullName = savedStudent.fullName;
      existingAcc.studentCode = savedStudent.studentCode;
      existingAcc.classId = targetClassId;
      existingAcc.className = matchedClass.name;
      this.saveAccounts(accounts);
    }

    this.addAuditLog(
      existingIndex >= 0 ? 'Cập nhật học sinh (trùng lớp)' : 'Thêm học sinh',
      `${savedStudent.fullName} (${savedStudent.studentCode}) - Lớp: ${matchedClass.name}`
    );

    return savedStudent;
  },
  updateStudent(student: Student): void {
    const students = this.getStudents();
    const updated = students.map((s) => (s.id === student.id ? student : s));
    this.saveStudents(updated);

    // Sync account details
    const accounts = this.getAccounts();
    const accIndex = accounts.findIndex((a) => a.studentId === student.id || a.username === student.studentCode);
    if (accIndex >= 0) {
      accounts[accIndex].fullName = student.fullName;
      accounts[accIndex].username = student.studentCode;
      accounts[accIndex].studentCode = student.studentCode;
      accounts[accIndex].phoneNumber = student.phoneNumber || student.fatherPhone || student.motherPhone;
      if (student.classId) accounts[accIndex].classId = student.classId;
      this.saveAccounts(accounts);
    }

    this.addAuditLog('Cập nhật học sinh', `Cập nhật thông tin học sinh: ${student.fullName}`);
  },
  deleteStudent(studentId: string): void {
    if (!studentId) return;
    const cleanId = String(studentId).trim();
    const students = this.getStudents();
    const cleanLower = cleanId.toLowerCase();
    const target = students.find((s) => s.id === cleanId || String(s.id).toLowerCase() === cleanLower);
    const updated = students.filter(
      (s) => s.id !== cleanId && String(s.id).toLowerCase() !== cleanLower
    );

    // 1. Record tombstone immediately so student is never resurrected on cloud sync
    this.addDeletedStudentId(cleanId);
    if (target?.id && target.id !== cleanId) {
      this.addDeletedStudentId(target.id);
    }
    if (target?.studentCode) {
      this.addDeletedStudentId(target.studentCode);
    }

    this.saveStudents(updated);
    
    if (target) {
      const targetClassId = target.classId || this.getClassInfo().id;
      const allClasses = this.getAllClasses();
      const classCount = updated.filter(
        (s) => s.classId === targetClassId || (!s.classId && targetClassId === 'cls-11a2')
      ).length;
      const updatedAllClasses = allClasses.map((c) =>
        c.id === targetClassId ? { ...c, totalStudents: classCount } : c
      );
      this.saveAllClasses(updatedAllClasses);

      const currentClass = this.getClassInfo();
      if (currentClass.id === targetClassId) {
        currentClass.totalStudents = classCount;
        this.saveClassInfo(currentClass);
      }
    }

    // Remove student's login account
    const accounts = this.getAccounts();
    const targetCodeLower = target?.studentCode ? String(target.studentCode).trim().toLowerCase() : '';
    const updatedAccounts = accounts.filter((a) => {
      const aId = String(a.studentId || '').trim().toLowerCase();
      const aUser = String(a.username || '').trim().toLowerCase();
      const aCode = String(a.studentCode || '').trim().toLowerCase();
      if (aId === cleanLower || aUser === cleanLower || aCode === cleanLower) return false;
      if (targetCodeLower && (aUser === targetCodeLower || aCode === targetCodeLower || aId === targetCodeLower)) {
        return false;
      }
      return true;
    });
    this.saveAccounts(updatedAccounts);

    // Clean up student's attendance records
    const attendance = this.getAttendance();
    this.saveAttendance(
      attendance.filter(
        (a) => a.studentId !== cleanId && String(a.studentId).toLowerCase() !== cleanLower
      )
    );

    // Clean up officer appointments
    const appointments = this.getOfficerAppointments();
    this.saveOfficerAppointments(
      appointments.filter(
        (a) => a.studentId !== cleanId && String(a.studentId).toLowerCase() !== cleanLower
      )
    );

    this.addAuditLog('Xóa học sinh', `Đã xóa học sinh: ${target?.fullName || studentId}`);

    // Debounced push to cloud server to update server state
    this.scheduleCloudSync(1500);
  },

  deleteStudents(studentIds: string[]): void {
    if (!studentIds || studentIds.length === 0) return;
    const students = this.getStudents();
    const cleanIds = studentIds.map((id) => String(id).trim());
    const idsSet = new Set(cleanIds);
    const idsLowerSet = new Set(cleanIds.map((id) => id.toLowerCase()));

    const targets = students.filter(
      (s) => idsSet.has(s.id) || idsLowerSet.has(String(s.id).toLowerCase())
    );
    const updated = students.filter(
      (s) => !idsSet.has(s.id) && !idsLowerSet.has(String(s.id).toLowerCase())
    );

    // Record tombstones for all deleted IDs and studentCodes
    cleanIds.forEach((id) => this.addDeletedStudentId(id));
    targets.forEach((t) => {
      if (t.id) this.addDeletedStudentId(t.id);
      if (t.studentCode) this.addDeletedStudentId(t.studentCode);
    });

    this.saveStudents(updated);

    const currentClass = this.getClassInfo();
    const classCount = updated.filter(
      (s) => s.classId === currentClass.id || (!s.classId && currentClass.id === 'cls-11a2')
    ).length;
    currentClass.totalStudents = classCount;
    this.saveClassInfo(currentClass);

    const allClasses = this.getAllClasses().map((c) =>
      c.id === currentClass.id ? { ...c, totalStudents: classCount } : c
    );
    this.saveAllClasses(allClasses);

    // Accounts
    const targetCodesLower = new Set(
      targets.map((t) => String(t.studentCode || '').trim().toLowerCase()).filter(Boolean)
    );
    const accounts = this.getAccounts().filter((a) => {
      const aId = String(a.studentId || '').trim().toLowerCase();
      const aUser = String(a.username || '').trim().toLowerCase();
      const aCode = String(a.studentCode || '').trim().toLowerCase();
      if (idsLowerSet.has(aId) || idsLowerSet.has(aUser) || idsLowerSet.has(aCode)) return false;
      if (targetCodesLower.has(aUser) || targetCodesLower.has(aCode) || targetCodesLower.has(aId)) return false;
      return true;
    });
    this.saveAccounts(accounts);

    // Attendance & Appointments
    const attendance = this.getAttendance().filter(
      (a) => !idsSet.has(a.studentId) && !idsLowerSet.has(String(a.studentId).toLowerCase())
    );
    this.saveAttendance(attendance);

    const appointments = this.getOfficerAppointments().filter(
      (a) => !idsSet.has(a.studentId) && !idsLowerSet.has(String(a.studentId).toLowerCase())
    );
    this.saveOfficerAppointments(appointments);

    this.addAuditLog('Xóa nhiều học sinh', `Đã xóa ${studentIds.length} học sinh khỏi lớp`);
    this.scheduleCloudSync(1500);
  },

  // Class Officer Appointments & Role Management
  getOfficerAppointments(classId?: string): ClassOfficerAppointment[] {
    const raw = getItem<ClassOfficerAppointment[]>(STORAGE_KEYS.OFFICER_APPOINTMENTS, INITIAL_OFFICER_APPOINTMENTS);
    const deletedIds = this.getDeletedStudentIds();
    const filtered = raw.filter(
      (a) => !deletedIds.includes(a.studentId) && !deletedIds.includes(a.studentCode)
    );
    // Align appointment studentId with actual student id by studentCode or name
    const students = this.getStudents();
    let hasAltered = filtered.length !== raw.length;
    const aligned = filtered.map((a) => {
      const cleanCode = (a.studentCode || '').toLowerCase().trim();
      const cleanName = (a.studentName || '').toLowerCase().trim();
      const matched = students.find(
        (s) =>
          (cleanCode && s.studentCode?.toLowerCase().trim() === cleanCode) ||
          s.id === a.studentId ||
          (cleanName && s.fullName?.toLowerCase().trim() === cleanName)
      );
      if (matched && (matched.id !== a.studentId || (matched.studentCode && a.studentCode !== matched.studentCode))) {
        hasAltered = true;
        return {
          ...a,
          studentId: matched.id,
          studentCode: matched.studentCode || a.studentCode,
          studentName: matched.fullName || a.studentName,
        };
      }
      return a;
    });

    if (hasAltered) {
      setItem(STORAGE_KEYS.OFFICER_APPOINTMENTS, aligned);
    }
    if (!classId) return aligned;
    return aligned.filter((a) => a.classId === classId || (!a.classId && classId === 'cls-11a2'));
  },

  saveOfficerAppointments(appointments: ClassOfficerAppointment[]): void {
    setItem(STORAGE_KEYS.OFFICER_APPOINTMENTS, appointments);
    this.scheduleCloudSync();
  },

  appointOfficer(data: {
    classId: string;
    role: ClassOfficerRole;
    studentId: string;
    appointedBy: string;
    responsibilities?: string;
    term?: string;
  }): ClassOfficerAppointment {
    const appointments = this.getOfficerAppointments();
    const students = this.getStudents();
    const targetStudent = students.find((s) => s.id === data.studentId || s.studentCode === data.studentId);
    if (!targetStudent) {
      throw new Error(`Không tìm thấy học sinh với ID ${data.studentId}`);
    }

    const currentClass = this.getAllClasses().find((c) => c.id === data.classId) || this.getClassInfo();
    const now = new Date().toISOString().substring(0, 10);

    // 1. Filter out any existing appointment for this role in this class,
    // AND clean out any other role previously held by targetStudent in this class to avoid duplication.
    const filtered = appointments.filter(
      (a) =>
        !((a.classId === data.classId || (!a.classId && data.classId === 'cls-11a2')) &&
          (a.role === data.role || a.studentId === targetStudent.id))
    );

    const newAppointment: ClassOfficerAppointment = {
      id: `apt-${Date.now()}`,
      classId: data.classId,
      role: data.role,
      studentId: targetStudent.id,
      studentName: targetStudent.fullName,
      studentCode: targetStudent.studentCode,
      group: targetStudent.group,
      avatar: targetStudent.avatar,
      appointedAt: now,
      appointedBy: data.appointedBy,
      responsibilities: data.responsibilities || `Được GVCN phân công nhiệm vụ ${data.role} lớp ${currentClass.name}`,
      term: data.term || `Năm học ${currentClass.academicYear || '2026 - 2027'}`,
    };

    const updatedAppointments = [...filtered, newAppointment];
    this.saveOfficerAppointments(updatedAppointments);

    // 2. Synchronize target student and accounts across the entire class
    this.syncOfficerAppointmentsWithStudentsAndAccounts(data.classId);

    // 3. Add Audit Log
    this.addAuditLog(
      'Bổ nhiệm cán bộ lớp',
      `GVCN ${data.appointedBy} đã chính thức bổ nhiệm học sinh ${targetStudent.fullName} (${targetStudent.studentCode}) làm ${data.role} lớp ${currentClass.name}`,
      data.appointedBy,
      'GVCN'
    );

    // 4. Post Notification to the class
    const todayStr = new Date().toISOString().split('T')[0];
    const teacherName = data.appointedBy || currentClass.homeroomTeacher || 'Võ Văn Triết (GVCN)';
    this.addNotification({
      title: `Quyết định Bổ nhiệm: ${data.role} - Lớp ${currentClass.name}`,
      content: `GVCN ${teacherName} đã phê chuẩn quyết định bổ nhiệm em ${targetStudent.fullName} (Mã HS: ${targetStudent.studentCode}, ${targetStudent.group}) giữ chức vụ ${data.role}. Em được cấp quyền truy cập cổng Cán bộ lớp để theo dõi thi đua và báo cáo nề nếp.`,
      type: 'Quyết định Bổ nhiệm',
      author: teacherName,
      sender: teacherName,
      senderRole: 'GVCN',
      publishedDate: todayStr,
      date: todayStr,
      expiresDate: '2027-05-31',
      targetAudience: 'both',
      priority: 'high',
      classId: data.classId,
    });

    // 5. Send atomic update to cloud server immediately
    if (typeof window !== 'undefined') {
      fetch('/api/officers/appoint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId: data.classId,
          role: data.role,
          studentId: targetStudent.id,
          appointedBy: data.appointedBy,
          responsibilities: newAppointment.responsibilities,
          term: newAppointment.term,
        }),
      })
        .then((res) => res.json())
        .then((resData) => {
          if (resData?.state) {
            this.mergeRemoteStateDirectly(resData.state);
          }
        })
        .catch((err) => console.warn('[Appoint Officer API Error]', err));
    }

    // 6. Auto-save & cloud sync immediately
    this.scheduleCloudSync(0);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
    }

    return newAppointment;
  },

  removeOfficerAppointment(classId: string, role: ClassOfficerRole, removedBy = 'GVCN'): void {
    const appointments = this.getOfficerAppointments();
    const target = appointments.find(
      (a) => (a.classId === classId || (!a.classId && classId === 'cls-11a2')) && a.role === role
    );
    if (!target) return;

    const filtered = appointments.filter((a) => a.id !== target.id);
    this.saveOfficerAppointments(filtered);

    // Synchronize students and accounts across the class immediately
    this.syncOfficerAppointmentsWithStudentsAndAccounts(classId);

    this.addAuditLog(
      'Miễn nhiệm cán bộ lớp',
      `Đã miễn nhiệm chức vụ ${role} của học sinh ${target.studentName} (${target.studentCode})`,
      removedBy,
      'GVCN'
    );

    // Call atomic removal endpoint on cloud server immediately
    if (typeof window !== 'undefined') {
      fetch('/api/officers/remove', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          classId,
          role,
          studentId: target.studentId,
          removedBy,
        }),
      })
        .then((res) => res.json())
        .then((resData) => {
          if (resData?.state) {
            this.mergeRemoteStateDirectly(resData.state);
          }
        })
        .catch((err) => console.warn('[Remove Officer API Error]', err));
    }

    // Auto-save & cloud sync immediately
    this.scheduleCloudSync(0);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
    }
  },

  /**
   * Đồng bộ toàn diện và tuyệt đối giữa Quyết định Bổ nhiệm Cán bộ lớp của GVCN,
   * Hồ sơ Học sinh (Student.officerRole) và Tài khoản/Mật khẩu (UserAccount.role, UserAccount.officerRole).
   */
  syncOfficerAppointmentsWithStudentsAndAccounts(targetClassId?: string): {
    syncedStudents: number;
    syncedAccounts: number;
  } {
    const rawAppointments = this.getOfficerAppointments();
    const students = this.getStudents();
    let accounts = [...this.getAccounts()];

    const relevantAppointments =
      targetClassId && targetClassId !== 'ALL'
        ? rawAppointments.filter((a) => a.classId === targetClassId || (!a.classId && targetClassId === 'cls-11a2'))
        : rawAppointments;

    const apptMapByStudentId = new Map<string, ClassOfficerAppointment>();
    const apptMapByStudentCode = new Map<string, ClassOfficerAppointment>();

    relevantAppointments.forEach((a) => {
      if (a.studentId) apptMapByStudentId.set(a.studentId.toLowerCase().trim(), a);
      if (a.studentCode) apptMapByStudentCode.set(a.studentCode.toLowerCase().trim(), a);
    });

    let studentUpdatedCount = 0;
    const updatedStudents = students.map((st) => {
      const isClassMatch =
        !targetClassId ||
        targetClassId === 'ALL' ||
        st.classId === targetClassId ||
        (!st.classId && targetClassId === 'cls-11a2');
      if (!isClassMatch) return st;

      const cleanId = (st.id || '').toLowerCase().trim();
      const cleanCode = (st.studentCode || '').toLowerCase().trim();
      const appt = apptMapByStudentId.get(cleanId) || apptMapByStudentCode.get(cleanCode);

      if (appt) {
        if (
          st.officerRole !== appt.role ||
          st.officerAppointedBy !== appt.appointedBy ||
          st.officerAppointedAt !== appt.appointedAt
        ) {
          studentUpdatedCount++;
          return {
            ...st,
            officerRole: appt.role,
            officerAppointedAt: appt.appointedAt || st.officerAppointedAt,
            officerAppointedBy: appt.appointedBy || st.officerAppointedBy,
            officerResponsibilities: appt.responsibilities || st.officerResponsibilities,
          };
        }
      } else {
        // Not an officer
        if (st.officerRole) {
          studentUpdatedCount++;
          return {
            ...st,
            officerRole: undefined,
            officerAppointedAt: undefined,
            officerAppointedBy: undefined,
            officerResponsibilities: undefined,
          };
        }
      }
      return st;
    });

    if (studentUpdatedCount > 0) {
      setItem(STORAGE_KEYS.STUDENTS, updatedStudents);
    }

    let accountUpdatedCount = 0;
    const updatedAccounts = accounts.map((acc) => {
      if (acc.role !== 'HOCSINH' && acc.role !== 'CANBOLOP') return acc;

      const isClassMatch =
        !targetClassId ||
        targetClassId === 'ALL' ||
        acc.classId === targetClassId ||
        (!acc.classId && targetClassId === 'cls-11a2');
      if (!isClassMatch) return acc;

      const cleanId = (acc.studentId || '').toLowerCase().trim();
      const cleanCode = (acc.studentCode || acc.username || '').toLowerCase().trim();
      const appt = apptMapByStudentId.get(cleanId) || apptMapByStudentCode.get(cleanCode);

      if (appt) {
        if (acc.role !== 'CANBOLOP' || acc.officerRole !== appt.role) {
          accountUpdatedCount++;
          return {
            ...acc,
            role: 'CANBOLOP' as UserRole,
            officerRole: appt.role,
          };
        }
      } else {
        if (acc.role === 'CANBOLOP' || acc.officerRole) {
          accountUpdatedCount++;
          return {
            ...acc,
            role: 'HOCSINH' as UserRole,
            officerRole: undefined,
          };
        }
      }
      return acc;
    });

    // Ensure all appointed officers have an account in the accounts array
    relevantAppointments.forEach((appt) => {
      const cleanId = (appt.studentId || '').toLowerCase().trim();
      const cleanCode = (appt.studentCode || '').toLowerCase().trim();
      const hasAccount = updatedAccounts.some(
        (a) =>
          (a.studentId && a.studentId.toLowerCase().trim() === cleanId) ||
          (a.studentCode && a.studentCode.toLowerCase().trim() === cleanCode) ||
          (a.username && a.username.toLowerCase().trim() === cleanCode)
      );

      if (!hasAccount) {
        accountUpdatedCount++;
        const targetCls =
          this.getAllClasses().find((c) => c.id === (appt.classId || targetClassId)) || this.getClassInfo();
        updatedAccounts.push({
          id: `acc-hs-${appt.studentId}`,
          username: appt.studentCode,
          password: '123456',
          fullName: appt.studentName,
          role: 'CANBOLOP',
          officerRole: appt.role,
          studentId: appt.studentId,
          studentCode: appt.studentCode,
          classId: appt.classId || targetCls.id,
          className: targetCls.name,
          lastUpdated: new Date().toISOString().substring(0, 10),
          updatedBy: appt.appointedBy,
        });
      }
    });

    if (accountUpdatedCount > 0) {
      this.saveAccounts(updatedAccounts);
    }

    return { syncedStudents: studentUpdatedCount, syncedAccounts: accountUpdatedCount };
  },

  isStudentOfficer(classId: string, studentId: string): boolean {
    const appointments = this.getOfficerAppointments(classId);
    return appointments.some((a) => a.studentId === studentId);
  },

  getStudentOfficerRole(classId: string, studentId: string): ClassOfficerRole | undefined {
    const appointments = this.getOfficerAppointments(classId);
    const found = appointments.find((a) => a.studentId === studentId);
    return found?.role;
  },

  // Attendance
  getAttendance(): AttendanceRecord[] {
    const list = getItem<AttendanceRecord[]>(STORAGE_KEYS.ATTENDANCE, INITIAL_ATTENDANCE_RECORDS);
    // Ensure Week 3 attendance records exist
    const hasWeek3 = list.some((r) => r.date >= '2026-09-21' && r.date <= '2026-09-27');
    let source = list;
    if (!hasWeek3) {
      const week3Defaults = INITIAL_ATTENDANCE_RECORDS.filter(
        (r) => r.date >= '2026-09-21' && r.date <= '2026-09-27'
      );
      source = [...week3Defaults, ...list];
    }
    // Deduplicate attendance: ensure at most 1 canonical record per student per date per session
    const attMap = new Map<string, AttendanceRecord>();
    source.forEach((r) => {
      if (r && r.studentId && r.date) {
        const session = r.session || 'morning';
        const key = `${r.date}_${session}_${String(r.studentId).toLowerCase().trim()}`;
        const existing = attMap.get(key);
        if (!existing) {
          attMap.set(key, { ...r, session });
        } else {
          const rTime = parseAttendanceTimestamp(r.updatedAt);
          const exTime = parseAttendanceTimestamp(existing.updatedAt);
          if (rTime >= exTime) {
            attMap.set(key, { ...existing, ...r, session });
          }
        }
      }
    });
    const deduplicated = Array.from(attMap.values());
    if (deduplicated.length !== list.length || !hasWeek3) {
      setItem(STORAGE_KEYS.ATTENDANCE, deduplicated);
    }
    return deduplicated;
  },
  saveAttendance(records: AttendanceRecord[]): void {
    setItem(STORAGE_KEYS.ATTENDANCE, records);
    this.scheduleCloudSync();
  },
  async submitAttendanceRecords(records: AttendanceRecord[]): Promise<void> {
    try {
      if (typeof window === 'undefined' || !records || records.length === 0) return;
      await fetch('/api/attendance/record', {
        method: 'POST',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records }),
      });
    } catch {
      // background full sync will handle it
    }
  },
  recordAttendanceForDate(recordsForDate: AttendanceRecord[]): void {
    if (!recordsForDate || recordsForDate.length === 0) return;
    const existing = this.getAttendance();
    const targetDate = recordsForDate[0]?.date;
    if (!targetDate) return;

    const config = this.getRuleConfig();
    const penaltyUnexcused = config.penaltyForUnexcused !== undefined ? config.penaltyForUnexcused : -10;
    const penaltyLateDefault = config.penaltyForLate !== undefined ? config.penaltyForLate : -2;

    const allStudents = this.getStudents();
    let competitionLogs = this.getCompetitionLogs();
    let violations = this.getViolations();
    let scoresChanged = false;
    let newLogsAdded = 0;

    // Tự động tính toán điểm cộng trừ theo Quyết định số 88/QĐ-THPTQT (Điều 5)
    const processedRecords: AttendanceRecord[] = recordsForDate.map((rec) => {
      const session = rec.session || 'morning';
      const sessionLabel = session === 'afternoon' ? 'Buổi Chiều' : 'Buổi Sáng';
      const targetStudent = allStudents.find((s) => s.id === rec.studentId);
      const studentName = targetStudent?.fullName || 'Học sinh';
      const studentGroup = targetStudent?.group || 'Tổ 1';
      const studentClassId = targetStudent?.classId || rec.classId || 'cls-11a2';

      // Tìm bản ghi điểm danh cũ của học sinh này trong buổi tương ứng
      const oldRecord = existing.find(
        (e) => e.date === rec.date && (e.session || 'morning') === session && e.studentId === rec.studentId
      );

      // Điểm phạt cũ đã từng được áp dụng
      let oldPenalty = 0;
      if (oldRecord) {
        if (oldRecord.penaltyApplied !== undefined) {
          oldPenalty = oldRecord.penaltyApplied;
        } else if (oldRecord.status === 'unexcused') {
          oldPenalty = penaltyUnexcused;
        } else if (oldRecord.status === 'late') {
          oldPenalty = (oldRecord.lateMinutes && oldRecord.lateMinutes > 15) ? -3 : penaltyLateDefault;
        } else {
          oldPenalty = 0;
        }
      }

      // Điểm phạt mới theo quy định số 88
      let newPenalty = 0;
      let ruleId = '';
      let ruleTitle = '';
      if (rec.status === 'unexcused') {
        newPenalty = penaltyUnexcused; // -10 điểm (Điều 5 QĐ 88: Vắng học không phép)
        ruleId = 'qd88-p03';
        ruleTitle = 'Vắng học không phép';
      } else if (rec.status === 'late') {
        // Đi trễ theo Điều 5 QĐ 88:
        // - Trễ khi đã vào lớp / trễ > 15p: -3 điểm (qd88-p02)
        // - Trễ giờ tập trung đầu buổi / trễ thông thường: -2 điểm (qd88-p01)
        if (rec.lateMinutes && rec.lateMinutes > 15) {
          newPenalty = -3;
          ruleId = 'qd88-p02';
          ruleTitle = 'Trễ học khi đã vào lớp';
        } else {
          newPenalty = penaltyLateDefault; // -2 điểm
          ruleId = 'qd88-p01';
          ruleTitle = 'Trễ học giờ tập trung đầu buổi';
        }
      } else {
        // 'present' hoặc 'excused' => 0 điểm
        newPenalty = 0;
      }

      const enrichedRecord: AttendanceRecord = {
        ...rec,
        session,
        penaltyApplied: newPenalty,
        updatedAt: rec.updatedAt || new Date().toISOString(),
      };

      const delta = newPenalty - oldPenalty;

      if (delta !== 0 && targetStudent) {
        scoresChanged = true;
        // Cập nhật điểm học sinh theo Điều 2 & Điều 4 QĐ 88 (Min 0, Max 100)
        targetStudent.totalScore = Math.max(0, Math.min(100, (targetStudent.totalScore || 100) + delta));
        targetStudent.weeklyScore = Math.max(0, Math.min(100, (targetStudent.weeklyScore || 100) + delta));
        targetStudent.monthlyScore = Math.max(0, Math.min(100, (targetStudent.monthlyScore || 100) + delta));

        const timestampStr = new Date().toISOString().replace('T', ' ').substring(0, 19);

        if (delta < 0) {
          // Ghi nhận lịch sử trừ điểm thi đua với ID xác định theo ngày và buổi
          const detLogId = `log-att-${rec.date}-${session}-${targetStudent.id}`;
          const vioId = `vio-att-${rec.date}-${session}-${rec.studentId}`;

          // Xóa bỏ log điểm danh cũ nếu đã tồn tại cho cùng ngày và buổi của học sinh này
          competitionLogs = competitionLogs.filter(
            (l) => l.id !== detLogId && l.reportId !== vioId &&
              !(l.date === rec.date && l.studentId === targetStudent.id && (l.category === 'attendance' || String(l.title || '').includes('Điểm danh')) && (session === 'afternoon' ? String(l.title || '').includes('Chiều') : !String(l.title || '').includes('Chiều')))
          );

          const newLog: CompetitionLog = {
            id: detLogId,
            reportId: vioId,
            classId: studentClassId,
            studentId: targetStudent.id,
            studentName,
            group: studentGroup,
            date: rec.date,
            ruleId,
            title: `Điểm danh ${sessionLabel}: ${ruleTitle} (${delta}đ)`,
            type: 'penalty',
            points: delta,
            category: 'attendance',
            note: rec.reason
              ? `${rec.reason} • Tự động trừ điểm theo Điều 5 Quyết định 88/QĐ-THPTQT`
              : `Tự động trừ điểm theo Điều 5 Quyết định 88/QĐ-THPTQT (${rec.status === 'unexcused' ? 'Vắng không phép -10đ' : 'Đi trễ'})`,
            recordedBy: rec.recordedBy || 'GVCN (Võ Văn Triết)',
            createdAt: timestampStr,
          };
          competitionLogs = [newLog, ...competitionLogs];
          newLogsAdded++;

          // Tự động đồng bộ sang danh sách Vi phạm nề nếp (Sổ đầu bài/Sổ kỷ luật nề nếp)
          const existingVioIndex = violations.findIndex((v) => v.id === vioId);
          const vioPayload: Violation = {
            id: vioId,
            classId: studentClassId,
            className: '11A2',
            studentId: targetStudent.id,
            studentName,
            group: studentGroup,
            date: rec.date,
            type: rec.status === 'unexcused' ? 'Vắng không phép' : 'Trễ học',
            pointsDeducted: Math.abs(newPenalty),
            content: rec.status === 'unexcused'
              ? `Vắng học không phép (${sessionLabel} ngày ${rec.date})`
              : `Đi trễ ${rec.lateMinutes ? `${rec.lateMinutes} phút ` : ''}(${sessionLabel} ngày ${rec.date})`,
            note: rec.reason
              ? `${rec.reason} • Tự động ghi nhận theo QĐ 88`
              : 'Tự động ghi nhận từ sổ điểm danh theo Điều 5 Quyết định số 88/QĐ-THPTQT',
            status: 'Đã duyệt',
            reportedBy: rec.recordedBy || 'VÕ VĂN TRIẾT (GVCN)',
            approvedBy: 'VÕ VĂN TRIẾT (GVCN)',
            approvedAt: timestampStr,
            createdAt: timestampStr,
          };

          if (existingVioIndex >= 0) {
            violations[existingVioIndex] = vioPayload;
          } else {
            violations = [vioPayload, ...violations];
          }
        } else if (delta > 0) {
          // Ghi nhận log phục hồi điểm khi GVCN đính chính lại trạng thái Có mặt / Có phép
          const detLogId = `log-att-${rec.date}-${session}-${targetStudent.id}`;
          const vioId = `vio-att-${rec.date}-${session}-${rec.studentId}`;

          // Xóa log điểm danh cũ
          competitionLogs = competitionLogs.filter(
            (l) => l.id !== detLogId && l.reportId !== vioId &&
              !(l.date === rec.date && l.studentId === targetStudent.id && (l.category === 'attendance' || String(l.title || '').includes('Điểm danh')) && (session === 'afternoon' ? String(l.title || '').includes('Chiều') : !String(l.title || '').includes('Chiều')))
          );

          // Hủy hoặc gỡ bỏ vi phạm đã tạo tương ứng
          violations = violations.filter((v) => v.id !== vioId);
        }
      }

      return enrichedRecord;
    });

    // Lọc và lưu danh sách điểm danh mới
    const updatedKeys = new Set(
      processedRecords.map((r) => `${r.date}_${r.session || 'morning'}_${String(r.studentId).toLowerCase().trim()}`)
    );
    const filtered = existing.filter((r) => {
      const recKey = `${r.date}_${r.session || 'morning'}_${String(r.studentId).toLowerCase().trim()}`;
      return !updatedKeys.has(recKey);
    });

    const updated = [...filtered, ...processedRecords];
    this.saveAttendance(updated);
    this.submitAttendanceRecords(processedRecords);

    if (scoresChanged) {
      this.saveStudents(allStudents);
      this.saveCompetitionLogs(competitionLogs);
      this.saveViolations(violations);
    }

    const sessionName = recordsForDate[0]?.session === 'afternoon' ? 'Buổi Chiều' : 'Buổi Sáng';
    this.addAuditLog(
      'Điểm danh & Tự động tính điểm QĐ 88',
      `Điểm danh ngày ${targetDate} (${sessionName}) cho ${recordsForDate.length} học sinh.${newLogsAdded > 0 ? ` Đã tự động cập nhật điểm thi đua theo QĐ 88.` : ''}`
    );
  },

  // Rà soát và đồng bộ lại toàn bộ điểm thi đua từ dữ liệu điểm danh theo Quyết định số 88
  syncAllAttendanceScoresWithQD88(): { totalUpdated: number; message: string } {
    const allAttendance = this.getAttendance();
    const config = this.getRuleConfig();
    const penaltyUnexcused = config.penaltyForUnexcused !== undefined ? config.penaltyForUnexcused : -10;
    const penaltyLateDefault = config.penaltyForLate !== undefined ? config.penaltyForLate : -2;

    const allStudents = this.getStudents();
    let competitionLogs = this.getCompetitionLogs();
    let violations = this.getViolations();
    let totalUpdated = 0;

    allAttendance.forEach((rec) => {
      const session = rec.session || 'morning';
      const sessionLabel = session === 'afternoon' ? 'Buổi Chiều' : 'Buổi Sáng';
      const targetStudent = allStudents.find((s) => s.id === rec.studentId);
      if (!targetStudent) return;

      const currentApplied = rec.penaltyApplied;
      let expectedPenalty = 0;
      let ruleId = '';
      let ruleTitle = '';

      if (rec.status === 'unexcused') {
        expectedPenalty = penaltyUnexcused;
        ruleId = 'qd88-p03';
        ruleTitle = 'Vắng học không phép';
      } else if (rec.status === 'late') {
        if (rec.lateMinutes && rec.lateMinutes > 15) {
          expectedPenalty = -3;
          ruleId = 'qd88-p02';
          ruleTitle = 'Trễ học khi đã vào lớp';
        } else {
          expectedPenalty = penaltyLateDefault;
          ruleId = 'qd88-p01';
          ruleTitle = 'Trễ học giờ tập trung đầu buổi';
        }
      }

      if (currentApplied === undefined && expectedPenalty < 0) {
        rec.penaltyApplied = expectedPenalty;
        targetStudent.totalScore = Math.max(0, Math.min(100, (targetStudent.totalScore || 100) + expectedPenalty));
        targetStudent.weeklyScore = Math.max(0, Math.min(100, (targetStudent.weeklyScore || 100) + expectedPenalty));
        targetStudent.monthlyScore = Math.max(0, Math.min(100, (targetStudent.monthlyScore || 100) + expectedPenalty));

        const timestampStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
        const detLogId = `log-att-${rec.date}-${session}-${targetStudent.id}`;
        const vioId = `vio-att-${rec.date}-${session}-${rec.studentId}`;

        // Xóa bỏ log điểm danh cũ nếu đã tồn tại cho cùng ngày và buổi của học sinh này
        competitionLogs = competitionLogs.filter(
          (l) => l.id !== detLogId && l.reportId !== vioId &&
            !(l.date === rec.date && l.studentId === targetStudent.id && (l.category === 'attendance' || String(l.title || '').includes('Điểm danh')) && (session === 'afternoon' ? String(l.title || '').includes('Chiều') : !String(l.title || '').includes('Chiều')))
        );

        const newLog: CompetitionLog = {
          id: detLogId,
          reportId: vioId,
          classId: targetStudent.classId || 'cls-11a2',
          studentId: targetStudent.id,
          studentName: targetStudent.fullName,
          group: targetStudent.group,
          date: rec.date,
          ruleId,
          title: `Điểm danh ${sessionLabel}: ${ruleTitle} (${expectedPenalty}đ)`,
          type: 'penalty',
          points: expectedPenalty,
          category: 'attendance',
          note: rec.reason
            ? `${rec.reason} • Tự động trừ điểm theo Điều 5 Quyết định 88/QĐ-THPTQT`
            : `Tự động trừ điểm theo Điều 5 Quyết định 88/QĐ-THPTQT (${rec.status === 'unexcused' ? 'Vắng không phép -10đ' : 'Đi trễ'})`,
          recordedBy: rec.recordedBy || 'GVCN (Võ Văn Triết)',
          createdAt: timestampStr,
        };
        competitionLogs = [newLog, ...competitionLogs];
        const vioPayload: Violation = {
          id: vioId,
          classId: targetStudent.classId || 'cls-11a2',
          className: '11A2',
          studentId: targetStudent.id,
          studentName: targetStudent.fullName,
          group: targetStudent.group,
          date: rec.date,
          type: rec.status === 'unexcused' ? 'Vắng không phép' : 'Trễ học',
          pointsDeducted: Math.abs(expectedPenalty),
          content: rec.status === 'unexcused'
            ? `Vắng học không phép (${sessionLabel} ngày ${rec.date})`
            : `Đi trễ ${rec.lateMinutes ? `${rec.lateMinutes} phút ` : ''}(${sessionLabel} ngày ${rec.date})`,
          note: rec.reason || 'Tự động đồng bộ theo Điều 5 Quyết định số 88/QĐ-THPTQT',
          status: 'Đã duyệt',
          reportedBy: rec.recordedBy || 'VÕ VĂN TRIẾT (GVCN)',
          approvedBy: 'VÕ VĂN TRIẾT (GVCN)',
          approvedAt: timestampStr,
          createdAt: timestampStr,
        };
        violations = [vioPayload, ...violations.filter((v) => v.id !== vioId)];
        totalUpdated++;
      }
    });

    if (totalUpdated > 0) {
      this.saveAttendance(allAttendance);
      this.saveStudents(allStudents);
      this.saveCompetitionLogs(competitionLogs);
      this.saveViolations(violations);
      this.addAuditLog(
        'Đồng bộ điểm danh QĐ 88',
        `Đã tự động rà soát và áp dụng trừ điểm theo QĐ 88 cho ${totalUpdated} lượt vắng/trễ`
      );
    }

    return {
      totalUpdated,
      message: totalUpdated > 0
        ? `Đã đồng bộ trừ điểm theo QĐ 88 cho ${totalUpdated} trường hợp vắng không phép / đi trễ!`
        : 'Tất cả dữ liệu điểm danh đã đồng bộ chuẩn xác với Quyết định 88.',
    };
  },

  // Competition Rules
  getRules(): CompetitionRule[] {
    const rules = getItem<CompetitionRule[]>(STORAGE_KEYS.RULES, INITIAL_COMPETITION_RULES);
    // Tự động nâng cấp nếu dữ liệu cũ chưa có cấu hình Quyết định 88
    if (!rules || rules.length === 0 || !rules.some((r) => r.decisionRef === 'Quyết định 88/QĐ-THPTQT')) {
      setItem(STORAGE_KEYS.RULES, INITIAL_COMPETITION_RULES);
      return INITIAL_COMPETITION_RULES;
    }

    // Tự động cập nhật nội dung bổ sung mới của Quyết định 88 (Điều 5: Bổ sung "Không dừng lại khi đội nề nếp kiểm tra")
    let hasRuleUpdate = false;
    const updatedRules = rules.map((r) => {
      if (r.id === 'qd88-p11' || r.title.includes('Báo cáo sai họ tên khi vi phạm nề nếp')) {
        if (!r.title.includes('Không dừng lại khi đội nề nếp kiểm tra')) {
          hasRuleUpdate = true;
          return {
            ...r,
            title: 'Báo cáo sai họ tên khi vi phạm nề nếp. Không dừng lại khi đội nề nếp kiểm tra.',
            points: -10,
            groupName: 'Đạo đức, ứng xử',
            proof: 'DS ghi nhận của đội nề nếp (-10đ/lần)',
            approvedBy: 'Đoàn trường',
            description: 'Báo cáo sai họ tên khi vi phạm nề nếp hoặc không dừng lại khi đội nề nếp kiểm tra.',
          };
        }
      }
      return r;
    });

    if (hasRuleUpdate) {
      setItem(STORAGE_KEYS.RULES, updatedRules);
      return updatedRules;
    }

    return rules;
  },
  saveRules(rules: CompetitionRule[]): void {
    setItem(STORAGE_KEYS.RULES, rules);
    this.scheduleCloudSync();
  },
  resetRulesToDecision88(): CompetitionRule[] {
    this.saveRules(INITIAL_COMPETITION_RULES);
    this.addAuditLog(
      'Cấu hình Quyết định 88',
      'Đã khôi phục toàn bộ khung điểm trừ, điểm thưởng và điểm phục hồi theo QĐ 88/QĐ-THPTQT'
    );
    return INITIAL_COMPETITION_RULES;
  },
  addRule(rule: Omit<CompetitionRule, 'id'>): CompetitionRule {
    const rules = this.getRules();
    const newRule: CompetitionRule = {
      ...rule,
      id: `rule-${Date.now()}`,
      decisionRef: rule.decisionRef || 'Quyết định 88/QĐ-THPTQT',
    };
    this.saveRules([...rules, newRule]);
    this.addAuditLog('Thêm tiêu chí thi đua', `Thêm tiêu chí: ${newRule.title} (${newRule.points > 0 ? '+' : ''}${newRule.points}đ)`);
    return newRule;
  },
  updateRule(rule: CompetitionRule): void {
    const rules = this.getRules();
    this.saveRules(rules.map((r) => (r.id === rule.id ? rule : r)));
    this.addAuditLog('Cập nhật tiêu chí thi đua', `Cập nhật tiêu chí: ${rule.title}`);
  },
  deleteRule(ruleId: string): void {
    const rules = this.getRules();
    this.saveRules(rules.filter((r) => r.id !== ruleId));
    this.addAuditLog('Xóa tiêu chí thi đua', `Xóa tiêu chí ID: ${ruleId}`);
  },

  // Competition Score Logs
  getCompetitionLogs(): CompetitionLog[] {
    const list = getItem<CompetitionLog[]>(STORAGE_KEYS.COMPETITION_LOGS, INITIAL_COMPETITION_LOGS);
    let changed = false;
    const normalized = list.map((log) => {
      const isLopPhoHocTap =
        log.recordedBy?.includes('Lớp phó học tập') ||
        (log.note && log.note.toLowerCase().includes('về học tập lớp học'));

      let item = log;
      if (isLopPhoHocTap && (log.group === 'Tổ 1' || log.studentName === 'Tập thể Tổ 1' || log.title?.includes('Tổ 1'))) {
        changed = true;
        item = {
          ...item,
          studentName: 'Tập thể Lớp',
          group: 'Toàn lớp',
          title: item.title.replace(/của Tổ 1/g, 'của Tập thể Lớp').replace(/Tổ 1/g, 'Tập thể Lớp'),
        };
      }

      // Tránh cộng trùng điểm: Báo cáo tập thể lớp không cộng điểm (points = 0)
      if (item.group === 'Toàn lớp' || item.studentName === 'Tập thể Lớp') {
        if (item.points !== 0) {
          changed = true;
          item = {
            ...item,
            points: 0,
            note: (item.note || '') + ' (Điểm thi đua đã cộng theo từng tổ, không tính vào tập thể lớp)',
          };
        }
      }

      return item;
    });
    if (changed) {
      setItem(STORAGE_KEYS.COMPETITION_LOGS, normalized);
    }
    return sortRecordsByEventDate(normalized, 'desc');
  },
  saveCompetitionLogs(logs: CompetitionLog[]): void {
    setItem(STORAGE_KEYS.COMPETITION_LOGS, logs);
    this.scheduleCloudSync();
  },
  async syncCompetitionScoreAtomically(body: {
    action: 'add' | 'batch_add' | 'update' | 'delete';
    log?: CompetitionLog;
    logs?: CompetitionLog[];
    logId?: string;
  }): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
      window.dispatchEvent(new Event('so_thi_dua_cloud_syncing'));
      const isFbActive = FirebaseSyncService.isActive();
      const fbPushPromise = isFbActive
        ? FirebaseSyncService.pushLocalState(false).catch(() => null)
        : Promise.resolve(null);

      let data: any = null;
      try {
        const res = await fetch(`/api/competition/score?t=${Date.now()}`, {
          method: 'POST',
          cache: 'no-store',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error(`Status ${res.status}`);
        data = await res.json();
        if (data?.state) {
          this.mergeRemoteStateDirectly(data.state);
        }
      } catch (serverErr) {
        if (!isFbActive) throw serverErr;
      }

      const fbRes = await fbPushPromise;
      const now = fbRes?.timestamp || data?.syncedAt || new Date().toISOString();
      const isPersistent = Boolean(fbRes?.success) || data?.persistent !== false;
      const storageBackend = fbRes?.success ? 'firebase-firestore' : data?.storage;
      const warning = isPersistent ? undefined : data?.persistenceWarning;

      this.saveSyncMeta({
        lastSyncedAt: now,
        status: isPersistent ? 'synced' : 'error',
        storage: storageBackend,
        persistent: isPersistent,
        warning,
      });
      window.dispatchEvent(
        new CustomEvent('so_thi_dua_cloud_pushed', {
          detail: {
            timestamp: now,
            persistent: isPersistent,
            storage: storageBackend,
            warning,
          },
        })
      );
    } catch (err: any) {
      console.warn('[Atomic Competition Score Sync fallback]', err?.message);
      this.scheduleCloudSync(150);
    }
  },
  addCompetitionScore(
    log: Omit<CompetitionLog, 'id' | 'createdAt'> & { id?: string; reportId?: string }
  ): CompetitionLog {
    const logs = this.getCompetitionLogs();
    const deterministicId = log.id || (log.reportId ? `log-${log.reportId}` : `log-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`);

    // Kiểm tra nếu log cho báo cáo này đã tồn tại trên thiết bị -> không ghi trùng và không trừ/cộng điểm 2 lần
    const existing = logs.find(
      (l) => l.id === deterministicId || (log.reportId && l.reportId === log.reportId)
    );
    if (existing) {
      return existing;
    }

    this.removeDeletedCompetitionLogIds([deterministicId]);
    const students = this.getStudents();
    const targetStudent = students.find(
      (s) =>
        s.id === log.studentId ||
        (s.fullName && log.studentName && s.fullName.toLowerCase().trim() === log.studentName.toLowerCase().trim())
    );
    const nowIso = new Date().toISOString();
    const newLog: CompetitionLog = {
      ...log,
      id: deterministicId,
      reportId: log.reportId,
      classId: log.classId || targetStudent?.classId || this.getClassInfo().id || 'cls-11a2',
      createdAt: nowIso.replace('T', ' ').substring(0, 19),
      updatedAt: nowIso,
    };
    this.saveCompetitionLogs([newLog, ...logs]);
    this.recalculateStudentScores();

    this.addAuditLog(
      log.points >= 0 ? 'Cộng điểm thi đua' : 'Trừ điểm thi đua',
      `${log.studentName}: ${log.points > 0 ? '+' : ''}${log.points}đ - Lý do: ${log.title}`
    );

    // Đồng bộ tức thì lên server cho các bản ghi cộng/trừ điểm trực tiếp (standalone)
    if (!newLog.reportId) {
      this.syncCompetitionScoreAtomically({ action: 'add', log: newLog });
    }
    return newLog;
  },
  batchAddCompetitionScores(
    newScores: (Omit<CompetitionLog, 'id' | 'createdAt'> & { id?: string; reportId?: string })[]
  ): CompetitionLog[] {
    if (!newScores || newScores.length === 0) return [];
    const logs = this.getCompetitionLogs();
    const existingIds = new Set(logs.map((l) => l.id));
    const existingReportIds = new Set(logs.filter((l) => l.reportId).map((l) => l.reportId!));

    const addedLogs: CompetitionLog[] = [];
    const students = this.getStudents();
    const studentsMap = new Map<string, Student>();
    students.forEach((s) => {
      studentsMap.set(s.id, s);
      if (s.fullName) studentsMap.set(s.fullName.toLowerCase().trim(), s);
    });

    const nowIso = new Date().toISOString();
    const nowStr = nowIso.replace('T', ' ').substring(0, 19);
    const fallbackClassId = this.getClassInfo().id || 'cls-11a2';

    for (const log of newScores) {
      const deterministicId = log.id || (log.reportId ? `log-${log.reportId}` : `log-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`);
      if (existingIds.has(deterministicId) || (log.reportId && existingReportIds.has(log.reportId))) {
        continue;
      }
      existingIds.add(deterministicId);
      if (log.reportId) existingReportIds.add(log.reportId);

      const targetStudent =
        studentsMap.get(log.studentId) ||
        (log.studentName ? studentsMap.get(log.studentName.toLowerCase().trim()) : undefined);

      const newLog: CompetitionLog = {
        ...log,
        id: deterministicId,
        reportId: log.reportId,
        classId: log.classId || targetStudent?.classId || fallbackClassId,
        createdAt: nowStr,
        updatedAt: nowIso,
      };
      addedLogs.push(newLog);
    }

    if (addedLogs.length > 0) {
      this.removeDeletedCompetitionLogIds(addedLogs.map((l) => l.id));
      this.saveCompetitionLogs([...addedLogs, ...logs]);
      this.recalculateStudentScores();
      this.addAuditLog(
        addedLogs[0].points >= 0 ? 'Cộng điểm thi đua' : 'Trừ điểm thi đua',
        `Ghi nhận điểm thi đua cho ${addedLogs.length} học sinh (${addedLogs.map((l) => l.studentName).slice(0, 3).join(', ')}${addedLogs.length > 3 ? '...' : ''})`
      );

      const standaloneAdded = addedLogs.filter((l) => !l.reportId);
      if (standaloneAdded.length > 0) {
        this.syncCompetitionScoreAtomically({ action: 'batch_add', logs: standaloneAdded });
      }
    }

    return addedLogs;
  },
  deleteCompetitionScore(logId: string): void {
    this.addDeletedCompetitionLogId(logId);
    const logs = this.getCompetitionLogs();
    this.saveCompetitionLogs(logs.filter((l) => l.id !== logId));
    this.recalculateStudentScores();
    this.addAuditLog('Xóa lịch sử điểm thi đua', `Xóa bản ghi ID: ${logId}`);
    this.syncCompetitionScoreAtomically({ action: 'delete', logId });
  },

  updateCompetitionScore(updatedLog: CompetitionLog): void {
    this.removeDeletedCompetitionLogIds([updatedLog.id]);
    const logs = this.getCompetitionLogs();
    const stampedLog: CompetitionLog = {
      ...updatedLog,
      updatedAt: new Date().toISOString(),
    };

    const updatedLogs = logs.map((l) => (l.id === stampedLog.id ? stampedLog : l));
    this.saveCompetitionLogs(updatedLogs);
    this.recalculateStudentScores();

    this.addAuditLog(
      'Sửa điểm thi đua',
      `${stampedLog.studentName}: ${stampedLog.points > 0 ? '+' : ''}${stampedLog.points}đ - Lý do: ${stampedLog.title}`
    );
    this.syncCompetitionScoreAtomically({ action: 'update', log: stampedLog });
  },

  applyWeeklyScores(
    studentScores: { studentId: string; weeklyScore: number; deltaPoints?: number }[],
    weekTitle = 'Tuần'
  ): void {
    const students = this.getStudents();
    const updated = students.map((s) => {
      const match = studentScores.find((item) => item.studentId === s.id);
      if (match) {
        return {
          ...s,
          weeklyScore: match.weeklyScore,
          totalScore:
            match.deltaPoints !== undefined
              ? Math.max(0, Math.min(100, s.totalScore + match.deltaPoints))
              : s.totalScore,
        };
      }
      return s;
    });
    this.saveStudents(updated);
    this.addAuditLog(
      'Chốt điểm thi đua tuần',
      `GVCN Võ Văn Triết đã chốt và áp dụng điểm thi đua ${weekTitle} cho ${studentScores.length} học sinh.`
    );
  },

  /**
   * Tính toán lại chính xác điểm số của tất cả học sinh dựa trên điểm gốc 100 và nhật ký điểm thi đua thực tế
   */
  recalculateStudentScores(): void {
    const students = this.getStudents();
    const logs = this.getCompetitionLogs();

    const normalizeName = (n?: string) =>
      String(n || '')
        .trim()
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, ' ');

    const updated = students.map((s) => {
      const sId = String(s.id || '').trim().toLowerCase();
      const sCode = String(s.studentCode || '').trim().toLowerCase();
      const sNormName = normalizeName(s.fullName);
      const sClassId = String(s.classId || '').trim().toLowerCase();

      let netDelta = 0;
      logs.forEach((l) => {
        if (!l) return;
        const lId = String(l.studentId || '').trim().toLowerCase();
        const lNormName = normalizeName(l.studentName);
        const lClassId = String(l.classId || '').trim().toLowerCase();

        let isMatch = false;
        if (sId && lId === sId) {
          isMatch = true;
        } else if (sCode && lId === sCode) {
          isMatch = true;
        } else if (sNormName && lNormName === sNormName) {
          if (!lClassId || !sClassId || lClassId === sClassId) {
            isMatch = true;
          }
        }

        if (isMatch) {
          netDelta += Number(l.points) || 0;
        }
      });

      const calcScore = Math.max(0, Math.min(100, 100 + netDelta));
      const conduct = calcScore >= 90 ? 'Loại Tốt' : calcScore >= 70 ? 'Loại Khá' : calcScore >= 50 ? 'Đạt' : 'Chưa đạt';

      return {
        ...s,
        totalScore: calcScore,
        weeklyScore: calcScore,
        monthlyScore: calcScore,
        conduct: conduct as any,
        evaluationRating: conduct as any,
      };
    });

    this.saveStudents(updated);
  },

  // Violations
  getViolations(): Violation[] {
    const list = getItem<Violation[]>(STORAGE_KEYS.VIOLATIONS, INITIAL_VIOLATIONS);
    const hasWeek3Vio = list.some((v) => v.date >= '2026-09-21' && v.date <= '2026-09-27');
    if (!hasWeek3Vio && INITIAL_VIOLATIONS.length > 0) {
      const merged = [...INITIAL_VIOLATIONS, ...list];
      setItem(STORAGE_KEYS.VIOLATIONS, merged);
      return sortRecordsByEventDate(merged, 'desc');
    }
    return sortRecordsByEventDate(list, 'desc');
  },
  saveViolations(violations: Violation[]): void {
    setItem(STORAGE_KEYS.VIOLATIONS, violations);
    this.scheduleCloudSync(0);
  },
  addViolation(violation: Omit<Violation, 'id' | 'createdAt'>): Violation {
    const violations = this.getViolations();
    const nowIso = new Date().toISOString();
    const newViolation: Violation = {
      ...violation,
      classId: violation.classId || this.getClassInfo().id || 'cls-11a2',
      id: `vio-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
      createdAt: nowIso.replace('T', ' ').substring(0, 19),
      updatedAt: nowIso,
    };
    this.saveViolations([newViolation, ...violations]);

    // If status is already handled / approved (e.g. by GVCN), automatically deduct score with deterministic ID/reportId BEFORE remote submit
    if (newViolation.status === 'Đã xử lý' || newViolation.status === 'Đã duyệt') {
      this.addCompetitionScore({
        id: `log-vio-${newViolation.id}`,
        reportId: newViolation.id,
        classId: newViolation.classId,
        studentId: violation.studentId,
        studentName: violation.studentName,
        group: violation.group,
        date: violation.date,
        title: `Vi phạm: ${violation.type} - ${violation.content}`,
        type: 'penalty',
        points: -Math.abs(violation.pointsDeducted),
        category: 'discipline',
        note: violation.note,
        recordedBy: violation.reportedBy,
      });
    }

    // Send direct report to server immediately (atomic & instant sync)
    this.submitOfficerReport('violation', newViolation);

    this.addAuditLog(
      'Ghi nhận vi phạm',
      `${violation.reportedBy} báo cáo vi phạm: ${violation.studentName} (${violation.type}) - ${newViolation.status}`
    );

    return newViolation;
  },
  batchAddViolations(violations: Omit<Violation, 'id' | 'createdAt'>[]): Violation[] {
    if (!violations || violations.length === 0) return [];
    const currentViolations = this.getViolations();
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const addedViolations: Violation[] = [];
    const scoreLogsToAdd: (Omit<CompetitionLog, 'id' | 'createdAt'> & { id?: string; reportId?: string })[] = [];

    for (const v of violations) {
      const newVio: Violation = {
        ...v,
        id: `vio-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
        createdAt: nowStr,
      };
      addedViolations.push(newVio);

      if (newVio.status === 'Đã xử lý' || newVio.status === 'Đã duyệt') {
        scoreLogsToAdd.push({
          id: `log-vio-${newVio.id}`,
          reportId: newVio.id,
          classId: v.classId,
          studentId: v.studentId,
          studentName: v.studentName,
          group: v.group,
          date: v.date,
          title: `Vi phạm: ${v.type} - ${v.content}`,
          type: 'penalty',
          points: -Math.abs(v.pointsDeducted),
          category: 'discipline',
          note: v.note,
          recordedBy: v.reportedBy,
        });
      }
    }

    this.saveViolations([...addedViolations, ...currentViolations]);

    if (scoreLogsToAdd.length > 0) {
      this.batchAddCompetitionScores(scoreLogsToAdd);
    }

    this.addAuditLog(
      'Ghi nhận vi phạm',
      `Ghi nhận vi phạm cho ${addedViolations.length} học sinh (${addedViolations.map((v) => v.studentName).slice(0, 3).join(', ')}${addedViolations.length > 3 ? '...' : ''})`
    );

    // Gửi trực tiếp lên máy chủ để đồng bộ tức thì cho GVCN
    this.submitOfficerReport('violation', addedViolations);
    this.scheduleCloudSync(100);
    return addedViolations;
  },
  async submitOfficerReport(
    reportType: 'violation' | 'achievement',
    data: any
  ): Promise<{ success: boolean; message: string }> {
    try {
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('so_thi_dua_cloud_syncing'));
        const isFbActive = FirebaseSyncService.isActive();
        const fbPushPromise = isFbActive
          ? FirebaseSyncService.pushLocalState(false).catch(() => null)
          : Promise.resolve(null);

        const items = Array.isArray(data) ? data : data ? [data] : [];
        let resData: any = null;
        try {
          const res = await fetch(`/api/reports/submit?t=${Date.now()}`, {
            method: 'POST',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ reportType, data, items }),
          });
          if (res.ok) {
            resData = await res.json();
            if (resData?.state) {
              this.mergeRemoteStateDirectly(resData.state);
            }
          }
        } catch {
          // fallback to Firebase if active
        }

        const fbRes = await fbPushPromise;
        if (fbRes?.success || resData) {
          const now = fbRes?.timestamp || resData?.syncedAt || new Date().toISOString();
          const isPersistent = Boolean(fbRes?.success) || resData?.persistent !== false;
          const storageBackend = fbRes?.success ? 'firebase-firestore' : resData?.storage;
          const warning = isPersistent ? undefined : resData?.persistenceWarning;
          this.saveSyncMeta({
            lastSyncedAt: now,
            status: isPersistent ? 'synced' : 'error',
            storage: storageBackend,
            persistent: isPersistent,
            warning,
          });
          window.dispatchEvent(
            new CustomEvent('so_thi_dua_cloud_pushed', {
              detail: {
                timestamp: now,
                persistent: isPersistent,
                storage: storageBackend,
                warning,
              },
            })
          );
          window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
        }
      }
      return { success: true, message: 'Đã gửi báo cáo thành công' };
    } catch (e: any) {
      return { success: false, message: e?.message || 'Lỗi gửi báo cáo' };
    }
  },
  approveViolation(violationId: string, approvedBy: string = 'VÕ VĂN TRIẾT (GVCN)'): void {
    const violations = this.getViolations();
    const target = violations.find((v) => v.id === violationId);
    if (!target) return;

    // Tránh duyệt chồng lấn trên cùng thiết bị
    if (target.status === 'Đã duyệt' || target.status === 'Đã xử lý') {
      return;
    }

    const updated = violations.map((v) => {
      if (v.id === violationId) {
        return {
          ...v,
          status: 'Đã duyệt' as const,
          approvedBy,
          approvedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
        };
      }
      return v;
    });

    this.saveViolations(updated);

    // Ghi nhận điểm phạt với reportId xác định để chống cộng/trừ trùng lặp
    let logs = this.getCompetitionLogs();
    logs = logs.filter((l) => !isLogMatchingViolationHelper(l, target));
    this.saveCompetitionLogs(logs);

    this.addCompetitionScore({
      id: `log-vio-${target.id}`,
      reportId: target.id,
      classId: target.classId,
      studentId: target.studentId,
      studentName: target.studentName,
      group: target.group,
      date: target.date,
      title: `[Duyệt từ Cán bộ lớp] Vi phạm: ${target.type} - ${target.content}`,
      type: 'penalty',
      points: -Math.abs(target.pointsDeducted),
      category: 'discipline',
      note: `Duyệt báo cáo của ${target.reportedBy}`,
      recordedBy: approvedBy,
    });

    this.addAuditLog('GVCN Duyệt vi phạm', `GVCN đã duyệt vi phạm của ${target.studentName} do ${target.reportedBy} gửi`);

    // Gửi lệnh duyệt atomic lên máy chủ để khóa trạng thái và đồng bộ tức thì cho tất cả thiết bị
    if (typeof window !== 'undefined') {
      fetch('/api/reports/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportType: 'violation',
          reportId: violationId,
          approvedBy,
          overridePoints: target.pointsDeducted,
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data?.state) {
            this.mergeRemoteStateDirectly(data.state);
          }
        })
        .catch((err) => console.warn('[Approve Violation API Error]', err));
    }
  },
  rejectViolation(violationId: string, rejectedBy: string = 'VÕ VĂN TRIẾT (GVCN)'): void {
    const violations = this.getViolations();
    const target = violations.find((v) => v.id === violationId);
    if (!target) return;

    this.saveViolations(
      violations.map((v) => (v.id === violationId ? { ...v, status: 'Từ chối' as const } : v))
    );

    // Xóa triệt để mọi log vi phạm tương ứng
    let logs = this.getCompetitionLogs();
    logs = logs.filter((l) => !isLogMatchingViolationHelper(l, target));
    this.saveCompetitionLogs(logs);

    // Tính lại điểm ngay lập tức
    this.recalculateStudentScores();

    this.addAuditLog('GVCN Từ chối vi phạm', `GVCN từ chối báo cáo vi phạm của ${target.studentName}`);

    // Gửi lệnh từ chối lên máy chủ
    if (typeof window !== 'undefined') {
      fetch('/api/reports/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportType: 'violation',
          reportId: violationId,
          rejectedBy,
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data?.state) {
            this.mergeRemoteStateDirectly(data.state);
          }
        })
        .catch((err) => console.warn('[Reject Violation API Error]', err));
    }
  },
  updateViolation(violation: Violation): void {
    this.removeDeletedViolationIds([violation.id]);
    const updatedViolation: Violation = {
      ...violation,
      updatedAt: new Date().toISOString(),
    };
    const violations = this.getViolations();
    this.saveViolations(violations.map((v) => (v.id === violation.id ? updatedViolation : v)));

    // Đồng bộ vào lịch sử điểm thi đua (competitionLogs)
    const logId = `log-vio-${violation.id}`;
    let logs = this.getCompetitionLogs();
    const isEffective = violation.status === 'Đã duyệt' || violation.status === 'Đã xử lý';

    if (isEffective) {
      const pts = -Math.abs(Number(violation.pointsDeducted) || 0);
      // Xóa log cũ/trùng trước khi cập nhật
      logs = logs.filter((l) => !isLogMatchingViolationHelper(l, violation));
      logs.unshift({
        id: logId,
        reportId: violation.id,
        classId: violation.classId || this.getClassInfo().id || 'cls-11a2',
        studentId: violation.studentId,
        studentName: violation.studentName,
        group: violation.group,
        date: violation.date,
        title: `Vi phạm: ${violation.type} - ${violation.content}`,
        type: 'penalty',
        points: pts,
        category: 'discipline',
        note: violation.note || 'GVCN điều chỉnh điểm vi phạm',
        recordedBy: this.getClassInfo().homeroomTeacher || 'GVCN',
        createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
      });
    } else {
      // Trạng thái từ chối hoặc chờ duyệt -> không trừ điểm, xóa triệt để mọi log vi phạm này
      logs = logs.filter((l) => !isLogMatchingViolationHelper(l, violation));
    }
    this.saveCompetitionLogs(logs);

    // Tính toán lại chính xác điểm số học sinh ngay tức thì
    this.recalculateStudentScores();

    this.addAuditLog(
      'GVCN điều chỉnh điểm vi phạm',
      `Đã cập nhật vi phạm của ${violation.studentName} (-${violation.pointsDeducted}đ, ${violation.status})`
    );

    // Đồng bộ lên máy chủ tức thời
    if (typeof window !== 'undefined') {
      fetch('/api/reports/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportType: 'violation',
          report: updatedViolation,
          updatedBy: this.getClassInfo().homeroomTeacher || 'GVCN',
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data?.state) this.mergeRemoteStateDirectly(data.state);
        })
        .catch((err) => console.warn('[Update Violation API Error]', err));
    }
  },
  deleteViolation(violationId: string): void {
    this.addDeletedViolationId(violationId);
    const violations = this.getViolations();
    const target = violations.find((v) => v.id === violationId);
    this.saveViolations(violations.filter((v) => v.id !== violationId));

    // Xóa triệt để khỏi lịch sử điểm thi đua (competitionLogs)
    let logs = this.getCompetitionLogs();
    logs = logs.filter((l) => !isLogMatchingViolationHelper(l, target || { id: violationId }));
    this.saveCompetitionLogs(logs);

    // Phục hồi lại điểm số chuẩn xác cho học sinh
    this.recalculateStudentScores();

    if (target) {
      this.addAuditLog(
        'GVCN xóa điểm trừ vi phạm',
        `Đã xóa bản ghi vi phạm (-${target.pointsDeducted}đ) của học sinh ${target.studentName}, phục hồi điểm số.`
      );
    }

    // Đồng bộ lệnh xóa lên máy chủ
    if (typeof window !== 'undefined') {
      fetch('/api/reports/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportType: 'violation',
          reportId: violationId,
          deletedBy: this.getClassInfo().homeroomTeacher || 'GVCN',
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data?.state) this.mergeRemoteStateDirectly(data.state);
        })
        .catch((err) => console.warn('[Delete Violation API Error]', err));
    }
  },

  appealViolation(violationId: string, appealReason: string, appealedBy: string): void {
    const violations = this.getViolations();
    const target = violations.find((v) => v.id === violationId);
    if (!target) return;

    const updated = violations.map((v) => {
      if (v.id === violationId) {
        return {
          ...v,
          appealed: true,
          appealReason,
          appealedBy,
          appealedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
          appealStatus: 'pending' as const,
        };
      }
      return v;
    });

    this.saveViolations(updated);
    this.addAuditLog(
      'GVCN Khiếu nại nề nếp',
      `${appealedBy} gửi khiếu nại vi phạm của ${target.studentName}: "${appealReason}"`,
      appealedBy,
      'GVCN'
    );
  },

  respondToAppeal(
    violationId: string,
    accepted: boolean,
    responseNote: string,
    bchOfficerName: string = 'BCH Đoàn Trường'
  ): void {
    const violations = this.getViolations();
    const target = violations.find((v) => v.id === violationId);
    if (!target) return;

    const updated = violations.map((v) => {
      if (v.id === violationId) {
        return {
          ...v,
          appealStatus: (accepted ? 'accepted' : 'rejected') as 'accepted' | 'rejected',
          appealResponse: responseNote,
          status: accepted ? ('Từ chối' as const) : v.status,
          bchApproved: true,
        };
      }
      return v;
    });

    this.saveViolations(updated);

    // If appeal accepted, refund points
    if (accepted && target.pointsDeducted > 0) {
      this.addCompetitionScore({
        classId: target.classId,
        studentId: target.studentId,
        studentName: target.studentName,
        group: target.group,
        date: new Date().toISOString().substring(0, 10),
        title: `[BCH Chấp thuận giải trình] Hoàn lại điểm: ${target.type}`,
        type: 'bonus',
        points: Math.abs(target.pointsDeducted),
        category: 'discipline',
        note: `BCH Đoàn trường chấp thuận khiếu nại: ${responseNote || target.appealReason}`,
        recordedBy: bchOfficerName,
      });
    }

    this.addAuditLog(
      'BCH Xử lý giải trình',
      `${bchOfficerName} ${accepted ? 'CHẤP THUẬN (Hoàn điểm)' : 'BÁC BỎ'} khiếu nại của lớp cho học sinh ${target.studentName}`,
      bchOfficerName,
      'BCH'
    );
  },

  // Achievements
  getAchievements(): Achievement[] {
    const list = getItem<Achievement[]>(STORAGE_KEYS.ACHIEVEMENTS, INITIAL_ACHIEVEMENTS);
    let changed = false;
    const normalized = list.map((a) => {
      const isLopPhoHocTap =
        a.reporterRole === 'Lớp phó học tập' ||
        a.reportedBy?.includes('Lớp phó học tập') ||
        (a.description && a.description.toLowerCase().includes('về học tập lớp học') && a.group === 'Tổ 1');

      let item = a;
      if (isLopPhoHocTap && (a.group === 'Tổ 1' || a.studentName === 'Tập thể Tổ 1' || a.title?.includes('Tổ 1') || a.title?.includes('của Tổ 1'))) {
        changed = true;
        item = {
          ...item,
          studentName: 'Tập thể Lớp',
          group: 'Toàn lớp',
          title: item.title
            ? item.title.replace(/của Tổ 1/g, 'của Tập thể Lớp').replace(/Tập thể Tổ 1/g, 'Tập thể Lớp').replace(/Tổ 1/g, 'Tập thể Lớp')
            : 'Báo cáo nề nếp & học tập chung của Tập thể Lớp (Đánh giá: Tốt)',
          category: 'Học tập',
        };
      }

      // QUY TẮC THI ĐUA: Báo cáo cho Tập thể Lớp KHÔNG cộng thêm điểm (pointsBonus = 0)
      // do điểm hồng / khen thưởng của học sinh đã được cộng trực tiếp cho từng Tổ
      if (item.group === 'Toàn lớp' || item.studentName === 'Tập thể Lớp') {
        if (item.pointsBonus !== 0) {
          changed = true;
          item = {
            ...item,
            pointsBonus: 0,
          };
        }
      }

      return item;
    });

    if (changed) {
      setItem(STORAGE_KEYS.ACHIEVEMENTS, normalized);
    }
    return sortRecordsByEventDate(normalized, 'desc');
  },
  saveAchievements(achievements: Achievement[]): void {
    setItem(STORAGE_KEYS.ACHIEVEMENTS, achievements);
    this.scheduleCloudSync(0);
  },
  addAchievement(achievement: Omit<Achievement, 'id' | 'createdAt'>): Achievement {
    const achievements = this.getAchievements();
    const isWholeClass = achievement.group === 'Toàn lớp' || achievement.studentName === 'Tập thể Lớp';
    const effectivePointsBonus = isWholeClass ? 0 : achievement.pointsBonus;
    const nowIso = new Date().toISOString();

    const newAchievement: Achievement = {
      ...achievement,
      classId: achievement.classId || this.getClassInfo().id || 'cls-11a2',
      pointsBonus: effectivePointsBonus,
      id: `ach-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
      createdAt: nowIso.replace('T', ' ').substring(0, 19),
      updatedAt: nowIso,
    };
    this.saveAchievements([newAchievement, ...achievements]);

    // If already approved/granted, add score bonus immediately with deterministic ID/reportId BEFORE remote submit
    if (newAchievement.status === 'Đã duyệt' || !newAchievement.status) {
      if (effectivePointsBonus > 0 && !isWholeClass) {
        this.addCompetitionScore({
          id: `log-ach-${newAchievement.id}`,
          reportId: newAchievement.id,
          classId: newAchievement.classId,
          studentId: achievement.studentId,
          studentName: achievement.studentName,
          group: achievement.group,
          date: achievement.date,
          title: `Thành tích: ${achievement.title}`,
          type: 'bonus',
          points: effectivePointsBonus,
          category: 'activities',
          note: achievement.description,
          recordedBy: achievement.reportedBy || 'Hệ thống Khen thưởng',
        });
      }
    }

    // Send direct report to server immediately (atomic & instant sync)
    this.submitOfficerReport('achievement', newAchievement);

    this.addAuditLog(
      'Ghi nhận khen thưởng',
      isWholeClass
        ? `${achievement.reportedBy || 'Cán bộ lớp'} gửi báo cáo nề nếp tập thể lớp (Ghi nhận thông tin, không cộng thêm điểm do đã cộng cho tổ)`
        : `${achievement.reportedBy || 'GVCN'} đề xuất khen thưởng: ${achievement.studentName} (+${effectivePointsBonus}đ)`
    );

    return newAchievement;
  },
  batchAddAchievements(achievements: Omit<Achievement, 'id' | 'createdAt'>[]): Achievement[] {
    if (!achievements || achievements.length === 0) return [];
    const currentAchievements = this.getAchievements();
    const nowStr = new Date().toISOString().replace('T', ' ').substring(0, 19);
    const addedAchievements: Achievement[] = [];
    const scoreLogsToAdd: (Omit<CompetitionLog, 'id' | 'createdAt'> & { id?: string; reportId?: string })[] = [];

    for (const a of achievements) {
      const isWholeClass = a.group === 'Toàn lớp' || a.studentName === 'Tập thể Lớp';
      const effectivePointsBonus = isWholeClass ? 0 : a.pointsBonus;
      const newAch: Achievement = {
        ...a,
        pointsBonus: effectivePointsBonus,
        id: `ach-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
        createdAt: nowStr,
      };
      addedAchievements.push(newAch);

      if (newAch.status === 'Đã duyệt' || !newAch.status) {
        if (effectivePointsBonus > 0 && !isWholeClass) {
          scoreLogsToAdd.push({
            id: `log-ach-${newAch.id}`,
            reportId: newAch.id,
            classId: a.classId,
            studentId: a.studentId,
            studentName: a.studentName,
            group: a.group,
            date: a.date,
            title: `Thành tích: ${a.title}`,
            type: 'bonus',
            points: effectivePointsBonus,
            category: 'activities',
            note: a.description,
            recordedBy: a.reportedBy || 'Hệ thống Khen thưởng',
          });
        }
      }
    }

    this.saveAchievements([...addedAchievements, ...currentAchievements]);

    if (scoreLogsToAdd.length > 0) {
      this.batchAddCompetitionScores(scoreLogsToAdd);
    }

    this.addAuditLog(
      'Ghi nhận khen thưởng',
      `Ghi nhận khen thưởng cho ${addedAchievements.length} học sinh (${addedAchievements.map((a) => a.studentName).slice(0, 3).join(', ')}${addedAchievements.length > 3 ? '...' : ''})`
    );

    // Gửi trực tiếp lên máy chủ để đồng bộ tức thì cho GVCN
    this.submitOfficerReport('achievement', addedAchievements);
    this.scheduleCloudSync(100);
    return addedAchievements;
  },
  approveAchievement(achievementId: string, approvedBy: string = 'VÕ VĂN TRIẾT (GVCN)'): void {
    const achievements = this.getAchievements();
    const target = achievements.find((a) => a.id === achievementId);
    if (!target) return;

    // Tránh duyệt chồng lấn trên cùng thiết bị
    if (target.status === 'Đã duyệt') {
      return;
    }

    const updated = achievements.map((a) => {
      if (a.id === achievementId) {
        return {
          ...a,
          status: 'Đã duyệt' as const,
          approvedBy,
          approvedAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
        };
      }
      return a;
    });

    this.saveAchievements(updated);

    const isWholeClass = target.group === 'Toàn lớp' || target.studentName === 'Tập thể Lớp' || target.studentName === 'Tập thể Lớp 11A2';

    // Apply score bonus now với reportId xác định để chống trùng lặp điểm
    if (target.pointsBonus > 0 && !isWholeClass) {
      this.addCompetitionScore({
        id: `log-ach-${target.id}`,
        reportId: target.id,
        classId: target.classId,
        studentId: target.studentId,
        studentName: target.studentName,
        group: target.group,
        date: target.date,
        title: `[Duyệt từ Cán bộ lớp] Khen thưởng: ${target.title}`,
        type: 'bonus',
        points: target.pointsBonus,
        category: 'activities',
        note: `Duyệt đề xuất của ${target.reportedBy}`,
        recordedBy: approvedBy,
      });
    }

    this.addAuditLog(
      'GVCN Duyệt khen thưởng',
      isWholeClass
        ? `GVCN đã duyệt ghi nhận báo cáo tập thể lớp do ${target.reportedBy} gửi (Không cộng thêm điểm do đã cộng cho tổ)`
        : `GVCN đã duyệt khen thưởng cho ${target.studentName} (+${target.pointsBonus}đ)`
    );

    // Gửi lệnh duyệt atomic lên máy chủ để khóa trạng thái và đồng bộ tức thì cho tất cả thiết bị
    if (typeof window !== 'undefined') {
      fetch('/api/reports/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportType: 'achievement',
          reportId: achievementId,
          approvedBy,
          overridePoints: target.pointsBonus,
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data?.state) {
            this.mergeRemoteStateDirectly(data.state);
          }
        })
        .catch((err) => console.warn('[Approve Achievement API Error]', err));
    }
  },
  rejectAchievement(achievementId: string, rejectedBy: string = 'VÕ VĂN TRIẾT (GVCN)'): void {
    const achievements = this.getAchievements();
    const target = achievements.find((a) => a.id === achievementId);
    if (!target) return;

    this.saveAchievements(
      achievements.map((a) => (a.id === achievementId ? { ...a, status: 'Từ chối' as const } : a))
    );

    // Xóa triệt để mọi log thi đua tương ứng (bao gồm cả log cũ không có reportId)
    let logs = this.getCompetitionLogs();
    logs = logs.filter((l) => !isLogMatchingAchievementHelper(l, target));
    this.saveCompetitionLogs(logs);

    // Tính lại điểm số ngay lập tức
    this.recalculateStudentScores();

    this.addAuditLog('GVCN Từ chối khen thưởng', `GVCN từ chối khen thưởng cho ${target.studentName}`);

    // Gửi lệnh từ chối lên máy chủ
    if (typeof window !== 'undefined') {
      fetch('/api/reports/reject', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportType: 'achievement',
          reportId: achievementId,
          rejectedBy,
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data?.state) {
            this.mergeRemoteStateDirectly(data.state);
          }
        })
        .catch((err) => console.warn('[Reject Achievement API Error]', err));
    }
  },
  updateAchievement(achievement: Achievement): void {
    this.removeDeletedAchievementIds([achievement.id]);
    const updatedAchievement: Achievement = {
      ...achievement,
      updatedAt: new Date().toISOString(),
    };
    const achievements = this.getAchievements();
    this.saveAchievements(achievements.map((a) => (a.id === achievement.id ? updatedAchievement : a)));

    // Đồng bộ vào lịch sử điểm thi đua (competitionLogs)
    const logId = `log-ach-${achievement.id}`;
    let logs = this.getCompetitionLogs();
    const isEffective = achievement.status === 'Đã duyệt' || !achievement.status;

    // Xóa mọi log cũ trùng khớp với thành tích này trước khi cập nhật
    logs = logs.filter((l) => !isLogMatchingAchievementHelper(l, achievement));

    if (isEffective) {
      const isWholeClass = achievement.group === 'Toàn lớp' || achievement.studentName === 'Tập thể Lớp' || achievement.studentName === 'Tập thể Lớp 11A2';
      const pts = isWholeClass ? 0 : Math.abs(Number(achievement.pointsBonus) || 0);
      logs.unshift({
        id: logId,
        reportId: achievement.id,
        classId: achievement.classId || this.getClassInfo().id || 'cls-11a2',
        studentId: achievement.studentId,
        studentName: achievement.studentName,
        group: achievement.group,
        date: achievement.date,
        title: `Khen thưởng: ${achievement.title}`,
        type: 'bonus',
        points: pts,
        category: 'achievement',
        note: achievement.description || 'GVCN điều chỉnh điểm khen thưởng',
        recordedBy: this.getClassInfo().homeroomTeacher || 'GVCN',
        createdAt: new Date().toISOString().replace('T', ' ').substring(0, 19),
      });
    }
    this.saveCompetitionLogs(logs);

    // Tính toán lại chuẩn xác điểm số học sinh
    this.recalculateStudentScores();

    this.addAuditLog(
      'GVCN điều chỉnh điểm thưởng',
      `Đã cập nhật khen thưởng của ${achievement.studentName} (+${achievement.pointsBonus}đ, ${achievement.status || 'Đã duyệt'})`
    );

    // Đồng bộ lên máy chủ
    if (typeof window !== 'undefined') {
      fetch('/api/reports/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportType: 'achievement',
          report: updatedAchievement,
          updatedBy: this.getClassInfo().homeroomTeacher || 'GVCN',
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data?.state) this.mergeRemoteStateDirectly(data.state);
        })
        .catch((err) => console.warn('[Update Achievement API Error]', err));
    }
  },
  deleteAchievement(achievementId: string): void {
    this.addDeletedAchievementId(achievementId);
    const achievements = this.getAchievements();
    const target = achievements.find((a) => a.id === achievementId);
    this.saveAchievements(achievements.filter((a) => a.id !== achievementId));

    // Xóa triệt để khỏi lịch sử điểm thi đua (competitionLogs)
    let logs = this.getCompetitionLogs();
    logs = logs.filter((l) => !isLogMatchingAchievementHelper(l, target || { id: achievementId }));
    this.saveCompetitionLogs(logs);

    // Phục hồi lại điểm số chuẩn xác cho học sinh
    this.recalculateStudentScores();

    if (target) {
      this.addAuditLog(
        'GVCN xóa điểm thưởng',
        `Đã xóa bản ghi khen thưởng (+${target.pointsBonus}đ) của học sinh ${target.studentName}, hoàn lại điểm số.`
      );
    }

    // Đồng bộ lệnh xóa lên máy chủ
    if (typeof window !== 'undefined') {
      fetch('/api/reports/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportType: 'achievement',
          reportId: achievementId,
          deletedBy: this.getClassInfo().homeroomTeacher || 'GVCN',
        }),
      })
        .then((res) => res.json())
        .then((data) => {
          if (data?.state) this.mergeRemoteStateDirectly(data.state);
        })
        .catch((err) => console.warn('[Delete Achievement API Error]', err));
    }
  },

  // Notifications
  getNotifications(): NotificationItem[] {
    const raw = getItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, INITIAL_NOTIFICATIONS);
    const notifications = Array.isArray(raw) ? raw : INITIAL_NOTIFICATIONS;

    let hasChanges = false;
    const healed = notifications.map((n) => {
      const isAppt =
        n.type === 'Quyết định Bổ nhiệm' ||
        n.title?.toLowerCase().includes('bổ nhiệm') ||
        n.title?.toLowerCase().includes('quyết định') ||
        n.title?.toLowerCase().includes('miễn nhiệm');

      if (isAppt) {
        let changed = false;
        const updated = { ...n };
        if (!updated.author) {
          updated.author = updated.sender || 'Võ Văn Triết (GVCN 11A2)';
          changed = true;
        }
        if (!updated.publishedDate) {
          updated.publishedDate = updated.date || '2026-09-07';
          changed = true;
        }
        if (!updated.expiresDate) {
          updated.expiresDate = '2027-05-31';
          changed = true;
        }
        if (!updated.targetAudience) {
          updated.targetAudience = 'both';
          changed = true;
        }
        if (updated.type !== 'Quyết định Bổ nhiệm') {
          updated.type = 'Quyết định Bổ nhiệm';
          changed = true;
        }
        if (!updated.priority || updated.priority === 'normal') {
          updated.priority = 'high';
          changed = true;
        }
        if (changed) {
          hasChanges = true;
          return updated;
        }
      }
      return n;
    });

    // Ensure Master Appointment Decision exists on the notice board
    const hasMaster = healed.some(
      (n) =>
        n.id === 'notif-master-appointment-11a2' ||
        n.title?.toLowerCase().includes('chuẩn y & bổ nhiệm ban cán sự lớp')
    );

    if (!hasMaster) {
      const masterDecision: NotificationItem = {
        id: 'notif-master-appointment-11a2',
        classId: 'cls-11a2',
        title: '📜 QUYẾT ĐỊNH SỐ 01/QĐ-BNS-11A2: Chuẩn y & Bổ nhiệm Ban Cán sự Lớp 11A2 (Năm học 2026 - 2027)',
        content: `Căn cứ Điều lệ trường Trung học Phổ thông và Quyết định phân công nhiệm vụ giáo viên chủ nhiệm năm học 2026 - 2027;\nCăn cứ Quyết định số 88/QĐ-THPTQT về việc ban hành Quy chế tính điểm thi đua và rèn luyện nề nếp học sinh;\nXét phẩm chất đạo đức, tinh thần trách nhiệm và năng lực cán bộ lớp của học sinh;\n\nGIÁO VIÊN CHỦ NHIỆM QUYẾT ĐỊNH:\nĐiều 1. Chuẩn y kết quả bầu cử và chính thức bổ nhiệm Ban Cán sự Lớp 11A2 năm học 2026 - 2027 gồm các em:\n• Lớp trưởng: Nguyễn Thị Tú Quyên (Phụ trách chung toàn diện phong trào và nề nếp lớp)\n• Lớp phó học tập: Nguyễn Quốc Khang (Theo dõi bài vở, phụ trách truy bài 15 phút đầu giờ và học nhóm)\n• Lớp phó kỷ luật: Nguyễn Đông Hạo (Theo dõi chuyên cần, đồng phục, kỷ cương giờ tự quản)\n• Lớp phó phong trào: Nguyễn Duy Dung (Phụ trách văn nghệ, thể dục thể thao, hoạt động Đoàn)\n• Lớp phó lao động: Ngô Phúc Điền (Phụ trách phân công vệ sinh, trực nhật và bảo quản tài sản lớp)\n• Bí thư Chi đoàn: Nguyễn Phú Trọng (Phụ trách công tác Đoàn Thanh niên và phong trào thanh niên)\n• Thủ quỹ lớp: Nguyễn Thị Kim Ngân (Quản lý các khoản thu chi quỹ lớp, công khai tài chính định kỳ)\n• Ban thi đua - Sao đỏ: Phan Nguyễn Thị Chin Hee (Chấm điểm thi đua, theo dõi chéo và kiểm tra tác phong)\n• Tổ trưởng Tổ 1: Trần Văn Khang\n• Tổ trưởng Tổ 2: Nguyễn Trí Khải\n• Tổ trưởng Tổ 3: Trần Phạm Ngọc Thảo\n• Tổ trưởng Tổ 4: Trần Hà Phương Uyên\n\nĐiều 2. Các học sinh có tên tại Điều 1 được cấp tài khoản và quyền truy cập Cổng Cán Bộ Lớp để điểm danh, ghi nhận vi phạm/tuyên dương và gửi báo cáo định kỳ cho GVCN.\nĐiều 3. Quyết định có hiệu lực thi hành kể từ ngày ký cho đến hết năm học 2026 - 2027. Toàn thể học sinh lớp 11A2 có trách nhiệm chấp hành sự phân công của Ban cán sự lớp.`,
        publishedDate: '2026-09-07',
        expiresDate: '2027-05-31',
        targetAudience: 'both',
        priority: 'urgent',
        type: 'Quyết định Bổ nhiệm',
        author: 'Võ Văn Triết (GVCN 11A2)',
        sender: 'Võ Văn Triết',
        senderRole: 'GVCN',
        readBy: [],
      };
      healed.unshift(masterDecision);
      hasChanges = true;
    }

    if (hasChanges) {
      setItem(STORAGE_KEYS.NOTIFICATIONS, healed);
    }
    return healed;
  },
  saveNotifications(notifications: NotificationItem[]): void {
    setItem(STORAGE_KEYS.NOTIFICATIONS, notifications);
    this.scheduleCloudSync();
  },
  isNotificationWithin7Days(notif: NotificationItem, referenceDate?: Date): boolean {
    const dateStr = notif.publishedDate || notif.date;
    if (!dateStr) return true;
    const now = referenceDate || new Date();
    const notifDate = new Date(dateStr);
    if (isNaN(notifDate.getTime())) return true;
    const diffMs = now.getTime() - notifDate.getTime();
    const diffDays = diffMs / (1000 * 60 * 60 * 24);
    // <= 7 days is considered recent/active; > 7 days is older than 7 days
    return diffDays <= 7.0;
  },
  addNotification(notification: Omit<NotificationItem, 'id' | 'readBy'>): NotificationItem {
    const notifications = this.getNotifications();
    const newNotification: NotificationItem = {
      ...notification,
      id: `notif-${Date.now()}`,
      readBy: [],
    };
    this.saveNotifications([newNotification, ...notifications]);
    this.addAuditLog('Tạo thông báo', `Đăng thông báo: ${newNotification.title}`);
    return newNotification;
  },
  markNotificationRead(notificationId: string, userId: string): void {
    const notifications = this.getNotifications();
    const target = notifications.find((n) => n.id === notificationId);
    if (target && !target.readBy.includes(userId)) {
      target.readBy.push(userId);
      this.saveNotifications(notifications);
    }
  },
  deleteNotification(notificationId: string): void {
    const notifications = this.getNotifications();
    this.saveNotifications(notifications.filter((n) => n.id !== notificationId));
  },
  toggleNotificationCompleted(notificationId: string, teacherName = 'Võ Văn Triết (GVCN)'): void {
    const notifications = this.getNotifications();
    const target = notifications.find((n) => n.id === notificationId);
    if (!target) return;
    const nextStatus = !target.isCompleted;
    target.isCompleted = nextStatus;
    if (nextStatus) {
      target.completedAt = new Date().toISOString().replace('T', ' ').substring(0, 16);
      target.completedByTeacher = teacherName;
      this.addAuditLog('Hoàn tất thông báo', `GVCN đánh dấu thông tin "${target.title}" đã thực hiện xong.`);
    } else {
      target.completedAt = undefined;
      target.completedByTeacher = undefined;
      this.addAuditLog('Mở lại thông báo', `GVCN mở lại trạng thái đang thực hiện cho thông tin "${target.title}".`);
    }
    this.saveNotifications(notifications);
  },

  // Assignments
  getAssignments(): AssignmentItem[] {
    const rawData = localStorage.getItem(STORAGE_KEYS.ASSIGNMENTS);
    if (rawData === null || rawData === undefined) {
      setItem(STORAGE_KEYS.ASSIGNMENTS, INITIAL_ASSIGNMENTS);
      return INITIAL_ASSIGNMENTS;
    }
    const raw = getItem<AssignmentItem[]>(STORAGE_KEYS.ASSIGNMENTS, []);
    if (!Array.isArray(raw)) return [];
    const deletedIds = new Set(
      this.getDeletedAssignmentIds().map((id) => String(id).trim().toLowerCase())
    );
    return raw.filter((a) => !deletedIds.has(String(a.id || '').trim().toLowerCase()));
  },
  saveAssignments(assignments: AssignmentItem[]): void {
    setItem(STORAGE_KEYS.ASSIGNMENTS, assignments);
    this.scheduleCloudSync();
  },
  addAssignment(assignment: Omit<AssignmentItem, 'id' | 'completedBy'>): AssignmentItem {
    const assignments = this.getAssignments();
    const newAssignment: AssignmentItem = {
      ...assignment,
      id: `asg-${Date.now()}`,
      completedBy: [],
    };
    this.saveAssignments([newAssignment, ...assignments]);
    this.addAuditLog('Giao nhiệm vụ', `Tạo nhiệm vụ: ${newAssignment.title}`);
    return newAssignment;
  },
  toggleStudentAssignment(assignmentId: string, studentId: string, note?: string): void {
    const assignments = this.getAssignments();
    const target = assignments.find((a) => a.id === assignmentId);
    if (!target) return;

    const existingIdx = target.completedBy.findIndex((c) => (typeof c === 'string' ? c === studentId : c.studentId === studentId));
    if (existingIdx >= 0) {
      target.completedBy.splice(existingIdx, 1);
    } else {
      target.completedBy.push({
        studentId,
        completedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
        note,
      });
    }
    this.saveAssignments(assignments);
  },
  deleteAssignment(assignmentId: string): void {
    if (!assignmentId) return;
    const cleanId = String(assignmentId).trim();
    this.addDeletedAssignmentId(cleanId);
    const assignments = this.getAssignments();
    const target = assignments.find(
      (a) => a.id === cleanId || String(a.id).toLowerCase() === cleanId.toLowerCase()
    );
    const filtered = assignments.filter(
      (a) => a.id !== cleanId && String(a.id).toLowerCase() !== cleanId.toLowerCase()
    );
    this.saveAssignments(filtered);
    this.addAuditLog('Xóa nhiệm vụ', `Đã xóa nhiệm vụ: ${target?.title || cleanId}`);
  },
  deleteAssignments(assignmentIds: string[]): void {
    if (!assignmentIds || assignmentIds.length === 0) return;
    const cleanIds = assignmentIds.map((id) => String(id).trim());
    cleanIds.forEach((id) => this.addDeletedAssignmentId(id));
    const idsSet = new Set(cleanIds.map((id) => id.toLowerCase()));
    const assignments = this.getAssignments();
    const targets = assignments.filter((a) => idsSet.has(String(a.id || '').trim().toLowerCase()));
    const filtered = assignments.filter((a) => !idsSet.has(String(a.id || '').trim().toLowerCase()));
    this.saveAssignments(filtered);
    this.addAuditLog('Xóa nhiệm vụ cũ', `Đã xóa ${targets.length} nhiệm vụ hết hạn khỏi hệ thống`);
  },
  toggleAssignmentCompleted(assignmentId: string, teacherName = 'Võ Văn Triết (GVCN)'): void {
    const assignments = this.getAssignments();
    const target = assignments.find((a) => a.id === assignmentId);
    if (!target) return;
    const nextStatus = !target.isCompleted;
    target.isCompleted = nextStatus;
    if (nextStatus) {
      target.completedAt = new Date().toISOString().replace('T', ' ').substring(0, 16);
      this.addAuditLog('Hoàn thành nhiệm vụ', `GVCN đánh dấu nhiệm vụ "${target.title}" đã thực hiện xong.`);
    } else {
      target.completedAt = undefined;
      this.addAuditLog('Mở lại nhiệm vụ', `GVCN mở lại nhiệm vụ "${target.title}".`);
    }
    this.saveAssignments(assignments);
  },

  // GVCN Preference: Lọc bỏ thông tin đã thực hiện xong
  getFilterCompletedInfo(): boolean {
    return getItem<boolean>(STORAGE_KEYS.FILTER_COMPLETED_INFO, false);
  },
  setFilterCompletedInfo(hide: boolean): void {
    setItem(STORAGE_KEYS.FILTER_COMPLETED_INFO, hide);
  },

  getDeletedAccountUsernames(): string[] {
    return getItem<string[]>(STORAGE_KEYS.DELETED_ACCOUNT_USERNAMES, []);
  },
  saveDeletedAccountUsernames(usernames: string[]): void {
    setItem(STORAGE_KEYS.DELETED_ACCOUNT_USERNAMES, usernames);
  },

  // User Accounts & Password Management
  getAccounts(): UserAccount[] {
    const raw = getItem<UserAccount[]>(STORAGE_KEYS.ACCOUNTS, []);
    let filtered: UserAccount[] = [];

    if (!Array.isArray(raw) || raw.length === 0) {
      filtered = generateInitialAccounts();
    } else {
      const deletedIds = this.getDeletedStudentIds();
      const deletedUsernames = this.getDeletedAccountUsernames();
      filtered = raw.filter(
        (a) =>
          !deletedIds.includes(a.studentId || '') &&
          !deletedIds.includes(a.studentCode || '') &&
          !deletedIds.includes(a.username || '') &&
          !deletedUsernames.includes((a.username || '').toLowerCase())
      );
    }

    const deletedIds = this.getDeletedStudentIds();
    const deletedUsernames = this.getDeletedAccountUsernames();

    // Auto-sync missing initial staff accounts, EXCEPT those explicitly deleted by Admin
    const initialStaff = generateInitialAccounts().filter((a) => a.role === 'BGH' || a.role === 'GVCN');
    let hasChanges = !Array.isArray(raw) || raw.length === 0 || filtered.length !== raw.length;

    for (const staff of initialStaff) {
      const staffUser = staff.username.toLowerCase();
      const isDeleted = deletedUsernames.includes(staffUser);
      const exists = filtered.some((a) => a.username.toLowerCase() === staffUser);
      if (!exists && !isDeleted) {
        filtered.push(staff);
        hasChanges = true;
      }
    }

    // Auto-sync missing student accounts for all active students
    const currentStudents = this.getStudents();
    const allClasses = this.getAllClasses();
    const defaultClass = this.getClassInfo();

    for (const st of currentStudents) {
      if (deletedIds.includes(st.id) || deletedIds.includes(st.studentCode)) continue;
      const cleanStCode = (st.studentCode || '').toLowerCase().trim();
      const cleanStId = (st.id || '').toLowerCase().trim();

      const exists = filtered.some(
        (a) =>
          (a.studentId && a.studentId.toLowerCase().trim() === cleanStId) ||
          (a.studentCode && a.studentCode.toLowerCase().trim() === cleanStCode) ||
          (a.username && a.username.toLowerCase().trim() === cleanStCode) ||
          (a.id && a.id.toLowerCase().trim() === `acc-hs-${cleanStId}`)
      );

      if (!exists) {
        const targetClass = allClasses.find((c) => c.id === st.classId) || defaultClass;
        filtered.push({
          id: `acc-hs-${st.id}`,
          username: st.studentCode,
          password: '123456',
          fullName: st.fullName,
          role: (st.officerRole ? 'CANBOLOP' : 'HOCSINH') as UserRole,
          officerRole: st.officerRole,
          studentId: st.id,
          studentCode: st.studentCode,
          classId: st.classId || targetClass.id,
          className: targetClass.name,
          phoneNumber: st.phoneNumber || st.fatherPhone || st.motherPhone,
          lastUpdated: new Date().toISOString().substring(0, 10),
          updatedBy: `GVCN ${targetClass.homeroomTeacher || 'Chủ nhiệm'}`,
        });
        hasChanges = true;
      }
    }

    // Ensure all existing student and officer accounts stay aligned with current student IDs
    filtered.forEach((a) => {
      if (a.role === 'CANBOLOP' || a.role === 'HOCSINH') {
        const cleanStCode = (a.studentCode || a.username || '').toLowerCase().trim();
        const matchedSt = currentStudents.find(
          (s) =>
            (cleanStCode && s.studentCode?.toLowerCase().trim() === cleanStCode) ||
            s.id === a.studentId ||
            (s.fullName && a.fullName && s.fullName.toLowerCase().trim() === a.fullName.toLowerCase().trim())
        );
        if (matchedSt) {
          if (a.studentId !== matchedSt.id) {
            a.studentId = matchedSt.id;
            a.id = `acc-hs-${matchedSt.id}`;
            hasChanges = true;
          }
          if (matchedSt.studentCode && a.studentCode !== matchedSt.studentCode) {
            a.studentCode = matchedSt.studentCode;
            hasChanges = true;
          }
        }
      }
    });

    if (hasChanges) {
      setItem(STORAGE_KEYS.ACCOUNTS, filtered);
    }
    return filtered;
  },

  saveAccounts(accounts: UserAccount[]): void {
    setItem(STORAGE_KEYS.ACCOUNTS, accounts);
    this.scheduleCloudSync();
  },

  async updateAccountPassword(accountIdOrUsername: string, newPassword: string, updatedBy: string): Promise<boolean> {
    const accounts = this.getAccounts();
    const rawKey = accountIdOrUsername.trim();
    const cleanKey = rawKey.toLowerCase();
    const cleanPass = newPassword.trim();
    const strippedId = cleanKey.replace(/^acc-hs-/, '').replace(/^acc-gvcn-/, '').replace(/^acc-bch-/, '').replace(/^acc-bgh-/, '').replace(/^acc-/, '');

    let idx = accounts.findIndex((a) => {
      const aId = (a.id || '').toLowerCase();
      const aUser = (a.username || '').toLowerCase();
      const aStCode = (a.studentCode || '').toLowerCase();
      const aStId = (a.studentId || '').toLowerCase();

      return (
        a.id === rawKey ||
        aId === cleanKey ||
        aUser === cleanKey ||
        aStCode === cleanKey ||
        aStId === cleanKey ||
        (strippedId && (aStId === strippedId || aStCode === strippedId || aUser === strippedId || aId === strippedId || aId === `acc-hs-${strippedId}`))
      );
    });

    // If account not found in accounts array, search students and dynamically create it
    if (idx < 0) {
      const allStudents = this.getStudents();
      const matchedStudent = allStudents.find((s) => {
        const sId = (s.id || '').toLowerCase();
        const sCode = (s.studentCode || '').toLowerCase();
        return (
          s.id === rawKey ||
          sId === cleanKey ||
          sCode === cleanKey ||
          (strippedId && (sId === strippedId || sCode === strippedId))
        );
      });

      if (matchedStudent) {
        const allClasses = this.getAllClasses();
        const targetClass = allClasses.find((c) => c.id === matchedStudent.classId) || this.getClassInfo();
        const newAcc: UserAccount = {
          id: `acc-hs-${matchedStudent.id}`,
          username: matchedStudent.studentCode,
          password: cleanPass,
          fullName: matchedStudent.fullName,
          role: (matchedStudent.officerRole ? 'CANBOLOP' : 'HOCSINH') as UserRole,
          officerRole: matchedStudent.officerRole,
          studentId: matchedStudent.id,
          studentCode: matchedStudent.studentCode,
          classId: matchedStudent.classId || targetClass.id,
          className: targetClass.name,
          phoneNumber: matchedStudent.phoneNumber || matchedStudent.fatherPhone || matchedStudent.motherPhone,
          lastUpdated: new Date().toISOString().substring(0, 10),
          updatedBy,
        };
        accounts.push(newAcc);
        idx = accounts.length - 1;
      } else {
        const allClasses = this.getAllClasses();
        const matchedClass = allClasses.find(
          (c) =>
            c.id === rawKey ||
            c.id.toLowerCase() === cleanKey ||
            (c.classCode && c.classCode.toLowerCase() === cleanKey) ||
            (c.name && c.name.toLowerCase() === cleanKey) ||
            (c.homeroomTeacher && c.homeroomTeacher.toLowerCase() === cleanKey) ||
            strippedId === c.id.toLowerCase()
        );
        if (matchedClass) {
          const newGvcnAcc: UserAccount = {
            id: `acc-gvcn-${matchedClass.id}`,
            username: matchedClass.classCode || `12${matchedClass.name}`,
            password: cleanPass,
            fullName: matchedClass.homeroomTeacher || `GVCN ${matchedClass.name}`,
            role: 'GVCN' as UserRole,
            classId: matchedClass.id,
            className: matchedClass.name,
            phoneNumber: matchedClass.teacherPhone,
            email: matchedClass.teacherEmail,
            lastUpdated: new Date().toISOString().substring(0, 10),
            updatedBy,
          };
          accounts.push(newGvcnAcc);
          idx = accounts.length - 1;
        }
      }
    }

    if (idx >= 0) {
      const target = accounts[idx];
      const nowIso = new Date().toISOString();
      const updatedAccount: UserAccount = {
        ...target,
        password: cleanPass,
        lastUpdated: nowIso,
        updatedBy,
      };
      accounts[idx] = updatedAccount;
      setItem(STORAGE_KEYS.ACCOUNTS, accounts);

      // 1. If GVCN account, synchronize teacher record
      if (target.role === 'GVCN' || target.teacherId) {
        const teachers = this.getTeachers();
        const updatedTeachers = teachers.map((t) => {
          if (
            (target.teacherId && (t.id === target.teacherId || t.teacherCode === target.teacherId)) ||
            (target.classId && (t.classId === target.classId || t.assignedClassId === target.classId)) ||
            (target.className && (t.className === target.className || t.assignedClassName === target.className)) ||
            (t.fullName && t.fullName.toLowerCase().trim() === target.fullName.toLowerCase().trim())
          ) {
            return {
              ...t,
              password: cleanPass,
              lastUpdated: nowIso,
            };
          }
          return t;
        });
        this.saveTeachers(updatedTeachers);
      }

      // 2. If current active session belongs to this user, update session password
      const session = this.getAuthSession();
      const sessUser = session?.currentUser || session?.user;
      if (sessUser && (sessUser.id === target.id || (sessUser.username && sessUser.username.toLowerCase() === target.username.toLowerCase()))) {
        this.saveAuthSession({
          ...session,
          currentUser: { ...sessUser, password: cleanPass },
          user: { ...sessUser, password: cleanPass },
        });
      }

      this.addAuditLog(
        'Đổi mật khẩu',
        `Cấp/Đổi mật khẩu cho tài khoản: ${target.username} (${target.fullName} - ${target.role})`,
        updatedBy,
        updatedBy.includes('Admin') ? 'ADMIN' : 'GVCN'
      );

      // 3. Directly call dedicated server endpoint to persist on server disk
      try {
        await fetch('/api/sync/update-account-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accountId: target.id,
            username: target.username,
            studentId: target.studentId,
            studentCode: target.studentCode,
            newPassword: cleanPass,
            updatedBy,
            role: target.role,
            classId: target.classId,
          }),
        });
      } catch (err) {
        console.warn('[StorageService] Error calling /api/sync/update-account-password:', err);
      }

      // 4. Also immediately push the full cloud sync state to server
      try {
        await this.pushToCloudServer();
      } catch (err) {
        console.warn('[StorageService] Error pushing state after password update:', err);
      }

      return true;
    }
    return false;
  },

  bulkResetStudentPasswords(classId?: string, defaultPassword = '123456', updatedBy?: string): number {
    const allClasses = this.getAllClasses();
    const targetClass = allClasses.find((c) => c.id === classId) || this.getClassInfo();
    const operator = updatedBy || (targetClass ? `GVCN ${targetClass.homeroomTeacher || 'Chủ nhiệm'}` : 'GVCN');
    return this.bulkSetClassPassword({
      classId,
      strategy: 'custom',
      customPassword: defaultPassword,
      roles: ['HOCSINH'],
      updatedBy: operator,
    });
  },

  bulkSetClassPassword(options: {
    classId?: string;
    strategy: 'custom' | 'studentCode' | 'dob' | 'random' | 'default';
    customPassword?: string;
    roles?: ('HOCSINH' | 'CANBOLOP')[];
    updatedBy?: string;
  }): number {
    // 1. First ensure officer appointments, students, and accounts are 100% in sync
    this.syncOfficerAppointmentsWithStudentsAndAccounts(options.classId);

    let accounts = [...this.getAccounts()];
    const students = this.getStudents();
    const targetRoles = options.roles || ['HOCSINH', 'CANBOLOP'];
    const targetClassId = options.classId || 'cls-11a2';
    const allClasses = this.getAllClasses();
    const targetClass = allClasses.find((c) => c.id === targetClassId) || this.getClassInfo();
    const updatedBy = options.updatedBy || (targetClass ? `GVCN ${targetClass.homeroomTeacher || 'Chủ nhiệm'}` : 'GVCN');

    // Ensure all students in target class exist in accounts
    const classStudents = students.filter(
      (s) => !options.classId || options.classId === 'ALL' || s.classId === options.classId || (!s.classId && options.classId === 'cls-11a2')
    );

    classStudents.forEach((st) => {
      const cleanStCode = (st.studentCode || '').toLowerCase().trim();
      const cleanStId = (st.id || '').toLowerCase().trim();
      const exists = accounts.some(
        (a) =>
          (a.studentId && a.studentId.toLowerCase().trim() === cleanStId) ||
          (a.studentCode && a.studentCode.toLowerCase().trim() === cleanStCode) ||
          (a.username && a.username.toLowerCase().trim() === cleanStCode) ||
          (a.id && a.id.toLowerCase().trim() === `acc-hs-${cleanStId}`)
      );
      if (!exists) {
        accounts.push({
          id: `acc-hs-${st.id}`,
          username: st.studentCode,
          password: '123456',
          fullName: st.fullName,
          role: (st.officerRole ? 'CANBOLOP' : 'HOCSINH') as UserRole,
          officerRole: st.officerRole,
          studentId: st.id,
          studentCode: st.studentCode,
          classId: st.classId || targetClass.id,
          className: targetClass.name,
          phoneNumber: st.phoneNumber || st.fatherPhone || st.motherPhone,
          lastUpdated: new Date().toISOString().substring(0, 10),
          updatedBy,
        });
      }
    });

    let count = 0;
    const nowIso = new Date().toISOString().substring(0, 10);
    const updated = accounts.map((acc) => {
      const isTargetRole = targetRoles.includes(acc.role as any);
      const isTargetClass = !options.classId || options.classId === 'ALL' || acc.classId === options.classId || (!acc.classId && options.classId === 'cls-11a2');

      if (isTargetRole && isTargetClass) {
        let newPass = '123456';
        const matchedStudent = students.find(
          (s) => s.id === acc.studentId || (acc.studentCode && s.studentCode === acc.studentCode) || (acc.username && s.studentCode === acc.username)
        );

        if (options.strategy === 'custom') {
          newPass = options.customPassword?.trim() || '123456';
        } else if (options.strategy === 'studentCode') {
          newPass = acc.studentCode || matchedStudent?.studentCode || '123456';
        } else if (options.strategy === 'dob') {
          newPass = matchedStudent?.dob ? matchedStudent.dob.replace(/-/g, '') : '123456';
        } else if (options.strategy === 'random') {
          newPass = Math.floor(100000 + Math.random() * 900000).toString();
        } else if (options.strategy === 'default') {
          newPass = '123456';
        }

        count++;
        return {
          ...acc,
          password: newPass,
          lastUpdated: nowIso,
          updatedBy,
        };
      }
      return acc;
    });

    this.saveAccounts(updated);
    // Trigger debounced background push to server
    this.scheduleCloudSync(1500);

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
    }

    this.addAuditLog(
      'Cập nhật mật khẩu lớp hàng loạt',
      `Đã áp dụng quy tắc mật khẩu "${options.strategy}" cho ${count} tài khoản lớp`,
      updatedBy,
      'GVCN'
    );
    return count;
  },

  bulkSetStaffPassword(options: {
    targetRole: 'BGH' | 'GVCN' | 'BCH';
    strategy: 'custom' | 'classCode' | 'phone' | 'random';
    customPassword?: string;
    updatedBy?: string;
  }): number {
    const accounts = this.getAccounts();
    const updatedBy = options.updatedBy || 'Admin (Quản trị viên)';
    let count = 0;
    const updated = accounts.map((acc) => {
      if (acc.role === options.targetRole) {
        let newPass = acc.password;
        if (options.strategy === 'custom') {
          newPass = options.customPassword?.trim() || (options.targetRole === 'BGH' ? 'bgh@2026' : options.targetRole === 'BCH' ? 'bch123' : 'gvcn@2026');
        } else if (options.strategy === 'classCode' && acc.role === 'GVCN') {
          newPass = acc.username.toLowerCase();
        } else if (options.strategy === 'phone' && acc.phoneNumber) {
          newPass = acc.phoneNumber.replace(/[\s.-]/g, '');
        } else if (options.strategy === 'random') {
          newPass = Math.floor(100000 + Math.random() * 900000).toString();
        }
        count++;
        return {
          ...acc,
          password: newPass,
          lastUpdated: new Date().toISOString().substring(0, 10),
          updatedBy,
        };
      }
      return acc;
    });

    this.saveAccounts(updated);
    // Trigger debounced background push to server
    this.scheduleCloudSync(1500);

    const roleName = options.targetRole === 'BGH' ? 'Ban Giám Hiệu' : options.targetRole === 'BCH' ? 'BCH Đoàn Trường' : 'Giáo viên chủ nhiệm';
    this.addAuditLog(
      'Cấp mật khẩu hàng loạt',
      `Admin cấp mật khẩu hàng loạt cho toàn thể ${roleName} (${count} tài khoản)`,
      updatedBy,
      'ADMIN'
    );
    return count;
  },

  addAccount(account: Omit<UserAccount, 'id'>, operator = 'Admin (Quản trị viên)'): UserAccount {
    const accounts = this.getAccounts();
    const cleanUsername = account.username.trim().toLowerCase();
    
    // Unmark from deleted list if present
    const deletedList = this.getDeletedAccountUsernames();
    if (deletedList.includes(cleanUsername)) {
      this.saveDeletedAccountUsernames(deletedList.filter((u) => u !== cleanUsername));
    }

    const newAcc: UserAccount = {
      ...account,
      id: `acc-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      lastUpdated: new Date().toISOString().substring(0, 10),
      updatedBy: operator,
    };
    this.saveAccounts([...accounts, newAcc]);

    // If adding a GVCN, sync contact everywhere
    if (newAcc.role === 'GVCN' && (newAcc.fullName || newAcc.phoneNumber)) {
      this.syncTeacherContactEverywhere({
        teacherId: newAcc.teacherId,
        classId: newAcc.classId,
        className: newAcc.className,
        classCode: newAcc.username,
        teacherName: newAcc.fullName,
        phoneNumber: newAcc.phoneNumber,
        email: newAcc.email,
      });
    }

    this.addAuditLog('Tạo tài khoản mới', `Đã tạo tài khoản: ${newAcc.username} (${newAcc.fullName}) - Quyền: ${newAcc.role}`, operator, 'ADMIN');
    this.scheduleCloudSync(1500);
    return newAcc;
  },

  updateAccount(accountId: string, updates: Partial<UserAccount>, operator = 'Admin (Quản trị viên)'): boolean {
    const accounts = this.getAccounts();
    let idx = accounts.findIndex((a) => a.id === accountId);
    if (idx === -1) {
      idx = accounts.findIndex(
        (a) =>
          (accountId && a.username && a.username.toLowerCase() === accountId.toLowerCase()) ||
          (updates.username && a.username && a.username.toLowerCase() === updates.username.toLowerCase()) ||
          (updates.classId && a.classId === updates.classId && a.role === 'GVCN') ||
          (updates.teacherId && a.teacherId === updates.teacherId)
      );
    }

    if (idx === -1) {
      // If still not found, create new account
      const newAcc: UserAccount = {
        id: accountId || (updates.classId ? `acc-gvcn-${updates.classId}` : `acc-${Date.now()}`),
        username: updates.username || `user_${Date.now()}`,
        password: updates.password || '123456',
        fullName: updates.fullName || 'Người dùng',
        role: updates.role || 'GVCN',
        classId: updates.classId,
        className: updates.className,
        phoneNumber: updates.phoneNumber,
        email: updates.email,
        isActive: true,
        lastUpdated: new Date().toISOString().substring(0, 10),
        updatedBy: operator,
      };
      accounts.push(newAcc);
      idx = accounts.length - 1;
    }

    const current = accounts[idx];
    const oldUsername = current.username;
    const oldClassId = current.classId;

    const updatedAcc: UserAccount = {
      ...current,
      ...updates,
      lastUpdated: new Date().toISOString(),
      updatedBy: operator,
    };

    // If username is being changed, track old username to prevent reviving
    if (updates.username && updates.username.toLowerCase() !== oldUsername.toLowerCase()) {
      const deletedList = this.getDeletedAccountUsernames();
      const updatedDeleted = deletedList.filter((u) => u !== updates.username!.toLowerCase());
      if (!updatedDeleted.includes(oldUsername.toLowerCase())) {
        updatedDeleted.push(oldUsername.toLowerCase());
      }
      this.saveDeletedAccountUsernames(updatedDeleted);
    }

    accounts[idx] = updatedAcc;

    // Deduplicate GVCN accounts locally if this is a GVCN
    if (updatedAcc.role === 'GVCN') {
      const uniqueAccounts: UserAccount[] = [];
      const seenGvcnClass = new Set<string>();
      const seenUsernames = new Set<string>();
      for (const a of accounts) {
        const u = (a.username || '').toLowerCase().trim();
        if (a.role === 'GVCN') {
          const c = (a.classId || a.className || '').toLowerCase().trim();
          if (c && seenGvcnClass.has(c) && a.id !== updatedAcc.id) continue;
          if (u && seenUsernames.has(u) && a.id !== updatedAcc.id) continue;
          if (c) seenGvcnClass.add(c);
          if (u) seenUsernames.add(u);
          uniqueAccounts.push(a);
        } else {
          if (u && seenUsernames.has(u)) continue;
          if (u) seenUsernames.add(u);
          uniqueAccounts.push(a);
        }
      }
      this.saveAccounts(uniqueAccounts);
    } else {
      this.saveAccounts(accounts);
    }

    // If password was updated, directly trigger dedicated server endpoint
    if (updates.password) {
      try {
        fetch('/api/sync/update-account-password', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accountId: updatedAcc.id,
            username: updatedAcc.username,
            newPassword: updates.password.trim(),
            updatedBy: operator,
            role: updatedAcc.role,
            classId: updatedAcc.classId,
          }),
        }).catch(() => {});
      } catch (e) {}
    }

    // If this account is a GVCN, synchronize everywhere (teachers, allClasses, classInfo, session)
    if (updatedAcc.role === 'GVCN') {
      this.syncTeacherContactEverywhere({
        teacherId: updatedAcc.teacherId,
        classId: updatedAcc.classId,
        className: updatedAcc.className,
        classCode: updatedAcc.username,
        teacherName: updatedAcc.fullName,
        phoneNumber: updatedAcc.phoneNumber,
        email: updatedAcc.email,
      });

      // Synchronize password to teacher record
      if (updatedAcc.password) {
        const teachers = this.getTeachers();
        const updatedTeachers = teachers.map((t) => {
          const isMatch =
            (updatedAcc.teacherId && t.id === updatedAcc.teacherId) ||
            (updatedAcc.classId && (t.classId === updatedAcc.classId || t.assignedClassId === updatedAcc.classId)) ||
            (updatedAcc.fullName && t.fullName.toLowerCase().trim() === updatedAcc.fullName.toLowerCase().trim()) ||
            (t.username && t.username.toLowerCase() === updatedAcc.username.toLowerCase());
          if (isMatch) {
            return {
              ...t,
              username: updatedAcc.username,
              password: updatedAcc.password,
              lastUpdated: new Date().toISOString(),
            };
          }
          return t;
        });
        this.saveTeachers(updatedTeachers);
      }

      // Dedicated server sync for GVCN
      try {
        fetch('/api/sync/admin-update-gvcn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accountId: updatedAcc.id,
            oldUsername,
            teacherId: updatedAcc.teacherId,
            classId: updatedAcc.classId,
            className: updatedAcc.className,
            fullName: updatedAcc.fullName,
            username: updatedAcc.username,
            password: updatedAcc.password,
            phoneNumber: updatedAcc.phoneNumber,
            email: updatedAcc.email,
            updatedBy: operator,
          }),
        }).catch((e) => console.warn('Lỗi gọi admin-update-gvcn:', e));
      } catch (e) {}
    }

    this.addAuditLog(
      'Cập nhật tài khoản',
      `${operator} cập nhật thông tin: ${updatedAcc.fullName} (${updatedAcc.username})`,
      operator,
      'ADMIN'
    );
    this.scheduleCloudSync(1500);
    return true;
  },

  deleteAccount(accountId: string, operator = 'Admin (Quản trị viên)'): void {
    const accounts = this.getAccounts();
    const target = accounts.find((a) => a.id === accountId);
    if (target?.username) {
      const deletedList = this.getDeletedAccountUsernames();
      const lower = target.username.toLowerCase();
      if (!deletedList.includes(lower)) {
        this.saveDeletedAccountUsernames([...deletedList, lower]);
      }
    }
    const updated = accounts.filter((a) => a.id !== accountId);
    this.saveAccounts(updated);
    this.addAuditLog(
      'Xóa tài khoản',
      `Đã xóa tài khoản: ${target?.fullName || target?.username || accountId} (${target?.role || 'User'})`,
      operator,
      'ADMIN'
    );
    this.scheduleCloudSync(1500);
  },

  // Teachers (GVCN & Bộ Môn) Management
  getTeachers(): Teacher[] {
    const raw = getItem<Teacher[]>(STORAGE_KEYS.TEACHERS, []);
    if (!Array.isArray(raw) || raw.length === 0) {
      const initial = generateInitialTeachers();
      this.saveTeachers(initial);
      return initial;
    }
    return raw;
  },

  saveTeachers(teachers: Teacher[]): void {
    setItem(STORAGE_KEYS.TEACHERS, teachers);
    this.scheduleCloudSync();
  },

  addTeacher(
    teacherData: Omit<Teacher, 'id'>,
    initialPassword = '123456',
    operator = 'Ban Giám Hiệu'
  ): Teacher {
    const teachers = this.getTeachers();
    const newTeacherId = `tch-${Date.now()}`;
    const cleanUsername = (teacherData.username || teacherData.teacherCode || `gv_${Date.now()}`).toLowerCase().trim();
    const targetClassId = teacherData.classId || teacherData.assignedClassId;
    const targetClassName = teacherData.className || teacherData.assignedClassName;

    const newTeacher: Teacher = {
      ...teacherData,
      id: newTeacherId,
      username: cleanUsername,
      password: initialPassword,
      classId: targetClassId,
      assignedClassId: targetClassId,
      className: targetClassName,
      assignedClassName: targetClassName,
      status: teacherData.status || 'Đang công tác',
      academicYear: teacherData.academicYear || '2026 - 2027',
      appointedAt: teacherData.appointedAt || new Date().toISOString().substring(0, 10),
    };

    const updatedTeachers = [...teachers, newTeacher];
    this.saveTeachers(updatedTeachers);

    // If teacher is assigned as homeroom teacher to a class, link class info
    if (targetClassId || targetClassName) {
      const classes = this.getAllClasses();
      const targetClass = classes.find(
        (c) => (targetClassId && c.id === targetClassId) || (targetClassName && c.name === targetClassName)
      );
      if (targetClass) {
        this.updateClass({
          ...targetClass,
          homeroomTeacher: newTeacher.fullName,
          teacherPhone: newTeacher.phoneNumber || targetClass.teacherPhone,
          teacherEmail: newTeacher.email || targetClass.teacherEmail,
        });
      }
    }

    // Automatically create or update GVCN user account for login
    const accounts = this.getAccounts();
    const existingAccIdx = accounts.findIndex(
      (a) =>
        a.username.toLowerCase() === cleanUsername ||
        (targetClassId && a.classId === targetClassId && a.role === 'GVCN')
    );

    if (existingAccIdx >= 0) {
      accounts[existingAccIdx] = {
        ...accounts[existingAccIdx],
        fullName: newTeacher.fullName,
        username: cleanUsername,
        password: initialPassword,
        classId: targetClassId || accounts[existingAccIdx].classId,
        className: targetClassName || accounts[existingAccIdx].className,
        phoneNumber: newTeacher.phoneNumber,
        email: newTeacher.email,
        lastUpdated: new Date().toISOString().substring(0, 10),
        updatedBy: operator,
      };
    } else {
      accounts.push({
        id: `acc-${newTeacherId}`,
        username: cleanUsername,
        password: initialPassword,
        fullName: newTeacher.fullName,
        role: 'GVCN',
        classId: targetClassId,
        className: targetClassName,
        phoneNumber: newTeacher.phoneNumber,
        email: newTeacher.email,
        lastUpdated: new Date().toISOString().substring(0, 10),
        updatedBy: operator,
      });
    }
    this.saveAccounts(accounts);

    this.addAuditLog(
      'BGH Thêm Giáo viên chủ nhiệm',
      `${operator} đã thêm GVCN ${newTeacher.fullName} (${newTeacher.subject}) - Chủ nhiệm lớp ${newTeacher.className || 'Chưa gán'}`,
      operator,
      'BGH'
    );

    // Auto push to server (debounced)
    this.scheduleCloudSync(1500);

    return newTeacher;
  },

  // Nhập hàng loạt danh sách Giáo viên bộ môn của trường
  bulkAddTeachers(
    teachersList: Omit<Teacher, 'id'>[],
    operator = 'Ban Giám Hiệu'
  ): { addedCount: number; updatedCount: number; teachers: Teacher[] } {
    if (!Array.isArray(teachersList) || teachersList.length === 0) {
      return { addedCount: 0, updatedCount: 0, teachers: this.getTeachers() };
    }

    const currentTeachers = this.getTeachers();
    const accounts = this.getAccounts();
    const teacherMap = new Map<string, Teacher>();
    currentTeachers.forEach((t) => {
      const key = `${t.fullName.toLowerCase().trim()}_${(t.subject || '').toLowerCase().trim()}`;
      teacherMap.set(key, t);
    });

    let addedCount = 0;
    let updatedCount = 0;

    teachersList.forEach((item, idx) => {
      if (!item.fullName || !item.fullName.trim()) return;
      const cleanName = item.fullName.trim();
      const normSubject = normalizeSubjectToMinistryStandard(item.subject || 'Toán học');
      const subjectName = normSubject.name;
      const key = `${cleanName.toLowerCase()}_${subjectName.toLowerCase()}`;

      const existing =
        teacherMap.get(key) ||
        currentTeachers.find((t) => t.fullName.toLowerCase().trim() === cleanName.toLowerCase());

      const cleanPhone = (item.phoneNumber || '').trim();
      const cleanEmail = (item.email || '').trim();
      const username =
        item.username ||
        (cleanPhone
          ? `gv_${cleanPhone.replace(/\D/g, '')}`
          : `gv_${cleanName.toLowerCase().replace(/\s+/g, '_')}_${idx + 1}`);
      const password = item.password || '123456';

      if (existing) {
        existing.fullName = cleanName;
        existing.subject = subjectName;
        existing.gender = item.gender || existing.gender || 'Nam';
        if (cleanPhone) existing.phoneNumber = cleanPhone;
        if (cleanEmail) existing.email = cleanEmail;
        existing.department = item.department || normSubject.department;
        if (item.classId || item.className) {
          existing.classId = item.classId;
          existing.className = item.className;
          existing.teacherType = 'GVCN';
        } else {
          existing.teacherType = existing.teacherType || item.teacherType || 'GVBM';
        }
        updatedCount++;
      } else {
        const newTeacher: Teacher = {
          id: `tch-bm-${Date.now()}-${idx}-${Math.random().toString(36).substring(2, 6)}`,
          teacherCode: item.teacherCode || `GVBM-${normSubject.code}-${idx + 1}`,
          fullName: cleanName,
          gender: item.gender || 'Nam',
          subject: subjectName,
          phoneNumber:
            cleanPhone || `0919.${Math.floor(100 + Math.random() * 900)}.${Math.floor(100 + Math.random() * 900)}`,
          email: cleanEmail || `${cleanName.toLowerCase().replace(/\s+/g, '')}@thptquocthai.edu.vn`,
          classId: item.classId,
          className: item.className,
          status: 'Đang công tác',
          academicYear: '2026 - 2027',
          appointedAt: new Date().toISOString().substring(0, 10),
          canEditScores: true,
          username,
          password,
          department: item.department || normSubject.department,
          teacherType: item.classId || item.className ? 'GVCN' : (item.teacherType || 'GVBM'),
        };
        currentTeachers.push(newTeacher);
        teacherMap.set(key, newTeacher);
        addedCount++;

        const existingAcc = accounts.find((a) => a.username.toLowerCase() === username.toLowerCase());
        if (!existingAcc) {
          accounts.push({
            id: `acc-${newTeacher.id}`,
            username,
            password,
            fullName: newTeacher.fullName,
            role: newTeacher.teacherType === 'GVCN' ? 'GVCN' : 'CANBOLOP',
            phoneNumber: newTeacher.phoneNumber,
            email: newTeacher.email,
            lastUpdated: new Date().toISOString().substring(0, 10),
            updatedBy: operator,
          });
        }
      }
    });

    this.saveTeachers(currentTeachers);
    this.saveAccounts(accounts);
    this.addAuditLog(
      'Nhập danh sách GVBM trường',
      `${operator} đã nhập danh sách giáo viên bộ môn (${addedCount} thêm mới, ${updatedCount} cập nhật)`,
      operator,
      'BGH'
    );
    this.scheduleCloudSync(1500);
    return { addedCount, updatedCount, teachers: currentTeachers };
  },

  updateTeacher(teacher: Teacher, operator = 'Ban Giám Hiệu'): void {
    const targetClassId = teacher.classId || teacher.assignedClassId;
    const targetClassName = teacher.className || teacher.assignedClassName;

    const normalizedTeacher: Teacher = {
      ...teacher,
      classId: targetClassId,
      assignedClassId: targetClassId,
      className: targetClassName,
      assignedClassName: targetClassName,
    };

    const teachers = this.getTeachers();
    const updated = teachers.map((t) => (t.id === teacher.id ? normalizedTeacher : t));
    this.saveTeachers(updated);

    // Call unified master synchronizer across allClasses, classInfo, teachers, accounts, session, appointments
    this.syncTeacherContactEverywhere({
      teacherId: normalizedTeacher.id,
      classId: targetClassId,
      className: targetClassName,
      teacherName: normalizedTeacher.fullName,
      phoneNumber: normalizedTeacher.phoneNumber,
      email: normalizedTeacher.email,
      subject: normalizedTeacher.subject,
      gender: normalizedTeacher.gender,
    });

    // Update account password if provided
    if (teacher.password) {
      const accounts = this.getAccounts();
      const accIdx = accounts.findIndex(
        (a) =>
          a.username.toLowerCase() === (teacher.username || '').toLowerCase() ||
          a.id === `acc-${teacher.id}` ||
          (targetClassId && a.classId === targetClassId && a.role === 'GVCN')
      );
      if (accIdx >= 0) {
        accounts[accIdx] = {
          ...accounts[accIdx],
          password: teacher.password,
          lastUpdated: new Date().toISOString().substring(0, 10),
          updatedBy: operator,
        };
        this.saveAccounts(accounts);
      }
    }

    this.addAuditLog(
      'BGH Cập nhật Giáo viên',
      `${operator} đã cập nhật thông tin GVCN ${normalizedTeacher.fullName}`,
      operator,
      'BGH'
    );

    // Call dedicated server endpoint to persist instantly on disk
    try {
      fetch('/api/sync/admin-update-gvcn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          teacherId: normalizedTeacher.id,
          classId: targetClassId,
          className: targetClassName,
          fullName: normalizedTeacher.fullName,
          username: normalizedTeacher.username,
          password: normalizedTeacher.password,
          phoneNumber: normalizedTeacher.phoneNumber,
          email: normalizedTeacher.email,
          subject: normalizedTeacher.subject,
          gender: normalizedTeacher.gender,
          status: normalizedTeacher.status,
          updatedBy: operator,
        }),
      }).catch((e) => console.warn('Lỗi gọi admin-update-gvcn:', e));
    } catch (e) {}

    this.scheduleCloudSync(1500);
  },

  // Cho phép GVCN tự cập nhật thông tin cá nhân và lưu vĩnh viễn trên máy chủ
  async updateGVCNProfile(data: {
    teacherId?: string;
    classId?: string;
    className?: string;
    fullName: string;
    phoneNumber?: string;
    email?: string;
    subject?: string;
    gender?: 'Nam' | 'Nữ';
    room?: string;
    slogan?: string;
    notes?: string;
    password?: string;
  }): Promise<{ success: boolean; message: string }> {
    const cleanFullName = data.fullName.trim();
    const currentClass = this.getClassInfo();
    const targetClassId = data.classId || currentClass.id;
    const targetClassName = data.className || currentClass.name;

    // Call unified master synchronizer across allClasses, classInfo, teachers, accounts, session, appointments
    this.syncTeacherContactEverywhere({
      teacherId: data.teacherId,
      classId: targetClassId,
      className: targetClassName,
      teacherName: cleanFullName,
      phoneNumber: data.phoneNumber,
      email: data.email,
      room: data.room,
      slogan: data.slogan,
      subject: data.subject,
      gender: data.gender,
    });

    // If password or notes updated, persist them to teacher and account
    if (data.password || data.notes) {
      const teachers = this.getTeachers();
      const updatedTeachers = teachers.map((t) => {
        if (
          (data.teacherId && t.id === data.teacherId) ||
          (targetClassId && t.classId === targetClassId) ||
          t.fullName.toLowerCase().trim() === cleanFullName.toLowerCase()
        ) {
          return {
            ...t,
            notes: data.notes !== undefined ? data.notes : t.notes,
            password: data.password ? data.password : t.password,
          };
        }
        return t;
      });
      this.saveTeachers(updatedTeachers);

      if (data.password) {
        const accounts = this.getAccounts();
        const updatedAccounts = accounts.map((a) => {
          if (
            (data.teacherId && a.teacherId === data.teacherId) ||
            (targetClassId && a.classId === targetClassId && a.role === 'GVCN') ||
            (a.role === 'GVCN' && (a.fullName || '').toLowerCase().trim() === cleanFullName.toLowerCase())
          ) {
            return {
              ...a,
              password: data.password,
              lastUpdated: new Date().toISOString().substring(0, 10),
              updatedBy: `GVCN ${cleanFullName}`,
            };
          }
          return a;
        });
        this.saveAccounts(updatedAccounts);
      }
    }

    // Nhật ký hệ thống
    this.addAuditLog(
      'GVCN Tự cập nhật thông tin',
      `GVCN ${cleanFullName} đã tự thay đổi thông tin cá nhân (SĐT: ${data.phoneNumber || 'N/A'}, Email: ${data.email || 'N/A'}) và lưu lên máy chủ`,
      cleanFullName,
      'GVCN'
    );

    // 6. Gửi cập nhật trực tiếp lên endpoint máy chủ
    try {
      await fetch('/api/sync/update-teacher-profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          fullName: cleanFullName,
          classId: targetClassId,
          className: targetClassName,
        }),
      });
    } catch (e) {
      console.warn('[StorageService] Lỗi gọi endpoint update-teacher-profile:', e);
    }

    // 7. Đồng bộ toàn diện dữ liệu lên máy chủ
    try {
      await this.pushToCloudServer();
    } catch (e) {
      console.error('[StorageService] Lỗi đẩy dữ liệu lên máy chủ:', e);
    }

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
      window.dispatchEvent(new Event('so_thi_dua_teacher_updated'));
    }

    return {
      success: true,
      message: `Đã lưu thành công thông tin GVCN ${cleanFullName} lên máy chủ!`,
    };
  },

  deleteTeacher(teacherId: string, operator = 'Ban Giám Hiệu'): void {
    const teachers = this.getTeachers();
    const target = teachers.find((t) => t.id === teacherId);
    const updated = teachers.filter((t) => t.id !== teacherId);
    this.saveTeachers(updated);

    if (target?.username) {
      const accounts = this.getAccounts();
      this.saveAccounts(accounts.filter((a) => a.username.toLowerCase() !== target.username?.toLowerCase() && a.id !== `acc-${teacherId}`));
    }

    this.addAuditLog(
      'BGH Xóa Giáo viên',
      `${operator} đã xóa giáo viên ${target?.fullName || teacherId}`,
      operator,
      'BGH'
    );

    this.scheduleCloudSync(1500);
  },

  // Class Subject Teachers (Giáo viên bộ môn từng lớp chủ nhiệm)
  getClassSubjectTeachers(classId?: string): ClassSubjectTeacher[] {
    const raw = getItem<ClassSubjectTeacher[]>(STORAGE_KEYS.CLASS_SUBJECT_TEACHERS, []);
    let list = Array.isArray(raw) ? raw : [];
    if (list.length === 0) {
      list = generateInitialClassSubjectTeachers();
      setItem(STORAGE_KEYS.CLASS_SUBJECT_TEACHERS, list);
    }
    if (classId) {
      const cleanId = String(classId).trim().toLowerCase();
      let filtered = list.filter(
        (t) => String(t.classId).toLowerCase() === cleanId || String(t.className).toLowerCase() === cleanId
      );
      if (filtered.length === 0) {
        const cls = this.getAllClasses().find(
          (c) => String(c.id).toLowerCase() === cleanId || String(c.name).toLowerCase() === cleanId
        );
        if (cls) {
          filtered = this.initDefaultSubjectTeachersForClass(cls.id, cls.name);
        }
      }
      return filtered;
    }
    return list;
  },

  saveClassSubjectTeachers(records: ClassSubjectTeacher[]): void {
    setItem(STORAGE_KEYS.CLASS_SUBJECT_TEACHERS, records);
    this.scheduleCloudSync();
  },

  addClassSubjectTeacher(record: Omit<ClassSubjectTeacher, 'id'>, operator = 'Ban Giám Hiệu'): ClassSubjectTeacher {
    const all = this.getClassSubjectTeachers();
    const newRecord: ClassSubjectTeacher = {
      ...record,
      id: `cst-${record.classId}-${record.subjectId || Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      assignedAt: record.assignedAt || new Date().toISOString().substring(0, 10),
      canEditScores: record.canEditScores ?? true,
      assignedBy: operator,
    };
    const targetSubName = newRecord.subjectName.toLowerCase().trim();
    const filtered = all.filter(
      (t) => !(t.classId === newRecord.classId && (t.subjectId === newRecord.subjectId || t.subjectName.toLowerCase().trim() === targetSubName))
    );
    filtered.push(newRecord);
    this.saveClassSubjectTeachers(filtered);
    this.addAuditLog(
      'Phân công GVBM',
      `${operator} phân công GVBM ${newRecord.teacherName} dạy môn ${newRecord.subjectName} (Lớp ${newRecord.className})`,
      operator,
      'BGH'
    );
    this.scheduleCloudSync(1500);
    return newRecord;
  },

  updateClassSubjectTeacher(record: ClassSubjectTeacher, operator = 'Ban Giám Hiệu'): void {
    const all = this.getClassSubjectTeachers();
    const updated = all.map((t) => (t.id === record.id ? { ...t, ...record } : t));
    this.saveClassSubjectTeachers(updated);
    this.addAuditLog(
      'Cập nhật GVBM',
      `${operator} cập nhật thông tin GVBM ${record.teacherName} môn ${record.subjectName} (Lớp ${record.className})`,
      operator,
      'BGH'
    );
    this.scheduleCloudSync(1500);
  },

  // Phân công hoặc thay thế giáo viên bộ môn hàng loạt giữa các lớp hoặc từng khối lớp
  batchAssignSubjectTeacher(params: {
    targetClassIds: string[];
    subjectName: string;
    subjectCode?: string;
    teacherName: string;
    gender?: 'Nam' | 'Nữ';
    phoneNumber?: string;
    email?: string;
    notes?: string;
    canEditScores?: boolean;
    academicYear?: string;
    operator?: string;
  }): { count: number; updatedClasses: string[] } {
    const {
      targetClassIds,
      subjectName,
      subjectCode,
      teacherName,
      gender = 'Nam',
      phoneNumber = '',
      email = '',
      notes = '',
      canEditScores = true,
      academicYear = '2026-2027',
      operator = 'Ban Giám Hiệu',
    } = params;

    if (!Array.isArray(targetClassIds) || targetClassIds.length === 0 || !subjectName || !teacherName) {
      return { count: 0, updatedClasses: [] };
    }

    const allClasses = this.getAllClasses();
    const allRecords = this.getClassSubjectTeachers();
    const targetSubLower = subjectName.toLowerCase().trim();
    const targetIdsSet = new Set(targetClassIds);

    const updatedClasses: string[] = [];
    const remaining = allRecords.filter(
      (r) => !(targetIdsSet.has(r.classId) && r.subjectName.toLowerCase().trim() === targetSubLower)
    );

    const newAssignments: ClassSubjectTeacher[] = [];

    targetClassIds.forEach((clsId) => {
      const cls = allClasses.find((c) => c.id === clsId);
      const clsName = cls?.name || clsId;
      updatedClasses.push(clsName);

      newAssignments.push({
        id: `cst-${clsId}-${subjectCode || 'sub'}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        classId: clsId,
        className: clsName,
        subjectId: subjectCode ? `sub-${subjectCode.toLowerCase()}` : `sub-${Date.now()}`,
        subjectName: subjectName.trim(),
        subjectCode: (subjectCode || '').trim().toUpperCase(),
        teacherName: teacherName.trim(),
        gender,
        phoneNumber: phoneNumber.trim(),
        email: email.trim(),
        notes: notes.trim(),
        canEditScores,
        academicYear,
        assignedAt: new Date().toISOString().substring(0, 10),
        assignedBy: operator,
      });
    });

    const merged = [...remaining, ...newAssignments];
    this.saveClassSubjectTeachers(merged);
    this.addAuditLog(
      'Phân công GVBM hàng loạt',
      `${operator} đã gán/thay thế GVBM ${teacherName} môn ${subjectName} cho ${newAssignments.length} lớp (${updatedClasses.join(', ')})`,
      operator,
      'BGH'
    );
    this.scheduleCloudSync(1500);
    return { count: newAssignments.length, updatedClasses };
  },

  // Thay thế nhanh giáo viên bộ môn giữa các lớp/từng khối lớp
  quickReplaceTeacherAcrossClasses(params: {
    subjectName: string;
    newTeacherName: string;
    gender?: 'Nam' | 'Nữ';
    phoneNumber?: string;
    email?: string;
    targetClassIds?: string[];
    grade?: number;
    operator?: string;
  }): { count: number } {
    const {
      subjectName,
      newTeacherName,
      gender,
      phoneNumber,
      email,
      targetClassIds,
      grade,
      operator = 'Ban Giám Hiệu',
    } = params;

    const all = this.getClassSubjectTeachers();
    const allClasses = this.getAllClasses();
    const subLower = subjectName.toLowerCase().trim();

    let targetClassesFilter: Set<string> | null = null;
    if (Array.isArray(targetClassIds) && targetClassIds.length > 0) {
      targetClassesFilter = new Set(targetClassIds);
    } else if (grade) {
      const gradeClasses = allClasses.filter((c) => c.grade === grade).map((c) => c.id);
      targetClassesFilter = new Set(gradeClasses);
    }

    let count = 0;
    const updated = all.map((item) => {
      const matchSubject = item.subjectName.toLowerCase().trim() === subLower;
      const matchClass = !targetClassesFilter || targetClassesFilter.has(item.classId);

      if (matchSubject && matchClass) {
        count++;
        return {
          ...item,
          teacherName: newTeacherName.trim(),
          gender: gender || item.gender,
          phoneNumber: phoneNumber !== undefined ? phoneNumber : item.phoneNumber,
          email: email !== undefined ? email : item.email,
          assignedAt: new Date().toISOString().substring(0, 10),
          assignedBy: operator,
        };
      }
      return item;
    });

    if (count > 0) {
      this.saveClassSubjectTeachers(updated);
      this.addAuditLog(
        'Thay thế GVBM',
        `${operator} đã thay thế GVBM môn ${subjectName} thành ${newTeacherName} trên ${count} lớp`,
        operator,
        'BGH'
      );
      this.scheduleCloudSync(1500);
    }

    return { count };
  },

  deleteClassSubjectTeacher(id: string, operator = 'Ban Giám Hiệu'): void {
    const all = this.getClassSubjectTeachers();
    const target = all.find((t) => t.id === id);
    const updated = all.filter((t) => t.id !== id);
    this.saveClassSubjectTeachers(updated);
    if (target) {
      this.addAuditLog(
        'Hủy phân công GVBM',
        `${operator} đã hủy phân công GVBM ${target.teacherName} môn ${target.subjectName} (Lớp ${target.className})`,
        operator,
        'BGH'
      );
    }
    this.scheduleCloudSync(1500);
  },

  initDefaultSubjectTeachersForClass(classId: string, className: string, forceReset = false): ClassSubjectTeacher[] {
    const all = this.getClassSubjectTeachers();
    if (!forceReset) {
      const existing = all.filter((t) => t.classId === classId || t.className === className);
      if (existing.length > 0) return existing;
    }
    const cleanAll = all.filter((t) => t.classId !== classId && t.className !== className);
    const cls = this.getAllClasses().find((c) => c.id === classId || c.name === className);
    const is11A2 = className === '11A2';
    const homeroomTeacher = cls?.homeroomTeacher || (is11A2 ? 'Võ Văn Triết' : `GVCN ${className}`);
    const homeroomPhone = cls?.teacherPhone || (is11A2 ? '0919566710' : '0912.345.600');
    const homeroomEmail = cls?.teacherEmail || (is11A2 ? 'votrietqt@gmail.com' : `gvcn.${className.toLowerCase()}@quocthai.edu.vn`);

    const defaults: ClassSubjectTeacher[] = STANDARD_SUBJECT_TEMPLATES.map((tmpl) => {
      const isHomeroomSubject = tmpl.id === 'hdtn' || (is11A2 && tmpl.id === 'toan');
      return {
        id: `cst-${classId}-${tmpl.id}`,
        classId,
        className,
        subjectId: tmpl.id,
        subjectName: tmpl.name,
        subjectCode: tmpl.code,
        teacherName: isHomeroomSubject ? homeroomTeacher : tmpl.defaultTeacher,
        gender: tmpl.id === 'van' || tmpl.id === 'hoa' || tmpl.id === 'sinh' ? 'Nữ' : 'Nam',
        phoneNumber: isHomeroomSubject ? homeroomPhone : tmpl.defaultPhone,
        email: isHomeroomSubject ? homeroomEmail : tmpl.defaultEmail,
        canEditScores: true,
        academicYear: '2026 - 2027',
        assignedAt: new Date().toISOString().substring(0, 10),
        assignedBy: 'Ban Giám Hiệu',
        notes: isHomeroomSubject ? 'Giáo viên chủ nhiệm phụ trách' : 'Giáo viên bộ môn phân công chính thức',
      };
    });

    const merged = [...cleanAll, ...defaults];
    this.saveClassSubjectTeachers(merged);
    return defaults;
  },

  copySubjectTeachersFromClass(sourceClassId: string, targetClassId: string, operator = 'Ban Giám Hiệu'): ClassSubjectTeacher[] {
    const sourceList = this.getClassSubjectTeachers(sourceClassId);
    const targetClass = this.getAllClasses().find((c) => c.id === targetClassId);
    if (!targetClass || sourceList.length === 0) return [];

    const all = this.getClassSubjectTeachers();
    const cleanAll = all.filter((t) => t.classId !== targetClassId);

    const copied: ClassSubjectTeacher[] = sourceList.map((s) => ({
      ...s,
      id: `cst-${targetClassId}-${s.subjectId}-${Date.now().toString(36)}`,
      classId: targetClassId,
      className: targetClass.name,
      assignedAt: new Date().toISOString().substring(0, 10),
      assignedBy: operator,
    }));

    const merged = [...cleanAll, ...copied];
    this.saveClassSubjectTeachers(merged);
    this.addAuditLog(
      'Sao chép phân công GVBM',
      `${operator} đã sao chép phân công GVBM từ lớp khác sang lớp ${targetClass.name}`,
      operator,
      'BGH'
    );
    this.scheduleCloudSync(1500);
    return copied;
  },

  // Auth Session Persistence (Across Mobile & Desktop Reloads)
  getAuthSession(): AuthSession | null {
    const raw = getItem<AuthSession | null>(STORAGE_KEYS.AUTH_SESSION, null);
    return raw;
  },

  getSession(): AuthSession | null {
    return this.getAuthSession();
  },

  saveAuthSession(session: AuthSession): void {
    setItem(STORAGE_KEYS.AUTH_SESSION, session);
  },

  saveSession(userOrSession: any): void {
    if (!userOrSession) return;
    if (userOrSession.currentUser || userOrSession.user) {
      this.saveAuthSession(userOrSession);
    } else {
      const current = this.getAuthSession() || ({} as any);
      this.saveAuthSession({
        ...current,
        currentUser: userOrSession,
        user: userOrSession,
        activeRole: userOrSession.role || 'GVCN',
        role: userOrSession.role || 'GVCN',
        isLoggedIn: true,
      });
    }
  },

  clearAuthSession(): void {
    try {
      localStorage.removeItem(STORAGE_KEYS.AUTH_SESSION);
    } catch (e) {
      console.error('Error clearing auth session:', e);
    }
  },

  // Cloud Sync Service (Across Laptops, Mobile, and Desktop)
  getSyncMeta(): {
    lastSyncedAt: string | null;
    status: 'idle' | 'synced' | 'syncing' | 'error';
    storage?: string;
    persistent?: boolean;
    warning?: string;
  } {
    return getItem(STORAGE_KEYS.SYNC_META, { lastSyncedAt: null, status: 'idle' });
  },

  saveSyncMeta(meta: {
    lastSyncedAt: string | null;
    status: 'idle' | 'synced' | 'syncing' | 'error';
    storage?: string;
    persistent?: boolean;
    warning?: string;
  }): void {
    setItem(STORAGE_KEYS.SYNC_META, meta);
  },

  getGradebookSyncMap(): Record<string, any[]> {
    const map: Record<string, any[]> = {};
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return map;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('thpt_gradebook_v1_')) {
          const raw = localStorage.getItem(key);
          if (!raw) continue;
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            // Only push tables that actually have scores, comments, locks, or notifications
            const hasContent = parsed.some(
              (s: any) =>
                s?.tx1 != null ||
                s?.tx2 != null ||
                s?.tx3 != null ||
                s?.tx4 != null ||
                s?.tx5 != null ||
                s?.gk != null ||
                s?.ck != null ||
                s?.avgScore != null ||
                s?.avgHK1 != null ||
                s?.avgHK2 != null ||
                s?.avgYear != null ||
                s?.isLocked ||
                s?.isNotifiedParent ||
                (typeof s?.comment === 'string' && s.comment.trim() !== '')
            );
            if (hasContent) {
              map[key] = parsed;
            }
          }
        }
      }
    } catch (e) {
      console.warn('[getGradebookSyncMap error]', e);
    }
    return map;
  },

  mergeGradebookSyncMap(remoteMap: Record<string, any[]>): boolean {
    if (!remoteMap || typeof remoteMap !== 'object' || typeof localStorage === 'undefined') return false;
    let changed = false;
    try {
      Object.entries(remoteMap).forEach(([key, remoteScores]) => {
        if (!key.startsWith('thpt_gradebook_v1_') || !Array.isArray(remoteScores)) return;
        const localRaw = localStorage.getItem(key);
        const localScores: any[] = localRaw ? JSON.parse(localRaw) : [];
        if (!Array.isArray(localScores) || localScores.length === 0) {
          localStorage.setItem(key, JSON.stringify(remoteScores));
          changed = true;
          return;
        }
        const localMap = new Map<string, any>();
        localScores.forEach((s) => {
          const idKey = s?.studentId || s?.studentCode || s?.id;
          if (idKey) localMap.set(String(idKey), s);
        });
        remoteScores.forEach((rs) => {
          const idKey = rs?.studentId || rs?.studentCode || rs?.id;
          if (!idKey) return;
          const ls = localMap.get(String(idKey));
          if (!ls) {
            localMap.set(String(idKey), rs);
            changed = true;
            return;
          }
          const rTime = rs?.updatedAt ? new Date(rs.updatedAt).getTime() : 0;
          const lTime = ls?.updatedAt ? new Date(ls.updatedAt).getTime() : 0;
          if (rTime > lTime) {
            localMap.set(String(idKey), rs);
            changed = true;
          }
        });
        if (changed) {
          localStorage.setItem(key, JSON.stringify(Array.from(localMap.values())));
        }
      });
    } catch (e) {
      console.warn('[mergeGradebookSyncMap error]', e);
    }
    return changed;
  },

  getReportRemarksSyncMap(): Record<string, any> {
    const map: Record<string, any> = {};
    if (typeof window === 'undefined' || typeof localStorage === 'undefined') return map;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key) continue;
        if (key.startsWith('thpt_monthly_remarks_')) {
          const raw = localStorage.getItem(key);
          if (raw) map[key] = JSON.parse(raw);
        } else if (key.startsWith('thpt_weekly_reports_state_37w_v7_sept07')) {
          const raw = localStorage.getItem(key);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
              const customized = parsed
                .filter((r: any) => r?.teacherFeedback || r?.strengths || r?.weaknesses || r?.nextWeekPlan || r?.status === 'approved')
                .map((r: any) => ({
                  weekNumber: r.weekNumber,
                  teacherFeedback: r.teacherFeedback,
                  strengths: r.strengths,
                  weaknesses: r.weaknesses,
                  nextWeekPlan: r.nextWeekPlan,
                  status: r.status,
                }));
              if (customized.length > 0) {
                map[key] = customized;
              }
            }
          }
        }
      }
    } catch (e) {
      console.warn('[getReportRemarksSyncMap error]', e);
    }
    return map;
  },

  mergeReportRemarksSyncMap(remoteMap: Record<string, any>): boolean {
    if (!remoteMap || typeof remoteMap !== 'object' || typeof localStorage === 'undefined') return false;
    let changed = false;
    try {
      Object.entries(remoteMap).forEach(([key, remoteVal]) => {
        if (key.startsWith('thpt_monthly_remarks_') && remoteVal && typeof remoteVal === 'object') {
          const localRaw = localStorage.getItem(key);
          const localVal = localRaw ? JSON.parse(localRaw) : null;
          const rTime = remoteVal.updatedAt ? new Date(remoteVal.updatedAt).getTime() : 0;
          const lTime = localVal?.updatedAt ? new Date(localVal.updatedAt).getTime() : 0;
          if (!localVal || rTime >= lTime) {
            if (JSON.stringify(localVal) !== JSON.stringify(remoteVal)) {
              localStorage.setItem(key, JSON.stringify(remoteVal));
              changed = true;
            }
          }
        } else if (key.startsWith('thpt_weekly_reports_state_37w_v7_sept07') && Array.isArray(remoteVal)) {
          const localRaw = localStorage.getItem(key);
          const localList: any[] = localRaw ? JSON.parse(localRaw) : [];
          if (!Array.isArray(localList) || localList.length === 0) {
            localStorage.setItem(key, JSON.stringify(remoteVal));
            changed = true;
          } else {
            const byWeek = new Map<number, any>();
            localList.forEach((r: any) => { if (r?.weekNumber) byWeek.set(r.weekNumber, r); });
            let localUpdated = false;
            remoteVal.forEach((rr: any) => {
              if (!rr?.weekNumber) return;
              const existing = byWeek.get(rr.weekNumber);
              if (!existing) {
                byWeek.set(rr.weekNumber, rr);
                localUpdated = true;
              } else if (
                rr.teacherFeedback !== existing.teacherFeedback ||
                rr.strengths !== existing.strengths ||
                rr.weaknesses !== existing.weaknesses ||
                rr.nextWeekPlan !== existing.nextWeekPlan ||
                rr.status !== existing.status
              ) {
                byWeek.set(rr.weekNumber, { ...existing, ...rr });
                localUpdated = true;
              }
            });
            if (localUpdated) {
              localStorage.setItem(key, JSON.stringify(Array.from(byWeek.values())));
              changed = true;
            }
          }
        }
      });
    } catch (e) {
      console.warn('[mergeReportRemarksSyncMap error]', e);
    }
    return changed;
  },

  getFullSyncPayload(): Record<string, any> {
    return {
      type: 'SO_THI_DUA_FULL_SYNC',
      version: '1.3.0',
      timestamp: new Date().toISOString(),
      school: this.getSchool(),
      classInfo: this.getClassInfo(),
      allClasses: this.getAllClasses(),
      teachers: this.getTeachers(),
      students: this.getStudents(),
      accounts: this.getAccounts(),
      rules: this.getRules(),
      attendance: this.getAttendance(),
      competitionLogs: this.getCompetitionLogs(),
      violations: this.getViolations(),
      achievements: this.getAchievements(),
      notifications: this.getNotifications(),
      assignments: this.getAssignments(),
      config: this.getRuleConfig(),
      auditLogs: this.getAuditLogs(),
      officerAppointments: this.getOfficerAppointments(),
      deletedStudentIds: this.getDeletedStudentIds(),
      deletedAssignmentIds: this.getDeletedAssignmentIds(),
      deletedViolationIds: this.getDeletedViolationIds(),
      deletedAchievementIds: this.getDeletedAchievementIds(),
      deletedCompetitionLogIds: this.getDeletedCompetitionLogIds(),
      deletedClassIds: this.getDeletedClassIds(),
      classSubjectTeachers: this.getClassSubjectTeachers(),
      gradebookMap: this.getGradebookSyncMap(),
      reportRemarksMap: this.getReportRemarksSyncMap(),
    };
  },

  async pushToCloudServer(): Promise<{
    success: boolean;
    message: string;
    timestamp?: string;
    persistent?: boolean;
    storage?: string;
    warning?: string;
  }> {
    if (typeof window === 'undefined') return { success: false, message: 'SSR' };

    // Serialize concurrent pushes without ever entering an infinite retry loop
    if (isPushingToCloud && activePushPromise) {
      pushAgainAfterCurrent = true;
      const prevRes = await activePushPromise;
      return prevRes;
    }

    if (cloudAutoSyncTimer) {
      clearTimeout(cloudAutoSyncTimer);
      cloudAutoSyncTimer = null;
    }

    isPushingToCloud = true;
    hasDirtyLocalChanges = false;

    const runPush = async () => {
      try {
        const payload = this.getFullSyncPayload();
        const isFirebaseActive = FirebaseSyncService.isActive() && !FirebaseSyncService.isQuotaCoolingDown();

        // Push to Firebase Cloud Firestore in parallel when authenticated and not in quota cooldown
        const firebasePromise = isFirebaseActive
          ? FirebaseSyncService.pushLocalState(false).catch((err) => ({
              success: false,
              writtenShards: 0,
              message: err?.message,
            }))
          : Promise.resolve(null);

        let serverData: any = null;
        let serverError: Error | null = null;
        try {
          const res = await fetch(`/api/sync/state?t=${Date.now()}`, {
            method: 'POST',
            cache: 'no-store',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          if (!res.ok) {
            throw new Error(`Server status ${res.status}`);
          }
          serverData = await res.json();
        } catch (err: any) {
          serverError = err;
        }

        const fbResult = await firebasePromise;

        // If Firebase Firestore succeeded, multi-device persistence is guaranteed even on Vercel /tmp
        if (fbResult && fbResult.success) {
          const now = fbResult.timestamp || serverData?.syncedAt || new Date().toISOString();
          this.saveSyncMeta({
            lastSyncedAt: now,
            status: 'synced',
            storage: 'firebase-firestore',
            persistent: true,
            warning: undefined,
          });
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('so_thi_dua_cloud_pushed', {
                detail: {
                  timestamp: now,
                  persistent: true,
                  storage: 'firebase-firestore',
                },
              })
            );
          }
          return {
            success: true,
            message: fbResult.message || 'Đã đồng bộ đa thiết bị qua Firebase Firestore!',
            timestamp: now,
            persistent: true,
            storage: 'firebase-firestore',
          };
        }

        if (serverError || !serverData) {
          throw serverError || new Error('Server sync failed');
        }

        const now = serverData.syncedAt || new Date().toISOString();
        const isPersistent = serverData.persistent !== false;
        const storageBackend = serverData.storage;
        const warning = serverData.persistenceWarning;

        this.saveSyncMeta({
          lastSyncedAt: now,
          status: isPersistent ? 'synced' : 'error',
          storage: storageBackend,
          persistent: isPersistent,
          warning,
        });

        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('so_thi_dua_cloud_pushed', {
              detail: {
                timestamp: now,
                persistent: isPersistent,
                storage: storageBackend,
                warning,
              },
            })
          );
        }

        return {
          success: true,
          message: isPersistent
            ? 'Đã đồng bộ lên máy chủ thành công!'
            : warning || 'Dữ liệu chỉ mới lưu tạm trên máy chủ Vercel (chưa bật đồng bộ Firebase).',
          timestamp: now,
          persistent: isPersistent,
          storage: storageBackend,
          warning,
        };
      } catch (err: any) {
        // Restore dirty flag so next sync retries instead of overwriting unsent local edits
        hasDirtyLocalChanges = true;
        console.warn('Cloud sync push failed (offline or server not available):', err?.message);
        const warning = 'Không thể kết nối máy chủ để lưu dữ liệu.';
        this.saveSyncMeta({ ...this.getSyncMeta(), status: 'error', warning });
        if (typeof window !== 'undefined') {
          window.dispatchEvent(
            new CustomEvent('so_thi_dua_cloud_pushed', {
              detail: {
                success: false,
                persistent: false,
                warning,
              },
            })
          );
        }
        return { success: false, message: warning };
      } finally {
        isPushingToCloud = false;
        activePushPromise = null;
      }
    };

    activePushPromise = runPush();
    const result = await activePushPromise;

    // Only coalesce ONE follow-up push if NEW local edits arrived during a SUCCESSFUL push (never loop on error/quota)
    if (pushAgainAfterCurrent && result.success && !FirebaseSyncService.isQuotaCoolingDown()) {
      pushAgainAfterCurrent = false;
      this.scheduleCloudSync(1500);
    } else {
      pushAgainAfterCurrent = false;
    }

    return result;
  },

  async syncWithCloudServer(): Promise<{
    success: boolean;
    message: string;
    updated: boolean;
    persistent?: boolean;
    storage?: string;
  }> {
    try {
      if (typeof window === 'undefined') return { success: false, message: 'SSR', updated: false };

      // CRITICAL: Never pull stale remote state while local edits are pending or pushing.
      // Flush local edits to the server FIRST so the server merges them cleanly before we pull.
      if (cloudAutoSyncTimer || hasDirtyLocalChanges || isPushingToCloud) {
        const pushRes = await this.pushToCloudServer();
        if (!pushRes.success) {
          return {
            success: false,
            message: 'Đang giữ dữ liệu cục bộ chưa gửi lên máy chủ (ngoại tuyến).',
            updated: false,
          };
        }
      }

      const res = await fetch(`/api/sync/state?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`Status ${res.status}`);

      const result = await res.json();
      if (!result.exists || !result.data) {
        // First time: push local data to server
        const initPush = await this.pushToCloudServer();
        return {
          success: true,
          message: 'Đã khởi tạo bản đồng bộ đầu tiên lên máy chủ.',
          updated: true,
          persistent: initPush.persistent,
          storage: initPush.storage,
        };
      }

      const remote = result.data;
      let hasUpdates = false;

      // 1. Sync tombstones (deleted student IDs, violation IDs, achievement IDs) across devices
      if (Array.isArray(remote.deletedStudentIds) && remote.deletedStudentIds.length > 0) {
        const localDeleted = this.getDeletedStudentIds();
        const official11A2Codes = new Set(
          INITIAL_STUDENTS.filter((s) => s.classId === 'cls-11a2' || (!s.classId && String(s.id).startsWith('hs-')))
            .flatMap((s) => [String(s.id).toLowerCase(), String(s.studentCode).toLowerCase()])
        );
        const merged = Array.from(new Set([...localDeleted, ...remote.deletedStudentIds]))
          .filter((id) => !official11A2Codes.has(String(id).toLowerCase()));
        setItem(STORAGE_KEYS.DELETED_STUDENT_IDS, merged);
      }
      if (Array.isArray(remote.deletedViolationIds) && remote.deletedViolationIds.length > 0) {
        const localDeleted = this.getDeletedViolationIds();
        const merged = Array.from(new Set([...localDeleted, ...remote.deletedViolationIds]));
        setItem(STORAGE_KEYS.DELETED_VIOLATION_IDS, merged);
      }
      if (Array.isArray(remote.deletedAchievementIds) && remote.deletedAchievementIds.length > 0) {
        const localDeleted = this.getDeletedAchievementIds();
        const merged = Array.from(new Set([...localDeleted, ...remote.deletedAchievementIds]));
        setItem(STORAGE_KEYS.DELETED_ACHIEVEMENT_IDS, merged);
      }
      if (Array.isArray(remote.deletedCompetitionLogIds) && remote.deletedCompetitionLogIds.length > 0) {
        const localDeleted = this.getDeletedCompetitionLogIds();
        const merged = Array.from(new Set([...localDeleted, ...remote.deletedCompetitionLogIds]));
        setItem(STORAGE_KEYS.DELETED_COMPETITION_LOG_IDS, merged);
      }
      if (Array.isArray(remote.deletedClassIds) && remote.deletedClassIds.length > 0) {
        const localDeleted = this.getDeletedClassIds();
        const merged = Array.from(new Set([...localDeleted, ...remote.deletedClassIds]))
          .filter((id) => id !== 'cls-11a2' && id !== '11A2');
        setItem(STORAGE_KEYS.DELETED_CLASS_IDS, merged);
      }
      const deletedIds = new Set(
        this.getDeletedStudentIds().map((id) => String(id).trim().toLowerCase())
      );
      const deletedVioIds = new Set(
        this.getDeletedViolationIds().map((id) => String(id).trim().toLowerCase())
      );
      const deletedAchIds = new Set(
        this.getDeletedAchievementIds().map((id) => String(id).trim().toLowerCase())
      );
      const deletedLogIds = new Set(
        this.getDeletedCompetitionLogIds().map((id) => String(id).trim().toLowerCase())
      );
      const activeDeletedClasses = new Set(
        this.getDeletedClassIds().map((id) => String(id).trim().toLowerCase())
      );

      // 2. Smart merge students (authoritative from server, filtered by tombstones)
      if (Array.isArray(remote.students)) {
        const cleanedRemote = remote.students.filter((s: Student) => {
          const sId = String(s.id || '').trim().toLowerCase();
          const sCode = String(s.studentCode || '').trim().toLowerCase();
          if (deletedIds.has(sId)) return false;
          if (sCode && deletedIds.has(sCode)) return false;
          return true;
        });
        const remoteClassIds = new Set(
          cleanedRemote.map((s: Student) => s.classId || 'cls-11a2')
        );
        const remoteIds = new Set(cleanedRemote.map((s: Student) => s.id));
        const localStudents = this.getStudents().filter((s) => {
          const sId = String(s.id || '').trim().toLowerCase();
          const sCode = String(s.studentCode || '').trim().toLowerCase();
          if (deletedIds.has(sId)) return false;
          if (sCode && deletedIds.has(sCode)) return false;
          return true;
        });
        // Only keep local students if their class is NOT present on the remote payload
        const newlyAddedLocally = localStudents.filter(
          (s) => !remoteIds.has(s.id) && !remoteClassIds.has(s.classId || 'cls-11a2')
        );

        let finalStudents = this.deduplicateStudents([...cleanedRemote, ...newlyAddedLocally]);

        // CRITICAL: Protect 11A2 from becoming empty
        const st11A2Final = finalStudents.filter((s) => s.classId === 'cls-11a2' || (!s.classId && String(s.id).startsWith('hs-')));
        if (st11A2Final.length === 0) {
          const local11A2 = localStudents.filter((s) => s.classId === 'cls-11a2' || (!s.classId && String(s.id).startsWith('hs-')));
          if (local11A2.length > 0) {
            finalStudents = this.deduplicateStudents([...finalStudents, ...local11A2]);
          } else {
            const official11A2 = INITIAL_STUDENTS.filter((s) => s.classId === 'cls-11a2' || (!s.classId && String(s.id).startsWith('hs-')));
            finalStudents = this.deduplicateStudents([...finalStudents, ...official11A2]);
          }
        }

        // CRITICAL: Protect 11A6 from becoming empty
        const st11A6Final = finalStudents.filter((s) => s.classId === 'cls-1789451549281');
        if (st11A6Final.length === 0) {
          const local11A6 = localStudents.filter((s) => s.classId === 'cls-1789451549281');
          if (local11A6.length > 0) {
            finalStudents = this.deduplicateStudents([...finalStudents, ...local11A6]);
          } else {
            const official11A6 = INITIAL_STUDENTS.filter((s) => s.classId === 'cls-1789451549281');
            if (official11A6.length > 0) {
              finalStudents = this.deduplicateStudents([...finalStudents, ...official11A6]);
            }
          }
        }

        setItem(STORAGE_KEYS.STUDENTS, finalStudents);
        hasUpdates = true;
      }

      // 3. Classes and ClassInfo: Remote allClasses is the authoritative state of school classes
      if (Array.isArray(remote.allClasses) && remote.allClasses.length > 0) {
        const allCurrentStudents = this.getStudents();
        const localClasses = this.getAllClasses();
        const localClassMap = new Map<string, ClassInfo>();
        localClasses.forEach((c) => {
          if (c?.id) localClassMap.set(c.id, c);
        });

        const classMap = new Map<string, ClassInfo>();

        remote.allClasses.forEach((rc: ClassInfo) => {
          const rId = String(rc?.id || '').trim().toLowerCase();
          const rName = String(rc?.name || '').trim().toLowerCase();
          // Never revive deleted classes
          if (activeDeletedClasses.has(rId) || activeDeletedClasses.has(rName)) {
            return;
          }
          const count = allCurrentStudents.filter(
            (s) => s.classId === rc.id || (!s.classId && rc.id === 'cls-11a2')
          ).length;

          const local = localClassMap.get(rc.id);
          const localTeacherTime = local?.teacherUpdatedAt ? new Date(local.teacherUpdatedAt).getTime() : 0;
          const remoteTeacherTime = (rc as any)?.teacherUpdatedAt ? new Date((rc as any).teacherUpdatedAt).getTime() : 0;
          const keepLocalTeacher = !!(local && local.homeroomTeacher && localTeacherTime >= remoteTeacherTime);

          classMap.set(rc.id, {
            ...rc,
            homeroomTeacher: keepLocalTeacher ? local.homeroomTeacher : (rc.homeroomTeacher || local?.homeroomTeacher || ''),
            teacherPhone: keepLocalTeacher && local.teacherPhone !== undefined ? local.teacherPhone : (rc.teacherPhone ?? local?.teacherPhone),
            teacherEmail: keepLocalTeacher && local.teacherEmail !== undefined ? local.teacherEmail : (rc.teacherEmail ?? local?.teacherEmail),
            room: keepLocalTeacher && local.room ? local.room : (rc.room ?? local?.room),
            slogan: keepLocalTeacher && local.slogan ? local.slogan : (rc.slogan ?? local?.slogan),
            teacherUpdatedAt: keepLocalTeacher ? local.teacherUpdatedAt : (rc as any).teacherUpdatedAt,
            totalStudents: count > 0 ? count : (rc.totalStudents || 40),
          });
        });

        // Ensure 11A2 of Thầy Võ Văn Triết is ALWAYS preserved
        if (!Array.from(classMap.values()).some((c) => c.id === 'cls-11a2' || c.name === '11A2')) {
          const local11A2 = this.getAllClasses().find((c) => c.id === 'cls-11a2' || c.name === '11A2') || INITIAL_ALL_CLASSES.find((c) => c.id === 'cls-11a2');
          if (local11A2) classMap.set('cls-11a2', local11A2);
        }

        const finalClasses = Array.from(classMap.values()).filter((c) => {
          const cId = String(c?.id || '').trim().toLowerCase();
          const cName = String(c?.name || '').trim().toLowerCase();
          return !activeDeletedClasses.has(cId) && !activeDeletedClasses.has(cName);
        });
        setItem(STORAGE_KEYS.ALL_CLASSES, finalClasses);
        hasUpdates = true;
      }

      if (remote.classInfo) {
        const currentLocalClass = this.getClassInfo();
        const allCurrentStudents = this.getStudents();
        // ONLY update STORAGE_KEYS.CLASS if currentLocalClass matches remote.classInfo.id
        if (currentLocalClass.id === remote.classInfo.id) {
          const myCount = allCurrentStudents.filter(
            (s) => s.classId === remote.classInfo.id || (!s.classId && remote.classInfo.id === 'cls-11a2')
          ).length;

          const localTeacherTime = currentLocalClass.teacherUpdatedAt ? new Date(currentLocalClass.teacherUpdatedAt).getTime() : 0;
          const remoteTeacherTime = (remote.classInfo as any).teacherUpdatedAt ? new Date((remote.classInfo as any).teacherUpdatedAt).getTime() : 0;
          const keepLocalTeacher = !!(currentLocalClass.homeroomTeacher && localTeacherTime >= remoteTeacherTime);

          const mergedClassInfo: ClassInfo = {
            ...currentLocalClass,
            ...remote.classInfo,
            homeroomTeacher: keepLocalTeacher ? currentLocalClass.homeroomTeacher : (remote.classInfo.homeroomTeacher || currentLocalClass.homeroomTeacher),
            teacherPhone: keepLocalTeacher && currentLocalClass.teacherPhone !== undefined ? currentLocalClass.teacherPhone : (remote.classInfo.teacherPhone !== undefined && remote.classInfo.teacherPhone !== '' ? remote.classInfo.teacherPhone : currentLocalClass.teacherPhone),
            teacherEmail: keepLocalTeacher && currentLocalClass.teacherEmail !== undefined ? currentLocalClass.teacherEmail : (remote.classInfo.teacherEmail !== undefined && remote.classInfo.teacherEmail !== '' ? remote.classInfo.teacherEmail : currentLocalClass.teacherEmail),
            room: keepLocalTeacher && currentLocalClass.room ? currentLocalClass.room : (remote.classInfo.room || currentLocalClass.room),
            slogan: keepLocalTeacher && currentLocalClass.slogan ? currentLocalClass.slogan : (remote.classInfo.slogan || currentLocalClass.slogan),
            teacherUpdatedAt: keepLocalTeacher ? currentLocalClass.teacherUpdatedAt : (remote.classInfo as any).teacherUpdatedAt,
            totalStudents: myCount > 0 ? myCount : (remote.classInfo.totalStudents || currentLocalClass.totalStudents),
          };
          setItem(STORAGE_KEYS.CLASS, mergedClassInfo);
          hasUpdates = true;
        }
      }

      // 4. Smart merge teachers
      if (Array.isArray(remote.teachers) && remote.teachers.length > 0) {
        const localTeachers = this.getTeachers();
        const teacherMap = new Map<string, Teacher>();
        localTeachers.forEach((t) => teacherMap.set(t.id || t.classId || t.className, t));
        remote.teachers.forEach((rt: Teacher) => {
          const key = rt.id || rt.classId || rt.className;
          const local = teacherMap.get(key);
          if (local) {
            teacherMap.set(key, {
              ...local,
              ...rt,
              fullName: rt.fullName || local.fullName,
              phoneNumber: rt.phoneNumber !== undefined && rt.phoneNumber !== '' ? rt.phoneNumber : local.phoneNumber,
              email: rt.email !== undefined && rt.email !== '' ? rt.email : local.email,
              subject: rt.subject || local.subject,
              gender: rt.gender || local.gender,
              canEditScores: rt.canEditScores !== undefined ? rt.canEditScores : (local.canEditScores ?? true),
            });
          } else {
            teacherMap.set(key, {
              ...rt,
              canEditScores: rt.canEditScores ?? true,
            });
          }
        });
        this.saveTeachers(Array.from(teacherMap.values()));
        hasUpdates = true;
      }

      // 4.1. Class Subject Teachers (Remote is authoritative when newer or updated)
      if (Array.isArray(remote.classSubjectTeachers) && remote.classSubjectTeachers.length > 0) {
        const localCST = this.getClassSubjectTeachers();
        const cstMap = new Map<string, ClassSubjectTeacher>();
        localCST.forEach((t) => cstMap.set(`${t.classId}_${t.subjectId}`, t));
        remote.classSubjectTeachers.forEach((rt: ClassSubjectTeacher) => {
          const key = `${rt.classId}_${rt.subjectId}`;
          const local = cstMap.get(key);
          if (!local) {
            cstMap.set(key, rt);
          } else {
            const localTime = local.assignedAt ? new Date(local.assignedAt).getTime() : 0;
            const remoteTime = rt.assignedAt ? new Date(rt.assignedAt).getTime() : 0;
            if (remoteTime >= localTime) {
              cstMap.set(key, { ...local, ...rt, teacherName: rt.teacherName || local.teacherName });
            } else {
              cstMap.set(key, { ...rt, ...local, teacherName: local.teacherName || rt.teacherName });
            }
          }
        });
        setItem(STORAGE_KEYS.CLASS_SUBJECT_TEACHERS, Array.from(cstMap.values()));
        hasUpdates = true;
      }

      // 5. Accounts (cleaned of deleted student logins and preserving updated passwords)
      if (Array.isArray(remote.accounts) && remote.accounts.length > 0) {
        const cleanedRemoteAccounts = remote.accounts.filter(
          (a: UserAccount) =>
            !deletedIds.has(a.studentId || '') &&
            !deletedIds.has(a.studentCode || '') &&
            !deletedIds.has(a.username || '')
        );
        const localAccounts = this.getAccounts();
        const defaultPasswords = ['admin123', 'gvcn123', 'bch123', 'bgh123', '123456'];
        const mergedList = [...localAccounts];

        cleanedRemoteAccounts.forEach((remoteAcc: UserAccount) => {
          const rId = (remoteAcc.id || '').toLowerCase().trim();
          const rUser = (remoteAcc.username || '').toLowerCase().trim();
          const rStCode = (remoteAcc.studentCode || '').toLowerCase().trim();
          const rStId = (remoteAcc.studentId || '').toLowerCase().trim();

          const localIndex = mergedList.findIndex((a) => {
            const aId = (a.id || '').toLowerCase().trim();
            const aUser = (a.username || '').toLowerCase().trim();
            const aStCode = (a.studentCode || '').toLowerCase().trim();
            const aStId = (a.studentId || '').toLowerCase().trim();

            return (
              (rId && aId && rId === aId) ||
              (rStId && aStId && rStId === aStId) ||
              (rStCode && aStCode && rStCode === aStCode) ||
              (rUser && aUser && rUser === aUser) ||
              (rStCode && aUser && rStCode === aUser) ||
              (rUser && aStCode && rUser === aStCode)
            );
          });

          if (localIndex >= 0) {
            const localAcc = mergedList[localIndex];
            const isLocalDefault = defaultPasswords.includes(String(localAcc.password || '').trim().toLowerCase());
            const isRemoteDefault = defaultPasswords.includes(String(remoteAcc.password || '').trim().toLowerCase());

            let chosenPassword = localAcc.password || remoteAcc.password;
            if (!isLocalDefault && isRemoteDefault) {
              // Local has non-default custom password, remote has default -> keep local!
              chosenPassword = localAcc.password;
            } else if (isLocalDefault && !isRemoteDefault) {
              // Remote has custom password, local has default -> adopt remote
              chosenPassword = remoteAcc.password;
            } else if (localAcc.lastUpdated && remoteAcc.lastUpdated && localAcc.lastUpdated >= remoteAcc.lastUpdated) {
              // Local update is newer or equal -> keep local
              chosenPassword = localAcc.password;
            } else if (remoteAcc.lastUpdated && localAcc.lastUpdated && remoteAcc.lastUpdated > localAcc.lastUpdated) {
              // Remote update is strictly newer -> adopt remote
              chosenPassword = remoteAcc.password;
            } else {
              chosenPassword = localAcc.password || remoteAcc.password;
            }

            mergedList[localIndex] = {
              ...remoteAcc,
              ...localAcc,
              password: chosenPassword,
              lastUpdated: localAcc.lastUpdated && (!remoteAcc.lastUpdated || localAcc.lastUpdated >= remoteAcc.lastUpdated)
                ? localAcc.lastUpdated
                : (remoteAcc.lastUpdated || localAcc.lastUpdated),
              updatedBy: localAcc.updatedBy || remoteAcc.updatedBy,
            };
          } else {
            mergedList.push(remoteAcc);
          }
        });
        setItem(STORAGE_KEYS.ACCOUNTS, mergedList);
        hasUpdates = true;
      }

      // 6. Violations, Achievements, Logs with Smart Merge and GVCN Status Preservation
      if (Array.isArray(remote.violations)) {
        const localViolations = this.getViolations().filter((v) => !deletedVioIds.has(String(v?.id || '').trim().toLowerCase()));
        const vioMap = new Map<string, Violation>();
        const isFinalStatus = (s?: string) => s === 'Đã duyệt' || s === 'Từ chối' || s === 'Đã xử lý';

        // Add local violations first
        localViolations.forEach((v) => {
          if (v?.id && !deletedVioIds.has(String(v.id).trim().toLowerCase())) {
            vioMap.set(v.id, v);
          }
        });

        // Merge remote violations with status preservation
        remote.violations.forEach((v: Violation) => {
          if (!v?.id || deletedVioIds.has(String(v.id).trim().toLowerCase())) return;
          const existing = vioMap.get(v.id);
          if (!existing) {
            vioMap.set(v.id, v);
          } else {
            let resolvedStatus = v.status || existing.status;
            if (isFinalStatus(existing.status) && !isFinalStatus(v.status)) {
              resolvedStatus = existing.status;
            }
            const localTime = String(existing.updatedAt || existing.createdAt || '');
            const remoteTime = String(v.updatedAt || v.createdAt || '');

            if (localTime >= remoteTime) {
              // Local is newer or equal -> keep local modified fields
              vioMap.set(v.id, {
                ...v,
                ...existing,
                status: resolvedStatus,
                approvedBy: existing.approvedBy || v.approvedBy,
                approvedAt: existing.approvedAt || v.approvedAt,
              });
            } else {
              // Remote is strictly newer
              vioMap.set(v.id, {
                ...existing,
                ...v,
                status: resolvedStatus,
                approvedBy: v.approvedBy || existing.approvedBy,
                approvedAt: v.approvedAt || existing.approvedAt,
              });
            }
          }
        });

        // Sort descending by violation date first
        const mergedVio = sortRecordsByEventDate(Array.from(vioMap.values()), 'desc');

        if (JSON.stringify(localViolations) !== JSON.stringify(mergedVio)) {
          setItem(STORAGE_KEYS.VIOLATIONS, mergedVio);
          hasUpdates = true;
        }
      }

      if (Array.isArray(remote.achievements)) {
        const localAchievements = this.getAchievements().filter((a) => !deletedAchIds.has(String(a?.id || '').trim().toLowerCase()));
        const achMap = new Map<string, Achievement>();
        const isFinalStatus = (s?: string) => s === 'Đã duyệt' || s === 'Từ chối';

        localAchievements.forEach((a) => {
          if (a?.id && !deletedAchIds.has(String(a.id).trim().toLowerCase())) {
            achMap.set(a.id, a);
          }
        });

        remote.achievements.forEach((a: Achievement) => {
          if (!a?.id || deletedAchIds.has(String(a.id).trim().toLowerCase())) return;
          const existing = achMap.get(a.id);
          if (!existing) {
            achMap.set(a.id, a);
          } else {
            let resolvedStatus = a.status || existing.status;
            if (isFinalStatus(existing.status) && !isFinalStatus(a.status)) {
              resolvedStatus = existing.status;
            }
            const localTime = String(existing.updatedAt || existing.createdAt || '');
            const remoteTime = String(a.updatedAt || a.createdAt || '');

            if (localTime >= remoteTime) {
              // Local is newer or equal -> keep local modified fields
              achMap.set(a.id, {
                ...a,
                ...existing,
                status: resolvedStatus,
                approvedBy: existing.approvedBy || a.approvedBy,
                approvedAt: existing.approvedAt || a.approvedAt,
              });
            } else {
              // Remote is strictly newer
              achMap.set(a.id, {
                ...existing,
                ...a,
                status: resolvedStatus,
                approvedBy: a.approvedBy || existing.approvedBy,
                approvedAt: a.approvedAt || existing.approvedAt,
              });
            }
          }
        });

        // Sort descending by achievement date first
        const mergedAch = sortRecordsByEventDate(Array.from(achMap.values()), 'desc');

        if (JSON.stringify(localAchievements) !== JSON.stringify(mergedAch)) {
          setItem(STORAGE_KEYS.ACHIEVEMENTS, mergedAch);
          hasUpdates = true;
        }
      }

      if (Array.isArray(remote.competitionLogs)) {
        const localLogs = this.getCompetitionLogs().filter(
          (l: CompetitionLog) =>
            !deletedIds.has(String(l?.studentId || '').trim().toLowerCase()) &&
            !deletedLogIds.has(String(l?.id || '').trim().toLowerCase()) &&
            !deletedVioIds.has(String(l?.reportId || '').trim().toLowerCase()) &&
            !deletedAchIds.has(String(l?.reportId || '').trim().toLowerCase())
        );
        const logMap = new Map<string, CompetitionLog>();
        localLogs.forEach((l) => {
          if (l?.id) logMap.set(l.id, l);
        });
        remote.competitionLogs.forEach((l: CompetitionLog) => {
          if (
            !l?.id ||
            deletedIds.has(String(l.studentId || '').trim().toLowerCase()) ||
            deletedLogIds.has(String(l.id || '').trim().toLowerCase()) ||
            deletedVioIds.has(String(l.reportId || '').trim().toLowerCase()) ||
            deletedAchIds.has(String(l.reportId || '').trim().toLowerCase())
          ) {
            return;
          }
          const existing = logMap.get(l.id);
          if (!existing) {
            logMap.set(l.id, l);
          } else {
            const localTime = parseAttendanceTimestamp(existing.updatedAt || existing.createdAt);
            const remoteTime = parseAttendanceTimestamp(l.updatedAt || l.createdAt);
            logMap.set(l.id, remoteTime > localTime ? { ...existing, ...l } : { ...l, ...existing });
          }
        });
        const mergedLogs = sortRecordsByEventDate(Array.from(logMap.values()), 'desc');
        if (JSON.stringify(localLogs) !== JSON.stringify(mergedLogs)) {
          setItem(STORAGE_KEYS.COMPETITION_LOGS, mergedLogs);
          hasUpdates = true;
        }
      }

      if (Array.isArray(remote.rules) && remote.rules.length > 0) {
        const localRules = this.getRules();
        if (JSON.stringify(localRules) !== JSON.stringify(remote.rules)) {
          setItem(STORAGE_KEYS.RULES, remote.rules);
          hasUpdates = true;
        }
      }

      if (Array.isArray(remote.attendance)) {
        const localAttendance = this.getAttendance();
        const attendanceMap = new Map<string, AttendanceRecord>();
        // 1. Keep all non-deleted local attendance
        localAttendance.forEach((r) => {
          if (!deletedIds.has(r.studentId)) {
            const key = `${r.date}_${r.session || 'morning'}_${String(r.studentId).toLowerCase().trim()}`;
            attendanceMap.set(key, r);
          }
        });
        // 2. Merge remote attendance (only when remote is strictly newer or missing locally)
        remote.attendance.forEach((r: AttendanceRecord) => {
          if (!deletedIds.has(r.studentId)) {
            const key = `${r.date}_${r.session || 'morning'}_${String(r.studentId).toLowerCase().trim()}`;
            const existing = attendanceMap.get(key);
            if (!existing) {
              attendanceMap.set(key, r);
            } else {
              const remoteTime = parseAttendanceTimestamp(r.updatedAt);
              const localTime = parseAttendanceTimestamp(existing.updatedAt);
              // CRITICAL: Strictly greater! Local edit always wins when times are equal or newer
              if (remoteTime > localTime) {
                attendanceMap.set(key, r);
              }
            }
          }
        });
        const mergedAttendance = Array.from(attendanceMap.values());
        if (JSON.stringify(localAttendance) !== JSON.stringify(mergedAttendance)) {
          setItem(STORAGE_KEYS.ATTENDANCE, mergedAttendance);
          hasUpdates = true;
        }
      }

      // 7. Notifications, Assignments, Config, School, Appointments
      if (Array.isArray(remote.deletedAssignmentIds)) {
        const localDeleted = this.getDeletedAssignmentIds();
        const merged = Array.from(new Set([...localDeleted, ...remote.deletedAssignmentIds]));
        setItem(STORAGE_KEYS.DELETED_ASSIGNMENT_IDS, merged);
      }
      const activeDeletedAsgIds = new Set(
        this.getDeletedAssignmentIds().map((id) => String(id).trim().toLowerCase())
      );

      if (Array.isArray(remote.notifications)) {
        const localNotifs = this.getNotifications();
        const notifMap = new Map<string, NotificationItem>();
        localNotifs.forEach((n) => notifMap.set(n.id, n));
        remote.notifications.forEach((n: NotificationItem) => notifMap.set(n.id, n));
        const mergedNotifs = Array.from(notifMap.values());
        if (JSON.stringify(localNotifs) !== JSON.stringify(mergedNotifs)) {
          setItem(STORAGE_KEYS.NOTIFICATIONS, mergedNotifs);
          hasUpdates = true;
        }
      }
      if (Array.isArray(remote.assignments)) {
        const localAsgs = this.getAssignments().filter(
          (a) => !activeDeletedAsgIds.has(String(a.id || '').trim().toLowerCase())
        );
        const cleanedRemote = remote.assignments.filter(
          (a: AssignmentItem) => !activeDeletedAsgIds.has(String(a.id || '').trim().toLowerCase())
        );
        const asgMap = new Map<string, AssignmentItem>();
        cleanedRemote.forEach((a: AssignmentItem) => asgMap.set(a.id, a));
        localAsgs.forEach((a) => {
          if (!asgMap.has(a.id)) {
            asgMap.set(a.id, a);
          }
        });
        const mergedAsgs = Array.from(asgMap.values());
        if (JSON.stringify(localAsgs) !== JSON.stringify(mergedAsgs)) {
          setItem(STORAGE_KEYS.ASSIGNMENTS, mergedAsgs);
          hasUpdates = true;
        }
      }
      if (remote.config) {
        setItem(STORAGE_KEYS.CONFIG, remote.config);
        hasUpdates = true;
      }
      if (Array.isArray(remote.auditLogs)) {
        setItem(STORAGE_KEYS.AUDIT_LOGS, remote.auditLogs);
      }
      if (remote.school) {
        setItem(STORAGE_KEYS.SCHOOL, remote.school);
      }
      if (Array.isArray(remote.officerAppointments)) {
        const localAppointments = this.getOfficerAppointments();
        const filteredRemote = remote.officerAppointments.filter(
          (a: ClassOfficerAppointment) => !deletedIds.has(a.studentId) && !deletedIds.has(a.studentCode)
        );
        if (JSON.stringify(localAppointments) !== JSON.stringify(filteredRemote)) {
          setItem(STORAGE_KEYS.OFFICER_APPOINTMENTS, filteredRemote);
          hasUpdates = true;
        }
      }

      // 8. Gradebook & Weekly/Monthly Report Remarks
      if (remote.gradebookMap && typeof remote.gradebookMap === 'object') {
        if (this.mergeGradebookSyncMap(remote.gradebookMap)) {
          hasUpdates = true;
        }
      }
      if (remote.reportRemarksMap && typeof remote.reportRemarksMap === 'object') {
        if (this.mergeReportRemarksSyncMap(remote.reportRemarksMap)) {
          hasUpdates = true;
        }
      }

      // Recalibrate locally so all scores reflect deduplicated competition logs
      const recalibrated = this.recalibrateScoresAndDeduplicate();
      if (recalibrated) {
        hasUpdates = true;
      }

      // Rescue local-only records (e.g. entered while offline or before cloud storage was connected):
      // If local still holds non-deleted violations, achievements, competitionLogs, or attendance missing on server, push them up!
      const remoteVioIdSet = new Set(
        (Array.isArray(remote.violations) ? remote.violations : []).map((v: any) => String(v?.id || ''))
      );
      const remoteAchIdSet = new Set(
        (Array.isArray(remote.achievements) ? remote.achievements : []).map((a: any) => String(a?.id || ''))
      );
      const remoteLogIdSet = new Set(
        (Array.isArray(remote.competitionLogs) ? remote.competitionLogs : []).map((l: any) => String(l?.id || ''))
      );
      const remoteAttKeySet = new Set(
        (Array.isArray(remote.attendance) ? remote.attendance : []).map(
          (r: any) => `${r?.date}_${r?.session || 'morning'}_${String(r?.studentId || '').toLowerCase().trim()}`
        )
      );

      const hasUnsyncedLocalScores =
        this.getViolations().some((v) => v?.id && !remoteVioIdSet.has(String(v.id))) ||
        this.getAchievements().some((a) => a?.id && !remoteAchIdSet.has(String(a.id))) ||
        this.getCompetitionLogs().some((l) => l?.id && !remoteLogIdSet.has(String(l.id))) ||
        this.getAttendance().some(
          (r) =>
            r?.studentId &&
            r?.date &&
            !remoteAttKeySet.has(`${r.date}_${r.session || 'morning'}_${String(r.studentId).toLowerCase().trim()}`)
        );

      const isFirebaseActive = FirebaseSyncService.isActive();
      const isPersistent = isFirebaseActive || result.persistent !== false;
      const effectiveStorage = isFirebaseActive ? 'firebase-firestore' : result.storage;
      this.saveSyncMeta({
        lastSyncedAt: result.lastUpdated || new Date().toISOString(),
        status: isPersistent ? 'synced' : 'error',
        storage: effectiveStorage,
        persistent: isPersistent,
        warning: isPersistent
          ? undefined
          : 'Vercel chưa bật Đồng bộ Đám mây Firebase (hoặc Upstash Redis / Vercel Blob).',
      });

      if (hasUpdates && typeof window !== 'undefined') {
        window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
      }

      if (hasUnsyncedLocalScores && !FirebaseSyncService.isQuotaCoolingDown()) {
        this.scheduleCloudSync(1500);
      }

      return {
        success: true,
        message: isPersistent
          ? 'Dữ liệu toàn trường đã được đồng bộ mới nhất từ đám mây!'
          : 'Máy chủ Vercel đang lưu tạm (/tmp) - hãy đăng nhập Google để bật đồng bộ Firebase đa thiết bị.',
        updated: hasUpdates,
        persistent: isPersistent,
        storage: effectiveStorage,
      };
    } catch (err: any) {
      console.warn('Sync with cloud server failed:', err?.message);
      return { success: false, message: 'Đang dùng dữ liệu cục bộ trên thiết bị.', updated: false };
    }
  },

  mergeRemoteStateDirectly(remote: any): void {
    if (!remote || typeof remote !== 'object') return;
    try {
      if (Array.isArray(remote.deletedViolationIds) && remote.deletedViolationIds.length > 0) {
        const localDeleted = this.getDeletedViolationIds();
        const merged = Array.from(new Set([...localDeleted, ...remote.deletedViolationIds]));
        setItem(STORAGE_KEYS.DELETED_VIOLATION_IDS, merged);
      }
      if (Array.isArray(remote.deletedAchievementIds) && remote.deletedAchievementIds.length > 0) {
        const localDeleted = this.getDeletedAchievementIds();
        const merged = Array.from(new Set([...localDeleted, ...remote.deletedAchievementIds]));
        setItem(STORAGE_KEYS.DELETED_ACHIEVEMENT_IDS, merged);
      }
      if (Array.isArray(remote.deletedCompetitionLogIds) && remote.deletedCompetitionLogIds.length > 0) {
        const localDeleted = this.getDeletedCompetitionLogIds();
        const merged = Array.from(new Set([...localDeleted, ...remote.deletedCompetitionLogIds]));
        setItem(STORAGE_KEYS.DELETED_COMPETITION_LOG_IDS, merged);
      }
      if (Array.isArray(remote.deletedClassIds) && remote.deletedClassIds.length > 0) {
        const localDeleted = this.getDeletedClassIds();
        const merged = Array.from(new Set([...localDeleted, ...remote.deletedClassIds]))
          .filter((id) => id !== 'cls-11a2' && id !== '11A2');
        setItem(STORAGE_KEYS.DELETED_CLASS_IDS, merged);
      }
      const deletedVioIds = new Set(
        this.getDeletedViolationIds().map((id) => String(id).trim().toLowerCase())
      );
      const deletedAchIds = new Set(
        this.getDeletedAchievementIds().map((id) => String(id).trim().toLowerCase())
      );
      const deletedLogIds = new Set(
        this.getDeletedCompetitionLogIds().map((id) => String(id).trim().toLowerCase())
      );
      const activeDeletedClasses = new Set(
        this.getDeletedClassIds().map((id) => String(id).trim().toLowerCase())
      );

      if (Array.isArray(remote.students)) {
        setItem(STORAGE_KEYS.STUDENTS, remote.students);
      }
      const isFinalStatus = (s?: string) => s === 'Đã duyệt' || s === 'Từ chối' || s === 'Đã xử lý';

      if (Array.isArray(remote.violations)) {
        const localVios = this.getViolations();
        const vioMap = new Map<string, any>();
        localVios.forEach((v) => { if (v?.id) vioMap.set(v.id, v); });
        remote.violations.forEach((v: any) => {
          if (!v?.id) return;
          const existing = vioMap.get(v.id);
          if (!existing) {
            vioMap.set(v.id, v);
          } else {
            let resolvedStatus = v.status || existing.status;
            if (isFinalStatus(existing.status) && !isFinalStatus(v.status)) {
              resolvedStatus = existing.status;
            }
            const localTime = parseAttendanceTimestamp(existing.updatedAt || existing.createdAt);
            const remoteTime = parseAttendanceTimestamp(v.updatedAt || v.createdAt);
            const merged = remoteTime > localTime ? { ...existing, ...v } : { ...v, ...existing };
            vioMap.set(v.id, {
              ...merged,
              status: resolvedStatus,
              approvedBy: existing.approvedBy || v.approvedBy,
              approvedAt: existing.approvedAt || v.approvedAt,
            });
          }
        });
        const filteredVios = sortRecordsByEventDate(
          Array.from(vioMap.values()).filter(
            (v: any) => !deletedVioIds.has(String(v?.id || '').trim().toLowerCase())
          ),
          'desc'
        );
        setItem(STORAGE_KEYS.VIOLATIONS, filteredVios);
      }
      if (Array.isArray(remote.achievements)) {
        const localAchs = this.getAchievements();
        const achMap = new Map<string, any>();
        localAchs.forEach((a) => { if (a?.id) achMap.set(a.id, a); });
        remote.achievements.forEach((a: any) => {
          if (!a?.id) return;
          const existing = achMap.get(a.id);
          if (!existing) {
            achMap.set(a.id, a);
          } else {
            let resolvedStatus = a.status || existing.status;
            if (isFinalStatus(existing.status) && !isFinalStatus(a.status)) {
              resolvedStatus = existing.status;
            }
            const localTime = parseAttendanceTimestamp(existing.updatedAt || existing.createdAt);
            const remoteTime = parseAttendanceTimestamp(a.updatedAt || a.createdAt);
            const merged = remoteTime > localTime ? { ...existing, ...a } : { ...a, ...existing };
            achMap.set(a.id, {
              ...merged,
              status: resolvedStatus,
              approvedBy: existing.approvedBy || a.approvedBy,
              approvedAt: existing.approvedAt || a.approvedAt,
            });
          }
        });
        const filteredAchs = sortRecordsByEventDate(
          Array.from(achMap.values()).filter(
            (a: any) => !deletedAchIds.has(String(a?.id || '').trim().toLowerCase())
          ),
          'desc'
        );
        setItem(STORAGE_KEYS.ACHIEVEMENTS, filteredAchs);
      }
      if (Array.isArray(remote.competitionLogs)) {
        const localLogs = this.getCompetitionLogs();
        const logMap = new Map<string, any>();
        localLogs.forEach((l: any) => {
          if (
            l?.id &&
            !deletedLogIds.has(String(l.id).trim().toLowerCase()) &&
            !deletedVioIds.has(String(l?.reportId || '').trim().toLowerCase()) &&
            !deletedAchIds.has(String(l?.reportId || '').trim().toLowerCase())
          ) {
            logMap.set(l.id, l);
          }
        });
        remote.competitionLogs.forEach((l: any) => {
          if (
            l?.id &&
            !deletedLogIds.has(String(l.id).trim().toLowerCase()) &&
            !deletedVioIds.has(String(l?.reportId || '').trim().toLowerCase()) &&
            !deletedAchIds.has(String(l?.reportId || '').trim().toLowerCase())
          ) {
            const existing = logMap.get(l.id);
            if (!existing) {
              logMap.set(l.id, l);
            } else {
              const localTime = parseAttendanceTimestamp(existing.updatedAt || existing.createdAt);
              const remoteTime = parseAttendanceTimestamp(l.updatedAt || l.createdAt);
              logMap.set(l.id, remoteTime > localTime ? { ...existing, ...l } : { ...l, ...existing });
            }
          }
        });
        const mergedLogs = sortRecordsByEventDate(Array.from(logMap.values()), 'desc');
        setItem(STORAGE_KEYS.COMPETITION_LOGS, mergedLogs);
      }
      if (Array.isArray(remote.allClasses)) {
        const localClasses = this.getAllClasses();
        const localClassMap = new Map<string, ClassInfo>();
        localClasses.forEach((c) => {
          if (c?.id) localClassMap.set(c.id, c);
        });

        const filteredClasses = remote.allClasses
          .filter((c: any) => {
            const cId = String(c?.id || '').trim().toLowerCase();
            const cName = String(c?.name || '').trim().toLowerCase();
            return !activeDeletedClasses.has(cId) && !activeDeletedClasses.has(cName);
          })
          .map((rc: ClassInfo) => {
            const local = localClassMap.get(rc.id);
            if (!local) return rc;
            const localTeacherTime = local.teacherUpdatedAt ? new Date(local.teacherUpdatedAt).getTime() : 0;
            const remoteTeacherTime = (rc as any).teacherUpdatedAt ? new Date((rc as any).teacherUpdatedAt).getTime() : 0;
            const keepLocalTeacher = !!(local.homeroomTeacher && localTeacherTime >= remoteTeacherTime);
            return {
              ...rc,
              homeroomTeacher: keepLocalTeacher ? local.homeroomTeacher : (rc.homeroomTeacher || local.homeroomTeacher),
              teacherPhone: keepLocalTeacher && local.teacherPhone !== undefined ? local.teacherPhone : (rc.teacherPhone ?? local.teacherPhone),
              teacherEmail: keepLocalTeacher && local.teacherEmail !== undefined ? local.teacherEmail : (rc.teacherEmail ?? local.teacherEmail),
              room: keepLocalTeacher && local.room ? local.room : (rc.room ?? local.room),
              slogan: keepLocalTeacher && local.slogan ? local.slogan : (rc.slogan ?? local.slogan),
              teacherUpdatedAt: keepLocalTeacher ? local.teacherUpdatedAt : (rc as any).teacherUpdatedAt,
            };
          });
        setItem(STORAGE_KEYS.ALL_CLASSES, filteredClasses);
      }
      if (remote.classInfo) {
        const currentLocalClass = this.getClassInfo();
        if (currentLocalClass.id === remote.classInfo.id) {
          const localTeacherTime = currentLocalClass.teacherUpdatedAt ? new Date(currentLocalClass.teacherUpdatedAt).getTime() : 0;
          const remoteTeacherTime = (remote.classInfo as any).teacherUpdatedAt ? new Date((remote.classInfo as any).teacherUpdatedAt).getTime() : 0;
          const keepLocalTeacher = !!(currentLocalClass.homeroomTeacher && localTeacherTime >= remoteTeacherTime);

          const merged = {
            ...currentLocalClass,
            ...remote.classInfo,
            homeroomTeacher: keepLocalTeacher ? currentLocalClass.homeroomTeacher : (remote.classInfo.homeroomTeacher || currentLocalClass.homeroomTeacher),
            teacherPhone: keepLocalTeacher && currentLocalClass.teacherPhone !== undefined ? currentLocalClass.teacherPhone : (remote.classInfo.teacherPhone ?? currentLocalClass.teacherPhone),
            teacherEmail: keepLocalTeacher && currentLocalClass.teacherEmail !== undefined ? currentLocalClass.teacherEmail : (remote.classInfo.teacherEmail ?? currentLocalClass.teacherEmail),
            room: keepLocalTeacher && currentLocalClass.room ? currentLocalClass.room : (remote.classInfo.room ?? currentLocalClass.room),
            slogan: keepLocalTeacher && currentLocalClass.slogan ? currentLocalClass.slogan : (remote.classInfo.slogan ?? currentLocalClass.slogan),
            teacherUpdatedAt: keepLocalTeacher ? currentLocalClass.teacherUpdatedAt : (remote.classInfo as any).teacherUpdatedAt,
          };
          setItem(STORAGE_KEYS.CLASS, merged);
        }
      }
      if (Array.isArray(remote.attendance)) {
        const localAttendance = this.getAttendance();
        const attendanceMap = new Map<string, AttendanceRecord>();
        localAttendance.forEach((r) => {
          if (r && r.studentId) {
            const key = `${r.date}_${r.session || 'morning'}_${String(r.studentId).toLowerCase().trim()}`;
            attendanceMap.set(key, r);
          }
        });
        remote.attendance.forEach((r: AttendanceRecord) => {
          if (r && r.studentId) {
            const key = `${r.date}_${r.session || 'morning'}_${String(r.studentId).toLowerCase().trim()}`;
            const existing = attendanceMap.get(key);
            if (!existing) {
              attendanceMap.set(key, r);
            } else {
              const remoteTime = parseAttendanceTimestamp(r.updatedAt);
              const localTime = parseAttendanceTimestamp(existing.updatedAt);
              if (remoteTime > localTime) {
                attendanceMap.set(key, r);
              }
            }
          }
        });
        setItem(STORAGE_KEYS.ATTENDANCE, Array.from(attendanceMap.values()));
      }
      if (Array.isArray(remote.officerAppointments)) {
        setItem(STORAGE_KEYS.OFFICER_APPOINTMENTS, remote.officerAppointments);
      }
      if (remote.config) {
        setItem(STORAGE_KEYS.CONFIG, remote.config);
      }
      if (Array.isArray(remote.teachers)) {
        setItem(STORAGE_KEYS.TEACHERS, remote.teachers);
      }
      if (Array.isArray(remote.accounts)) {
        setItem(STORAGE_KEYS.ACCOUNTS, remote.accounts);
      }
      if (Array.isArray(remote.classSubjectTeachers)) {
        setItem(STORAGE_KEYS.CLASS_SUBJECT_TEACHERS, remote.classSubjectTeachers);
      }
      if (remote.school) {
        setItem(STORAGE_KEYS.SCHOOL, remote.school);
      }
      if (Array.isArray(remote.rules) && remote.rules.length > 0) {
        setItem(STORAGE_KEYS.RULES, remote.rules);
      }
      if (Array.isArray(remote.notifications)) {
        setItem(STORAGE_KEYS.NOTIFICATIONS, remote.notifications);
      }
      if (Array.isArray(remote.assignments)) {
        setItem(STORAGE_KEYS.ASSIGNMENTS, remote.assignments);
      }
      if (Array.isArray(remote.auditLogs)) {
        setItem(STORAGE_KEYS.AUDIT_LOGS, remote.auditLogs);
      }
      if (remote.gradebookMap && typeof remote.gradebookMap === 'object') {
        this.mergeGradebookSyncMap(remote.gradebookMap);
      }
      if (remote.reportRemarksMap && typeof remote.reportRemarksMap === 'object') {
        this.mergeReportRemarksSyncMap(remote.reportRemarksMap);
      }

      this.recalibrateScoresAndDeduplicate();
      this.recalculateStudentScores();
      const fbActive = FirebaseSyncService.isActive();
      const prevMeta = this.getSyncMeta();
      this.saveSyncMeta({
        ...prevMeta,
        lastSyncedAt: new Date().toISOString(),
        status: 'synced',
        storage: fbActive ? 'firebase-firestore' : prevMeta.storage,
        persistent: fbActive ? true : prevMeta.persistent,
        warning: fbActive ? undefined : prevMeta.warning,
      });

      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
      }
    } catch (e) {
      console.warn('[mergeRemoteStateDirectly error]', e);
    }
  },

  recalibrateScoresAndDeduplicate(): boolean {
    let changed = false;

    // 1. Loại bỏ vi phạm trùng lặp: CHỈ loại bỏ trùng ID hoặc trùng lặp tuyệt đối khi gửi lặp
    const vios = this.getViolations();
    const uniqueVios: Violation[] = [];
    const seenIds = new Set<string>();
    const seenPendingKeys = new Set<string>();

    for (const v of vios) {
      if (!v) continue;
      const vId = String(v.id || '').trim();
      if (vId && seenIds.has(vId)) {
        changed = true;
        continue;
      }
      if (vId) seenIds.add(vId);

      // Nếu đang ở trạng thái 'Chờ GVCN duyệt', chỉ loại bỏ khi trùng học sinh, cùng ngày, cùng loại, cùng nội dung VÀ cùng người báo cáo
      if (v.status === 'Chờ GVCN duyệt') {
        const sId = String(v.studentId || v.studentName || '').trim().toLowerCase();
        const vDate = String(v.date || '').trim();
        const vType = String(v.type || '').trim().toLowerCase();
        const vContent = String(v.content || '').trim().toLowerCase();
        const vReporter = String(v.reportedBy || v.reporterRole || '').trim().toLowerCase();
        const pKey = `${sId}_${vDate}_${vType}_${vContent}_${vReporter}`;
        if (seenPendingKeys.has(pKey)) {
          changed = true;
          continue;
        }
        seenPendingKeys.add(pKey);
      }

      uniqueVios.push(v);
    }
    if (changed || uniqueVios.length !== vios.length) {
      setItem(STORAGE_KEYS.VIOLATIONS, uniqueVios);
      changed = true;
    }

    // 2. Loại bỏ khen thưởng trùng lặp: CHỈ loại bỏ trùng ID hoặc gửi lặp
    const achs = this.getAchievements();
    const uniqueAchs: Achievement[] = [];
    const seenAchIds = new Set<string>();
    const seenAchPendingKeys = new Set<string>();

    for (const a of achs) {
      if (!a) continue;
      const aId = String(a.id || '').trim();
      if (aId && seenAchIds.has(aId)) {
        changed = true;
        continue;
      }
      if (aId) seenAchIds.add(aId);

      if (a.status === 'Chờ GVCN duyệt') {
        const isWholeClass = a.group === 'Toàn lớp' || a.studentName === 'Tập thể Lớp' || a.studentName === 'Tập thể Lớp 11A2';
        const sId = isWholeClass ? 'toan_lop' : String(a.studentId || a.studentName || '').trim().toLowerCase();
        const aDate = String(a.date || '').trim();
        const aTitle = String(a.title || '').trim().toLowerCase();
        const aDesc = String(a.description || '').trim().toLowerCase();
        const aReporter = String(a.reportedBy || a.reporterRole || '').trim().toLowerCase();
        const pKey = `${sId}_${aDate}_${aTitle}_${aDesc}_${aReporter}`;
        if (seenAchPendingKeys.has(pKey)) {
          changed = true;
          continue;
        }
        seenAchPendingKeys.add(pKey);
      }

      uniqueAchs.push(a);
    }
    if (changed || uniqueAchs.length !== achs.length) {
      setItem(STORAGE_KEYS.ACHIEVEMENTS, uniqueAchs);
      changed = true;
    }

    // 3. Purge logs of rejected / pending reports & synchronize canonical log points
    const currentLogs = this.getCompetitionLogs();
    const deletedLogSet = new Set(this.getDeletedCompetitionLogIds().map((id) => String(id).trim().toLowerCase()));
    const deletedVioSet = new Set(this.getDeletedViolationIds().map((id) => String(id).trim().toLowerCase()));
    const deletedAchSet = new Set(this.getDeletedAchievementIds().map((id) => String(id).trim().toLowerCase()));
    const rejectedAchs = uniqueAchs.filter((a) => a && (a.status === 'Từ chối' || a.status === 'Chờ GVCN duyệt'));
    const rejectedVios = uniqueVios.filter((v) => v && (v.status === 'Từ chối' || v.status === 'Chờ GVCN duyệt'));
    const approvedAchs = uniqueAchs.filter((a) => a && (a.status === 'Đã duyệt' || !a.status));
    const approvedVios = uniqueVios.filter((v) => v && (v.status === 'Đã duyệt' || v.status === 'Đã xử lý'));

    // Bỏ toàn bộ log của các báo cáo bị Từ chối hoặc chưa duyệt hoặc đã bị xóa
    let filteredLogs = currentLogs.filter((l) => {
      if (!l) return false;
      const lIdLower = String(l.id || '').trim().toLowerCase();
      const lRepLower = String(l.reportId || '').trim().toLowerCase();
      if (lIdLower && deletedLogSet.has(lIdLower)) {
        changed = true;
        return false;
      }
      if (lRepLower && (deletedVioSet.has(lRepLower) || deletedAchSet.has(lRepLower))) {
        changed = true;
        return false;
      }
      for (const a of rejectedAchs) {
        if (isLogMatchingAchievementHelper(l, a)) {
          changed = true;
          return false;
        }
      }
      for (const v of rejectedVios) {
        if (isLogMatchingViolationHelper(l, v)) {
          changed = true;
          return false;
        }
      }
      return true;
    });

    const localStudents = this.getStudents();

    // Đồng bộ số điểm chuẩn xác cho các khen thưởng đã duyệt
    for (const a of approvedAchs) {
      if (deletedAchSet.has(String(a.id || '').trim().toLowerCase())) continue;
      const matchingIdxs: number[] = [];
      filteredLogs.forEach((l, idx) => {
        if (isLogMatchingAchievementHelper(l, a)) matchingIdxs.push(idx);
      });
      const isWholeClass = a.group === 'Toàn lớp' || a.studentName === 'Tập thể Lớp' || a.studentName === 'Tập thể Lớp 11A2';
      const expectedPts = isWholeClass ? 0 : Math.abs(Number(a.pointsBonus) || 0);

      if (matchingIdxs.length > 0) {
        const keepIdx = matchingIdxs[0];
        const log = filteredLogs[keepIdx];
        if (log.points !== expectedPts || log.reportId !== a.id || log.id !== `log-ach-${a.id}`) {
          filteredLogs[keepIdx] = {
            ...log,
            id: `log-ach-${a.id}`,
            reportId: a.id,
            points: expectedPts,
            title: `[Duyệt] Khen thưởng: ${a.title}`,
          };
          changed = true;
        }
        if (matchingIdxs.length > 1) {
          const dupIdxs = new Set(matchingIdxs.slice(1));
          filteredLogs = filteredLogs.filter((_, idx) => !dupIdxs.has(idx));
          changed = true;
        }
      } else if (expectedPts > 0) {
        const matchedStudent = localStudents.find((s) => s.id === a.studentId || s.studentCode === a.studentId || s.fullName === a.studentName);
        filteredLogs.unshift({
          id: `log-ach-${a.id}`,
          reportId: a.id,
          classId: a.classId || matchedStudent?.classId || 'cls-11a2',
          studentId: a.studentId,
          studentName: a.studentName,
          group: a.group || 'Tổ 1',
          date: a.date,
          title: `[Duyệt] Khen thưởng: ${a.title}`,
          type: 'bonus',
          points: expectedPts,
          category: 'achievement',
          note: a.description || 'Khen thưởng đã duyệt',
          recordedBy: a.approvedBy || a.reportedBy || 'GVCN',
          createdAt: a.approvedAt || a.createdAt || new Date().toISOString().replace('T', ' ').substring(0, 19),
        });
        changed = true;
      }
    }

    // Đồng bộ số điểm chuẩn xác cho các vi phạm đã duyệt
    for (const v of approvedVios) {
      if (deletedVioSet.has(String(v.id || '').trim().toLowerCase())) continue;
      const matchingIdxs: number[] = [];
      filteredLogs.forEach((l, idx) => {
        if (isLogMatchingViolationHelper(l, v)) matchingIdxs.push(idx);
      });
      const expectedPts = -Math.abs(Number(v.pointsDeducted) || 0);

      if (matchingIdxs.length > 0) {
        const keepIdx = matchingIdxs[0];
        const log = filteredLogs[keepIdx];
        if (log.points !== expectedPts || log.reportId !== v.id || log.id !== `log-vio-${v.id}`) {
          filteredLogs[keepIdx] = {
            ...log,
            id: `log-vio-${v.id}`,
            reportId: v.id,
            points: expectedPts,
            title: `[Duyệt] Vi phạm: ${v.type} - ${v.content}`,
          };
          changed = true;
        }
        if (matchingIdxs.length > 1) {
          const dupIdxs = new Set(matchingIdxs.slice(1));
          filteredLogs = filteredLogs.filter((_, idx) => !dupIdxs.has(idx));
          changed = true;
        }
      } else if (expectedPts < 0) {
        const matchedStudent = localStudents.find((s) => s.id === v.studentId || s.studentCode === v.studentId || s.fullName === v.studentName);
        filteredLogs.unshift({
          id: `log-vio-${v.id}`,
          reportId: v.id,
          classId: v.classId || matchedStudent?.classId || 'cls-11a2',
          studentId: v.studentId,
          studentName: v.studentName,
          group: v.group || 'Tổ 1',
          date: v.date,
          title: `[Duyệt] Vi phạm: ${v.type} - ${v.content}`,
          type: 'penalty',
          points: expectedPts,
          category: 'discipline',
          note: v.note || 'Vi phạm đã duyệt',
          recordedBy: v.approvedBy || v.reportedBy || 'GVCN',
          createdAt: v.approvedAt || v.createdAt || new Date().toISOString().replace('T', ' ').substring(0, 19),
        });
        changed = true;
      }
    }

    // 4. Khử trùng lặp điểm danh: Giữ đúng 1 bản ghi điểm danh mới nhất cho mỗi học sinh theo ngày và buổi
    const attMap = new Map<string, CompetitionLog>();
    const nonAttLogs: CompetitionLog[] = [];
    filteredLogs.forEach((l) => {
      const isAtt = l.category === 'attendance' || String(l.title || '').includes('Điểm danh');
      if (isAtt) {
        const sKey = String(l.studentId || l.studentName || '').toLowerCase().trim();
        const dKey = String(l.date || '').trim();
        const sessionKey = String(l.title || '').includes('Chiều') ? 'afternoon' : 'morning';
        const key = `att_${sKey}_${dKey}_${sessionKey}`;
        if (!attMap.has(key)) {
          attMap.set(key, l);
        } else {
          const existing = attMap.get(key)!;
          const lCreated = String(l.createdAt || '');
          const exCreated = String(existing.createdAt || '');
          if (lCreated > exCreated) {
            attMap.set(key, l);
            changed = true;
          } else {
            changed = true;
          }
        }
      } else {
        nonAttLogs.push(l);
      }
    });

    const combinedLogs = [...nonAttLogs, ...Array.from(attMap.values())];

    // 5. Khử trùng lặp an toàn: chỉ gộp trùng reportId, trùng ID, hoặc trùng điểm danh cùng buổi.
    // TUYỆT ĐỐI KHÔNG gộp các bản ghi cộng/trừ điểm trực tiếp (standalone) theo tiêu đề để GVCN có thể nhập nhiều lượt cùng ngày!
    const uniqueLogs: CompetitionLog[] = [];
    const seenLogKeys = new Set<string>();

    for (const log of combinedLogs) {
      if (!log) continue;
      const sId = String(log.studentId || log.studentName || '').trim().toLowerCase();
      const lDate = String(log.date || '').trim();
      const lId = String(log.id || '').trim();

      let canonicalKey = '';
      if (log.reportId) {
        canonicalKey = `rep_${log.reportId}`;
      } else if (lId.startsWith('log-ach-') || lId.startsWith('log-vio-')) {
        canonicalKey = `id_${lId}`;
      } else if (log.category === 'attendance' || String(log.title || '').includes('Điểm danh')) {
        const sessionKey = String(log.title || '').includes('Chiều') ? 'afternoon' : 'morning';
        canonicalKey = `att_${sId}_${lDate}_${sessionKey}`;
      } else if (lId) {
        canonicalKey = `id_${lId}`;
      } else {
        const lType = String(log.type || '').trim();
        const lTitleClean = normalizeScoreStrHelper(log.title);
        canonicalKey = `c_${sId}_${lDate}_${lType}_${lTitleClean}_${String(log.createdAt || '')}`;
      }

      if (!seenLogKeys.has(canonicalKey)) {
        seenLogKeys.add(canonicalKey);
        uniqueLogs.push(log);
      } else {
        changed = true;
      }
    }
    if (changed || uniqueLogs.length !== currentLogs.length) {
      setItem(STORAGE_KEYS.COMPETITION_LOGS, uniqueLogs);
      changed = true;
    }

    // 6. Recalculate student scores based on clean logs
    const students = this.getStudents();
    let scoresChanged = false;
    const recalibratedStudents = students.map((st) => {
      const sId = String(st.id || '').trim().toLowerCase();
      const sCode = String(st.studentCode || '').trim().toLowerCase();
      const sNormName = normalizeScoreStrHelper(st.fullName);
      const sClassId = String(st.classId || '').trim().toLowerCase();

      let netDelta = 0;
      uniqueLogs.forEach((l) => {
        if (!l) return;
        const lId = String(l.studentId || '').trim().toLowerCase();
        const lNormName = normalizeScoreStrHelper(l.studentName);
        const lClassId = String(l.classId || '').trim().toLowerCase();

        let isMatch = false;
        if (sId && lId === sId) {
          isMatch = true;
        } else if (sCode && lId === sCode) {
          isMatch = true;
        } else if (sNormName && lNormName === sNormName) {
          if (!lClassId || !sClassId || lClassId === sClassId) {
            isMatch = true;
          }
        }

        if (isMatch) {
          netDelta += Number(l.points) || 0;
        }
      });

      const calculatedScore = Math.max(0, Math.min(100, 100 + netDelta));
      const monthlyRating = calculatedScore >= 90 ? 'Loại Tốt' : calculatedScore >= 70 ? 'Loại Khá' : calculatedScore >= 50 ? 'Đạt' : 'Chưa đạt';

      if (
        st.totalScore !== calculatedScore ||
        st.weeklyScore !== calculatedScore ||
        st.monthlyScore !== calculatedScore ||
        (st as any).conduct !== monthlyRating ||
        (st as any).evaluationRating !== monthlyRating
      ) {
        scoresChanged = true;
        return {
          ...st,
          totalScore: calculatedScore,
          weeklyScore: calculatedScore,
          monthlyScore: calculatedScore,
          conduct: monthlyRating,
          evaluationRating: monthlyRating,
        };
      }
      return st;
    });

    if (scoresChanged) {
      setItem(STORAGE_KEYS.STUDENTS, recalibratedStudents);
      changed = true;
    }

    return changed;
  },

  // Audit Logs
  getAuditLogs(): AuditLog[] {
    return getItem<AuditLog[]>(STORAGE_KEYS.AUDIT_LOGS, []);
  },
  addAuditLog(action: string, details: string, userName = 'Võ Văn Triết', role = 'GVCN'): void {
    const logs = this.getAuditLogs();
    const newLog: AuditLog = {
      id: `audit-${Date.now()}`,
      action,
      details,
      userId: 'user-gvcn',
      userName,
      role,
      timestamp: new Date().toISOString().replace('T', ' ').substring(0, 19),
    };
    setItem(STORAGE_KEYS.AUDIT_LOGS, [newLog, ...logs.slice(0, 100)]);
  },

  // Full Database Backup & Restore
  exportDatabaseJSON(): string {
    const fullBackup = {
      version: '1.3.0',
      exportedAt: new Date().toISOString(),
      school: this.getSchool(),
      classInfo: this.getClassInfo(),
      allClasses: this.getAllClasses(),
      teachers: this.getTeachers(),
      students: this.getStudents(),
      accounts: this.getAccounts(),
      rules: this.getRules(),
      attendance: this.getAttendance(),
      competitionLogs: this.getCompetitionLogs(),
      violations: this.getViolations(),
      achievements: this.getAchievements(),
      notifications: this.getNotifications(),
      assignments: this.getAssignments(),
      config: this.getRuleConfig(),
      auditLogs: this.getAuditLogs(),
      officerAppointments: this.getOfficerAppointments(),
    };
    return JSON.stringify(fullBackup, null, 2);
  },

  importDatabaseJSON(jsonString: string): boolean {
    try {
      const data = JSON.parse(jsonString);
      if (data.students) setItem(STORAGE_KEYS.STUDENTS, data.students);
      if (data.classInfo) setItem(STORAGE_KEYS.CLASS, data.classInfo);
      if (data.allClasses) setItem(STORAGE_KEYS.ALL_CLASSES, data.allClasses);
      if (data.teachers) setItem(STORAGE_KEYS.TEACHERS, data.teachers);
      if (data.accounts) setItem(STORAGE_KEYS.ACCOUNTS, data.accounts);
      if (data.school) setItem(STORAGE_KEYS.SCHOOL, data.school);
      if (data.rules) setItem(STORAGE_KEYS.RULES, data.rules);
      if (data.attendance) setItem(STORAGE_KEYS.ATTENDANCE, data.attendance);
      if (data.competitionLogs) setItem(STORAGE_KEYS.COMPETITION_LOGS, data.competitionLogs);
      if (data.violations) setItem(STORAGE_KEYS.VIOLATIONS, data.violations);
      if (data.achievements) setItem(STORAGE_KEYS.ACHIEVEMENTS, data.achievements);
      if (data.notifications) setItem(STORAGE_KEYS.NOTIFICATIONS, data.notifications);
      if (data.assignments) setItem(STORAGE_KEYS.ASSIGNMENTS, data.assignments);
      if (data.config) setItem(STORAGE_KEYS.CONFIG, data.config);
      if (data.auditLogs) setItem(STORAGE_KEYS.AUDIT_LOGS, data.auditLogs);
      if (data.officerAppointments) setItem(STORAGE_KEYS.OFFICER_APPOINTMENTS, data.officerAppointments);
      
      this.addAuditLog('Phục hồi dữ liệu', 'Phục hồi toàn bộ cơ sở dữ liệu từ file sao lưu JSON');
      this.scheduleCloudSync(500);
      return true;
    } catch (e) {
      console.error('Import database failed:', e);
      return false;
    }
  },

  // Export Share & Live Sync payload for students & parents
  exportSharePayload(targetClassId?: string): string {
    const currentClass = this.getClassInfo();
    const classId = targetClassId || currentClass.id;
    const allStudents = this.getStudents();
    const allAccounts = this.getAccounts();

    const payload = {
      type: 'SO_THI_DUA_CLASS_SYNC',
      version: '1.3.0',
      syncedAt: new Date().toISOString(),
      classInfo: this.getAllClasses().find((c) => c.id === classId) || currentClass,
      allClasses: this.getAllClasses(),
      teachers: this.getTeachers(),
      students: allStudents, // include all students so list is fully updated
      accounts: allAccounts, // include accounts so passwords match
      officerAppointments: this.getOfficerAppointments(),
      school: this.getSchool(),
      rules: this.getRules(),
      notifications: this.getNotifications(),
      assignments: this.getAssignments(),
      violations: this.getViolations(),
      achievements: this.getAchievements(),
      competitionLogs: this.getCompetitionLogs(),
      attendance: this.getAttendance(),
      ruleConfig: this.getRuleConfig(),
    };

    try {
      const json = JSON.stringify(payload);
      // UTF-8 safe base64 encoding
      const utf8Bytes = encodeURIComponent(json).replace(/%([0-9A-F]{2})/g, (_, p1) =>
        String.fromCharCode(parseInt(p1, 16))
      );
      return btoa(utf8Bytes);
    } catch (err) {
      console.error('Failed to encode share payload:', err);
      return encodeURIComponent(JSON.stringify(payload));
    }
  },

  importSharePayload(payloadString: string): { success: boolean; message: string; count?: number; className?: string } {
    try {
      let jsonStr = '';
      if (payloadString.startsWith('{')) {
        jsonStr = payloadString;
      } else {
        try {
          // Decode UTF-8 base64
          const decoded = atob(payloadString);
          jsonStr = decodeURIComponent(
            decoded
              .split('')
              .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
              .join('')
          );
        } catch {
          jsonStr = decodeURIComponent(payloadString);
        }
      }

      const data = JSON.parse(jsonStr);
      if (!data || (data.type !== 'SO_THI_DUA_CLASS_SYNC' && !data.students)) {
        return { success: false, message: 'Gói dữ liệu không hợp lệ hoặc bị hỏng!' };
      }

      // Merge and save students
      if (Array.isArray(data.students) && data.students.length > 0) {
        const existingStudents = this.getStudents();
        const studentMap = new Map<string, Student>();
        // Keep existing non-conflicting or replace with newest
        existingStudents.forEach((s) => studentMap.set(s.id, s));
        data.students.forEach((s: Student) => studentMap.set(s.id, s));
        setItem(STORAGE_KEYS.STUDENTS, Array.from(studentMap.values()));
      }

      // Merge and save teachers
      if (Array.isArray(data.teachers) && data.teachers.length > 0) {
        const existingTeachers = this.getTeachers();
        const teacherMap = new Map<string, Teacher>();
        existingTeachers.forEach((t) => teacherMap.set(t.id, t));
        data.teachers.forEach((t: Teacher) => teacherMap.set(t.id, t));
        setItem(STORAGE_KEYS.TEACHERS, Array.from(teacherMap.values()));
      }

      // Merge and save accounts
      if (Array.isArray(data.accounts) && data.accounts.length > 0) {
        const existingAccounts = this.getAccounts();
        const accountMap = new Map<string, UserAccount>();
        existingAccounts.forEach((a) => accountMap.set(a.id || a.username, a));
        data.accounts.forEach((a: UserAccount) => accountMap.set(a.id || a.username, a));
        setItem(STORAGE_KEYS.ACCOUNTS, Array.from(accountMap.values()));
      }

      // Merge and save classes
      if (Array.isArray(data.allClasses) && data.allClasses.length > 0) {
        setItem(STORAGE_KEYS.ALL_CLASSES, data.allClasses);
      }
      if (data.classInfo) {
        setItem(STORAGE_KEYS.CLASS, data.classInfo);
      }
      if (data.school) {
        setItem(STORAGE_KEYS.SCHOOL, data.school);
      }
      if (Array.isArray(data.rules)) setItem(STORAGE_KEYS.RULES, data.rules);
      if (Array.isArray(data.notifications)) setItem(STORAGE_KEYS.NOTIFICATIONS, data.notifications);
      if (Array.isArray(data.assignments)) setItem(STORAGE_KEYS.ASSIGNMENTS, data.assignments);
      if (Array.isArray(data.violations)) setItem(STORAGE_KEYS.VIOLATIONS, data.violations);
      if (Array.isArray(data.achievements)) setItem(STORAGE_KEYS.ACHIEVEMENTS, data.achievements);
      if (Array.isArray(data.competitionLogs)) setItem(STORAGE_KEYS.COMPETITION_LOGS, data.competitionLogs);
      if (Array.isArray(data.attendance)) setItem(STORAGE_KEYS.ATTENDANCE, data.attendance);
      if (data.ruleConfig) setItem(STORAGE_KEYS.CONFIG, data.ruleConfig);
      if (Array.isArray(data.officerAppointments)) setItem(STORAGE_KEYS.OFFICER_APPOINTMENTS, data.officerAppointments);

      const studentCount = (data.students || []).length;
      const clsName = data.classInfo?.name || 'Lớp học';

      this.addAuditLog('Đồng bộ dữ liệu lớp', `Đã đồng bộ thành công ${studentCount} học sinh và tài khoản lớp ${clsName}`);
      
      // Dispatch custom event for immediate in-page updates
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
      }

      return {
        success: true,
        message: `Đã đồng bộ thành công danh sách ${studentCount} học sinh lớp ${clsName}!`,
        count: studentCount,
        className: clsName,
      };
    } catch (err) {
      console.error('Import share payload error:', err);
      return { success: false, message: 'Lỗi giải mã gói dữ liệu chia sẻ!' };
    }
  },

  generateShareLink(options: {
    role?: 'HOCSINH' | 'PHUHUYNH' | 'CANBOLOP' | 'GVCN';
    classId?: string;
    studentCode?: string;
    studentId?: string;
    includeSyncData?: boolean;
  }): string {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const pathname = typeof window !== 'undefined' ? window.location.pathname : '';
    const baseUrl = `${origin}${pathname}`;

    const params = new URLSearchParams();
    if (options.role) params.set('role', options.role);
    if (options.classId) params.set('classId', options.classId);
    if (options.studentCode) params.set('studentCode', options.studentCode);
    if (options.studentId) params.set('studentId', options.studentId);

    if (options.includeSyncData !== false) {
      const syncPayload = this.exportSharePayload(options.classId);
      params.set('syncData', syncPayload);
    }

    return `${baseUrl}#share?${params.toString()}`;
  },
};
