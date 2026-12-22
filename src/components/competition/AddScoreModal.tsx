import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { DEFAULT_COMPETITION_CRITERIA } from '../../data/mockData';
import { CompetitionLog } from '../../types';
import {
  X,
  Trophy,
  Plus,
  Minus,
  Check,
  Users,
  Calendar,
  ListFilter,
  User,
  Edit3,
  Trash2,
  RotateCcw,
  Sparkles,
  History,
  AlertTriangle,
  Star,
} from 'lucide-react';
import { getWeekInfoForDate } from '../../services/weeklyReportService';
import { getCommonDateOptions, PRESET_BONUS_OPTIONS, PRESET_PENALTY_OPTIONS } from '../../utils/scoreDropdownOptions';
import { sortRecordsByEventDate } from '../../utils/dateSort';
import { StudentMultiSelector } from '../common/StudentMultiSelector';
import { StorageService } from '../../services/storage';
import {
  findDuplicateViolationsForStudents,
  formatDateShortVN,
} from '../../utils/duplicateViolationDetector';

interface AddScoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultStudentId?: string;
  initialLog?: CompetitionLog | null;
}

export const AddScoreModal: React.FC<AddScoreModalProps> = ({
  isOpen,
  onClose,
  defaultStudentId,
  initialLog,
}) => {
  const {
    students,
    classInfo,
    addCompetitionScore,
    batchAddCompetitionScores,
    updateCompetitionScore,
    deleteCompetitionLog,
    addViolation,
    batchAddViolations,
    addAchievement,
    batchAddAchievements,
    violations,
    competitionLogs,
    currentUser,
    activeRole,
  } = useApp();

  const isOfficerUser =
    currentUser?.role === 'CANBOLOP' ||
    currentUser?.role === 'HOCSINH' ||
    activeRole === 'CANBOLOP' ||
    activeRole === 'HOCSINH';
  const officerRoleLabel = currentUser?.officerRole || 'Lớp trưởng';

  // Active editing log state (either from props or selected from the recent list)
  const [currentEditingLog, setCurrentEditingLog] = useState<CompetitionLog | null>(initialLog || null);
  const isEditMode = Boolean(currentEditingLog);

  const [scoreType, setScoreType] = useState<'bonus' | 'penalty'>('bonus');
  const [targetType, setTargetType] = useState<'individual' | 'multiple' | 'group'>('multiple');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>(() => {
    if (defaultStudentId) return [defaultStudentId];
    return students[0] ? [students[0].id] : [];
  });
  const [selectedStudentId, setSelectedStudentId] = useState(defaultStudentId || students[0]?.id || '');
  const [selectedGroup, setSelectedGroup] = useState<'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4'>('Tổ 1');
  const [date, setDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedCriteriaId, setSelectedCriteriaId] = useState<string>('');

  const [customTitle, setCustomTitle] = useState('Đạt điểm 9-10 kiểm tra, việc tốt');
  const [customPoints, setCustomPoints] = useState<number>(2);
  const [note, setNote] = useState('');
  const [showRecentLogs, setShowRecentLogs] = useState(false);
  const [showDuplicateConfirm, setShowDuplicateConfirm] = useState(false);

  const prevOpenRef = useRef(false);
  const prevInitialLogIdRef = useRef<string | undefined>(undefined);

  // Sync state ONLY when modal transitions from closed to open or when initialLog ID changes
  useEffect(() => {
    if (!isOpen) {
      prevOpenRef.current = false;
      return;
    }

    const isNewlyOpened = !prevOpenRef.current && isOpen;
    const isLogChanged = initialLog?.id !== prevInitialLogIdRef.current;

    if (isNewlyOpened || isLogChanged) {
      prevOpenRef.current = true;
      prevInitialLogIdRef.current = initialLog?.id;

      if (initialLog) {
        setCurrentEditingLog(initialLog);
        const isBonus = initialLog.points >= 0;
        setScoreType(isBonus ? 'bonus' : 'penalty');
        setSelectedStudentId(initialLog.studentId);
        setDate(initialLog.date || new Date().toISOString().split('T')[0]);
        setCustomTitle(initialLog.title);
        setCustomPoints(Math.abs(initialLog.points));
        setNote(initialLog.note || '');
        setTargetType('individual');
      } else {
        setCurrentEditingLog(null);
        setScoreType('bonus');
        const firstStudentId = defaultStudentId || students[0]?.id || '';
        setSelectedStudentId(firstStudentId);
        setSelectedStudentIds(firstStudentId ? [firstStudentId] : []);
        setDate(new Date().toISOString().split('T')[0]);
        setCustomTitle('Đạt điểm 9-10 kiểm tra, việc tốt');
        setCustomPoints(2);
        setNote('');
      }
    }
  }, [isOpen, initialLog?.id, defaultStudentId]);

  // Keep student selection valid on initial open if empty
  useEffect(() => {
    if (isOpen && !selectedStudentId && students.length > 0) {
      setSelectedStudentId(students[0].id);
    }
  }, [isOpen, selectedStudentId, students.length]);

  const weekInfo = getWeekInfoForDate(date);
  const dateOptions = useMemo(() => getCommonDateOptions(date), [date]);

  // Handle bonus preset dropdown
  const handleSelectBonusPreset = (title: string) => {
    const matched = PRESET_BONUS_OPTIONS.find((b) => b.title === title);
    if (matched) {
      setCustomTitle(matched.title);
      setCustomPoints(matched.pts);
      setScoreType('bonus');
    }
  };

  // Handle penalty preset dropdown
  const handleSelectPenaltyPreset = (content: string) => {
    const matched = PRESET_PENALTY_OPTIONS.find((p) => p.content === content);
    if (matched) {
      setCustomTitle(matched.content);
      setCustomPoints(matched.pts);
      setScoreType('penalty');
    }
  };

  // Handle criteria chip click
  const handleSelectCriteria = (crit: (typeof DEFAULT_COMPETITION_CRITERIA)[0]) => {
    setSelectedCriteriaId(crit.id);
    setCustomTitle(crit.name);
    setCustomPoints(Math.abs(crit.points));
    if (crit.points < 0) {
      setScoreType('penalty');
    } else {
      setScoreType('bonus');
    }
  };

  const filteredCriteria = DEFAULT_COMPETITION_CRITERIA.filter((c) => {
    if (selectedCategory === 'all') return true;
    return c.category === selectedCategory;
  });

  const handleStartEditLog = (log: CompetitionLog) => {
    setCurrentEditingLog(log);
    const isBonus = log.points >= 0;
    setScoreType(isBonus ? 'bonus' : 'penalty');
    setSelectedStudentId(log.studentId);
    setDate(log.date || new Date().toISOString().split('T')[0]);
    setCustomTitle(log.title);
    setCustomPoints(Math.abs(log.points));
    setNote(log.note || '');
    setTargetType('individual');
  };

  const handleCancelEdit = () => {
    setCurrentEditingLog(null);
    setScoreType('bonus');
    setSelectedStudentId(defaultStudentId || students[0]?.id || '');
    setDate(new Date().toISOString().split('T')[0]);
    setCustomTitle('Đạt điểm 9-10 kiểm tra, việc tốt');
    setCustomPoints(2);
    setNote('');
  };

  const handleDeleteCurrentLog = () => {
    if (!currentEditingLog) return;
    const ptsText = currentEditingLog.points > 0 ? `+${currentEditingLog.points}` : `${currentEditingLog.points}`;
    const confirmed = window.confirm(
      `Thầy/Cô có chắc chắn muốn xóa bản ghi điểm (${ptsText}đ) của học sinh ${currentEditingLog.studentName}?\n\nĐiểm số học sinh sẽ được hoàn lại tự động ngay tức thì.`
    );
    if (!confirmed) return;

    deleteCompetitionLog(currentEditingLog.id);
    handleCancelEdit();
    onClose();
  };

  const targetStudentsForDupCheck = useMemo(() => {
    if (scoreType !== 'penalty') return [];
    if (isEditMode || targetType === 'individual') {
      const st = students.find((s) => s.id === selectedStudentId);
      return st ? [st] : [];
    }
    if (targetType === 'multiple') {
      return selectedStudentIds
        .map((sid) => students.find((s) => s.id === sid))
        .filter((s): s is NonNullable<typeof s> => Boolean(s));
    }
    return students.filter((s) => s.group === selectedGroup);
  }, [scoreType, isEditMode, targetType, selectedStudentId, selectedStudentIds, selectedGroup, students]);

  const duplicateMatches = useMemo(() => {
    if (scoreType !== 'penalty') return [];
    const effectiveDate = date || new Date().toISOString().split('T')[0];
    return findDuplicateViolationsForStudents({
      targetStudents: targetStudentsForDupCheck,
      date: effectiveDate,
      type: customTitle,
      content: note.trim() || customTitle,
      existingViolations: violations || [],
      existingCompetitionLogs: competitionLogs || [],
      excludeCompetitionLogId: currentEditingLog?.id,
    });
  }, [
    scoreType,
    targetStudentsForDupCheck,
    date,
    customTitle,
    note,
    violations,
    competitionLogs,
    currentEditingLog?.id,
  ]);

  useEffect(() => {
    setShowDuplicateConfirm(false);
  }, [isOpen, scoreType, date, customTitle, note, targetType, selectedStudentId, selectedStudentIds, selectedGroup]);

  const duplicateStudentIdSet = useMemo(
    () => new Set(duplicateMatches.map((m) => m.studentId)),
    [duplicateMatches]
  );

  const nonDuplicateTargetCount = useMemo(
    () => targetStudentsForDupCheck.filter((s) => !duplicateStudentIdSet.has(s.id)).length,
    [targetStudentsForDupCheck, duplicateStudentIdSet]
  );

  const performSubmit = (skipIds?: Set<string>) => {
    const effectiveDate = date || new Date().toISOString().split('T')[0];
    const finalPoints = scoreType === 'bonus' ? Math.abs(customPoints) : -Math.abs(customPoints);

    if (isEditMode && currentEditingLog) {
      // SỬA ĐIỂM
      const student = students.find((s) => s.id === selectedStudentId);
      if (!student) return;

      const updated: CompetitionLog = {
        ...currentEditingLog,
        studentId: student.id,
        studentName: student.fullName,
        group: student.group,
        classId: student.classId || classInfo?.id || 'cls-11a2',
        type: scoreType,
        title: customTitle,
        points: finalPoints,
        date: effectiveDate,
        note,
      };

      updateCompetitionScore(updated);
      setShowDuplicateConfirm(false);
      onClose();
      return;
    }

    // NẾU NGƯỜI GỬI LÀ CÁN BỘ LỚP -> GỬI BÁO CÁO CHỜ GVCN DUYỆT
    if (isOfficerUser) {
      const reporter = `${officerRoleLabel}: ${currentUser?.fullName || 'Cán bộ lớp'}`;
      const absPoints = Math.abs(customPoints);
      let targetStudentsList =
        targetType === 'multiple'
          ? selectedStudentIds.map((sid) => students.find((s) => s.id === sid)).filter(Boolean)
          : targetType === 'individual'
          ? [students.find((s) => s.id === selectedStudentId)].filter(Boolean)
          : students.filter((s) => s.group === selectedGroup);

      if (skipIds) {
        targetStudentsList = targetStudentsList.filter((st) => st && !skipIds.has(st.id));
      }

      if (targetStudentsList.length === 0) {
        setShowDuplicateConfirm(false);
        return;
      }

      if (scoreType === 'penalty') {
        if (targetStudentsList.length === 1) {
          const st = targetStudentsList[0]!;
          addViolation({
            classId: st.classId || classInfo?.id || 'cls-11a2',
            studentId: st.id,
            studentName: st.fullName,
            group: st.group,
            date: effectiveDate,
            type: customTitle,
            content: note.trim() || customTitle,
            pointsDeducted: absPoints,
            status: 'Chờ GVCN duyệt',
            reportedBy: reporter,
            reporterRole: officerRoleLabel,
            reporterStudentId: currentUser?.studentId,
            note: `Báo cáo do cán bộ lớp: ${officerRoleLabel} - ${currentUser?.fullName || 'Cán bộ lớp'} gửi vào hệ thống. ${note}`.trim(),
            actionTaken: `Cán bộ lớp đã nhắc nhở, chờ ${classInfo?.homeroomTeacher || 'GVCN'} duyệt xử lý`,
          });
        } else {
          batchAddViolations(
            targetStudentsList.map((st) => ({
              classId: st!.classId || classInfo?.id || 'cls-11a2',
              studentId: st!.id,
              studentName: st!.fullName,
              group: st!.group,
              date: effectiveDate,
              type: customTitle,
              content: note.trim() || customTitle,
              pointsDeducted: absPoints,
              status: 'Chờ GVCN duyệt' as const,
              reportedBy: reporter,
              reporterRole: officerRoleLabel,
              reporterStudentId: currentUser?.studentId,
              note: `Báo cáo do cán bộ lớp: ${officerRoleLabel} - ${currentUser?.fullName || 'Cán bộ lớp'} gửi vào hệ thống. ${note}`.trim(),
              actionTaken: `Cán bộ lớp đã nhắc nhở, chờ ${classInfo?.homeroomTeacher || 'GVCN'} duyệt xử lý`,
            }))
          );
        }
      } else {
        if (targetStudentsList.length === 1) {
          const st = targetStudentsList[0]!;
          addAchievement({
            classId: st.classId || classInfo?.id || 'cls-11a2',
            studentId: st.id,
            studentName: st.fullName,
            group: st.group,
            date: effectiveDate,
            category: 'Khác',
            title: customTitle,
            description: note.trim() || `Đề xuất khen thưởng bởi ${officerRoleLabel} ${currentUser?.fullName || 'Cán bộ lớp'}`,
            pointsBonus: absPoints,
            level: 'Lớp',
            status: 'Chờ GVCN duyệt',
            reportedBy: reporter,
            reporterRole: officerRoleLabel,
            reporterStudentId: currentUser?.studentId,
          });
        } else {
          batchAddAchievements(
            targetStudentsList.map((st) => ({
              classId: st!.classId || classInfo?.id || 'cls-11a2',
              studentId: st!.id,
              studentName: st!.fullName,
              group: st!.group,
              date: effectiveDate,
              category: 'Khác' as const,
              title: customTitle,
              description: note.trim() || `Đề xuất khen thưởng bởi ${officerRoleLabel} ${currentUser?.fullName || 'Cán bộ lớp'}`,
              pointsBonus: absPoints,
              level: 'Lớp' as const,
              status: 'Chờ GVCN duyệt' as const,
              reportedBy: reporter,
              reporterRole: officerRoleLabel,
              reporterStudentId: currentUser?.studentId,
            }))
          );
        }
      }

      StorageService.pushToCloudServer().catch(() => {});
      setShowDuplicateConfirm(false);
      onClose();
      return;
    }

    // THÊM MỚI ĐIỂM (DÀNH CHO GVCN / ADMIN)
    if (targetType === 'multiple') {
      const idsToSave = skipIds
        ? selectedStudentIds.filter((sid) => !skipIds.has(sid))
        : selectedStudentIds;
      if (idsToSave.length === 0) {
        setShowDuplicateConfirm(false);
        return;
      }
      const logsToBatch: (Omit<CompetitionLog, 'id' | 'createdAt'>)[] = [];
      idsToSave.forEach((sid) => {
        const student = students.find((s) => s.id === sid);
        if (!student) return;
        logsToBatch.push({
          classId: student.classId || classInfo?.id || 'cls-11a2',
          type: scoreType,
          studentId: student.id,
          studentName: student.fullName,
          group: student.group,
          category: (selectedCategory !== 'all' ? selectedCategory : (scoreType === 'bonus' ? 'study' : 'discipline')) as any,
          title: customTitle,
          points: finalPoints,
          date: effectiveDate,
          recordedBy: currentUser?.fullName || classInfo?.homeroomTeacher || 'GVCN Võ Văn Triết',
          note,
        });
      });
      if (logsToBatch.length > 0) {
        batchAddCompetitionScores(logsToBatch);
      }
      setShowDuplicateConfirm(false);
      onClose();
      return;
    } else if (targetType === 'individual') {
      const student = students.find((s) => s.id === selectedStudentId);
      if (!student) return;

      addCompetitionScore({
        classId: student.classId || classInfo?.id || 'cls-11a2',
        type: scoreType,
        studentId: student.id,
        studentName: student.fullName,
        group: student.group,
        category: (selectedCategory !== 'all' ? selectedCategory : 'study') as any,
        title: customTitle,
        points: finalPoints,
        date: effectiveDate,
        recordedBy: currentUser?.fullName || classInfo?.homeroomTeacher || 'GVCN Võ Văn Triết',
        note,
      });
    } else {
      // Group target: give points to all students in that group
      let groupStudents = students.filter((s) => s.group === selectedGroup);
      if (skipIds) {
        groupStudents = groupStudents.filter((s) => !skipIds.has(s.id));
      }
      const logsToBatch: (Omit<CompetitionLog, 'id' | 'createdAt'>)[] = [];
      groupStudents.forEach((student) => {
        logsToBatch.push({
          classId: student.classId || classInfo?.id || 'cls-11a2',
          type: scoreType,
          studentId: student.id,
          studentName: student.fullName,
          group: student.group,
          category: (selectedCategory !== 'all' ? selectedCategory : 'activities') as any,
          title: `[Điểm ${selectedGroup}] ${customTitle}`,
          points: finalPoints,
          date: effectiveDate,
          recordedBy: currentUser?.fullName || classInfo?.homeroomTeacher || 'GVCN Võ Văn Triết',
          note: `Áp dụng cả ${selectedGroup}. ${note}`,
        });
      });
      if (logsToBatch.length > 0) {
        batchAddCompetitionScores(logsToBatch);
      }
    }

    setShowDuplicateConfirm(false);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim()) return;
    if (!isEditMode && targetType === 'multiple' && selectedStudentIds.length === 0) return;

    if (scoreType === 'penalty' && duplicateMatches.length > 0 && !showDuplicateConfirm) {
      setShowDuplicateConfirm(true);
      return;
    }

    performSubmit();
  };

  // Recent logs of class sorted strictly by event date
  const recentLogs = useMemo(() => {
    return sortRecordsByEventDate(competitionLogs, 'desc').slice(0, 10);
  }, [competitionLogs]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/50 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl animate-fade-in text-xs text-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-200 shrink-0">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
                isEditMode
                  ? 'bg-amber-50 text-amber-600 border-amber-300'
                  : scoreType === 'bonus'
                  ? 'bg-emerald-50 text-emerald-600 border-emerald-300'
                  : 'bg-rose-50 text-rose-600 border-rose-300'
              }`}
            >
              {isEditMode ? <Edit3 className="w-5 h-5" /> : <Trophy className="w-5 h-5" />}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  {isEditMode ? 'Chỉnh Sửa Điểm Thi Đua (Sửa / Xóa)' : 'Ghi Nhận Điểm Thi Đua / Nề Nếp'}
                </h3>
                {isEditMode ? (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300 animate-pulse">
                    Đang ở chế độ Sửa
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-100 text-blue-800 border border-blue-200">
                    QĐ 88/QĐ-THPTQT
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">
                {isEditMode
                  ? `Đang chỉnh sửa bản ghi điểm của học sinh ${currentEditingLog?.studentName}`
                  : 'Cộng thưởng (Đ.6), trừ vi phạm (Đ.5) hoặc phục hồi sửa sai (Đ.7) quy về tối đa 100 điểm'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-4 sm:p-6 overflow-y-auto space-y-4">
          {isEditMode && (
            <div className="p-3 bg-amber-50 rounded-2xl border border-amber-300 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-amber-700" />
                <span className="font-bold text-amber-950">
                  Chế độ chỉnh sửa điểm: Đang sửa bản ghi ID <span className="font-mono">{currentEditingLog?.id}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={handleCancelEdit}
                className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 text-amber-900 font-bold hover:bg-amber-100 transition-colors cursor-pointer"
              >
                Hủy chế độ sửa
              </button>
            </div>
          )}

          {/* 1. Target Select (Hỗ trợ: Chọn nhiều học sinh cùng lỗi/thưởng, 1 học sinh, hoặc cả tổ) */}
          <div className="space-y-2">
            {!isEditMode && (
              <div className="flex items-center justify-between gap-1.5 p-1 bg-slate-100 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setTargetType('multiple')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                    targetType === 'multiple'
                      ? scoreType === 'bonus'
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-rose-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Chọn Nhiều Học Sinh (Nhanh)</span>
                  {selectedStudentIds.length > 0 && (
                    <span className="ml-1 px-1.5 py-0.2 rounded-full bg-white/25 text-white text-[10px] font-black">
                      {selectedStudentIds.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setTargetType('individual')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                    targetType === 'individual'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  <span>1 Học Sinh</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTargetType('group')}
                  className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                    targetType === 'group'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 text-blue-200" />
                  <span>Cả Tổ</span>
                </button>
              </div>
            )}

            {targetType === 'multiple' && !isEditMode ? (
              <StudentMultiSelector
                students={students}
                selectedStudentIds={selectedStudentIds}
                onChange={setSelectedStudentIds}
                accentColor={scoreType === 'bonus' ? 'emerald' : 'rose'}
                helperText={
                  scoreType === 'bonus'
                    ? 'Chọn các học sinh cùng được cộng điểm / tuyên dương tiêu chí này.'
                    : 'Chọn các học sinh cùng vi phạm một lỗi để trừ điểm nhanh chóng.'
                }
              />
            ) : targetType === 'individual' ? (
              <div>
                <label className="block text-slate-800 font-black mb-1.5 text-xs flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <User className="w-4 h-4 text-blue-600" />
                    <span>CHỌN HỌC SINH (LIST SỔ XUỐNG) *</span>
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">{students.length} học sinh</span>
                </label>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold text-xs outline-none focus:border-blue-500 focus:bg-white shadow-xs cursor-pointer"
                >
                  {students.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.studentCode} - {st.fullName} ({st.group} • Điểm hiện tại: {st.totalScore ?? 100}đ)
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-slate-800 font-black mb-1.5 text-xs">CHỌN TỔ ĐƯỢC ÁP DỤNG ĐIỂM:</label>
                <select
                  value={selectedGroup}
                  onChange={(e) => setSelectedGroup(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold text-xs outline-none focus:border-blue-500 focus:bg-white shadow-xs cursor-pointer"
                >
                  <option value="Tổ 1">Tổ 1 ({students.filter((s) => s.group === 'Tổ 1').length} học sinh)</option>
                  <option value="Tổ 2">Tổ 2 ({students.filter((s) => s.group === 'Tổ 2').length} học sinh)</option>
                  <option value="Tổ 3">Tổ 3 ({students.filter((s) => s.group === 'Tổ 3').length} học sinh)</option>
                  <option value="Tổ 4">Tổ 4 ({students.filter((s) => s.group === 'Tổ 4').length} học sinh)</option>
                </select>
              </div>
            )}
          </div>

          {/* 2. List sổ xuống ngày tháng ghi nhận điểm thi đua */}
          <div className="p-3.5 bg-blue-50/80 rounded-2xl border border-blue-200 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
              <label className="text-xs font-black text-blue-900 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-blue-600" />
                <span>2. CHỌN NGÀY THÁNG GHI NHẬN (LIST SỔ XUỐNG) *</span>
              </label>
              <span className="text-[11px] font-bold text-blue-900 bg-blue-100 px-2.5 py-0.5 rounded-full border border-blue-300 w-fit">
                Thuộc {weekInfo.title} ({weekInfo.dateRangeText})
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] text-slate-500 block mb-1 font-semibold">List ngày trong tuần:</span>
                <select
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-blue-300 text-slate-900 font-bold outline-none focus:border-blue-500 text-xs shadow-xs cursor-pointer"
                >
                  {dateOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block mb-1 font-semibold">Hoặc chọn lịch cụ thể:</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-blue-300 text-slate-900 font-bold outline-none focus:border-blue-500 text-xs shadow-xs cursor-pointer"
                  required
                />
              </div>
            </div>
          </div>

          {/* 3. Loại điểm: Điểm Thưởng (+) vs Điểm Trừ (-) */}
          <div>
            <label className="block text-slate-800 font-black mb-1.5 text-xs">
              3. LOẠI ĐIỂM THI ĐUA *
            </label>
            <div className="flex items-center gap-2 p-1.5 rounded-xl bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setScoreType('bonus');
                  if (!isEditMode) setCustomPoints(2);
                }}
                className={`flex-1 py-2 rounded-lg font-bold transition-all text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                  scoreType === 'bonus'
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>Điểm Thưởng Khen Thưởng (+)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setScoreType('penalty');
                  if (!isEditMode) setCustomPoints(2);
                }}
                className={`flex-1 py-2 rounded-lg font-bold transition-all text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                  scoreType === 'penalty'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Minus className="w-4 h-4" />
                <span>Điểm Trừ Vi Phạm (-)</span>
              </button>
            </div>
          </div>

          {/* 4. List sổ xuống điểm thưởng / điểm trừ tương ứng */}
          {scoreType === 'bonus' ? (
            <div className="space-y-1.5">
              <label className="block text-slate-800 font-black text-xs uppercase tracking-wide flex items-center gap-1.5">
                <ListFilter className="w-4 h-4 text-amber-600" />
                <span>4. CHỌN MỨC ĐIỂM THƯỞNG (LIST SỔ XUỐNG) *</span>
              </label>
              <select
                onChange={(e) => handleSelectBonusPreset(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-950 font-bold text-xs outline-none focus:border-amber-600 focus:bg-white shadow-xs cursor-pointer"
              >
                <option value="">-- Bấm vào đây để chọn nhanh mức điểm thưởng chuẩn QĐ 88 --</option>
                {PRESET_BONUS_OPTIONS.map((b, idx) => (
                  <option key={idx} value={b.title}>
                    +{b.pts} điểm (Cấp {b.level}): {b.title}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label className="block text-slate-800 font-black text-xs uppercase tracking-wide flex items-center gap-1.5">
                <ListFilter className="w-4 h-4 text-rose-600" />
                <span>4. CHỌN MỨC ĐIỂM TRỪ (LIST SỔ XUỐNG) *</span>
              </label>
              <select
                onChange={(e) => handleSelectPenaltyPreset(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-rose-50 border-2 border-rose-300 text-rose-950 font-bold text-xs outline-none focus:border-rose-600 focus:bg-white shadow-xs cursor-pointer"
              >
                <option value="">-- Bấm vào đây để chọn nhanh mức điểm trừ chuẩn QĐ 88 --</option>
                {PRESET_PENALTY_OPTIONS.map((p, idx) => (
                  <option key={idx} value={p.content}>
                    -{p.pts} điểm: {p.content}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Quick Category Filter for criteria cloud */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-slate-700 font-bold">TIÊU CHÍ MẪU CHUẨN:</label>
              <div className="flex items-center gap-1 text-[11px] overflow-x-auto pb-1 max-w-[70%]">
                {[
                  { key: 'all', label: 'Tất cả' },
                  { key: 'Ý thức học tập', label: 'Học tập' },
                  { key: 'Chấp hành nội quy', label: 'Nội quy' },
                  { key: 'Đạo đức, ứng xử', label: 'Đạo đức' },
                  { key: 'Hoạt động phong trào', label: 'Phong trào' },
                  { key: 'Vệ sinh, tác phong', label: 'Sửa sai' },
                ].map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setSelectedCategory(item.key)}
                    className={`px-2.5 py-1 rounded-lg font-bold whitespace-nowrap transition-colors cursor-pointer ${
                      selectedCategory === item.key
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:text-slate-900 bg-slate-100'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Quick criteria chip cloud */}
            <div className="max-h-36 overflow-y-auto p-2.5 rounded-xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {filteredCriteria.map((crit) => {
                const isSelected = selectedCriteriaId === crit.id;
                return (
                  <button
                    key={crit.id}
                    type="button"
                    onClick={() => handleSelectCriteria(crit)}
                    className={`p-2 rounded-xl text-left border flex items-center justify-between transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-blue-100 border-blue-500 text-blue-950 font-bold shadow-xs'
                        : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <p className="truncate text-xs font-semibold text-slate-900">{crit.name}</p>
                      {crit.approver && (
                        <p className="text-[10px] text-slate-500 truncate">
                          Xác nhận: {crit.approver} {crit.proof ? `• ${crit.proof}` : ''}
                        </p>
                      )}
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md font-extrabold text-[11px] shrink-0 ${
                        crit.points > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {crit.points > 0 ? `+${crit.points}` : crit.points}đ
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Custom Point and Title */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-slate-700 font-bold mb-1">NỘI DUNG GHI NHẬN *</label>
              <input
                type="text"
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="VD: Điểm 10 môn Toán, Giúp bạn làm bài..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-medium outline-none focus:border-blue-500 focus:bg-white"
                required
              />
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">SỐ ĐIỂM (CỘNG / TRỪ) *</label>
              <div className="flex items-center gap-1">
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={customPoints}
                  onChange={(e) => setCustomPoints(Math.abs(Number(e.target.value)) || 1)}
                  className={`w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border font-black text-center text-sm outline-none ${
                    scoreType === 'bonus'
                      ? 'text-emerald-700 border-emerald-300 bg-emerald-50/50'
                      : 'text-rose-700 border-rose-300 bg-rose-50/50'
                  }`}
                  required
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-bold mb-1">GHI CHÚ CHI TIẾT (NẾU CÓ)</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Tiết 3 cô Mai dạy Lý, tuyên dương trước lớp..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          {/* Quick list of recent records with SỬA and XÓA */}
          <div className="pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setShowRecentLogs(!showRecentLogs)}
              className="w-full flex items-center justify-between p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <History className="w-4 h-4 text-blue-600" />
                <span>Danh sách điểm đã ghi gần đây của lớp ({competitionLogs.length} bản ghi)</span>
              </span>
              <span className="text-blue-600 underline text-[11px]">
                {showRecentLogs ? 'Thu gọn ▲' : 'Xem để Sửa / Xóa nhanh ▼'}
              </span>
            </button>

            {showRecentLogs && (
              <div className="mt-2 max-h-52 overflow-y-auto divide-y divide-slate-200 border border-slate-200 rounded-xl bg-slate-50/70 p-1">
                {recentLogs.length === 0 ? (
                  <p className="p-3 text-center text-slate-500 italic">Chưa có bản ghi điểm thi đua nào.</p>
                ) : (
                  recentLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-2 flex items-center justify-between gap-2 hover:bg-white rounded-lg transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-900">{log.studentName}</span>
                          <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-200 text-slate-700 font-semibold">
                            {log.group}
                          </span>
                          <span className="text-[10px] text-slate-500">{log.date}</span>
                        </div>
                        <p className="text-[11px] text-slate-600 truncate">{log.title}</p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`px-2 py-0.5 rounded-md font-black text-xs ${
                            log.points > 0
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : 'bg-rose-100 text-rose-800 border border-rose-300'
                          }`}
                        >
                          {log.points > 0 ? `+${log.points}` : log.points}đ
                        </span>

                        <button
                          type="button"
                          onClick={() => handleStartEditLog(log)}
                          className="p-1.5 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 cursor-pointer"
                          title="Sửa điểm này"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Xóa bản ghi (${log.points > 0 ? `+${log.points}` : log.points}đ) của học sinh ${
                                  log.studentName
                                }?\n\nĐiểm số sẽ được hoàn lại tự động.`
                              )
                            ) {
                              deleteCompetitionLog(log.id);
                              if (currentEditingLog?.id === log.id) {
                                handleCancelEdit();
                              }
                            }
                          }}
                          className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                          title="Xóa điểm này"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* Cảnh báo trùng lỗi trừ điểm cùng ngày */}
          {scoreType === 'penalty' && duplicateMatches.length > 0 && (
            <div
              className={`p-4 rounded-2xl border-2 space-y-2.5 animate-fade-in ${
                showDuplicateConfirm
                  ? 'bg-rose-50 border-rose-400 text-rose-950 shadow-md'
                  : 'bg-amber-50 border-amber-300 text-amber-950'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className={`w-5 h-5 shrink-0 mt-0.5 ${
                      showDuplicateConfirm ? 'text-rose-600' : 'text-amber-600'
                    }`}
                  />
                  <div>
                    <p className="font-black text-xs uppercase tracking-wide">
                      {showDuplicateConfirm
                        ? `Cảnh báo nhập nhầm: ${duplicateMatches.length} học sinh đã bị trừ lỗi giống nhau ngày ${formatDateShortVN(date)}!`
                        : `Cảnh báo trùng lỗi trừ điểm trong ngày ${formatDateShortVN(date)}`}
                    </p>
                    <p className="text-[11px] mt-0.5 leading-relaxed opacity-90">
                      Học sinh sau đây đã có lỗi tương tự trong cùng ngày. Hãy kiểm tra lại để tránh trừ điểm 2 lần:
                    </p>
                  </div>
                </div>

                {!isEditMode && targetType === 'multiple' && !showDuplicateConfirm && (
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedStudentIds((prev) => prev.filter((id) => !duplicateStudentIdSet.has(id)))
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-[11px] whitespace-nowrap cursor-pointer shrink-0 shadow-2xs"
                  >
                    Bỏ chọn {duplicateMatches.length} HS trùng
                  </button>
                )}
              </div>

              <ul className="space-y-1 max-h-28 overflow-y-auto pl-1">
                {duplicateMatches.map((m) => (
                  <li
                    key={`${m.studentId}_${m.existingId}`}
                    className="text-[11px] bg-white/80 border border-amber-200/80 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <strong className="text-slate-900">{m.studentName}</strong>
                      <span className="text-slate-600"> — Đã có lỗi: </span>
                      <span className="font-bold text-rose-700">“{m.existingContent}”</span>
                      {m.existingReporter && (
                        <span className="text-slate-500"> ({m.existingReporter})</span>
                      )}
                    </div>
                    <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-black text-[10px] shrink-0">
                      -{m.existingPoints}đ
                    </span>
                  </li>
                ))}
              </ul>

              {showDuplicateConfirm && (
                <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-rose-200">
                  <button
                    type="button"
                    onClick={() => {
                      setShowDuplicateConfirm(false);
                      onClose();
                    }}
                    className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs cursor-pointer shadow-xs"
                  >
                    Hủy bỏ (Không lưu vì nhập nhầm)
                  </button>

                  {!isEditMode && targetType !== 'individual' && nonDuplicateTargetCount > 0 && (
                    <button
                      type="button"
                      onClick={() => performSubmit(duplicateStudentIdSet)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs cursor-pointer shadow-xs"
                    >
                      Bỏ {duplicateMatches.length} HS trùng, chỉ lưu {nonDuplicateTargetCount} HS mới
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => performSubmit()}
                    className="px-3 py-2 rounded-xl bg-white hover:bg-rose-50 border border-rose-300 text-rose-800 font-bold text-xs cursor-pointer"
                  >
                    Vẫn ghi trừ điểm lần 2 (Không nhầm)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Footer Submit / Actions */}
          <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-200">
            <div>
              {isEditMode && (
                <button
                  type="button"
                  onClick={handleDeleteCurrentLog}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 font-bold transition-all active:scale-95 cursor-pointer shadow-xs"
                >
                  <Trash2 className="w-4 h-4 text-rose-600" />
                  <span>Xóa Bản Ghi Điểm</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors cursor-pointer"
              >
                Hủy
              </button>

              <button
                type="submit"
                className={`flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold shadow-md transition-all active:scale-95 cursor-pointer text-white ${
                  isEditMode
                    ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20'
                    : scoreType === 'bonus'
                    ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                    : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'
                }`}
              >
                <Check className="w-4 h-4 stroke-[3]" />
                <span>
                  {isEditMode
                    ? 'Lưu Cập Nhật Điểm (Sửa)'
                    : targetType === 'multiple'
                    ? `Xác Nhận Ghi Điểm Cho ${selectedStudentIds.length} HS`
                    : 'Xác Nhận Ghi Điểm'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
