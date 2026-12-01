import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Teacher, ClassInfo } from '../../types';
import {
  GraduationCap,
  UserCheck,
  PlusCircle,
  Search,
  Phone,
  Mail,
  BookOpen,
  KeyRound,
  ShieldCheck,
  Edit3,
  Trash2,
  Copy,
  Check,
  ExternalLink,
  Eye,
  EyeOff,
  RefreshCw,
  Cloud,
  CheckCircle2,
  AlertCircle,
  Users,
  Building2,
  Sparkles,
  Share2,
  Lock,
  FileSpreadsheet,
  Filter,
} from 'lucide-react';
import { BulkTeacherImportModal } from '../teachers/BulkTeacherImportModal';
import { STANDARD_SUBJECT_TEMPLATES } from '../../services/storage';

interface TeacherManagementPanelProps {
  onSelectClass?: (classId: string) => void;
}

export const TeacherManagementPanel: React.FC<TeacherManagementPanelProps> = ({ onSelectClass }) => {
  const {
    teachers,
    allClasses,
    accounts,
    addTeacher,
    updateTeacher,
    deleteTeacher,
    updateAccountPassword,
    loginAs,
    selectClassForManagement,
    cloudSyncStatus,
    lastSyncedTime,
    syncCloudNow,
    setIsShareModalOpen,
    allowTeachersEditScores,
    setAllTeachersScoreEditPermission,
    setTeacherScoreEditPermission,
  } = useApp();

  // Search & Filter
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGrade, setSelectedGrade] = useState<'all' | '10' | '11' | '12'>('all');
  const [selectedSubjectFilter, setSelectedSubjectFilter] = useState<string>('all');
  const [selectedTeacherTypeFilter, setSelectedTeacherTypeFilter] = useState<'all' | 'GVCN' | 'GVBM'>('all');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [selectedTeacher, setSelectedTeacher] = useState<Teacher | null>(null);

  // Password visibility map
  const [visiblePasswords, setVisiblePasswords] = useState<Record<string, boolean>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Add Form State
  const [addFormData, setAddFormData] = useState({
    fullName: '',
    gender: 'Nam' as 'Nam' | 'Nữ',
    subject: 'Toán học',
    phoneNumber: '',
    email: '',
    assignedClassId: '',
    customUsername: '',
    initialPassword: 'gv' + Math.floor(100 + Math.random() * 900),
    teacherType: 'GVBM' as 'GVBM' | 'GVCN',
    department: 'Tổ Toán - Tin',
  });

  // Edit Form State
  const [editFormData, setEditFormData] = useState({
    fullName: '',
    gender: 'Nam' as 'Nam' | 'Nữ',
    subject: 'Toán học',
    phoneNumber: '',
    email: '',
    assignedClassId: '',
    status: 'Đang công tác' as 'Đang công tác' | 'Nghỉ phép' | 'Đã chuyển trường',
    teacherType: 'GVBM' as 'GVBM' | 'GVCN',
    department: 'Tổ Toán - Tin',
  });

  // New password state
  const [newPasswordInput, setNewPasswordInput] = useState('');

  // Handle Copy to clipboard
  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2500);
  };

  // Toggle password visibility
  const togglePasswordVisibility = (teacherId: string) => {
    setVisiblePasswords((prev) => ({
      ...prev,
      [teacherId]: !prev[teacherId],
    }));
  };

  // Manual Cloud Sync
  const handleTriggerSync = async () => {
    setIsSyncing(true);
    setSyncMessage(null);
    try {
      const res = await syncCloudNow();
      setSyncMessage(res.message);
      setTimeout(() => setSyncMessage(null), 4000);
    } catch {
      setSyncMessage('Lỗi khi đồng bộ máy chủ');
    } finally {
      setIsSyncing(false);
    }
  };

  // Open Add Teacher Dialog
  const handleOpenAdd = () => {
    // Pick first unassigned class or default to first class
    const unassignedClass = allClasses.find(
      (c) => !teachers.some((t) => t.assignedClassId === c.id || t.assignedClassName === c.name)
    );
    const targetClass = unassignedClass || allClasses[0];

    const isGvbm = selectedTeacherTypeFilter === 'GVBM';
    const cleanClassName = targetClass ? targetClass.name.toLowerCase().replace(/\s+/g, '') : '10a1';
    setAddFormData({
      fullName: '',
      gender: 'Nam',
      subject: 'Toán học',
      phoneNumber: '',
      email: '',
      assignedClassId: isGvbm ? '' : (targetClass ? targetClass.id : ''),
      customUsername: isGvbm ? `gv_toan_${Math.floor(10 + Math.random() * 90)}` : `gv_${cleanClassName}`,
      initialPassword: 'gv' + Math.floor(100 + Math.random() * 900),
      teacherType: isGvbm ? 'GVBM' : 'GVCN',
      department: 'Tổ Toán - Tin',
    });
    setIsAddModalOpen(true);
  };

  // When class changes in Add Form, auto update username
  const handleAddClassChange = (classId: string) => {
    const cls = allClasses.find((c) => c.id === classId);
    const cleanClassName = cls ? cls.name.toLowerCase().replace(/\s+/g, '') : 'lop';
    setAddFormData((prev) => ({
      ...prev,
      assignedClassId: classId,
      customUsername: cls?.classCode ? cls.classCode.toLowerCase() : `gv_${cleanClassName}`,
    }));
  };

  // Submit Add Teacher
  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addFormData.fullName.trim()) {
      alert('Vui lòng nhập họ và tên Giáo viên');
      return;
    }

    const assignedClass = allClasses.find((c) => c.id === addFormData.assignedClassId);
    const createdTeacher = addTeacher(
      {
        fullName: addFormData.fullName.trim(),
        gender: addFormData.gender,
        subject: addFormData.subject,
        department: addFormData.department,
        teacherType: addFormData.teacherType,
        phoneNumber: addFormData.phoneNumber.trim(),
        email: addFormData.email.trim(),
        assignedClassId: addFormData.assignedClassId || undefined,
        assignedClassName: assignedClass ? assignedClass.name : undefined,
        assignedGrade: assignedClass ? assignedClass.grade : undefined,
        username: addFormData.customUsername.trim() || undefined,
        status: 'Đang công tác',
      },
      addFormData.initialPassword.trim() || 'gv123456'
    );

    setIsAddModalOpen(false);
    setSyncMessage(`Đã thêm thành công ${addFormData.teacherType === 'GVBM' ? 'GV Bộ Môn' : 'GVCN'} ${createdTeacher.fullName} và đồng bộ lên đám mây!`);
    setTimeout(() => setSyncMessage(null), 4000);
  };

  // Open Edit Teacher Dialog
  const handleOpenEdit = (t: Teacher) => {
    const assignedClass = allClasses.find(
      (c) =>
        c.id === t.assignedClassId ||
        c.id === t.classId ||
        c.name === t.assignedClassName ||
        c.name === t.className ||
        (t.fullName && c.homeroomTeacher && c.homeroomTeacher.trim().toLowerCase() === t.fullName.trim().toLowerCase())
    );
    const acc = accounts.find(
      (a) =>
        a.teacherId === t.id ||
        (t.classId && a.classId === t.classId) ||
        (t.className && a.className === t.className) ||
        (t.fullName && a.fullName && a.fullName.trim().toLowerCase() === t.fullName.trim().toLowerCase()) ||
        (t.username && a.username.toLowerCase() === t.username.toLowerCase())
    );
    const resolvedPhone = t.phoneNumber || assignedClass?.teacherPhone || acc?.phoneNumber || '';
    const resolvedEmail = t.email || assignedClass?.teacherEmail || acc?.email || '';

    setSelectedTeacher(t);
    setEditFormData({
      fullName: t.fullName,
      gender: t.gender || 'Nam',
      subject: t.subject || 'Toán học',
      phoneNumber: resolvedPhone,
      email: resolvedEmail,
      assignedClassId: t.assignedClassId || t.classId || assignedClass?.id || '',
      status: t.status || 'Đang công tác',
      teacherType: (t.teacherType as 'GVBM' | 'GVCN') || (t.assignedClassId || t.assignedClassName ? 'GVCN' : 'GVBM'),
      department: t.department || 'Tổ Chuyên Môn',
    });
    setIsEditModalOpen(true);
  };

  // Submit Edit Teacher
  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeacher || !editFormData.fullName.trim()) return;

    const assignedClass = allClasses.find((c) => c.id === editFormData.assignedClassId);
    updateTeacher({
      ...selectedTeacher,
      fullName: editFormData.fullName.trim(),
      gender: editFormData.gender,
      subject: editFormData.subject,
      department: editFormData.department,
      teacherType: editFormData.teacherType,
      phoneNumber: editFormData.phoneNumber.trim(),
      email: editFormData.email.trim(),
      classId: editFormData.assignedClassId || undefined,
      assignedClassId: editFormData.assignedClassId || undefined,
      className: assignedClass ? assignedClass.name : undefined,
      assignedClassName: assignedClass ? assignedClass.name : undefined,
      assignedGrade: assignedClass ? assignedClass.grade : undefined,
      status: editFormData.status,
    });
    syncCloudNow().catch(() => {});
    if (editFormData.assignedClassId) {
      selectClassForManagement(editFormData.assignedClassId);
    }

    setIsEditModalOpen(false);
    setSelectedTeacher(null);
  };

  // Delete Teacher
  const handleDeleteTeacher = (t: Teacher) => {
    if (
      window.confirm(
        `Xác nhận xóa hồ sơ Giáo viên chủ nhiệm: ${t.fullName}? Tài khoản đăng nhập tương ứng cũng sẽ được gỡ bỏ.`
      )
    ) {
      deleteTeacher(t.id);
    }
  };

  // Open Password Modal
  const handleOpenPassword = (t: Teacher) => {
    setSelectedTeacher(t);
    setNewPasswordInput('gvcn' + Math.floor(100 + Math.random() * 900));
    setIsPasswordModalOpen(true);
  };

  // Submit Password Change
  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTeacher || !newPasswordInput.trim()) return;

    const acc = accounts.find(
      (a) => a.teacherId === selectedTeacher.id || a.username.toLowerCase() === selectedTeacher.username.toLowerCase()
    );

    if (acc) {
      updateAccountPassword(acc.id, newPasswordInput.trim(), 'Ban Giám Hiệu');
      setIsPasswordModalOpen(false);
      setSyncMessage(`Đã cập nhật mật khẩu mới cho GVCN ${selectedTeacher.fullName}!`);
      setTimeout(() => setSyncMessage(null), 3000);
    } else {
      alert('Không tìm thấy tài khoản hệ thống của giáo viên này.');
    }
  };

  // Quick switch to GVCN view
  const handleQuickLoginAsTeacher = (t: Teacher) => {
    if (t.assignedClassId) {
      selectClassForManagement(t.assignedClassId);
      loginAs('GVCN', undefined, t.fullName, t.assignedClassId);
    } else {
      loginAs('GVCN', undefined, t.fullName);
    }
  };

  // Filtered teachers
  const filteredTeachers = useMemo(() => {
    return teachers.filter((t) => {
      // Filter by teacher type
      if (selectedTeacherTypeFilter === 'GVCN') {
        const isGVCN = t.teacherType === 'GVCN' || Boolean(t.assignedClassId || t.assignedClassName);
        if (!isGVCN) return false;
      } else if (selectedTeacherTypeFilter === 'GVBM') {
        const isGVBM = t.teacherType === 'GVBM' || (!t.assignedClassId && !t.assignedClassName);
        if (!isGVBM) return false;
      }

      // Filter by subject
      if (selectedSubjectFilter !== 'all') {
        if (!t.subject || t.subject.toLowerCase().trim() !== selectedSubjectFilter.toLowerCase().trim()) {
          return false;
        }
      }

      // Filter by grade
      if (selectedGrade !== 'all') {
        const cls = allClasses.find((c) => c.id === t.assignedClassId || c.name === t.assignedClassName);
        if (!cls || String(cls.grade) !== selectedGrade) {
          return false;
        }
      }

      // Filter by search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = t.fullName.toLowerCase().includes(q);
        const matchPhone = t.phoneNumber?.includes(q);
        const matchClass = t.assignedClassName?.toLowerCase().includes(q);
        const matchSubject = t.subject?.toLowerCase().includes(q);
        const matchUsername = t.username?.toLowerCase().includes(q);
        const matchDept = t.department?.toLowerCase().includes(q);
        return matchName || matchPhone || matchClass || matchSubject || matchUsername || matchDept;
      }
      return true;
    });
  }, [teachers, selectedTeacherTypeFilter, selectedSubjectFilter, selectedGrade, searchQuery, allClasses]);

  // Statistics
  const gvcnCount = teachers.filter((t) => t.teacherType === 'GVCN' || Boolean(t.assignedClassId || t.assignedClassName)).length;
  const gvbmCount = teachers.filter((t) => t.teacherType === 'GVBM' || (!t.assignedClassId && !t.assignedClassName)).length;
  const assignedCount = teachers.filter((t) => t.assignedClassId || t.assignedClassName).length;
  const totalClasses = allClasses.length;

  return (
    <div className="space-y-5 text-xs text-slate-800">
      {/* Top Banner & Cloud Sync Indicator */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 text-white shadow-lg relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-400/20 border border-emerald-300/30 text-emerald-200 text-[11px] font-bold">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
              <span>PHÂN QUYỀN ADMIN & BAN GIÁM HIỆU • ĐỒNG BỘ ĐA THIẾT BỊ</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center gap-2.5">
              <GraduationCap className="w-6 h-6 text-amber-300" />
              Quản Lý Đội Ngũ Giáo Viên Nhà Trường (GVCN & GVBM)
            </h3>
            <p className="text-blue-100 text-xs font-normal max-w-2xl leading-relaxed">
              Quản trị đầy đủ danh sách Giáo viên Chủ nhiệm (GVCN) và Giáo viên Bộ môn (GVBM) toàn trường theo 15 môn chuẩn quy định của Bộ GD&ĐT. Hỗ trợ nhập danh sách nhanh từ Excel / Google Sheets và tự động nhận diện môn học.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {/* BULK IMPORT BUTTON FROM EXCEL */}
            <button
              onClick={() => setIsBulkImportOpen(true)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-400 hover:to-teal-500 text-white font-extrabold text-xs shadow-lg transition-all active:scale-95 cursor-pointer ring-2 ring-emerald-300/40"
              title="Nhập danh sách Giáo viên Bộ môn từ Excel hoặc dán bảng tính trực tiếp"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-100" />
              <span>Nhập DS Giáo Viên (Excel / Dán Bảng)</span>
            </button>

            <button
              onClick={handleOpenAdd}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs shadow-md transition-all active:scale-95 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>+ Thêm Giáo Viên Mới</span>
            </button>

            <button
              onClick={handleTriggerSync}
              disabled={isSyncing}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-bold text-xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              title="Đồng bộ toàn bộ danh sách giáo viên lên máy chủ đám mây"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin text-amber-300' : 'text-blue-300'}`} />
              <span>{isSyncing ? 'Đang đồng bộ...' : 'Đồng bộ Cloud'}</span>
            </button>

            <button
              onClick={() => setIsShareModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 font-bold text-xs transition-all active:scale-95 cursor-pointer"
              title="Chia sẻ liên kết đồng bộ di động / laptop qua mã QR"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-300" />
              <span>Đồng bộ QR</span>
            </button>
          </div>
        </div>

        {/* Sync Status Feedback Toast */}
        {syncMessage && (
          <div className="mt-3.5 p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold flex items-center gap-2 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>{syncMessage}</span>
          </div>
        )}
      </div>

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Tổng Đội Ngũ GV</div>
            <div className="text-2xl font-black text-slate-900">{teachers.length} Thầy Cô</div>
            <div className="text-[11px] text-blue-600 font-bold">
              {gvcnCount} GVCN • {gvbmCount} GV Bộ Môn
            </div>
          </div>
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Lớp Đã Có GVCN</div>
            <div className="text-2xl font-black text-emerald-600">
              {assignedCount} / {totalClasses} Lớp
            </div>
            <div className="text-[11px] text-emerald-700 font-medium">
              {assignedCount === totalClasses ? '100% Lớp đã có GVCN' : `Còn ${totalClasses - assignedCount} lớp chưa có GVCN`}
            </div>
          </div>
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">15 Môn Chuẩn Bộ</div>
            <div className="text-2xl font-black text-indigo-700">15 / 15 Môn</div>
            <div className="text-[11px] text-indigo-600 font-medium">GDPT 2018 Bộ GD&ĐT</div>
          </div>
          <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Trạng Thái Đám Mây</div>
            <div className="text-base font-black text-slate-900 flex items-center gap-1.5 mt-0.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
              <span>Đã lưu đa nền tảng</span>
            </div>
            <div className="text-[11px] text-slate-500 truncate">
              {lastSyncedTime ? `Đồng bộ: ${new Date(lastSyncedTime).toLocaleTimeString('vi-VN')}` : 'Sẵn sàng PC & Mobile'}
            </div>
          </div>
          <div className="p-3 bg-teal-50 text-teal-600 rounded-xl">
            <Cloud className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Admin Score Edit Permission Delegation Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-amber-500/10 border-2 border-amber-300/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-md">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-sm sm:text-base font-black text-slate-900">
                Phân Quyền Chỉnh Sửa Điểm Thưởng & Điểm Trừ Cho GVCN
              </h4>
              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border ${
                allowTeachersEditScores
                  ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                  : 'bg-amber-100 text-amber-900 border-amber-300'
              }`}>
                {allowTeachersEditScores ? 'ĐANG BẬT TOÀN TRƯỜNG' : 'ĐANG KHÓA CHUNG'}
              </span>
            </div>
            <p className="text-slate-600 text-xs mt-0.5 leading-relaxed max-w-2xl">
              Admin & Ban Giám Hiệu phân quyền cho <strong>toàn bộ Giáo viên chủ nhiệm</strong> được phép chỉnh sửa điểm thưởng, điểm trừ, duyệt/từ chối báo cáo nề nếp của lớp mình. Mọi điều chỉnh điểm được tự động đồng bộ tức thì lên máy chủ đa thiết bị.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setAllTeachersScoreEditPermission(!allowTeachersEditScores)}
            className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-2 transition-all active:scale-95 cursor-pointer shadow-md ${
              allowTeachersEditScores
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white ring-2 ring-emerald-400'
                : 'bg-amber-500 hover:bg-amber-600 text-slate-950 font-black'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {allowTeachersEditScores
                ? 'Đã Phân Quyền Tất Cả GVCN (Click để Tạm Khóa)'
                : 'Bật Phân Quyền Cho Tất Cả GVCN'}
            </span>
          </button>
        </div>
      </div>

      {/* Filter & Search Bar with Teacher Type, 15 Ministry Subjects, and Grade */}
      <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Teacher Type Filter Pills */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => setSelectedTeacherTypeFilter('all')}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                selectedTeacherTypeFilter === 'all'
                  ? 'bg-white text-blue-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Tất Cả ({teachers.length})
            </button>
            <button
              onClick={() => setSelectedTeacherTypeFilter('GVCN')}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                selectedTeacherTypeFilter === 'GVCN'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              GV Chủ Nhiệm ({gvcnCount})
            </button>
            <button
              onClick={() => setSelectedTeacherTypeFilter('GVBM')}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                selectedTeacherTypeFilter === 'GVBM'
                  ? 'bg-purple-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              GV Bộ Môn ({gvbmCount})
            </button>
          </div>

          {/* Grade Filter */}
          <div className="flex items-center gap-1.5">
            <span className="text-slate-500 font-bold shrink-0 text-[11px]">Khối:</span>
            {(['all', '10', '11', '12'] as const).map((grade) => (
              <button
                key={grade}
                onClick={() => setSelectedGrade(grade)}
                className={`px-2.5 py-1 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                  selectedGrade === grade
                    ? 'bg-slate-800 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {grade === 'all' ? 'Tất Cả' : `K${grade}`}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-3 pt-2 border-t border-slate-100">
          {/* 15 Ministry Standard Subjects Selector */}
          <div className="w-full sm:w-72 shrink-0">
            <div className="relative">
              <BookOpen className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <select
                value={selectedSubjectFilter}
                onChange={(e) => setSelectedSubjectFilter(e.target.value)}
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold text-slate-800"
              >
                <option value="all">🔍 Tất Cả Môn Học (Toàn trường)</option>
                {STANDARD_SUBJECT_TEMPLATES.map((subj) => (
                  <option key={subj.name} value={subj.name}>
                    {subj.name} ({subj.department})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Search box */}
          <div className="relative flex-1 w-full">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Tìm kiếm theo họ tên giáo viên, môn học, lớp, SĐT, tổ chuyên môn..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-medium"
            />
          </div>

          {/* Reset button if active filter */}
          {(selectedSubjectFilter !== 'all' || selectedTeacherTypeFilter !== 'all' || selectedGrade !== 'all' || searchQuery.trim()) && (
            <button
              onClick={() => {
                setSelectedSubjectFilter('all');
                setSelectedTeacherTypeFilter('all');
                setSelectedGrade('all');
                setSearchQuery('');
              }}
              className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs shrink-0 cursor-pointer"
            >
              Đặt Lại Lọc
            </button>
          )}
        </div>
      </div>

      {/* Teacher Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredTeachers.map((t) => {
          const acc = accounts.find(
            (a) => a.teacherId === t.id || a.username.toLowerCase() === t.username.toLowerCase()
          );
          const currentPassword = acc?.plainPassword || 'gvcn123';
          const isPasswordVisible = visiblePasswords[t.id];
          const assignedClass = allClasses.find((c) => c.id === t.assignedClassId || c.name === t.assignedClassName);

          return (
            <div
              key={t.id}
              className="rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-all p-4 flex flex-col justify-between space-y-4"
            >
              {/* Header: Teacher Name & Class Badge */}
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center font-black text-sm shadow-sm ${
                        t.gender === 'Nữ'
                          ? 'bg-rose-100 text-rose-700 border border-rose-200'
                          : 'bg-blue-100 text-blue-700 border border-blue-200'
                      }`}
                    >
                      {t.fullName
                        .split(' ')
                        .map((w) => w[0])
                        .slice(-2)
                        .join('')}
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h4 className="text-sm font-black text-slate-900 tracking-tight">{t.fullName}</h4>
                        {t.teacherType === 'GVBM' || (!assignedClass && !t.assignedClassName) ? (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-purple-100 text-purple-700 border border-purple-200">
                            GV Bộ Môn
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded text-[10px] font-black bg-blue-100 text-blue-700 border border-blue-200">
                            GVCN
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium flex-wrap mt-0.5">
                        <span>Môn: <strong className="text-slate-800">{t.subject || 'Chủ nhiệm'}</strong></span>
                        {STANDARD_SUBJECT_TEMPLATES.some((s) => s.name.toLowerCase() === t.subject?.toLowerCase().trim()) && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-600 font-bold bg-emerald-50 px-1 py-0.2 rounded border border-emerald-200" title="Môn chuẩn theo quy định của Bộ GD&ĐT">
                            <Check className="w-2.5 h-2.5 text-emerald-600" />
                            <span>15 môn chuẩn Bộ</span>
                          </span>
                        )}
                        {t.department && (
                          <span className="text-[10px] text-slate-400 font-normal">
                            • {t.department}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {assignedClass ? (
                    <span className="px-2.5 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-[11px] font-black shrink-0">
                      Lớp {assignedClass.name}
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-full bg-purple-50 border border-purple-200 text-purple-700 text-[11px] font-bold shrink-0">
                      Bộ Môn Toàn Trường
                    </span>
                  )}
                </div>

                {/* Contact Info */}
                {(() => {
                  const cardClass = allClasses.find(
                    (c) =>
                      c.id === t.assignedClassId ||
                      c.id === t.classId ||
                      c.name === t.assignedClassName ||
                      c.name === t.className ||
                      (t.fullName && c.homeroomTeacher && c.homeroomTeacher.trim().toLowerCase() === t.fullName.trim().toLowerCase())
                  );
                  const cardAcc = accounts.find(
                    (a) =>
                      a.teacherId === t.id ||
                      (t.classId && a.classId === t.classId) ||
                      (t.className && a.className === t.className) ||
                      (t.fullName && a.fullName && a.fullName.trim().toLowerCase() === t.fullName.trim().toLowerCase())
                  );
                  const displayPhone = t.phoneNumber || cardClass?.teacherPhone || cardAcc?.phoneNumber || '';
                  const displayEmail = t.email || cardClass?.teacherEmail || cardAcc?.email || `${t.username}@thptquocthai.edu.vn`;

                  return (
                    <div className="mt-3.5 space-y-1.5 text-[11px] text-slate-600 bg-slate-50/70 p-2.5 rounded-xl border border-slate-100">
                      <div className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {displayPhone ? (
                          <a href={`tel:${displayPhone}`} className="text-blue-700 font-bold hover:underline">
                            {displayPhone}
                          </a>
                        ) : (
                          <span className="text-slate-400 italic">Chưa cập nhật SĐT</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate text-slate-600 font-medium">
                          {displayEmail}
                        </span>
                      </div>
                    </div>
                  );
                })()}

                {/* Login Credentials Box (For Mobile/PC quick login) */}
                <div className="mt-3 p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-100 space-y-1.5 text-[11px]">
                  <div className="flex items-center justify-between">
                    <span className="text-indigo-900 font-bold flex items-center gap-1.5">
                      <KeyRound className="w-3 h-3 text-indigo-600" />
                      Tài khoản đăng nhập:
                    </span>
                    <button
                      onClick={() => handleCopy(`${t.username} | ${currentPassword}`, `acc-${t.id}`)}
                      className="text-indigo-700 hover:text-indigo-900 font-bold flex items-center gap-1 cursor-pointer text-[10px]"
                      title="Sao chép tài khoản và mật khẩu"
                    >
                      {copiedKey === `acc-${t.id}` ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span className="text-emerald-700 font-bold">Đã chép</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Sao chép</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2 font-mono">
                    <div className="bg-white px-2 py-1 rounded border border-indigo-200/80 truncate">
                      <span className="text-slate-400 text-[9px] block uppercase font-sans font-bold">Tên đăng nhập</span>
                      <span className="font-bold text-slate-800">{t.username}</span>
                    </div>

                    <div className="bg-white px-2 py-1 rounded border border-indigo-200/80 flex items-center justify-between">
                      <div className="truncate">
                        <span className="text-slate-400 text-[9px] block uppercase font-sans font-bold">Mật khẩu</span>
                        <span className="font-bold text-slate-800">
                          {isPasswordVisible ? currentPassword : '••••••'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => togglePasswordVisibility(t.id)}
                        className="text-slate-400 hover:text-slate-700 ml-1 cursor-pointer"
                        title={isPasswordVisible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      >
                        {isPasswordVisible ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Score Edit Permission Toggle for this teacher */}
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                  <span className="text-slate-600 font-bold flex items-center gap-1">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-600" />
                    <span>Quyền sửa điểm thưởng/trừ:</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const currentVal = t.canEditScores !== undefined ? t.canEditScores : allowTeachersEditScores;
                      setTeacherScoreEditPermission(t.id, !currentVal);
                    }}
                    className={`px-2.5 py-1 rounded-full font-bold text-[10px] border transition-all cursor-pointer flex items-center gap-1 ${
                      (t.canEditScores ?? allowTeachersEditScores)
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100'
                        : 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100'
                    }`}
                    title="Bấm để bật/tắt quyền chỉnh sửa điểm thi đua cho riêng GVCN này"
                  >
                    <span>{(t.canEditScores ?? allowTeachersEditScores) ? '✓ Đã cấp quyền' : '🔒 Đang khóa'}</span>
                  </button>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-1.5">
                <button
                  onClick={() => handleQuickLoginAsTeacher(t)}
                  className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] transition-all cursor-pointer"
                  title="Vào giao diện lớp với quyền GVCN này để kiểm tra"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>Đăng nhập thử</span>
                </button>

                <button
                  onClick={() => handleOpenPassword(t)}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                  title="Đổi mật khẩu GVCN"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => handleOpenEdit(t)}
                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors cursor-pointer"
                  title="Chỉnh sửa thông tin"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => handleDeleteTeacher(t)}
                  className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 transition-colors cursor-pointer"
                  title="Xóa giáo viên"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {filteredTeachers.length === 0 && (
        <div className="p-8 rounded-2xl bg-white border border-slate-200 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
            <Search className="w-6 h-6" />
          </div>
          <h4 className="text-sm font-bold text-slate-800">Không tìm thấy Giáo viên chủ nhiệm nào</h4>
          <p className="text-slate-500 text-xs">Thử thay đổi từ khóa tìm kiếm hoặc bấm nút "+ Thêm GVCN Mới" ở trên.</p>
        </div>
      )}

      {/* MODAL: THÊM GIÁO VIÊN MỚI (GVCN / GVBM) */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-blue-100 text-blue-700">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">
                    {addFormData.teacherType === 'GVBM' ? 'Thêm Giáo Viên Bộ Môn Mới' : 'Thêm Giáo Viên Chủ Nhiệm Mới'}
                  </h3>
                  <p className="text-xs text-slate-500">Tạo hồ sơ giáo viên và tự động cấp tài khoản đăng nhập</p>
                </div>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-3.5">
              {/* Teacher Type Toggle */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Loại Giáo Viên
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setAddFormData({ ...addFormData, teacherType: 'GVBM', assignedClassId: '' })}
                    className={`py-2 px-3 rounded-lg font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      addFormData.teacherType === 'GVBM'
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Giáo Viên Bộ Môn (GVBM)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddFormData({ ...addFormData, teacherType: 'GVCN' })}
                    className={`py-2 px-3 rounded-lg font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      addFormData.teacherType === 'GVCN'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Giáo Viên Chủ Nhiệm (GVCN)</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Họ và tên Giáo viên <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Thầy Trần Minh Đức"
                  value={addFormData.fullName}
                  onChange={(e) => setAddFormData({ ...addFormData, fullName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Giới tính
                  </label>
                  <select
                    value={addFormData.gender}
                    onChange={(e) => setAddFormData({ ...addFormData, gender: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold"
                  >
                    <option value="Nam">Thầy (Nam)</option>
                    <option value="Nữ">Cô (Nữ)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Môn Giảng Dạy (15 Môn Chuẩn Bộ)
                  </label>
                  <select
                    value={addFormData.subject}
                    onChange={(e) => {
                      const sel = e.target.value;
                      const standard = STANDARD_SUBJECT_TEMPLATES.find((s) => s.name === sel);
                      setAddFormData((prev) => ({
                        ...prev,
                        subject: sel,
                        department: standard?.department || prev.department,
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold text-slate-800"
                  >
                    {STANDARD_SUBJECT_TEMPLATES.map((subj) => (
                      <option key={subj.name} value={subj.name}>
                        {subj.name} ({subj.department})
                      </option>
                    ))}
                    <option value="Khác">Môn khác</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Tổ Chuyên Môn
                  </label>
                  <input
                    type="text"
                    placeholder="Tổ Toán - Tin..."
                    value={addFormData.department}
                    onChange={(e) => setAddFormData({ ...addFormData, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Số điện thoại
                  </label>
                  <input
                    type="tel"
                    placeholder="0919xxxxxx"
                    value={addFormData.phoneNumber}
                    onChange={(e) => setAddFormData({ ...addFormData, phoneNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Email giáo viên
                </label>
                <input
                  type="email"
                  placeholder="gv@thptquocthai.edu.vn"
                  value={addFormData.email}
                  onChange={(e) => setAddFormData({ ...addFormData, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold"
                />
              </div>

              {addFormData.teacherType === 'GVCN' ? (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Phân công Lớp Chủ Nhiệm <span className="text-rose-600">*</span>
                  </label>
                  <select
                    value={addFormData.assignedClassId}
                    onChange={(e) => handleAddClassChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold"
                  >
                    <option value="">-- Chưa gán lớp (giáo viên dự phòng) --</option>
                    {allClasses.map((cls) => {
                      const currentTeacher = teachers.find((t) => t.assignedClassId === cls.id);
                      return (
                        <option key={cls.id} value={cls.id}>
                          Lớp {cls.name} (Khối {cls.grade}) {currentTeacher ? `[Hiện có: ${currentTeacher.fullName}]` : '[Chưa có GVCN]'}
                        </option>
                      );
                    })}
                  </select>
                </div>
              ) : (
                <div className="p-3 bg-purple-50/70 border border-purple-200 rounded-xl flex items-start gap-2.5">
                  <BookOpen className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-purple-800 leading-relaxed">
                    <strong>Giáo viên Bộ môn (GVBM):</strong> Không phụ trách chủ nhiệm. Thầy cô sẽ được phân công giảng dạy cho các lớp thông qua bảng phân công hoặc ma trận bộ môn.
                  </p>
                </div>
              )}

              {/* Account details */}
              <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl space-y-2">
                <div className="text-[11px] font-black text-blue-900 flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                  <span>Tài khoản đăng nhập tự động cấp</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Tên đăng nhập</label>
                    <input
                      type="text"
                      required
                      value={addFormData.customUsername}
                      onChange={(e) => setAddFormData({ ...addFormData, customUsername: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono text-xs font-bold text-slate-800"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-600 mb-0.5">Mật khẩu ban đầu</label>
                    <input
                      type="text"
                      required
                      value={addFormData.initialPassword}
                      onChange={(e) => setAddFormData({ ...addFormData, initialPassword: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-mono text-xs font-bold text-slate-800"
                    />
                  </div>
                </div>
                <p className="text-[10px] text-blue-700 font-medium">
                  Giáo viên có thể sử dụng tài khoản này để đăng nhập ngay trên điện thoại hoặc máy tính cá nhân.
                </p>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Hủy bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs shadow-md transition-all active:scale-95 cursor-pointer flex items-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  <span>Lưu & Đồng Bộ Ngay</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: CHỈNH SỬA THÔNG TIN GIÁO VIÊN */}
      {isEditModalOpen && selectedTeacher && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-blue-100 text-blue-700">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Cập Nhật Hồ Sơ Giáo Viên</h3>
                  <p className="text-xs text-slate-500">{selectedTeacher.fullName}</p>
                </div>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-3.5">
              {/* Teacher Type Toggle */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Loại Giáo Viên
                </label>
                <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
                  <button
                    type="button"
                    onClick={() => setEditFormData({ ...editFormData, teacherType: 'GVBM', assignedClassId: '' })}
                    className={`py-2 px-3 rounded-lg font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      editFormData.teacherType === 'GVBM'
                        ? 'bg-purple-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Giáo Viên Bộ Môn (GVBM)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditFormData({ ...editFormData, teacherType: 'GVCN' })}
                    className={`py-2 px-3 rounded-lg font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      editFormData.teacherType === 'GVCN'
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>Giáo Viên Chủ Nhiệm (GVCN)</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Họ và tên Giáo viên <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={editFormData.fullName}
                  onChange={(e) => setEditFormData({ ...editFormData, fullName: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Giới tính
                  </label>
                  <select
                    value={editFormData.gender}
                    onChange={(e) => setEditFormData({ ...editFormData, gender: e.target.value as any })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold"
                  >
                    <option value="Nam">Thầy (Nam)</option>
                    <option value="Nữ">Cô (Nữ)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Môn Giảng Dạy (15 Môn Chuẩn Bộ)
                  </label>
                  <select
                    value={editFormData.subject}
                    onChange={(e) => {
                      const sel = e.target.value;
                      const standard = STANDARD_SUBJECT_TEMPLATES.find((s) => s.name === sel);
                      setEditFormData((prev) => ({
                        ...prev,
                        subject: sel,
                        department: standard?.department || prev.department,
                      }));
                    }}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold text-slate-800"
                  >
                    {STANDARD_SUBJECT_TEMPLATES.map((subj) => (
                      <option key={subj.name} value={subj.name}>
                        {subj.name} ({subj.department})
                      </option>
                    ))}
                    <option value="Khác">Môn khác</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Tổ Chuyên Môn
                  </label>
                  <input
                    type="text"
                    value={editFormData.department}
                    onChange={(e) => setEditFormData({ ...editFormData, department: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Số điện thoại
                  </label>
                  <input
                    type="tel"
                    value={editFormData.phoneNumber}
                    onChange={(e) => setEditFormData({ ...editFormData, phoneNumber: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Email giáo viên
                </label>
                <input
                  type="email"
                  value={editFormData.email}
                  onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold"
                />
              </div>

              {editFormData.teacherType === 'GVCN' ? (
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Lớp Chủ Nhiệm Phụ Trách
                  </label>
                  <select
                    value={editFormData.assignedClassId}
                    onChange={(e) => setEditFormData({ ...editFormData, assignedClassId: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold"
                  >
                    <option value="">-- Chưa gán lớp --</option>
                    {allClasses.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        Lớp {cls.name} (Khối {cls.grade})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="p-3 bg-purple-50/70 border border-purple-200 rounded-xl flex items-start gap-2.5">
                  <BookOpen className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                  <p className="text-[11px] text-purple-800 leading-relaxed">
                    <strong>Giáo viên Bộ môn (GVBM):</strong> Dạy nhiều lớp theo sự phân công của Ban Giám Hiệu.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Trạng thái công tác
                </label>
                <select
                  value={editFormData.status}
                  onChange={(e) => setEditFormData({ ...editFormData, status: e.target.value as any })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none text-xs font-semibold"
                >
                  <option value="Đang công tác">Đang công tác</option>
                  <option value="Nghỉ phép">Nghỉ phép</option>
                  <option value="Đã chuyển trường">Đã chuyển trường</option>
                </select>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-extrabold text-xs shadow-md transition-all active:scale-95 cursor-pointer flex items-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  <span>Lưu Thay Đổi</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ĐỔI MẬT KHẨU GVCN */}
      {isPasswordModalOpen && selectedTeacher && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-5 space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-100 text-amber-700">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-900">Đổi Mật Khẩu GVCN</h3>
                  <p className="text-xs text-slate-500">{selectedTeacher.fullName}</p>
                </div>
              </div>
              <button
                onClick={() => setIsPasswordModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Mật khẩu mới
                </label>
                <input
                  type="text"
                  required
                  value={newPasswordInput}
                  onChange={(e) => setNewPasswordInput(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 focus:bg-white focus:border-blue-500 focus:outline-none font-mono text-xs font-bold"
                />
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Mật khẩu mới sẽ được cập nhật ngay lập tức vào tài khoản <strong>{selectedTeacher.username}</strong> và tự động đồng bộ lên máy chủ đám mây.
              </p>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsPasswordModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-xs shadow-md transition-all active:scale-95 cursor-pointer flex items-center gap-2"
                >
                  <Check className="w-4 h-4" />
                  <span>Xác Nhận Đổi</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: NHẬP DANH SÁCH GIÁO VIÊN BỘ MÔN TỪ EXCEL / DÁN BẢNG */}
      <BulkTeacherImportModal
        isOpen={isBulkImportOpen}
        onClose={() => setIsBulkImportOpen(false)}
      />
    </div>
  );
};
