import React, { useState, useEffect, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { ClassOfficerRole, Violation, Achievement } from '../../types';
import {
  X,
  ShieldCheck,
  AlertTriangle,
  Star,
  Award,
  Send,
  CheckCircle2,
  Users,
  Clock,
  Sparkles,
  ClipboardList,
  Loader2,
  Calendar,
  User,
} from 'lucide-react';
import { getWeekInfoForDate } from '../../services/weeklyReportService';
import { MediaUploader } from '../common/MediaUploader';
import { StudentMultiSelector } from '../common/StudentMultiSelector';
import {
  findDuplicateViolationsForStudents,
  formatDateShortVN,
} from '../../utils/duplicateViolationDetector';

export type SummaryScope = 'Toàn lớp' | 'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4';

export interface EditingOfficerReport {
  id: string;
  type: 'violation' | 'achievement';
  studentId?: string;
  studentName?: string;
  date?: string;
  category?: string;
  title?: string;
  content?: string;
  points?: number;
  period?: string;
  note?: string;
  level?: 'Lớp' | 'Trường' | 'Huyện' | 'Tỉnh';
  proofImageUrl?: string;
  reportedBy?: string;
  reporterRole?: ClassOfficerRole;
}

interface ClassOfficerModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultAction?: 'violation' | 'achievement' | 'weekly_summary';
  defaultStudentId?: string;
  editingReport?: EditingOfficerReport | null;
}

export const ClassOfficerModal: React.FC<ClassOfficerModalProps> = ({
  isOpen,
  onClose,
  defaultAction = 'violation',
  defaultStudentId,
  editingReport,
}) => {
  const {
    students,
    classInfo,
    addViolation,
    batchAddViolations,
    addAchievement,
    batchAddAchievements,
    updateViolation,
    updateAchievement,
    violations,
    achievements,
    competitionLogs,
    currentUser,
    activeRole,
    officerAppointments,
  } = useApp();

  const [reportType, setReportType] = useState<'violation' | 'achievement' | 'weekly_summary'>(
    editingReport?.type || defaultAction
  );

  // Helper to dynamically resolve appointed group leader name
  const getGroupLeaderName = (group: 'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4'): string => {
    // 1. From appointments
    const appt = officerAppointments?.find(
      (a) => (a.classId === classInfo.id || !a.classId) && a.role === (`Tổ trưởng ${group}` as ClassOfficerRole)
    );
    if (appt) {
      const matched = students.find(
        (s) => s.id === appt.studentId || (appt.studentCode && s.studentCode === appt.studentCode)
      );
      if (matched?.fullName) return matched.fullName;
      if (appt.studentName) return appt.studentName;
    }

    // 2. From students list with assigned officerRole
    const st = students.find(
      (s) => s.group === group && s.officerRole === (`Tổ trưởng ${group}` as ClassOfficerRole)
    );
    if (st?.fullName) return st.fullName;

    // 3. Official fallback from Quyết định số 01 của GVCN Thầy Võ Văn Triết
    const defaultLeaders: Record<string, string> = {
      'Tổ 1': 'Trần Văn Khang',
      'Tổ 2': 'Nguyễn Trí Khải',
      'Tổ 3': 'Trần Phạm Ngọc Thảo',
      'Tổ 4': 'Trần Hà Phương Uyên',
    };
    return defaultLeaders[group] || 'Cán bộ lớp';
  };

  // Helper to dynamically resolve officer name for any role
  const getOfficerNameForRole = (role: ClassOfficerRole): string => {
    if (currentUser?.officerRole === role && currentUser.fullName) {
      return currentUser.fullName;
    }
    const appt = officerAppointments?.find(
      (a) => (a.classId === classInfo.id || !a.classId) && a.role === role
    );
    if (appt) {
      const matched = students.find(
        (s) => s.id === appt.studentId || (appt.studentCode && s.studentCode === appt.studentCode)
      );
      if (matched?.fullName) return matched.fullName;
      if (appt.studentName) return appt.studentName;
    }

    const st = students.find((s) => s.officerRole === role);
    if (st?.fullName) return st.fullName;

    const roleDefaults: Partial<Record<ClassOfficerRole, string>> = {
      'Lớp trưởng': 'Nguyễn Thị Tú Quyên',
      'Lớp phó học tập': 'Nguyễn Quốc Khang',
      'Lớp phó kỷ luật': 'Nguyễn Đông Hạo',
      'Lớp phó phong trào - văn thể': 'Nguyễn Duy Dung',
      'Lớp phó lao động': 'Ngô Phúc Điền',
      'Bí thư Chi đoàn': 'Nguyễn Phú Trọng',
      'Thủ quỹ lớp': 'Nguyễn Thị Kim Ngân',
      'Ban thi đua - Sao đỏ': 'Phan Nguyễn Thị Chin Hee',
      'Tổ trưởng Tổ 1': 'Trần Văn Khang',
      'Tổ trưởng Tổ 2': 'Nguyễn Trí Khải',
      'Tổ trưởng Tổ 3': 'Trần Phạm Ngọc Thảo',
      'Tổ trưởng Tổ 4': 'Trần Hà Phương Uyên',
    };
    return roleDefaults[role] || '';
  };

  // Current student profile if currentUser is a student
  const currentStudent = students.find(
    (s) => s.id === currentUser?.studentId || (currentUser?.studentCode && s.studentCode === currentUser.studentCode)
  );

  // Helper to determine report scope:
  // - Tổ trưởng -> Tổ tương ứng
  // - Các cán bộ lớp còn lại -> Báo cáo chung cho Tập thể Lớp (Toàn lớp)
  const getInitialScope = (role: ClassOfficerRole): SummaryScope => {
    if (role === 'Tổ trưởng Tổ 1') return 'Tổ 1';
    if (role === 'Tổ trưởng Tổ 2') return 'Tổ 2';
    if (role === 'Tổ trưởng Tổ 3') return 'Tổ 3';
    if (role === 'Tổ trưởng Tổ 4') return 'Tổ 4';
    return 'Toàn lớp';
  };

  // Officer identity
  const initialRole: ClassOfficerRole = editingReport?.reporterRole || currentUser?.officerRole || (defaultAction === 'weekly_summary' ? 'Lớp phó học tập' : 'Lớp trưởng');
  const [reporterRole, setReporterRole] = useState<ClassOfficerRole>(initialRole);
  const [reporterName, setReporterName] = useState<string>(() => {
    if (editingReport?.reportedBy) return editingReport.reportedBy.replace(/^.*:\s*/, '');
    if (currentUser?.fullName) return currentUser.fullName;
    return getOfficerNameForRole(initialRole) || 'Nguyễn Quốc Khang';
  });

  // Check if reporter is a group leader (Tổ trưởng)
  const isGroupLeader = reporterRole.startsWith('Tổ trưởng');
  const leaderAssignedGroup: 'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4' | null =
    reporterRole === 'Tổ trưởng Tổ 1' ? 'Tổ 1' :
    reporterRole === 'Tổ trưởng Tổ 2' ? 'Tổ 2' :
    reporterRole === 'Tổ trưởng Tổ 3' ? 'Tổ 3' :
    reporterRole === 'Tổ trưởng Tổ 4' ? 'Tổ 4' : null;

  // Eligible students:
  // - Tổ trưởng: Chỉ báo cáo cho các thành viên của tổ mình
  // - Các cán bộ lớp còn lại: Báo cáo chung cho toàn thể học sinh trong lớp
  const eligibleStudents = isGroupLeader && leaderAssignedGroup
    ? students.filter((s) => s.group === leaderAssignedGroup)
    : students;

  // Target student state
  const [selectionMode, setSelectionMode] = useState<'single' | 'multiple'>('multiple');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>(() => {
    if (defaultStudentId) return [defaultStudentId];
    return (eligibleStudents[0] || students[0])?.id ? [(eligibleStudents[0] || students[0]).id] : [];
  });
  const [studentId, setStudentId] = useState(() => {
    if (editingReport?.studentId) return editingReport.studentId;
    if (defaultStudentId) {
      if (isGroupLeader && leaderAssignedGroup) {
        const found = students.find((s) => s.id === defaultStudentId && s.group === leaderAssignedGroup);
        if (found) return found.id;
      } else {
        return defaultStudentId;
      }
    }
    return (eligibleStudents[0] || students[0])?.id || '';
  });
  const [date, setDate] = useState(editingReport?.date || new Date().toISOString().split('T')[0]);
  const weekInfo = getWeekInfoForDate(date);

  // Violation fields
  const [violationType, setViolationType] = useState(editingReport?.category || 'Không làm bài tập');
  const [violationContent, setViolationContent] = useState(
    editingReport?.content || editingReport?.title || 'Không làm bài tập về nhà (-3đ)'
  );
  const [pointsDeducted, setPointsDeducted] = useState(
    editingReport?.points !== undefined ? Math.abs(editingReport.points) : 3
  );
  const [violationPeriod, setViolationPeriod] = useState(editingReport?.period || 'Tiết 1');

  // Keep studentId and selectedStudentIds synchronized with eligibleStudents when role or class changes
  useEffect(() => {
    if (eligibleStudents.length === 0) return;
    const validIds = new Set(eligibleStudents.map((s) => s.id));
    if (!studentId || !validIds.has(studentId)) {
      setStudentId(eligibleStudents[0].id);
    }
    const filteredSelected = selectedStudentIds.filter((id) => validIds.has(id));
    if (filteredSelected.length !== selectedStudentIds.length) {
      setSelectedStudentIds(filteredSelected.length > 0 ? filteredSelected : [eligibleStudents[0].id]);
    }
  }, [reporterRole, leaderAssignedGroup, eligibleStudents.length]);

  // Achievement fields
  const [achievementTitle, setAchievementTitle] = useState(editingReport?.title || 'Phát biểu xây dựng bài tích cực');
  const [achievementDesc, setAchievementDesc] = useState(editingReport?.content || editingReport?.note || '');
  const [pointsBonus, setPointsBonus] = useState(
    editingReport?.points !== undefined ? Math.abs(editingReport.points) : 5
  );
  const [achievementLevel, setAchievementLevel] = useState<'Lớp' | 'Trường' | 'Huyện' | 'Tỉnh'>(editingReport?.level || 'Lớp');

  // Weekly summary fields
  const [selectedScope, setSelectedScope] = useState<SummaryScope>(() => getInitialScope(initialRole));
  const [groupRating, setGroupRating] = useState('Tốt');
  const [groupNotes, setGroupNotes] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState<string | null>(editingReport?.proofImageUrl || null);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedNotice, setSubmittedNotice] = useState(false);
  const [showDuplicateConfirm, setShowDuplicateConfirm] = useState(false);

  // Reset confirmation prompt when form inputs change
  useEffect(() => {
    setShowDuplicateConfirm(false);
  }, [isOpen, reportType, date, violationType, violationContent, studentId, selectedStudentIds, selectionMode]);

  // Live duplicate violation detection for same student + same day + same violation reason
  const duplicateMatches = useMemo(() => {
    if (reportType !== 'violation') return [];
    const targetStudents =
      editingReport?.type === 'violation' || selectionMode === 'single'
        ? students.filter((s) => s.id === studentId)
        : students.filter((s) => selectedStudentIds.includes(s.id));

    return findDuplicateViolationsForStudents({
      targetStudents,
      date,
      type: violationType,
      content: violationContent.trim() || violationType,
      existingViolations: violations || [],
      existingCompetitionLogs: competitionLogs || [],
      excludeViolationId: editingReport?.type === 'violation' ? editingReport.id : undefined,
    });
  }, [
    reportType,
    editingReport,
    selectionMode,
    students,
    studentId,
    selectedStudentIds,
    date,
    violationType,
    violationContent,
    violations,
    competitionLogs,
  ]);

  const duplicateStudentIdSet = useMemo(
    () => new Set(duplicateMatches.map((m) => m.studentId)),
    [duplicateMatches]
  );

  const nonDuplicateSelectedIds = useMemo(
    () => selectedStudentIds.filter((id) => !duplicateStudentIdSet.has(id)),
    [selectedStudentIds, duplicateStudentIdSet]
  );

  const officerRoles: { role: ClassOfficerRole; icon: string }[] = [
    { role: 'Lớp trưởng', icon: '👑' },
    { role: 'Lớp phó học tập', icon: '📚' },
    { role: 'Lớp phó lao động', icon: '🧹' },
    { role: 'Lớp phó phong trào - văn thể', icon: '🎨' },
    { role: 'Tổ trưởng Tổ 1', icon: '1️⃣' },
    { role: 'Tổ trưởng Tổ 2', icon: '2️⃣' },
    { role: 'Tổ trưởng Tổ 3', icon: '3️⃣' },
    { role: 'Tổ trưởng Tổ 4', icon: '4️⃣' },
    { role: 'Ban thi đua - Sao đỏ', icon: '🚩' },
  ];

  const quickViolations = [
    { label: 'Không làm bài tập về nhà (-3đ)', type: 'Không làm bài', pts: 3 },
    { label: 'Nói chuyện / mất trật tự (-2đ)', type: 'Nói chuyện riêng', pts: 2 },
    { label: 'Đi học trễ (-3đ)', type: 'Đi học muộn', pts: 3 },
    { label: 'Quên phù hiệu / sai đồng phục (-3đ)', type: 'Sai đồng phục', pts: 3 },
    { label: 'Sử dụng điện thoại không phép (-5đ)', type: 'Dùng điện thoại', pts: 5 },
    { label: 'Không trực nhật / trực nhật bẩn (-5đ)', type: 'Trực nhật kém', pts: 5 },
  ];

  const quickAchievements = [
    { label: 'Phát biểu đúng bài toán khó (+5đ)', title: 'Phát biểu xây dựng bài', pts: 5, level: 'Lớp' as const },
    { label: 'Đạt điểm 10 kiểm tra miệng / 15 phút (+5đ)', title: 'Điểm 10 kiểm tra miệng', pts: 5, level: 'Lớp' as const },
    { label: 'Nhặt được của rơi trả lại (+10đ)', title: 'Gương người tốt việc tốt', pts: 10, level: 'Trường' as const },
    { label: 'Trực nhật lớp xuất sắc sạch sẽ (+5đ)', title: 'Trực nhật gương mẫu', pts: 5, level: 'Lớp' as const },
    { label: 'Đạt giải phong trào Thể thao / Văn nghệ (+15đ)', title: 'Thành tích phong trào', pts: 15, level: 'Trường' as const },
  ];

  const executeSubmit = async (skipStudentIds?: Set<string>) => {
    if (isSubmitting) return;
    setShowDuplicateConfirm(false);
    setIsSubmitting(true);

    try {
      if (reportType === 'violation') {
        if (editingReport && editingReport.type === 'violation') {
          const st = students.find((s) => s.id === studentId);
          if (!st) {
            setIsSubmitting(false);
            return;
          }
          const orig = violations.find((v) => v.id === editingReport.id);
          if (orig) {
            updateViolation({
              ...orig,
              studentId: st.id,
              studentName: st.fullName,
              group: st.group,
              date,
              type: violationType,
              pointsDeducted,
              content: violationContent.trim() || `${violationType} (${violationPeriod})`,
              note: `Báo cáo do cán bộ lớp: ${reporterRole} - ${reporterName} đã cập nhật. Tiết: ${violationPeriod}`,
              reportedBy: `${reporterRole}: ${reporterName}`,
              reporterRole,
              proofImageUrl: proofImageUrl || undefined,
              actionTaken: `Cán bộ lớp đã cập nhật báo cáo, chờ ${classInfo.homeroomTeacher || 'GVCN'} duyệt`,
            });
          }
        } else if (selectionMode === 'multiple') {
          const idsToSave = skipStudentIds
            ? selectedStudentIds.filter((sid) => !skipStudentIds.has(sid))
            : selectedStudentIds;
          if (idsToSave.length === 0) {
            setIsSubmitting(false);
            return;
          }
          const itemsToBatch: Omit<Violation, 'id' | 'createdAt'>[] = [];
          idsToSave.forEach((sid) => {
            const st = students.find((s) => s.id === sid);
            if (!st) return;
            itemsToBatch.push({
              classId: classInfo.id,
              studentId: st.id,
              studentName: st.fullName,
              group: st.group,
              date,
              type: violationType,
              pointsDeducted,
              content: violationContent.trim() || `${violationType} (${violationPeriod})`,
              note: `Báo cáo do cán bộ lớp: ${reporterRole} - ${reporterName} gửi vào hệ thống. Tiết: ${violationPeriod}`,
              status: 'Chờ GVCN duyệt',
              reportedBy: `${reporterRole}: ${reporterName}`,
              reporterRole,
              reporterStudentId: currentUser?.studentId,
              proofImageUrl: proofImageUrl || undefined,
              actionTaken: `Cán bộ lớp đã nhắc nhở, chờ ${classInfo.homeroomTeacher || 'GVCN'} duyệt xử lý`,
            });
          });
          batchAddViolations(itemsToBatch);
        } else {
          const st = students.find((s) => s.id === studentId);
          if (!st) {
            setIsSubmitting(false);
            return;
          }
          addViolation({
            classId: classInfo.id,
            studentId: st.id,
            studentName: st.fullName,
            group: st.group,
            date,
            type: violationType,
            pointsDeducted,
            content: violationContent.trim() || `${violationType} (${violationPeriod})`,
            note: `Báo cáo do cán bộ lớp: ${reporterRole} - ${reporterName} gửi vào hệ thống. Tiết: ${violationPeriod}`,
            status: 'Chờ GVCN duyệt',
            reportedBy: `${reporterRole}: ${reporterName}`,
            reporterRole,
            reporterStudentId: currentUser?.studentId,
            proofImageUrl: proofImageUrl || undefined,
            actionTaken: `Cán bộ lớp đã nhắc nhở, chờ ${classInfo.homeroomTeacher || 'GVCN'} duyệt xử lý`,
          });
        }
      } else if (reportType === 'achievement') {
        if (editingReport && editingReport.type === 'achievement') {
          const st = students.find((s) => s.id === studentId);
          if (!st) {
            setIsSubmitting(false);
            return;
          }
          const orig = achievements.find((a) => a.id === editingReport.id);
          if (orig) {
            updateAchievement({
              ...orig,
              studentId: st.id,
              studentName: st.fullName,
              group: st.group,
              date,
              category: 'Điểm cao',
              title: achievementTitle.trim(),
              description: achievementDesc.trim() || `Đề xuất khen thưởng bởi ${reporterRole} ${reporterName}`,
              pointsBonus,
              level: achievementLevel,
              proofImageUrl: proofImageUrl || undefined,
              reportedBy: `${reporterRole}: ${reporterName}`,
              reporterRole,
            });
          }
        } else if (selectionMode === 'multiple') {
          if (selectedStudentIds.length === 0) {
            alert('Vui lòng chọn ít nhất một học sinh được khen thưởng!');
            setIsSubmitting(false);
            return;
          }
          const itemsToBatch: Omit<Achievement, 'id' | 'createdAt'>[] = [];
          selectedStudentIds.forEach((sid) => {
            const st = students.find((s) => s.id === sid);
            if (!st) return;
            itemsToBatch.push({
              classId: classInfo.id,
              studentId: st.id,
              studentName: st.fullName,
              group: st.group,
              date,
              category: 'Điểm cao',
              title: achievementTitle.trim(),
              description: achievementDesc.trim() || `Đề xuất khen thưởng bởi ${reporterRole} ${reporterName}`,
              pointsBonus,
              level: achievementLevel,
              status: 'Chờ GVCN duyệt',
              proofImageUrl: proofImageUrl || undefined,
              reportedBy: `${reporterRole}: ${reporterName}`,
              reporterRole,
              reporterStudentId: currentUser?.studentId,
            });
          });
          batchAddAchievements(itemsToBatch);
        } else {
          const st = students.find((s) => s.id === studentId);
          if (!st) {
            setIsSubmitting(false);
            return;
          }
          addAchievement({
            classId: classInfo.id,
            studentId: st.id,
            studentName: st.fullName,
            group: st.group,
            date,
            category: 'Điểm cao',
            title: achievementTitle.trim(),
            description: achievementDesc.trim() || `Đề xuất khen thưởng bởi ${reporterRole} ${reporterName}`,
            pointsBonus,
            level: achievementLevel,
            status: 'Chờ GVCN duyệt',
            proofImageUrl: proofImageUrl || undefined,
            reportedBy: `${reporterRole}: ${reporterName}`,
            reporterRole,
            reporterStudentId: currentUser?.studentId,
          });
        }
      } else if (reportType === 'weekly_summary') {
        // Xác định phạm vi báo cáo:
        // - Tổ trưởng: Báo cáo cho Tổ của mình
        // - Các cán bộ lớp còn lại: Báo cáo chung cho Tập thể Lớp
        const isWholeClass = selectedScope === 'Toàn lớp';
        const isAcademicOfficer = reporterRole === 'Lớp phó học tập';

        const targetStudentName = isWholeClass ? 'Tập thể Lớp' : `Tập thể ${selectedScope}`;
        const targetGroup = isWholeClass ? 'Toàn lớp' : selectedScope;
        const targetStudentId = isWholeClass
          ? (classInfo.id || 'cls-11a2')
          : (students.find((s) => s.group === selectedScope)?.id || students[0]?.id || 'cls-11a2');

        const defaultTitle = isWholeClass
          ? (isAcademicOfficer
              ? `Báo cáo học tập & nề nếp chung của Tập thể Lớp (Đánh giá: ${groupRating})`
              : `Báo cáo nề nếp tuần của Tập thể Lớp (Đánh giá: ${groupRating})`)
          : `Báo cáo nề nếp tuần của ${selectedScope} (Đánh giá: ${groupRating})`;

        const defaultDesc = isWholeClass
          ? (isAcademicOfficer
              ? (groupNotes.trim() || `Báo cáo tình hình học tập và nề nếp chung toàn lớp do Lớp phó học tập ${reporterName} lập. Xếp loại: ${groupRating}. (Ghi chú: Điểm hồng/khen thưởng đã cộng vào từng tổ, không cộng thêm điểm cho tập thể lớp)`)
              : (groupNotes.trim() || `Báo cáo nề nếp chung toàn lớp do ${reporterRole} ${reporterName} lập. Xếp loại: ${groupRating}. (Ghi chú: Điểm hồng/khen thưởng đã cộng vào từng tổ, không cộng thêm điểm cho tập thể lớp)`))
          : (groupNotes.trim() || `Báo cáo nề nếp do ${reporterRole} ${reporterName} lập. Xếp loại: ${groupRating}`);

        // QUY TẮC CỘNG ĐIỂM:
        // Khi báo cáo tập thể lớp: TUYỆT ĐỐI KHÔNG CỘNG THÊM ĐIỂM (pointsBonus: 0)
        // vì các học sinh đạt điểm hồng hoặc được khen đã được cộng điểm trực tiếp cho tổ.
        // Chỉ khi báo cáo cho từng Tổ thì tổ xếp loại Tốt mới được cộng +5đ vào điểm của Tổ đó.
        const bonus = isWholeClass ? 0 : (groupRating === 'Tốt' ? 5 : 0);

        // Create weekly note through violation/achievement audit
        addAchievement({
          classId: classInfo.id,
          studentId: targetStudentId,
          studentName: targetStudentName,
          group: targetGroup,
          date,
          category: isAcademicOfficer ? 'Học tập' : 'Khác',
          title: defaultTitle,
          description: defaultDesc,
          pointsBonus: bonus,
          level: 'Lớp',
          status: 'Chờ GVCN duyệt',
          reportedBy: `${reporterRole}: ${reporterName}`,
          reporterRole,
          reporterStudentId: currentUser?.studentId,
        });
      }

      // Explicitly push immediately to cloud server to ensure data is synced instantaneously
      await StorageService.pushToCloudServer();

      // Dispatch local event for same-browser multi-tab synchronization
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new Event('so_thi_dua_storage_synced'));
      }

      setSubmittedNotice(true);
      setTimeout(() => {
        setSubmittedNotice(false);
        setIsSubmitting(false);
        onClose();
      }, 1400);
    } catch (err) {
      console.error('[ClassOfficerModal submit error]', err);
      setIsSubmitting(false);
      setSubmittedNotice(true);
      setTimeout(() => {
        setSubmittedNotice(false);
        onClose();
      }, 1400);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (reportType === 'violation' && duplicateMatches.length > 0 && !showDuplicateConfirm) {
      setShowDuplicateConfirm(true);
      return;
    }

    await executeSubmit();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl animate-fade-in text-xs text-slate-800 overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 shrink-0 bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/20">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-900">
                  {editingReport ? 'Cập Nhật & Sửa Báo Cáo Cán Bộ Lớp' : 'Cổng Báo Cáo Cán Bộ Lớp & Sao Đỏ'}
                </h3>
                <span className="text-[10px] bg-blue-100 text-blue-800 border border-blue-200 px-2 py-0.5 rounded-full font-bold">
                  Năm học {classInfo.academicYear}
                </span>
              </div>
              <p className="text-slate-500 text-xs">
                {editingReport
                  ? `Chỉnh sửa nội dung báo cáo nề nếp đã gửi cho GVCN (${classInfo.homeroomTeacher || 'Thầy Võ Văn Triết'})`
                  : `Gửi trực tiếp vào Bảng Báo Cáo & Phê duyệt của GVCN ${classInfo.homeroomTeacher || 'lớp'}`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-200/60 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submittedNotice ? (
          <div className="p-10 flex flex-col items-center justify-center text-center space-y-3">
            <div className="w-16 h-16 rounded-3xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center animate-bounce">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h4 className="text-base font-bold text-slate-900">
              {editingReport ? 'Báo Cáo Đã Cập Nhật Thành Công!' : 'Báo Cáo Đã Gửi Thành Công!'}
            </h4>
            <p className="text-slate-600 text-xs max-w-sm">
              {editingReport
                ? `Thông tin chỉnh sửa đã được đồng bộ chuẩn xác vào danh sách phê duyệt của GVCN ${classInfo.homeroomTeacher || 'Thầy Võ Văn Triết'}.`
                : `Thông tin đã được chuyển vào mục "Báo Cáo Chờ Duyệt" của ${classInfo.homeroomTeacher || 'GVCN'} để kiểm tra và cập nhật điểm thi đua.`}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-4">
            {/* 1. Officer Role & Identity */}
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
              <label className="block font-bold text-[11px] uppercase tracking-wider text-blue-700 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                <span>1. Người lập báo cáo (Ban Cán Sự Lớp / Sao Đỏ)</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="text-[11px] text-slate-600 font-semibold block mb-1">Chức vụ trong lớp:</label>
                  <select
                    value={reporterRole}
                    onChange={(e) => {
                      const newRole = e.target.value as ClassOfficerRole;
                      setReporterRole(newRole);
                      const appointedName = getOfficerNameForRole(newRole);
                      if (appointedName) {
                        setReporterName(appointedName);
                      }
                      const isLeader = newRole.startsWith('Tổ trưởng');
                      const targetGrp =
                        newRole === 'Tổ trưởng Tổ 1' ? 'Tổ 1' :
                        newRole === 'Tổ trưởng Tổ 2' ? 'Tổ 2' :
                        newRole === 'Tổ trưởng Tổ 3' ? 'Tổ 3' :
                        newRole === 'Tổ trưởng Tổ 4' ? 'Tổ 4' : null;

                      if (isLeader && targetGrp) {
                        setSelectedScope(targetGrp);
                        const grpStudents = students.filter((s) => s.group === targetGrp);
                        if (grpStudents.length > 0 && !grpStudents.some((s) => s.id === studentId)) {
                          setStudentId(grpStudents[0].id);
                        }
                      } else {
                        setSelectedScope('Toàn lớp');
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold text-xs outline-none focus:border-blue-500"
                  >
                    {officerRoles.map((r) => (
                      <option key={r.role} value={r.role}>
                        {r.icon} {r.role}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] text-slate-600 font-semibold block mb-1">Họ tên cán bộ lớp:</label>
                  <input
                    type="text"
                    value={reporterName}
                    onChange={(e) => setReporterName(e.target.value)}
                    placeholder="Ví dụ: Nguyễn Văn An (Lớp trưởng)"
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold text-xs outline-none focus:border-blue-500"
                    required
                  />
                </div>
              </div>
            </div>

            {/* 2. Action Type Switcher (Bổ sung rõ ràng Điểm Trừ và Điểm Cộng) */}
            <div className="space-y-1.5">
              <label className="block font-bold text-[11px] uppercase tracking-wider text-blue-700">
                2. Loại báo cáo cần gửi lên GVCN (Điểm Trừ / Điểm Cộng / Tổng hợp)
              </label>

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setReportType('violation')}
                  className={`p-3 rounded-2xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    reportType === 'violation'
                      ? 'bg-rose-50 border-rose-400 text-rose-950 font-bold shadow-xs ring-1 ring-rose-400'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <AlertTriangle className="w-5 h-5 text-rose-600" />
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-black">Báo Cáo Vi Phạm</span>
                  </div>
                  <span className="text-[10px] font-extrabold text-rose-700 bg-rose-100 px-2 py-0.2 rounded-full border border-rose-200">
                    🔴 ĐIỂM TRỪ
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setReportType('achievement')}
                  className={`p-3 rounded-2xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    reportType === 'achievement'
                      ? 'bg-emerald-50 border-emerald-400 text-emerald-950 font-bold shadow-xs ring-1 ring-emerald-400'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Star className="w-5 h-5 fill-emerald-600 text-emerald-600" />
                  <div className="flex items-center gap-1">
                    <span className="text-xs font-black">Khen Thưởng</span>
                  </div>
                  <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-100 px-2 py-0.2 rounded-full border border-emerald-200">
                    ⭐ ĐIỂM CỘNG
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setReportType('weekly_summary')}
                  className={`p-3 rounded-2xl border flex flex-col items-center gap-1 transition-all cursor-pointer ${
                    reportType === 'weekly_summary'
                      ? 'bg-blue-50 border-blue-400 text-blue-950 font-bold shadow-xs ring-1 ring-blue-400'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <ClipboardList className="w-5 h-5 text-blue-600" />
                  <span className="text-xs font-black">
                    {reporterRole === 'Lớp phó học tập'
                      ? 'Báo Cáo Học Tập'
                      : reporterRole.startsWith('Tổ trưởng')
                      ? 'Tổng Hợp Tổ'
                      : 'Tổng Hợp Lớp'}
                  </span>
                  <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.2 rounded-full border border-blue-200">
                    📋 NỀ NẾP TUẦN
                  </span>
                </button>
              </div>
            </div>

            {/* 3. Form Content according to Report Type */}
            {reportType === 'violation' && (
              <div className="space-y-3.5 p-4 rounded-2xl bg-slate-50 border border-rose-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Tùy chọn: Chọn nhiều học sinh cùng lỗi hoặc chọn 1 học sinh */}
                {!editingReport && (
                  <div className="flex items-center justify-between gap-2 p-1 bg-white rounded-xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setSelectionMode('multiple')}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        selectionMode === 'multiple'
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Chọn Nhiều Học Sinh Cùng Lỗi (Báo Cáo Nhanh)</span>
                      {selectedStudentIds.length > 0 && (
                        <span className="ml-1 px-1.5 py-0.2 rounded-full bg-white/25 text-white text-[10px] font-black">
                          {selectedStudentIds.length}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectionMode('single')}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        selectionMode === 'single'
                          ? 'bg-slate-800 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>Chọn 1 Học Sinh (Sổ xuống)</span>
                    </button>
                  </div>
                )}

                {selectionMode === 'multiple' && !editingReport ? (
                  <StudentMultiSelector
                    students={eligibleStudents}
                    selectedStudentIds={selectedStudentIds}
                    onChange={setSelectedStudentIds}
                    accentColor="rose"
                    helperText={
                      isGroupLeader && leaderAssignedGroup
                        ? `Cán bộ lớp chọn các bạn thuộc ${leaderAssignedGroup} cùng phạm lỗi này để lập biên bản nhanh gửi GVCN.`
                        : 'Cán bộ lớp chọn các bạn cùng phạm một lỗi (VD: cùng nói chuyện, quên bài...). Báo cáo sẽ được gửi lên GVCN cho tất cả các bạn được chọn.'
                    }
                  />
                ) : (
                  <div>
                    <label className="block text-slate-700 font-bold mb-1 flex items-center justify-between">
                      <span>Học sinh vi phạm *</span>
                      {isGroupLeader && leaderAssignedGroup ? (
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300">
                          Thành viên {leaderAssignedGroup} ({eligibleStudents.length} bạn)
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-blue-800 bg-blue-100 px-2 py-0.5 rounded-md border border-blue-300">
                          Toàn lớp ({students.length} bạn)
                        </span>
                      )}
                    </label>
                    <select
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold text-xs outline-none focus:border-rose-500 cursor-pointer"
                    >
                      {eligibleStudents.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.studentCode} - {st.fullName} ({st.group})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-slate-700 font-bold flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-rose-600" />
                        <span>Ngày & Tiết vi phạm (Báo cáo BGH) *</span>
                      </label>
                      <span className="text-[10px] font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded-full border border-rose-200">
                        {weekInfo.title}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="px-2.5 py-2 rounded-xl bg-white border border-rose-300 text-slate-900 font-bold text-xs outline-none focus:ring-1 focus:ring-rose-400"
                        required
                      />
                      <select
                        value={violationPeriod}
                        onChange={(e) => setViolationPeriod(e.target.value)}
                        className="px-2.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold text-xs outline-none"
                      >
                        <option value="Đầu giờ 15p">Đầu giờ 15p</option>
                        <option value="Tiết 1">Tiết 1</option>
                        <option value="Tiết 2">Tiết 2</option>
                        <option value="Tiết 3">Tiết 3</option>
                        <option value="Tiết 4">Tiết 4</option>
                        <option value="Tiết 5">Tiết 5</option>
                        <option value="Giờ ra chơi">Giờ ra chơi</option>
                        <option value="Chào cờ">Chào cờ</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Quick Presets */}
                <div>
                  <label className="text-[11px] text-slate-600 font-bold block mb-1.5">Lỗi vi phạm thường gặp (chọn nhanh):</label>
                  <div className="flex flex-wrap gap-1.5">
                    {quickViolations.map((v, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setViolationType(v.type);
                          setPointsDeducted(v.pts);
                          setViolationContent(v.label);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-300 hover:border-rose-300 text-slate-700 hover:text-rose-900 text-[11px] transition-all cursor-pointer font-medium"
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <label className="block text-slate-700 font-bold mb-1">Nội dung chi tiết vụ việc *</label>
                    <input
                      type="text"
                      value={violationContent}
                      onChange={(e) => setViolationContent(e.target.value)}
                      placeholder="Mô tả cụ thể hành vi vi phạm (để trống sẽ tự lấy theo loại lỗi)..."
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-medium text-xs outline-none focus:border-rose-500"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Đề xuất trừ điểm</label>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      value={pointsDeducted}
                      onChange={(e) => setPointsDeducted(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 font-black text-xs outline-none focus:border-rose-500 text-center"
                    />
                  </div>
                </div>

                {/* Minh chứng đa phương tiện ảnh chụp */}
                <MediaUploader
                  value={proofImageUrl}
                  onChange={setProofImageUrl}
                  category="violation"
                  label="Ảnh minh chứng vi phạm (Chụp ảnh camera / Tải tệp)"
                  helperText="Cán bộ lớp chụp ảnh trực tiếp bằng điện thoại để GVCN có căn cứ duyệt vi phạm."
                />
              </div>
            )}

            {reportType === 'achievement' && (
              <div className="space-y-3.5 p-4 rounded-2xl bg-slate-50 border border-emerald-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Tùy chọn: Chọn nhiều học sinh cùng khen thưởng hoặc chọn 1 học sinh */}
                {!editingReport && (
                  <div className="flex items-center justify-between gap-2 p-1 bg-white rounded-xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setSelectionMode('multiple')}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        selectionMode === 'multiple'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Chọn Nhiều Học Sinh Cùng Khen Thưởng (Nhanh)</span>
                      {selectedStudentIds.length > 0 && (
                        <span className="ml-1 px-1.5 py-0.2 rounded-full bg-white/25 text-white text-[10px] font-black">
                          {selectedStudentIds.length}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectionMode('single')}
                      className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        selectionMode === 'single'
                          ? 'bg-slate-800 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <User className="w-3.5 h-3.5 text-slate-400" />
                      <span>Chọn 1 Học Sinh (Sổ xuống)</span>
                    </button>
                  </div>
                )}

                {selectionMode === 'multiple' && !editingReport ? (
                  <StudentMultiSelector
                    students={eligibleStudents}
                    selectedStudentIds={selectedStudentIds}
                    onChange={setSelectedStudentIds}
                    accentColor="emerald"
                    helperText={
                      isGroupLeader && leaderAssignedGroup
                        ? `Cán bộ lớp chọn các bạn thuộc ${leaderAssignedGroup} cùng đạt thành tích / việc tốt này để báo cáo GVCN cộng điểm.`
                        : 'Cán bộ lớp chọn các bạn cùng đạt thành tích này (VD: nhóm bạn trực nhật tốt, đoạt giải phong trào, điểm 10...). Báo cáo sẽ được gửi lên GVCN cho tất cả các bạn được chọn.'
                    }
                  />
                ) : (
                  <div>
                    <label className="block text-slate-700 font-bold mb-1 flex items-center justify-between">
                      <span>Học sinh được khen thưởng *</span>
                      {isGroupLeader && leaderAssignedGroup ? (
                        <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-300">
                          Thành viên {leaderAssignedGroup} ({eligibleStudents.length} bạn)
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md border border-emerald-300">
                          Toàn lớp ({students.length} bạn)
                        </span>
                      )}
                    </label>
                    <select
                      value={studentId}
                      onChange={(e) => setStudentId(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold text-xs outline-none focus:border-emerald-500 cursor-pointer"
                    >
                      {eligibleStudents.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.studentCode} - {st.fullName} ({st.group})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-slate-700 font-bold flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Ngày ghi nhận việc tốt *</span>
                        </label>
                        <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-200">
                          {weekInfo.title}
                        </span>
                      </div>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full px-2.5 py-2 rounded-xl bg-white border border-emerald-300 text-slate-900 font-bold text-xs outline-none focus:ring-1 focus:ring-emerald-400"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-bold mb-1">Cấp khen thưởng</label>
                      <select
                        value={achievementLevel}
                        onChange={(e) => setAchievementLevel(e.target.value as any)}
                        className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold text-xs outline-none focus:border-emerald-500"
                      >
                        <option value="Lớp">Cấp Lớp (Sinh hoạt / 15p)</option>
                        <option value="Trường">Cấp Trường (Đoàn / Phong trào)</option>
                        <option value="Huyện">Cấp Huyện</option>
                        <option value="Tỉnh">Cấp Tỉnh</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* Quick Presets */}
                <div>
                  <label className="text-[11px] text-slate-600 font-bold block mb-1.5">Gợi ý thành tích nhanh:</label>
                  <div className="flex flex-wrap gap-1.5">
                    {quickAchievements.map((a, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => {
                          setAchievementTitle(a.title);
                          setPointsBonus(a.pts);
                          setAchievementLevel(a.level);
                          setAchievementDesc(a.label);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-emerald-50 border border-slate-300 hover:border-emerald-300 text-slate-700 hover:text-emerald-900 text-[11px] transition-all cursor-pointer font-medium"
                      >
                        {a.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="sm:col-span-2">
                    <label className="block text-slate-700 font-bold mb-1">Tiêu đề việc tốt / thành tích *</label>
                    <input
                      type="text"
                      value={achievementTitle}
                      onChange={(e) => setAchievementTitle(e.target.value)}
                      placeholder="Ví dụ: Đạt điểm 10 kiểm tra miệng môn Hóa..."
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-medium text-xs outline-none focus:border-emerald-500"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">Đề xuất cộng điểm</label>
                    <input
                      type="number"
                      min="1"
                      max="50"
                      value={pointsBonus}
                      onChange={(e) => setPointsBonus(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 font-black text-xs outline-none focus:border-emerald-500 text-center"
                    />
                  </div>
                </div>

                {/* Minh chứng đa phương tiện ảnh giấy khen / bài kiểm tra */}
                <MediaUploader
                  value={proofImageUrl}
                  onChange={setProofImageUrl}
                  category="achievement"
                  label="Ảnh minh chứng việc tốt / Giấy khen / Điểm 10"
                  helperText="Chụp ảnh bài kiểm tra điểm cao hoặc việc tốt để GVCN tuyên dương."
                />
              </div>
            )}

            {reportType === 'weekly_summary' && (
              <div className="space-y-3.5 p-4 rounded-2xl bg-slate-50 border border-blue-200">
                {/* Lớp phó học tập highlight notice */}
                {reporterRole === 'Lớp phó học tập' && (
                  <div className="p-3 rounded-xl bg-blue-100/80 border border-blue-300 text-blue-900 text-xs flex items-start gap-2.5">
                    <span className="text-lg">📚</span>
                    <div className="leading-relaxed">
                      <strong className="font-bold text-blue-950">Quy định quyền hạn:</strong> Lớp phó học tập chịu trách nhiệm theo dõi và <strong>báo cáo nề nếp, tình hình học tập chung cho toàn thể Tập thể Lớp {classInfo.name}</strong> (truy bài 15 phút đầu giờ, bài tập về nhà, kết quả kiểm tra miệng, kiểm tra 15 phút, điểm dưới 5 và điểm 10). Báo cáo không bị giới hạn trong phạm vi một tổ riêng lẻ.
                    </div>
                  </div>
                )}

                {/* Quy định không cộng điểm khi báo cáo tập thể lớp */}
                {!isGroupLeader && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-start gap-2.5">
                    <span className="text-lg">⚖️</span>
                    <div className="leading-relaxed">
                      <strong className="font-bold text-amber-950">Quy định tính điểm thi đua:</strong> Cán bộ lớp báo cáo chung cho <strong>Tập thể Lớp</strong>. Nếu trong tuần có học sinh đạt <strong>điểm hồng</strong> (điểm 10, phát biểu bài tốt) hoặc được khen thưởng thì cán bộ lớp ghi nhận vào nội dung bên dưới, <strong>hệ thống sẽ KHÔNG cộng điểm thêm (0 điểm)</strong> do điểm thi đua đã được cộng trực tiếp cho từng Tổ của học sinh đó.
                    </div>
                  </div>
                )}

                {/* Khung ngày tháng chọn để báo cáo */}
                <div className="p-3 bg-blue-50/80 rounded-2xl border border-blue-200 space-y-1.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                    <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-blue-600" />
                      <span>Ngày ghi nhận báo cáo (Báo cáo BGH) *</span>
                    </label>
                    <span className="text-[11px] font-bold text-blue-900 bg-blue-100 px-2.5 py-0.5 rounded-full border border-blue-300 w-fit">
                      Thuộc {weekInfo.title} ({weekInfo.dateRangeText})
                    </span>
                  </div>
                  <input
                    type="date"
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white border border-blue-200 text-slate-900 font-bold outline-none focus:border-blue-500 text-xs"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {isGroupLeader
                        ? 'Phạm vi báo cáo nề nếp tổ *'
                        : reporterRole === 'Lớp phó học tập'
                        ? 'Phạm vi báo cáo nề nếp học tập *'
                        : 'Phạm vi báo cáo nề nếp *'}
                    </label>
                    {isGroupLeader && leaderAssignedGroup ? (
                      <div className="w-full px-3 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 font-bold text-xs flex items-center justify-between">
                        <span>📌 {leaderAssignedGroup} (Tổ trưởng: {reporterName})</span>
                        <span className="text-[10px] text-amber-800 font-semibold bg-amber-200/70 px-2 py-0.5 rounded">
                          Thành viên trong tổ
                        </span>
                      </div>
                    ) : (
                      <div className="w-full px-3 py-2.5 rounded-xl bg-blue-50 border border-blue-300 text-blue-950 font-bold text-xs flex items-center justify-between">
                        <span>🏫 Tập thể Lớp {classInfo.name} ({classInfo.academicYear})</span>
                        <span className="text-[10px] text-blue-800 font-semibold bg-blue-200/70 px-2 py-0.5 rounded">
                          Toàn thể lớp
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-slate-700 font-bold mb-1">
                      {isGroupLeader
                        ? `Xếp loại nề nếp ${leaderAssignedGroup}`
                        : reporterRole === 'Lớp phó học tập'
                        ? 'Đánh giá nề nếp học tập toàn lớp'
                        : 'Đánh giá nề nếp chung cả lớp'}
                    </label>
                    <select
                      value={groupRating}
                      onChange={(e) => setGroupRating(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-bold text-xs outline-none focus:border-blue-500"
                    >
                      <option value="Tốt">Tốt (Học bài và làm bài đầy đủ, nhiều điểm tốt)</option>
                      <option value="Khá">Khá (Còn 1-2 bạn quên bài tập hoặc điểm dưới 5)</option>
                      <option value="Trung bình">Trung bình (Nhiều bạn mất trật tự, chưa thuộc bài)</option>
                      <option value="Cần cố gắng">Cần cố gắng (Chưa nghiêm túc trong giờ học)</option>
                    </select>
                  </div>
                </div>

                {/* Score notice box */}
                <div className="p-2.5 rounded-xl bg-white border border-slate-200 text-xs flex items-center justify-between">
                  <span className="text-slate-600 font-medium">Điểm thi đua ghi nhận vào báo cáo này:</span>
                  {isGroupLeader ? (
                    <span className="font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                      {groupRating === 'Tốt' ? `+5 điểm thưởng cho ${leaderAssignedGroup}` : '0 điểm'}
                    </span>
                  ) : (
                    <span className="font-bold text-slate-800 bg-slate-100 px-2.5 py-1 rounded-md border border-slate-300">
                      0 điểm (Không cộng thêm - Điểm hồng/khen đã cộng cho từng tổ)
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">
                    {reporterRole === 'Lớp phó học tập'
                      ? `Nhận xét tình hình học tập toàn lớp gửi GVCN (${classInfo.homeroomTeacher || 'Thầy/Cô'}):`
                      : reporterRole.startsWith('Tổ trưởng')
                      ? `Nhận xét chi tiết của Tổ trưởng gửi GVCN (${classInfo.homeroomTeacher || 'Thầy/Cô'}):`
                      : `Nhận xét chi tiết của Cán bộ lớp gửi GVCN (${classInfo.homeroomTeacher || 'Thầy/Cô'}):`}
                  </label>
                  <textarea
                    rows={3}
                    value={groupNotes}
                    onChange={(e) => setGroupNotes(e.target.value)}
                    placeholder={
                      reporterRole === 'Lớp phó học tập'
                        ? 'Ví dụ: Tuần này về học tập lớp học tương đối tốt, chuẩn bị bài 15 phút nghiêm túc. Cụ thể có ... bạn điểm dưới 5 (chưa học bài cũ môn Sử), có ... bạn đạt điểm 10 kiểm tra miệng...'
                        : 'Ghi chú về các thành viên gương mẫu hoặc các bạn cần nhắc nhở trong tuần...'
                    }
                    className="w-full px-3 py-2 rounded-xl bg-white border border-slate-300 text-slate-900 font-medium text-xs outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            )}

            {/* Cảnh báo trùng lỗi vi phạm cùng ngày */}
            {reportType === 'violation' && duplicateMatches.length > 0 && !showDuplicateConfirm && (
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-extrabold text-xs text-amber-950">
                        Cảnh báo: Đã có lỗi giống nhau trong ngày {formatDateShortVN(date)}!
                      </p>
                      <p className="text-[11px] text-amber-900 mt-0.5">
                        {duplicateMatches.length === 1
                          ? 'Học sinh này đã được ghi nhận cùng lỗi trong ngày. Vui lòng kiểm tra để tránh báo cáo trùng 2 lần:'
                          : `Có ${duplicateMatches.length} học sinh đã được ghi nhận cùng lỗi trong ngày. Vui lòng kiểm tra để tránh báo cáo trùng:`}
                      </p>
                    </div>
                  </div>
                  {selectionMode === 'multiple' && !editingReport && (
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedStudentIds((prev) =>
                          prev.filter((id) => !duplicateStudentIdSet.has(id))
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-amber-200/80 hover:bg-amber-300 text-amber-950 font-bold text-[11px] shrink-0 cursor-pointer"
                    >
                      Bỏ chọn {duplicateMatches.length} HS trùng
                    </button>
                  )}
                </div>
                <ul className="space-y-1 text-[11px] bg-white/80 rounded-xl p-2 border border-amber-200 max-h-28 overflow-y-auto">
                  {duplicateMatches.map((m) => (
                    <li key={`${m.studentId}-${m.existingId}`} className="text-amber-950">
                      • <strong>{m.studentName}</strong>: {m.existingContent} (-{m.existingPoints}đ)
                      {m.existingReporter ? ` • Do ${m.existingReporter}` : ''}
                      {m.existingStatus ? ` (${m.existingStatus})` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Hộp xác nhận khi bấm Gửi báo cáo có lỗi trùng cùng ngày */}
            {reportType === 'violation' && duplicateMatches.length > 0 && showDuplicateConfirm && (
              <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-400 text-rose-950 space-y-2.5 shadow-sm">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-extrabold text-xs sm:text-sm text-rose-900">
                      Xác nhận tránh báo cáo nhầm 2 lần cùng ngày ({formatDateShortVN(date)})
                    </p>
                    <p className="text-[11px] text-rose-800">
                      Hệ thống phát hiện lỗi vi phạm này đã tồn tại trong ngày cho học sinh bên dưới. Nếu là nhập nhầm, vui lòng bấm <strong>Hủy bỏ</strong>:
                    </p>
                    <ul className="space-y-1 text-[11px] bg-white rounded-xl p-2 border border-rose-200 max-h-28 overflow-y-auto">
                      {duplicateMatches.map((m) => (
                        <li key={`${m.studentId}-${m.existingId}`}>
                          • <strong>{m.studentName}</strong>: {m.existingContent} (-{m.existingPoints}đ)
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowDuplicateConfirm(false)}
                    className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-bold text-xs cursor-pointer"
                  >
                    Hủy bỏ (Không gửi vì nhập nhầm)
                  </button>
                  {selectionMode === 'multiple' && !editingReport && nonDuplicateSelectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => executeSubmit(duplicateStudentIdSet)}
                      disabled={isSubmitting}
                      className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs cursor-pointer"
                    >
                      Bỏ {duplicateMatches.length} HS trùng, chỉ gửi {nonDuplicateSelectedIds.length} HS mới
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => executeSubmit()}
                    disabled={isSubmitting}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer"
                  >
                    Vẫn gửi thêm lần 2 (Không nhầm)
                  </button>
                </div>
              </div>
            )}

            {/* Note about linkage to GVCN */}
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-[11px] flex items-start gap-2">
              <Sparkles className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                <strong>Quy trình liên kết:</strong> Báo cáo sau khi gửi sẽ xuất hiện ngay trên Bảng điều khiển của GVCN với trạng thái <em>"Chờ GVCN duyệt"</em>. GVCN ({classInfo.homeroomTeacher || 'Thầy/Cô'}) sẽ xem xét và nhấn Duyệt để chính thức tính vào điểm thi đua tuần và xuất vào báo cáo BGH.
              </span>
            </div>

            {/* Submit Button */}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-bold text-xs shadow-md shadow-blue-600/20 transition-all active:scale-95 cursor-pointer disabled:cursor-not-allowed"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Đang Đồng Bộ Lên Máy Chủ...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>
                      {editingReport
                        ? 'Lưu Cập Nhật Báo Cáo'
                        : selectionMode === 'multiple' && reportType !== 'weekly_summary'
                        ? `Gửi Báo Cáo (${selectedStudentIds.length} HS) Cho GVCN Duyệt`
                        : 'Gửi Báo Cáo Cho GVCN Duyệt'}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
