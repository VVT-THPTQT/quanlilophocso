import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Violation } from '../../types';
import { X, AlertTriangle, Save, Bell, Calendar, Trash2, CheckCircle2, ChevronDown, ListFilter, User, Users, Star } from 'lucide-react';
import { getWeekInfoForDate } from '../../services/weeklyReportService';
import { getCommonDateOptions, PRESET_PENALTY_OPTIONS } from '../../utils/scoreDropdownOptions';
import { MediaUploader } from '../common/MediaUploader';
import { StudentMultiSelector } from '../common/StudentMultiSelector';
import { StorageService } from '../../services/storage';
import {
  findDuplicateViolationsForStudents,
  formatDateShortVN,
} from '../../utils/duplicateViolationDetector';

interface ViolationModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultStudentId?: string;
  initialViolation?: Violation | null;
  onSwitchToAchievement?: () => void;
}

export const ViolationModal: React.FC<ViolationModalProps> = ({
  isOpen,
  onClose,
  defaultStudentId,
  initialViolation,
  onSwitchToAchievement,
}) => {
  const {
    students,
    allStudents,
    classInfo,
    violations,
    competitionLogs,
    addViolation,
    batchAddViolations,
    updateViolation,
    deleteViolation,
    currentUser,
    activeRole,
  } = useApp();

  const isOfficerUser =
    currentUser?.role === 'CANBOLOP' ||
    currentUser?.role === 'HOCSINH' ||
    activeRole === 'CANBOLOP' ||
    activeRole === 'HOCSINH';
  const officerRoleLabel = currentUser?.officerRole || 'Lớp trưởng';

  const isEditMode = Boolean(initialViolation);

  // Xác định đúng lớp học mục tiêu của bản ghi (đặc biệt khi sửa cho 11A6 hoặc lớp khác)
  const targetClassId = initialViolation?.classId || classInfo?.id || 'cls-11a2';
  const targetClassStudents = React.useMemo(() => {
    let list = (allStudents || []).filter(
      (s) => s.classId === targetClassId || (!s.classId && targetClassId === 'cls-11a2')
    );
    if (list.length === 0) list = students.length > 0 ? students : allStudents;
    if (initialViolation) {
      const matchSt = (allStudents || []).find(
        (s) =>
          s.id === initialViolation.studentId ||
          s.studentCode === initialViolation.studentId ||
          s.fullName === initialViolation.studentName
      );
      if (matchSt && !list.some((s) => s.id === matchSt.id)) {
        list = [matchSt, ...list];
      }
    }
    return list;
  }, [allStudents, targetClassId, students, initialViolation]);

  const [selectionMode, setSelectionMode] = useState<'single' | 'multiple'>('multiple');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>(() => {
    if (defaultStudentId) return [defaultStudentId];
    return targetClassStudents[0] ? [targetClassStudents[0].id] : [];
  });
  const [studentId, setStudentId] = useState(defaultStudentId || targetClassStudents[0]?.id || '');
  const [date, setDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [type, setType] = useState('Mất trật tự trong giờ học');
  const [content, setContent] = useState('');
  const [pointsDeducted, setPointsDeducted] = useState(2);
  const [actionTaken, setActionTaken] = useState('Nhắc nhở trước lớp');
  const [notifyParent, setNotifyParent] = useState(true);
  const [status, setStatus] = useState<Violation['status']>('Đã xử lý');
  const [note, setNote] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
  const [showDuplicateConfirm, setShowDuplicateConfirm] = useState(false);

  const prevOpenRef = useRef(false);
  const prevInitialVioIdRef = useRef<string | undefined>(undefined);

  // Sync state ONLY when modal transitions from closed to open or initialViolation changes
  useEffect(() => {
    if (!isOpen) {
      prevOpenRef.current = false;
      return;
    }

    const isNewlyOpened = !prevOpenRef.current && isOpen;
    const isVioChanged = initialViolation?.id !== prevInitialVioIdRef.current;

    if (isNewlyOpened || isVioChanged) {
      prevOpenRef.current = true;
      prevInitialVioIdRef.current = initialViolation?.id;

      if (initialViolation) {
        setSelectionMode('single');
        setStudentId(initialViolation.studentId);
        setSelectedStudentIds([initialViolation.studentId]);
        setDate(initialViolation.date || new Date().toISOString().split('T')[0]);
        setType(initialViolation.type || 'Mất trật tự trong giờ học');
        setContent(initialViolation.content || '');
        setPointsDeducted(Number(initialViolation.pointsDeducted) || 0);
        setActionTaken(initialViolation.actionTaken || 'Nhắc nhở trước lớp');
        setStatus(initialViolation.status || 'Đã duyệt');
        setNote(initialViolation.note || '');
        setProofImageUrl(initialViolation.proofImageUrl || null);
        setIsConfirmingDelete(false);
        setShowDuplicateConfirm(false);
      } else {
        setSelectionMode('multiple');
        const firstId = defaultStudentId || targetClassStudents[0]?.id || '';
        setStudentId(firstId);
        setSelectedStudentIds(firstId ? [firstId] : []);
        setDate(new Date().toISOString().split('T')[0]);
        setType('Mất trật tự trong giờ học');
        setContent('');
        setPointsDeducted(2);
        setActionTaken('Nhắc nhở trước lớp');
        setStatus('Đã xử lý');
        setNote('');
        setProofImageUrl(null);
        setIsConfirmingDelete(false);
        setShowDuplicateConfirm(false);
      }
    }
  }, [initialViolation?.id, isOpen, defaultStudentId]);

  // Keep studentId synced on initial open if empty
  useEffect(() => {
    if (isOpen && !studentId && targetClassStudents.length > 0) {
      const defId = defaultStudentId || targetClassStudents[0]?.id || '';
      setStudentId(defId);
      if (selectedStudentIds.length === 0 && defId) {
        setSelectedStudentIds([defId]);
      }
    }
  }, [isOpen, studentId, defaultStudentId, targetClassStudents.length]);

  const weekInfo = getWeekInfoForDate(date);
  const dateOptions = useMemo(() => getCommonDateOptions(date), [date]);
  const [selectedPenaltyPreset, setSelectedPenaltyPreset] = useState<string>('');

  const handleSelectPenaltyDropdown = (presetContent: string) => {
    setSelectedPenaltyPreset(presetContent);
    const matched = PRESET_PENALTY_OPTIONS.find((p) => p.content === presetContent);
    if (matched) {
      setType(matched.type);
      setPointsDeducted(matched.pts);
      setContent(matched.content);
      setActionTaken(matched.action);
    }
  };

  // Danh mục 12 lỗi vi phạm chuẩn theo Điều 5 Quyết định số 88/QĐ-THPTQT
  const violationTypes = [
    { label: 'Trễ học giờ tập trung (-2đ) [Đoàn trường trực cổng]', type: 'Trễ học tập trung', pts: 2, proof: 'Kết quả trực cổng', approver: 'Đoàn trường' },
    { label: 'Trễ học khi đã vào lớp (-3đ) [Sổ đầu bài]', type: 'Trễ học vào lớp', pts: 3, proof: 'Sổ đầu bài', approver: 'GVCN, GVBM' },
    { label: 'Vắng học không phép (-10đ) [Sổ đầu bài]', type: 'Vắng không phép', pts: 10, proof: 'Sổ đầu bài', approver: 'GVCN, GVBM' },
    { label: 'Không thuộc bài, làm việc riêng (-3đ/lần) [Sổ đầu bài]', type: 'Không thuộc bài, làm việc riêng', pts: 3, proof: 'Sổ đầu bài', approver: 'GVBM / GVCN' },
    { label: 'Mất trật tự trong giờ học (-2đ/lần) [Sổ đầu bài]', type: 'Mất trật tự trong giờ', pts: 2, proof: 'Sổ đầu bài', approver: 'GVBM / GVCN ghi nhận' },
    { label: 'Sai đồng phục, tác phong, xả rác, nam đeo khuyên tai (-3đ/lần)', type: 'Sai đồng phục, tác phong', pts: 3, proof: 'Hình ảnh / Sổ trực', approver: 'Đoàn trường / GV' },
    { label: 'Sử dụng điện thoại sai quy định trong giờ (-5đ/lần)', type: 'Sử dụng ĐT trong giờ học', pts: 5, proof: 'Sổ đầu bài', approver: 'GVBM / GVCN' },
    { label: 'Sử dụng điện thoại trong giờ kiểm tra (-20đ/lần)', type: 'Sử dụng ĐT giờ kiểm tra', pts: 20, proof: 'Sổ đầu bài', approver: 'GVBM / GVCN' },
    { label: 'Nói tục, chửi thề (-5đ/lần) [Sổ đầu bài/sân trường]', type: 'Nói tục, chửi thề', pts: 5, proof: 'Sổ đầu bài / Thông tin GV', approver: 'GVCN, GVBM' },
    { label: 'Vô lễ, xúc phạm người khác (-50đ/lần) [Biên bản]', type: 'Vô lễ, xúc phạm người khác', pts: 50, proof: 'Biên bản làm việc', approver: 'PHT, GVCN' },
    { label: 'Báo cáo sai họ tên khi vi phạm nề nếp (-10đ/lần)', type: 'Báo cáo sai họ tên', pts: 10, proof: 'DS đội nề nếp', approver: 'Đoàn trường' },
    { label: 'Đánh nhau, ATGT, thuốc lá, ma túy, lừa dối GV (-50đ/lần)', type: 'Vi phạm nghiêm trọng', pts: 50, proof: 'Biên bản / Hồ sơ kỷ luật', approver: 'Hội đồng kỷ luật' },
    { label: 'Khác (Tùy chỉnh điểm theo thực tế)', type: 'Khác', pts: 5, proof: 'GV ghi nhận', approver: 'GVCN' },
  ];

  const handleSelectPredefined = (item: typeof violationTypes[0]) => {
    setType(item.type);
    setPointsDeducted(item.pts);
    if (!content) setContent(item.label);
  };

  const targetStudentsForCheck = useMemo(() => {
    if (isEditMode || selectionMode === 'single') {
      const st =
        targetClassStudents.find((s) => s.id === studentId) ||
        allStudents.find((s) => s.id === studentId);
      return st ? [st] : [];
    }
    return selectedStudentIds
      .map((sid) => targetClassStudents.find((s) => s.id === sid) || allStudents.find((s) => s.id === sid))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  }, [isEditMode, selectionMode, studentId, selectedStudentIds, targetClassStudents, allStudents]);

  const duplicateMatches = useMemo(() => {
    const effectiveDate = date || new Date().toISOString().split('T')[0];
    return findDuplicateViolationsForStudents({
      targetStudents: targetStudentsForCheck,
      date: effectiveDate,
      type,
      content: content.trim() || type,
      existingViolations: violations || [],
      existingCompetitionLogs: competitionLogs || [],
      excludeViolationId: initialViolation?.id,
    });
  }, [targetStudentsForCheck, date, type, content, violations, competitionLogs, initialViolation?.id]);

  // Reset confirmation panel whenever key inputs change
  useEffect(() => {
    setShowDuplicateConfirm(false);
  }, [date, type, content, studentId, selectedStudentIds, selectionMode]);

  const duplicateStudentIdSet = useMemo(
    () => new Set(duplicateMatches.map((m) => m.studentId)),
    [duplicateMatches]
  );

  const nonDuplicateSelectedIds = useMemo(
    () => selectedStudentIds.filter((id) => !duplicateStudentIdSet.has(id)),
    [selectedStudentIds, duplicateStudentIdSet]
  );

  const performSave = (skipIds?: Set<string>) => {
    const reporter = isOfficerUser
      ? `${officerRoleLabel}: ${currentUser?.fullName || 'Cán bộ lớp'}`
      : currentUser?.fullName || classInfo?.homeroomTeacher || 'GVCN';
    const effectiveStatus: Violation['status'] = isOfficerUser ? 'Chờ GVCN duyệt' : 'Đã xử lý';
    const effectiveActionTaken = isOfficerUser
      ? `Cán bộ lớp (${officerRoleLabel}) đã nhắc nhở, chờ ${classInfo?.homeroomTeacher || 'GVCN'} duyệt xử lý`
      : actionTaken;
    const effectiveDate = date || new Date().toISOString().split('T')[0];
    const pts = Math.abs(Number(pointsDeducted) || 0);
    const violationDetail = content.trim() || type;

    // 1. Chế độ sửa bản ghi hiện có
    if (isEditMode && initialViolation) {
      const st =
        targetClassStudents.find((s) => s.id === studentId) ||
        allStudents.find((s) => s.id === studentId) ||
        targetClassStudents[0];
      if (!st) return;

      const effectiveClassId = st.classId || classInfo?.id || 'cls-11a2';
      updateViolation({
        ...initialViolation,
        studentId: st.id,
        studentName: st.fullName,
        group: st.group,
        classId: effectiveClassId,
        date: effectiveDate,
        type,
        content: violationDetail,
        pointsDeducted: pts,
        actionTaken,
        status: isOfficerUser ? 'Chờ GVCN duyệt' : status,
        note: note.trim() || `GVCN điều chỉnh điểm trừ (-${pts}đ)`,
        proofImageUrl: proofImageUrl || undefined,
        notifyParent,
        updatedAt: new Date().toISOString(),
      });
      StorageService.pushToCloudServer().catch(() => {});
      setShowDuplicateConfirm(false);
      onClose();
      return;
    }

    // 2. Chế độ chọn nhiều học sinh cùng vi phạm một lỗi
    if (selectionMode === 'multiple') {
      const idsToSave = skipIds
        ? selectedStudentIds.filter((sid) => !skipIds.has(sid))
        : selectedStudentIds;

      if (idsToSave.length === 0) {
        setShowDuplicateConfirm(false);
        return;
      }

      const itemsToBatch: Omit<Violation, 'id' | 'createdAt'>[] = [];
      idsToSave.forEach((sid) => {
        const st = targetClassStudents.find((s) => s.id === sid) || allStudents.find((s) => s.id === sid);
        if (!st) return;
        const effectiveClassId = st.classId || classInfo?.id || 'cls-11a2';

        itemsToBatch.push({
          classId: effectiveClassId,
          studentId: st.id,
          studentName: st.fullName,
          group: st.group,
          date: effectiveDate,
          type,
          content: violationDetail,
          pointsDeducted: pts,
          reportedBy: reporter,
          reporterRole: isOfficerUser ? officerRoleLabel : undefined,
          reporterStudentId: isOfficerUser ? currentUser?.studentId : undefined,
          note: isOfficerUser
            ? `Báo cáo do cán bộ lớp: ${officerRoleLabel} - ${currentUser?.fullName || 'Cán bộ lớp'} gửi vào hệ thống. ${violationDetail}`
            : violationDetail,
          proofImageUrl: proofImageUrl || undefined,
          status: effectiveStatus,
          actionTaken: effectiveActionTaken,
          notifyParent,
        });
      });

      if (itemsToBatch.length > 0) {
        batchAddViolations(itemsToBatch);
        StorageService.pushToCloudServer().catch(() => {});
      }
      setShowDuplicateConfirm(false);
      onClose();
      return;
    }

    // 3. Chế độ chọn 1 học sinh đơn lẻ
    const st =
      targetClassStudents.find((s) => s.id === studentId) ||
      allStudents.find((s) => s.id === studentId) ||
      targetClassStudents[0];
    if (!st) return;

    const effectiveClassId = st.classId || classInfo?.id || 'cls-11a2';
    addViolation({
      classId: effectiveClassId,
      studentId: st.id,
      studentName: st.fullName,
      group: st.group,
      date: effectiveDate,
      type,
      content: violationDetail,
      pointsDeducted: pts,
      reportedBy: reporter,
      reporterRole: isOfficerUser ? officerRoleLabel : undefined,
      reporterStudentId: isOfficerUser ? currentUser?.studentId : undefined,
      note: isOfficerUser
        ? `Báo cáo do cán bộ lớp: ${officerRoleLabel} - ${currentUser?.fullName || 'Cán bộ lớp'} gửi vào hệ thống. ${violationDetail}`
        : violationDetail,
      proofImageUrl: proofImageUrl || undefined,
      status: effectiveStatus,
      actionTaken: effectiveActionTaken,
      notifyParent,
    });

    StorageService.pushToCloudServer().catch(() => {});
    setShowDuplicateConfirm(false);
    onClose();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEditMode && selectionMode === 'multiple' && selectedStudentIds.length === 0) {
      return;
    }

    // Chặn lưu nhầm nếu học sinh đã có lỗi giống nhau trong cùng ngày
    if (duplicateMatches.length > 0 && !showDuplicateConfirm) {
      setShowDuplicateConfirm(true);
      return;
    }

    performSave();
  };

  const handleDelete = () => {
    if (!initialViolation) return;
    deleteViolation(initialViolation.id);
    setIsConfirmingDelete(false);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl animate-fade-in text-xs text-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-200 shrink-0 bg-slate-50/50 rounded-t-3xl">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
              isEditMode ? 'bg-amber-50 text-amber-600 border-amber-200' : 'bg-rose-50 text-rose-600 border-rose-200'
            }`}>
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                {isEditMode ? 'Chỉnh Sửa Điểm Trừ Vi Phạm' : 'Ghi Nhận Vi Phạm Nề Nếp'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEditMode
                  ? 'Điều chỉnh số điểm trừ hoặc xóa vi phạm khi duyệt sai / CBL báo cáo nhầm'
                  : 'Tự động trừ điểm thi đua và cập nhật hồ sơ kỷ luật báo cáo BGH'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {/* Warning banner in edit mode */}
          {isEditMode && (
            <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 text-amber-900 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div className="text-[11px] leading-relaxed">
                <strong>Chế độ điều chỉnh điểm của GVCN:</strong> Mọi thay đổi về số điểm trừ hoặc xóa bản ghi sẽ tự động tính toán lại điểm tổng kết, điểm tuần và điểm tháng cho học sinh ngay lập tức.
              </div>
            </div>
          )}

          {/* Tab chuyển đổi nhanh giữa Điểm Trừ và Điểm Cộng */}
          {!isEditMode && onSwitchToAchievement && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 p-2 rounded-2xl bg-slate-100 border border-slate-200">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-600 text-white font-black text-xs shadow-xs">
                <AlertTriangle className="w-4 h-4" />
                <span>Đang chọn: GHI ĐIỂM TRỪ (VI PHẠM)</span>
              </div>
              <button
                type="button"
                onClick={onSwitchToAchievement}
                className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-emerald-50 text-emerald-700 hover:text-emerald-800 font-bold text-xs border border-slate-200 hover:border-emerald-300 transition-all cursor-pointer shadow-2xs"
                title="Bấm để chuyển sang màn hình ghi nhận điểm cộng / tuyên dương"
              >
                <Star className="w-3.5 h-3.5 text-emerald-600 fill-emerald-600" />
                <span>Chuyển sang: Điểm Cộng (Khen Thưởng) &rarr;</span>
              </button>
            </div>
          )}

          {/* 1. Chọn học sinh vi phạm (Hỗ trợ 1 hoặc nhiều học sinh cùng lỗi) */}
          <div className="space-y-2">
            {!isEditMode && (
              <div className="flex items-center justify-between gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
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
                  <span>Chọn Nhiều Học Sinh Cùng Lỗi (Nhanh)</span>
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
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  <span>Chọn 1 Học Sinh (Sổ xuống)</span>
                </button>
              </div>
            )}

            {selectionMode === 'multiple' && !isEditMode ? (
              <StudentMultiSelector
                students={targetClassStudents}
                selectedStudentIds={selectedStudentIds}
                onChange={setSelectedStudentIds}
                accentColor="rose"
                helperText="Thầy/Cô chọn các học sinh cùng phạm chung một lỗi (VD: cùng nói chuyện riêng, cùng quên phù hiệu, v.v.). Bấm Lưu sẽ tự động trừ điểm đồng thời cho tất cả các em."
              />
            ) : (
              <div>
                <label className="block text-slate-800 font-black mb-1.5 text-xs flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <User className="w-4 h-4 text-blue-600" />
                    <span>1. CHỌN HỌC SINH VI PHẠM (LIST SỔ XUỐNG) *</span>
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Lớp {classInfo?.name || '11A2'} ({targetClassStudents.length} HS)
                  </span>
                </label>
                <select
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold text-xs outline-none focus:border-rose-500 focus:bg-white shadow-xs cursor-pointer"
                >
                  {targetClassStudents.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.studentCode} - {st.fullName} ({st.group} • Điểm hiện tại: {st.totalScore || 100}đ)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* 2. List sổ xuống ngày tháng ghi nhận vi phạm */}
          <div className="p-3.5 bg-rose-50/80 rounded-2xl border border-rose-200 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
              <label className="text-xs font-black text-rose-900 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-rose-600" />
                <span>2. CHỌN NGÀY THÁNG VI PHẠM (LIST SỔ XUỐNG) *</span>
              </label>
              <span className="text-[11px] font-bold text-rose-900 bg-rose-100 px-2.5 py-0.5 rounded-full border border-rose-300 w-fit">
                Thuộc {weekInfo.title} ({weekInfo.dateRangeText})
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] text-slate-500 block mb-1 font-semibold">List ngày trong tuần:</span>
                <select
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-rose-300 text-slate-900 font-bold outline-none focus:border-rose-500 text-xs shadow-xs cursor-pointer"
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
                  className="w-full px-3 py-2 rounded-xl bg-white border border-rose-300 text-slate-900 font-bold outline-none focus:border-rose-500 text-xs shadow-xs"
                  required
                />
              </div>
            </div>
            <p className="text-[10px] text-slate-600">
              Chọn nhanh ngày từ list sổ xuống hoặc chọn từ lịch, hệ thống tự động gán vào <strong>{weekInfo.title}</strong> nộp BGH.
            </p>
          </div>

          {/* 3. List sổ xuống điểm trừ */}
          <div className="space-y-1.5">
            <label className="block text-slate-800 font-black text-xs uppercase tracking-wide flex items-center gap-1.5">
              <ListFilter className="w-4 h-4 text-rose-600" />
              <span>3. CHỌN MỨC ĐIỂM TRỪ & LỖI VI PHẠM (LIST SỔ XUỐNG) *</span>
            </label>
            <select
              value={selectedPenaltyPreset}
              onChange={(e) => handleSelectPenaltyDropdown(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-rose-50 border-2 border-rose-300 text-rose-950 font-bold text-xs outline-none focus:border-rose-600 focus:bg-white shadow-xs cursor-pointer"
            >
              <option value="">-- Bấm vào đây để chọn nhanh mức điểm trừ theo QĐ 88 --</option>
              {PRESET_PENALTY_OPTIONS.map((p, idx) => (
                <option key={idx} value={p.content}>
                  -{p.pts} điểm: {p.content}
                </option>
              ))}
            </select>
          </div>

          {/* Quick Violation Pills */}
          <div className="space-y-1.5">
            <label className="block text-slate-700 font-bold text-[11px]">HOẶC CHỌN NHANH HÀNH VI VI PHẠM PHỔ BIẾN:</label>
            <div className="grid grid-cols-2 gap-1.5 max-h-32 overflow-y-auto p-2 rounded-xl bg-slate-50 border border-slate-200">
              {violationTypes.map((v, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleSelectPredefined(v)}
                  className={`p-2 rounded-xl text-left border text-[11px] transition-all flex items-center justify-between cursor-pointer ${
                    type === v.type
                      ? 'bg-rose-100 border-rose-400 text-rose-950 font-bold shadow-xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate pr-1">{v.type}</span>
                  <span className="text-rose-700 font-bold">-{v.pts}đ</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-slate-700 font-bold mb-1">CHI TIẾT HÀNH VI *</label>
              <input
                type="text"
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Mô tả cụ thể thời gian, tiết học, biểu hiện..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
                required
              />
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">ĐIỂM TRỪ CỦA LỖI *</label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={pointsDeducted}
                  onChange={(e) => setPointsDeducted(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-700 font-black text-center text-sm outline-none focus:border-rose-500 focus:ring-2 focus:ring-rose-200"
                  required
                />
                <span className="absolute right-3 top-2.5 font-bold text-rose-400">đ</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-bold mb-1">HÌNH THỨC XỬ LÝ CỦA GVCN</label>
              <select
                value={actionTaken}
                onChange={(e) => setActionTaken(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-medium outline-none focus:border-blue-500 focus:bg-white"
              >
                <option value="Nhắc nhở trước lớp">Nhắc nhở trước lớp</option>
                <option value="Viết bản tự kiểm điểm">Viết bản tự kiểm điểm</option>
                <option value="Gặp trao đổi riêng sau giờ học">Gặp trao đổi riêng sau giờ học</option>
                <option value="Trừ điểm thi đua tổ">Trừ điểm thi đua tổ</option>
                <option value="Liên hệ mời phụ huynh">Liên hệ mời phụ huynh</option>
                <option value="Báo cáo Ban Giám Hiệu">Báo cáo Ban Giám Hiệu</option>
              </select>
            </div>

            {/* Trạng thái duyệt của GVCN */}
            <div>
              <label className="block text-slate-700 font-bold mb-1">TRẠNG THÁI PHÊ DUYỆT</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold outline-none focus:border-blue-500 focus:bg-white"
              >
                <option value="Đã duyệt">Đã duyệt (Có hiệu lực trừ điểm)</option>
                <option value="Đã xử lý">Đã xử lý (Có hiệu lực trừ điểm)</option>
                <option value="Chờ GVCN duyệt">Chờ GVCN duyệt (Chưa trừ điểm)</option>
                <option value="Từ chối">Từ chối (Không trừ điểm)</option>
              </select>
            </div>
          </div>

          {/* Ghi chú điều chỉnh của GVCN */}
          <div>
            <label className="block text-slate-700 font-bold mb-1">GHI CHÚ / LÝ DO ĐIỀU CHỈNH</label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: Điều chỉnh theo biên bản xác minh lại, sửa điểm do CBL báo cáo nhầm..."
              className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 outline-none focus:border-blue-500 focus:bg-white text-xs"
            />
          </div>

          {/* Đính kèm minh chứng đa phương tiện */}
          <MediaUploader
            value={proofImageUrl}
            onChange={setProofImageUrl}
            category="violation"
            label="Ảnh minh chứng vi phạm (Chụp ảnh camera / Tải tệp)"
            helperText="Chụp ảnh trực tiếp hoặc tải ảnh sổ đầu bài, biển báo, hiện trường để GVCN đối chiếu và đồng bộ đa thiết bị."
          />

          {/* Notify parent toggle */}
          <label className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer text-slate-700">
            <input
              type="checkbox"
              checked={notifyParent}
              onChange={(e) => setNotifyParent(e.target.checked)}
              className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 cursor-pointer"
            />
            <div className="flex items-center gap-1.5 font-bold text-xs">
              <Bell className="w-4 h-4 text-amber-500" />
              <span>Gửi thông báo tới Sổ liên lạc điện tử của Phụ huynh</span>
            </div>
          </label>

          {/* Cảnh báo trùng lỗi cùng ngày (tức thì & xác nhận khi bấm Lưu) */}
          {duplicateMatches.length > 0 && (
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
                        ? `Cảnh báo nhập nhầm: Phát hiện ${duplicateMatches.length} học sinh bị trùng lỗi trong ngày ${formatDateShortVN(date)}!`
                        : `Cảnh báo trùng lỗi cùng ngày (${formatDateShortVN(date)})`}
                    </p>
                    <p className="text-[11px] mt-0.5 leading-relaxed opacity-90">
                      Học sinh dưới đây đã được ghi nhận lỗi tương tự trong cùng ngày. Thầy/Cô vui lòng kiểm tra lại để tránh nhập nhầm 2 lần:
                    </p>
                  </div>
                </div>

                {!isEditMode && selectionMode === 'multiple' && !showDuplicateConfirm && (
                  <button
                    type="button"
                    onClick={() => setSelectedStudentIds(nonDuplicateSelectedIds)}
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

                  {!isEditMode && selectionMode === 'multiple' && nonDuplicateSelectedIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => performSave(duplicateStudentIdSet)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs cursor-pointer shadow-xs"
                    >
                      Bỏ {duplicateMatches.length} HS trùng, chỉ lưu {nonDuplicateSelectedIds.length} HS mới
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => performSave()}
                    className="px-3 py-2 rounded-xl bg-white hover:bg-rose-50 border border-rose-300 text-rose-800 font-bold text-xs cursor-pointer"
                  >
                    Vẫn lưu thêm lần 2 (Không nhầm)
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Confirmation Box if Delete clicked */}
          {isConfirmingDelete && (
            <div className="p-4 bg-rose-50 rounded-2xl border-2 border-rose-300 text-rose-900 space-y-3 animate-fade-in">
              <div className="flex items-center gap-2 font-bold text-xs">
                <Trash2 className="w-4 h-4 text-rose-600" />
                <span>XÁC NHẬN XÓA ĐIỂM TRỪ VI PHẠM NÀY?</span>
              </div>
              <p className="text-[11px] text-slate-600">
                Bản ghi vi phạm sẽ được xóa vĩnh viễn khỏi sổ nề nếp. Điểm số của học sinh <strong>{initialViolation?.studentName}</strong> sẽ được hoàn lại <strong className="text-emerald-700">+{initialViolation?.pointsDeducted} điểm</strong> ngay lập tức.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDelete}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer shadow-sm transition-all"
                >
                  Xác Nhận Xóa Ngay
                </button>
                <button
                  type="button"
                  onClick={() => setIsConfirmingDelete(false)}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold text-xs cursor-pointer hover:bg-slate-100"
                >
                  Hủy Thao Tác
                </button>
              </div>
            </div>
          )}

          {/* Footer Actions */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-200">
            {isEditMode ? (
              <button
                type="button"
                onClick={() => setIsConfirmingDelete(true)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold border border-rose-200 transition-colors cursor-pointer text-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa Điểm Trừ</span>
              </button>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="submit"
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-white font-bold shadow-md transition-all active:scale-95 cursor-pointer ${
                  isEditMode ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20' : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'
                }`}
              >
                <Save className="w-4 h-4" />
                <span>
                  {isEditMode
                    ? 'Lưu Điều Chỉnh Điểm'
                    : selectionMode === 'multiple'
                    ? `Lưu Vi Phạm & Trừ Điểm (${selectedStudentIds.length} HS)`
                    : 'Lưu Vi Phạm & Trừ Điểm'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
