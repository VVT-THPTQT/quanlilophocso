import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { ClassInfo } from '../../types';
import {
  Crown,
  School as SchoolIcon,
  Users,
  Trophy,
  AlertTriangle,
  Award,
  TrendingUp,
  BarChart3,
  Calendar,
  Layers,
  Sparkles,
  ArrowUpRight,
  ShieldCheck,
  PlusCircle,
  Edit3,
  Trash2,
  Search,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Building2,
  Phone,
  Mail,
  DoorOpen,
  Sliders,
  Filter,
  Check,
  X,
  FileSpreadsheet,
  Download,
  Info,
  GraduationCap,
  KeyRound,
  Share2,
  BookOpen,
} from 'lucide-react';
import { AccountPasswordManager } from '../settings/AccountPasswordManager';
import { TeacherManagementPanel } from './TeacherManagementPanel';
import { ClassSubjectTeacherPanel } from './ClassSubjectTeacherPanel';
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

export const BGHPortal: React.FC = () => {
  const {
    school,
    classInfo,
    allClasses,
    teachers,
    addClass,
    updateClass,
    deleteClass,
    selectClassForManagement,
    resetClassesToDemo,
    updateSchool,
    auditLogs,
    cloudSyncStatus,
    lastSyncedTime,
    syncCloudNow,
    setIsShareModalOpen,
  } = useApp();

  // Active view inside BGH
  const [bghTab, setBghTab] = useState<'classes' | 'teachers' | 'subject_teachers' | 'analytics' | 'passwords' | 'settings'>('classes');
  const [selectedGrade, setSelectedGrade] = useState<'all' | '10' | '11' | '12' | 'non_competing'>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [isCloudSyncing, setIsCloudSyncing] = useState<boolean>(false);
  const [cloudSyncMsg, setCloudSyncMsg] = useState<string | null>(null);

  const handleTriggerCloudSync = async () => {
    setIsCloudSyncing(true);
    setCloudSyncMsg(null);
    try {
      const res = await syncCloudNow();
      setCloudSyncMsg(res.message);
      setTimeout(() => setCloudSyncMsg(null), 4000);
    } catch {
      setCloudSyncMsg('Lỗi khi đồng bộ máy chủ');
    } finally {
      setIsCloudSyncing(false);
    }
  };

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState<boolean>(false);
  const [selectedClass, setSelectedClass] = useState<ClassInfo | null>(null);

  // Form State for Add / Edit
  const [formData, setFormData] = useState<{
    name: string;
    grade: number;
    schoolCode: string;
    classCode: string;
    homeroomTeacher: string;
    teacherPhone: string;
    teacherEmail: string;
    academicYear: string;
    room: string;
    totalStudents: number;
    avgScore: number;
    attendanceRate: number;
    status: 'Xuất sắc' | 'Tốt' | 'Khá' | 'Cần cố gắng' | 'Cảnh báo nề nếp' | 'Không thi đua';
    note: string;
  }>({
    name: '',
    grade: 10,
    schoolCode: school.code || '12',
    classCode: '',
    homeroomTeacher: '',
    teacherPhone: '',
    teacherEmail: '',
    academicYear: school.academicYear || '2026 - 2027',
    room: '',
    totalStudents: 42,
    avgScore: 185,
    attendanceRate: 96.5,
    status: 'Tốt',
    note: '',
  });

  // School Config Form
  const [schoolFormData, setSchoolFormData] = useState({
    name: school.name,
    code: school.code,
    address: school.address,
    academicYear: school.academicYear || '2026 - 2027',
  });
  const [isSchoolSaved, setIsSchoolSaved] = useState<boolean>(false);

  // Quick helper to auto-generate class code
  const handleGradeOrNameChange = (grade: number, name: string) => {
    const cleanName = name.trim().toUpperCase();
    const generatedCode = `${school.code || '12'}${cleanName}`;
    setFormData((prev) => ({
      ...prev,
      grade,
      name: cleanName,
      classCode: generatedCode,
    }));
  };

  // Open Add Modal
  const handleOpenAdd = (defaultGrade: number = 10) => {
    const nextNum = (allClasses.filter((c) => c.grade === defaultGrade).length + 1) || 1;
    const initialName = `${defaultGrade}A${nextNum}`;
    setFormData({
      name: initialName,
      grade: defaultGrade,
      schoolCode: school.code || '12',
      classCode: `${school.code || '12'}${initialName}`,
      homeroomTeacher: '',
      teacherPhone: '',
      teacherEmail: '',
      academicYear: school.academicYear || '2026 - 2027',
      room: `Phòng ${defaultGrade === 10 ? 'A10' : defaultGrade === 11 ? 'B20' : 'C30'}${nextNum}`,
      totalStudents: 42,
      avgScore: 180,
      attendanceRate: 96.0,
      status: 'Tốt',
      note: '',
    });
    setIsAddModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (cls: ClassInfo) => {
    setSelectedClass(cls);
    setFormData({
      name: cls.name,
      grade: cls.grade,
      schoolCode: cls.schoolCode || school.code || '12',
      classCode: cls.classCode,
      homeroomTeacher: cls.homeroomTeacher,
      teacherPhone: cls.teacherPhone || '',
      teacherEmail: cls.teacherEmail || '',
      academicYear: cls.academicYear || school.academicYear || '2026 - 2027',
      room: cls.room || '',
      totalStudents: cls.totalStudents || 40,
      avgScore: cls.avgScore ?? 180,
      attendanceRate: cls.attendanceRate ?? 95.0,
      status: cls.status || 'Tốt',
      note: cls.note || '',
    });
    setIsEditModalOpen(true);
  };

  // Submit Add Class
  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.homeroomTeacher) return;

    addClass({
      name: formData.name,
      grade: formData.grade,
      schoolCode: formData.schoolCode,
      classCode: formData.classCode || `${formData.schoolCode}${formData.name}`,
      homeroomTeacher: formData.homeroomTeacher,
      teacherPhone: formData.teacherPhone,
      teacherEmail: formData.teacherEmail,
      academicYear: formData.academicYear,
      room: formData.room,
      totalStudents: Number(formData.totalStudents) || 40,
      avgScore: Number(formData.avgScore) || 180,
      attendanceRate: Number(formData.attendanceRate) || 95.0,
      status: formData.status,
      note: formData.note,
    });
    setIsAddModalOpen(false);
  };

  // Submit Edit Class
  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClass || !formData.name || !formData.homeroomTeacher) return;

    const updatedCls: ClassInfo = {
      ...selectedClass,
      name: formData.name.trim(),
      grade: formData.grade,
      schoolCode: formData.schoolCode,
      classCode: formData.classCode.trim(),
      homeroomTeacher: formData.homeroomTeacher.trim(),
      teacherPhone: formData.teacherPhone.trim(),
      teacherEmail: formData.teacherEmail.trim(),
      academicYear: formData.academicYear,
      room: formData.room.trim(),
      totalStudents: Number(formData.totalStudents) || 40,
      avgScore: Number(formData.avgScore) || 180,
      attendanceRate: Number(formData.attendanceRate) || 95.0,
      status: formData.status,
      note: formData.note,
    };

    updateClass(updatedCls);
    selectClassForManagement(updatedCls.id);
    setIsEditModalOpen(false);
    setSelectedClass(null);
  };

  const [isDeletingClass, setIsDeletingClass] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleteSuccessMsg, setDeleteSuccessMsg] = useState<string | null>(null);

  // Submit Delete Class
  const handleDeleteConfirm = async () => {
    if (!selectedClass) return;
    if (selectedClass.name === '11A2' || selectedClass.id === 'cls-11a2') {
      alert('Lớp 11A2 là lớp chủ nhiệm mẫu của Thầy Võ Văn Triết, được bảo vệ cố định không thể xóa.');
      setIsDeleteModalOpen(false);
      setSelectedClass(null);
      return;
    }
    setIsDeletingClass(true);
    setDeleteError(null);
    try {
      const res = await deleteClass(selectedClass.id);
      if (res && !res.success) {
        setDeleteError(res.message);
        return;
      }
      setDeleteSuccessMsg(`Đã xóa vĩnh viễn lớp ${selectedClass.name} thành công khỏi hệ thống và máy chủ đám mây!`);
      setTimeout(() => setDeleteSuccessMsg(null), 4000);
      setIsDeleteModalOpen(false);
      setSelectedClass(null);
    } catch (err: any) {
      setDeleteError(err?.message || 'Lỗi khi xóa lớp');
    } finally {
      setIsDeletingClass(false);
    }
  };

  // Save School Config
  const handleSaveSchool = (e: React.FormEvent) => {
    e.preventDefault();
    updateSchool({
      ...school,
      name: schoolFormData.name,
      code: schoolFormData.code,
      address: schoolFormData.address,
      academicYear: schoolFormData.academicYear,
    });
    setIsSchoolSaved(true);
    setTimeout(() => setIsSchoolSaved(false), 3000);
  };

  // Filtered classes list
  const filteredClasses = useMemo(() => {
    return allClasses
      .filter((c) => {
        if (selectedGrade === 'non_competing') {
          return c.status === 'Không thi đua' || c.isCompeting === false;
        }
        if (selectedGrade !== 'all' && String(c.grade) !== selectedGrade) {
          return false;
        }
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchName = (c.name || '').toLowerCase().includes(q);
          const matchTeacher = (c.homeroomTeacher || '').toLowerCase().includes(q);
          const matchRoom = c.room?.toLowerCase().includes(q);
          const matchCode = c.classCode?.toLowerCase().includes(q);
          const matchStatus = (c.status || '').toLowerCase().includes(q);
          return matchName || matchTeacher || matchRoom || matchCode || matchStatus;
        }
        return true;
      })
      .sort((a, b) => {
        if (a.grade !== b.grade) return a.grade - b.grade;
        return a.name.localeCompare(b.name);
      });
  }, [allClasses, selectedGrade, searchQuery]);

  // Dynamic Statistics
  const totalClassesCount = allClasses.length;
  const grade10Classes = allClasses.filter((c) => c.grade === 10);
  const grade11Classes = allClasses.filter((c) => c.grade === 11);
  const grade12Classes = allClasses.filter((c) => c.grade === 12);
  const nonCompetingClasses = allClasses.filter((c) => c.status === 'Không thi đua' || c.isCompeting === false);

  const totalStudentsAllSchool = allClasses.reduce((sum, c) => sum + (c.totalStudents || 0), 0);
  const avgSchoolAttendance =
    allClasses.length > 0
      ? (allClasses.reduce((sum, c) => sum + (c.attendanceRate || 95), 0) / allClasses.length).toFixed(1)
      : '96.5';
  const avgSchoolScore =
    allClasses.length > 0
      ? Math.round(allClasses.reduce((sum, c) => sum + (c.avgScore || 180), 0) / allClasses.length)
      : 185;

  const warningClasses = allClasses.filter((c) => c.status === 'Cảnh báo nề nếp' || c.status === 'Cần cố gắng');

  // Chart data
  const chartData = filteredClasses.map((c) => ({
    name: c.name,
    'Điểm TB Lớp': c.avgScore ?? 180,
    'Chuyên cần (%)': c.attendanceRate ?? 95,
  }));

  return (
    <div className="space-y-6 pb-16 text-xs text-slate-800">
      {deleteSuccessMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500 text-white font-bold text-xs shadow-lg flex items-center justify-between animate-fade-in">
          <div className="flex items-center gap-2">
            <Check className="w-5 h-5 text-white" />
            <span>{deleteSuccessMsg}</span>
          </div>
          <button
            onClick={() => setDeleteSuccessMsg(null)}
            className="p-1 rounded-lg hover:bg-emerald-600 cursor-pointer"
          >
            <X className="w-4 h-4 text-white" />
          </button>
        </div>
      )}

      {/* Top Banner: BGH & School Header */}
      <div className="p-6 rounded-[24px] bg-gradient-to-r from-blue-700 via-indigo-700 to-slate-900 text-white shadow-xl relative overflow-hidden">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 relative z-10">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-xs font-bold">
              <Crown className="w-4 h-4 text-amber-300" />
              <span>BAN GIÁM HIỆU & QUẢN TRỊ CÁC KHỐI TOÀN TRƯỜNG</span>
            </div>
            <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold text-white tracking-tight">
              {school.name}
            </h2>
            <p className="text-blue-100 text-xs font-medium max-w-3xl leading-relaxed">
              Hệ thống điều hành phân quyền quản trị 3 Khối: <strong className="text-amber-300 font-bold">Khối 10</strong> ({grade10Classes.length} lớp), <strong className="text-blue-200 font-bold">Khối 11</strong> ({grade11Classes.length} lớp), <strong className="text-emerald-300 font-bold">Khối 12</strong> ({grade12Classes.length} lớp) • Năm học {school.academicYear}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => setBghTab('subject_teachers')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-extrabold text-xs shadow-lg transition-all active:scale-95 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-amber-300" />
              <span>Phân Công GV Bộ Môn</span>
            </button>
            <button
              onClick={() => setBghTab('teachers')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs shadow-lg transition-all active:scale-95 cursor-pointer"
            >
              <GraduationCap className="w-4 h-4" />
              <span>+ Thêm & Quản Lý GVCN</span>
            </button>
            <button
              onClick={() => handleOpenAdd(selectedGrade !== 'all' ? Number(selectedGrade) : 10)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs shadow-lg transition-all active:scale-95 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>+ Mở Lớp Học Mới</span>
            </button>
            <button
              onClick={handleTriggerCloudSync}
              disabled={isCloudSyncing}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-bold text-xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              title="Đồng bộ danh sách lớp, GVCN và học sinh lên máy chủ đám mây"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCloudSyncing ? 'animate-spin text-amber-300' : 'text-blue-300'}`} />
              <span>{isCloudSyncing ? 'Đang đồng bộ...' : 'Đồng Bộ Đa Thiết Bị'}</span>
            </button>
            <button
              onClick={() => setIsShareModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/30 text-emerald-200 font-bold text-xs transition-all active:scale-95 cursor-pointer"
              title="Chia sẻ & đồng bộ với điện thoại, laptop qua mã QR"
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-300" />
              <span>Liên Kết Di Động</span>
            </button>
            <button
              onClick={() => setBghTab('passwords')}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 font-bold text-xs transition-all active:scale-95 cursor-pointer"
            >
              <KeyRound className="w-4 h-4 text-amber-300" />
              <span>Cấp Mật Khẩu</span>
            </button>
            <button
              onClick={() => setBghTab('settings')}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white font-semibold text-xs transition-all active:scale-95 cursor-pointer"
            >
              <Sliders className="w-4 h-4 text-amber-300" />
              <span>Cấu Hình Trường</span>
            </button>
          </div>
        </div>

        {/* Sync Status Banner */}
        {cloudSyncMsg && (
          <div className="mt-3.5 p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-semibold flex items-center gap-2 animate-fadeIn">
            <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>{cloudSyncMsg}</span>
          </div>
        )}
      </div>

      {/* 4 Macro Key Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/80 shadow-sm space-y-1.5 hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 text-[11px] font-bold uppercase tracking-wider">
            <span>Tổng Số Lớp Học</span>
            <div className="p-1.5 bg-blue-50 text-blue-600 rounded-lg">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900">{totalClassesCount} Lớp</div>
          <div className="text-[11px] text-slate-500 font-medium">
            K10: <b className="text-amber-600">{grade10Classes.length}</b> | K11: <b className="text-blue-600">{grade11Classes.length}</b> | K12: <b className="text-emerald-600">{grade12Classes.length}</b>
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/80 shadow-sm space-y-1.5 hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 text-[11px] font-bold uppercase tracking-wider">
            <span>Tổng Sĩ Số Toàn Trường</span>
            <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-emerald-600">{totalStudentsAllSchool} HS</div>
          <div className="text-[11px] text-slate-500 font-medium">
            Bình quân {(totalStudentsAllSchool / (totalClassesCount || 1)).toFixed(0)} HS / lớp
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/80 shadow-sm space-y-1.5 hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 text-[11px] font-bold uppercase tracking-wider">
            <span>Chuyên Cần Bình Quân</span>
            <div className="p-1.5 bg-teal-50 text-teal-600 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-teal-600">{avgSchoolAttendance}%</div>
          <div className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> Đạt chuẩn toàn trường
          </div>
        </div>

        <div className="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200/80 shadow-sm space-y-1.5 hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 text-[11px] font-bold uppercase tracking-wider">
            <span>Lớp Cần Đôn Đốc Nề Nếp</span>
            <div className="p-1.5 bg-rose-50 text-rose-600 rounded-lg">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-rose-600">{warningClasses.length} Lớp</div>
          <div className="text-[11px] text-slate-500 font-medium truncate">
            {warningClasses.length > 0 ? warningClasses.map((c) => c.name).join(', ') : 'Tất cả đạt chuẩn tốt'}
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setBghTab('classes')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              bghTab === 'classes'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Quản Lý Lớp & Khối Học ({allClasses.length})</span>
          </button>

          <button
            onClick={() => setBghTab('teachers')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              bghTab === 'teachers'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>Đội Ngũ GVCN ({teachers.length})</span>
          </button>

          <button
            onClick={() => setBghTab('subject_teachers')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              bghTab === 'subject_teachers'
                ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
                : 'bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>GV Bộ Môn Từng Lớp</span>
          </button>

          <button
            onClick={() => setBghTab('analytics')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              bghTab === 'analytics'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Biểu Đồ & Thi Đua Toàn Trường</span>
          </button>

          <button
            onClick={() => setBghTab('passwords')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              bghTab === 'passwords'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>Cấp & Quản Lý Mật Khẩu</span>
          </button>

          <button
            onClick={() => setBghTab('settings')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
              bghTab === 'settings'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-600/20'
                : 'bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Sliders className="w-4 h-4" />
            <span>Cấu Hình Nhà Trường</span>
          </button>
        </div>

        <button
          onClick={resetClassesToDemo}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200 transition-all active:scale-95 cursor-pointer self-start sm:self-auto"
          title="Khôi phục danh sách các khối về mẫu chuẩn ban đầu"
        >
          <RefreshCw className="w-3.5 h-3.5 text-blue-600" />
          <span>Khôi phục dữ liệu lớp mẫu</span>
        </button>
      </div>

      {/* TAB 1: QUẢN LÝ LỚP & KHỐI HỌC (MAIN BGH WORKFLOW) */}
      {bghTab === 'classes' && (
        <div className="space-y-4">
          {/* Action Bar: Grade Filter & Search */}
          <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Grade Switcher Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200 shrink-0">
              <button
                onClick={() => setSelectedGrade('all')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                  selectedGrade === 'all'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                Tất cả các khối ({allClasses.length})
              </button>
              <button
                onClick={() => setSelectedGrade('10')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                  selectedGrade === '10'
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                Khối 10 ({grade10Classes.length})
              </button>
              <button
                onClick={() => setSelectedGrade('11')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                  selectedGrade === '11'
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                Khối 11 ({grade11Classes.length})
              </button>
              <button
                onClick={() => setSelectedGrade('12')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                  selectedGrade === '12'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                }`}
              >
                Khối 12 ({grade12Classes.length})
              </button>
              <button
                onClick={() => setSelectedGrade('non_competing')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 ${
                  selectedGrade === 'non_competing'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200'
                }`}
                title="Xem danh sách lớp không tham gia thi đua để quản lý hoặc xóa bỏ"
              >
                <AlertTriangle className="w-3 h-3 text-rose-500" />
                <span>Không thi đua ({nonCompetingClasses.length})</span>
              </button>
            </div>

            {/* Search Input & Add Class CTA */}
            <div className="flex items-center gap-2 w-full md:w-auto">
              <div className="relative flex-1 md:w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Tìm lớp, GVCN, phòng học, mã lớp..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs placeholder:text-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <button
                onClick={() => handleOpenAdd(selectedGrade !== 'all' ? Number(selectedGrade) : 10)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shrink-0 transition-all active:scale-95 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span className="hidden sm:inline">+ Thêm Lớp</span>
              </button>
            </div>
          </div>

          {/* Classes Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50/70 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <GraduationCap className="w-4 h-4 text-blue-600" />
                  <span>Danh Sách Lớp Học - {selectedGrade === 'all' ? 'Toàn Trường' : `Khối ${selectedGrade}`}</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Hiển thị <b>{filteredClasses.length}</b> lớp học trong hệ thống cơ sở dữ liệu
                </p>
              </div>
              <div className="text-[11px] text-slate-600 flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>Lớp đang chọn quản trị: <strong className="text-blue-700 font-bold">{classInfo.name}</strong></span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-100/80 text-slate-600 uppercase font-bold text-[11px] border-b border-slate-200">
                  <tr>
                    <th className="p-3.5 text-center">Khối</th>
                    <th className="p-3.5">Tên Lớp & Mã</th>
                    <th className="p-3.5">Giáo Viên Chủ Nhiệm</th>
                    <th className="p-3.5">Phòng Học</th>
                    <th className="p-3.5 text-center">Sĩ Số</th>
                    <th className="p-3.5 text-center">Điểm TB</th>
                    <th className="p-3.5 text-center">Chuyên Cần</th>
                    <th className="p-3.5">Xếp Loại Thi Đua</th>
                    <th className="p-3.5 text-center">Thao Tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredClasses.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="p-8 text-center text-slate-500">
                        Không tìm thấy lớp học nào phù hợp với điều kiện tìm kiếm.
                      </td>
                    </tr>
                  ) : (
                    filteredClasses.map((cls) => {
                      const isActiveClass = classInfo.id === cls.id || classInfo.name === cls.name;

                      return (
                        <tr
                          key={cls.id}
                          className={`hover:bg-slate-50/80 transition-colors ${
                            isActiveClass ? 'bg-blue-50/60 font-medium' : ''
                          }`}
                        >
                          <td className="p-3.5 text-center">
                            <span
                              className={`px-2.5 py-1 rounded-lg text-xs font-black inline-block ${
                                cls.grade === 10
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : cls.grade === 11
                                  ? 'bg-blue-100 text-blue-800 border border-blue-300'
                                  : 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              }`}
                            >
                              K{cls.grade}
                            </span>
                          </td>

                          <td className="p-3.5">
                            <div className="flex items-center gap-2">
                              <span className="font-extrabold text-slate-900 text-sm">{cls.name}</span>
                              {isActiveClass && (
                                <span className="px-2 py-0.5 rounded-md bg-blue-100 text-blue-700 text-[10px] font-bold border border-blue-200">
                                  Đang chọn
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 font-mono">
                              Mã: {cls.classCode || `${cls.schoolCode || '12'}${cls.name}`}
                            </div>
                          </td>

                          <td className="p-3.5">
                            <div className="font-bold text-slate-800">{cls.homeroomTeacher}</div>
                            {(cls.teacherPhone || cls.teacherEmail) && (
                              <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5">
                                {cls.teacherPhone && <span>📞 {cls.teacherPhone}</span>}
                              </div>
                            )}
                          </td>

                          <td className="p-3.5 text-slate-700 font-medium">
                            {cls.room || 'Chưa xếp phòng'}
                          </td>

                          <td className="p-3.5 text-center font-bold text-slate-800">
                            {cls.totalStudents || 0} HS
                          </td>

                          <td className="p-3.5 text-center font-bold text-amber-600">
                            {cls.avgScore ?? 180} đ
                          </td>

                          <td className="p-3.5 text-center font-bold text-teal-700">
                            {cls.attendanceRate ?? 95}%
                          </td>

                          <td className="p-3.5">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-block ${
                                cls.status === 'Xuất sắc'
                                  ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                  : cls.status === 'Tốt'
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                  : cls.status === 'Khá'
                                  ? 'bg-blue-100 text-blue-800 border border-blue-300'
                                  : cls.status === 'Không thi đua'
                                  ? 'bg-slate-100 text-slate-700 border border-slate-300 font-semibold'
                                  : 'bg-rose-100 text-rose-800 border border-rose-300'
                              }`}
                            >
                              {cls.status || 'Tốt'}
                            </span>
                          </td>

                          <td className="p-3.5 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {/* Switch Active Class Button */}
                              <button
                                onClick={() => selectClassForManagement(cls.id)}
                                className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                                  isActiveClass
                                    ? 'bg-blue-600 text-white border-blue-600 font-bold shadow-sm'
                                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300'
                                }`}
                                title="Chọn làm lớp đang quản trị chi tiết"
                              >
                                <Check className="w-3.5 h-3.5" />
                              </button>

                              {/* Edit Class Button */}
                              <button
                                onClick={() => handleOpenEdit(cls)}
                                className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 transition-all cursor-pointer"
                                title="Chỉnh sửa thông tin lớp & GVCN"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>

                              {/* Delete Class Button */}
                              {cls.name === '11A2' || cls.id === 'cls-11a2' ? (
                                <div
                                  className="p-1.5 rounded-lg bg-blue-50 text-blue-600 border border-blue-200 cursor-not-allowed"
                                  title="Lớp 11A2 (GVCN Võ Văn Triết) là lớp chủ nhiệm chuẩn mẫu cố định, được bảo vệ không thể xóa"
                                >
                                  <ShieldCheck className="w-3.5 h-3.5 text-blue-600" />
                                </div>
                              ) : (
                                <button
                                  onClick={() => {
                                    setSelectedClass(cls);
                                    setIsDeleteModalOpen(true);
                                  }}
                                  className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                                    cls.status === 'Không thi đua'
                                      ? 'bg-rose-100 hover:bg-rose-200 text-rose-800 border-rose-300 shadow-xs'
                                      : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200'
                                  }`}
                                  title={cls.status === 'Không thi đua' ? 'Xóa bỏ lớp không thi đua này khỏi hệ thống' : 'Xóa / Giải thể lớp học'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BIỂU ĐỒ & XẾP HẠNG THI ĐUA TOÀN TRƯỜNG */}
      {bghTab === 'analytics' && (
        <div className="space-y-5">
          {/* Chart Section */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-blue-600" />
                  <span>Biểu Đồ So Sánh Điểm Thi Đua Các Lớp Toàn Trường</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Phân tích thực tế theo điểm trung bình học sinh và tỷ lệ chuyên cần các khối
                </p>
              </div>

              <div className="flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  onClick={() => setSelectedGrade('all')}
                  className={`px-3 py-1 rounded-lg font-semibold transition-all text-xs cursor-pointer ${
                    selectedGrade === 'all' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Toàn Trường
                </button>
                <button
                  onClick={() => setSelectedGrade('10')}
                  className={`px-3 py-1 rounded-lg font-semibold transition-all text-xs cursor-pointer ${
                    selectedGrade === '10' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Khối 10
                </button>
                <button
                  onClick={() => setSelectedGrade('11')}
                  className={`px-3 py-1 rounded-lg font-semibold transition-all text-xs cursor-pointer ${
                    selectedGrade === '11' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Khối 11
                </button>
                <button
                  onClick={() => setSelectedGrade('12')}
                  className={`px-3 py-1 rounded-lg font-semibold transition-all text-xs cursor-pointer ${
                    selectedGrade === '12' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Khối 12
                </button>
              </div>
            </div>

            <div className="h-64 sm:h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748B" fontSize={12} tickLine={false} />
                  <YAxis stroke="#64748B" fontSize={12} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '12px',
                      borderColor: '#E2E8F0',
                      color: '#0F172A',
                      boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px', paddingTop: '8px' }} />
                  <Bar dataKey="Điểm TB Lớp" fill="#F59E0B" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Chuyên cần (%)" fill="#10B981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* School Class Leaderboard Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-bold text-slate-900 text-sm">Bảng Xếp Hạng Thi Đua Các Lớp Toàn Trường</h3>
              <span className="text-xs text-slate-500">Được cập nhật tự động từ kết quả các khối</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-100 text-slate-600 uppercase font-bold text-[11px] border-b border-slate-200">
                  <tr>
                    <th className="p-3.5 text-center">Hạng</th>
                    <th className="p-3.5">Khối</th>
                    <th className="p-3.5">Lớp</th>
                    <th className="p-3.5">Giáo Viên Chủ Nhiệm</th>
                    <th className="p-3.5 text-center">Sĩ Số</th>
                    <th className="p-3.5 text-center">Điểm TB / HS</th>
                    <th className="p-3.5 text-center">Chuyên Cần</th>
                    <th className="p-3.5">Xếp Loại Thi Đua</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredClasses
                    .slice()
                    .sort((a, b) => (b.avgScore ?? 0) - (a.avgScore ?? 0))
                    .map((c, index) => (
                      <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3.5 text-center font-bold">
                          {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : `#${index + 1}`}
                        </td>
                        <td className="p-3.5 font-bold text-blue-700">Khối {c.grade}</td>
                        <td className="p-3.5 font-extrabold text-slate-900 text-sm">{c.name}</td>
                        <td className="p-3.5 text-slate-700 font-medium">{c.homeroomTeacher}</td>
                        <td className="p-3.5 text-center text-slate-600">{c.totalStudents} HS</td>
                        <td className="p-3.5 text-center font-bold text-amber-600">{c.avgScore ?? 180} đ</td>
                        <td className="p-3.5 text-center font-bold text-emerald-600">{c.attendanceRate ?? 95}%</td>
                        <td className="p-3.5">
                          <span
                            className={`px-3 py-1 rounded-full text-[10px] font-bold ${
                              c.status === 'Xuất sắc'
                                ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                : c.status === 'Tốt'
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : c.status === 'Khá'
                                ? 'bg-blue-100 text-blue-800 border border-blue-300'
                                : 'bg-rose-100 text-rose-800 border border-rose-300'
                            }`}
                          >
                            {c.status || 'Tốt'}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: QUẢN LÝ ĐỘI NGŨ GIÁO VIÊN CHỦ NHIỆM (GVCN) */}
      {bghTab === 'teachers' && (
        <TeacherManagementPanel onSelectClass={(clsId) => selectClassForManagement(clsId)} />
      )}

      {/* TAB: QUẢN LÝ DANH SÁCH GIÁO VIÊN BỘ MÔN TỪNG LỚP */}
      {bghTab === 'subject_teachers' && (
        <ClassSubjectTeacherPanel />
      )}

      {/* TAB 3: CẤU HÌNH NHÀ TRƯỜNG & NIÊN KHÓA */}
      {bghTab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Left: School Profile Form */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-200">
              <div className="w-10 h-10 rounded-xl bg-blue-100 border border-blue-200 text-blue-700 flex items-center justify-center">
                <SchoolIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Thông Tin Hồ Sơ Trường & Niên Khóa</h3>
                <p className="text-xs text-slate-500">Thiết lập cấu hình dùng chung cho toàn bộ các khối lớp</p>
              </div>
            </div>

            <form onSubmit={handleSaveSchool} className="space-y-4">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Tên Trường Học</label>
                <input
                  type="text"
                  required
                  value={schoolFormData.name}
                  onChange={(e) => setSchoolFormData({ ...schoolFormData, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Mã Trường (School Code Prefix)</label>
                  <input
                    type="text"
                    required
                    value={schoolFormData.code}
                    onChange={(e) => setSchoolFormData({ ...schoolFormData, code: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs font-mono focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Dùng làm tiền tố mã lớp (ví dụ: 12 cho 1211A2)</p>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Năm Học Hiện Tại</label>
                  <input
                    type="text"
                    required
                    value={schoolFormData.academicYear}
                    onChange={(e) => setSchoolFormData({ ...schoolFormData, academicYear: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-blue-700 font-bold text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">Năm học chuẩn: 2026 - 2027</p>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Địa Chỉ Trường</label>
                <input
                  type="text"
                  required
                  value={schoolFormData.address}
                  onChange={(e) => setSchoolFormData({ ...schoolFormData, address: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between pt-3">
                {isSchoolSaved ? (
                  <span className="text-emerald-700 font-bold text-xs flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" /> Đã lưu thông tin trường học thành công!
                  </span>
                ) : (
                  <span></span>
                )}

                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  Lưu Cấu Hình Trường
                </button>
              </div>
            </form>
          </div>

          {/* Right: Quick School Status & Audit Log */}
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Quyền Hạn BGH Toàn Trường</span>
              </h4>
              <ul className="space-y-2 text-slate-700 text-xs">
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <span>Toàn quyền thêm, sửa, xóa, phân bổ các lớp Khối 10, Khối 11, Khối 12.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <span>Chỉ định Giáo viên chủ nhiệm (GVCN) và phòng học tương ứng.</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <span>Xem báo cáo thi đua, nề nếp thời gian thực của từng khối và toàn trường.</span>
                </li>
              </ul>
            </div>

            {/* Audit Log Box */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
              <h4 className="font-bold text-slate-900 text-sm flex items-center justify-between">
                <span>Nhật Ký Quản Trị Hệ Thống</span>
                <span className="text-[10px] text-slate-500 font-normal">{auditLogs.length} sự kiện</span>
              </h4>
              <div className="max-h-48 overflow-y-auto space-y-2 pr-1">
                {auditLogs.slice(0, 6).map((log) => (
                  <div key={log.id} className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px] space-y-0.5">
                    <div className="flex items-center justify-between text-blue-700 font-bold">
                      <span>{log.action}</span>
                      <span className="text-[10px] text-slate-500 font-mono">{log.timestamp.split(' ')[0]}</span>
                    </div>
                    <p className="text-slate-700">{log.details}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: CẤP & QUẢN LÝ MẬT KHẨU TOÀN TRƯỜNG */}
      {bghTab === 'passwords' && (
        <div className="space-y-4">
          <AccountPasswordManager />
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: THÊM LỚP HỌC MỚI (ADD CLASS MODAL) */}
      {/* ========================================================================= */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <PlusCircle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">Thêm Lớp Học Mới</h3>
                  <p className="text-xs text-slate-500">Mở lớp học mới cho Khối 10, 11 hoặc 12</p>
                </div>
              </div>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Khối Học *</label>
                  <select
                    value={formData.grade}
                    onChange={(e) => {
                      const newGrade = Number(e.target.value);
                      handleGradeOrNameChange(newGrade, formData.name);
                    }}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  >
                    <option value={10}>Khối 10</option>
                    <option value={11}>Khối 11</option>
                    <option value={12}>Khối 12</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Tên Lớp (ví dụ: 10A5) *</label>
                  <input
                    type="text"
                    required
                    placeholder="VD: 10A5, 11A5..."
                    value={formData.name}
                    onChange={(e) => handleGradeOrNameChange(formData.grade, e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Mã Định Danh Lớp</label>
                  <input
                    type="text"
                    required
                    value={formData.classCode}
                    onChange={(e) => setFormData({ ...formData, classCode: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-blue-700 font-mono font-bold text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Phòng Học</label>
                  <input
                    type="text"
                    placeholder="VD: Phòng A105 (Tầng 1)"
                    value={formData.room}
                    onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Giáo Viên Chủ Nhiệm (GVCN) *</label>
                  <input
                    type="text"
                    required
                    placeholder="Họ và tên thầy/cô chủ nhiệm"
                    value={formData.homeroomTeacher}
                    onChange={(e) => setFormData({ ...formData, homeroomTeacher: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Số Điện Thoại GVCN</label>
                  <input
                    type="text"
                    placeholder="VD: 0918.xxx.xxx"
                    value={formData.teacherPhone}
                    onChange={(e) => setFormData({ ...formData, teacherPhone: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Sĩ Số Học Sinh</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={formData.totalStudents}
                    onChange={(e) => setFormData({ ...formData, totalStudents: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Điểm TB Ban Đầu</label>
                  <input
                    type="number"
                    value={formData.avgScore}
                    onChange={(e) => setFormData({ ...formData, avgScore: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-amber-600 font-bold text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Xếp Loại</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  >
                    <option value="Xuất sắc">Xuất sắc</option>
                    <option value="Tốt">Tốt</option>
                    <option value="Khá">Khá</option>
                    <option value="Cần cố gắng">Cần cố gắng</option>
                    <option value="Cảnh báo nề nếp">Cảnh báo nề nếp</option>
                    <option value="Không thi đua">Không thi đua (Miễn tham gia thi đua)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Ghi Chú Quản Trị</label>
                <textarea
                  rows={2}
                  placeholder="Ghi chú về đặc điểm lớp, phong trào, định hướng..."
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  Tạo Lớp Học
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: CHỈNH SỬA LỚP HỌC (EDIT CLASS MODAL) */}
      {/* ========================================================================= */}
      {isEditModalOpen && selectedClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-xl rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">
                    Chỉnh Sửa Lớp {selectedClass.name}
                  </h3>
                  <p className="text-xs text-slate-500">Cập nhật thông tin GVCN, phòng học, sĩ số</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setIsEditModalOpen(false);
                  setSelectedClass(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Khối Học</label>
                  <select
                    value={formData.grade}
                    onChange={(e) => setFormData({ ...formData, grade: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  >
                    <option value={10}>Khối 10</option>
                    <option value={11}>Khối 11</option>
                    <option value={12}>Khối 12</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Tên Lớp *</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Giáo Viên Chủ Nhiệm (GVCN) *</label>
                  <input
                    type="text"
                    required
                    value={formData.homeroomTeacher}
                    onChange={(e) => setFormData({ ...formData, homeroomTeacher: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Số Điện Thoại GVCN</label>
                  <input
                    type="text"
                    value={formData.teacherPhone}
                    onChange={(e) => setFormData({ ...formData, teacherPhone: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Phòng Học</label>
                  <input
                    type="text"
                    value={formData.room}
                    onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Sĩ Số Học Sinh</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={formData.totalStudents}
                    onChange={(e) => setFormData({ ...formData, totalStudents: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Điểm TB / HS</label>
                  <input
                    type="number"
                    value={formData.avgScore}
                    onChange={(e) => setFormData({ ...formData, avgScore: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-amber-600 font-bold text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Chuyên Cần (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    value={formData.attendanceRate}
                    onChange={(e) => setFormData({ ...formData, attendanceRate: Number(e.target.value) })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-teal-700 font-bold text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Xếp Loại</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                  >
                    <option value="Xuất sắc">Xuất sắc</option>
                    <option value="Tốt">Tốt</option>
                    <option value="Khá">Khá</option>
                    <option value="Cần cố gắng">Cần cố gắng</option>
                    <option value="Cảnh báo nề nếp">Cảnh báo nề nếp</option>
                    <option value="Không thi đua">Không thi đua (Miễn tham gia thi đua)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Ghi Chú Quản Trị</label>
                <textarea
                  rows={2}
                  value={formData.note}
                  onChange={(e) => setFormData({ ...formData, note: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => {
                    setIsEditModalOpen(false);
                    setSelectedClass(null);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  Lưu Cập Nhật
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: XÁC NHẬN XÓA LỚP HỌC (DELETE CLASS MODAL) */}
      {/* ========================================================================= */}
      {isDeleteModalOpen && selectedClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl bg-white border border-rose-200 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                selectedClass.name === '11A2' || selectedClass.id === 'cls-11a2'
                  ? 'bg-blue-100 text-blue-600'
                  : 'bg-rose-100 text-rose-600'
              }`}>
                {selectedClass.name === '11A2' || selectedClass.id === 'cls-11a2' ? (
                  <ShieldCheck className="w-6 h-6" />
                ) : (
                  <AlertTriangle className="w-6 h-6" />
                )}
              </div>
              <div>
                <h3 className="font-extrabold text-slate-900 text-base">
                  {selectedClass.name === '11A2' || selectedClass.id === 'cls-11a2'
                    ? 'Lớp Chủ Nhiệm Được Bảo Vệ'
                    : selectedClass.status === 'Không thi đua'
                    ? 'Xóa Bỏ Lớp Không Thi Đua'
                    : 'Xác Nhận Xóa / Giải Thể Lớp'}
                </h3>
                <p className="text-xs text-slate-500">
                  {selectedClass.name === '11A2' || selectedClass.id === 'cls-11a2'
                    ? 'Lớp mẫu cố định của Thầy Võ Văn Triết'
                    : 'Gỡ bỏ lớp học khỏi danh sách thi đua toàn trường'}
                </p>
              </div>
            </div>

            {selectedClass.name === '11A2' || selectedClass.id === 'cls-11a2' ? (
              <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 text-xs space-y-2 text-slate-800">
                <p className="font-semibold text-blue-900">
                  Lớp <strong className="text-blue-700 text-sm">11A2</strong> là lớp chủ nhiệm chính thức của <strong>Thầy Võ Văn Triết</strong> (Năm học {school.academicYear || '2026 - 2027'}).
                </p>
                <p className="text-blue-700 text-[11px]">
                  Theo nguyên tắc bảo toàn hệ thống của nhà trường, lớp này được bảo vệ cố định và không thể xóa bỏ.
                </p>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs space-y-2">
                <p className="text-slate-800">
                  Bạn có chắc chắn muốn xóa lớp <strong className="text-rose-700 text-sm">{selectedClass.name}</strong> (Khối {selectedClass.grade})?
                </p>
                <p className="text-slate-600 text-[11px]">
                  GVCN: <strong>{selectedClass.homeroomTeacher || 'Chưa gán'}</strong> • Sĩ số: {selectedClass.totalStudents || 0} HS • Trạng thái: <strong className="text-slate-800">{selectedClass.status || 'Khá'}</strong>
                </p>
                {selectedClass.status === 'Không thi đua' && (
                  <p className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-medium">
                    ⚠️ Lớp học này đang ở trạng thái <b>Không thi đua</b>. Xác nhận xóa sẽ gỡ bỏ hoàn toàn lớp khỏi hệ thống dữ liệu và máy chủ đám mây.
                  </p>
                )}
                <p className="text-slate-500 text-[11px] italic">
                  Dữ liệu phân công và danh sách thi đua của lớp sẽ được xóa vĩnh viễn trên máy chủ.
                </p>
              </div>
            )}

            {deleteError && (
              <div className="p-3 rounded-xl bg-rose-100 border border-rose-300 text-rose-800 text-xs font-semibold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600" />
                <span>{deleteError}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeletingClass}
                onClick={() => {
                  if (isDeletingClass) return;
                  setIsDeleteModalOpen(false);
                  setSelectedClass(null);
                  setDeleteError(null);
                }}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {selectedClass.name === '11A2' || selectedClass.id === 'cls-11a2' ? 'Đóng' : 'Hủy Bỏ'}
              </button>
              {!(selectedClass.name === '11A2' || selectedClass.id === 'cls-11a2') && (
                <button
                  type="button"
                  disabled={isDeletingClass}
                  onClick={handleDeleteConfirm}
                  className={`px-5 py-2.5 rounded-xl font-bold text-xs shadow-md transition-all active:scale-95 flex items-center gap-2 cursor-pointer ${
                    isDeletingClass
                      ? 'bg-rose-400 text-white cursor-not-allowed'
                      : 'bg-rose-600 hover:bg-rose-700 text-white'
                  }`}
                >
                  <Trash2 className={`w-3.5 h-3.5 ${isDeletingClass ? 'animate-spin' : ''}`} />
                  <span>
                    {isDeletingClass
                      ? 'Đang Xóa Trên Máy Chủ...'
                      : selectedClass.status === 'Không thi đua'
                      ? 'Xác Nhận Xóa Bỏ Lớp Không Thi Đua'
                      : 'Xác Nhận Xóa Bỏ Lớp'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
