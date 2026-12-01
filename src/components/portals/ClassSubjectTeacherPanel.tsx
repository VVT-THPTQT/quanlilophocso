import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { ClassSubjectTeacher, ClassInfo } from '../../types';
import { STANDARD_SUBJECT_TEMPLATES } from '../../services/storage';
import {
  BookOpen,
  Users,
  PlusCircle,
  Edit3,
  Trash2,
  Search,
  Copy,
  Download,
  Phone,
  Mail,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  School,
  X,
  Check,
  RefreshCw,
  UserCheck,
  Layers,
  ArrowRightLeft,
  Grid3X3,
  ListFilter,
  CheckSquare,
  Square,
  UserPlus,
  FileSpreadsheet,
} from 'lucide-react';
import { BulkTeacherImportModal } from '../teachers/BulkTeacherImportModal';

export const ClassSubjectTeacherPanel: React.FC = () => {
  const {
    allClasses,
    classInfo,
    teachers,
    classSubjectTeachers,
    addClassSubjectTeacher,
    updateClassSubjectTeacher,
    deleteClassSubjectTeacher,
    initDefaultSubjectTeachersForClass,
    copySubjectTeachersFromClass,
    batchAssignSubjectTeacher,
    quickReplaceTeacherAcrossClasses,
  } = useApp();

  // Active Main View Mode:
  // 'table' = Danh sách chi tiết theo lớp được chọn
  // 'matrix' = Ma trận phân công bộ môn theo khối lớp (Lớp x Môn)
  // 'batch_replace' = Công cụ thay thế nhanh GVBM giữa các khối lớp
  const [viewMode, setViewMode] = useState<'table' | 'matrix' | 'batch_replace'>('table');

  // Selected class for single-class management (defaults to current classInfo or 11A2)
  const [selectedClassId, setSelectedClassId] = useState<string>(() => {
    if (classInfo?.id) return classInfo.id;
    const found11A2 = allClasses.find((c) => c.name === '11A2' || c.id === 'cls-11a2');
    return found11A2?.id || allClasses[0]?.id || 'cls-11a2';
  });

  const [gradeFilter, setGradeFilter] = useState<'all' | '10' | '11' | '12'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [feedbackMsg, setFeedbackMsg] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<'add' | 'edit'>('add');
  const [editingItem, setEditingItem] = useState<ClassSubjectTeacher | null>(null);
  const [isCopyModalOpen, setIsCopyModalOpen] = useState<boolean>(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState<boolean>(false);
  const [copySourceClassId, setCopySourceClassId] = useState<string>('');
  const [deleteConfirmItem, setDeleteConfirmItem] = useState<ClassSubjectTeacher | null>(null);

  // Quick Replace Single Subject Popover/Modal
  const [quickReplaceTarget, setQuickReplaceTarget] = useState<{
    classId: string;
    className: string;
    subjectName: string;
    currentTeacherName: string;
    currentTeacherPhone?: string;
  } | null>(null);
  const [quickReplaceNewTeacher, setQuickReplaceNewTeacher] = useState<string>('');
  const [quickReplaceApplyGrade, setQuickReplaceApplyGrade] = useState<boolean>(false);

  // Form state for Add / Edit
  const [formData, setFormData] = useState<{
    subjectName: string;
    subjectCode: string;
    teacherName: string;
    gender: 'Nam' | 'Nữ';
    phoneNumber: string;
    email: string;
    notes: string;
    academicYear: string;
    canEditScores: boolean;
    // Multi-class scope
    applyScope: 'single' | 'current_grade' | 'custom_classes' | 'all_school';
    selectedTargetClassIds: string[];
  }>({
    subjectName: 'Toán học',
    subjectCode: 'TOAN',
    teacherName: '',
    gender: 'Nam',
    phoneNumber: '',
    email: '',
    notes: '',
    academicYear: '2026-2027',
    canEditScores: true,
    applyScope: 'single',
    selectedTargetClassIds: [],
  });

  // Batch Replace Wizard State
  const [batchWizard, setBatchWizard] = useState<{
    subjectName: string;
    gradeFilter: 'all' | '10' | '11' | '12';
    selectedClassIds: string[];
    newTeacherName: string;
    gender: 'Nam' | 'Nữ';
    phoneNumber: string;
    email: string;
    canEditScores: boolean;
  }>({
    subjectName: 'Toán học',
    gradeFilter: '11',
    selectedClassIds: [],
    newTeacherName: '',
    gender: 'Nam',
    phoneNumber: '',
    email: '',
    canEditScores: true,
  });

  const showNotification = (text: string, type: 'success' | 'error' | 'info' = 'success') => {
    setFeedbackMsg({ text, type });
    setTimeout(() => setFeedbackMsg(null), 4500);
  };

  // Filtered classes list by grade
  const filteredClasses = useMemo(() => {
    if (gradeFilter === 'all') return allClasses;
    const gNum = parseInt(gradeFilter, 10);
    return allClasses.filter((c) => c.grade === gNum);
  }, [allClasses, gradeFilter]);

  // Current active class object
  const currentClass: ClassInfo | undefined = useMemo(() => {
    return (
      allClasses.find((c) => c.id === selectedClassId) ||
      allClasses.find((c) => c.name === '11A2') ||
      allClasses[0]
    );
  }, [allClasses, selectedClassId]);

  // Subject teachers list for current class
  const classTeachers = useMemo(() => {
    if (!currentClass?.id) return [];
    return classSubjectTeachers.filter((item) => item.classId === currentClass.id);
  }, [classSubjectTeachers, currentClass?.id]);

  // Filtered by search query
  const displayedTeachers = useMemo(() => {
    if (!searchQuery.trim()) return classTeachers;
    const q = searchQuery.toLowerCase().trim();
    return classTeachers.filter(
      (item) =>
        item.subjectName.toLowerCase().includes(q) ||
        item.teacherName.toLowerCase().includes(q) ||
        (item.phoneNumber && item.phoneNumber.includes(q)) ||
        (item.email && item.email.toLowerCase().includes(q))
    );
  }, [classTeachers, searchQuery]);

  // Auto-fill template subject
  const handleSubjectChange = (subjectName: string) => {
    const template = STANDARD_SUBJECT_TEMPLATES.find((t) => t.name === subjectName);
    setFormData((prev) => ({
      ...prev,
      subjectName,
      subjectCode: template ? template.code : prev.subjectCode,
    }));
  };

  // Pick teacher from existing school teachers
  const handlePickExistingTeacher = (teacherFullName: string) => {
    const found = teachers.find((t) => t.fullName === teacherFullName);
    if (found) {
      setFormData((prev) => ({
        ...prev,
        teacherName: found.fullName,
        gender: found.gender || prev.gender,
        phoneNumber: found.phoneNumber || prev.phoneNumber,
        email: found.email || prev.email,
      }));
    } else {
      setFormData((prev) => ({ ...prev, teacherName: teacherFullName }));
    }
  };

  // Open Add Modal
  const handleOpenAddModal = () => {
    setModalMode('add');
    setEditingItem(null);
    setFormData({
      subjectName: 'Toán học',
      subjectCode: 'TOAN',
      teacherName: '',
      gender: 'Nam',
      phoneNumber: '',
      email: '',
      notes: '',
      academicYear: '2026-2027',
      canEditScores: true,
      applyScope: 'single',
      selectedTargetClassIds: currentClass ? [currentClass.id] : [],
    });
    setIsModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEditModal = (item: ClassSubjectTeacher) => {
    setModalMode('edit');
    setEditingItem(item);
    setFormData({
      subjectName: item.subjectName,
      subjectCode: item.subjectCode || '',
      teacherName: item.teacherName,
      gender: item.gender || 'Nam',
      phoneNumber: item.phoneNumber || '',
      email: item.email || '',
      notes: item.notes || '',
      academicYear: item.academicYear || '2026-2027',
      canEditScores: item.canEditScores !== false,
      applyScope: 'single',
      selectedTargetClassIds: [item.classId],
    });
    setIsModalOpen(true);
  };

  // Save Add / Edit
  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.teacherName.trim()) {
      showNotification('Vui lòng nhập họ và tên giáo viên bộ môn', 'error');
      return;
    }
    if (!formData.subjectName.trim()) {
      showNotification('Vui lòng nhập tên môn học', 'error');
      return;
    }
    if (!currentClass) {
      showNotification('Chưa xác định lớp học', 'error');
      return;
    }

    // Determine target classes based on applyScope
    let targetClassIds: string[] = [currentClass.id];
    if (formData.applyScope === 'current_grade') {
      targetClassIds = allClasses
        .filter((c) => c.grade === currentClass.grade)
        .map((c) => c.id);
    } else if (formData.applyScope === 'all_school') {
      targetClassIds = allClasses.map((c) => c.id);
    } else if (formData.applyScope === 'custom_classes') {
      targetClassIds = formData.selectedTargetClassIds;
      if (targetClassIds.length === 0) {
        showNotification('Vui lòng chọn ít nhất một lớp áp dụng', 'error');
        return;
      }
    }

    if (modalMode === 'add') {
      if (targetClassIds.length === 1) {
        addClassSubjectTeacher({
          classId: targetClassIds[0],
          className: allClasses.find((c) => c.id === targetClassIds[0])?.name || currentClass.name,
          subjectId: `sub-${formData.subjectCode || 'sub'}-${Date.now()}`,
          subjectName: formData.subjectName.trim(),
          subjectCode: formData.subjectCode.trim().toUpperCase(),
          teacherName: formData.teacherName.trim(),
          gender: formData.gender,
          phoneNumber: formData.phoneNumber.trim(),
          email: formData.email.trim(),
          notes: formData.notes.trim(),
          academicYear: formData.academicYear || '2026-2027',
          canEditScores: formData.canEditScores,
        });
        showNotification(
          `Đã thêm phân công môn ${formData.subjectName} cho GV ${formData.teacherName} (Lớp ${currentClass.name})`,
          'success'
        );
      } else {
        const res = batchAssignSubjectTeacher({
          targetClassIds,
          subjectName: formData.subjectName.trim(),
          subjectCode: formData.subjectCode.trim().toUpperCase(),
          teacherName: formData.teacherName.trim(),
          gender: formData.gender,
          phoneNumber: formData.phoneNumber.trim(),
          email: formData.email.trim(),
          notes: formData.notes.trim(),
          canEditScores: formData.canEditScores,
          academicYear: formData.academicYear || '2026-2027',
        });
        showNotification(
          `Đã phân công GV ${formData.teacherName} môn ${formData.subjectName} cho ${res.count} lớp (${res.updatedClasses.join(', ')})`,
          'success'
        );
      }
    } else if (modalMode === 'edit' && editingItem) {
      if (formData.applyScope === 'single' || targetClassIds.length === 1) {
        updateClassSubjectTeacher({
          ...editingItem,
          subjectName: formData.subjectName.trim(),
          subjectCode: formData.subjectCode.trim().toUpperCase(),
          teacherName: formData.teacherName.trim(),
          gender: formData.gender,
          phoneNumber: formData.phoneNumber.trim(),
          email: formData.email.trim(),
          notes: formData.notes.trim(),
          academicYear: formData.academicYear || '2026-2027',
          canEditScores: formData.canEditScores,
        });
        showNotification(
          `Đã cập nhật GVBM môn ${formData.subjectName} (GV ${formData.teacherName})`,
          'success'
        );
      } else {
        // Multi-class update/replace
        const res = batchAssignSubjectTeacher({
          targetClassIds,
          subjectName: formData.subjectName.trim(),
          subjectCode: formData.subjectCode.trim().toUpperCase(),
          teacherName: formData.teacherName.trim(),
          gender: formData.gender,
          phoneNumber: formData.phoneNumber.trim(),
          email: formData.email.trim(),
          notes: formData.notes.trim(),
          canEditScores: formData.canEditScores,
          academicYear: formData.academicYear || '2026-2027',
        });
        showNotification(
          `Đã thay thế/cập nhật GV ${formData.teacherName} môn ${formData.subjectName} cho ${res.count} lớp!`,
          'success'
        );
      }
    }

    setIsModalOpen(false);
  };

  // Open Quick Replace Single Subject Popover/Modal
  const handleOpenQuickReplace = (
    classId: string,
    className: string,
    subjectName: string,
    currentTeacherName: string,
    currentTeacherPhone?: string
  ) => {
    setQuickReplaceTarget({
      classId,
      className,
      subjectName,
      currentTeacherName,
      currentTeacherPhone,
    });
    setQuickReplaceNewTeacher('');
    setQuickReplaceApplyGrade(false);
  };

  // Execute Quick Replace
  const handleExecuteQuickReplace = () => {
    if (!quickReplaceTarget || !quickReplaceNewTeacher.trim()) {
      showNotification('Vui lòng chọn hoặc nhập tên giáo viên mới', 'error');
      return;
    }

    const matchedTeacher = teachers.find((t) => t.fullName === quickReplaceNewTeacher.trim());
    const targetClass = allClasses.find((c) => c.id === quickReplaceTarget.classId);

    if (quickReplaceApplyGrade && targetClass) {
      // Apply to entire grade
      const res = quickReplaceTeacherAcrossClasses({
        subjectName: quickReplaceTarget.subjectName,
        newTeacherName: quickReplaceNewTeacher.trim(),
        gender: matchedTeacher?.gender || 'Nam',
        phoneNumber: matchedTeacher?.phoneNumber || '',
        email: matchedTeacher?.email || '',
        grade: targetClass.grade,
      });
      showNotification(
        `Đã thay thế GV môn ${quickReplaceTarget.subjectName} thành ${quickReplaceNewTeacher.trim()} cho ${res.count} lớp trong Khối ${targetClass.grade}!`,
        'success'
      );
    } else {
      // Single class quick replacement
      const existingAssignment = classSubjectTeachers.find(
        (t) =>
          t.classId === quickReplaceTarget.classId &&
          t.subjectName.toLowerCase().trim() === quickReplaceTarget.subjectName.toLowerCase().trim()
      );

      if (existingAssignment) {
        updateClassSubjectTeacher({
          ...existingAssignment,
          teacherName: quickReplaceNewTeacher.trim(),
          gender: matchedTeacher?.gender || existingAssignment.gender || 'Nam',
          phoneNumber: matchedTeacher?.phoneNumber !== undefined ? matchedTeacher.phoneNumber : existingAssignment.phoneNumber,
          email: matchedTeacher?.email !== undefined ? matchedTeacher.email : existingAssignment.email,
        });
      } else {
        addClassSubjectTeacher({
          classId: quickReplaceTarget.classId,
          className: quickReplaceTarget.className,
          subjectId: `sub-${Date.now()}`,
          subjectName: quickReplaceTarget.subjectName,
          subjectCode: 'BM',
          teacherName: quickReplaceNewTeacher.trim(),
          gender: matchedTeacher?.gender || 'Nam',
          phoneNumber: matchedTeacher?.phoneNumber || '',
          email: matchedTeacher?.email || '',
          academicYear: '2026-2027',
          canEditScores: true,
        });
      }
      showNotification(
        `Đã đổi GV môn ${quickReplaceTarget.subjectName} lớp ${quickReplaceTarget.className} thành ${quickReplaceNewTeacher.trim()}!`,
        'success'
      );
    }

    setQuickReplaceTarget(null);
  };

  // Execute Batch Wizard
  const handleExecuteBatchWizard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchWizard.newTeacherName.trim()) {
      showNotification('Vui lòng chọn hoặc nhập tên giáo viên mới', 'error');
      return;
    }
    if (batchWizard.selectedClassIds.length === 0) {
      showNotification('Vui lòng chọn ít nhất một lớp áp dụng', 'error');
      return;
    }

    const matchedTeacher = teachers.find((t) => t.fullName === batchWizard.newTeacherName.trim());
    const res = batchAssignSubjectTeacher({
      targetClassIds: batchWizard.selectedClassIds,
      subjectName: batchWizard.subjectName,
      teacherName: batchWizard.newTeacherName.trim(),
      gender: matchedTeacher?.gender || batchWizard.gender,
      phoneNumber: matchedTeacher?.phoneNumber || batchWizard.phoneNumber,
      email: matchedTeacher?.email || batchWizard.email,
      canEditScores: batchWizard.canEditScores,
    });

    showNotification(
      `Đã phân công/thay thế GV ${batchWizard.newTeacherName} dạy môn ${batchWizard.subjectName} thành công cho ${res.count} lớp (${res.updatedClasses.join(', ')})!`,
      'success'
    );
    setViewMode('table');
  };

  // Toggle selection of all classes in batch wizard
  const handleSelectAllWizardClasses = (gradeStr: 'all' | '10' | '11' | '12') => {
    let target = allClasses;
    if (gradeStr !== 'all') {
      const g = parseInt(gradeStr, 10);
      target = allClasses.filter((c) => c.grade === g);
    }
    const allIds = target.map((c) => c.id);
    const areAllSelected = allIds.every((id) => batchWizard.selectedClassIds.includes(id));

    if (areAllSelected) {
      // Deselect these
      setBatchWizard((prev) => ({
        ...prev,
        selectedClassIds: prev.selectedClassIds.filter((id) => !allIds.includes(id)),
      }));
    } else {
      // Select all these
      setBatchWizard((prev) => ({
        ...prev,
        selectedClassIds: Array.from(new Set([...prev.selectedClassIds, ...allIds])),
      }));
    }
  };

  // 1-Click Init 15 Standard Subjects
  const handleInitDefaultSubjects = (forceReset = false) => {
    if (!currentClass) return;
    if (
      classTeachers.length > 0 &&
      !forceReset &&
      !window.confirm(
        `Lớp ${currentClass.name} đã có ${classTeachers.length} môn học. Bạn có muốn đặt lại toàn bộ 15 môn chuẩn Bộ GD&ĐT không?`
      )
    ) {
      return;
    }
    initDefaultSubjectTeachersForClass(currentClass.id, currentClass.name, true);
    showNotification(`Đã khởi tạo đủ 15 môn chuẩn GDPT 2018 cho lớp ${currentClass.name}`, 'success');
  };

  // Copy from another class
  const handleExecuteCopy = () => {
    if (!copySourceClassId || !currentClass) {
      showNotification('Vui lòng chọn lớp nguồn để sao chép', 'error');
      return;
    }
    if (copySourceClassId === currentClass.id) {
      showNotification('Lớp nguồn và lớp đích không được trùng nhau', 'error');
      return;
    }
    const copied = copySubjectTeachersFromClass(copySourceClassId, currentClass.id);
    const sourceClass = allClasses.find((c) => c.id === copySourceClassId);
    showNotification(
      `Đã sao chép thành công ${copied.length} môn từ lớp ${sourceClass?.name || 'nguồn'} sang lớp ${currentClass.name}`,
      'success'
    );
    setIsCopyModalOpen(false);
  };

  // Export CSV
  const handleExportCSV = () => {
    if (!currentClass) return;
    const header = [
      'STT',
      'Mã Lớp',
      'Tên Lớp',
      'GVCN',
      'Môn Học',
      'Mã Môn',
      'Giáo Viên Bộ Môn',
      'Giới Tính',
      'Số Điện Thoại',
      'Email',
      'Quyền Sửa Điểm',
      'Ghi Chú',
    ];

    const rows = classTeachers.map((t, index) => [
      index + 1,
      currentClass.id,
      currentClass.name,
      currentClass.homeroomTeacher || 'N/A',
      `"${t.subjectName}"`,
      `"${t.subjectCode || ''}"`,
      `"${t.teacherName}"`,
      `"${t.gender || 'Nam'}"`,
      `"${t.phoneNumber || ''}"`,
      `"${t.email || ''}"`,
      t.canEditScores ? 'Có quyền' : 'Chỉ xem',
      `"${t.notes || ''}"`,
    ]);

    const csvContent =
      '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `Phan_Cong_GVBM_${currentClass.name}_2026_2027.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showNotification(`Đã xuất bảng phân công GVBM lớp ${currentClass.name} thành công`, 'success');
  };

  // Classes to show in Matrix
  const matrixClasses = useMemo(() => {
    if (gradeFilter === 'all') return allClasses;
    const gNum = parseInt(gradeFilter, 10);
    return allClasses.filter((c) => c.grade === gNum);
  }, [allClasses, gradeFilter]);

  // Subjects for Matrix columns (15 standard subjects)
  const matrixSubjects = useMemo(() => {
    return STANDARD_SUBJECT_TEMPLATES;
  }, []);

  return (
    <div className="space-y-6">
      {/* Toast notification */}
      {feedbackMsg && (
        <div
          className={`flex items-center gap-3 p-4 rounded-xl text-xs font-semibold shadow-md transition-all ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              : feedbackMsg.type === 'error'
              ? 'bg-rose-50 text-rose-800 border border-rose-200'
              : 'bg-indigo-50 text-indigo-800 border border-indigo-200'
          }`}
        >
          {feedbackMsg.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />}
          {feedbackMsg.type === 'error' && <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />}
          {feedbackMsg.type === 'info' && <Sparkles className="w-5 h-5 text-indigo-600 shrink-0" />}
          <span className="flex-1">{feedbackMsg.text}</span>
          <button onClick={() => setFeedbackMsg(null)} className="p-1 hover:bg-black/5 rounded">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Top Header Card */}
      <div className="bg-gradient-to-r from-indigo-900 via-blue-900 to-indigo-800 rounded-2xl p-6 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 pointer-events-none flex items-center justify-center">
          <BookOpen className="w-80 h-80 text-white" />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-semibold text-amber-300 border border-white/10">
              <ShieldCheck className="w-3.5 h-3.5" />
              QUẢN TRỊ ADMIN / BAN GIÁM HIỆU
            </div>
            <h2 className="text-2xl font-bold text-white tracking-tight flex items-center gap-2">
              <BookOpen className="w-7 h-7 text-indigo-300" />
              Phân Công & Thay Thế Giáo Viên Bộ Môn Từng Khối Lớp
            </h2>
            <p className="text-xs text-indigo-200 max-w-2xl leading-relaxed">
              Cấu hình, điều chỉnh hoặc thay thế nhanh giáo viên bộ môn giữa các khối lớp (Khối 10, 11, 12).
              Hỗ trợ thay thế hàng loạt môn học theo khối và chỉnh sửa trực tiếp trên ma trận phân công.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => setIsBulkImportOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold rounded-xl text-xs transition-all shadow-lg hover:scale-[1.02] cursor-pointer ring-2 ring-emerald-300/40"
              title="Nhập danh sách Giáo viên Bộ môn toàn trường từ Excel hoặc dán bảng tính"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-100" />
              <span>Nhập DS GVBM (Excel / Dán Bảng)</span>
            </button>

            <button
              onClick={() => {
                setViewMode('batch_replace');
                setBatchWizard((prev) => ({
                  ...prev,
                  gradeFilter: '11',
                  selectedClassIds: allClasses.filter((c) => c.grade === 11).map((c) => c.id),
                }));
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold rounded-xl text-xs transition-all shadow-lg hover:scale-[1.02] cursor-pointer"
            >
              <ArrowRightLeft className="w-4 h-4 text-slate-900" />
              Thay Thế GVBM Hàng Loạt
            </button>

            <button
              onClick={() => handleInitDefaultSubjects(false)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl text-xs font-semibold backdrop-blur-md transition-all shadow-sm"
              title="Tự động thêm đủ 15 môn chuẩn GDPT 2018"
            >
              <Sparkles className="w-4 h-4 text-amber-300" />
              Khởi Tạo 15 Môn Chuẩn
            </button>

            <button
              onClick={() => setIsCopyModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-white/10 hover:bg-white/20 text-white border border-white/20 rounded-xl text-xs font-semibold backdrop-blur-md transition-all shadow-sm"
            >
              <Copy className="w-4 h-4 text-cyan-300" />
              Sao Chép Giữa Các Lớp
            </button>

            <button
              onClick={handleExportCSV}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold transition-all shadow-md"
            >
              <Download className="w-4 h-4" />
              Xuất Excel
            </button>

            <button
              onClick={handleOpenAddModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-indigo-500 hover:bg-indigo-400 text-white font-bold rounded-xl text-xs transition-all shadow-md hover:scale-[1.02]"
            >
              <PlusCircle className="w-4 h-4" />
              + Thêm Môn Mới
            </button>
          </div>
        </div>
      </div>

      {/* View Switcher: Table View vs Matrix View vs Batch Replace */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
          <button
            onClick={() => setViewMode('table')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'table'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ListFilter className="w-3.5 h-3.5" />
            <span>Chi Tiết Từng Lớp</span>
          </button>

          <button
            onClick={() => setViewMode('matrix')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'matrix'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Grid3X3 className="w-3.5 h-3.5" />
            <span>Ma Trận Môn Học Toàn Khối</span>
          </button>

          <button
            onClick={() => {
              setViewMode('batch_replace');
              setBatchWizard((prev) => ({
                ...prev,
                gradeFilter: '11',
                selectedClassIds: allClasses.filter((c) => c.grade === 11).map((c) => c.id),
              }));
            }}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'batch_replace'
                ? 'bg-white text-indigo-700 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
            <span>Thay Thế Hàng Loạt Giữa Các Khối</span>
          </button>
        </div>

        {/* Grade Filter */}
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Lọc Khối:</span>
          {(['all', '10', '11', '12'] as const).map((g) => (
            <button
              key={g}
              onClick={() => setGradeFilter(g)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                gradeFilter === g
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {g === 'all' ? 'Tất cả khối' : `Khối ${g}`}
            </button>
          ))}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VIEW 1: CHI TIẾT TỪNG LỚP                                                 */}
      {/* ========================================================================= */}
      {viewMode === 'table' && (
        <div className="space-y-5">
          {/* Class Pills strip */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <School className="w-4 h-4 text-indigo-600" />
                Chọn Lớp Để Xem Và Chỉnh Sửa Danh Sách GVBM:
              </label>

              <div className="relative w-full sm:w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm môn, GV, SĐT..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {filteredClasses.map((cls) => {
                const isSelected = cls.id === selectedClassId;
                const teacherCount = classSubjectTeachers.filter((t) => t.classId === cls.id).length;
                const is11A2 = cls.name === '11A2' || cls.id === 'cls-11a2';

                return (
                  <button
                    key={cls.id}
                    onClick={() => setSelectedClassId(cls.id)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                      isSelected
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-md scale-105'
                        : is11A2
                        ? 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <School className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : is11A2 ? 'text-amber-600' : 'text-slate-400'}`} />
                    <span>Lớp {cls.name}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                        isSelected
                          ? 'bg-white/20 text-white'
                          : is11A2
                          ? 'bg-amber-200 text-amber-800'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {teacherCount} môn
                    </span>
                    {is11A2 && (
                      <span className="text-[9px] bg-amber-500 text-white px-1 rounded uppercase">Lớp Điểm</span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Current Class Info Card */}
            {currentClass && (
              <div className="bg-gradient-to-r from-slate-50 to-indigo-50/50 border border-indigo-100 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white font-bold text-base flex items-center justify-center shadow-sm">
                    {currentClass.name}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <strong className="text-slate-900 font-bold text-sm">Lớp {currentClass.name} (Khối {currentClass.grade})</strong>
                      {currentClass.name === '11A2' && (
                        <span className="bg-amber-100 text-amber-800 font-semibold px-2 py-0.5 rounded-full text-[10px]">
                          Lớp Điểm Của Thầy Võ Văn Triết
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-slate-600 mt-0.5">
                      <span>GVCN: <strong className="text-slate-800">{currentClass.homeroomTeacher || 'Chưa cập nhật'}</strong></span>
                      <span>
                        SĐT GVCN:{' '}
                        <strong className="text-emerald-700 font-bold">
                          {currentClass.name === '11A2' || currentClass.homeroomTeacher === 'Võ Văn Triết'
                            ? '0919566710'
                            : currentClass.teacherPhone || 'N/A'}
                        </strong>
                      </span>
                      <span>Sĩ số: <strong className="text-slate-800">{currentClass.totalStudents || 42} HS</strong></span>
                      <span>Tổng số môn: <strong className="text-purple-700 font-bold">{classTeachers.length} môn</strong></span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleInitDefaultSubjects(true)}
                    className="px-3 py-1.5 bg-white hover:bg-slate-100 text-indigo-700 border border-indigo-200 rounded-lg text-xs font-semibold transition-all shadow-sm flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Đặt Lại 15 Môn Chuẩn
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Detailed Table */}
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-indigo-600" />
                <h3 className="font-bold text-slate-900 text-sm">
                  Danh Sách Giáo Viên Bộ Môn Lớp {currentClass?.name} ({displayedTeachers.length} môn)
                </h3>
              </div>
              <span className="text-xs text-slate-500">
                Nhấp vào nút <strong className="text-indigo-600">&quot;Đổi GV&quot;</strong> để thay thế nhanh giáo viên cho môn này hoặc cho toàn khối
              </span>
            </div>

            {displayedTeachers.length === 0 ? (
              <div className="py-14 text-center space-y-3">
                <div className="w-14 h-14 bg-indigo-50 text-indigo-500 rounded-full flex items-center justify-center mx-auto">
                  <BookOpen className="w-7 h-7" />
                </div>
                <h4 className="font-bold text-slate-800 text-sm">
                  Chưa có phân công giáo viên bộ môn cho lớp {currentClass?.name}
                </h4>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    onClick={() => handleInitDefaultSubjects(true)}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md flex items-center gap-2 cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-amber-300" />
                    Khởi Tạo Đủ 15 Môn Chuẩn
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100/80 text-slate-700 uppercase tracking-wider text-[11px] font-bold border-b border-slate-200">
                      <th className="py-3.5 px-4 text-center w-12">STT</th>
                      <th className="py-3.5 px-4">Môn Học</th>
                      <th className="py-3.5 px-4">Mã Môn</th>
                      <th className="py-3.5 px-4">Giáo Viên Phụ Trách</th>
                      <th className="py-3.5 px-4">Giới Tính</th>
                      <th className="py-3.5 px-4">Số Điện Thoại</th>
                      <th className="py-3.5 px-4">Email</th>
                      <th className="py-3.5 px-4 text-center">Quyền Sửa Điểm</th>
                      <th className="py-3.5 px-4 text-center w-36">Thao Tác Nhanh</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {displayedTeachers.map((item, index) => {
                      const isTriet = item.teacherName.toLowerCase().includes('triết');
                      return (
                        <tr key={item.id} className="hover:bg-indigo-50/40 transition-colors group">
                          <td className="py-3.5 px-4 text-center font-mono text-slate-500 font-semibold">
                            {index + 1}
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0"></span>
                              <span className="font-bold text-slate-900 text-xs">{item.subjectName}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 font-mono text-slate-600 font-semibold">
                            <span className="px-2 py-0.5 bg-slate-100 rounded text-[11px] border border-slate-200">
                              {item.subjectCode || 'BM'}
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <div
                                className={`w-7 h-7 rounded-full flex items-center justify-center font-bold text-xs ${
                                  isTriet ? 'bg-amber-500 text-white' : 'bg-indigo-100 text-indigo-700'
                                }`}
                              >
                                {item.teacherName.charAt(0)}
                              </div>
                              <div>
                                <span className="font-bold text-slate-900">{item.teacherName}</span>
                                {isTriet && (
                                  <span className="ml-2 text-[10px] bg-amber-100 text-amber-800 font-bold px-1.5 py-0.5 rounded">
                                    GVCN 11A2
                                  </span>
                                )}
                              </div>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                item.gender === 'Nữ'
                                  ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                  : 'bg-blue-50 text-blue-700 border border-blue-200'
                              }`}
                            >
                              {item.gender || 'Nam'}
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            {item.phoneNumber ? (
                              <a
                                href={`tel:${item.phoneNumber}`}
                                className="inline-flex items-center gap-1.5 font-mono text-emerald-700 font-bold hover:underline"
                              >
                                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                                {item.phoneNumber}
                              </a>
                            ) : (
                              <span className="text-slate-400 italic">Chưa có</span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-slate-600">
                            {item.email ? (
                              <a
                                href={`mailto:${item.email}`}
                                className="inline-flex items-center gap-1.5 text-blue-600 hover:underline"
                              >
                                <Mail className="w-3.5 h-3.5 text-blue-500" />
                                {item.email}
                              </a>
                            ) : (
                              <span className="text-slate-400 italic">Chưa có</span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            {item.canEditScores !== false ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[10px] font-bold">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                Có quyền
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-100 text-slate-600 border border-slate-200 rounded-full text-[10px] font-medium">
                                Chỉ xem
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {/* Quick switch teacher button */}
                              <button
                                onClick={() =>
                                  handleOpenQuickReplace(
                                    item.classId,
                                    item.className,
                                    item.subjectName,
                                    item.teacherName,
                                    item.phoneNumber
                                  )
                                }
                                className="px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-lg text-[11px] font-bold transition-colors flex items-center gap-1 cursor-pointer"
                                title="Thay thế nhanh giáo viên cho môn này"
                              >
                                <ArrowRightLeft className="w-3 h-3" />
                                <span>Đổi GV</span>
                              </button>

                              <button
                                onClick={() => handleOpenEditModal(item)}
                                className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                                title="Chỉnh sửa thông tin chi tiết"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => setDeleteConfirmItem(item)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                                title="Xóa phân công môn này"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: MA TRẬN MÔN HỌC TOÀN KHỐI (LỚP x MÔN)                             */}
      {/* ========================================================================= */}
      {viewMode === 'matrix' && (
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden space-y-4 p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <Grid3X3 className="w-4 h-4 text-indigo-600" />
                Ma Trận Phân Công Giáo Viên Bộ Môn Theo Khối Lớp
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Xem toàn cảnh phân công môn học giữa các lớp. Bấm trực tiếp vào bất kỳ ô nào để thay thế nhanh giáo viên cho lớp đó!
              </p>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-600 font-semibold">Khối hiển thị:</span>
              {(['all', '10', '11', '12'] as const).map((g) => (
                <button
                  key={g}
                  onClick={() => setGradeFilter(g)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all ${
                    gradeFilter === g
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {g === 'all' ? 'Tất cả' : `Khối ${g}`}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto max-h-[600px] border border-slate-200 rounded-xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="sticky top-0 z-20 bg-slate-100 text-slate-700 uppercase tracking-wider text-[11px] font-bold border-b border-slate-200 shadow-sm">
                <tr>
                  <th className="py-3 px-3.5 bg-slate-200 sticky left-0 z-30 min-w-[120px]">Lớp Học</th>
                  <th className="py-3 px-3 bg-slate-150 min-w-[140px]">GVCN</th>
                  {matrixSubjects.map((sub) => (
                    <th key={sub.id} className="py-3 px-2.5 text-center min-w-[110px] whitespace-nowrap">
                      {sub.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-800">
                {matrixClasses.map((cls) => {
                  const is11A2 = cls.name === '11A2' || cls.id === 'cls-11a2';
                  return (
                    <tr key={cls.id} className="hover:bg-indigo-50/30 transition-colors">
                      <td className={`py-2.5 px-3.5 font-bold sticky left-0 z-10 ${
                        is11A2 ? 'bg-amber-50 text-amber-900 border-r border-amber-200' : 'bg-white text-slate-900 border-r border-slate-200'
                      }`}>
                        <div className="flex items-center gap-1.5">
                          <span>{cls.name}</span>
                          {is11A2 && (
                            <span className="text-[9px] bg-amber-500 text-white px-1 py-0.2 rounded">ĐIỂM</span>
                          )}
                        </div>
                      </td>

                      <td className="py-2.5 px-3 text-slate-700 font-medium whitespace-nowrap">
                        <span className="text-slate-900 font-bold">{cls.homeroomTeacher || 'N/A'}</span>
                        <div className="text-[10px] text-emerald-700 font-mono">
                          {is11A2 ? '0919566710' : cls.teacherPhone || ''}
                        </div>
                      </td>

                      {matrixSubjects.map((sub) => {
                        const assignment = classSubjectTeachers.find(
                          (t) =>
                            t.classId === cls.id &&
                            (t.subjectName.toLowerCase().trim() === sub.name.toLowerCase().trim() ||
                              t.subjectCode?.toLowerCase() === sub.code.toLowerCase())
                        );

                        const teacherName = assignment?.teacherName || sub.defaultTeacher;
                        const isTriet = teacherName.toLowerCase().includes('triết');

                        return (
                          <td
                            key={sub.id}
                            onClick={() =>
                              handleOpenQuickReplace(
                                cls.id,
                                cls.name,
                                sub.name,
                                teacherName,
                                assignment?.phoneNumber
                              )
                            }
                            className="py-2 px-2 text-center border-l border-slate-100 hover:bg-indigo-100/60 cursor-pointer transition-colors group relative"
                            title={`Bấm để thay thế GV môn ${sub.name} lớp ${cls.name}`}
                          >
                            <div className="space-y-0.5">
                              <span
                                className={`font-semibold block truncate max-w-[100px] mx-auto text-[11px] ${
                                  isTriet
                                    ? 'text-amber-800 bg-amber-100 px-1 py-0.5 rounded font-bold'
                                    : assignment
                                    ? 'text-indigo-900'
                                    : 'text-slate-500 italic'
                                }`}
                              >
                                {teacherName}
                              </span>
                              <span className="text-[9px] text-slate-400 group-hover:text-indigo-600 block transition-colors">
                                [Đổi]
                              </span>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 3: CÔNG CỤ THAY THẾ HÀNG LOẠT GIỮA CÁC KHỐI LỚP (BATCH REPLACE)      */}
      {/* ========================================================================= */}
      {viewMode === 'batch_replace' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">
                Công Cụ Thay Thế Giáo Viên Bộ Môn Hàng Loạt Giữa Các Khối Lớp
              </h3>
              <p className="text-xs text-slate-500">
                Cho phép Admin chọn một môn học và thay thế giáo viên phụ trách cho nhiều lớp hoặc toàn bộ một khối lớp chỉ với một thao tác duy nhất.
              </p>
            </div>
          </div>

          <form onSubmit={handleExecuteBatchWizard} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column: Select Subject & New Teacher */}
              <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                  <BookOpen className="w-4 h-4" /> Bước 1: Chọn Môn Học & Giáo Viên Mới
                </h4>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Môn học cần thay thế <span className="text-rose-500">*</span>
                  </label>
                  <select
                    value={batchWizard.subjectName}
                    onChange={(e) => setBatchWizard({ ...batchWizard, subjectName: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                  >
                    {STANDARD_SUBJECT_TEMPLATES.map((tpl) => (
                      <option key={tpl.name} value={tpl.name}>
                        {tpl.name} ({tpl.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">
                      Chọn Giáo Viên Mới Thay Thế <span className="text-rose-500">*</span>
                    </label>
                    <span className="text-[11px] text-slate-500">Từ danh sách trường</span>
                  </div>

                  <select
                    onChange={(e) => {
                      const found = teachers.find((t) => t.fullName === e.target.value);
                      if (found) {
                        setBatchWizard((prev) => ({
                          ...prev,
                          newTeacherName: found.fullName,
                          gender: found.gender || prev.gender,
                          phoneNumber: found.phoneNumber || prev.phoneNumber,
                          email: found.email || prev.email,
                        }));
                      } else {
                        setBatchWizard((prev) => ({ ...prev, newTeacherName: e.target.value }));
                      }
                    }}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 mb-2"
                    defaultValue=""
                  >
                    <option value="" disabled>
                      -- Chọn nhanh giáo viên có sẵn trong trường ({teachers.length} GV) --
                    </option>
                    {teachers.map((tch) => (
                      <option key={tch.id} value={tch.fullName}>
                        {tch.fullName} {tch.subject ? `(${tch.subject})` : ''} - SĐT: {tch.phoneNumber || 'N/A'}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    required
                    value={batchWizard.newTeacherName}
                    onChange={(e) => setBatchWizard({ ...batchWizard, newTeacherName: e.target.value })}
                    placeholder="Hoặc nhập họ và tên giáo viên mới..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-bold"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Số điện thoại</label>
                    <input
                      type="tel"
                      value={batchWizard.phoneNumber}
                      onChange={(e) => setBatchWizard({ ...batchWizard, phoneNumber: e.target.value })}
                      placeholder="09xx.xxx.xxx"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
                    <input
                      type="email"
                      value={batchWizard.email}
                      onChange={(e) => setBatchWizard({ ...batchWizard, email: e.target.value })}
                      placeholder="giaovien@quocthai.edu.vn"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 p-2.5 bg-white border border-slate-200 rounded-xl">
                  <input
                    type="checkbox"
                    id="wizardCanEditScores"
                    checked={batchWizard.canEditScores}
                    onChange={(e) => setBatchWizard({ ...batchWizard, canEditScores: e.target.checked })}
                    className="w-4 h-4 text-indigo-600 rounded border-slate-300"
                  />
                  <label htmlFor="wizardCanEditScores" className="text-xs text-slate-700 font-semibold cursor-pointer">
                    Cấp quyền sửa điểm môn học trong Sổ Điểm Điện Tử TT22
                  </label>
                </div>
              </div>

              {/* Right Column: Select Target Classes */}
              <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider text-indigo-700 flex items-center gap-1.5">
                    <School className="w-4 h-4" /> Bước 2: Chọn Các Lớp Cần Áp Dụng
                  </h4>

                  <span className="text-xs text-indigo-700 font-bold">
                    Đã chọn: {batchWizard.selectedClassIds.length} lớp
                  </span>
                </div>

                {/* Grade quick selectors */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] text-slate-500">Chọn nhanh:</span>
                  {(['10', '11', '12', 'all'] as const).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => handleSelectAllWizardClasses(g)}
                      className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg text-xs font-bold text-slate-700 transition-colors cursor-pointer"
                    >
                      {g === 'all' ? 'Tất cả các lớp' : `Toàn bộ Khối ${g}`}
                    </button>
                  ))}
                </div>

                {/* Classes Checkboxes Grid */}
                <div className="bg-white border border-slate-200 rounded-xl p-3 max-h-60 overflow-y-auto space-y-2">
                  {allClasses.map((cls) => {
                    const isChecked = batchWizard.selectedClassIds.includes(cls.id);
                    const currentAssigned = classSubjectTeachers.find(
                      (t) =>
                        t.classId === cls.id &&
                        t.subjectName.toLowerCase().trim() === batchWizard.subjectName.toLowerCase().trim()
                    );
                    const is11A2 = cls.name === '11A2' || cls.id === 'cls-11a2';

                    return (
                      <div
                        key={cls.id}
                        onClick={() => {
                          setBatchWizard((prev) => ({
                            ...prev,
                            selectedClassIds: isChecked
                              ? prev.selectedClassIds.filter((id) => id !== cls.id)
                              : [...prev.selectedClassIds, cls.id],
                          }));
                        }}
                        className={`flex items-center justify-between p-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-indigo-50 border-indigo-300 text-indigo-900 font-semibold'
                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {isChecked ? (
                            <CheckSquare className="w-4 h-4 text-indigo-600 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-300 shrink-0" />
                          )}
                          <span className="font-bold">Lớp {cls.name}</span>
                          <span className="text-[11px] text-slate-400 font-mono">(Khối {cls.grade})</span>
                          {is11A2 && (
                            <span className="text-[9px] bg-amber-500 text-white px-1 rounded uppercase">Lớp Điểm</span>
                          )}
                        </div>

                        <div className="text-[11px] text-slate-500">
                          Hiện tại:{' '}
                          <strong className="text-slate-800">
                            {currentAssigned?.teacherName || 'Chưa gán'}
                          </strong>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Submit Action */}
            <div className="flex items-center justify-between p-4 bg-indigo-50 border border-indigo-200 rounded-2xl">
              <div>
                <h5 className="font-bold text-indigo-900 text-xs">
                  Sẵn sàng áp dụng thay thế môn {batchWizard.subjectName}
                </h5>
                <p className="text-[11px] text-indigo-700 mt-0.5">
                  Giáo viên mới: <strong className="text-indigo-950 font-bold">{batchWizard.newTeacherName || '(Chưa chọn)'}</strong> • Số lớp áp dụng: <strong>{batchWizard.selectedClassIds.length} lớp</strong>
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className="px-4 py-2 border border-slate-300 bg-white text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-50 cursor-pointer"
                >
                  Hủy Bỏ
                </button>

                <button
                  type="submit"
                  disabled={!batchWizard.newTeacherName.trim() || batchWizard.selectedClassIds.length === 0}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-extrabold rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-2"
                >
                  <ArrowRightLeft className="w-4 h-4" />
                  <span>Tiến Hành Thay Thế Ngay</span>
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: THÊM MỚI / CHỈNH SỬA GVBM (VỚI PHẠM VI ÁP DỤNG ĐA LỚP)          */}
      {/* ========================================================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden border border-slate-200">
            <div className="bg-gradient-to-r from-indigo-700 to-blue-700 px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-base">
                <BookOpen className="w-5 h-5 text-indigo-200" />
                {modalMode === 'add'
                  ? `Thêm Mới Giáo Viên Bộ Môn — Lớp ${currentClass?.name}`
                  : `Chỉnh Sửa Phân Công — ${formData.subjectName}`}
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1 text-white/80 hover:text-white rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="p-6 space-y-4 max-h-[85vh] overflow-y-auto">
              {/* Subject Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Môn học <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={formData.subjectName}
                    onChange={(e) => handleSubjectChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                  >
                    {STANDARD_SUBJECT_TEMPLATES.map((tpl) => (
                      <option key={tpl.name} value={tpl.name}>
                        {tpl.name} ({tpl.code})
                      </option>
                    ))}
                    <option value="Môn Khác">-- Môn khác / Tự nhập --</option>
                  </select>

                  <input
                    type="text"
                    value={formData.subjectCode}
                    onChange={(e) => setFormData({ ...formData, subjectCode: e.target.value })}
                    placeholder="Mã môn (ví dụ: TOAN)"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 uppercase font-mono"
                  />
                </div>
              </div>

              {/* Fast teacher selector from existing teachers */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">
                    Họ và tên Giáo viên <span className="text-rose-500">*</span>
                  </label>
                  <span className="text-[11px] text-slate-500">Hoặc chọn nhanh từ DS trường</span>
                </div>
                <div className="space-y-2">
                  <input
                    type="text"
                    required
                    value={formData.teacherName}
                    onChange={(e) => setFormData({ ...formData, teacherName: e.target.value })}
                    placeholder="Nhập họ và tên giáo viên (ví dụ: Nguyễn Văn A)"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                  />

                  {teachers.length > 0 && (
                    <select
                      onChange={(e) => {
                        if (e.target.value) handlePickExistingTeacher(e.target.value);
                      }}
                      className="w-full px-3 py-1.5 text-xs border border-slate-200 bg-slate-50 rounded-lg text-slate-700 focus:outline-none"
                      defaultValue=""
                    >
                      <option value="" disabled>
                        -- Chọn nhanh từ danh sách giáo viên trường ({teachers.length} GV) --
                      </option>
                      {teachers.map((tch) => (
                        <option key={tch.id} value={tch.fullName}>
                          {tch.fullName} {tch.subject ? `(${tch.subject})` : ''} - SĐT: {tch.phoneNumber || 'N/A'}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {/* Gender and Phone */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Giới tính</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value as 'Nam' | 'Nữ' })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                  >
                    <option value="Nam">Nam</option>
                    <option value="Nữ">Nữ</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Số điện thoại liên hệ
                  </label>
                  <input
                    type="tel"
                    value={formData.phoneNumber}
                    onChange={(e) => setFormData({ ...formData, phoneNumber: e.target.value })}
                    placeholder="09xx.xxx.xxx"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                  />
                </div>
              </div>

              {/* Email */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="giaovien@thptquocthai.edu.vn"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Scope of Application: Key feature requested by user */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <label className="block text-xs font-bold text-indigo-900">
                  Phạm Vi Áp Dụng Phân Công:
                </label>
                <div className="space-y-1.5 text-xs text-slate-700">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="applyScope"
                      checked={formData.applyScope === 'single'}
                      onChange={() => setFormData({ ...formData, applyScope: 'single' })}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Chỉ áp dụng cho lớp <strong>{currentClass?.name}</strong></span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="applyScope"
                      checked={formData.applyScope === 'current_grade'}
                      onChange={() => setFormData({ ...formData, applyScope: 'current_grade' })}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>
                      Áp dụng đồng loạt cho <strong>toàn bộ Khối {currentClass?.grade}</strong> (
                      {allClasses.filter((c) => c.grade === currentClass?.grade).length} lớp)
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="applyScope"
                      checked={formData.applyScope === 'all_school'}
                      onChange={() => setFormData({ ...formData, applyScope: 'all_school' })}
                      className="text-indigo-600 focus:ring-indigo-500"
                    />
                    <span>Áp dụng cho <strong>toàn trường</strong> ({allClasses.length} lớp)</span>
                  </label>
                </div>
              </div>

              {/* Permission */}
              <div className="flex items-center gap-2 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <input
                  type="checkbox"
                  id="canEditScores"
                  checked={formData.canEditScores}
                  onChange={(e) => setFormData({ ...formData, canEditScores: e.target.checked })}
                  className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                />
                <label htmlFor="canEditScores" className="text-xs text-slate-700 font-semibold cursor-pointer">
                  Cấp quyền sửa điểm môn này trong Sổ Điểm Điện Tử TT22
                </label>
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-50 cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer"
                >
                  {modalMode === 'add' ? 'Lưu Phân Công' : 'Cập Nhật Thay Đổi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: THAY ĐỔI GV NHANH CHO 1 MÔN (QUICK REPLACE MODAL)                */}
      {/* ========================================================================= */}
      {quickReplaceTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-200">
            <div className="bg-gradient-to-r from-purple-700 to-indigo-700 px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-base">
                <ArrowRightLeft className="w-5 h-5 text-purple-200" />
                Thay Thế Nhanh Giáo Viên
              </div>
              <button
                onClick={() => setQuickReplaceTarget(null)}
                className="p-1 text-white/80 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-xs space-y-1">
                <div>
                  Môn học: <strong className="text-purple-900 font-bold text-sm">{quickReplaceTarget.subjectName}</strong>
                </div>
                <div>
                  Lớp: <strong className="text-slate-900 font-bold">{quickReplaceTarget.className}</strong>
                </div>
                <div>
                  Giáo viên hiện tại: <strong className="text-slate-800">{quickReplaceTarget.currentTeacherName}</strong>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Chọn Giáo Viên Mới Thay Thế:
                </label>
                <select
                  value={quickReplaceNewTeacher}
                  onChange={(e) => setQuickReplaceNewTeacher(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white font-semibold"
                >
                  <option value="">-- Chọn giáo viên từ danh sách trường --</option>
                  {teachers.map((tch) => (
                    <option key={tch.id} value={tch.fullName}>
                      {tch.fullName} {tch.subject ? `(${tch.subject})` : ''} - SĐT: {tch.phoneNumber || 'N/A'}
                    </option>
                  ))}
                </select>

                <div className="mt-2">
                  <span className="text-[11px] text-slate-500 block mb-1">Hoặc nhập họ tên GV mới:</span>
                  <input
                    type="text"
                    value={quickReplaceNewTeacher}
                    onChange={(e) => setQuickReplaceNewTeacher(e.target.value)}
                    placeholder="Nhập tên giáo viên..."
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                <label className="flex items-center gap-2 text-xs text-slate-800 font-semibold cursor-pointer">
                  <input
                    type="checkbox"
                    checked={quickReplaceApplyGrade}
                    onChange={(e) => setQuickReplaceApplyGrade(e.target.checked)}
                    className="w-4 h-4 text-purple-600 rounded border-slate-300 focus:ring-purple-500"
                  />
                  <span>
                    Đồng thời thay thế cho <strong>TẤT CẢ các lớp trong cùng Khối</strong>
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setQuickReplaceTarget(null)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-50 cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="button"
                  onClick={handleExecuteQuickReplace}
                  disabled={!quickReplaceNewTeacher.trim()}
                  className="px-5 py-2 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer"
                >
                  Xác Nhận Thay Thế
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: SAO CHÉP TỪ LỚP KHÁC                                            */}
      {/* ========================================================================= */}
      {isCopyModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden border border-slate-200">
            <div className="bg-gradient-to-r from-cyan-700 to-blue-700 px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-base">
                <Copy className="w-5 h-5 text-cyan-200" />
                Sao Chép Danh Sách GVBM Giữa Các Lớp
              </div>
              <button
                onClick={() => setIsCopyModalOpen(false)}
                className="p-1 text-white/80 hover:text-white rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Nhân bản toàn bộ phân công môn học từ một lớp khác sang lớp{' '}
                <strong className="text-indigo-600 font-bold">{currentClass?.name}</strong>.
              </p>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Chọn Lớp Nguồn:
                </label>
                <select
                  value={copySourceClassId}
                  onChange={(e) => setCopySourceClassId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
                >
                  <option value="">-- Chọn một lớp nguồn --</option>
                  {allClasses
                    .filter((c) => c.id !== currentClass?.id)
                    .map((c) => {
                      const count = classSubjectTeachers.filter((t) => t.classId === c.id).length;
                      return (
                        <option key={c.id} value={c.id}>
                          Lớp {c.name} (GVCN: {c.homeroomTeacher || 'N/A'}) — {count} môn
                        </option>
                      );
                    })}
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsCopyModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-50 cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="button"
                  onClick={handleExecuteCopy}
                  className="px-5 py-2 bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer"
                >
                  Tiến Hành Sao Chép
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: XÁC NHẬN XÓA                                                    */}
      {/* ========================================================================= */}
      {deleteConfirmItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-2xl max-w-sm w-full shadow-2xl p-6 text-center space-y-4 border border-slate-200">
            <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-full flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">Xác nhận xóa phân công?</h3>
              <p className="text-xs text-slate-500 mt-1">
                Bạn có chắc chắn muốn xóa giáo viên <strong>{deleteConfirmItem.teacherName}</strong> khỏi môn{' '}
                <strong>{deleteConfirmItem.subjectName}</strong> của lớp {currentClass?.name}?
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                onClick={() => setDeleteConfirmItem(null)}
                className="px-4 py-2 border border-slate-300 text-slate-700 text-xs font-semibold rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                Hủy
              </button>
              <button
                onClick={() => {
                  deleteClassSubjectTeacher(deleteConfirmItem.id);
                  showNotification(`Đã xóa phân công môn ${deleteConfirmItem.subjectName}`, 'info');
                  setDeleteConfirmItem(null);
                }}
                className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md cursor-pointer"
              >
                Xác Nhận Xóa
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal nhập danh sách GVBM toàn trường từ Excel */}
      <BulkTeacherImportModal
        isOpen={isBulkImportOpen}
        onClose={() => setIsBulkImportOpen(false)}
      />
    </div>
  );
};
