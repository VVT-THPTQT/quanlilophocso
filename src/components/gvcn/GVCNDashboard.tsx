import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { GVCNClassSyncModal } from './GVCNClassSyncModal';
import { WeeklyProgressTracker } from './WeeklyProgressTracker';
import { ViolationModal } from '../competition/ViolationModal';
import { AchievementModal } from '../competition/AchievementModal';
import { SmartImportScoresModal } from '../competition/SmartImportScoresModal';
import { MediaLightboxModal } from '../common/MediaLightboxModal';
import { Violation, Achievement } from '../../types';
import { getStudentStatsMap, sortStudentsByDisciplineAndBonus } from '../../utils/studentRanking';
import { sortRecordsByEventDate } from '../../utils/dateSort';
import {
  Users,
  UserCheck,
  UserX,
  AlertTriangle,
  Trophy,
  Star,
  PlusCircle,
  ClipboardCheck,
  Bell,
  CheckSquare,
  FileSpreadsheet,
  BarChart3,
  TrendingUp,
  Award,
  ArrowUpRight,
  Sparkles,
  Calendar,
  Layers,
  BookOpen,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Clock,
  Cloud,
  RefreshCw,
  Edit3,
  Crown,
  Phone,
  Mail,
  Lock,
  Filter,
  RotateCcw,
  Trash2,
  Search,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Camera,
  Image as ImageIcon,
  List,
  LayoutGrid,
  ScanLine,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
} from 'recharts';

interface GVCNDashboardProps {
  onNavigateTab: (tab: string) => void;
  onOpenAddScore: () => void;
  onOpenAddViolation: () => void;
  onOpenAddAchievement: () => void;
}

export const GVCNDashboard: React.FC<GVCNDashboardProps> = ({
  onNavigateTab,
  onOpenAddScore,
  onOpenAddViolation,
  onOpenAddAchievement,
}) => {
  const {
    classInfo,
    students,
    attendance,
    violations,
    achievements,
    competitionLogs,
    notifications,
    assignments,
    approveViolation,
    rejectViolation,
    updateViolation,
    deleteViolation,
    approveAchievement,
    rejectAchievement,
    updateAchievement,
    deleteAchievement,
    setIsClassOfficerModalOpen,
    officerAppointments,
    setIsOfficerAppointmentModalOpen,
    cloudSyncStatus,
    syncCloudNow,
    lastSyncedTime,
    autoSaveMessage,
    lastAutoSavedAt,
    setIsTeacherProfileModalOpen,
    school,
    filterCompletedInfo,
    setFilterCompletedInfo,
    toggleNotificationCompleted,
    toggleAssignmentCompleted,
    resetScoringData,
    canCurrentUserEditScores,
    allowTeachersEditScores,
  } = useApp();

  const [isGVCNModalOpen, setIsGVCNModalOpen] = useState(false);
  const [isManualSyncing, setIsManualSyncing] = useState(false);
  const [isResettingScoring, setIsResettingScoring] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);
  const [viewingMedia, setViewingMedia] = useState<{ url: string; title: string; subtitle?: string; date?: string; author?: string } | null>(null);
  const [isSmartImportOpen, setIsSmartImportOpen] = useState(false);

  // States for viewing, editing, and deleting violation & achievement points
  const [editingViolation, setEditingViolation] = useState<Violation | null>(null);
  const [editingAchievement, setEditingAchievement] = useState<Achievement | null>(null);
  const [scoreManageTab, setScoreManageTab] = useState<'all' | 'violations' | 'achievements' | 'pending'>('all');
  const [scoreSearchTerm, setScoreSearchTerm] = useState('');
  const [isScoreManagerOpen, setIsScoreManagerOpen] = useState(true);
  const [officerViewMode, setOfficerViewMode] = useState<'list' | 'grid'>('list');
  const [isOfficerSectionOpen, setIsOfficerSectionOpen] = useState(true);
  const [officerReportViewFilter, setOfficerReportViewFilter] = useState<'pending' | 'all' | 'approved' | 'rejected'>('pending');
  const [officerRoleFilter, setOfficerRoleFilter] = useState<string>('all');
  const [officerSearchTerm, setOfficerSearchTerm] = useState<string>('');

  // Tự động chuyển về tab "Chờ duyệt" khi GVCN nhấn "Xem & Duyệt ngay" từ thông báo góc màn hình
  useEffect(() => {
    const handleFocusPending = () => {
      setOfficerReportViewFilter('pending');
      setOfficerRoleFilter('all');
      setOfficerSearchTerm('');
    };
    window.addEventListener('vnedu_focus_pending_reports', handleFocusPending);
    return () => window.removeEventListener('vnedu_focus_pending_reports', handleFocusPending);
  }, []);

  // Tự động kiểm tra và đồng bộ báo cáo Cán bộ lớp chờ duyệt từ máy chủ theo thời gian thực
  useEffect(() => {
    let isMounted = true;
    const fetchPendingOfficerReports = async () => {
      try {
        const res = await fetch(`/api/reports/officer-pending?t=${Date.now()}`, {
          cache: 'no-store',
        });
        if (!res.ok || !isMounted) return;
        const json = await res.json();
        if (!json?.success) return;

        const remoteVios: Violation[] = Array.isArray(json.violations) ? json.violations : [];
        const remoteAchs: Achievement[] = Array.isArray(json.achievements) ? json.achievements : [];

        let updated = false;
        if (remoteVios.length > 0) {
          const localVios = StorageService.getViolations();
          const localVioMap = new Map(localVios.map((v) => [v.id, v]));
          const newVios: Violation[] = [];
          for (const rv of remoteVios) {
            if (rv && rv.id && !localVioMap.has(rv.id)) {
              newVios.push(rv);
              updated = true;
            }
          }
          if (newVios.length > 0) {
            StorageService.saveViolations([...newVios, ...localVios]);
          }
        }

        if (remoteAchs.length > 0) {
          const localAchs = StorageService.getAchievements();
          const localAchMap = new Map(localAchs.map((a) => [a.id, a]));
          const newAchs: Achievement[] = [];
          for (const ra of remoteAchs) {
            if (ra && ra.id && !localAchMap.has(ra.id)) {
              newAchs.push(ra);
              updated = true;
            }
          }
          if (newAchs.length > 0) {
            StorageService.saveAchievements([...newAchs, ...localAchs]);
          }
        }

        if (updated && typeof window !== 'undefined') {
          window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
        }
      } catch {
        // Ignore transient network errors
      }
    };

    fetchPendingOfficerReports();
    const timer = setInterval(fetchPendingOfficerReports, 4000);
    return () => {
      isMounted = false;
      clearInterval(timer);
    };
  }, [classInfo.id]);

  const handleRequestEditViolation = (v: Violation) => {
    if (!canCurrentUserEditScores) {
      alert('Tài khoản GVCN hiện chưa được Admin phân quyền chỉnh sửa điểm thi đua. Vui lòng liên hệ Ban Giám Hiệu để được cấp quyền!');
      return;
    }
    setEditingViolation(v);
  };

  const handleRequestEditAchievement = (a: Achievement) => {
    if (!canCurrentUserEditScores) {
      alert('Tài khoản GVCN hiện chưa được Admin phân quyền chỉnh sửa điểm thi đua. Vui lòng liên hệ Ban Giám Hiệu để được cấp quyền!');
      return;
    }
    setEditingAchievement(a);
  };

  const handleResetScoring = async () => {
    const teacherTitle = classInfo.homeroomTeacher
      ? (classInfo.homeroomTeacher.startsWith('Thầy') || classInfo.homeroomTeacher.startsWith('Cô')
          ? classInfo.homeroomTeacher
          : `Thầy/Cô ${classInfo.homeroomTeacher}`)
      : 'Thầy Võ Văn Triết';
    const confirmed = window.confirm(
      `${teacherTitle} có chắc chắn muốn làm mới tất cả điểm cộng, điểm trừ về 100 điểm ban đầu để bắt đầu nhập lại từ đầu không?\n\nToàn bộ nhật ký vi phạm, thành tích và thi đua cũ sẽ được xóa sạch, điểm của tất cả học sinh sẽ quay về 100đ gốc chuẩn Quyết định 88.`
    );
    if (!confirmed) return;
    setIsResettingScoring(true);
    try {
      await resetScoringData();
      setSyncFeedback('Đã làm mới toàn bộ điểm thi đua về 100 điểm chuẩn QĐ 88!');
      setTimeout(() => setSyncFeedback(null), 4000);
    } finally {
      setIsResettingScoring(false);
    }
  };

  const currentDateStr = new Date().toISOString().split('T')[0];
  const isNotifDone = (n: any) => Boolean(n.isCompleted || (n.expiresDate && n.expiresDate < currentDateStr));
  const isAsgDone = (a: any) =>
    Boolean(a.isCompleted || (students.length > 0 && a.completedBy && a.completedBy.length >= students.length));

  // 7-day filter rule: only show notifications within 7 days
  const gvcnRecentNotifications = notifications.filter((n) => StorageService.isNotificationWithin7Days(n));

  const filteredNotifications = filterCompletedInfo
    ? gvcnRecentNotifications.filter((n) => !isNotifDone(n))
    : gvcnRecentNotifications;

  const filteredAssignments = filterCompletedInfo
    ? assignments.filter((a) => !isAsgDone(a))
    : assignments;

  const handleManualSync = async () => {
    setIsManualSyncing(true);
    try {
      await syncCloudNow();
      const timeStr = new Date().toLocaleTimeString('vi-VN');
      const pendingTotal = pendingViolations.length + pendingAchievements.length;
      setSyncFeedback(`Đã đồng bộ báo cáo cán bộ lớp thành công lúc ${timeStr}! (${pendingTotal} báo cáo đang chờ GVCN duyệt)`);
      setTimeout(() => setSyncFeedback(null), 5000);
    } catch {
      setSyncFeedback('Đã kiểm tra và đồng bộ an toàn dữ liệu trên thiết bị.');
      setTimeout(() => setSyncFeedback(null), 4000);
    } finally {
      setIsManualSyncing(false);
    }
  };

  const classAppointments = officerAppointments.filter(
    (a) => a.classId === classInfo.id || (!a.classId && classInfo.id === 'cls-11a2')
  );

  const totalStudents = students.length;
  const maleCount = students.filter((s) => s.gender === 'Nam').length;
  const femaleCount = students.filter((s) => s.gender === 'Nữ').length;

  const classStudentIds = new Set(students.map((s) => String(s.id).toLowerCase()));
  const classStudentCodes = new Set(students.map((s) => String(s.studentCode || '').trim().toLowerCase()));
  const classStudentNames = new Set(students.map((s) => String(s.fullName || '').trim().toLowerCase()));

  const isTargetClassId = (targetId?: string) => {
    if (!targetId) return true;
    const clean = String(targetId).trim().toLowerCase();
    const curId = String(classInfo.id || 'cls-11a2').trim().toLowerCase();
    const curName = String(classInfo.name || '11A2').trim().toLowerCase();
    if (clean === curId || clean === curName) return true;
    if ((curId === 'cls-11a2' || curName === '11a2') && (clean === 'cls-11a2' || clean === '11a2')) return true;
    return false;
  };

  const isPendingStatus = (status?: string) => {
    if (!status) return false;
    const s = status.trim().toLowerCase();
    return s === 'chờ gvcn duyệt' || s === 'chờ xử lý' || s === 'chờ duyệt' || s.includes('chờ');
  };

  const isClassViolation = (v: Violation) => {
    if (isTargetClassId(v.classId)) return true;
    if (v.studentId && (classStudentIds.has(String(v.studentId).toLowerCase()) || classStudentCodes.has(String(v.studentId).toLowerCase()))) return true;
    if (v.studentName && classStudentNames.has(String(v.studentName).trim().toLowerCase())) return true;
    if (v.studentName && String(v.studentName).startsWith('Tập thể')) return true;
    return false;
  };

  const isClassAchievement = (a: Achievement) => {
    if (isTargetClassId(a.classId)) return true;
    if (a.studentId && (classStudentIds.has(String(a.studentId).toLowerCase()) || classStudentCodes.has(String(a.studentId).toLowerCase()))) return true;
    if (a.studentName && classStudentNames.has(String(a.studentName).trim().toLowerCase())) return true;
    if (a.studentName && String(a.studentName).startsWith('Tập thể')) return true;
    if (a.group === 'Toàn lớp') return true;
    return false;
  };

  const isOfficerReport = (r: { reportedBy?: string; reporterRole?: string; status?: string; note?: string }) => {
    if (r.reporterRole) return true;
    if (isPendingStatus(r.status)) return true;
    const rep = (r.reportedBy || '').toLowerCase();
    const note = (r.note || '').toLowerCase();
    return (
      rep.includes('lớp trưởng') ||
      rep.includes('lớp phó') ||
      rep.includes('tổ trưởng') ||
      rep.includes('bí thư') ||
      rep.includes('thủ quỹ') ||
      rep.includes('sao đỏ') ||
      rep.includes('cán bộ') ||
      note.includes('cán bộ lớp') ||
      note.includes('sao đỏ')
    );
  };

  // Pending reports from class officers & red stars (sorted by event/violation date newest first)
  const pendingViolations = sortRecordsByEventDate(
    violations.filter((v) => isClassViolation(v) && isPendingStatus(v.status)),
    'desc'
  );
  const pendingAchievements = sortRecordsByEventDate(
    achievements.filter((a) => isClassAchievement(a) && isPendingStatus(a.status)),
    'desc'
  );
  const totalPendingReports = pendingViolations.length + pendingAchievements.length;

  // Toàn bộ vi phạm và khen thưởng của lớp (sắp xếp theo thứ tự ngày vi phạm / ngày khen thưởng)
  const classViolations = sortRecordsByEventDate(
    violations.filter((v) => isClassViolation(v)),
    'desc'
  );

  const classAchievements = sortRecordsByEventDate(
    achievements.filter((a) => isClassAchievement(a)),
    'desc'
  );

  // Tất cả báo cáo xuất phát từ Cán bộ lớp & Sao đỏ
  type OfficerReportCombinedItem =
    | { itemType: 'violation'; data: Violation }
    | { itemType: 'achievement'; data: Achievement };

  const allOfficerViolations = classViolations.filter((v) => isOfficerReport(v));
  const allOfficerAchievements = classAchievements.filter((a) => isOfficerReport(a));

  const allOfficerReportItems: OfficerReportCombinedItem[] = [
    ...allOfficerViolations.map((v) => ({ itemType: 'violation' as const, data: v })),
    ...allOfficerAchievements.map((a) => ({ itemType: 'achievement' as const, data: a })),
  ].sort((a, b) => {
    const aPending = isPendingStatus(a.data.status);
    const bPending = isPendingStatus(b.data.status);
    if (aPending && !bPending) return -1;
    if (!aPending && bPending) return 1;
    const tA = (a.data as any).createdAt || a.data.date || '';
    const tB = (b.data as any).createdAt || b.data.date || '';
    return tB.localeCompare(tA);
  });

  const pendingOfficerCount = allOfficerReportItems.filter((i) => isPendingStatus(i.data.status)).length;
  const approvedOfficerCount = allOfficerReportItems.filter((i) => i.data.status === 'Đã duyệt' || i.data.status === 'Đã xử lý').length;
  const rejectedOfficerCount = allOfficerReportItems.filter((i) => i.data.status === 'Từ chối').length;

  const filteredOfficerReports = allOfficerReportItems.filter((item) => {
    const status = item.data.status;
    if (officerReportViewFilter === 'pending' && !isPendingStatus(status)) return false;
    if (officerReportViewFilter === 'approved' && status !== 'Đã duyệt' && status !== 'Đã xử lý') return false;
    if (officerReportViewFilter === 'rejected' && status !== 'Từ chối') return false;

    if (officerRoleFilter !== 'all') {
      const rep = (item.data.reportedBy || '').toLowerCase();
      const role = (item.data.reporterRole || '').toLowerCase();
      const targetRole = officerRoleFilter.toLowerCase();
      if (!rep.includes(targetRole) && !role.includes(targetRole)) return false;
    }

    if (officerSearchTerm.trim()) {
      const term = officerSearchTerm.trim().toLowerCase();
      const sName = (item.data.studentName || '').toLowerCase();
      const grp = (item.data.group || '').toLowerCase();
      const rep = (item.data.reportedBy || '').toLowerCase();
      const content = item.itemType === 'violation'
        ? (item.data.content || '').toLowerCase()
        : ((item.data.title || '') + ' ' + (item.data.description || '')).toLowerCase();
      return sName.includes(term) || grp.includes(term) || rep.includes(term) || content.includes(term);
    }
    return true;
  });

  type CombinedScoreItem =
    | { itemType: 'violation'; data: Violation }
    | { itemType: 'achievement'; data: Achievement };

  const allScoreItems: CombinedScoreItem[] = [
    ...classViolations.map((v) => ({ itemType: 'violation' as const, data: v })),
    ...classAchievements.map((a) => ({ itemType: 'achievement' as const, data: a })),
  ].sort((a, b) => (b.data.date || '').localeCompare(a.data.date || ''));

  const approvedItemsCount = allScoreItems.filter((i) => i.data.status === 'Đã duyệt' || i.data.status === 'Đã xử lý').length;

  const totalDeductedPoints = classViolations.reduce((sum, v) => sum + (Number(v.pointsDeducted) || 0), 0);
  const totalBonusPoints = classAchievements.reduce((sum, a) => sum + (Number(a.pointsBonus) || 0), 0);

  const filteredScoreItems = allScoreItems.filter((item) => {
    if (scoreManageTab === 'violations' && item.itemType !== 'violation') return false;
    if (scoreManageTab === 'achievements' && item.itemType !== 'achievement') return false;
    if (scoreManageTab === 'pending' && !isPendingStatus(item.data.status)) return false;

    if (scoreSearchTerm.trim()) {
      const term = scoreSearchTerm.trim().toLowerCase();
      const sName = (item.data.studentName || '').toLowerCase();
      const sGroup = (item.data.group || '').toLowerCase();
      const content = (item.itemType === 'violation' ? item.data.content : (item.data.title + ' ' + (item.data.description || ''))).toLowerCase();
      const rep = (item.data.reportedBy || '').toLowerCase();
      return sName.includes(term) || sGroup.includes(term) || content.includes(term) || rep.includes(term);
    }
    return true;
  });

  // Today's attendance calculation (today or latest date with records)
  const actualTodayStr = new Date().toISOString().split('T')[0];
  const recordedDates = Array.from(new Set(attendance.map((a) => a.date))).sort().reverse();
  const todayStr = attendance.some((a) => a.date === actualTodayStr)
    ? actualTodayStr
    : (recordedDates[0] || actualTodayStr);

  const todayAttendance = attendance.filter((a) => a.date === todayStr);
  const isTodayRecorded = todayAttendance.length > 0;
  const presentCount = todayAttendance.filter((a) => a.status === 'present').length;
  const lateCount = todayAttendance.filter((a) => a.status === 'late').length;
  const excusedCount = todayAttendance.filter((a) => a.status === 'excused').length;
  const unexcusedCount = todayAttendance.filter((a) => a.status === 'unexcused').length;
  const totalAbsent = excusedCount + unexcusedCount;

  // Violations & achievements
  const totalViolations = violations.length;
  const totalAchievements = achievements.length;

  // Total weekly competition score
  const totalWeeklyScore = students.reduce((sum, s) => sum + s.weeklyScore, 0);

  // Top Student theo quy tắc chuẩn: Không vi phạm nề nếp và nhiều điểm cộng nhất xếp hạng nhất
  const statsMap = useMemo(() => {
    return getStudentStatsMap(students, violations, achievements, competitionLogs, attendance);
  }, [students, violations, achievements, competitionLogs, attendance]);

  const sortedStudents = useMemo(() => {
    return sortStudentsByDisciplineAndBonus(students, statsMap, (s) => s.totalScore ?? 100);
  }, [students, statsMap]);
  const topStudent = sortedStudents[0];

  // Group (Tổ) Scores Breakdown for Charts
  const groupScores = ['Tổ 1', 'Tổ 2', 'Tổ 3', 'Tổ 4'].map((groupName) => {
    const groupStudents = students.filter((s) => s.group === groupName);
    const count = groupStudents.length || 1;
    const totalPts = groupStudents.reduce((sum, s) => sum + s.totalScore, 0);
    const weeklyPts = groupStudents.reduce((sum, s) => sum + s.weeklyScore, 0);
    // Theo Điều 9 QĐ 88: Điểm trung bình làm tròn đến 1 chữ số thập phân
    const avgPts = Math.round((totalPts / count) * 10) / 10;

    return {
      group: groupName,
      'Điểm TB Tổ': avgPts,
      'Điểm Tuần': weeklyPts,
      'Sĩ số': count,
    };
  });

  return (
    <div className="space-y-6 pb-12 text-slate-900">
      {/* 1. VNEDU PEDAGOGICAL CLASS OVERVIEW HEADER CARD */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
        {/* Top Pedagogical Blue Banner Strip */}
        <div className="bg-[#0B5ED7] text-white px-5 sm:px-6 py-4 sm:py-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-blue-100">
                <span>Sở GD&ĐT An Giang</span>
                <span className="text-blue-300">·</span>
                <span>Trường THPT Quốc Thái</span>
                <span className="text-blue-300">·</span>
                <span className="tabular-nums">Năm học {classInfo.academicYear || '2026 - 2027'}</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white">
                Quản Lý Lớp Chủ Nhiệm {classInfo.name || '11A2'}
              </h2>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-blue-50">
                <span>
                  GVCN: <strong className="text-white font-bold">{classInfo.homeroomTeacher}</strong>
                </span>
                {classInfo.teacherPhone && (
                  <>
                    <span className="text-blue-300">·</span>
                    <span className="tabular-nums">
                      SĐT: <strong className="text-white font-semibold">{classInfo.teacherPhone}</strong>
                    </span>
                  </>
                )}
                <span className="text-blue-300">·</span>
                <span className="tabular-nums">
                  Sĩ số: <strong className="text-white font-semibold">{totalStudents} học sinh</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setIsTeacherProfileModalOpen(true)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-colors cursor-pointer"
                  title="Cập nhật thông tin cá nhân GVCN và lưu máy chủ"
                >
                  <Edit3 className="w-3 h-3" />
                  <span>Đổi thông tin</span>
                </button>
              </div>
            </div>

            {/* Primary Daily Teacher Actions */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateTab('attendance')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-blue-50 text-[#0B5ED7] text-xs sm:text-sm font-bold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>Điểm danh ngay</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('gradebook')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                title="Sổ điểm chi tiết các môn học theo Thông tư 22"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Sổ điểm (TT22)</span>
              </button>
              <button
                type="button"
                onClick={onOpenAddScore}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                title="Nhập điểm thi đua chi tiết theo tiêu chí QĐ 88"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Ghi điểm thi đua</span>
              </button>
            </div>
          </div>
        </div>

        {/* Clean Secondary Utility & Sync Strip */}
        <div className="px-5 sm:px-6 py-3 bg-[#F8FAFD] border-t border-slate-200/80 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenAddAchievement}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-emerald-800 text-xs font-semibold transition-colors cursor-pointer"
              title="Ghi nhận điểm cộng / khen thưởng học sinh"
            >
              <Star className="w-3.5 h-3.5 text-emerald-600" />
              <span>+ Điểm cộng</span>
            </button>
            <button
              type="button"
              onClick={onOpenAddViolation}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-300 text-rose-700 text-xs font-semibold transition-colors cursor-pointer"
              title="Ghi nhận điểm trừ / vi phạm nề nếp"
            >
              <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
              <span>- Điểm trừ</span>
            </button>
            <button
              type="button"
              onClick={() => setIsSmartImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 hover:border-indigo-300 text-indigo-800 text-xs font-semibold transition-colors cursor-pointer"
              title="Quét ảnh chụp hoặc dán danh sách học sinh vi phạm / khen thưởng để tự động cập nhật"
            >
              <ScanLine className="w-3.5 h-3.5 text-indigo-600" />
              <span>Quét ảnh / Dán DS</span>
            </button>
            <button
              type="button"
              onClick={() => setIsOfficerAppointmentModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-700 hover:text-[#0B5ED7] text-xs font-semibold transition-colors cursor-pointer"
              title="Bổ nhiệm Ban Cán bộ lớp & phân quyền báo cáo"
            >
              <Award className="w-3.5 h-3.5 text-[#0B5ED7]" />
              <span>Bổ nhiệm CBL ({classAppointments.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setIsGVCNModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-slate-700 hover:text-[#0B5ED7] text-xs font-semibold transition-colors cursor-pointer"
              title="Hồ sơ GVCN & Đồng bộ thông tin lớp"
            >
              <UserCheck className="w-3.5 h-3.5 text-[#0B5ED7]" />
              <span>Hồ sơ GVCN</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('guide')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-slate-500" />
              <span>Hướng dẫn QĐ 88</span>
            </button>
            <button
              type="button"
              onClick={handleResetScoring}
              disabled={isResettingScoring}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-600 hover:text-rose-700 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              title="Làm mới tất cả điểm cộng trừ về 100 điểm ban đầu"
            >
              <RotateCcw className={`w-3.5 h-3.5 ${isResettingScoring ? 'animate-spin' : ''}`} />
              <span>Làm mới 100đ</span>
            </button>
          </div>

          {/* Subtle Auto-Save & Cloud Sync Status */}
          <div className="flex flex-wrap items-center gap-2.5 text-xs text-slate-600 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="truncate max-w-[260px]">
                {syncFeedback || autoSaveMessage || (lastSyncedTime
                  ? `Đã đồng bộ lúc ${new Date(lastSyncedTime).toLocaleTimeString('vi-VN')}`
                  : `Tự lưu lúc ${lastAutoSavedAt || 'vừa xong'}`)}
              </span>
            </span>
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isManualSyncing || cloudSyncStatus === 'syncing'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-300 text-[#0B5ED7] font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
              title="Đồng bộ hai chiều với máy chủ đám mây"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  isManualSyncing || cloudSyncStatus === 'syncing' ? 'animate-spin' : ''
                }`}
              />
              <span>{isManualSyncing || cloudSyncStatus === 'syncing' ? 'Đang đồng bộ...' : 'Đồng bộ ngay'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* 2. KHỐI QUẢN LÝ CHÍNH: 3 THẺ ĐỘC LẬP (ĐIỂM DANH - THI ĐUA - BÁO CÁO CÁN BỘ LỚP) */}
      <section aria-label="Khối quản lý chính" className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 tracking-tight">
            Khối quản lý trọng tâm · Lớp {classInfo.name || '11A2'}
          </h3>
          <button
            type="button"
            onClick={() => onNavigateTab('reports')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B5ED7] hover:underline cursor-pointer"
          >
            <span>Xuất báo cáo tuần / tháng</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* THẺ ĐỘC LẬP 1: ĐIỂM DANH */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-[#0B5ED7]/45 transition-colors flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-[#0B5ED7] flex items-center justify-center shrink-0">
                    <ClipboardCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-[15px] font-bold text-slate-950 leading-tight">
                      Điểm danh
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      Ngày {todayStr}
                    </p>
                  </div>
                </div>
                <span
                  className={`text-xs font-bold tabular-nums px-2 py-0.5 rounded-md border shrink-0 ${
                    isTodayRecorded
                      ? totalAbsent === 0
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-amber-50 text-amber-900 border-amber-200'
                      : 'bg-slate-100 text-slate-700 border-slate-200'
                  }`}
                >
                  {isTodayRecorded
                    ? `${Math.round(((presentCount + lateCount) / (totalStudents || 1)) * 100)}% có mặt`
                    : 'Chưa ghi'}
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2 p-2.5 rounded-xl bg-[#F4F7FB] border border-slate-200/70 text-center">
                <div>
                  <span className="text-[11px] font-medium text-slate-500 block">Sĩ số</span>
                  <span className="text-base font-extrabold text-slate-950 tabular-nums">{totalStudents}</span>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-emerald-700 block">Có mặt</span>
                  <span className="text-base font-extrabold text-emerald-700 tabular-nums">
                    {isTodayRecorded ? presentCount : totalStudents}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-amber-700 block">Đi trễ</span>
                  <span className="text-base font-extrabold text-amber-700 tabular-nums">{lateCount}</span>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-rose-700 block">Vắng</span>
                  <span className="text-base font-extrabold text-rose-700 tabular-nums">{totalAbsent}</span>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {unexcusedCount > 0 ? (
                  <span className="text-rose-700 font-semibold">
                    Có {unexcusedCount} học sinh vắng không phép (-10đ theo QĐ 88).
                  </span>
                ) : excusedCount > 0 ? (
                  <span className="text-[#0B5ED7] font-medium">
                    Có {excusedCount} học sinh vắng có phép đã xác nhận.
                  </span>
                ) : (
                  <span className="text-emerald-700 font-medium">
                    Chuyên cần ổn định, không có học sinh vắng không phép.
                  </span>
                )}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('attendance')}
                className="flex-1 py-2.5 px-3.5 rounded-lg bg-[#0B5ED7] hover:bg-[#094DB2] text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ClipboardCheck className="w-4 h-4" />
                <span>Mở sổ điểm danh</span>
              </button>
            </div>
          </div>

          {/* THẺ ĐỘC LẬP 2: THI ĐUA */}
          <div className="bg-white rounded-2xl border border-slate-200/90 p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] hover:border-[#0B5ED7]/45 transition-colors flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-[#0B5ED7] flex items-center justify-center shrink-0">
                    <Trophy className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-[15px] font-bold text-slate-950 leading-tight">
                      Thi đua
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Quyết định 88/QĐ-THPTQT
                    </p>
                  </div>
                </div>
                <span className="text-xs font-bold tabular-nums px-2 py-0.5 rounded-md bg-blue-50 text-[#0B5ED7] border border-blue-200 shrink-0">
                  {totalWeeklyScore >= 0 ? `+${totalWeeklyScore}` : totalWeeklyScore}đ tuần
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#F4F7FB] border border-slate-200/70 text-center">
                <div>
                  <span className="text-[11px] font-medium text-emerald-700 block">Điểm cộng</span>
                  <span className="text-base font-extrabold text-emerald-700 tabular-nums">+{totalBonusPoints}đ</span>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-rose-700 block">Điểm trừ</span>
                  <span className="text-base font-extrabold text-rose-700 tabular-nums">-{totalDeductedPoints}đ</span>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-slate-600 block">Dẫn đầu</span>
                  <span className="text-base font-extrabold text-[#0B5ED7] tabular-nums">{topStudent?.totalScore || 100}đ</span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 text-xs text-slate-600">
                <span className="truncate">
                  Top 1 lớp: <strong className="text-slate-950 font-bold">{topStudent?.fullName || 'Chưa cập nhật'}</strong>
                </span>
                <span className="text-slate-500 font-medium shrink-0">{topStudent?.group || 'Tổ 1'}</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigateTab('competition')}
                className="flex-1 py-2.5 px-3 rounded-lg bg-[#0B5ED7] hover:bg-[#094DB2] text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trophy className="w-4 h-4" />
                <span>Bảng xếp hạng</span>
              </button>
              <button
                type="button"
                onClick={onOpenAddAchievement}
                className="py-2.5 px-2.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 font-bold text-xs transition-colors cursor-pointer"
                title="Ghi nhận điểm cộng nhanh"
              >
                + Cộng
              </button>
              <button
                type="button"
                onClick={onOpenAddViolation}
                className="py-2.5 px-2.5 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-bold text-xs transition-colors cursor-pointer"
                title="Ghi nhận điểm trừ nhanh"
              >
                - Trừ
              </button>
            </div>
          </div>

          {/* THẺ ĐỘC LẬP 3: BÁO CÁO CÁN BỘ LỚP */}
          <div className={`bg-white rounded-2xl border p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] transition-colors flex flex-col justify-between gap-4 ${
            pendingOfficerCount > 0
              ? 'border-[#0B5ED7]/45 ring-1 ring-blue-100'
              : 'border-slate-200/90 hover:border-[#0B5ED7]/45'
          }`}>
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-[#0B5ED7] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-[15px] font-bold text-slate-950 leading-tight">
                      Báo cáo cán bộ lớp
                    </h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Ban cán sự & Đội Sao đỏ
                    </p>
                  </div>
                </div>
                <span
                  className={`text-xs font-bold tabular-nums px-2 py-0.5 rounded-md border shrink-0 ${
                    pendingOfficerCount > 0
                      ? 'bg-amber-50 text-amber-950 border-amber-300'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  }`}
                >
                  {pendingOfficerCount > 0 ? `${pendingOfficerCount} chờ duyệt` : 'Đã duyệt hết'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#F4F7FB] border border-slate-200/70 text-center">
                <div>
                  <span className="text-[11px] font-medium text-amber-800 block">Chờ duyệt</span>
                  <span className="text-base font-extrabold text-amber-700 tabular-nums">{pendingOfficerCount}</span>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-emerald-700 block">Đã duyệt</span>
                  <span className="text-base font-extrabold text-emerald-700 tabular-nums">{approvedOfficerCount}</span>
                </div>
                <div>
                  <span className="text-[11px] font-medium text-slate-600 block">Cán bộ lớp</span>
                  <span className="text-base font-extrabold text-[#0B5ED7] tabular-nums">{classAppointments.length}</span>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                {pendingOfficerCount > 0 ? (
                  <span className="text-slate-900 font-semibold">
                    Có <strong className="text-[#0B5ED7]">{pendingOfficerCount} báo cáo mới</strong> từ Ban cán sự đang chờ GVCN xem xét phê duyệt.
                  </span>
                ) : (
                  <span className="text-emerald-700 font-medium">
                    Toàn bộ đề xuất từ Ban cán sự lớp đã được phê duyệt đồng bộ.
                  </span>
                )}
              </p>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setOfficerReportViewFilter('pending');
                  const el = document.getElementById('pending-officer-reports-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className="flex-1 py-2.5 px-3 rounded-lg bg-[#0B5ED7] hover:bg-[#094DB2] text-white font-semibold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{pendingOfficerCount > 0 ? `Duyệt ngay (${pendingOfficerCount})` : 'Xem hàng chờ duyệt'}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsClassOfficerModalOpen(true)}
                className="py-2.5 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0B5ED7] font-semibold text-xs transition-colors cursor-pointer whitespace-nowrap"
                title="Tạo nhanh báo cáo thay mặt Ban cán sự lớp"
              >
                + Nhập mới
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 3. TRUNG TÂM PHÊ DUYỆT: BÁO CÁO CHỜ DUYỆT TỪ BAN CÁN SỰ LỚP */}
      <section
        id="pending-officer-reports-section"
        aria-label="Phê duyệt báo cáo từ Ban cán sự lớp"
        className="bg-white rounded-2xl border border-[#0B5ED7]/30 shadow-[0_2px_8px_rgba(11,94,215,0.06)] overflow-hidden scroll-mt-20"
      >
        {/* High-Clarity Pedagogical Section Header */}
        <div className="px-5 sm:px-6 py-4 bg-[#EFF6FF] border-b border-blue-200/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#0B5ED7] text-white flex items-center justify-center shrink-0 shadow-xs">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h3 className="text-base sm:text-lg font-extrabold text-slate-950 tracking-tight">
                  Phê duyệt báo cáo từ Ban cán sự lớp
                </h3>
                {pendingOfficerCount > 0 ? (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-950 border border-amber-300 text-xs font-bold tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-amber-700" />
                    <span>{pendingOfficerCount} báo cáo chờ duyệt</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-900 border border-emerald-300 text-xs font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Đã duyệt toàn bộ</span>
                  </span>
                )}
              </div>
              <p className="text-xs sm:text-[13px] text-slate-600 mt-1">
                Danh sách vi phạm và thành tích do Lớp trưởng, Lớp phó, Tổ trưởng và Đội Sao đỏ gửi lên để GVCN kiểm tra và phê duyệt vào sổ thi đua.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isManualSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white hover:bg-blue-50 text-slate-800 border border-slate-200 hover:border-blue-300 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
              title="Đồng bộ tức thì toàn bộ báo cáo từ Cán bộ lớp"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#0B5ED7] ${isManualSyncing ? 'animate-spin' : ''}`} />
              <span>{isManualSyncing ? 'Đang tải...' : 'Làm mới báo cáo'}</span>
            </button>
            <button
              type="button"
              onClick={() => setIsClassOfficerModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B5ED7] hover:bg-[#094DB2] text-white font-semibold text-xs transition-colors cursor-pointer"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Nhập báo cáo mới</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('officer_portal')}
              className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-white hover:bg-slate-50 text-[#0B5ED7] border border-blue-200 text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>Sổ báo cáo</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* Sync feedback banner if available */}
          {syncFeedback && (
            <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{syncFeedback}</span>
              </div>
              <button
                type="button"
                onClick={() => setSyncFeedback(null)}
                className="text-slate-500 hover:text-slate-800 cursor-pointer px-1"
              >
                ✕
              </button>
            </div>
          )}

          {/* Segmented Status Filter & Search Bar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-slate-200/80">
            {/* Clean Segmented Tabs */}
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#F4F7FB] border border-slate-200/90 overflow-x-auto scrollbar-none">
              <button
                type="button"
                onClick={() => setOfficerReportViewFilter('pending')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 tabular-nums ${
                  officerReportViewFilter === 'pending'
                    ? 'bg-[#0B5ED7] text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-white hover:text-[#0B5ED7]'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>Chờ duyệt ({pendingOfficerCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setOfficerReportViewFilter('approved')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 tabular-nums ${
                  officerReportViewFilter === 'approved'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-white hover:text-emerald-700'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Đã duyệt ({approvedOfficerCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setOfficerReportViewFilter('rejected')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1.5 tabular-nums ${
                  officerReportViewFilter === 'rejected'
                    ? 'bg-slate-700 text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-white hover:text-slate-950'
                }`}
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Từ chối ({rejectedOfficerCount})</span>
              </button>
              <button
                type="button"
                onClick={() => setOfficerReportViewFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  officerReportViewFilter === 'all'
                    ? 'bg-slate-900 text-white shadow-2xs'
                    : 'text-slate-700 hover:bg-white hover:text-slate-950'
                }`}
              >
                <span>Tất cả ({allOfficerReportItems.length})</span>
              </button>
            </div>

            {/* Role Filter & Search Input */}
            <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
              <select
                value={officerRoleFilter}
                onChange={(e) => setOfficerRoleFilter(e.target.value)}
                className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-800 text-xs font-semibold outline-none focus:border-[#0B5ED7] cursor-pointer"
                title="Lọc theo chức danh cán bộ lớp"
              >
                <option value="all">Tất cả chức danh</option>
                <option value="lớp trưởng">Lớp trưởng</option>
                <option value="lớp phó học tập">Lớp phó học tập</option>
                <option value="lớp phó kỷ luật">Lớp phó kỷ luật</option>
                <option value="lớp phó lao động">Lớp phó lao động</option>
                <option value="lớp phó phong trào">Lớp phó phong trào</option>
                <option value="tổ trưởng tổ 1">Tổ trưởng Tổ 1</option>
                <option value="tổ trưởng tổ 2">Tổ trưởng Tổ 2</option>
                <option value="tổ trưởng tổ 3">Tổ trưởng Tổ 3</option>
                <option value="tổ trưởng tổ 4">Tổ trưởng Tổ 4</option>
                <option value="sao đỏ">Sao đỏ / Ban thi đua</option>
              </select>

              <div className="relative flex-1 sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Tìm tên học sinh, lỗi, người báo..."
                  value={officerSearchTerm}
                  onChange={(e) => setOfficerSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-7 py-2 rounded-lg bg-white border border-slate-200 text-xs text-slate-900 placeholder-slate-400 outline-none focus:border-[#0B5ED7] focus:ring-2 focus:ring-blue-100 font-medium"
                />
                {officerSearchTerm && (
                  <button
                    type="button"
                    onClick={() => setOfficerSearchTerm('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 text-xs cursor-pointer"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* High-Contrast Pending / Processed Report List */}
          {filteredOfficerReports.length === 0 ? (
            <div className="p-8 rounded-xl bg-[#F8FAFD] border border-slate-200/80 text-center space-y-2.5">
              <div className="w-11 h-11 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <p className="text-sm font-bold text-slate-900">
                {officerReportViewFilter === 'pending'
                  ? 'Không có báo cáo nào từ Ban cán sự lớp đang chờ duyệt'
                  : 'Không tìm thấy báo cáo nào phù hợp với bộ lọc'}
              </p>
              <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">
                {officerReportViewFilter === 'pending'
                  ? 'Tất cả đề xuất trừ điểm vi phạm và cộng điểm thưởng từ cán bộ lớp đã được xử lý. Nhấn "Làm mới báo cáo" để cập nhật ngay khi có báo cáo mới.'
                  : 'Thầy có thể chuyển sang tab "Tất cả" hoặc xóa từ khóa tìm kiếm để xem đầy đủ lịch sử báo cáo.'}
              </p>
              <div className="pt-2 flex items-center justify-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleManualSync}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B5ED7] hover:bg-[#094DB2] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Kiểm tra báo cáo mới</span>
                </button>
                {officerReportViewFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setOfficerReportViewFilter('all')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <span>Xem tất cả ({allOfficerReportItems.length})</span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredOfficerReports.map((item) => {
                const isViolation = item.itemType === 'violation';
                const v = isViolation ? (item.data as Violation) : null;
                const a = !isViolation ? (item.data as Achievement) : null;
                const isPending = isPendingStatus(item.data.status);
                const isApproved = item.data.status === 'Đã duyệt' || item.data.status === 'Đã xử lý';
                const isRejected = item.data.status === 'Từ chối';

                if (isViolation && v) {
                  const matchedStudent = students.find(
                    (s) => s.id === v.studentId || s.fullName === v.studentName
                  );
                  return (
                    <article
                      key={v.id}
                      className={`p-4 sm:p-5 rounded-xl bg-white border transition-colors flex flex-col justify-between gap-4 ${
                        isPending
                          ? 'border-slate-300 shadow-[0_1px_4px_rgba(15,23,42,0.06)] hover:border-[#0B5ED7]/60'
                          : 'border-slate-200/90 hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Student Identity Row (High Contrast) + Point Delta */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-[15px] font-extrabold text-slate-950 tracking-tight">
                                {v.studentName}
                              </h4>
                              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                                {matchedStudent?.studentCode ? `${matchedStudent.studentCode} · ` : ''}
                                {v.group || matchedStudent?.group || 'Lớp 11A2'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 flex-wrap">
                              <span className="font-semibold text-rose-700">Đề xuất trừ điểm</span>
                              <span>·</span>
                              <span className="tabular-nums">{v.date}</span>
                              <span>·</span>
                              {isPending && (
                                <span className="font-bold text-amber-800">Chờ GVCN duyệt</span>
                              )}
                              {isApproved && (
                                <span className="font-bold text-emerald-700">Đã phê duyệt</span>
                              )}
                              {isRejected && (
                                <span className="font-semibold text-slate-500">Đã từ chối</span>
                              )}
                            </div>
                          </div>

                          <div className="px-2.5 py-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm font-extrabold tabular-nums shrink-0 leading-none">
                            -{v.pointsDeducted}đ
                          </div>
                        </div>

                        {/* Report Content Box */}
                        <div className="p-3 rounded-lg bg-[#F8FAFD] border border-slate-200/80 space-y-1">
                          <p className="text-[13px] font-semibold text-slate-900 leading-relaxed">
                            {v.content}
                          </p>
                          {v.note && v.note !== v.content && (
                            <p className="text-xs text-slate-600">
                              Ghi chú: {v.note}
                            </p>
                          )}
                        </div>

                        {/* Reporter & Evidence Metadata */}
                        <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-slate-600">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#0B5ED7] shrink-0" />
                            <span className="truncate">
                              Người báo: <strong className="text-slate-900 font-semibold">{v.reportedBy}</strong> · {v.reporterRole || 'Cán bộ lớp'}
                            </span>
                          </div>

                          {v.proofImageUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setViewingMedia({
                                  url: v.proofImageUrl!,
                                  title: `Minh chứng vi phạm: ${v.studentName}`,
                                  subtitle: `${v.type} · ${v.content}`,
                                  date: v.date,
                                  author: `${v.reportedBy} (${v.reporterRole || 'Cán bộ lớp'})`,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0B5ED7] font-semibold text-xs transition-colors cursor-pointer shrink-0"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              <span>Ảnh minh chứng</span>
                            </button>
                          )}
                        </div>

                        {isApproved && v.approvedBy && (
                          <div className="text-[11px] text-emerald-700 font-medium">
                            Đã duyệt bởi {v.approvedBy} {v.approvedAt ? `(${v.approvedAt})` : ''}
                          </div>
                        )}
                      </div>

                      {/* Clear High-Contrast Action Bar */}
                      <div className="flex items-center gap-2 pt-3 border-t border-slate-200/80 flex-wrap">
                        {isPending ? (
                          <>
                            <button
                              type="button"
                              onClick={() => approveViolation(v.id)}
                              className="flex-1 py-2 px-3.5 rounded-lg bg-[#0B5ED7] hover:bg-[#094DB2] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer min-w-[140px]"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Phê duyệt (-{v.pointsDeducted}đ)</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRequestEditViolation(v)}
                              className="py-2 px-3 rounded-lg bg-white hover:bg-blue-50 border border-slate-300 text-slate-800 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                              title="Sửa điểm trừ hoặc nội dung trước khi duyệt"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#0B5ED7]" />
                              <span>Sửa</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => rejectViolation(v.id)}
                              className="py-2 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                              title="Từ chối báo cáo"
                            >
                              <XCircle className="w-3.5 h-3.5 text-slate-500" />
                              <span>Từ chối</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Xóa hoàn toàn báo cáo vi phạm của học sinh ${v.studentName} do CBL báo cáo sai?`)) {
                                  deleteViolation(v.id);
                                }
                              }}
                              className="p-2 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-rose-600 transition-colors cursor-pointer"
                              title="Xóa báo cáo sai"
                              aria-label="Xóa báo cáo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRequestEditViolation(v)}
                              className="py-1.5 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                              <span>Sửa điểm</span>
                            </button>
                            {isApproved ? (
                              <button
                                type="button"
                                onClick={() => rejectViolation(v.id)}
                                className="py-1.5 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold border border-amber-200 transition-colors cursor-pointer flex items-center gap-1"
                                title="Hủy duyệt và hoàn lại điểm cho học sinh"
                              >
                                <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                                <span>Hủy duyệt / Hoàn điểm</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => approveViolation(v.id)}
                                className="py-1.5 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#0B5ED7] text-xs font-semibold border border-blue-200 transition-colors cursor-pointer flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Duyệt lại (-{v.pointsDeducted}đ)</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Xóa vĩnh viễn báo cáo vi phạm của học sinh ${v.studentName}?`)) {
                                  deleteViolation(v.id);
                                }
                              }}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer ml-auto"
                              title="Xóa vĩnh viễn"
                              aria-label="Xóa vĩnh viễn"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                }

                if (a) {
                  const isWholeClass = a.group === 'Toàn lớp' || a.studentName === 'Tập thể Lớp' || a.pointsBonus === 0;
                  const matchedStudent = students.find(
                    (s) => s.id === a.studentId || s.fullName === a.studentName
                  );
                  return (
                    <article
                      key={a.id}
                      className={`p-4 sm:p-5 rounded-xl bg-white border transition-colors flex flex-col justify-between gap-4 ${
                        isPending
                          ? 'border-slate-300 shadow-[0_1px_4px_rgba(15,23,42,0.06)] hover:border-[#0B5ED7]/60'
                          : 'border-slate-200/90 hover:border-slate-300'
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Student Identity Row (High Contrast) + Point Delta */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <h4 className="text-[15px] font-extrabold text-slate-950 tracking-tight">
                                {a.studentName}
                              </h4>
                              <span className="text-xs font-semibold text-slate-600 tabular-nums">
                                {matchedStudent?.studentCode ? `${matchedStudent.studentCode} · ` : ''}
                                {a.group || matchedStudent?.group || 'Lớp 11A2'}
                              </span>
                            </div>
                            <div className="flex items-center gap-2 text-xs font-medium text-slate-500 flex-wrap">
                              <span className="font-semibold text-emerald-700">
                                {isWholeClass ? 'Ghi nhận nề nếp tập thể' : 'Đề xuất khen thưởng'}
                              </span>
                              <span>·</span>
                              <span className="tabular-nums">{a.date}</span>
                              <span>·</span>
                              {isPending && (
                                <span className="font-bold text-amber-800">Chờ GVCN duyệt</span>
                              )}
                              {isApproved && (
                                <span className="font-bold text-emerald-700">Đã phê duyệt</span>
                              )}
                              {isRejected && (
                                <span className="font-semibold text-slate-500">Đã từ chối</span>
                              )}
                            </div>
                          </div>

                          <div
                            className={`px-2.5 py-1.5 rounded-lg border text-sm font-extrabold tabular-nums shrink-0 leading-none ${
                              isWholeClass
                                ? 'bg-blue-50 border-blue-200 text-[#0B5ED7]'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            }`}
                          >
                            {isWholeClass ? '0đ' : `+${a.pointsBonus}đ`}
                          </div>
                        </div>

                        {/* Report Content Box */}
                        <div className="p-3 rounded-lg bg-[#F8FAFD] border border-slate-200/80 space-y-1">
                          <p className="text-[13px] font-semibold text-slate-900 leading-relaxed">
                            {a.title}
                          </p>
                          {a.description && (
                            <p className="text-xs text-slate-600 line-clamp-2">
                              {a.description}
                            </p>
                          )}
                        </div>

                        {/* Reporter & Evidence Metadata */}
                        <div className="flex items-center justify-between gap-2 flex-wrap text-xs text-slate-600">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#0B5ED7] shrink-0" />
                            <span className="truncate">
                              Người đề xuất: <strong className="text-slate-900 font-semibold">{a.reportedBy || 'Cán bộ lớp'}</strong> · {a.reporterRole || 'Cán bộ lớp'}
                            </span>
                          </div>

                          {a.proofImageUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setViewingMedia({
                                  url: a.proofImageUrl!,
                                  title: `Minh chứng khen thưởng: ${a.studentName}`,
                                  subtitle: `${a.category} · ${a.title}`,
                                  date: a.date,
                                  author: `${a.reportedBy || 'CBL'} (${a.reporterRole || 'Cán bộ lớp'})`,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0B5ED7] font-semibold text-xs transition-colors cursor-pointer shrink-0"
                            >
                              <Camera className="w-3.5 h-3.5" />
                              <span>Ảnh minh chứng</span>
                            </button>
                          )}
                        </div>

                        {isApproved && a.approvedBy && (
                          <div className="text-[11px] text-emerald-700 font-medium">
                            Đã duyệt bởi {a.approvedBy} {a.approvedAt ? `(${a.approvedAt})` : ''}
                          </div>
                        )}
                      </div>

                      {/* Clear High-Contrast Action Bar */}
                      <div className="flex items-center gap-2 pt-3 border-t border-slate-200/80 flex-wrap">
                        {isPending ? (
                          <>
                            <button
                              type="button"
                              onClick={() => approveAchievement(a.id)}
                              className="flex-1 py-2 px-3.5 rounded-lg bg-[#0B5ED7] hover:bg-[#094DB2] text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer min-w-[140px]"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>{isWholeClass ? 'Phê duyệt (0đ)' : `Phê duyệt (+${a.pointsBonus}đ)`}</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRequestEditAchievement(a)}
                              className="py-2 px-3 rounded-lg bg-white hover:bg-blue-50 border border-slate-300 text-slate-800 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                              title="Sửa điểm thưởng trước khi duyệt"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-[#0B5ED7]" />
                              <span>Sửa</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => rejectAchievement(a.id)}
                              className="py-2 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-slate-700 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                              title="Từ chối khen thưởng"
                            >
                              <XCircle className="w-3.5 h-3.5 text-slate-500" />
                              <span>Từ chối</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Xóa hoàn toàn đề xuất khen thưởng của học sinh ${a.studentName} do báo cáo sai?`)) {
                                  deleteAchievement(a.id);
                                }
                              }}
                              className="p-2 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-rose-600 transition-colors cursor-pointer"
                              title="Xóa đề xuất sai"
                              aria-label="Xóa đề xuất"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleRequestEditAchievement(a)}
                              className="py-1.5 px-3 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-slate-500" />
                              <span>Sửa điểm</span>
                            </button>
                            {isApproved ? (
                              <button
                                type="button"
                                onClick={() => rejectAchievement(a.id)}
                                className="py-1.5 px-3 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-semibold border border-amber-200 transition-colors cursor-pointer flex items-center gap-1"
                                title="Hủy duyệt và thu hồi điểm thưởng"
                              >
                                <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                                <span>Hủy duyệt / Thu hồi</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => approveAchievement(a.id)}
                                className="py-1.5 px-3 rounded-lg bg-blue-50 hover:bg-blue-100 text-[#0B5ED7] text-xs font-semibold border border-blue-200 transition-colors cursor-pointer flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>Duyệt lại (+{a.pointsBonus}đ)</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Xóa vĩnh viễn khen thưởng của học sinh ${a.studentName}?`)) {
                                  deleteAchievement(a.id);
                                }
                              }}
                              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer ml-auto"
                              title="Xóa vĩnh viễn"
                              aria-label="Xóa vĩnh viễn"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </article>
                  );
                }
                return null;
              })}
            </div>
          )}
        </div>
      </section>

      {/* 4. BAN CÁN BỘ LỚP & ĐỒNG BỘ PHÂN QUYỀN BÁO CÁO */}
      <section className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-[0_1px_3px_rgba(15,23,42,0.04)] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/80">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-100 text-[#0B5ED7] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base font-bold text-slate-950 tracking-tight">
                  Ban Cán Bộ Lớp & Phân Quyền Báo Cáo
                </h3>
                <span className="px-2 py-0.5 rounded-md bg-blue-50 text-[#0B5ED7] font-bold border border-blue-200 text-xs tabular-nums">
                  {classAppointments.length}/13 vị trí đã chuẩn y
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Học sinh được GVCN bổ nhiệm sẽ có quyền đăng nhập Cổng Cán Bộ Lớp để điểm danh và gửi báo cáo thi đua.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap sm:flex-nowrap">
            {/* View Mode Toggle */}
            <div className="flex items-center p-0.5 bg-[#F4F7FB] rounded-lg border border-slate-200 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setOfficerViewMode('list')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                  officerViewMode === 'list'
                    ? 'bg-white text-[#0B5ED7] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Danh sách</span>
              </button>
              <button
                type="button"
                onClick={() => setOfficerViewMode('grid')}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md transition-colors cursor-pointer ${
                  officerViewMode === 'grid'
                    ? 'bg-white text-[#0B5ED7] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Lưới thẻ</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsOfficerAppointmentModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B5ED7] hover:bg-[#094DB2] text-white text-xs font-semibold transition-colors cursor-pointer"
            >
              <Award className="w-4 h-4" />
              <span>Quản lý bổ nhiệm</span>
            </button>

            <button
              type="button"
              onClick={() => setIsOfficerSectionOpen(!isOfficerSectionOpen)}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
              title={isOfficerSectionOpen ? 'Thu gọn' : 'Mở rộng'}
            >
              {isOfficerSectionOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {isOfficerSectionOpen && (
          <>
            {classAppointments.length > 0 ? (
              officerViewMode === 'list' ? (
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F4F7FB] border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                          <th className="py-3 px-3.5 w-12 text-center">STT</th>
                          <th className="py-3 px-3.5 w-44">Chức vụ</th>
                          <th className="py-3 px-4 w-52">Học sinh đảm nhiệm</th>
                          <th className="py-3 px-3.5">Nhiệm vụ phụ trách</th>
                          <th className="py-3 px-3.5 w-32 text-center">Quyền báo cáo</th>
                          <th className="py-3 px-3.5 w-32 text-center">Chuẩn y</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-xs">
                        {classAppointments.map((app, index) => (
                          <tr
                            key={app.id}
                            className="hover:bg-blue-50/40 transition-colors"
                          >
                            <td className="py-3 px-3.5 text-center font-semibold text-slate-500 tabular-nums">
                              {index + 1}
                            </td>
                            <td className="py-3 px-3.5">
                              <span className="inline-flex items-center px-2.5 py-1 rounded-md font-bold text-[11px] bg-blue-50 text-[#0B5ED7] border border-blue-200/80">
                                {app.role}
                              </span>
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-950">{app.studentName}</div>
                              <div className="text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5 tabular-nums">
                                <span className="font-mono">{app.studentCode}</span>
                                {app.group && (
                                  <>
                                    <span>·</span>
                                    <span className="text-[#0B5ED7] font-semibold">{app.group}</span>
                                  </>
                                )}
                              </div>
                            </td>
                            <td className="py-3 px-3.5">
                              <p className="text-slate-600 text-xs line-clamp-1">
                                {app.responsibilities || 'Chịu trách nhiệm theo dõi nề nếp và gửi báo cáo cho GVCN.'}
                              </p>
                            </td>
                            <td className="py-3 px-3.5 text-center">
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold text-xs">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                <span>Đã cấp quyền</span>
                              </span>
                            </td>
                            <td className="py-3 px-3.5 text-center text-[11px] text-slate-500 tabular-nums">
                              {app.appointedAt}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Compact List View */}
                  <div className="block md:hidden divide-y divide-slate-100">
                    {classAppointments.map((app, index) => (
                      <div key={app.id} className="p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-400 tabular-nums">#{index + 1}</span>
                            <span className="px-2 py-0.5 rounded-md font-bold text-[11px] bg-blue-50 text-[#0B5ED7] border border-blue-200/80">
                              {app.role}
                            </span>
                          </div>
                          <span className="text-[11px] font-semibold text-emerald-700">Đã cấp quyền</span>
                        </div>
                        <div className="flex items-baseline justify-between gap-2">
                          <h4 className="font-bold text-slate-950 text-sm">{app.studentName}</h4>
                          <span className="text-[11px] font-mono text-slate-500 tabular-nums">{app.studentCode}</span>
                        </div>
                        <p className="text-xs text-slate-600 line-clamp-2">
                          {app.responsibilities || 'Theo dõi nề nếp và gửi báo cáo cho GVCN.'}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                  {classAppointments.map((app) => (
                    <div
                      key={app.id}
                      className="p-4 rounded-xl border border-slate-200 bg-white hover:border-[#0B5ED7]/45 transition-colors flex flex-col justify-between gap-2.5"
                    >
                      <div className="space-y-1">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-blue-50 text-[#0B5ED7] border border-blue-200/80 font-bold text-[11px]">
                          {app.role}
                        </span>
                        <h4 className="text-sm font-bold text-slate-950 line-clamp-1 pt-0.5">
                          {app.studentName}
                        </h4>
                        <p className="text-xs text-slate-500 tabular-nums">
                          {app.studentCode}{app.group ? ` · ${app.group}` : ''}
                        </p>
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2">
                        {app.responsibilities || 'Theo dõi nề nếp và gửi báo cáo cho GVCN.'}
                      </p>
                      <div className="flex items-center justify-between text-[11px] text-slate-500 pt-2 border-t border-slate-100 tabular-nums">
                        <span>Chuẩn y: {app.appointedAt}</span>
                        <span className="text-emerald-700 font-semibold">Đã cấp quyền</span>
                      </div>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div className="p-6 text-center bg-[#F8FAFD] rounded-xl border border-dashed border-slate-300 space-y-2">
                <Award className="w-9 h-9 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-800">Chưa có cán bộ lớp nào được bổ nhiệm</p>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  GVCN nhấn nút bên dưới để bổ nhiệm Lớp trưởng, Lớp phó, Tổ trưởng và Đội Sao đỏ để phân quyền ghi nhận báo cáo.
                </p>
                <button
                  type="button"
                  onClick={() => setIsOfficerAppointmentModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 mt-2 rounded-lg bg-[#0B5ED7] hover:bg-[#094DB2] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Award className="w-4 h-4" />
                  <span>Bổ nhiệm cán bộ lớp ngay</span>
                </button>
              </div>
            )}
          </>
        )}
      </section>

      {/* 5. DEDICATED SCORE MANAGEMENT PANEL: XEM, SỬA HOẶC XÓA ĐIỂM TRỪ & ĐIỂM THƯỞNG CHO GVCN */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] overflow-hidden">
        {/* Clean VNEDU Pedagogical Blue Header */}
        <div className="p-5 sm:p-6 bg-[#0B5ED7] text-white flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-blue-100 font-medium">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Quyền GVCN {classInfo.homeroomTeacher}</span>
              <span>·</span>
              <span className="tabular-nums">{allScoreItems.length} mục điểm đã ghi nhận</span>
            </div>
            <h3 className="text-lg font-extrabold text-white tracking-tight">
              Sổ quản lý & điều chỉnh điểm thi đua
            </h3>
            <p className="text-xs text-blue-100 leading-relaxed max-w-3xl">
              Cho phép GVCN xem, điều chỉnh điểm cộng/trừ hoặc xóa bản ghi sai để bảo đảm tính chính xác tuyệt đối của bảng điểm thi đua lớp.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={() => onOpenAddViolation()}
              className="px-3 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1.5"
              title="Ghi thêm điểm trừ vi phạm"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>+ Ghi điểm trừ</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAddAchievement()}
              className="px-3 py-2 rounded-lg bg-white hover:bg-blue-50 text-[#0B5ED7] font-bold text-xs transition-colors cursor-pointer flex items-center gap-1.5"
              title="Cộng thêm điểm thưởng"
            >
              <Star className="w-3.5 h-3.5" />
              <span>+ Ghi điểm thưởng</span>
            </button>
            <button
              type="button"
              onClick={() => setIsScoreManagerOpen(!isScoreManagerOpen)}
              className="p-2 rounded-lg bg-white/15 hover:bg-white/25 text-white transition-colors cursor-pointer"
              title={isScoreManagerOpen ? 'Thu gọn' : 'Mở rộng'}
            >
              {isScoreManagerOpen ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {isScoreManagerOpen && (
          <div className="p-5 sm:p-6 space-y-4">
            {/* Score Edit Permission Status Pill */}
            <div className={`p-3 rounded-2xl border flex items-center justify-between gap-3 text-xs ${
              canCurrentUserEditScores
                ? 'bg-emerald-50/70 border-emerald-300 text-emerald-900'
                : 'bg-amber-50/70 border-amber-300 text-amber-900'
            }`}>
              <div className="flex items-center gap-2">
                <ShieldCheck className={`w-4 h-4 shrink-0 ${canCurrentUserEditScores ? 'text-emerald-600' : 'text-amber-600'}`} />
                <span>
                  <strong>Phân quyền chỉnh sửa điểm:</strong>{' '}
                  {canCurrentUserEditScores
                    ? 'Bạn đã được Admin cấp quyền chỉnh sửa điểm thưởng, điểm trừ và duyệt báo cáo cho lớp mình. Mọi thay đổi được đồng bộ tức thì đa thiết bị.'
                    : 'Tính năng chỉnh sửa điểm đang bị tạm khóa. Vui lòng liên hệ Admin (Ban Giám Hiệu) để được cấp quyền.'}
                </span>
              </div>
              <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] shrink-0 border ${
                canCurrentUserEditScores
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-amber-100 text-amber-900 border-amber-300'
              }`}>
                {canCurrentUserEditScores ? '✓ ĐÃ CẤP QUYỀN' : '🔒 ĐANG KHÓA'}
              </span>
            </div>

            {/* Quick KPI stats summary bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200">
                <span className="text-[11px] text-rose-700 font-bold block uppercase tracking-wide">Tổng Điểm Đã Trừ</span>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-xl font-black text-rose-700">-{totalDeductedPoints} đ</span>
                  <span className="text-[11px] text-slate-500 font-medium">({classViolations.length} vi phạm)</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200">
                <span className="text-[11px] text-amber-800 font-bold block uppercase tracking-wide">Tổng Điểm Đã Thưởng</span>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-xl font-black text-amber-800">+{totalBonusPoints} đ</span>
                  <span className="text-[11px] text-slate-500 font-medium">({classAchievements.length} khen thưởng)</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200">
                <span className="text-[11px] text-emerald-800 font-bold block uppercase tracking-wide">Đã Duyệt / Hiệu Lực</span>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-xl font-black text-emerald-800">{approvedItemsCount}</span>
                  <span className="text-[11px] text-slate-500 font-medium">mục tính vào điểm</span>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-200">
                <span className="text-[11px] text-blue-800 font-bold block uppercase tracking-wide">Chờ GVCN Duyệt</span>
                <div className="flex items-baseline gap-1.5 mt-0.5">
                  <span className="text-xl font-black text-blue-800">{totalPendingReports}</span>
                  <span className="text-[11px] text-slate-500 font-medium">báo cáo từ CBL</span>
                </div>
              </div>
            </div>

            {/* Filter Pills and Search */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
              {/* Filter Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 scrollbar-none">
                <button
                  onClick={() => setScoreManageTab('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
                    scoreManageTab === 'all'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  Tất cả ({allScoreItems.length})
                </button>
                <button
                  onClick={() => setScoreManageTab('violations')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                    scoreManageTab === 'violations'
                      ? 'bg-rose-600 text-white shadow-xs'
                      : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3" />
                  <span>Điểm trừ vi phạm ({classViolations.length})</span>
                </button>
                <button
                  onClick={() => setScoreManageTab('achievements')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                    scoreManageTab === 'achievements'
                      ? 'bg-amber-500 text-slate-950 shadow-xs'
                      : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
                  }`}
                >
                  <Star className="w-3 h-3 fill-amber-600 text-amber-600" />
                  <span>Điểm thưởng ({classAchievements.length})</span>
                </button>
                <button
                  onClick={() => setScoreManageTab('pending')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1 ${
                    scoreManageTab === 'pending'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200'
                  }`}
                >
                  <Clock className="w-3 h-3" />
                  <span>Chờ duyệt ({totalPendingReports})</span>
                </button>
              </div>

              {/* Search box */}
              <div className="relative min-w-[240px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={scoreSearchTerm}
                  onChange={(e) => setScoreSearchTerm(e.target.value)}
                  placeholder="Tìm học sinh, tổ, nội dung..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs outline-none focus:border-blue-500 focus:bg-white"
                />
                {scoreSearchTerm && (
                  <button
                    onClick={() => setScoreSearchTerm('')}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-600 text-xs"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* List of items */}
            {filteredScoreItems.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-slate-50 border border-slate-200 text-slate-500 text-xs space-y-1">
                <p className="font-bold text-slate-700">Không tìm thấy bản ghi điểm nào phù hợp!</p>
                <p className="text-[11px]">Hãy thử tìm kiếm với từ khóa khác hoặc chuyển bộ lọc.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden max-h-[500px] overflow-y-auto">
                {filteredScoreItems.map((item) => {
                  const isViolation = item.itemType === 'violation';
                  const v = isViolation ? (item.data as Violation) : null;
                  const a = !isViolation ? (item.data as Achievement) : null;
                  const itemId = item.data.id;

                  const isEffective = item.data.status === 'Đã duyệt' || item.data.status === 'Đã xử lý' || (!item.data.status && !isViolation);
                  const isPending = item.data.status === 'Chờ GVCN duyệt';
                  const isRejected = item.data.status === 'Từ chối';

                  return (
                    <div
                      key={itemId}
                      className={`p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        isViolation ? 'hover:bg-rose-50/40 bg-white' : 'hover:bg-amber-50/40 bg-white'
                      }`}
                    >
                      {/* Left: Info */}
                      <div className="space-y-1.5 flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          {/* Point badge */}
                          {isViolation ? (
                            <span className="px-2.5 py-0.5 rounded-lg bg-rose-100 text-rose-800 font-black text-xs border border-rose-300">
                              -{v?.pointsDeducted} đ
                            </span>
                          ) : (
                            <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-900 font-black text-xs border border-amber-300">
                              +{a?.pointsBonus} đ
                            </span>
                          )}

                          {/* Student name */}
                          <span className="font-bold text-slate-900 text-xs sm:text-sm">
                            {item.data.studentName}
                          </span>
                          <span className="text-xs font-semibold text-purple-700">
                            ({item.data.group})
                          </span>

                          {/* Type / Level pill */}
                          {isViolation ? (
                            <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold border border-slate-200">
                              {v?.type}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-bold border border-amber-200">
                              Cấp {a?.level || 'Lớp'}
                            </span>
                          )}

                          {/* Status pill */}
                          {isEffective && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold border border-emerald-300 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Đã duyệt (Có hiệu lực)</span>
                            </span>
                          )}
                          {isPending && (
                            <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold border border-amber-300 flex items-center gap-1 animate-pulse">
                              <Clock className="w-3 h-3 text-amber-600" />
                              <span>Chờ GVCN duyệt</span>
                            </span>
                          )}
                          {isRejected && (
                            <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold border border-slate-300 flex items-center gap-1">
                              <XCircle className="w-3 h-3 text-slate-500" />
                              <span>Đã từ chối (Không tính điểm)</span>
                            </span>
                          )}
                        </div>

                        {/* Content text */}
                        <p className="text-xs text-slate-800 font-medium">
                          {isViolation ? v?.content : a?.title}
                        </p>
                        {!isViolation && a?.description && (
                          <p className="text-[11px] text-slate-500 line-clamp-1 italic">
                            {a.description}
                          </p>
                        )}

                        {/* Date and reported by */}
                        <div className="flex items-center gap-2 text-[11px] text-slate-500 flex-wrap">
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            Ngày: <strong className="text-slate-700">{item.data.date}</strong>
                          </span>
                          <span>•</span>
                          <span>
                            Người ghi nhận: <strong className="text-slate-700">{item.data.reportedBy || 'Hệ thống'}</strong>
                          </span>
                          {isViolation && v?.note && (
                            <>
                              <span>•</span>
                              <span className="italic text-slate-600">Ghi chú: {v.note}</span>
                            </>
                          )}
                        </div>

                        {/* Minh chứng ảnh đa phương tiện nếu có */}
                        {item.data.proofImageUrl && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                setViewingMedia({
                                  url: item.data.proofImageUrl!,
                                  title: `Minh chứng ${isViolation ? 'vi phạm' : 'khen thưởng'}: ${item.data.studentName}`,
                                  subtitle: isViolation ? `${v?.type} • ${v?.content}` : `${a?.category} • ${a?.title}`,
                                  date: item.data.date,
                                  author: item.data.reportedBy,
                                })
                              }
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 font-bold text-[11px] transition-all cursor-pointer shadow-2xs"
                            >
                              <Camera className="w-3.5 h-3.5 text-blue-600" />
                              <span>Xem ảnh minh chứng</span>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Right: Actions */}
                      <div className="flex items-center gap-1.5 shrink-0 justify-end flex-wrap">
                        {/* Quick approve if pending */}
                        {isPending && (
                          <button
                            onClick={() => {
                              if (isViolation && v) approveViolation(v.id);
                              if (!isViolation && a) approveAchievement(a.id);
                            }}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1 transition-all active:scale-95 cursor-pointer shadow-xs"
                            title="Duyệt bản ghi này"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Duyệt</span>
                          </button>
                        )}

                        {/* Edit Button */}
                        <button
                          onClick={() => {
                            if (isViolation && v) handleRequestEditViolation(v);
                            if (!isViolation && a) handleRequestEditAchievement(a);
                          }}
                          className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-xs flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-xs"
                          title="Sửa số điểm, học sinh, lý do hoặc trạng thái"
                        >
                          <Edit3 className="w-3.5 h-3.5 text-amber-700" />
                          <span>Sửa Điểm</span>
                        </button>

                        {/* Delete Button */}
                        <button
                          onClick={() => {
                            const studentName = item.data.studentName;
                            const ptsText = isViolation ? `-${v?.pointsDeducted}đ` : `+${a?.pointsBonus}đ`;
                            const teacherTitle = classInfo.homeroomTeacher
                              ? (classInfo.homeroomTeacher.startsWith('Thầy') || classInfo.homeroomTeacher.startsWith('Cô')
                                  ? classInfo.homeroomTeacher
                                  : `Thầy/Cô ${classInfo.homeroomTeacher}`)
                              : 'Thầy Võ Văn Triết';
                            const confirmed = window.confirm(
                              `${teacherTitle} có chắc chắn muốn xóa bản ghi điểm (${ptsText}) của học sinh "${studentName}" không?\n\nĐiểm số thi đua của học sinh sẽ được tính toán phục hồi lại chuẩn xác ngay tức thì.`
                            );
                            if (!confirmed) return;
                            if (isViolation && v) {
                              deleteViolation(v.id);
                            } else if (!isViolation && a) {
                              deleteAchievement(a.id);
                            }
                          }}
                          className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-semibold text-xs flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
                          title="Xóa bản ghi và hoàn lại điểm cho học sinh"
                        >
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                          <span>Xóa</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 8 Metric Statistics Cards (Sleek Interface Style) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* 1. Điểm danh & Sĩ số */}
        <div
          onClick={() => onNavigateTab('attendance')}
          className="cursor-pointer group bg-white p-5 rounded-2xl shadow-sm border border-slate-200 hover:border-emerald-400 hover:shadow-md transition-all"
        >
          <div className="flex items-center justify-between mb-2">
            <p className="text-slate-500 text-xs font-bold uppercase tracking-wide">SĨ SỐ & ĐIỂM DANH</p>
            <span className="text-[10px] text-blue-600 font-bold group-hover:underline">Chi tiết →</span>
          </div>
          <div className="flex items-end justify-between">
            <div>
              <h3 className="text-3xl font-black text-slate-900">
                {isTodayRecorded ? presentCount : totalStudents}
                <span className="text-sm font-semibold text-slate-400">/{totalStudents}</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {isTodayRecorded
                  ? `${lateCount > 0 ? `${lateCount} trễ • ` : ''}${totalAbsent > 0 ? `${totalAbsent} vắng` : 'Đầy đủ cả lớp'}`
                  : 'Chưa điểm danh hôm nay'}
              </p>
            </div>
            <span
              className={`text-xs px-2.5 py-1 rounded-full font-bold ${
                isTodayRecorded
                  ? totalAbsent === 0
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-amber-100 text-amber-800'
                  : 'bg-rose-100 text-rose-800 animate-pulse'
              }`}
            >
              {isTodayRecorded
                ? `${Math.round(((presentCount + lateCount) / (totalStudents || 1)) * 100)}% Hiện diện`
                : 'Điểm danh ngay'}
            </span>
          </div>
        </div>

        {/* 2. Điểm thi đua tuần */}
        <div
          onClick={() => onNavigateTab('competition')}
          className="cursor-pointer group bg-white p-5 rounded-2xl shadow-sm border border-slate-200 hover:border-blue-400 hover:shadow-md transition-all"
        >
          <p className="text-slate-500 text-xs font-bold mb-2 uppercase tracking-wide">ĐIỂM THI ĐUA TUẦN</p>
          <div className="flex items-end justify-between">
            <h3 className="text-3xl font-black text-blue-700">+{totalWeeklyScore}</h3>
            <span className="text-blue-700 text-xs bg-blue-100 px-2.5 py-1 rounded-full font-bold">
              +4.2 so với tuần trước
            </span>
          </div>
        </div>

        {/* 3. Xếp hạng trường / Khối */}
        <div
          onClick={() => onNavigateTab('competition')}
          className="cursor-pointer group bg-white p-5 rounded-2xl shadow-sm border border-slate-200 hover:border-blue-400 hover:shadow-md transition-all"
        >
          <p className="text-slate-500 text-xs font-bold mb-2 uppercase tracking-wide">XẾP HẠNG TRƯỜNG</p>
          <div className="flex items-end justify-between">
            <h3 className="text-3xl font-black text-amber-600">#02</h3>
            <span className="text-amber-800 text-[10px] uppercase tracking-tighter bg-amber-100 px-2 py-1 rounded-full font-bold">
              Khối 11
            </span>
          </div>
        </div>

        {/* 4. Vi phạm trong ngày */}
        <div
          onClick={() => onNavigateTab('violations')}
          className="cursor-pointer group bg-white p-5 rounded-2xl shadow-sm border border-slate-200 hover:border-blue-400 hover:shadow-md transition-all"
        >
          <p className="text-slate-500 text-xs font-bold mb-2 uppercase tracking-wide">VI PHẠM TRONG NGÀY</p>
          <div className="flex items-end justify-between">
            <h3 className="text-3xl font-black text-rose-600">{totalViolations > 0 ? `0${totalViolations}`.slice(-2) : '00'}</h3>
            <span className="text-rose-700 text-xs bg-rose-100 px-2.5 py-1 rounded-full font-bold">
              -{totalViolations * 5} điểm
            </span>
          </div>
        </div>
      </div>

      {/* Quick Action Navigation Grid (12 Menus Shortcut) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3 flex items-center gap-2">
          <span className="w-1.5 h-4 bg-blue-600 rounded-full"></span>
          <span>Lối tắt thao tác nhanh GVCN</span>
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-3">
          <button
            onClick={() => onNavigateTab('officer_portal')}
            className="p-3.5 rounded-2xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-center transition-all flex flex-col items-center gap-1.5 group relative cursor-pointer"
          >
            <ShieldCheck className="w-5 h-5 text-blue-600 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-bold text-blue-900">Cán Bộ Lớp</span>
            {totalPendingReports > 0 && (
              <span className="absolute -top-1.5 -right-1.5 px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 font-bold text-[10px]">
                {totalPendingReports}
              </span>
            )}
          </button>

          <button
            onClick={() => onNavigateTab('students')}
            className="p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-center transition-all flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <Users className="w-5 h-5 text-indigo-600 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-semibold text-slate-800">Học Sinh</span>
          </button>

          <button
            onClick={() => onNavigateTab('gradebook')}
            className="p-3.5 rounded-2xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-center transition-all flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <FileSpreadsheet className="w-5 h-5 text-emerald-600 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-bold text-emerald-950">Sổ Điểm (TT22)</span>
          </button>

          <button
            onClick={() => onNavigateTab('attendance')}
            className="p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-center transition-all flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <ClipboardCheck className="w-5 h-5 text-emerald-600 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-semibold text-slate-800">Điểm Danh</span>
          </button>

          <button
            onClick={() => onNavigateTab('competition')}
            className="p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-center transition-all flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <Trophy className="w-5 h-5 text-amber-500 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-semibold text-slate-800">Thi Đua</span>
          </button>

          <button
            onClick={onOpenAddViolation}
            className="p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-center transition-all flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <AlertTriangle className="w-5 h-5 text-rose-600 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-semibold text-slate-800">+ Vi Phạm</span>
          </button>

          <button
            onClick={onOpenAddAchievement}
            className="p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-center transition-all flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <Star className="w-5 h-5 text-amber-500 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-semibold text-slate-800">+ Khen Thưởng</span>
          </button>

          <button
            onClick={() => onNavigateTab('reports')}
            className="p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-center transition-all flex flex-col items-center gap-1.5 group cursor-pointer"
          >
            <FileSpreadsheet className="w-5 h-5 text-cyan-600 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-semibold text-slate-800">Xuất Báo Cáo</span>
          </button>
        </div>
      </div>

      {/* Teacher Guide & Quick Routine Callout Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 text-amber-600 flex items-center justify-center shrink-0">
            <BookOpen className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">Sổ Tay Hướng Dẫn Nghiệp Vụ Chủ Nhiệm Lớp 11A2</h3>
              <span className="text-[10px] bg-blue-100 text-blue-700 border border-blue-200 px-2 py-0.5 rounded-full font-bold">
                Quy trình 5 bước
              </span>
            </div>
            <p className="text-slate-500 text-xs mt-1">
              Xem hướng dẫn chi tiết quy trình điểm danh đầu ngày, chấm thi đua nề nếp, xử lý vi phạm và xuất báo cáo nộp BGH.
            </p>
          </div>
        </div>

        <button
          onClick={() => onNavigateTab('guide')}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs shadow-sm transition-all active:scale-95 shrink-0 cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
          <span>Mở Sổ Tay Hướng Dẫn</span>
        </button>
      </div>

      {/* Bảng Theo Dõi Tiến Độ Thi Đua Hàng Tuần (Biểu đồ cột thay đổi điểm số cả lớp qua các tuần) */}
      <WeeklyProgressTracker
        classInfo={classInfo}
        students={students}
        violations={violations}
        achievements={achievements}
        attendance={attendance}
        onNavigateTab={onNavigateTab}
      />

      {/* Main Visuals: Group Comparison Chart & Top 3 Podium */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Group Emulation Chart (2 cols) */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span className="w-1.5 h-6 bg-blue-600 rounded-full"></span>
                <span>So Sánh Điểm Thi Đua 4 Tổ</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">Điểm trung bình tích lũy và điểm tuần hiện tại</p>
            </div>
            <button
              onClick={() => onNavigateTab('competition')}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 flex items-center gap-1 bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-200 cursor-pointer"
            >
              <span>Xem chi tiết</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groupScores} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="group" stroke="#64748B" fontSize={12} tickLine={false} />
                <YAxis stroke="#64748B" fontSize={12} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '12px',
                    borderColor: '#E2E8F0',
                    color: '#0F172A',
                    fontSize: '12px',
                    boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                <Bar dataKey="Điểm TB Tổ" fill="#3B82F6" radius={[6, 6, 0, 0]} />
                <Bar dataKey="Điểm Tuần" fill="#10B981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Top 3 Emulation Leaders */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-2 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span className="w-1.5 h-6 bg-amber-500 rounded-full"></span>
              <span>Bảng Xếp Hạng Cá Nhân</span>
            </h3>
            <span className="text-[10px] uppercase tracking-wider text-amber-800 font-bold bg-amber-100 px-2.5 py-1 rounded-full border border-amber-300">
              Vinh danh
            </span>
          </div>

          <div className="space-y-3">
            {sortedStudents.slice(0, 3).map((st, idx) => {
              const rankColor = idx === 0 ? 'text-amber-500 font-black' : idx === 1 ? 'text-slate-500 font-bold' : 'text-amber-700 font-bold';
              const rankBorder = idx === 0 ? 'border-amber-400 bg-amber-50 text-amber-900' : idx === 1 ? 'border-slate-300 bg-slate-100 text-slate-800' : 'border-amber-300 bg-amber-50/50 text-amber-800';

              return (
                <div
                  key={st.id}
                  className="flex items-center p-3.5 bg-slate-50 rounded-2xl border border-slate-200 hover:bg-slate-100 transition-all"
                >
                  <span className={`w-8 font-black text-base ${rankColor}`}>
                    {idx === 0 ? '01' : idx === 1 ? '02' : '03'}
                  </span>
                  <div className={`w-10 h-10 rounded-full border-2 ${rankBorder} mr-3 flex items-center justify-center font-bold text-xs shrink-0`}>
                    {st.fullName.slice(-2)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-bold text-slate-900 truncate">{st.fullName}</h4>
                    <p className="text-[11px] text-slate-500">
                      {st.studentCode} • {st.group}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                      {idx === 0 && (
                        <span className="px-1.5 py-0.2 rounded text-[8px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 shadow-2xs">
                          Quán Quân
                        </span>
                      )}
                      {statsMap.get(st.id)?.isClean ? (
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                          ✓ 0 vi phạm nề nếp
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                          -{statsMap.get(st.id)?.deductions}đ
                        </span>
                      )}
                      <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                        +{statsMap.get(st.id)?.bonuses || 0}đ thưởng
                      </span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-emerald-700 font-bold text-base block">
                      {st.totalScore}
                    </span>
                    <span className="text-[10px] text-slate-500 uppercase font-semibold">Điểm tích luỹ</span>
                  </div>
                </div>
              );
            })}
          </div>

          <button
            onClick={() => onNavigateTab('competition')}
            className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold border border-slate-200 transition-all text-center cursor-pointer"
          >
            Xem bảng xếp hạng đầy đủ →
          </button>
        </div>
      </div>

      {/* Recent Activity Log & Announcements Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Score Logs */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span className="w-1.5 h-6 bg-blue-600 rounded-full"></span>
              <span>Ghi Nhận Thi Đua Gần Đây</span>
            </h3>
            <button
              onClick={onOpenAddScore}
              className="text-xs font-semibold text-blue-700 hover:text-blue-800 bg-blue-50 px-3 py-1.5 rounded-xl border border-blue-200 cursor-pointer"
            >
              + Ghi điểm
            </button>
          </div>

          <div className="space-y-2.5">
            {sortRecordsByEventDate(competitionLogs, 'desc').slice(0, 4).map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between p-3.5 bg-slate-50 rounded-2xl border border-slate-200 hover:bg-slate-100/80 transition-all text-xs"
              >
                <div className="min-w-0 pr-2">
                  <div className="font-bold text-slate-900 truncate">
                    {log.studentName} <span className="text-slate-500 font-normal">({log.group})</span>
                  </div>
                  <div className="text-slate-600 truncate text-[11px] mt-0.5">{log.title}</div>
                </div>
                <div className="text-right shrink-0">
                  <span
                    className={`inline-block px-2.5 py-1 rounded-full font-bold text-xs ${
                      log.points > 0
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-rose-100 text-rose-800 border border-rose-300'
                    }`}
                  >
                    {log.points > 0 ? `+${log.points}` : log.points}đ
                  </span>
                  <span className="block text-[10px] text-slate-500 mt-1">{log.date}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Active Announcements & Tasks */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <span className="w-1.5 h-6 bg-purple-600 rounded-full"></span>
              <span>Thông Báo & Nhiệm Vụ</span>
              <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
                7 ngày gần nhất
              </span>
            </h3>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setFilterCompletedInfo(!filterCompletedInfo)}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  filterCompletedInfo
                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 hover:bg-emerald-200'
                    : 'bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200'
                }`}
                title={filterCompletedInfo ? 'Tắt chế độ lọc bỏ (hiển thị tất cả)' : 'Lọc bỏ các thông tin và nhiệm vụ đã thực hiện xong'}
              >
                <Filter className="w-3.5 h-3.5" />
                <span>{filterCompletedInfo ? 'Đang lọc bỏ đã xong' : 'Lọc bỏ đã xong'}</span>
              </button>
              <button
                onClick={() => onNavigateTab('notifications')}
                className="text-xs font-semibold text-purple-700 hover:text-purple-900 cursor-pointer"
              >
                Xem tất cả
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {filteredNotifications.length === 0 && filteredAssignments.length === 0 ? (
              <div className="p-6 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <h4 className="text-xs font-bold text-slate-900">
                  {filterCompletedInfo ? 'Toàn bộ thông tin & nhiệm vụ đã thực hiện xong!' : 'Chưa có thông báo nào'}
                </h4>
                <p className="text-[11px] text-slate-600">
                  {filterCompletedInfo
                    ? 'Đang bật chế độ lọc bỏ thông tin đã xong. Thầy có thể tắt lọc để xem lại danh sách cũ.'
                    : 'Chưa có thông báo hoặc nhiệm vụ nào.'}
                </p>
                {filterCompletedInfo && (
                  <button
                    onClick={() => setFilterCompletedInfo(false)}
                    className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer block mx-auto mt-1"
                  >
                    Tắt lọc để hiện tất cả
                  </button>
                )}
              </div>
            ) : (
              <>
                {filteredNotifications.slice(0, 2).map((notif, i) => {
                  const done = isNotifDone(notif);
                  return (
                    <div
                      key={notif.id}
                      className={`p-4 rounded-2xl border ${
                        done
                          ? 'bg-slate-50 border-slate-200'
                          : i === 0
                          ? 'bg-blue-50/70 border-blue-200'
                          : 'bg-slate-50 border-slate-200'
                      } space-y-2`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                              done
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : i === 0
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {done ? '✓ Đã xong' : i === 0 ? 'Quan Trọng' : 'Thông Báo'}
                          </span>
                          <span className="text-[10px] text-slate-500">{notif.publishedDate}</span>
                        </div>
                        <button
                          onClick={() => toggleNotificationCompleted(notif.id)}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-lg transition-colors flex items-center gap-1 cursor-pointer ${
                            notif.isCompleted
                              ? 'text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200'
                              : 'text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
                          }`}
                          title={notif.isCompleted ? 'Mở lại thông báo này' : 'Đánh dấu đã thực hiện xong'}
                        >
                          {notif.isCompleted ? <RotateCcw className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                          <span>{notif.isCompleted ? 'Mở lại' : 'Xong'}</span>
                        </button>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 truncate">{notif.title}</h4>
                      <p className="text-xs text-slate-700 line-clamp-2">{notif.content}</p>
                    </div>
                  );
                })}

                {filteredAssignments.slice(0, 2).map((asg) => {
                  const done = isAsgDone(asg);
                  return (
                    <div
                      key={asg.id}
                      className={`p-4 rounded-2xl border ${
                        done ? 'bg-emerald-50/40 border-emerald-200' : 'bg-slate-50 border-slate-200'
                      } space-y-2`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                              done
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-purple-600 text-white'
                            }`}
                          >
                            {done ? '✓ Đã xong' : 'Nhiệm vụ'}
                          </span>
                          <span className="text-[10px] text-amber-700 font-semibold">
                            Hạn: {asg.dueDate}
                          </span>
                        </div>
                        <button
                          onClick={() => toggleAssignmentCompleted(asg.id)}
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-lg transition-colors flex items-center gap-1 cursor-pointer ${
                            asg.isCompleted
                              ? 'text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200'
                              : 'text-emerald-700 hover:text-emerald-800 bg-emerald-50 hover:bg-emerald-100'
                          }`}
                          title={asg.isCompleted ? 'Mở lại nhiệm vụ này' : 'Đánh dấu đã thực hiện xong'}
                        >
                          {asg.isCompleted ? <RotateCcw className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                          <span>{asg.isCompleted ? 'Mở lại' : 'Xong'}</span>
                        </button>
                      </div>
                      <h4 className="text-xs font-bold text-slate-900 truncate flex items-center gap-1.5">
                        <CheckSquare className={`w-3.5 h-3.5 ${done ? 'text-emerald-600' : 'text-purple-600'}`} />
                        {asg.title}
                      </h4>
                      <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1">
                        <span>Tiến độ nộp:</span>
                        <span className="font-bold text-emerald-700">
                          {asg.completedBy.length}/{students.length} HS (
                          {Math.round((asg.completedBy.length / (students.length || 1)) * 100)}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-center text-[11px] text-slate-500 gap-2">
        <span>© Quản Lý Lớp Học Số • {school.name || 'THPT Quốc Thái'} (Sở GD&ĐT An Giang)</span>
        <span>Hệ thống chuyển đổi số nề nếp & phong trào thi đua học sinh</span>
      </div>

      {/* GVCN Profile & Class Info Sync Modal */}
      {isGVCNModalOpen && (
        <GVCNClassSyncModal
          isOpen={isGVCNModalOpen}
          onClose={() => setIsGVCNModalOpen(false)}
        />
      )}

      {/* GVCN Violation & Achievement Edit Modals */}
      {Boolean(editingViolation) && (
        <ViolationModal
          isOpen={Boolean(editingViolation)}
          initialViolation={editingViolation}
          onClose={() => setEditingViolation(null)}
          onSwitchToAchievement={() => {
            setEditingViolation(null);
            onOpenAddAchievement();
          }}
        />
      )}
      {Boolean(editingAchievement) && (
        <AchievementModal
          isOpen={Boolean(editingAchievement)}
          initialAchievement={editingAchievement}
          onClose={() => setEditingAchievement(null)}
          onSwitchToViolation={() => {
            setEditingAchievement(null);
            onOpenAddViolation();
          }}
        />
      )}

      {/* Media Lightbox Modal */}
      <MediaLightboxModal
        isOpen={Boolean(viewingMedia)}
        onClose={() => setViewingMedia(null)}
        imageUrl={viewingMedia?.url}
        title={viewingMedia?.title}
        subtitle={viewingMedia?.subtitle}
        date={viewingMedia?.date}
        author={viewingMedia?.author}
      />

      {/* Smart Scan Image & Paste List Modal */}
      {isSmartImportOpen && (
        <SmartImportScoresModal
          isOpen={isSmartImportOpen}
          onClose={() => setIsSmartImportOpen(false)}
        />
      )}
    </div>
  );
};
