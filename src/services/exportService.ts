import XLSX from 'xlsx-js-style';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Student, AttendanceRecord, Violation, Achievement, CompetitionLog, ClassInfo, School } from '../types';
import { getStudentStatsMap, sortStudentsByDisciplineAndBonus } from '../utils/studentRanking';
import { getGroupColorStyle, getStudentRankColorStyle, styleExcelWorksheet } from '../utils/reportColors';

// Helper to prevent Excel cell length limit exceeded (> 32767 chars)
const safeCell = (val: any): any => {
  if (typeof val === 'string' && val.length > 32000) {
    return val.slice(0, 32000);
  }
  return val;
};

export const ExportService = {
  // Export Student List to Excel (.xlsx)
  exportStudentsToExcel(students: Student[], classInfo: ClassInfo, school: School) {
    const data = students.map((s, index) => ({
      'STT': index + 1,
      'Mã Học Sinh': s.studentCode,
      'Họ và Tên': s.fullName,
      'Ngày Sinh': s.dob,
      'Giới Tính': s.gender,
      'Tổ': s.group,
      'Điểm Thi Đua': s.totalScore,
      'Số Điện Thoại HS': s.phoneNumber,
      'Email HS': s.email,
      'Địa Chỉ': s.address,
      'Họ Tên Cha': s.fatherName,
      'SĐT Cha': s.fatherPhone,
      'Họ Tên Mẹ': s.motherName,
      'SĐT Mẹ': s.motherPhone,
      'Trạng Thái': s.status,
      'Ghi Chú': s.note,
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Danh sách ${classInfo.name}`);

    // Auto column widths
    const colWidths = [
      { wch: 6 }, // STT
      { wch: 14 }, // Mã HS
      { wch: 25 }, // Họ Tên
      { wch: 14 }, // Ngày sinh
      { wch: 10 }, // Giới tính
      { wch: 8 },  // Tổ
      { wch: 14 }, // Điểm
      { wch: 15 }, // SĐT HS
      { wch: 25 }, // Email
      { wch: 35 }, // Địa chỉ
      { wch: 20 }, // Cha
      { wch: 15 }, // SĐT Cha
      { wch: 20 }, // Mẹ
      { wch: 15 }, // SĐT Mẹ
      { wch: 12 }, // Trạng thái
      { wch: 30 }, // Ghi chú
    ];
    worksheet['!cols'] = colWidths;
    styleExcelWorksheet(worksheet, {
      groupColIndex: 5,
      rowGroups: students.map((s) => s.group),
      colorWholeRowByGroup: true,
    });

    XLSX.writeFile(workbook, `Danh_Sach_Lop_${classInfo.name}_${school.code}.xlsx`);
  },

  // Export Attendance Report to Excel
  exportAttendanceToExcel(attendanceRecords: AttendanceRecord[], students: Student[], dateStr: string, classInfo: ClassInfo) {
    const studentMap = new Map(students.map((s) => [s.id, s]));
    
    const data = attendanceRecords.map((r, idx) => {
      const st = studentMap.get(r.studentId);
      let statusText = 'Có mặt';
      if (r.status === 'late') statusText = `Đi trễ (${r.lateMinutes || 0}p)`;
      if (r.status === 'excused') statusText = 'Vắng có phép';
      if (r.status === 'unexcused') statusText = 'Vắng không phép';

      return {
        'STT': idx + 1,
        'Mã Học Sinh': st?.studentCode || '',
        'Họ và Tên': st?.fullName || '',
        'Tổ': st?.group || '',
        'Ngày': r.date,
        'Buổi': r.session === 'afternoon' ? 'Buổi Chiều' : 'Buổi Sáng',
        'Trạng Thái': statusText,
        'Lý Do / Ghi Chú': safeCell(r.reason || ''),
        'Người Ghi Nhận': r.recordedBy,
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(data);
    styleExcelWorksheet(worksheet, {
      groupColIndex: 3,
      rowGroups: attendanceRecords.map((r) => studentMap.get(r.studentId)?.group),
      colorWholeRowByGroup: true,
    });
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `DiemDanh_${dateStr}`);
    XLSX.writeFile(workbook, `Diem_Danh_Lop_${classInfo.name}_${dateStr}.xlsx`);
  },

  // Export Competition & Rankings to Excel
  exportCompetitionToExcel(
    students: Student[],
    logs: CompetitionLog[],
    classInfo: ClassInfo,
    violations: Violation[] = [],
    achievements: Achievement[] = [],
    attendance: AttendanceRecord[] = []
  ) {
    const statsMap = getStudentStatsMap(students, violations, achievements, logs, attendance);
    const sorted = sortStudentsByDisciplineAndBonus(students, statsMap, (s) => s.totalScore ?? 100);
    const leaderboardData = sorted.map((s, idx) => {
      const stats = statsMap.get(s.id) || { bonuses: 0, deductions: 0, violationsCount: 0, isClean: true };
      return {
        'Xếp Hạng': idx + 1,
        'Mã HS': s.studentCode,
        'Họ và Tên': s.fullName,
        'Tổ': s.group,
        'Điểm Thưởng (+)': stats.bonuses > 0 ? stats.bonuses : 0,
        'Điểm Trừ (-)': stats.deductions > 0 ? stats.deductions : 0,
        'Điểm Tổng': s.totalScore,
        'Điểm Tuần': s.weeklyScore,
        'Điểm Tháng': s.monthlyScore,
        'Nề Nếp': stats.isClean ? 'Không vi phạm' : `Có vi phạm (-${stats.deductions}đ)`,
        'Trạng Thái': s.status,
      };
    });

    const logsData = logs.map((l, idx) => ({
      'STT': idx + 1,
      'Thời Gian': l.createdAt,
      'Học Sinh': l.studentName,
      'Tổ': l.group,
      'Loại': l.type === 'bonus' ? 'Cộng điểm' : 'Trừ điểm',
      'Điểm': l.points,
      'Tiêu Chí': l.title,
      'Ghi Chú': l.note || '',
      'Người Ghi': l.recordedBy,
    }));

    const workbook = XLSX.utils.book_new();
    const ws1 = XLSX.utils.json_to_sheet(leaderboardData);
    const ws2 = XLSX.utils.json_to_sheet(logsData);
    styleExcelWorksheet(ws1, {
      rankColIndex: 0,
      nameColIndex: 2,
      groupColIndex: 3,
      rowGroups: sorted.map((s) => s.group),
      rowRanks: sorted.map((_, idx) => idx + 1),
      colorWholeRowByGroup: true,
    });
    if (logs.length > 0) {
      styleExcelWorksheet(ws2, {
        groupColIndex: 3,
        rowGroups: logs.map((l) => l.group),
        colorWholeRowByGroup: true,
      });
    }
    
    XLSX.utils.book_append_sheet(workbook, ws1, 'Bang_Xep_Hang');
    XLSX.utils.book_append_sheet(workbook, ws2, 'Lich_Su_Thi_Dua');
    
    XLSX.writeFile(workbook, `Bao_Cao_Thi_Dua_${classInfo.name}.xlsx`);
  },

  // Export Violations & Achievements to Excel
  exportViolationsToExcel(violations: Violation[], achievements: Achievement[], classInfo: ClassInfo) {
    const vioData = violations.map((v, idx) => ({
      'STT': idx + 1,
      'Ngày': v.date,
      'Học Sinh': v.studentName,
      'Tổ': v.group,
      'Loại Vi Phạm': v.type,
      'Điểm Trừ': v.pointsDeducted,
      'Nội Dung': v.content,
      'Ghi Chú': v.note,
      'Trạng Thái': v.status,
      'Người Báo Cáo': v.reportedBy,
    }));

    const achData = achievements.map((a, idx) => ({
      'STT': idx + 1,
      'Ngày': a.date,
      'Học Sinh': a.studentName,
      'Tổ': a.group,
      'Danh Mục': a.category,
      'Tên Thành Tích': a.title,
      'Điểm Thưởng': a.pointsBonus,
      'Mô Tả': a.description,
    }));

    const workbook = XLSX.utils.book_new();
    const wsVio = XLSX.utils.json_to_sheet(vioData);
    const wsAch = XLSX.utils.json_to_sheet(achData);
    if (violations.length > 0) {
      styleExcelWorksheet(wsVio, {
        groupColIndex: 3,
        rowGroups: violations.map((v) => v.group),
        colorWholeRowByGroup: true,
      });
    }
    if (achievements.length > 0) {
      styleExcelWorksheet(wsAch, {
        groupColIndex: 3,
        rowGroups: achievements.map((a) => a.group),
        colorWholeRowByGroup: true,
      });
    }

    XLSX.utils.book_append_sheet(workbook, wsVio, 'Vi_Pham');
    XLSX.utils.book_append_sheet(workbook, wsAch, 'Thanh_Tich');

    XLSX.writeFile(workbook, `So_Theo_Doi_Ne_Nep_${classInfo.name}.xlsx`);
  },

  // Export PDF Report (Comprehensive)
  exportClassSummaryPDF(
    school: School,
    classInfo: ClassInfo,
    students: Student[],
    reportTitle: string,
    timeRangeText: string,
    violations: Violation[] = [],
    achievements: Achievement[] = [],
    competitionLogs: CompetitionLog[] = [],
    attendance: AttendanceRecord[] = []
  ) {
    const doc = new jsPDF();
    const statsMap = getStudentStatsMap(students, violations, achievements, competitionLogs, attendance);
    const sorted = sortStudentsByDisciplineAndBonus(students, statsMap, (s) => s.totalScore ?? 100);

    // Header banner
    doc.setFillColor(15, 23, 42); // slate-900
    doc.rect(0, 0, 210, 38, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(10);
    doc.text(school.name.toUpperCase(), 14, 12);
    doc.text(`Năm học: ${school.academicYear}`, 14, 18);

    doc.setFontSize(16);
    doc.text(reportTitle.toUpperCase(), 14, 28);

    doc.setFontSize(10);
    doc.text(`Lớp: ${classInfo.name} | GVCN: ${classInfo.homeroomTeacher} | Sĩ số: ${students.length}`, 14, 34);

    // Meta box
    doc.setTextColor(30, 41, 59);
    doc.setFontSize(10);
    doc.text(`Thời gian báo cáo: ${timeRangeText}`, 14, 46);
    doc.text(`Ngày in: ${new Date().toLocaleDateString('vi-VN')}`, 140, 46);

    // Summary statistics table
    const avgScore = (students.reduce((sum, s) => sum + s.totalScore, 0) / (students.length || 1)).toFixed(1);
    const topStudent = sorted[0];

    autoTable(doc, {
      startY: 52,
      head: [['Chỉ số thi đua', 'Giá trị', 'Ghi chú']],
      body: [
        ['Tổng số học sinh', `${students.length} học sinh`, 'Đầy đủ hồ sơ'],
        ['Điểm thi đua trung bình', `${avgScore} điểm`, 'Theo dõi nề nếp thường xuyên'],
        ['Học sinh dẫn đầu lớp (Hạng 1)', `${topStudent?.fullName || 'N/A'} (${topStudent?.totalScore || 0}đ)`, `Tổ: ${topStudent?.group || ''}`],
      ],
      theme: 'grid',
      headStyles: { fillColor: [59, 130, 246], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 9 },
    });

    // Student Leaderboard Table
    const tableData = sorted.map((s, idx) => [
      idx + 1,
      s.studentCode,
      s.fullName,
      s.gender,
      s.group,
      s.totalScore,
      s.status,
    ]);

    const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY || 90;

    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text('BẢNG XẾP HẠNG THI ĐUA HỌC SINH', 14, finalY + 10);

    autoTable(doc, {
      startY: finalY + 14,
      head: [['Hạng', 'Mã HS', 'Họ và Tên', 'Phái', 'Tổ', 'Điểm', 'Trạng Thái']],
      body: tableData,
      theme: 'grid',
      headStyles: { fillColor: [30, 41, 59], textColor: 255, fontStyle: 'bold' },
      styles: { fontSize: 8.5 },
      didParseCell: (data) => {
        if (data.section !== 'body') return;
        const st = sorted[data.row.index];
        if (!st) return;
        const groupColor = getGroupColorStyle(st.group);
        const rankStyle = getStudentRankColorStyle(data.row.index + 1);
        data.cell.styles.fillColor = groupColor.bgRgb;
        if (data.column.index === 0) {
          data.cell.styles.fillColor = rankStyle.badgeBgRgb;
          data.cell.styles.textColor = rankStyle.badgeTextRgb;
          data.cell.styles.fontStyle = 'bold';
        } else if (data.column.index === 2 || data.column.index === 5) {
          data.cell.styles.fillColor = rankStyle.bgRgb;
          data.cell.styles.textColor = rankStyle.textRgb;
          data.cell.styles.fontStyle = 'bold';
        } else if (data.column.index === 4) {
          data.cell.styles.textColor = groupColor.textRgb;
          data.cell.styles.fontStyle = 'bold';
        }
      },
    });

    // Signatures
    const lastY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY || 220;
    if (lastY < 240) {
      doc.setFontSize(10);
      doc.text('HIỆU TRƯỞNG / BGH', 30, lastY + 20);
      doc.text('(Ký và ghi rõ họ tên)', 30, lastY + 26);

      doc.text('GIÁO VIÊN CHỦ NHIỆM', 135, lastY + 20);
      doc.text(`Thầy ${classInfo.homeroomTeacher}`, 135, lastY + 38);
    }

    doc.save(`Bao_Cao_${classInfo.name}_${Date.now()}.pdf`);
  },

  // Export Account Credentials & Passwords to Excel
  exportAccountsToExcel(accounts: any[], className: string) {
    const data = accounts.map((acc, index) => ({
      'STT': index + 1,
      'Tên Đăng Nhập / Mã HS': acc.username,
      'Mật Khẩu': acc.password,
      'Họ và Tên': acc.fullName,
      'Vai Trò': acc.role === 'GVCN' ? 'Giáo viên CN' : acc.role === 'CANBOLOP' ? 'Cán bộ lớp' : acc.role === 'HOCSINH' ? 'Học sinh' : acc.role === 'BGH' ? 'Ban Giám Hiệu' : 'Quản trị viên',
      'Chức Vụ': acc.officerRole || '',
      'Lớp': acc.className || className,
      'Số Điện Thoại': acc.phoneNumber || '',
      'Cập Nhật Cuối': acc.lastUpdated || '',
      'Người Cấp': acc.updatedBy || '',
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `MatKhau_${className}`);

    const colWidths = [
      { wch: 6 },
      { wch: 22 },
      { wch: 18 },
      { wch: 26 },
      { wch: 18 },
      { wch: 20 },
      { wch: 10 },
      { wch: 16 },
      { wch: 16 },
      { wch: 22 },
    ];
    worksheet['!cols'] = colWidths;

    XLSX.writeFile(workbook, `Danh_Sach_Tai_Khoan_Mat_Khau_${className}_${Date.now()}.xlsx`);
  },

  // Export Staff (BGH & GVCN) Passwords Handover Book
  exportStaffAccountsToExcel(bghAccounts: any[], gvcnAccounts: any[]) {
    const workbook = XLSX.utils.book_new();

    // 1. Sheet BGH
    const bghData = bghAccounts.map((acc, index) => ({
      'STT': index + 1,
      'Họ và Tên': acc.fullName,
      'Chức Vụ': acc.username === 'bgh_hieutruong' ? 'Hiệu Trưởng' : 'Phó Hiệu Trưởng',
      'Tên Đăng Nhập': acc.username,
      'Mật Khẩu Cấp': acc.password,
      'Ngày Cấp / Đổi': acc.lastUpdated || '',
      'Người Cấp': acc.updatedBy || 'Admin (Quản trị viên)',
      'Ký Nhận Bảo Mật': '',
    }));
    const bghSheet = XLSX.utils.json_to_sheet(bghData);
    bghSheet['!cols'] = [
      { wch: 6 },
      { wch: 35 },
      { wch: 22 },
      { wch: 22 },
      { wch: 18 },
      { wch: 16 },
      { wch: 24 },
      { wch: 20 },
    ];
    XLSX.utils.book_append_sheet(workbook, bghSheet, 'Ban_Giam_Hieu');

    // 2. Sheet GVCN
    const gvcnData = gvcnAccounts.map((acc, index) => ({
      'STT': index + 1,
      'Lớp Phụ Trách': acc.className || '',
      'Họ và Tên GVCN': acc.fullName,
      'Số Điện Thoại': acc.phoneNumber || '',
      'Email GVCN': acc.email || '',
      'Tên Đăng Nhập (Mã Lớp)': acc.username,
      'Mật Khẩu Cấp': acc.password,
      'Ngày Cấp / Đổi': acc.lastUpdated || '',
      'Người Cấp': acc.updatedBy || 'Admin (Quản trị viên)',
      'Ký Nhận Bàn Giao': '',
    }));
    const gvcnSheet = XLSX.utils.json_to_sheet(gvcnData);
    gvcnSheet['!cols'] = [
      { wch: 6 },
      { wch: 16 },
      { wch: 26 },
      { wch: 16 },
      { wch: 26 },
      { wch: 22 },
      { wch: 18 },
      { wch: 16 },
      { wch: 24 },
      { wch: 20 },
    ];
    XLSX.utils.book_append_sheet(workbook, gvcnSheet, 'Giao_Vien_Chu_Nhiem');

    XLSX.writeFile(workbook, `Ban_Giao_Mat_Khau_BGH_va_GVCN_NamHoc_2026_2027_${Date.now()}.xlsx`);
  },

  // Export Student Login Links & Access Passwords to Excel
  exportStudentShareLinksToExcel(
    studentsWithAccounts: {
      student: Student;
      account?: { username: string; password: string; role: string; officerRole?: string };
      shareLink: string;
    }[],
    classInfo: ClassInfo,
    school: School
  ) {
    const data = studentsWithAccounts.map((item, index) => ({
      'STT': index + 1,
      'Mã Học Sinh': item.student.studentCode,
      'Họ và Tên': item.student.fullName,
      'Tổ': item.student.group,
      'Tài Khoản': item.account?.username || item.student.studentCode,
      'Mật Khẩu Được Cấp': item.account?.password || '123456',
      'Vai Trò': item.account?.role === 'CANBOLOP' ? `Cán bộ lớp (${item.account.officerRole || 'Ban cán sự'})` : 'Học sinh',
      'Số Điện Thoại': item.student.phoneNumber || item.student.fatherPhone || item.student.motherPhone || '',
      'Link Đăng Nhập Riêng': safeCell(item.shareLink),
      'Hướng Dẫn': 'Học sinh click vào Link riêng, nhập đúng Mật khẩu được cấp để xem hồ sơ của mình.',
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Link_MatKhau_${classInfo.name}`);

    const colWidths = [
      { wch: 6 },
      { wch: 14 },
      { wch: 25 },
      { wch: 8 },
      { wch: 16 },
      { wch: 20 },
      { wch: 24 },
      { wch: 16 },
      { wch: 65 },
      { wch: 45 },
    ];
    worksheet['!cols'] = colWidths;

    XLSX.writeFile(workbook, `Danh_Sach_Link_Dang_Nhap_Hoc_Sinh_${classInfo.name}_${school.code}.xlsx`);
  },

  // Export Emulation Scoring Rules Word Document (.docx)
  async exportEmulationRulesWord(filename = 'Quy_Dinh_Tinh_Diem_Thi_Dua_Hoc_Sinh_THPT_Quoc_Thai.docx') {
    const { WordExportService } = await import('./wordExportService');
    await WordExportService.downloadEmulationRulesWordFile(filename);
  },
};
