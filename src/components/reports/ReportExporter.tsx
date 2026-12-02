import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { ExportService } from '../../services/exportService';
import { WeeklyReportService, SCHOOL_MONTHS, generate37WeeksList } from '../../services/weeklyReportService';
import { WordExportService } from '../../services/wordExportService';
import { WeeklyReport, MonthlyReport, SemesterEvaluationReport, YearlyEvaluationReport } from '../../types';
import { DECISION_88_SEMESTERS_CONFIG, DECISION_88_APPEAL_INFO } from '../../services/decision88Service';
import { getGroupColorStyle, getStudentRankColorStyle } from '../../utils/reportColors';
import {
  FileSpreadsheet,
  FileText,
  Download,
  Printer,
  Calendar,
  CheckCircle2,
  Trophy,
  Users,
  AlertTriangle,
  Star,
  Sparkles,
  ChevronRight,
  Filter,
  Save,
  Check,
  Edit3,
  Award,
  ShieldCheck,
  BarChart3,
  FileCheck2,
  Search,
  ChevronDown,
  ChevronUp,
  MinusCircle,
  PlusCircle,
  ArrowUpDown,
  SlidersHorizontal,
  RefreshCw,
  UserCheck,
  Flame,
  Zap,
  Clock,
  UserX,
  CheckCircle,
  Crown,
  Scale,
  GraduationCap,
} from 'lucide-react';

export const ReportExporter: React.FC = () => {
  const {
    students,
    classInfo,
    allClasses,
    selectClassForManagement,
    currentUser,
    school,
    attendance,
    violations,
    achievements,
    competitionLogs,
    applyWeeklyScores,
  } = useApp();

  // 37 Weeks State
  const [weeklyReports, setWeeklyReports] = useState<WeeklyReport[]>([]);
  const currentWeekNumber = useMemo(() => {
    return WeeklyReportService.getCurrentWeekNumber(classInfo.academicYear) || 1;
  }, [classInfo.academicYear]);
  const [selectedWeekNumber, setSelectedWeekNumber] = useState<number>(() => {
    return WeeklyReportService.getCurrentWeekNumber(classInfo.academicYear) || 1;
  });
  const [semesterFilter, setSemesterFilter] = useState<'all' | 1 | 2>('all');
  const [selectedDate, setSelectedDate] = useState('2026-09-11');
  const [isExporting, setIsExporting] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');

  // Student Score Table Filtering & Search State
  const [studentSearch, setStudentSearch] = useState('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>('all');
  const [selectedRatingFilter, setSelectedRatingFilter] = useState<string>('all');
  const [expandedStudentId, setExpandedStudentId] = useState<string | null>(null);
  const [isApplyingScores, setIsApplyingScores] = useState(false);
  const [appliedWeeks, setAppliedWeeks] = useState<Record<number, boolean>>({});

  // Editable Teacher Remarks State for the active week
  const [editingFeedback, setEditingFeedback] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');
  const [strengthsText, setStrengthsText] = useState('');
  const [weaknessesText, setWeaknessesText] = useState('');
  const [nextWeekPlanText, setNextWeekPlanText] = useState('');

  // Initialize 37 weeks reports
  useEffect(() => {
    const reports = WeeklyReportService.getWeeklyReports(
      classInfo,
      students,
      violations,
      achievements,
      attendance
    );
    setWeeklyReports(reports);
  }, [classInfo, students, violations, achievements, attendance]);

  // Current active report
  const activeReport = useMemo(() => {
    return (
      weeklyReports.find((r) => r.weekNumber === selectedWeekNumber) ||
      weeklyReports[0] ||
      null
    );
  }, [weeklyReports, selectedWeekNumber]);

  // Sync feedback inputs when active report changes
  useEffect(() => {
    if (activeReport) {
      setFeedbackText(activeReport.teacherFeedback);
      setStrengthsText(activeReport.strengths);
      setWeaknessesText(activeReport.weaknesses);
      setNextWeekPlanText(activeReport.nextWeekPlan);
      setEditingFeedback(false);
    }
  }, [activeReport]);

  const triggerNotice = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(''), 4500);
  };

  // Filtered weeks for list/chips
  const displayedWeeks = useMemo(() => {
    if (semesterFilter === 'all') return weeklyReports;
    return weeklyReports.filter((r) => r.semester === semesterFilter);
  }, [weeklyReports, semesterFilter]);

  // Save Teacher Feedback
  const handleSaveFeedback = () => {
    if (!activeReport) return;
    const updated: WeeklyReport = {
      ...activeReport,
      teacherFeedback: feedbackText,
      strengths: strengthsText,
      weaknesses: weaknessesText,
      nextWeekPlan: nextWeekPlanText,
      updatedAt: new Date().toISOString(),
    };

    WeeklyReportService.updateWeeklyReport(updated, classInfo.id);
    setWeeklyReports((prev) =>
      prev.map((r) => (r.weekNumber === updated.weekNumber ? updated : r))
    );
    setEditingFeedback(false);
    triggerNotice(`Đã lưu nhận xét cho ${activeReport.title} thành công!`);
  };

  // Live Student Weekly Scores for the Active Report
  const studentWeeklyScores = useMemo(() => {
    if (!activeReport) return [];
    return WeeklyReportService.computeStudentWeeklyScores(
      activeReport.startDate,
      activeReport.endDate,
      students,
      violations,
      achievements,
      attendance
    );
  }, [activeReport, students, violations, achievements, attendance]);

  // Filtered student scores based on search query, group, and rating
  const filteredStudentScores = useMemo(() => {
    return studentWeeklyScores.filter((item) => {
      const matchSearch =
        studentSearch.trim() === '' ||
        item.fullName.toLowerCase().includes(studentSearch.toLowerCase().trim()) ||
        item.studentCode.toLowerCase().includes(studentSearch.toLowerCase().trim());
      const matchGroup = selectedGroupFilter === 'all' || item.group === selectedGroupFilter;
      const matchRating = selectedRatingFilter === 'all' || item.rating === selectedRatingFilter;
      return matchSearch && matchGroup && matchRating;
    });
  }, [studentWeeklyScores, studentSearch, selectedGroupFilter, selectedRatingFilter]);

  // Total points added and deducted in this active week
  const weekTotals = useMemo(() => {
    const totalDeductions = studentWeeklyScores.reduce((sum, s) => sum + s.deductions, 0);
    const totalBonuses = studentWeeklyScores.reduce((sum, s) => sum + s.bonuses, 0);
    const perfectCount = studentWeeklyScores.filter((s) => s.weeklyScore === 100).length;
    return { totalDeductions, totalBonuses, perfectCount };
  }, [studentWeeklyScores]);

  // Dedicated Active Week Attendance Breakdown (Late & Absent records)
  const activeWeekAttendanceBreakdown = useMemo(() => {
    if (!activeReport) return [];
    return attendance
      .filter(
        (a) =>
          a.date >= activeReport.startDate &&
          a.date <= activeReport.endDate &&
          a.status !== 'present'
      )
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((at) => {
        const st = students.find((s) => s.id === at.studentId);
        const penalty =
          at.penaltyApplied !== undefined
            ? Math.abs(at.penaltyApplied)
            : at.status === 'unexcused'
            ? 10
            : at.status === 'late'
            ? at.lateMinutes && at.lateMinutes > 15
              ? 3
              : 2
            : 0;
        return {
          id: at.id,
          date: at.date,
          session: at.session || 'morning',
          studentId: at.studentId,
          studentName: st?.fullName || 'Học sinh',
          studentCode: st?.studentCode || '',
          group: st?.group || 'Tổ 1',
          status: at.status,
          lateMinutes: at.lateMinutes,
          reason: at.reason || '',
          penalty,
          teacherNote:
            at.status === 'unexcused'
              ? 'Liên hệ phụ huynh, nhắc nhở nề nếp trước lớp'
              : at.status === 'late'
              ? 'Nhắc nhở nề nếp đầu giờ, trừ điểm thi đua'
              : 'Đã nhận đơn xin phép phụ huynh',
        };
      });
  }, [activeReport, attendance, students]);

  // Apply & Finalize Weekly Scores into Student Records
  const handleApplyScores = () => {
    if (!activeReport || studentWeeklyScores.length === 0) return;
    setIsApplyingScores(true);
    try {
      const payload = studentWeeklyScores.map((item) => ({
        studentId: item.studentId,
        weeklyScore: item.weeklyScore,
        deltaPoints: item.bonuses - item.deductions,
      }));

      applyWeeklyScores(payload, activeReport.title);

      // Mark this report as completed/approved and persist
      const updatedReport: WeeklyReport = {
        ...activeReport,
        status: 'completed',
        studentWeeklyScores,
        updatedAt: new Date().toISOString(),
        updatedBy: `GVCN ${classInfo.homeroomTeacher || 'Võ Văn Triết'}`,
      };
      WeeklyReportService.updateWeeklyReport(updatedReport, classInfo.id);
      setWeeklyReports((prev) =>
        prev.map((r) => (r.weekNumber === updatedReport.weekNumber ? updatedReport : r))
      );

      setAppliedWeeks((prev) => ({ ...prev, [activeReport.weekNumber]: true }));
      triggerNotice(
        `Đã chốt và áp dụng cộng/trừ điểm ${activeReport.title} cho toàn bộ ${payload.length} học sinh!`
      );
    } catch (err) {
      console.error(err);
      triggerNotice('Lỗi khi chốt điểm thi đua tuần');
    } finally {
      setIsApplyingScores(false);
    }
  };

  // Export Specific Week PDF
  const handleExportWeekPDF = async (reportToExport?: WeeklyReport) => {
    const target = reportToExport || activeReport;
    if (!target) return;
    setIsExporting(true);
    try {
      await WeeklyReportService.exportWeekPDF(
        target,
        students,
        violations,
        achievements,
        classInfo,
        school,
        attendance
      );
      triggerNotice(`Đã xuất thành công file PDF: Bao_Cao_${target.title}_Lop_${classInfo.name}_Gui_BGH.pdf`);
    } catch (err) {
      console.error('Lỗi khi xuất PDF:', err);
      triggerNotice('Lỗi khi xuất file PDF');
    } finally {
      setIsExporting(false);
    }
  };

  // Export Specific Week Excel
  const handleExportWeekExcel = (reportToExport?: WeeklyReport) => {
    const target = reportToExport || activeReport;
    if (!target) return;
    setIsExporting(true);
    try {
      WeeklyReportService.exportWeekExcel(
        target,
        students,
        violations,
        achievements,
        classInfo,
        school,
        attendance
      );
      triggerNotice(`Đã xuất thành công file Excel: Bao_Cao_Thi_Dua_${target.title}_Lop_${classInfo.name}_Gui_BGH.xlsx`);
    } catch {
      triggerNotice('Lỗi khi xuất file Excel báo cáo tuần');
    } finally {
      setIsExporting(false);
    }
  };

  // Export Specific Week Word for BGH
  const handleExportWeekWord = async (reportToExport?: WeeklyReport) => {
    const target = reportToExport || activeReport;
    if (!target) return;
    setIsExporting(true);
    try {
      await WordExportService.downloadWeeklyBGHReportWord(
        target,
        students,
        classInfo,
        school,
        attendance
      );
      triggerNotice(`Đã xuất thành công file Word BGH: Bao_Cao_${target.title}_Lop_${classInfo.name}_Gui_BGH.docx`);
    } catch (err) {
      console.error('Lỗi khi xuất Word BGH:', err);
      triggerNotice('Lỗi khi xuất file Word báo cáo BGH');
    } finally {
      setIsExporting(false);
    }
  };

  const [reportMode, setReportMode] = useState<'weekly' | 'monthly' | 'semester' | 'yearly'>('weekly');
  const [selectedSemester, setSelectedSemester] = useState<1 | 2>(1); // Điều 9: HKI (4 tháng: 9-12), HKII (5 tháng: 1-5)

  // Semester Evaluation Filter & Search State (Điều 9 QĐ 88)
  const [semesterStudentSearch, setSemesterStudentSearch] = useState('');
  const [semesterGroupFilter, setSemesterGroupFilter] = useState<string>('all');
  const [semesterRatingFilter, setSemesterRatingFilter] = useState<string>('all');

  // Yearly Evaluation Filter & Search State (Điều 10 QĐ 88 & Thông tư 22/2021/TT-BGDĐT)
  const [yearlyStudentSearch, setYearlyStudentSearch] = useState('');
  const [yearlyGroupFilter, setYearlyGroupFilter] = useState<string>('all');
  const [yearlyRatingFilter, setYearlyRatingFilter] = useState<string>('all');

  const [selectedMonth, setSelectedMonth] = useState<number>(9); // Giáo viên chọn Tháng (Mặc định: Tháng 9)
  const [monthlyStartWeek, setMonthlyStartWeek] = useState<number>(1);
  const [monthlyEndWeek, setMonthlyEndWeek] = useState<number>(3); // Mặc định từ tuần 1 đến tuần 3
  const [monthlyDetailTab, setMonthlyDetailTab] = useState<'students' | 'groups' | 'attendance' | 'events'>('students');
  const [monthlyStudentSearch, setMonthlyStudentSearch] = useState('');
  const [monthlyGroupFilter, setMonthlyGroupFilter] = useState<string>('all');
  const [monthlyRatingFilter, setMonthlyRatingFilter] = useState<string>('all');
  const [monthlyExpandedStudentId, setMonthlyExpandedStudentId] = useState<string | null>(null);

  // Editable Teacher Remarks State for the Monthly Report
  const [editingMonthlyFeedback, setEditingMonthlyFeedback] = useState(false);
  const [monthlyFeedbackText, setMonthlyFeedbackText] = useState('');
  const [monthlyStrengthsText, setMonthlyStrengthsText] = useState('');
  const [monthlyWeaknessesText, setMonthlyWeaknessesText] = useState('');
  const [monthlyNextPlanText, setMonthlyNextPlanText] = useState('');

  // 37 Canonical weeks list
  const canonicalWeeks = useMemo(() => {
    return generate37WeeksList(classInfo.academicYear);
  }, [classInfo.academicYear]);

  // Live computed Monthly Report
  const activeMonthlyReport = useMemo(() => {
    return WeeklyReportService.computeMonthlyReport(
       monthlyStartWeek,
       monthlyEndWeek,
       classInfo,
       students,
       violations,
       achievements,
       attendance,
       undefined,
       competitionLogs,
       selectedMonth
     );
   }, [monthlyStartWeek, monthlyEndWeek, classInfo, students, violations, achievements, attendance, competitionLogs, selectedMonth]);

  // Sync monthly feedback inputs when active monthly report or class changes
  useEffect(() => {
    if (activeMonthlyReport) {
      setMonthlyFeedbackText(activeMonthlyReport.teacherFeedback);
      setMonthlyStrengthsText(activeMonthlyReport.strengths);
      setMonthlyWeaknessesText(activeMonthlyReport.weaknesses);
      setMonthlyNextPlanText(activeMonthlyReport.nextMonthPlan);
      setEditingMonthlyFeedback(false);
    }
  }, [activeMonthlyReport.id, classInfo.id]);

  // Save Monthly Remarks
  const handleSaveMonthlyFeedback = () => {
    if (!activeMonthlyReport) return;
    WeeklyReportService.saveMonthlyRemarks(
      classInfo.id,
      activeMonthlyReport.startWeek,
      activeMonthlyReport.endWeek,
      {
        teacherFeedback: monthlyFeedbackText,
        strengths: monthlyStrengthsText,
        weaknesses: monthlyWeaknessesText,
        nextMonthPlan: monthlyNextPlanText,
        status: 'completed',
      }
    );
    setEditingMonthlyFeedback(false);
    triggerNotice(`Đã lưu nhận xét cho ${activeMonthlyReport.title} thành công!`);
  };

  // Teacher selects Month
  const handleSelectMonth = (monthNumber: number) => {
    setSelectedMonth(monthNumber);
  };

  // Custom Start & End Week Handlers (App không mặc định sẵn số tuần, giáo viên toàn quyền chọn)
  const handleStartWeekChange = (newStart: number) => {
    setMonthlyStartWeek(newStart);
  };

  const handleEndWeekChange = (newEnd: number) => {
    setMonthlyEndWeek(newEnd);
  };

  // Filtered student monthly scores
  const filteredMonthlyStudentScores = useMemo(() => {
    if (!activeMonthlyReport) return [];
    return activeMonthlyReport.studentMonthlyScores.filter((item) => {
      const matchSearch =
        monthlyStudentSearch.trim() === '' ||
        item.fullName.toLowerCase().includes(monthlyStudentSearch.toLowerCase().trim()) ||
        item.studentCode.toLowerCase().includes(monthlyStudentSearch.toLowerCase().trim());
      const matchGroup = monthlyGroupFilter === 'all' || item.group === monthlyGroupFilter;
      const matchRating = monthlyRatingFilter === 'all' || item.rating === monthlyRatingFilter;
      return matchSearch && matchGroup && matchRating;
    });
  }, [activeMonthlyReport, monthlyStudentSearch, monthlyGroupFilter, monthlyRatingFilter]);

  // Live computed Semester Evaluation Report (Điều 9 QĐ 88)
  const activeSemesterReport = useMemo(() => {
    return WeeklyReportService.computeSemesterEvaluationReport(
      selectedSemester,
      classInfo,
      students,
      violations,
      achievements,
      attendance,
      competitionLogs
    );
  }, [selectedSemester, classInfo, students, violations, achievements, attendance, competitionLogs]);

  // Filtered student list for semester evaluation table
  const filteredSemesterStudents = useMemo(() => {
    if (!activeSemesterReport) return [];
    return activeSemesterReport.studentEvaluations.filter((item) => {
      const matchSearch =
        semesterStudentSearch.trim() === '' ||
        item.fullName.toLowerCase().includes(semesterStudentSearch.toLowerCase().trim()) ||
        item.studentCode.toLowerCase().includes(semesterStudentSearch.toLowerCase().trim());
      const matchGroup = semesterGroupFilter === 'all' || item.group === semesterGroupFilter;
      const matchRating = semesterRatingFilter === 'all' || item.rating === semesterRatingFilter;
      return matchSearch && matchGroup && matchRating;
    });
  }, [activeSemesterReport, semesterStudentSearch, semesterGroupFilter, semesterRatingFilter]);

  // Live computed Yearly Evaluation Report (Điều 10 QĐ 88 & TT 22)
  const activeYearlyReport = useMemo(() => {
    return WeeklyReportService.computeYearlyEvaluationReport(
      classInfo,
      students,
      violations,
      achievements,
      attendance,
      competitionLogs
    );
  }, [classInfo, students, violations, achievements, attendance, competitionLogs]);

  // Filtered student list for yearly evaluation table
  const filteredYearlyStudents = useMemo(() => {
    if (!activeYearlyReport) return [];
    return activeYearlyReport.studentEvaluations.filter((item) => {
      const matchSearch =
        yearlyStudentSearch.trim() === '' ||
        item.fullName.toLowerCase().includes(yearlyStudentSearch.toLowerCase().trim()) ||
        item.studentCode.toLowerCase().includes(yearlyStudentSearch.toLowerCase().trim());
      const matchGroup = yearlyGroupFilter === 'all' || item.group === yearlyGroupFilter;
      const matchRating = yearlyRatingFilter === 'all' || item.yearlyRating === yearlyRatingFilter;
      return matchSearch && matchGroup && matchRating;
    });
  }, [activeYearlyReport, yearlyStudentSearch, yearlyGroupFilter, yearlyRatingFilter]);

  const formatDob = (dobStr?: string): string => {
    if (!dobStr) return '';
    if (dobStr.includes('/')) return dobStr;
    const parts = dobStr.split('-');
    if (parts.length === 3) {
      return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    return dobStr;
  };

  const monthlyHeaderBanner = useMemo(() => {
    const start = Math.min(monthlyStartWeek, monthlyEndWeek);
    const end = Math.max(monthlyStartWeek, monthlyEndWeek);
    const weeksInRange = Array.from(
      { length: end - start + 1 },
      (_, i) => start + i
    );
    const mName = `Tháng ${selectedMonth}`;
    return `${mName} (Tuần ${weeksInRange.join(',')})`;
  }, [monthlyStartWeek, monthlyEndWeek, selectedMonth]);

  const [monthlySortMode, setMonthlySortMode] = useState<'roster' | 'score'>('roster');

  // Construct roster ordered list of students for the Monthly Table
  const monthlyRosterList = useMemo(() => {
    if (!activeMonthlyReport) return [];

    let list = students.map((st, idx) => {
      const sScore = activeMonthlyReport.studentMonthlyScores.find(
        (sc) =>
          sc.studentId === st.id ||
          sc.studentCode === st.studentCode ||
          sc.fullName.toLowerCase().trim() === st.fullName.toLowerCase().trim()
      );

      const bonuses = sScore?.bonuses || 0;
      const deductions = sScore?.deductions || 0;
      const weeklyScore = sScore?.weeklyScore ?? 100;
      const rating = sScore?.rating || (weeklyScore >= 80 ? 'Tốt' : weeklyScore >= 65 ? 'Khá' : weeklyScore >= 50 ? 'Đạt' : 'Chưa đạt');

      return {
        rosterIndex: idx + 1,
        studentId: st.id,
        studentCode: st.studentCode,
        fullName: st.fullName,
        dob: st.dob,
        gender: st.gender,
        group: st.group,
        baseScore: 100,
        bonuses,
        deductions,
        weeklyScore,
        rating,
        rank: sScore?.rank || (idx + 1),
        violations: sScore?.violations || [],
        achievements: sScore?.achievements || [],
        attendancePenalties: sScore?.attendancePenalties || [],
      };
    });

    if (monthlyStudentSearch.trim()) {
      const q = monthlyStudentSearch.toLowerCase().trim();
      list = list.filter(
        (s) => s.fullName.toLowerCase().includes(q) || s.studentCode.toLowerCase().includes(q)
      );
    }
    if (monthlyGroupFilter !== 'all') {
      list = list.filter((s) => s.group === monthlyGroupFilter);
    }
    if (monthlyRatingFilter !== 'all') {
      list = list.filter((s) => s.rating === monthlyRatingFilter);
    }

    if (monthlySortMode === 'score') {
      list.sort((a, b) => {
        const isCleanA = a.deductions === 0 && (a.violations?.length || 0) === 0;
        const isCleanB = b.deductions === 0 && (b.violations?.length || 0) === 0;
        if (isCleanA && !isCleanB) return -1;
        if (!isCleanA && isCleanB) return 1;
        if (isCleanA && isCleanB) {
          if (b.bonuses !== a.bonuses) return b.bonuses - a.bonuses;
          if (b.weeklyScore !== a.weeklyScore) return b.weeklyScore - a.weeklyScore;
          return a.rosterIndex - b.rosterIndex;
        }
        if (a.deductions !== b.deductions) return a.deductions - b.deductions;
        if (b.bonuses !== a.bonuses) return b.bonuses - a.bonuses;
        if (b.weeklyScore !== a.weeklyScore) return b.weeklyScore - a.weeklyScore;
        return a.rosterIndex - b.rosterIndex;
      });
    } else {
      list.sort((a, b) => a.rosterIndex - b.rosterIndex);
    }

    return list;
  }, [students, activeMonthlyReport, monthlyStudentSearch, monthlyGroupFilter, monthlyRatingFilter, monthlySortMode]);

  // Monthly Totals
  const monthlyTotals = useMemo(() => {
    if (!activeMonthlyReport) return { totalDeductions: 0, totalBonuses: 0, perfectCount: 0 };
    const totalDeductions = activeMonthlyReport.studentMonthlyScores.reduce((sum, s) => sum + s.deductions, 0);
    const totalBonuses = activeMonthlyReport.studentMonthlyScores.reduce((sum, s) => sum + s.bonuses, 0);
    const perfectCount = activeMonthlyReport.studentMonthlyScores.filter((s) => s.weeklyScore === 100).length;
    return { totalDeductions, totalBonuses, perfectCount };
  }, [activeMonthlyReport]);

  // Export Monthly Word
  const handleExportMonthlyWord = async () => {
    if (!activeMonthlyReport) return;
    setIsExporting(true);
    try {
      await WordExportService.downloadMonthlyBGHReportWord(
        activeMonthlyReport,
        students,
        classInfo,
        school,
        attendance
      );
      triggerNotice(`Đã xuất thành công file Word: Bao_Cao_${activeMonthlyReport.title}_Lop_${classInfo.name}_Gui_BGH.docx`);
    } catch (err) {
      console.error('Lỗi khi xuất Word báo cáo tháng:', err);
      triggerNotice('Lỗi khi xuất file Word báo cáo tháng');
    } finally {
      setIsExporting(false);
    }
  };

  // Export Monthly Excel
  const handleExportMonthlyExcel = () => {
    if (!activeMonthlyReport) return;
    setIsExporting(true);
    try {
      WeeklyReportService.exportMonthlyExcel(
        activeMonthlyReport,
        students,
        violations,
        achievements,
        classInfo,
        school,
        attendance,
        competitionLogs
      );
      triggerNotice(`Đã xuất thành công file Excel: Bao_Cao_Thi_Dua_${activeMonthlyReport.title}_Lop_${classInfo.name}_Gui_BGH.xlsx`);
    } catch (err) {
      console.error('Lỗi khi xuất Excel báo cáo tháng:', err);
      triggerNotice('Lỗi khi xuất file Excel báo cáo tháng');
    } finally {
      setIsExporting(false);
    }
  };

  // Export Monthly PDF
  const handleExportMonthlyPDF = async () => {
    if (!activeMonthlyReport) return;
    setIsExporting(true);
    try {
      await WeeklyReportService.exportMonthlyPDF(
        activeMonthlyReport,
        students,
        violations,
        achievements,
        classInfo,
        school,
        attendance,
        competitionLogs
      );
      triggerNotice(`Đã xuất thành công file PDF: Bao_Cao_${activeMonthlyReport.title}_Lop_${classInfo.name}_Gui_BGH.pdf`);
    } catch (err) {
      console.error('Lỗi khi xuất PDF báo cáo tháng:', err);
      triggerNotice('Lỗi khi xuất file PDF báo cáo tháng');
    } finally {
      setIsExporting(false);
    }
  };

  // Export Semester Evaluation Excel (Điều 9)
  const handleExportSemesterExcel = () => {
    if (!activeSemesterReport) return;
    setIsExporting(true);
    try {
      WeeklyReportService.exportSemesterExcel(activeSemesterReport, classInfo, school);
      triggerNotice(`Đã xuất thành công file Excel: Bao_Cao_Danh_Gia_Hoc_Ky_${activeSemesterReport.semester}_Lop_${classInfo.name}.xlsx`);
    } catch (err) {
      console.error(err);
      triggerNotice('Lỗi khi xuất file Excel báo cáo học kỳ');
    } finally {
      setIsExporting(false);
    }
  };

  // Export Yearly Evaluation Excel (Điều 10 & TT 22)
  const handleExportYearlyExcel = () => {
    if (!activeYearlyReport) return;
    setIsExporting(true);
    try {
      WeeklyReportService.exportYearlyExcel(activeYearlyReport, classInfo, school);
      triggerNotice(`Đã xuất thành công file Excel: Bao_Cao_Ket_Qua_Ren_Luyen_Ca_Nam_Lop_${classInfo.name}.xlsx`);
    } catch (err) {
      console.error(err);
      triggerNotice('Lỗi khi xuất file Excel báo cáo cả năm');
    } finally {
      setIsExporting(false);
    }
  };

  // Export Master 37 Weeks Annual Excel
  const handleExportAll37Weeks = () => {
    setIsExporting(true);
    try {
      WeeklyReportService.exportAll37WeeksExcel(
        weeklyReports,
        students,
        classInfo,
        school
      );
      triggerNotice(
        `Đã xuất thành công file Excel: So_Theo_Doi_Thi_Dua_37_Tuan_Lop_${classInfo.name}.xlsx`
      );
    } catch {
      triggerNotice('Lỗi khi xuất sổ theo dõi thi đua 37 tuần');
    } finally {
      setIsExporting(false);
    }
  };

  // Other Standard Exports
  const handleExportStudents = () => {
    setIsExporting(true);
    ExportService.exportStudentsToExcel(students, classInfo, school);
    setIsExporting(false);
    triggerNotice(`Đã xuất thành công file Excel: Danh_Sach_Hoc_Sinh_${classInfo.name}.xlsx`);
  };

  const handleExportCompetition = () => {
    setIsExporting(true);
    ExportService.exportCompetitionToExcel(students, [], classInfo);
    setIsExporting(false);
    triggerNotice(`Đã xuất thành công file Excel: Bang_Thi_Dua_Lop_${classInfo.name}.xlsx`);
  };

  const handleExportAttendance = () => {
    setIsExporting(true);
    const dayAttendance = attendance.filter((a) => a.date === selectedDate);
    ExportService.exportAttendanceToExcel(dayAttendance, students, selectedDate, classInfo);
    setIsExporting(false);
    triggerNotice(`Đã xuất thành công file Excel: Diem_Danh_${classInfo.name}_${selectedDate}.xlsx`);
  };

  const handleExportWordRules = async () => {
    setIsExporting(true);
    try {
      await ExportService.exportEmulationRulesWord();
      triggerNotice('Đã tải thành công file Word: Quy_Dinh_Tinh_Diem_Thi_Dua_Hoc_Sinh_THPT_Quoc_Thai.docx');
    } catch {
      triggerNotice('Lỗi khi tải file Word quy định thi đua');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6 pb-16 text-slate-800">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-3xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-blue-600 font-bold text-xs uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>Trường THPT Quốc Thái • Năm học {classInfo.academicYear}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="w-7 h-7 text-blue-600 shrink-0" />
            <span>Trung Tâm Báo Cáo & In Ấn Lớp {classInfo.name}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
            Hệ thống quản lý và xuất báo cáo thi đua nề nếp hàng tuần gồm 37 tuần chuẩn quy định năm học
          </p>
        </div>

        {/* Quick Master Export Button */}
        <button
          onClick={handleExportAll37Weeks}
          disabled={isExporting}
          className="inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-md shadow-emerald-600/20 transition-all active:scale-95 cursor-pointer shrink-0"
        >
          <FileSpreadsheet className="w-5 h-5" />
          <span>Xuất Báo Cáo 37 Tuần Cả Năm (Excel)</span>
        </button>
      </div>

      {/* Class & Teacher Delegation & Multi-device Sync Bar */}
      <div className="p-4 sm:p-5 rounded-2xl bg-linear-to-r from-blue-50 via-indigo-50 to-blue-50 border border-blue-200/80 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-md">
            <BarChart3 className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black text-slate-600 uppercase tracking-wider">
                Lớp Thống Kê Báo Cáo:
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-blue-600 text-white shadow-xs">
                Lớp {classInfo.name}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                GVCN: {classInfo.homeroomTeacher || 'Chủ nhiệm'}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                ✓ Đã phân quyền thống kê báo cáo
              </span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1">
              Dữ liệu thi đua, điểm cộng thưởng và điểm trừ vi phạm được đồng bộ tự động theo thời gian thực trên mọi thiết bị.
            </p>
          </div>
        </div>

        {/* Class Selection Dropdown for Multi-class teachers/BGH/Admin */}
        {allClasses && allClasses.length > 1 && (
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-xs font-bold text-slate-700 whitespace-nowrap">Chọn lớp báo cáo:</span>
            <select
              value={classInfo.id}
              onChange={(e) => {
                selectClassForManagement(e.target.value);
                const target = (allClasses || []).find((c) => c.id === e.target.value);
                triggerNotice(`Đã chuyển sang xem thống kê báo cáo Lớp ${target?.name || ''} - GVCN: ${target?.homeroomTeacher || ''}`);
              }}
              className="px-3 py-2 rounded-xl bg-white border border-slate-300 font-bold text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 shadow-xs cursor-pointer"
            >
              {allClasses.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  Lớp {cls.name} (GVCN: {cls.homeroomTeacher || 'Chưa gán'})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2.5 shadow-xs animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODE SWITCHER: BÁO CÁO TUẦN, THÁNG, HỌC KỲ, CẢ NĂM        */}
      {/* ======================================================== */}
      <div className="space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-2 bg-slate-100/90 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 w-full lg:w-auto">
            {/* 1. Báo cáo tuần */}
            <button
              onClick={() => setReportMode('weekly')}
              className={`px-3.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                reportMode === 'weekly'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25 font-black'
                  : 'bg-white/60 text-slate-700 hover:text-slate-900 hover:bg-white'
              }`}
            >
              <Calendar className="w-4 h-4 shrink-0" />
              <span>Báo Cáo Tuần (37 Tuần)</span>
            </button>

            {/* 2. Báo cáo tháng (Điều 4) */}
            <button
              onClick={() => setReportMode('monthly')}
              className={`px-3.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                reportMode === 'monthly'
                  ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25 font-black'
                  : 'bg-white/60 text-slate-700 hover:text-slate-900 hover:bg-white'
              }`}
            >
              <BarChart3 className="w-4 h-4 shrink-0" />
              <span>Báo Cáo Tháng (Điều 4)</span>
            </button>

            {/* 3. Đánh giá Học kỳ (Điều 9) */}
            <button
              onClick={() => setReportMode('semester')}
              className={`px-3.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                reportMode === 'semester'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/25 font-black'
                  : 'bg-white/60 text-slate-700 hover:text-slate-900 hover:bg-white'
              }`}
            >
              <Award className="w-4 h-4 shrink-0" />
              <span>Đánh Giá Học Kỳ (Điều 9)</span>
              <span className="hidden sm:inline-block px-1.5 py-0.2 rounded-full text-[9px] font-black uppercase bg-purple-200 text-purple-900">
                HKI & HKII
              </span>
            </button>

            {/* 4. Đánh giá Cả năm (Điều 10 - TT 22) */}
            <button
              onClick={() => setReportMode('yearly')}
              className={`px-3.5 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-2 transition-all cursor-pointer ${
                reportMode === 'yearly'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/25 font-black'
                  : 'bg-white/60 text-slate-700 hover:text-slate-900 hover:bg-white'
              }`}
            >
              <GraduationCap className="w-4 h-4 shrink-0" />
              <span>Đánh Giá Cả Năm (Điều 10)</span>
              <span className="hidden sm:inline-block px-1.5 py-0.2 rounded-full text-[9px] font-black uppercase bg-emerald-200 text-emerald-900">
                TT 22
              </span>
            </button>
          </div>

          <div className="text-xs text-slate-500 font-medium px-2 flex items-center gap-1.5 self-end lg:self-auto shrink-0">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span>
              {reportMode === 'weekly' && (
                <>Đang chọn: <strong className="text-slate-800">{activeReport?.title || 'Tuần học'}</strong></>
              )}
              {reportMode === 'monthly' && (
                <>Đang chọn: <strong className="text-indigo-800">{activeMonthlyReport.title}</strong></>
              )}
              {reportMode === 'semester' && (
                <>Đang chọn: <strong className="text-purple-800">{activeSemesterReport.title}</strong></>
              )}
              {reportMode === 'yearly' && (
                <>Đang chọn: <strong className="text-emerald-800">{activeYearlyReport.title}</strong></>
              )}
            </span>
          </div>
        </div>

        {/* Điều 11 QĐ 88: Quyền Khiếu Nại Của Học Sinh & Phụ Huynh */}
        <div className="p-3.5 rounded-2xl bg-amber-50/80 border border-amber-300 text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-start sm:items-center gap-2.5">
            <div className="p-1.5 rounded-xl bg-amber-200 text-amber-900 shrink-0 mt-0.5 sm:mt-0">
              <Scale className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <span className="font-black text-amber-900 uppercase">
                {DECISION_88_APPEAL_INFO.title}:
              </span>{' '}
              <span className="text-slate-700 font-medium">
                Học sinh và Phụ huynh có quyền yêu cầu xem minh chứng trong vòng{' '}
                <strong className="text-amber-900 font-black">{DECISION_88_APPEAL_INFO.deadlineText}</strong> kể từ khi công bố điểm thi đua tháng.
              </span>
              <div className="text-[11px] text-slate-600 mt-0.5">
                • <strong>Cấp 1:</strong> {DECISION_88_APPEAL_INFO.level1Handler} ({classInfo.teacherPhone || '0919.566.710'}) • <strong>Cấp 2:</strong> {DECISION_88_APPEAL_INFO.level2Handler}
              </div>
            </div>
          </div>
          <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-white border border-amber-300 text-amber-800 text-[10px] font-black uppercase tracking-wider shrink-0 self-start sm:self-auto">
            ✓ QĐ 88 Điều 11
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 1. SECTION: BÁO CÁO HÀNG TUẦN CHO NĂM HỌC (37 TUẦN)      */}
      {/* ======================================================== */}
      {reportMode === 'weekly' && (
      <section className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100/80 text-blue-800 text-xs font-black uppercase tracking-wider mb-2">
              <Calendar className="w-3.5 h-3.5" />
              <span>Kế hoạch 37 tuần năm học {classInfo.academicYear}</span>
            </div>
            <h3 className="text-lg sm:text-xl font-black text-slate-900 flex items-center gap-2">
              <span>Báo Cáo Thi Đua Hàng Tuần</span>
              <span className="text-xs font-bold px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600">
                Tuần 1 - Tuần 37
              </span>
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              Theo dõi và xuất báo cáo nề nếp từng tuần học cho BGH, Đoàn trường và lưu trữ nội bộ GVCN
            </p>
          </div>

          {/* Semester Filter Switcher */}
          <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-2xl shrink-0 self-start md:self-auto">
            <button
              onClick={() => setSemesterFilter('all')}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                semesterFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Cả năm (37 tuần)
            </button>
            <button
              onClick={() => setSemesterFilter(1)}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                semesterFilter === 1
                  ? 'bg-blue-600 text-white shadow-xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Học kỳ I (1-19)
            </button>
            <button
              onClick={() => setSemesterFilter(2)}
              className={`px-3.5 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                semesterFilter === 2
                  ? 'bg-blue-600 text-white shadow-xs font-black'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Học kỳ II (20-37)
            </button>
          </div>
        </div>

        {/* 37-Week Quick Selector Grid / Carousel */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 font-semibold px-1">
            <span>Chọn tuần để xem chi tiết và kết xuất:</span>
            <span className="text-blue-600 font-bold">
              Đang chọn: {activeReport ? activeReport.title : 'Tuần 1'} ({activeReport?.dateRangeText})
            </span>
          </div>

          <div className="grid grid-cols-5 sm:grid-cols-8 md:grid-cols-10 lg:grid-cols-12 xl:grid-cols-13 gap-1.5 max-h-48 overflow-y-auto p-2 bg-slate-50/80 rounded-2xl border border-slate-200">
            {displayedWeeks.map((w) => {
              const isSelected = w.weekNumber === selectedWeekNumber;
              return (
                <button
                  key={w.weekNumber}
                  onClick={() => setSelectedWeekNumber(w.weekNumber)}
                  className={`py-2 px-1 rounded-xl text-center transition-all cursor-pointer flex flex-col items-center justify-center gap-0.5 ${
                    isSelected
                      ? 'bg-blue-600 text-white shadow-sm font-black scale-105 ring-2 ring-blue-400'
                      : w.weekNumber <= currentWeekNumber
                      ? 'bg-white text-slate-800 hover:bg-blue-50 border border-slate-200/80'
                      : 'bg-slate-100/80 text-slate-500 hover:bg-slate-200/80 border border-slate-200/50'
                  }`}
                  title={`${w.title}: ${w.dateRangeText} - ${w.theme}`}
                >
                  <span className="text-[11px] font-black">T{w.weekNumber}</span>
                  <span
                    className={`text-[9px] font-semibold ${
                      isSelected
                        ? 'text-blue-100'
                        : w.semester === 1
                        ? 'text-blue-500'
                        : 'text-purple-500'
                    }`}
                  >
                    HK{w.semester}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Week Full Detail Card */}
        {activeReport && (
          <div className="p-5 sm:p-6 rounded-3xl bg-linear-to-br from-slate-50 via-white to-blue-50/40 border border-blue-200 shadow-xs space-y-6">
            {/* Top Bar of Active Week */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xl sm:text-2xl font-black text-slate-900">
                    Báo Cáo {activeReport.title}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-blue-100 border border-blue-200 text-blue-800 text-[11px] font-black">
                    Học kỳ {activeReport.semester}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                    {activeReport.dateRangeText}
                  </span>
                  {activeReport.weekNumber === currentWeekNumber && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                      Tuần hiện tại
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-600 font-medium flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <span>
                    <strong>Chủ đề tuần:</strong> {activeReport.theme}
                  </span>
                </p>
              </div>

              {/* Action Buttons for Active Week */}
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  onClick={handleApplyScores}
                  disabled={isApplyingScores}
                  className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer ${
                    appliedWeeks[activeReport.weekNumber] || activeReport.status === 'completed'
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                  }`}
                  title="Cộng/trừ điểm và lưu cập nhật vào hồ sơ 43 học sinh"
                >
                  {isApplyingScores ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : appliedWeeks[activeReport.weekNumber] || activeReport.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-200" />
                  ) : (
                    <UserCheck className="w-4 h-4 text-indigo-200" />
                  )}
                  <span>
                    {isApplyingScores
                      ? 'Đang chốt điểm...'
                      : appliedWeeks[activeReport.weekNumber] || activeReport.status === 'completed'
                      ? 'Đã Chốt & Áp Dụng Điểm'
                      : 'Chốt & Áp Dụng Điểm Tuần'}
                  </span>
                </button>

                <button
                  onClick={() => handleExportWeekPDF(activeReport)}
                  disabled={isExporting}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  <span>In / Xuất PDF Tuần {activeReport.weekNumber}</span>
                </button>

                <button
                  onClick={() => handleExportWeekExcel(activeReport)}
                  disabled={isExporting}
                  className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs flex items-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Xuất Excel Tuần {activeReport.weekNumber}</span>
                </button>

                <button
                  onClick={() => handleExportWeekWord(activeReport)}
                  disabled={isExporting}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer"
                  title="Xuất văn bản Báo Cáo Tuần định dạng Word chuẩn công văn trình Ban Giám Hiệu"
                >
                  <FileText className="w-4 h-4" />
                  <span>Báo Cáo BGH (Word .docx)</span>
                </button>
              </div>
            </div>

            {/* Metrics KPI Cards Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Sĩ số lớp</span>
                <span className="text-lg font-black text-slate-900 mt-0.5 block">
                  {activeReport.totalStudents} HS
                </span>
                <span className="text-[10px] text-emerald-600 font-bold">100% đầy đủ</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Chuyên cần</span>
                <span className="text-lg font-black text-blue-600 mt-0.5 block">
                  {activeReport.attendanceRate}%
                </span>
                <span className="text-[10px] text-slate-500 font-medium">Theo sổ điểm danh</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Điểm TB tuần</span>
                <span className="text-lg font-black text-indigo-600 mt-0.5 block">
                  {activeReport.avgScore} đ
                </span>
                <span className="text-[10px] text-emerald-600 font-bold">Thang điểm 100</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Tổ dẫn đầu</span>
                <span className="text-lg font-black text-amber-600 mt-0.5 block truncate">
                  {activeReport.leadingGroup}
                </span>
                <span className="text-[10px] text-amber-700 font-bold">Hạng 1 tuần</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Vi phạm tuần</span>
                <span className="text-lg font-black text-rose-600 mt-0.5 block">
                  {activeReport.totalViolations} lượt
                </span>
                <span className="text-[10px] text-slate-500 font-medium">Đã xử lý nhắc nhở</span>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <span className="text-[10px] text-slate-500 font-bold uppercase block">Khen thưởng</span>
                <span className="text-lg font-black text-emerald-600 mt-0.5 block">
                  {activeReport.totalAchievements} lượt
                </span>
                <span className="text-[10px] text-emerald-600 font-bold">Ghi nhận hoa điểm 10</span>
              </div>
            </div>

            {/* Attendance & Chuyên Cần Status Banner for Active Week */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 shadow-xs">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center font-black ${
                      (activeReport.lateCount || 0) > 0 || (activeReport.totalAbsents || 0) > 0
                        ? 'bg-amber-100 text-amber-800 border border-amber-300'
                        : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                    }`}
                  >
                    <Calendar className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="text-xs font-black uppercase text-slate-800 tracking-wide">
                      Tình Hình Chuyên Cần & Nề Nếp {activeReport.title} ({activeReport.dateRangeText})
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Dữ liệu đồng bộ trực tiếp từ Sổ Điểm Danh & Hệ thống Quản lý Kỷ luật Nề nếp (QĐ 88)
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-amber-800 font-bold flex items-center gap-1.5 shadow-2xs">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>Đi trễ: {activeReport.lateCount || 0} lượt</span>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-white border border-blue-200 text-blue-800 font-bold flex items-center gap-1.5 shadow-2xs">
                    <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                    <span>Vắng có phép: {activeReport.excusedAbsents || 0} lượt</span>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-white border border-rose-200 text-rose-800 font-bold flex items-center gap-1.5 shadow-2xs">
                    <UserX className="w-3.5 h-3.5 text-rose-600" />
                    <span>Vắng K.phép: {activeReport.unexcusedAbsents || 0} lượt</span>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 font-black flex items-center gap-1.5 shadow-2xs">
                    <span>Tổng vắng: {activeReport.totalAbsents || 0} lượt</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Group Competition Ranking for Active Week */}
            <div className="space-y-3">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Trophy className="w-4 h-4 text-amber-500" />
                <span>Bảng Xếp Hạng 4 Tổ Trong {activeReport.title}</span>
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                {activeReport.groupScores.map((g) => {
                  const groupColor = getGroupColorStyle(g.group);
                  const rankStyle = getStudentRankColorStyle(g.rank);

                  return (
                    <div
                      key={g.group}
                      className={`p-4 rounded-2xl border ${groupColor.cardClass} shadow-xs flex flex-col justify-between space-y-2.5`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-black text-sm ${groupColor.titleClass}`}>{g.group}</span>
                        <span
                          className={`w-6 h-6 rounded-full flex items-center justify-center text-xs ${rankStyle.badgeClass}`}
                        >
                          #{g.rank}
                        </span>
                      </div>

                      <div className="flex items-baseline justify-between pt-1 border-t border-slate-200/60">
                        <span className="text-slate-600 font-semibold text-[11px]">Điểm thi đua:</span>
                        <span className={`text-base font-black ${groupColor.titleClass}`}>{g.score} đ</span>
                      </div>

                      <div className="flex items-center justify-between text-[10px] text-slate-700">
                        <span>Vi phạm: {g.violationsCount}</span>
                        <span>Khen thưởng: +{g.achievementsCount}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ======================================================== */}
            {/* SECTION: BẢNG TỔNG KẾT ĐIỂM THI ĐUA HỌC SINH (CỘNG / TRỪ) */}
            {/* ======================================================== */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-indigo-600 shrink-0" />
                    <h4 className="text-sm font-black text-slate-900 uppercase tracking-wide">
                      Bảng Chi Tiết Điểm Thi Đua Từng Học Sinh ({activeReport.title})
                    </h4>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-[10px] font-bold">
                      Quy chế QĐ 88
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    Công thức: <span className="font-bold text-slate-700">Điểm Tuần = 100đ (Khởi điểm) - Tổng điểm trừ vi phạm + Tổng điểm thưởng</span>.
                  </p>
                </div>

                {/* Quick Summary Badges */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 font-bold flex items-center gap-1.5">
                    <MinusCircle className="w-3.5 h-3.5 text-rose-500" />
                    <span>Tổng trừ: -{weekTotals.totalDeductions}đ</span>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold flex items-center gap-1.5">
                    <PlusCircle className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Tổng thưởng: +{weekTotals.totalBonuses}đ</span>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 font-bold flex items-center gap-1.5">
                    <Star className="w-3.5 h-3.5 text-blue-500" />
                    <span>100đ: {weekTotals.perfectCount} HS</span>
                  </div>
                </div>
              </div>

              {/* Filters & Search Toolbar */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="Tìm theo tên học sinh, mã số HS..."
                    className="w-full pl-9 pr-3 py-2 bg-white rounded-xl border border-slate-200 text-slate-800 placeholder-slate-400 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-medium text-xs"
                  />
                  {studentSearch && (
                    <button
                      onClick={() => setStudentSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {/* Group Filter */}
                  <select
                    value={selectedGroupFilter}
                    onChange={(e) => setSelectedGroupFilter(e.target.value)}
                    className="px-3 py-2 bg-white rounded-xl border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="all">Tất cả tổ</option>
                    <option value="Tổ 1">Tổ 1</option>
                    <option value="Tổ 2">Tổ 2</option>
                    <option value="Tổ 3">Tổ 3</option>
                    <option value="Tổ 4">Tổ 4</option>
                  </select>

                  {/* Rating Filter */}
                  <select
                    value={selectedRatingFilter}
                    onChange={(e) => setSelectedRatingFilter(e.target.value)}
                    className="px-3 py-2 bg-white rounded-xl border border-slate-200 text-slate-700 font-semibold outline-none focus:border-blue-500 cursor-pointer"
                  >
                    <option value="all">Tất cả xếp loại (QĐ 88)</option>
                    <option value="Tốt">Tốt (≥ 80đ)</option>
                    <option value="Khá">Khá (65 - 79đ)</option>
                    <option value="Đạt">Đạt (50 - 64đ)</option>
                    <option value="Chưa đạt">Chưa đạt (&lt; 50đ)</option>
                  </select>

                  <span className="text-[11px] text-slate-500 font-bold px-1 whitespace-nowrap">
                    {filteredStudentScores.length} / {studentWeeklyScores.length} học sinh
                  </span>
                </div>
              </div>

              {/* Responsive Student Scores Table */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="overflow-x-auto max-h-120 overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-100/90 text-slate-700 font-black uppercase text-[10px] tracking-wider sticky top-0 z-10 border-b border-slate-200 shadow-xs backdrop-blur-xs">
                      <tr>
                        <th className="py-3 px-3 text-center w-12">Hạng</th>
                        <th className="py-3 px-4">Học Sinh</th>
                        <th className="py-3 px-3 text-center">Tổ</th>
                        <th className="py-3 px-3 text-center">Điểm ĐK</th>
                        <th className="py-3 px-3 text-center">Điểm Trừ (-)</th>
                        <th className="py-3 px-3 text-center">Điểm Thưởng (+)</th>
                        <th className="py-3 px-4 text-center">Điểm Tuần</th>
                        <th className="py-3 px-3 text-center">Xếp Loại</th>
                        <th className="py-3 px-3 text-center">Tích Lũy</th>
                        <th className="py-3 px-3 text-center w-24">Chi Tiết</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredStudentScores.map((s) => {
                        const isExpanded = expandedStudentId === s.studentId;
                        const groupColor = getGroupColorStyle(s.group);
                        const rankStyle = getStudentRankColorStyle(s.rank);

                        const scoreBadgeClass =
                          s.weeklyScore >= 90
                            ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                            : s.weeklyScore >= 70
                            ? 'text-blue-700 bg-blue-50 border-blue-200'
                            : s.weeklyScore >= 50
                            ? 'text-amber-700 bg-amber-50 border-amber-200'
                            : 'text-rose-700 bg-rose-50 border-rose-200';

                        const ratingClass =
                          s.rating === 'Tốt'
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : s.rating === 'Khá'
                            ? 'bg-blue-100 text-blue-800 border-blue-200'
                            : s.rating === 'Đạt'
                            ? 'bg-amber-100 text-amber-800 border-amber-200'
                            : 'bg-rose-100 text-rose-800 border-rose-200';

                        return (
                          <React.Fragment key={s.studentId}>
                            <tr
                              className={`transition-colors ${
                                isExpanded ? 'bg-blue-50/70' : groupColor.rowBgClass
                              }`}
                            >
                              <td className="py-2.5 px-3 text-center">
                                <span
                                  className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs ${rankStyle.badgeClass}`}
                                >
                                  {s.rank}
                                </span>
                              </td>
                              <td className={`py-2.5 px-4 ${rankStyle.rowTintClass}`}>
                                <div className="flex items-center gap-2.5">
                                  {s.avatar ? (
                                    <img
                                      src={s.avatar}
                                      alt={s.fullName}
                                      className="w-7 h-7 rounded-full object-cover ring-1 ring-slate-200 shrink-0"
                                    />
                                  ) : (
                                    <div className={`w-7 h-7 rounded-full font-bold text-[10px] flex items-center justify-center shrink-0 ${rankStyle.badgeClass}`}>
                                      {s.fullName.slice(-2)}
                                    </div>
                                  )}
                                  <div className="min-w-0">
                                    <div className={`truncate ${rankStyle.nameTextClass}`}>
                                      {s.fullName}
                                    </div>
                                    <div className="text-[10px] text-slate-500 font-mono">
                                      {s.studentCode} • {s.gender}
                                    </div>
                                  </div>
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-center whitespace-nowrap">
                                <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] ${groupColor.badgeClass}`}>
                                  {s.group}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-center font-semibold text-slate-500">
                                100đ
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                {s.deductions > 0 ? (
                                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-black text-[11px]">
                                    -{s.deductions}đ
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md font-bold text-xs text-slate-700 bg-slate-100 border border-slate-200">
                                    0
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                {s.bonuses > 0 ? (
                                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-black text-[11px]">
                                    +{s.bonuses}đ
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md font-bold text-xs text-slate-700 bg-slate-100 border border-slate-200">
                                    0
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-4 text-center">
                                <span
                                  className={`inline-block px-2.5 py-1 rounded-xl font-black text-xs border ${scoreBadgeClass}`}
                                >
                                  {s.weeklyScore} đ
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <span
                                  className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-black border ${ratingClass}`}
                                >
                                  {s.rating}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                                {s.totalCumulativeScore}đ
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                <button
                                  onClick={() =>
                                    setExpandedStudentId(isExpanded ? null : s.studentId)
                                  }
                                  className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 hover:text-blue-600 transition-colors cursor-pointer inline-flex items-center gap-1 text-[11px] font-semibold"
                                  title="Xem chi tiết các lỗi vi phạm và khen thưởng"
                                >
                                  <span>{isExpanded ? 'Đóng' : 'Xem'}</span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </td>
                            </tr>

                            {/* Expanded Breakdown Row */}
                            {isExpanded && (
                              <tr className="bg-blue-50/30">
                                <td colSpan={10} className="p-3.5 px-6">
                                  <div className="rounded-xl bg-white p-3.5 border border-blue-200 space-y-3 text-xs shadow-2xs">
                                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                                      <span className="font-black text-slate-800 text-xs">
                                        Chi Tiết Điểm Tuần {activeReport.weekNumber} của {s.fullName} ({s.studentCode})
                                      </span>
                                      <span className="text-[11px] text-slate-500 font-medium">
                                        Công thức: 100đ - {s.deductions}đ + {s.bonuses}đ = <strong className="text-slate-900">{s.weeklyScore}đ</strong>
                                      </span>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                      {/* Violations & Attendance Penalties */}
                                      <div className="space-y-1.5">
                                        <span className="text-[11px] font-bold text-rose-700 flex items-center gap-1">
                                          <MinusCircle className="w-3.5 h-3.5 text-rose-500" />
                                          Lỗi Vi Phạm & Trừ Điểm Chuyên Cần ({s.violations.length + (s.attendancePenalties?.length || 0)} lượt)
                                        </span>
                                        {s.violations.length === 0 && (!s.attendancePenalties || s.attendancePenalties.length === 0) ? (
                                          <p className="text-[11px] text-emerald-600 bg-emerald-50/60 p-2 rounded-lg border border-emerald-100 italic">
                                            ✓ Không ghi nhận lỗi vi phạm nào trong tuần.
                                          </p>
                                        ) : (
                                          <ul className="space-y-1">
                                            {s.violations.map((v) => (
                                              <li
                                                key={v.id}
                                                className="p-2 rounded-lg bg-rose-50/70 border border-rose-100 text-[11px] flex items-start justify-between gap-2"
                                              >
                                                <div>
                                                  <div className="font-bold text-rose-900">
                                                    {v.date}: {v.type}
                                                  </div>
                                                  <div className="text-slate-600 text-[10px]">
                                                    {v.content}
                                                  </div>
                                                </div>
                                                <span className="font-black text-rose-700 whitespace-nowrap">
                                                  -{v.pointsDeducted}đ
                                                </span>
                                              </li>
                                            ))}
                                            {s.attendancePenalties?.map((p, pIdx) => (
                                              <li
                                                key={pIdx}
                                                className="p-2 rounded-lg bg-rose-50/70 border border-rose-100 text-[11px] flex items-start justify-between gap-2"
                                              >
                                                <div>
                                                  <div className="font-bold text-rose-900">
                                                    {p.date}: {p.status}
                                                  </div>
                                                  <div className="text-slate-600 text-[10px]">
                                                    {p.reason}
                                                  </div>
                                                </div>
                                                <span className="font-black text-rose-700 whitespace-nowrap">
                                                  -{p.penalty}đ
                                                </span>
                                              </li>
                                            ))}
                                          </ul>
                                        )}
                                      </div>

                                      {/* Achievements & Bonuses */}
                                      <div className="space-y-1.5">
                                        <span className="text-[11px] font-bold text-emerald-700 flex items-center gap-1">
                                          <PlusCircle className="w-3.5 h-3.5 text-emerald-500" />
                                          Thành Tích & Khen Thưởng Cộng Điểm ({s.achievements.length} lượt)
                                        </span>
                                        {s.achievements.length === 0 ? (
                                          <p className="text-[11px] text-slate-500 bg-slate-50 p-2 rounded-lg border border-slate-100 italic">
                                            Không có ghi nhận khen thưởng đột xuất trong tuần.
                                          </p>
                                        ) : (
                                          <ul className="space-y-1">
                                            {s.achievements.map((a) => (
                                              <li
                                                key={a.id}
                                                className="p-2 rounded-lg bg-emerald-50/70 border border-emerald-100 text-[11px] flex items-start justify-between gap-2"
                                              >
                                                <div>
                                                  <div className="font-bold text-emerald-900">
                                                    {a.date}: {a.title}
                                                  </div>
                                                  <div className="text-slate-600 text-[10px]">
                                                    {a.description}
                                                  </div>
                                                </div>
                                                <span className="font-black text-emerald-700 whitespace-nowrap">
                                                  +{a.pointsBonus}đ
                                                </span>
                                              </li>
                                            ))}
                                          </ul>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* ======================================================== */}
            {/* SECTION: BẢNG THỐNG KÊ CHI TIẾT ĐI TRỄ & VẮNG HỌC TUẦN  */}
            {/* ======================================================== */}
            <div className="space-y-3 pt-2">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-5 h-5 text-rose-600 shrink-0" />
                    <h4 className="text-sm font-black text-slate-900 uppercase tracking-wide">
                      Bảng Thống Kê Chi Tiết Học Sinh Đi Trễ & Vắng Học ({activeReport.title})
                    </h4>
                    <span className="px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-rose-700 text-[10px] font-bold">
                      Báo Cáo BGH
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-medium">
                    Thống kê các trường hợp vắng học (có phép/không phép) và đi học muộn trong tuần kèm lý do và biện pháp xử lý của GVCN.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleExportWeekPDF()}
                    className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                    title="Xuất bảng này vào file PDF nộp BGH"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Xuất PDF BGH</span>
                  </button>
                  <button
                    onClick={() => handleExportWeekWord()}
                    className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs"
                    title="Xuất văn bản Word hoàn chỉnh cho BGH"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Xuất Word BGH</span>
                  </button>
                </div>
              </div>

              {activeWeekAttendanceBreakdown.length === 0 ? (
                <div className="p-6 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-center space-y-1">
                  <div className="inline-flex p-2 rounded-full bg-emerald-100 text-emerald-700 mb-1">
                    <CheckCircle className="w-5 h-5" />
                  </div>
                  <p className="font-bold text-emerald-900 text-xs">
                    100% Chuyên cần trong {activeReport.title}
                  </p>
                  <p className="text-[11px] text-emerald-700 font-medium">
                    Toàn bộ {students.length} học sinh đi học đầy đủ, đúng giờ, không có trường hợp trễ học hay vắng mặt nào.
                  </p>
                </div>
              ) : (
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                  <div className="overflow-x-auto max-h-96 overflow-y-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-100/90 text-slate-700 font-black uppercase text-[10px] tracking-wider sticky top-0 z-10 border-b border-slate-200 shadow-xs backdrop-blur-xs">
                        <tr>
                          <th className="py-3 px-3 text-center w-12">STT</th>
                          <th className="py-3 px-3">Ngày & Buổi</th>
                          <th className="py-3 px-3 text-center">Mã HS</th>
                          <th className="py-3 px-4">Họ và Tên</th>
                          <th className="py-3 px-3 text-center">Tổ</th>
                          <th className="py-3 px-3 text-center">Tình Trạng Nề Nếp</th>
                          <th className="py-3 px-4">Lý Do / Ghi Nhận</th>
                          <th className="py-3 px-3 text-center">Điểm Trừ</th>
                          <th className="py-3 px-4">Biện Pháp Xử Lý Của GVCN</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {activeWeekAttendanceBreakdown.map((item, idx) => {
                          const statusBadge =
                            item.status === 'unexcused' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full font-bold text-[10px] bg-rose-100 text-rose-800 border border-rose-200">
                                Vắng không phép
                              </span>
                            ) : item.status === 'late' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full font-bold text-[10px] bg-amber-100 text-amber-800 border border-amber-200">
                                Đi trễ{item.lateMinutes ? ` (${item.lateMinutes}p)` : ''}
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full font-bold text-[10px] bg-blue-100 text-blue-800 border border-blue-200">
                                Vắng có phép
                              </span>
                            );

                          return (
                            <tr key={item.id || idx} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-2.5 px-3 text-center font-bold text-slate-500">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                                <div>{item.date}</div>
                                <div className="text-[10px] text-slate-500">
                                  Buổi {item.session === 'afternoon' ? 'Chiều' : 'Sáng'}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono text-slate-600 font-semibold">
                                {item.studentCode}
                              </td>
                              <td className="py-2.5 px-4 font-bold text-slate-900">
                                {item.studentName}
                              </td>
                              <td className="py-2.5 px-3 text-center font-semibold text-slate-600">
                                {item.group}
                              </td>
                              <td className="py-2.5 px-3 text-center">
                                {statusBadge}
                              </td>
                              <td className="py-2.5 px-4 text-slate-700 font-medium">
                                {item.reason || 'Chưa cập nhật lý do'}
                              </td>
                              <td className="py-2.5 px-3 text-center font-black text-rose-600">
                                {item.penalty > 0 ? `-${item.penalty}đ` : '0đ'}
                              </td>
                              <td className="py-2.5 px-4 text-slate-600 font-medium text-[11px]">
                                {item.teacherNote}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>

            {/* Teacher Remarks & Assessment for Active Week */}
            <div className="p-4 rounded-2xl bg-white border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Edit3 className="w-4 h-4 text-blue-600" />
                  <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                    Nhận Xét & Đánh Giá Của GVCN ({classInfo.homeroomTeacher})
                  </h4>
                </div>

                {!editingFeedback ? (
                  <button
                    onClick={() => setEditingFeedback(true)}
                    className="px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Sửa nhận xét</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleSaveFeedback}
                      className="px-3 py-1 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Lưu nhận xét</span>
                    </button>
                    <button
                      onClick={() => setEditingFeedback(false)}
                      className="px-3 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 font-semibold text-xs transition-all cursor-pointer"
                    >
                      Hủy
                    </button>
                  </div>
                )}
              </div>

              {editingFeedback ? (
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="font-bold text-slate-700 block mb-1">
                      Đánh giá chung nề nếp tuần:
                    </label>
                    <textarea
                      value={feedbackText}
                      onChange={(e) => setFeedbackText(e.target.value)}
                      rows={2}
                      className="w-full p-2.5 rounded-xl border border-slate-300 text-slate-800 font-medium outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="font-bold text-emerald-700 block mb-1">
                        Ưu điểm / Khen ngợi:
                      </label>
                      <input
                        type="text"
                        value={strengthsText}
                        onChange={(e) => setStrengthsText(e.target.value)}
                        className="w-full p-2 rounded-xl border border-slate-300 text-slate-800 font-medium outline-none focus:border-blue-500"
                      />
                    </div>
                    <div>
                      <label className="font-bold text-rose-700 block mb-1">
                        Hạn chế / Tồn tại:
                      </label>
                      <input
                        type="text"
                        value={weaknessesText}
                        onChange={(e) => setWeaknessesText(e.target.value)}
                        className="w-full p-2 rounded-xl border border-slate-300 text-slate-800 font-medium outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="font-bold text-blue-700 block mb-1">
                      Phương hướng kế hoạch tuần tiếp theo:
                    </label>
                    <input
                      type="text"
                      value={nextWeekPlanText}
                      onChange={(e) => setNextWeekPlanText(e.target.value)}
                      className="w-full p-2 rounded-xl border border-slate-300 text-slate-800 font-medium outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-2 text-xs text-slate-700 font-medium">
                  <p className="bg-slate-50 p-3 rounded-xl border border-slate-200/70 italic leading-relaxed">
                    "{activeReport.teacherFeedback}"
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] pt-1">
                    <div className="p-2.5 rounded-xl bg-emerald-50/60 border border-emerald-200">
                      <strong className="text-emerald-800 block">Ưu điểm:</strong>
                      <span>{activeReport.strengths}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-50/60 border border-rose-200">
                      <strong className="text-rose-800 block">Hạn chế:</strong>
                      <span>{activeReport.weaknesses}</span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-blue-50/60 border border-blue-200">
                      <strong className="text-blue-800 block">Kế hoạch tuần tới:</strong>
                      <span>{activeReport.nextWeekPlan}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </section>
      )}

      {/* ======================================================== */}
      {/* 2. SECTION: BÁO CÁO THÁNG & GIAI ĐOẠN (TỪ TUẦN ... ĐẾN TUẦN) */}
      {/* ======================================================== */}
      {reportMode === 'monthly' && (
        <section className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-6 animate-fade-in">
          {/* Header of Monthly Section */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-100 text-indigo-900 text-xs font-black uppercase tracking-wider">
                  <BarChart3 className="w-3.5 h-3.5 text-indigo-700" />
                  Báo Cáo Tháng & Giai Đoạn Định Kỳ
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                  Học kỳ {activeMonthlyReport.semester}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                  {Math.abs(monthlyEndWeek - monthlyStartWeek) + 1} tuần học
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {activeMonthlyReport.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
                Lớp <strong className="text-slate-700">{classInfo.name}</strong> • GVCN:{' '}
                <strong className="text-slate-700">{classInfo.homeroomTeacher || 'Võ Văn Triết'}</strong> • Thời gian:{' '}
                <strong className="text-indigo-700">{activeMonthlyReport.dateRangeText}</strong>
              </p>
            </div>

            {/* Export Actions for Monthly Report */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleExportMonthlyWord}
                disabled={isExporting}
                className="px-4 py-2.5 rounded-2xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-xs active:scale-95"
                title="Tải văn bản Báo cáo Tháng Word (.docx) nộp Ban Giám Hiệu"
              >
                <FileText className="w-4 h-4 text-blue-600" />
                <span>Xuất Word BGH</span>
              </button>
              <button
                onClick={handleExportMonthlyExcel}
                disabled={isExporting}
                className="px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-sm shadow-emerald-600/20 active:scale-95"
                title="Tải bảng tính Excel (.xlsx) với 6 Sheet chi tiết"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Xuất Excel Báo Cáo Tháng</span>
              </button>
              <button
                onClick={handleExportMonthlyPDF}
                disabled={isExporting}
                className="px-4 py-2.5 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-sm active:scale-95"
                title="Tải file PDF (.pdf) chuẩn trang in A4 cho BGH phê duyệt"
              >
                <Download className="w-4 h-4 text-slate-300" />
                <span>Xuất PDF BGH</span>
              </button>
            </div>
          </div>

          {/* Cấu hình báo cáo tháng: Giáo viên chọn tháng và chọn từ tuần ... đến tuần ... (không mặc định sẵn) */}
          <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-50 text-indigo-700">
                  <Calendar className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-sm font-black text-slate-900 uppercase tracking-wide">
                    Cấu Hình Báo Cáo Tháng (Chọn Tháng & Số Tuần Tùy Ý)
                  </h4>
                  <p className="text-xs text-slate-500 font-medium">
                    Giáo viên toàn quyền chọn Tháng và khoảng tuần (Từ tuần ... đến tuần ...), ứng dụng không mặc định sẵn số tuần.
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-indigo-50 border border-indigo-200/80 text-indigo-900 text-xs font-black shadow-2xs self-start sm:self-auto">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>
                  Đang chọn: <strong>Tháng {selectedMonth}</strong> • <strong>Tuần {Math.min(monthlyStartWeek, monthlyEndWeek)} đến Tuần {Math.max(monthlyStartWeek, monthlyEndWeek)}</strong>
                </span>
              </div>
            </div>

            {/* Bước 1: Chọn Tháng */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white inline-flex items-center justify-center text-[10px] font-black">1</span>
                  Bước 1: Chọn Tháng Báo Cáo:
                </span>
                <span className="text-[11px] text-slate-500 font-medium hidden sm:inline">
                  (Bấm chọn tháng cần tổng kết thi đua nề nếp)
                </span>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
                {[
                  { month: 9, name: 'Tháng 9', semester: 'Học kỳ I' },
                  { month: 10, name: 'Tháng 10', semester: 'Học kỳ I' },
                  { month: 11, name: 'Tháng 11', semester: 'Học kỳ I' },
                  { month: 12, name: 'Tháng 12', semester: 'Học kỳ I' },
                  { month: 1, name: 'Tháng 1', semester: 'Học kỳ I' },
                  { month: 2, name: 'Tháng 2', semester: 'Học kỳ II' },
                  { month: 3, name: 'Tháng 3', semester: 'Học kỳ II' },
                  { month: 4, name: 'Tháng 4', semester: 'Học kỳ II' },
                  { month: 5, name: 'Tháng 5', semester: 'Học kỳ II' },
                ].map((m) => {
                  const isSelected = selectedMonth === m.month;
                  return (
                    <button
                      key={m.month}
                      type="button"
                      onClick={() => handleSelectMonth(m.month)}
                      className={`p-2.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center justify-center ${
                        isSelected
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm shadow-indigo-600/30 font-bold scale-[1.02]'
                          : 'bg-slate-50 hover:bg-indigo-50/60 border-slate-200 text-slate-700 hover:border-indigo-300'
                      }`}
                    >
                      <span className={`text-xs font-black ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                        {m.name}
                      </span>
                      <span
                        className={`text-[10px] mt-0.5 font-medium ${
                          isSelected ? 'text-indigo-100' : 'text-slate-500'
                        }`}
                      >
                        {m.semester}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bước 2: Chọn Từ tuần ... Đến tuần ... */}
            <div className="pt-3 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <span className="text-xs font-black text-slate-700 uppercase tracking-wider flex items-center gap-1.5 whitespace-nowrap">
                  <span className="w-5 h-5 rounded-full bg-indigo-600 text-white inline-flex items-center justify-center text-[10px] font-black">2</span>
                  Bước 2: Chọn khoảng tuần thi đua của tháng:
                </span>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-600 font-bold">Từ tuần:</span>
                    <select
                      value={monthlyStartWeek}
                      onChange={(e) => handleStartWeekChange(Number(e.target.value))}
                      className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold text-xs outline-none focus:border-indigo-500 shadow-2xs cursor-pointer hover:border-indigo-400"
                    >
                      {canonicalWeeks.map((w) => (
                        <option key={w.weekNumber} value={w.weekNumber}>
                          Tuần {w.weekNumber} (Từ {w.startDate.slice(8, 10)}/{w.startDate.slice(5, 7)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <span className="text-slate-400 font-black text-sm">→</span>

                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-slate-600 font-bold">Đến tuần:</span>
                    <select
                      value={monthlyEndWeek}
                      onChange={(e) => handleEndWeekChange(Number(e.target.value))}
                      className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold text-xs outline-none focus:border-indigo-500 shadow-2xs cursor-pointer hover:border-indigo-400"
                    >
                      {canonicalWeeks.map((w) => (
                        <option key={w.weekNumber} value={w.weekNumber}>
                          Tuần {w.weekNumber} (Đến {w.endDate.slice(8, 10)}/{w.endDate.slice(5, 7)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Thông tin số tuần và ngày chi tiết */}
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-indigo-50/80 border border-indigo-200/80 text-indigo-900 text-xs font-semibold self-start lg:self-auto">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                <span>
                  Thống kê dữ liệu thi đua trong <strong>{Math.abs(monthlyEndWeek - monthlyStartWeek) + 1} tuần</strong> ({activeMonthlyReport.dateRangeText})
                </span>
              </div>
            </div>
          </div>

          {/* 5 Comprehensive Metric Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
            {/* 1. Điểm TB Tháng */}
            <div className="p-4 rounded-2xl bg-linear-to-br from-indigo-500/10 via-blue-500/5 to-transparent border border-indigo-200 shadow-2xs">
              <div className="flex items-center justify-between text-indigo-700 mb-1">
                <span className="text-[11px] font-black uppercase tracking-wider">Điểm TB Tháng</span>
                <Trophy className="w-4 h-4" />
              </div>
              <div className="text-2xl font-black text-slate-900">
                {activeMonthlyReport.avgScore}
                <span className="text-xs font-bold text-slate-500 ml-1">/ 100đ</span>
              </div>
              <p className="text-[11px] text-slate-500 font-semibold mt-1">
                Sĩ số: {activeMonthlyReport.totalStudents} học sinh • Xếp loại: {activeMonthlyReport.avgScore >= 90 ? 'Tốt' : activeMonthlyReport.avgScore >= 80 ? 'Khá' : 'Đạt'}
              </p>
            </div>

            {/* 2. Tỷ lệ chuyên cần */}
            <div className="p-4 rounded-2xl bg-linear-to-br from-emerald-500/10 via-teal-500/5 to-transparent border border-emerald-200 shadow-2xs">
              <div className="flex items-center justify-between text-emerald-700 mb-1">
                <span className="text-[11px] font-black uppercase tracking-wider">Chuyên Cần</span>
                <CheckCircle2 className="w-4 h-4" />
              </div>
              <div className="text-2xl font-black text-emerald-950">
                {activeMonthlyReport.attendanceRate}%
              </div>
              <p className="text-[11px] text-slate-500 font-semibold mt-1">
                {activeMonthlyReport.lateCount} trễ • {activeMonthlyReport.totalAbsents} vắng ({activeMonthlyReport.excusedAbsents} phép)
              </p>
            </div>

            {/* 3. Vi phạm nề nếp */}
            <div className="p-4 rounded-2xl bg-linear-to-br from-rose-500/10 via-amber-500/5 to-transparent border border-rose-200 shadow-2xs">
              <div className="flex items-center justify-between text-rose-700 mb-1">
                <span className="text-[11px] font-black uppercase tracking-wider">Vi Phạm Nề Nếp</span>
                <AlertTriangle className="w-4 h-4" />
              </div>
              <div className="text-2xl font-black text-rose-700">
                {activeMonthlyReport.totalViolations}
                <span className="text-xs font-bold text-rose-600 ml-1">lượt</span>
              </div>
              <p className="text-[11px] text-rose-600 font-semibold mt-1">
                Tổng trừ: -{monthlyTotals.totalDeductions}đ theo QĐ 88
              </p>
            </div>

            {/* 4. Thành tích & Khen thưởng */}
            <div className="p-4 rounded-2xl bg-linear-to-br from-amber-500/10 via-yellow-500/5 to-transparent border border-amber-200 shadow-2xs">
              <div className="flex items-center justify-between text-amber-700 mb-1">
                <span className="text-[11px] font-black uppercase tracking-wider">Khen Thưởng</span>
                <Star className="w-4 h-4" />
              </div>
              <div className="text-2xl font-black text-amber-800">
                {activeMonthlyReport.totalAchievements}
                <span className="text-xs font-bold text-amber-700 ml-1">lượt</span>
              </div>
              <p className="text-[11px] text-amber-800 font-semibold mt-1">
                Tổng cộng: +{monthlyTotals.totalBonuses}đ hoa điểm 10
              </p>
            </div>

            {/* 5. Tiêu Biểu Tháng */}
            <div className="p-4 rounded-2xl bg-linear-to-br from-purple-500/10 via-pink-500/5 to-transparent border border-purple-200 shadow-2xs col-span-2 lg:col-span-1">
              <div className="flex items-center justify-between text-purple-700 mb-1">
                <span className="text-[11px] font-black uppercase tracking-wider">Tiêu Biểu Tháng</span>
                <Award className="w-4 h-4" />
              </div>
              <div className="text-sm font-black text-slate-900 truncate" title={activeMonthlyReport.topStudentName}>
                Top 1: {activeMonthlyReport.topStudentName}
              </div>
              <p className="text-[11px] text-purple-800 font-semibold mt-1">
                {activeMonthlyReport.topStudentScore}đ • Dẫn đầu: <strong>{activeMonthlyReport.leadingGroup}</strong>
              </p>
            </div>
          </div>

          {/* Sub-Tabs: Bảng Điểm Học Sinh | Xếp Hạng 4 Tổ | Đi Trễ & Vắng | Vi Phạm & Khen Thưởng */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-2">
              <button
                onClick={() => setMonthlyDetailTab('students')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
                  monthlyDetailTab === 'students'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Bảng Điểm Nề Nếp Toàn Bộ {activeMonthlyReport.totalStudents} Học Sinh</span>
              </button>

              <button
                onClick={() => setMonthlyDetailTab('groups')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
                  monthlyDetailTab === 'groups'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>Xếp Hạng 4 Tổ Thi Đua Tháng</span>
              </button>

              <button
                onClick={() => setMonthlyDetailTab('attendance')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
                  monthlyDetailTab === 'attendance'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Thống Kê Đi Muộn & Vắng Học ({activeMonthlyReport.attendanceDetails.length})</span>
              </button>

              <button
                onClick={() => setMonthlyDetailTab('events')}
                className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-2 ${
                  monthlyDetailTab === 'events'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>
                  Nhật Ký Vi Phạm ({activeMonthlyReport.violations.length}) & Khen Thưởng ({activeMonthlyReport.achievements.length})
                </span>
              </button>
            </div>

            {/* TAB 1: BẢNG ĐIỂM NỀ NẾP TOÀN BỘ HỌC SINH */}
            {monthlyDetailTab === 'students' && (
              <div className="space-y-3">
                {/* Search & Filters */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-1">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Tìm kiếm theo họ tên hoặc mã học sinh..."
                        value={monthlyStudentSearch}
                        onChange={(e) => setMonthlyStudentSearch(e.target.value)}
                        className="w-full pl-9 pr-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-medium outline-none focus:border-indigo-500"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={monthlyGroupFilter}
                        onChange={(e) => setMonthlyGroupFilter(e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        <option value="all">Tất cả các tổ (4 Tổ)</option>
                        <option value="Tổ 1">Tổ 1</option>
                        <option value="Tổ 2">Tổ 2</option>
                        <option value="Tổ 3">Tổ 3</option>
                        <option value="Tổ 4">Tổ 4</option>
                      </select>

                      <select
                        value={monthlyRatingFilter}
                        onChange={(e) => setMonthlyRatingFilter(e.target.value)}
                        className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        <option value="all">Tất cả xếp loại</option>
                        <option value="Tốt">Xếp loại Tốt (≥ 80đ)</option>
                        <option value="Khá">Xếp loại Khá (65 - 79đ)</option>
                        <option value="Đạt">Xếp loại Đạt (50 - 64đ)</option>
                        <option value="Chưa đạt">Cần rèn luyện (&lt; 50đ)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-200">
                    {/* Sort Switcher */}
                    <div className="inline-flex items-center p-1 bg-white rounded-xl border border-slate-200 shadow-2xs">
                      <button
                        type="button"
                        onClick={() => setMonthlySortMode('roster')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          monthlySortMode === 'roster'
                            ? 'bg-indigo-600 text-white shadow-xs font-black'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                        }`}
                        title="Hiển thị theo số thứ tự danh sách lớp chuẩn (Mẫu báo cáo BGH)"
                      >
                        STT Lớp (1-45)
                      </button>
                      <button
                        type="button"
                        onClick={() => setMonthlySortMode('score')}
                        className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          monthlySortMode === 'score'
                            ? 'bg-indigo-600 text-white shadow-xs font-black'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                        }`}
                        title="Sắp xếp theo thứ hạng điểm thi đua từ cao xuống thấp"
                      >
                        Xếp Hạng Điểm
                      </button>
                    </div>

                    <span className="text-[11px] text-slate-500 font-bold px-2 py-1 rounded-lg bg-slate-100">
                      {monthlyRosterList.length} / {students.length} HS
                    </span>
                  </div>
                </div>

                {/* Quick Monthly Stats Summary Bar */}
                <div className="flex flex-wrap items-center gap-2 px-3 py-2 bg-indigo-50/60 rounded-xl border border-indigo-100 text-xs text-slate-700">
                  <span className="font-bold text-indigo-900 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                    Tổng kết {monthlyHeaderBanner}:
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white border border-slate-200 font-semibold text-slate-700">
                    Điểm ban đầu: <strong className="text-slate-900">100đ</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100/80 border border-emerald-300 font-semibold text-emerald-900">
                    Tổng điểm thưởng: <strong className="font-black text-emerald-700">+{monthlyTotals.totalBonuses}đ</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100/80 border border-rose-300 font-semibold text-rose-900">
                    Tổng điểm trừ: <strong className="font-black text-rose-700">-{monthlyTotals.totalDeductions}đ</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-100/80 border border-blue-300 font-semibold text-blue-900">
                    Học sinh giữ 100đ: <strong className="font-black text-blue-800">{monthlyTotals.perfectCount} HS</strong>
                  </span>
                </div>

                {/* Table matching the official monthly format */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                  <div className="overflow-x-auto max-h-130 overflow-y-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="sticky top-0 z-10 shadow-xs backdrop-blur-xs">
                        {/* Row 1: Header with Month/Weeks Banner spanning over score columns */}
                        <tr>
                          <th
                            rowSpan={2}
                            className="py-3 px-3 text-center w-12 bg-slate-100 text-slate-700 font-black uppercase text-[10px] tracking-wider border-b border-r border-slate-200"
                          >
                            STT
                          </th>
                          <th
                            rowSpan={2}
                            className="py-3 px-4 text-left min-w-[170px] bg-slate-100 text-slate-700 font-black uppercase text-[10px] tracking-wider border-b border-r border-slate-200"
                          >
                            Họ và tên
                          </th>
                          <th
                            rowSpan={2}
                            className="py-3 px-3 text-center w-24 bg-slate-100 text-slate-700 font-black uppercase text-[10px] tracking-wider border-b border-r border-slate-200"
                          >
                            Ngày sinh
                          </th>
                          <th
                            rowSpan={2}
                            className="py-3 px-3 text-center w-16 bg-slate-100 text-slate-700 font-black uppercase text-[10px] tracking-wider border-b border-r border-slate-200"
                          >
                            Giới tính
                          </th>
                          <th
                            colSpan={5}
                            className="py-2.5 px-3 text-center bg-linear-to-r from-indigo-700 via-indigo-600 to-blue-700 text-white font-black text-xs uppercase tracking-wider border-b border-indigo-500 shadow-inner"
                          >
                            <div className="flex items-center justify-center gap-2">
                              <Calendar className="w-4 h-4 text-indigo-200" />
                              <span>{monthlyHeaderBanner}</span>
                            </div>
                          </th>
                          <th
                            rowSpan={2}
                            className="py-3 px-3 text-center w-20 bg-slate-100 text-slate-700 font-black uppercase text-[10px] tracking-wider border-b border-slate-200"
                          >
                            Chi tiết
                          </th>
                        </tr>

                        {/* Row 2: Score sub-headers */}
                        <tr>
                          <th className="py-2.5 px-3 text-center bg-slate-50 text-slate-600 font-bold text-[10px] uppercase border-b border-r border-slate-200 whitespace-nowrap">
                            Điểm ban đầu
                          </th>
                          <th className="py-2.5 px-3 text-center bg-emerald-50/90 text-emerald-800 font-black text-[10px] uppercase border-b border-r border-emerald-200 whitespace-nowrap">
                            Tổng điểm thưởng và điểm phục hồi
                          </th>
                          <th className="py-2.5 px-3 text-center bg-rose-50/90 text-rose-800 font-black text-[10px] uppercase border-b border-r border-rose-200 whitespace-nowrap">
                            Tổng điểm trừ
                          </th>
                          <th className="py-2.5 px-3 text-center bg-indigo-50/90 text-indigo-900 font-black text-[10px] uppercase border-b border-r border-indigo-200 whitespace-nowrap">
                            Điểm còn lại
                          </th>
                          <th className="py-2.5 px-3 text-center bg-slate-50 text-slate-700 font-bold text-[10px] uppercase border-b border-r border-slate-200 whitespace-nowrap">
                            Xếp loại tháng
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y divide-slate-100">
                        {monthlyRosterList.map((s, idx) => {
                          const isExpanded = monthlyExpandedStudentId === s.studentId;
                          const hasDetails =
                            (s.violations && s.violations.length > 0) ||
                            (s.achievements && s.achievements.length > 0) ||
                            (s.attendancePenalties && s.attendancePenalties.length > 0);

                          const scoreBadgeClass =
                            s.weeklyScore >= 90
                              ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                              : s.weeklyScore >= 70
                              ? 'text-blue-700 bg-blue-50 border-blue-200'
                              : s.weeklyScore >= 50
                              ? 'text-amber-700 bg-amber-50 border-amber-200'
                              : 'text-rose-700 bg-rose-50 border-rose-200';

                          const ratingBadge =
                            s.rating === 'Tốt' ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200 shadow-2xs">
                                Tốt
                              </span>
                            ) : s.rating === 'Khá' ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black bg-blue-100 text-blue-800 border border-blue-200 shadow-2xs">
                                Khá
                              </span>
                            ) : s.rating === 'Đạt' ? (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-200 shadow-2xs">
                                Đạt
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-200 shadow-2xs">
                                Chưa đạt
                              </span>
                            );

                          const groupColor = getGroupColorStyle(s.group);
                          const rankStyle = getStudentRankColorStyle(s.rank);

                          return (
                            <React.Fragment key={s.studentId || idx}>
                              <tr
                                onClick={() =>
                                  hasDetails
                                    ? setMonthlyExpandedStudentId(isExpanded ? null : s.studentId)
                                    : null
                                }
                                className={`transition-colors cursor-pointer ${
                                  isExpanded ? 'bg-indigo-50/70' : groupColor.rowBgClass
                                }`}
                              >
                                {/* STT */}
                                <td className="py-2.5 px-3 text-center font-bold border-r border-slate-100">
                                  <span className={`inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-full text-xs ${rankStyle.badgeClass}`}>
                                    {monthlySortMode === 'score' ? s.rank : s.rosterIndex}
                                  </span>
                                </td>

                                {/* Họ và tên */}
                                <td className={`py-2.5 px-4 border-r border-slate-100 ${rankStyle.rowTintClass}`}>
                                  <div className="flex items-center gap-1.5">
                                    <span className={rankStyle.nameTextClass}>{s.fullName}</span>
                                    {s.rank === 1 && <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />}
                                  </div>
                                  <div className="text-[10px] text-slate-500 font-mono font-medium flex items-center gap-1.5 mt-0.5">
                                    <span>{s.studentCode}</span>
                                    <span>•</span>
                                    <span className={`px-1.5 py-0.2 rounded-full text-[10px] ${groupColor.badgeClass}`}>{s.group}</span>
                                  </div>
                                </td>

                                {/* Ngày sinh */}
                                <td className="py-2.5 px-3 text-center text-slate-600 font-mono text-[11px] border-r border-slate-100 whitespace-nowrap">
                                  {formatDob(s.dob)}
                                </td>

                                {/* Giới tính */}
                                <td className="py-2.5 px-3 text-center text-slate-600 font-medium border-r border-slate-100">
                                  {s.gender}
                                </td>

                                {/* Điểm ban đầu */}
                                <td className="py-2.5 px-3 text-center font-semibold text-slate-500 border-r border-slate-100">
                                  {s.baseScore}
                                </td>

                                {/* Tổng điểm thưởng và điểm phục hồi */}
                                <td className="py-2.5 px-3 text-center font-black border-r border-slate-100">
                                  {s.bonuses > 0 ? (
                                    <span className="inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-300 text-xs">
                                      +{s.bonuses}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md font-bold text-xs text-slate-700 bg-slate-100 border border-slate-200">
                                      0
                                    </span>
                                  )}
                                </td>

                                {/* Tổng điểm trừ */}
                                <td className="py-2.5 px-3 text-center font-black border-r border-slate-100">
                                  {s.deductions > 0 ? (
                                    <span className="inline-flex items-center gap-0.5 px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-300 text-xs">
                                      -{s.deductions}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md font-bold text-xs text-slate-700 bg-slate-100 border border-slate-200">
                                      0
                                    </span>
                                  )}
                                </td>

                                {/* Điểm còn lại */}
                                <td className="py-2.5 px-3 text-center font-black border-r border-slate-100">
                                  <span
                                    className={`inline-block px-2.5 py-1 rounded-xl text-xs border ${scoreBadgeClass}`}
                                  >
                                    {s.weeklyScore} đ
                                  </span>
                                </td>

                                {/* Xếp loại tháng */}
                                <td className="py-2.5 px-3 text-center border-r border-slate-100">
                                  {ratingBadge}
                                </td>

                                {/* Chi tiết */}
                                <td className="py-2.5 px-3 text-center">
                                  {hasDetails ? (
                                    <button
                                      type="button"
                                      className="p-1.5 rounded-lg hover:bg-slate-200/80 text-slate-500 transition-colors inline-flex items-center gap-1 text-[11px] font-semibold"
                                    >
                                      <span>{isExpanded ? 'Đóng' : 'Xem'}</span>
                                      {isExpanded ? (
                                        <ChevronUp className="w-3.5 h-3.5 text-indigo-600" />
                                      ) : (
                                        <ChevronDown className="w-3.5 h-3.5" />
                                      )}
                                    </button>
                                  ) : (
                                    <span className="text-slate-300 text-[11px]">-</span>
                                  )}
                                </td>
                              </tr>

                              {/* Expanded Row Breakdown */}
                              {isExpanded && (
                                <tr className="bg-indigo-50/40 border-b border-indigo-100">
                                  <td colSpan={10} className="p-4 space-y-3">
                                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-indigo-100 pb-2">
                                      <div className="flex items-center gap-2 text-indigo-900 font-bold text-xs uppercase tracking-wide">
                                        <FileCheck2 className="w-4 h-4 text-indigo-600" />
                                        <span>
                                          Chi tiết rèn luyện của {s.fullName} ({s.studentCode} • {s.group}) trong {activeMonthlyReport.title}
                                        </span>
                                      </div>
                                      <div className="text-[11px] font-medium text-slate-600 bg-white px-2.5 py-1 rounded-lg border border-indigo-200">
                                        Công thức: 100đ (Ban đầu) - <span className="text-rose-700 font-bold">{s.deductions}đ (Trừ)</span> + <span className="text-emerald-700 font-bold">{s.bonuses}đ (Thưởng)</span> = <strong className="text-indigo-900 font-black">{s.weeklyScore}đ (Còn lại)</strong>
                                      </div>
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                                      {/* Violations */}
                                      <div className="p-3 rounded-xl bg-white border border-rose-200 space-y-2 shadow-2xs">
                                        <div className="flex items-center justify-between text-rose-800 font-bold">
                                          <span>Lỗi Vi Phạm Nề Nếp ({s.violations?.length || 0})</span>
                                          <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                                        </div>
                                        {(!s.violations || s.violations.length === 0) ? (
                                          <p className="text-slate-400 italic text-[11px]">Không ghi nhận lỗi vi phạm</p>
                                        ) : (
                                          <ul className="space-y-1.5">
                                            {s.violations.map((v, i) => (
                                              <li key={i} className="text-slate-700 bg-rose-50/60 p-2 rounded-lg border border-rose-100 text-[11px]">
                                                <div className="font-bold text-rose-900 flex justify-between">
                                                  <span>{v.type}</span>
                                                  <span className="text-rose-600 font-black">-{v.pointsDeducted}đ</span>
                                                </div>
                                                <div className="text-[10px] text-slate-500 mt-0.5">
                                                  {v.date}: {v.content}
                                                </div>
                                              </li>
                                            ))}
                                          </ul>
                                        )}
                                      </div>

                                      {/* Attendance penalties */}
                                      <div className="p-3 rounded-xl bg-white border border-amber-200 space-y-2 shadow-2xs">
                                        <div className="flex items-center justify-between text-amber-800 font-bold">
                                          <span>Chuyên Cần Đi Trễ/Vắng ({s.attendancePenalties?.length || 0})</span>
                                          <Calendar className="w-3.5 h-3.5 text-amber-600" />
                                        </div>
                                        {(!s.attendancePenalties || s.attendancePenalties.length === 0) ? (
                                          <p className="text-slate-400 italic text-[11px]">Đủ 100% chuyên cần</p>
                                        ) : (
                                          <ul className="space-y-1.5">
                                            {s.attendancePenalties.map((p, i) => (
                                              <li key={i} className="text-slate-700 bg-amber-50/60 p-2 rounded-lg border border-amber-100 text-[11px]">
                                                <div className="font-bold text-amber-900 flex justify-between">
                                                  <span>{p.status}</span>
                                                  <span className="text-amber-700 font-black">-{p.penalty}đ</span>
                                                </div>
                                                <div className="text-[10px] text-slate-500 mt-0.5">
                                                  {p.date}: {p.reason || 'Theo quy chế QĐ 88'}
                                                </div>
                                              </li>
                                            ))}
                                          </ul>
                                        )}
                                      </div>

                                      {/* Achievements & Bonuses */}
                                      <div className="p-3 rounded-xl bg-white border border-emerald-200 space-y-2 shadow-2xs">
                                        <div className="flex items-center justify-between text-emerald-800 font-bold">
                                          <span>Khen Thưởng & Hoa Điểm 10 ({s.achievements?.length || 0})</span>
                                          <Star className="w-3.5 h-3.5 text-emerald-600" />
                                        </div>
                                        {(!s.achievements || s.achievements.length === 0) ? (
                                          <p className="text-slate-400 italic text-[11px]">Không có khen thưởng đột xuất</p>
                                        ) : (
                                          <ul className="space-y-1.5">
                                            {s.achievements.map((a, i) => (
                                              <li key={i} className="text-slate-700 bg-emerald-50/60 p-2 rounded-lg border border-emerald-100 text-[11px]">
                                                <div className="font-bold text-emerald-900 flex justify-between">
                                                  <span>{a.title}</span>
                                                  <span className="text-emerald-700 font-black">+{a.pointsBonus}đ</span>
                                                </div>
                                                <div className="text-[10px] text-slate-500 mt-0.5">
                                                  {a.date}: {a.description}
                                                </div>
                                              </li>
                                            ))}
                                          </ul>
                                        )}
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: XẾP HẠNG 4 TỔ THI ĐUA */}
            {monthlyDetailTab === 'groups' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {activeMonthlyReport.groupScores.map((g) => {
                    const isFirst = g.rank === 1;
                    const groupColor = getGroupColorStyle(g.group);
                    const rankStyle = getStudentRankColorStyle(g.rank);
                    return (
                      <div
                        key={g.group}
                        className={`p-5 rounded-2xl border transition-all ${groupColor.cardClass} ${
                          isFirst ? 'ring-2 ring-amber-400/50 shadow-sm' : 'shadow-2xs'
                        }`}
                      >
                        <div className="flex items-center justify-between mb-3">
                          <span
                            className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-xs ${rankStyle.badgeClass}`}
                          >
                            #{g.rank}
                          </span>
                          <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${rankStyle.badgeClass}`}>
                            {isFirst ? '🏆 Dẫn đầu tháng' : `Hạng ${g.rank}`}
                          </span>
                        </div>

                        <h4 className={`text-lg font-black ${groupColor.titleClass}`}>{g.group}</h4>
                        <div className={`text-2xl font-black my-2 ${groupColor.titleClass}`}>
                          {g.score}
                          <span className="text-xs font-bold text-slate-600 ml-1">điểm TB</span>
                        </div>

                        <div className="pt-3 border-t border-slate-200/70 space-y-1 text-xs text-slate-700 font-medium">
                          <div className="flex justify-between">
                            <span>Lượt vi phạm:</span>
                            <strong className="text-rose-600">{g.violationsCount} lượt</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>Lượt khen thưởng:</span>
                            <strong className="text-emerald-700">{g.achievementsCount} lượt</strong>
                          </div>
                          <div className="flex justify-between pt-1">
                            <span>Xếp loại thi đua:</span>
                            <strong className="text-slate-900 font-bold">
                              {g.rank === 1 ? 'Xuất sắc' : g.rank === 2 ? 'Tốt' : g.rank === 3 ? 'Khá' : 'Cần cố gắng'}
                            </strong>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: THỐNG KÊ ĐI TRỄ & VẮNG HỌC */}
            {monthlyDetailTab === 'attendance' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-rose-600" />
                      Chi Tiết Các Trường Hợp Đi Trễ & Vắng Học Trong {activeMonthlyReport.title}
                    </h4>
                    <p className="text-[11px] text-slate-500 font-medium">
                      Tổng số: {activeMonthlyReport.attendanceDetails.length} trường hợp được ghi nhận vào sổ thi đua
                    </p>
                  </div>
                </div>

                {activeMonthlyReport.attendanceDetails.length === 0 ? (
                  <div className="p-8 rounded-2xl bg-emerald-50 border border-emerald-200 text-center space-y-1">
                    <CheckCircle className="w-7 h-7 text-emerald-600 mx-auto mb-1" />
                    <p className="font-bold text-emerald-900 text-sm">
                      100% Chuyên cần trong toàn bộ {activeMonthlyReport.title}
                    </p>
                    <p className="text-xs text-emerald-700">
                      Toàn thể {classInfo.name} đi học đầy đủ và đúng giờ, không có học sinh trễ hay vắng.
                    </p>
                  </div>
                ) : (
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                    <div className="overflow-x-auto max-h-96 overflow-y-auto">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-slate-100 text-slate-700 font-black uppercase text-[10px] tracking-wider sticky top-0 z-10 border-b border-slate-200">
                          <tr>
                            <th className="py-3 px-3 text-center w-12">STT</th>
                            <th className="py-3 px-3">Ngày & Buổi</th>
                            <th className="py-3 px-3 text-center">Mã HS</th>
                            <th className="py-3 px-4">Họ và Tên</th>
                            <th className="py-3 px-3 text-center">Tổ</th>
                            <th className="py-3 px-3 text-center">Tình Trạng</th>
                            <th className="py-3 px-4">Lý Do / Ghi Nhận</th>
                            <th className="py-3 px-3 text-center">Điểm Trừ</th>
                            <th className="py-3 px-4">Biện Pháp Xử Lý Của GVCN</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {activeMonthlyReport.attendanceDetails.map((item, idx) => (
                            <tr key={idx} className="hover:bg-slate-50 transition-colors">
                              <td className="py-2.5 px-3 text-center font-bold text-slate-500">{idx + 1}</td>
                              <td className="py-2.5 px-3 font-semibold text-slate-800 whitespace-nowrap">
                                <div>{item.date}</div>
                                <div className="text-[10px] text-slate-500">
                                  {item.session === 'afternoon' ? 'Buổi Chiều' : 'Buổi Sáng'}
                                </div>
                              </td>
                              <td className="py-2.5 px-3 text-center font-mono text-slate-600 font-semibold">
                                {item.studentCode}
                              </td>
                              <td className="py-2.5 px-4 font-bold text-slate-900">{item.studentName}</td>
                              <td className="py-2.5 px-3 text-center font-semibold text-slate-600">{item.group}</td>
                              <td className="py-2.5 px-3 text-center">
                                {item.status === 'unexcused' ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                    Vắng không phép
                                  </span>
                                ) : item.status === 'late' ? (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                    Đi trễ{item.lateMinutes ? ` (${item.lateMinutes}p)` : ''}
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200">
                                    Vắng có phép
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-4 text-slate-700 font-medium">{item.reason || 'Chưa cập nhật lý do'}</td>
                              <td className="py-2.5 px-3 text-center font-black text-rose-600">
                                {item.penalty > 0 ? `-${item.penalty}đ` : '0đ'}
                              </td>
                              <td className="py-2.5 px-4 text-slate-600 font-medium text-[11px]">
                                {item.status === 'unexcused'
                                  ? 'Liên hệ phụ huynh, nhắc nhở trước lớp'
                                  : item.status === 'late'
                                  ? 'Nhắc nhở nề nếp đầu giờ, trừ điểm tổ'
                                  : 'Đã nhận đơn xin phép phụ huynh'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: NHẬT KÝ VI PHẠM & KHEN THƯỞNG */}
            {monthlyDetailTab === 'events' && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* Violations Column */}
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2 text-rose-800 font-bold text-xs uppercase tracking-wider">
                      <AlertTriangle className="w-4 h-4 text-rose-600" />
                      <span>Danh Sách Vi Phạm Nề Nếp ({activeMonthlyReport.violations.length})</span>
                    </div>
                  </div>

                  {activeMonthlyReport.violations.length === 0 ? (
                    <p className="text-xs text-slate-400 italic text-center py-6">
                      Không có vi phạm nào trong giai đoạn này.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                      {activeMonthlyReport.violations.map((v) => (
                        <div key={v.id} className="p-2.5 rounded-xl bg-rose-50/50 border border-rose-100 text-xs">
                          <div className="flex items-center justify-between font-bold text-slate-900">
                            <span>{v.studentName} ({v.group})</span>
                            <span className="text-rose-600 font-black">-{v.pointsDeducted}đ</span>
                          </div>
                          <div className="text-[11px] text-rose-800 font-semibold mt-0.5">
                            {v.type}: {v.content}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-1 flex justify-between">
                            <span>Ngày: {v.date}</span>
                            <span>Báo cáo: {v.reportedBy}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Achievements Column */}
                <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2 text-emerald-800 font-bold text-xs uppercase tracking-wider">
                      <Star className="w-4 h-4 text-emerald-600" />
                      <span>Danh Sách Khen Thưởng & Hoa Điểm 10 ({activeMonthlyReport.achievements.length})</span>
                    </div>
                  </div>

                  {activeMonthlyReport.achievements.length === 0 ? (
                    <p className="text-xs text-slate-400 italic text-center py-6">
                      Không có khen thưởng đột xuất trong giai đoạn này.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                      {activeMonthlyReport.achievements.map((a) => (
                        <div key={a.id} className="p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-100 text-xs">
                          <div className="flex items-center justify-between font-bold text-slate-900">
                            <span>{a.studentName} ({a.group})</span>
                            <span className="text-emerald-600 font-black">+{a.pointsBonus}đ</span>
                          </div>
                          <div className="text-[11px] text-emerald-800 font-semibold mt-0.5">
                            {a.title}: {a.description}
                          </div>
                          <div className="text-[10px] text-slate-400 mt-1 flex justify-between">
                            <span>Ngày: {a.date}</span>
                            <span>Người ghi nhận: {a.reportedBy}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Teacher Remarks & Assessment for Monthly Report */}
          <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-indigo-600" />
                <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                  Nhận Xét & Phương Hướng Của GVCN (Thầy {classInfo.homeroomTeacher || 'Võ Văn Triết'})
                </h4>
              </div>

              {!editingMonthlyFeedback ? (
                <button
                  onClick={() => setEditingMonthlyFeedback(true)}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer border border-slate-300 shadow-2xs"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Sửa nhận xét tháng</span>
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    onClick={handleSaveMonthlyFeedback}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer shadow-xs"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Lưu nhận xét tháng</span>
                  </button>
                  <button
                    onClick={() => setEditingMonthlyFeedback(false)}
                    className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-600 font-semibold text-xs transition-all cursor-pointer border border-slate-300"
                  >
                    Hủy
                  </button>
                </div>
              )}
            </div>

            {editingMonthlyFeedback ? (
              <div className="space-y-3 text-xs">
                <div>
                  <label className="font-bold text-slate-700 block mb-1">
                    1. Đánh giá chung kết quả rèn luyện tháng:
                  </label>
                  <textarea
                    value={monthlyFeedbackText}
                    onChange={(e) => setMonthlyFeedbackText(e.target.value)}
                    rows={2}
                    className="w-full p-2.5 rounded-xl bg-white border border-slate-300 text-slate-800 font-medium outline-none focus:border-indigo-500 shadow-2xs"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="font-bold text-emerald-700 block mb-1">
                      2. Ưu điểm nổi bật:
                    </label>
                    <input
                      type="text"
                      value={monthlyStrengthsText}
                      onChange={(e) => setMonthlyStrengthsText(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-white border border-slate-300 text-slate-800 font-medium outline-none focus:border-indigo-500 shadow-2xs"
                    />
                  </div>
                  <div>
                    <label className="font-bold text-rose-700 block mb-1">
                      3. Tồn tại, hạn chế:
                    </label>
                    <input
                      type="text"
                      value={monthlyWeaknessesText}
                      onChange={(e) => setMonthlyWeaknessesText(e.target.value)}
                      className="w-full p-2.5 rounded-xl bg-white border border-slate-300 text-slate-800 font-medium outline-none focus:border-indigo-500 shadow-2xs"
                    />
                  </div>
                </div>

                <div>
                  <label className="font-bold text-indigo-700 block mb-1">
                    4. Kế hoạch nề nếp tháng tiếp theo:
                  </label>
                  <input
                    type="text"
                    value={monthlyNextPlanText}
                    onChange={(e) => setMonthlyNextPlanText(e.target.value)}
                    className="w-full p-2.5 rounded-xl bg-white border border-slate-300 text-slate-800 font-medium outline-none focus:border-indigo-500 shadow-2xs"
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-xs text-slate-700 font-medium">
                <p className="bg-white p-3 rounded-xl border border-slate-200 italic leading-relaxed shadow-2xs">
                  "{activeMonthlyReport.teacherFeedback}"
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] pt-1">
                  <div className="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                    <strong className="text-emerald-800 block">Ưu điểm:</strong>
                    <span>{activeMonthlyReport.strengths}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200">
                    <strong className="text-rose-800 block">Hạn chế:</strong>
                    <span>{activeMonthlyReport.weaknesses}</span>
                  </div>
                  <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200">
                    <strong className="text-indigo-800 block">Kế hoạch tháng tới:</strong>
                    <span>{activeMonthlyReport.nextMonthPlan}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ======================================================== */}
      {/* 3. SECTION: ĐÁNH GIÁ HỌC KỲ (ĐIỀU 9 QUYẾT ĐỊNH 88)         */}
      {/* ======================================================== */}
      {reportMode === 'semester' && (
        <section className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-6 animate-fade-in">
          {/* Header */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-100 text-purple-900 text-xs font-black uppercase tracking-wider">
                  <Award className="w-3.5 h-3.5 text-purple-700" />
                  Điều 9: Đánh Giá Kết Quả Rèn Luyện Học Kỳ
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold">
                  {selectedSemester === 1 ? 'HKI: 4 Tháng (Tháng 9 đến Tháng 12)' : 'HKII: 5 Tháng (Tháng 1 đến Tháng 5)'}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold">
                  Quỹ điểm 100đ/tháng
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {activeSemesterReport.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
                Lớp <strong className="text-slate-700">{classInfo.name}</strong> • GVCN:{' '}
                <strong className="text-slate-700">{classInfo.homeroomTeacher || 'Võ Văn Triết'}</strong> • Sĩ số: <strong>{activeSemesterReport.totalStudents} học sinh</strong> • Phạm vi: <strong className="text-purple-700">{activeSemesterReport.monthsText}</strong>
              </p>
            </div>

            {/* Quick Export Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleExportSemesterExcel}
                disabled={isExporting}
                className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-sm shadow-emerald-600/20 active:scale-95"
                title="Tải bảng tính Excel đánh giá học kỳ theo Điều 9 QĐ 88"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Xuất Excel Học Kỳ {selectedSemester}</span>
              </button>
            </div>
          </div>

          {/* Selector for Semester 1 or 2 */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-black text-slate-700 uppercase tracking-wide">
                Chọn Học Kỳ Đánh Giá:
              </span>
              <div className="inline-flex p-1 bg-white rounded-xl border border-slate-300">
                <button
                  type="button"
                  onClick={() => setSelectedSemester(1)}
                  className={`px-4 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                    selectedSemester === 1
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Học kỳ I (4 tháng: T9 - T12)
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedSemester(2)}
                  className={`px-4 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                    selectedSemester === 2
                      ? 'bg-purple-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Học kỳ II (5 tháng: T1 - T5)
                </button>
              </div>
            </div>

            <div className="text-xs text-purple-900 font-bold bg-purple-50 px-3 py-1.5 rounded-xl border border-purple-200">
              📌 {selectedSemester === 1 ? 'HKI gồm 4 tháng: Tháng 9, 10, 11, 12' : 'HKII gồm 5 tháng: Tháng 1, 2, 3, 4, 5'} (QĐ 88 Điều 9)
            </div>
          </div>

          {/* Legal Criterion Box for Điều 9 */}
          <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950 space-y-2">
            <div className="flex items-center gap-2 font-black text-amber-900 uppercase">
              <Scale className="w-4 h-4 text-amber-700" />
              <span>Tiêu Chuẩn Xét Đánh Giá Học Kỳ (Căn cứ Điểm Trung Bình Cộng Các Tháng)</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="bg-white/90 p-3 rounded-xl border border-amber-200 shadow-2xs">
                <div className="font-black text-emerald-700 flex items-center justify-between">
                  <span>Loại TỐT</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-black">90 – 100đ</span>
                </div>
                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                  Điểm tổng trung bình từ 90 – 100 điểm, không có vi phạm các quy định được nêu tại Điều 2.
                </p>
              </div>

              <div className="bg-white/90 p-3 rounded-xl border border-amber-200 shadow-2xs">
                <div className="font-black text-blue-700 flex items-center justify-between">
                  <span>Loại KHÁ</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 font-black">70 – 89đ</span>
                </div>
                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                  Điểm tổng trung bình từ 70 – 89 điểm, không có vi phạm xác lập thành biên bản xử lý kỷ luật có mức thấp hơn.
                </p>
              </div>

              <div className="bg-white/90 p-3 rounded-xl border border-amber-200 shadow-2xs">
                <div className="font-black text-amber-700 flex items-center justify-between">
                  <span>Loại ĐẠT</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-black">50 – 69đ</span>
                </div>
                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                  Điểm tổng trung bình từ 50 – 69 điểm, không có vi phạm xác lập thành biên bản xử lý kỷ luật có mức thấp hơn.
                </p>
              </div>

              <div className="bg-white/90 p-3 rounded-xl border border-amber-200 shadow-2xs">
                <div className="font-black text-rose-700 flex items-center justify-between">
                  <span>Loại CHƯA ĐẠT</span>
                  <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-black">&lt; 50đ</span>
                </div>
                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                  Điểm tổng TB &lt; 50đ HOẶC vi phạm nghiêm trọng chưa khắc phục HOẶC có biên bản kỷ luật mức Chưa Đạt.
                </p>
              </div>
            </div>
          </div>

          {/* 5 Summary Stats Cards for Semester */}
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
            <div className="p-4 rounded-2xl bg-purple-50 border border-purple-200 shadow-2xs">
              <span className="text-[11px] font-black uppercase tracking-wider text-purple-700 block">
                Điểm TB Học Kỳ {selectedSemester}
              </span>
              <div className="text-2xl font-black text-slate-900 mt-1">
                {activeSemesterReport.avgScore} <span className="text-xs font-bold text-slate-500">/ 100đ</span>
              </div>
              <p className="text-[11px] text-purple-800 font-semibold mt-1">
                {activeSemesterReport.totalStudents} học sinh • Dẫn đầu: <strong>{activeSemesterReport.leadingGroup}</strong>
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 shadow-2xs">
              <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 block">
                Xếp Loại TỐT
              </span>
              <div className="text-2xl font-black text-emerald-800 mt-1">
                {activeSemesterReport.summaryCounts.tot} <span className="text-xs font-bold text-slate-500">học sinh</span>
              </div>
              <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                Tỷ lệ: {Math.round((activeSemesterReport.summaryCounts.tot / activeSemesterReport.totalStudents) * 100)}%
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 shadow-2xs">
              <span className="text-[11px] font-black uppercase tracking-wider text-blue-700 block">
                Xếp Loại KHÁ
              </span>
              <div className="text-2xl font-black text-blue-800 mt-1">
                {activeSemesterReport.summaryCounts.kha} <span className="text-xs font-bold text-slate-500">học sinh</span>
              </div>
              <p className="text-[11px] text-blue-700 font-semibold mt-1">
                Tỷ lệ: {Math.round((activeSemesterReport.summaryCounts.kha / activeSemesterReport.totalStudents) * 100)}%
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 shadow-2xs">
              <span className="text-[11px] font-black uppercase tracking-wider text-amber-700 block">
                Xếp Loại ĐẠT
              </span>
              <div className="text-2xl font-black text-amber-800 mt-1">
                {activeSemesterReport.summaryCounts.dat} <span className="text-xs font-bold text-slate-500">học sinh</span>
              </div>
              <p className="text-[11px] text-amber-700 font-semibold mt-1">
                Tỷ lệ: {Math.round((activeSemesterReport.summaryCounts.dat / activeSemesterReport.totalStudents) * 100)}%
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 shadow-2xs col-span-2 lg:col-span-1">
              <span className="text-[11px] font-black uppercase tracking-wider text-rose-700 block">
                Xếp Loại CHƯA ĐẠT
              </span>
              <div className="text-2xl font-black text-rose-800 mt-1">
                {activeSemesterReport.summaryCounts.chuaDat} <span className="text-xs font-bold text-slate-500">học sinh</span>
              </div>
              <p className="text-[11px] text-rose-700 font-semibold mt-1">
                Tỷ lệ: {Math.round((activeSemesterReport.summaryCounts.chuaDat / activeSemesterReport.totalStudents) * 100)}%
              </p>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={semesterStudentSearch}
                onChange={(e) => setSemesterStudentSearch(e.target.value)}
                placeholder="Tìm họ tên hoặc mã học sinh..."
                className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-medium outline-none focus:border-purple-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={semesterGroupFilter}
                onChange={(e) => setSemesterGroupFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 outline-none cursor-pointer"
              >
                <option value="all">Tất cả các tổ</option>
                <option value="Tổ 1">Tổ 1</option>
                <option value="Tổ 2">Tổ 2</option>
                <option value="Tổ 3">Tổ 3</option>
                <option value="Tổ 4">Tổ 4</option>
              </select>

              <select
                value={semesterRatingFilter}
                onChange={(e) => setSemesterRatingFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 outline-none cursor-pointer"
              >
                <option value="all">Tất cả xếp loại</option>
                <option value="Tốt">Loại Tốt (≥90đ)</option>
                <option value="Khá">Loại Khá (≥70đ)</option>
                <option value="Đạt">Loại Đạt (≥50đ)</option>
                <option value="Chưa đạt">Chưa đạt (&lt;50đ)</option>
              </select>
            </div>
          </div>

          {/* Detailed Semester Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-2xs">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100/90 text-slate-700 uppercase font-black text-[11px] border-b border-slate-200">
                  <th className="py-3 px-3 text-center">Hạng</th>
                  <th className="py-3 px-3">Mã HS</th>
                  <th className="py-3 px-4">Họ và Tên</th>
                  <th className="py-3 px-3 text-center">Tổ</th>
                  {activeSemesterReport.months.map((m) => (
                    <th key={m} className="py-3 px-3 text-center">Tháng {m}</th>
                  ))}
                  <th className="py-3 px-3 text-center bg-purple-50 text-purple-900 font-extrabold">Điểm TB HK</th>
                  <th className="py-3 px-3 text-center">Xếp Loại (Điều 9)</th>
                  <th className="py-3 px-3">Ghi Chú Kỷ Luật / Minh Chứng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSemesterStudents.map((s) => {
                  const ratingBadge =
                    s.rating === 'Tốt'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-black'
                      : s.rating === 'Khá'
                      ? 'bg-blue-100 text-blue-800 border-blue-300 font-bold'
                      : s.rating === 'Đạt'
                      ? 'bg-amber-100 text-amber-800 border-amber-300 font-bold'
                      : 'bg-rose-100 text-rose-800 border-rose-300 font-black';

                  const groupColor = getGroupColorStyle(s.group);
                  const rankStyle = getStudentRankColorStyle(s.rank);

                  return (
                    <tr key={s.studentId} className={`transition-colors ${groupColor.rowBgClass}`}>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-full text-xs ${rankStyle.badgeClass}`}>
                          {s.rank === 1 ? '🥇' : s.rank === 2 ? '🥈' : s.rank === 3 ? '🥉' : s.rank}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 font-bold">{s.studentCode}</td>
                      <td className={`py-2.5 px-4 ${rankStyle.rowTintClass} ${rankStyle.nameTextClass}`}>{s.fullName}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] ${groupColor.badgeClass}`}>
                          {s.group}
                        </span>
                      </td>
                      {s.monthlyScores.map((m) => (
                        <td key={m.monthNumber} className="py-2.5 px-3 text-center font-bold text-slate-700">
                          {m.score}đ
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-center font-black text-purple-700 bg-purple-50/60 text-sm">
                        {s.avgScore}đ
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`px-2.5 py-1 rounded-full text-[10px] border ${ratingBadge}`}>
                          {s.rating}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[11px] text-slate-500 font-medium">
                        {s.downgradeReason || 'Đạt chuẩn theo quy chế'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ======================================================== */}
      {/* 4. SECTION: ĐÁNH GIÁ CẢ NĂM (ĐIỀU 10 & THÔNG TƯ 22)       */}
      {/* ======================================================== */}
      {reportMode === 'yearly' && (
        <section className="bg-white rounded-3xl border border-slate-200 shadow-xs p-5 sm:p-7 space-y-6 animate-fade-in">
          {/* Header */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 text-xs font-black uppercase tracking-wider">
                  <GraduationCap className="w-3.5 h-3.5 text-emerald-700" />
                  Điều 10: Đánh Giá Kết Quả Rèn Luyện Cả Năm
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold">
                  Áp dụng Thông tư 22/2021/TT-BGDĐT
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                {activeYearlyReport.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 font-medium mt-1">
                Lớp <strong className="text-slate-700">{classInfo.name}</strong> • GVCN:{' '}
                <strong className="text-slate-700">{classInfo.homeroomTeacher || 'Võ Văn Triết'}</strong> • Năm học: <strong>{classInfo.academicYear}</strong> • Sĩ số: <strong>{activeYearlyReport.totalStudents} học sinh</strong>
              </p>
            </div>

            {/* Quick Export Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={handleExportYearlyExcel}
                disabled={isExporting}
                className="px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-2 transition-all cursor-pointer shadow-sm shadow-emerald-600/20 active:scale-95"
                title="Tải bảng tính Excel tổng hợp cả năm theo Thông tư 22 và QĐ 88"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Xuất Excel Đánh Giá Cả Năm</span>
              </button>
            </div>
          </div>

          {/* Legal Criterion Box for Điều 10 (Thông tư 22/2021/TT-BGDĐT) */}
          <div className="p-4 rounded-2xl bg-gradient-to-br from-indigo-50/80 via-blue-50/50 to-purple-50/70 border border-indigo-200 text-xs text-slate-800 space-y-2.5">
            <div className="flex items-center gap-2 font-black text-indigo-950 uppercase">
              <Scale className="w-4 h-4 text-indigo-700" />
              <span>Quy Tắc Xếp Loại Rèn Luyện Cả Năm Theo Thông Tư 22/2021/TT-BGDĐT</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="bg-white p-3 rounded-xl border border-indigo-200 shadow-2xs">
                <span className="font-black text-emerald-700 block">Xếp Loại TỐT</span>
                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                  <strong>HKII Tốt</strong> VÀ <strong>HKI từ Khá trở lên</strong> (Tốt + Tốt → Tốt; Khá + Tốt → Tốt).
                </p>
              </div>

              <div className="bg-white p-3 rounded-xl border border-indigo-200 shadow-2xs">
                <span className="font-black text-blue-700 block">Xếp Loại KHÁ</span>
                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                  <strong>HKII Khá</strong> VÀ HKI từ Đạt trở lên (Đạt + Khá; Khá + Khá; Tốt + Khá → Khá). Hoặc <strong>HKII Tốt</strong> nhưng <strong>HKI Đạt</strong>.
                </p>
              </div>

              <div className="bg-white p-3 rounded-xl border border-indigo-200 shadow-2xs">
                <span className="font-black text-amber-700 block">Xếp Loại ĐẠT</span>
                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                  <strong>HKII Đạt</strong> VÀ HKI từ Đạt trở lên. Hoặc <strong>HKII Khá/Tốt</strong> nhưng <strong>HKI Chưa đạt</strong>.
                </p>
              </div>

              <div className="bg-white p-3 rounded-xl border border-indigo-200 shadow-2xs">
                <span className="font-black text-rose-700 block">Xếp Loại CHƯA ĐẠT</span>
                <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                  Các trường hợp còn lại (đặc biệt khi <strong>HKII xếp loại Chưa đạt</strong>).
                </p>
              </div>
            </div>
          </div>

          {/* 4 Summary Stats Cards for Yearly */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 shadow-2xs">
              <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700 block">
                Cả Năm: Loại TỐT
              </span>
              <div className="text-2xl font-black text-emerald-800 mt-1">
                {activeYearlyReport.summaryCounts.tot} <span className="text-xs font-bold text-slate-500">học sinh</span>
              </div>
              <p className="text-[11px] text-emerald-700 font-semibold mt-1">
                Tỷ lệ: {Math.round((activeYearlyReport.summaryCounts.tot / activeYearlyReport.totalStudents) * 100)}%
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 shadow-2xs">
              <span className="text-[11px] font-black uppercase tracking-wider text-blue-700 block">
                Cả Năm: Loại KHÁ
              </span>
              <div className="text-2xl font-black text-blue-800 mt-1">
                {activeYearlyReport.summaryCounts.kha} <span className="text-xs font-bold text-slate-500">học sinh</span>
              </div>
              <p className="text-[11px] text-blue-700 font-semibold mt-1">
                Tỷ lệ: {Math.round((activeYearlyReport.summaryCounts.kha / activeYearlyReport.totalStudents) * 100)}%
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 shadow-2xs">
              <span className="text-[11px] font-black uppercase tracking-wider text-amber-700 block">
                Cả Năm: Loại ĐẠT
              </span>
              <div className="text-2xl font-black text-amber-800 mt-1">
                {activeYearlyReport.summaryCounts.dat} <span className="text-xs font-bold text-slate-500">học sinh</span>
              </div>
              <p className="text-[11px] text-amber-700 font-semibold mt-1">
                Tỷ lệ: {Math.round((activeYearlyReport.summaryCounts.dat / activeYearlyReport.totalStudents) * 100)}%
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 shadow-2xs">
              <span className="text-[11px] font-black uppercase tracking-wider text-rose-700 block">
                Cả Năm: CHƯA ĐẠT
              </span>
              <div className="text-2xl font-black text-rose-800 mt-1">
                {activeYearlyReport.summaryCounts.chuaDat} <span className="text-xs font-bold text-slate-500">học sinh</span>
              </div>
              <p className="text-[11px] text-rose-700 font-semibold mt-1">
                Tỷ lệ: {Math.round((activeYearlyReport.summaryCounts.chuaDat / activeYearlyReport.totalStudents) * 100)}%
              </p>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 bg-slate-50 rounded-2xl border border-slate-200">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={yearlyStudentSearch}
                onChange={(e) => setYearlyStudentSearch(e.target.value)}
                placeholder="Tìm họ tên hoặc mã học sinh..."
                className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-medium outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select
                value={yearlyGroupFilter}
                onChange={(e) => setYearlyGroupFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 outline-none cursor-pointer"
              >
                <option value="all">Tất cả các tổ</option>
                <option value="Tổ 1">Tổ 1</option>
                <option value="Tổ 2">Tổ 2</option>
                <option value="Tổ 3">Tổ 3</option>
                <option value="Tổ 4">Tổ 4</option>
              </select>

              <select
                value={yearlyRatingFilter}
                onChange={(e) => setYearlyRatingFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 outline-none cursor-pointer"
              >
                <option value="all">Tất cả xếp loại cả năm</option>
                <option value="Tốt">Loại Tốt</option>
                <option value="Khá">Loại Khá</option>
                <option value="Đạt">Loại Đạt</option>
                <option value="Chưa đạt">Chưa đạt</option>
              </select>
            </div>
          </div>

          {/* Detailed Yearly Table */}
          <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-2xs">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100/90 text-slate-700 uppercase font-black text-[11px] border-b border-slate-200">
                  <th className="py-3 px-3 text-center">Hạng</th>
                  <th className="py-3 px-3">Mã HS</th>
                  <th className="py-3 px-4">Họ và Tên</th>
                  <th className="py-3 px-3 text-center">Tổ</th>
                  <th className="py-3 px-3 text-center">Điểm HKI</th>
                  <th className="py-3 px-3 text-center">Xếp Loại HKI</th>
                  <th className="py-3 px-3 text-center">Điểm HKII</th>
                  <th className="py-3 px-3 text-center">Xếp Loại HKII</th>
                  <th className="py-3 px-3 text-center bg-slate-200/60 font-black">Điểm TB Cả Năm</th>
                  <th className="py-3 px-3 text-center bg-emerald-50 text-emerald-950 font-black">XẾP LOẠI CẢ NĂM (TT 22)</th>
                  <th className="py-3 px-4">Căn Cứ & Giải Trình</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredYearlyStudents.map((s) => {
                  const yearlyBadge =
                    s.yearlyRating === 'Tốt'
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-300 font-black'
                      : s.yearlyRating === 'Khá'
                      ? 'bg-blue-100 text-blue-800 border-blue-300 font-bold'
                      : s.yearlyRating === 'Đạt'
                      ? 'bg-amber-100 text-amber-800 border-amber-300 font-bold'
                      : 'bg-rose-100 text-rose-800 border-rose-300 font-black';

                  const groupColor = getGroupColorStyle(s.group);
                  const rankStyle = getStudentRankColorStyle(s.rank);

                  return (
                    <tr key={s.studentId} className={`transition-colors ${groupColor.rowBgClass}`}>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-full text-xs ${rankStyle.badgeClass}`}>
                          {s.rank === 1 ? '🥇' : s.rank === 2 ? '🥈' : s.rank === 3 ? '🥉' : s.rank}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 font-bold">{s.studentCode}</td>
                      <td className={`py-2.5 px-4 ${rankStyle.rowTintClass} ${rankStyle.nameTextClass}`}>{s.fullName}</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full text-[11px] ${groupColor.badgeClass}`}>
                          {s.group}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-slate-700">{s.sem1AvgScore}đ</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                          {s.sem1Rating}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-bold text-slate-700">{s.sem2AvgScore}đ</td>
                      <td className="py-2.5 px-3 text-center">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">
                          {s.sem2Rating}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-center font-black text-slate-800 bg-slate-50">
                        {s.yearlyAvgScore}đ
                      </td>
                      <td className="py-2.5 px-3 text-center bg-emerald-50/40">
                        <span className={`px-3 py-1 rounded-full text-[11px] border ${yearlyBadge}`}>
                          {s.yearlyRating}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-[11px] text-slate-600 font-medium">
                        {s.explanation}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ======================================================== */}
      {/* SECTION: BÁO CÁO TOÀN DIỆN & TỔNG HỢP KHÁC              */}
      {/* ======================================================== */}
      <section className="space-y-4">
        <h3 className="text-base font-black text-slate-900 flex items-center gap-2 px-1">
          <FileCheck2 className="w-5 h-5 text-blue-600" />
          <span>Hồ Sơ Sổ Sách & Văn Bản Báo Cáo Định Kỳ</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 text-xs">
          {/* 1. Sổ Tổng Hợp 37 Tuần Cả Năm (Excel) */}
          <div className="p-6 rounded-3xl bg-linear-to-br from-emerald-50/80 to-teal-50/60 border border-emerald-300 shadow-xs space-y-4 flex flex-col justify-between transition-all ring-1 ring-emerald-300/60">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-200/80 text-emerald-900 text-[10px] font-black uppercase tracking-wider">
                Đầy đủ 37 tuần
              </div>
              <h4 className="text-base font-bold text-slate-900">
                Sổ Theo Dõi Thi Đua 37 Tuần (Excel)
              </h4>
              <p className="text-slate-600 text-xs leading-relaxed font-medium">
                Bảng tính Excel ma trận toàn diện: 43 học sinh x 37 tuần học, kèm điểm trung bình cả năm, xếp hạng 4 tổ và chỉ số từng tuần.
              </p>
            </div>

            <button
              onClick={handleExportAll37Weeks}
              disabled={isExporting}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Tải Sổ 37 Tuần (Excel)</span>
            </button>
          </div>

          {/* Báo Cáo Học Kỳ (Excel - Điều 9) */}
          <div className="p-6 rounded-3xl bg-linear-to-br from-purple-50/80 to-indigo-50/60 border border-purple-300 shadow-xs space-y-4 flex flex-col justify-between transition-all ring-1 ring-purple-300/60">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-purple-600 text-white flex items-center justify-center shadow-xs">
                <Award className="w-5 h-5" />
              </div>
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-purple-200/80 text-purple-900 text-[10px] font-black uppercase tracking-wider">
                Điều 9 QĐ 88
              </div>
              <h4 className="text-base font-bold text-slate-900">
                Báo Cáo Đánh Giá Học Kỳ (Excel)
              </h4>
              <p className="text-slate-600 text-xs leading-relaxed font-medium">
                Xuất kết quả rèn luyện Học kỳ {selectedSemester} ({selectedSemester === 1 ? '4 tháng: T9-T12' : '5 tháng: T1-T5'}): điểm từng tháng, điểm TB, xếp loại Tốt/Khá/Đạt/Chưa đạt và minh chứng kỷ luật.
              </p>
            </div>

            <button
              onClick={handleExportSemesterExcel}
              disabled={isExporting}
              className="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Xuất Excel Học Kỳ {selectedSemester}</span>
            </button>
          </div>

          {/* Báo Cáo Cả Năm (Excel - Điều 10 & Thông tư 22) */}
          <div className="p-6 rounded-3xl bg-linear-to-br from-emerald-50/80 to-teal-50/60 border border-emerald-300 shadow-xs space-y-4 flex flex-col justify-between transition-all ring-1 ring-emerald-300/60">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center shadow-xs">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-200/80 text-emerald-900 text-[10px] font-black uppercase tracking-wider">
                Điều 10 & TT 22
              </div>
              <h4 className="text-base font-bold text-slate-900">
                Báo Cáo Đánh Giá Cả Năm (Excel)
              </h4>
              <p className="text-slate-600 text-xs leading-relaxed font-medium">
                Tổng hợp kết quả HKI, HKII và xếp loại rèn luyện Cả năm theo Thông tư 22/2021/TT-BGDĐT kèm đầy đủ căn cứ pháp lý và giải trình.
              </p>
            </div>

            <button
              onClick={handleExportYearlyExcel}
              disabled={isExporting}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Xuất Excel Cả Năm (TT 22)</span>
            </button>
          </div>

          {/* 2. Bảng Thi Đua Tích Lũy Lớp */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4 flex flex-col justify-between transition-all">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 border border-amber-300 flex items-center justify-center">
                <Trophy className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-slate-900">Bảng Tổng Hợp Thi Đua Lớp</h4>
              <p className="text-slate-600 text-xs leading-relaxed font-medium">
                Xuất điểm tích lũy hiện tại, điểm tuần, xếp hạng cá nhân và thứ hạng 4 tổ ra định dạng bảng tính Excel.
              </p>
            </div>

            <button
              onClick={handleExportCompetition}
              disabled={isExporting}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Tải Bảng Thi Đua (Excel)</span>
            </button>
          </div>

          {/* 3. Danh Sách Học Sinh & Phụ Huynh */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4 flex flex-col justify-between transition-all">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-700 border border-blue-300 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-slate-900">Danh Sách Học Sinh & Liên Lạc</h4>
              <p className="text-slate-600 text-xs leading-relaxed font-medium">
                Sổ lý lịch học sinh lớp {classInfo.name} kèm ngày sinh, địa chỉ, số điện thoại phụ huynh để liên lạc và quản lý.
              </p>
            </div>

            <button
              onClick={handleExportStudents}
              disabled={isExporting}
              className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Xuất Danh Sách Lớp (Excel)</span>
            </button>
          </div>

          {/* 4. Sổ Điểm Danh Chuyên Cần */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4 flex flex-col justify-between transition-all">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-cyan-100 text-cyan-700 border border-cyan-300 flex items-center justify-center">
                <Calendar className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-slate-900">Sổ Điểm Danh Chuyên Cần</h4>
              <p className="text-slate-600 text-xs leading-relaxed font-medium">
                Xuất bảng chi tiết điểm danh có mặt, trễ học, vắng có phép/không phép theo từng ngày học.
              </p>
              <div className="pt-1">
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-semibold text-xs outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>
            </div>

            <button
              onClick={handleExportAttendance}
              disabled={isExporting}
              className="w-full py-2.5 px-4 rounded-xl bg-cyan-600 hover:bg-cyan-700 text-white font-bold flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Xuất Điểm Danh Ngày (Excel)</span>
            </button>
          </div>

          {/* 5. Sổ Vi Phạm & Khen Thưởng */}
          <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4 flex flex-col justify-between transition-all">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-700 border border-rose-300 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h4 className="text-base font-bold text-slate-900">Sổ Vi Phạm & Khen Thưởng</h4>
              <p className="text-slate-600 text-xs leading-relaxed font-medium">
                Tổng hợp {violations.length} trường hợp vi phạm và {achievements.length} thành tích khen thưởng đã ghi nhận trong năm học.
              </p>
            </div>

            <button
              onClick={handleExportCompetition}
              disabled={isExporting}
              className="w-full py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold flex items-center justify-center gap-2 shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Xuất Hồ Sơ Kỷ Luật (Excel)</span>
            </button>
          </div>

          {/* 6. Văn bản Word Quy Chế Tính Điểm Thi Đua */}
          <div className="p-6 rounded-3xl bg-linear-to-br from-indigo-50/70 to-blue-50/50 border border-indigo-200 shadow-xs space-y-4 flex flex-col justify-between transition-all ring-1 ring-indigo-300/60">
            <div className="space-y-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-xs">
                <FileText className="w-5 h-5" />
              </div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-indigo-100 border border-indigo-200 text-indigo-800 text-[10px] font-black uppercase tracking-wider">
                Văn bản Word (.docx)
              </div>
              <h4 className="text-base font-bold text-slate-900">Quy Chế Thi Đua QĐ 88 (Word)</h4>
              <p className="text-slate-600 text-xs leading-relaxed font-medium">
                Văn bản Word tổng hợp toàn diện: Thang điểm 100 cơ sở, công thức tính điểm cá nhân, danh mục thưởng/phạt, xếp hạng 4 Tổ nộp BGH/Đoàn trường.
              </p>
            </div>

            <button
              onClick={handleExportWordRules}
              disabled={isExporting}
              className="w-full py-2.5 px-4 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white font-black flex items-center justify-center gap-2 shadow-md shadow-indigo-700/20 transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Tải Quy Chế Thi Đua (.docx)</span>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};
