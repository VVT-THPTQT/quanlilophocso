import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { Student } from '../../types';
import { ExportService } from '../../services/exportService';
import { StudentFormModal } from './StudentFormModal';
import { StudentDetailModal } from './StudentDetailModal';
import { ExcelImportModal } from './ExcelImportModal';
import {
  Users,
  UserPlus,
  FileSpreadsheet,
  Download,
  Search,
  Filter,
  Phone,
  Mail,
  Edit2,
  Trash2,
  Eye,
  Trophy,
  LayoutGrid,
  List,
  KeyRound,
  Share2,
  Sparkles,
  ShieldCheck,
  Award,
  CheckSquare,
  Square,
  AlertTriangle,
  CheckCircle2,
  X,
  RotateCcw,
} from 'lucide-react';

export const StudentManager: React.FC = () => {
  const {
    students,
    classInfo,
    allClasses,
    school,
    setActiveTab,
    addStudent,
    bulkAddStudents,
    updateStudent,
    deleteStudent,
    deleteStudents,
    deduplicateClassStudents,
    restoreDefaultRoster,
    setIsShareModalOpen,
    officerAppointments,
    setIsOfficerAppointmentModalOpen,
  } = useApp();

  // Search and Filter states
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [selectedGender, setSelectedGender] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [officerFilter, setOfficerFilter] = useState<'all' | 'officers_only'>('all');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');
  const [deduplicateNotice, setDeduplicateNotice] = useState<string | null>(null);

  // Multi-select state for batch deletion
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState(false);

  // Lọc trùng học sinh trong lớp (chỉ lưu 1 học sinh duy nhất)
  const handleDeduplicateStudents = () => {
    const beforeCount = students.length;
    const cleaned = deduplicateClassStudents(classInfo.id);
    const afterCount = cleaned.length;
    const diff = beforeCount - afterCount;
    if (diff > 0) {
      setDeduplicateNotice(`Đã tự động lọc và loại bỏ ${diff} học sinh trùng lặp trong lớp ${classInfo.name}! Sĩ số lớp hiện tại: ${afterCount} học sinh duy nhất.`);
    } else {
      setDeduplicateNotice(`Lớp ${classInfo.name} hoàn toàn chuẩn xác, không có học sinh nào bị trùng lặp (${afterCount} học sinh).`);
    }
    setTimeout(() => {
      setDeduplicateNotice(null);
    }, 6000);
  };

  // Modal states
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [toastMessage, setToastMessage] = useState<string>('');

  const classAppointments = officerAppointments.filter(
    (a) => a.classId === classInfo.id || (!a.classId && classInfo.id === 'cls-11a2')
  );

  // Filtered students
  const filteredStudents = students.filter((s) => {
    const matchSearch =
      s.fullName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.studentCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.phoneNumber.includes(searchTerm) ||
      s.address.toLowerCase().includes(searchTerm.toLowerCase());

    const matchGroup = selectedGroup === 'all' || s.group === selectedGroup;
    const matchGender = selectedGender === 'all' || s.gender === selectedGender;
    const matchStatus = selectedStatus === 'all' || s.status === selectedStatus;

    const isOfficer = classAppointments.some((a) => a.studentId === s.id) || !!s.officerRole;
    const matchOfficer = officerFilter === 'all' || (officerFilter === 'officers_only' && isOfficer);

    return matchSearch && matchGroup && matchGender && matchStatus && matchOfficer;
  });

  // Multi-selection helpers
  const isStudentSelected = (id: string) => selectedStudentIds.includes(id);

  const toggleSelectStudent = (id: string) => {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const isAllFilteredSelected =
    filteredStudents.length > 0 &&
    filteredStudents.every((s) => selectedStudentIds.includes(s.id));

  const isSomeFilteredSelected =
    filteredStudents.some((s) => selectedStudentIds.includes(s.id)) && !isAllFilteredSelected;

  const handleToggleSelectAllFiltered = () => {
    if (isAllFilteredSelected) {
      const filteredIdSet = new Set(filteredStudents.map((s) => s.id));
      setSelectedStudentIds((prev) => prev.filter((id) => !filteredIdSet.has(id)));
    } else {
      const newSet = new Set([...selectedStudentIds, ...filteredStudents.map((s) => s.id)]);
      setSelectedStudentIds(Array.from(newSet));
    }
  };

  const handleClearSelection = () => {
    setSelectedStudentIds([]);
  };

  const selectedStudentsList = students.filter((s) => selectedStudentIds.includes(s.id));

  const handleConfirmBatchDelete = () => {
    if (selectedStudentIds.length === 0) return;
    const count = selectedStudentIds.length;
    const idsToDelete = [...selectedStudentIds];
    deleteStudents(idsToDelete);
    setSelectedStudentIds([]);
    setIsBatchDeleteModalOpen(false);
    const remainingCount = Math.max(0, students.length - count);
    setToastMessage(
      `Đã xóa thành công ${count} học sinh khỏi danh sách lớp! Sĩ số lớp hiện tại là ${remainingCount} học sinh.`
    );
    setTimeout(() => setToastMessage(''), 5000);
  };

  const handleDelete = (student: Student) => {
    setStudentToDelete(student);
  };

  const handleConfirmDelete = () => {
    if (!studentToDelete) return;
    const name = studentToDelete.fullName;
    deleteStudent(studentToDelete.id);
    setStudentToDelete(null);
    setToastMessage(`Đã xóa thành công học sinh ${name} khỏi danh sách lớp!`);
    setTimeout(() => setToastMessage(''), 4000);
  };

  const handleExportExcel = () => {
    ExportService.exportStudentsToExcel(students, classInfo, school);
  };

  const handleBulkImport = (
    newStudentsList: Omit<Student, 'id' | 'totalScore' | 'weeklyScore' | 'monthlyScore'>[],
    passwordOption?: {
      type: 'custom' | 'studentCode' | 'dob' | 'random' | 'default';
      customPassword?: string;
    },
    mode: 'replace' | 'append' = 'replace'
  ) => {
    const created = bulkAddStudents(newStudentsList, passwordOption, mode);
    const targetClassId = newStudentsList[0]?.classId || classInfo.id;
    const targetClass = allClasses.find((c) => c.id === targetClassId) || classInfo;
    setToastMessage(
      mode === 'replace'
        ? `Đã thay thế và lưu thành công ${created.length} học sinh vào lớp ${targetClass.name} (Đã đồng bộ lên máy chủ)!`
        : `Đã nhập bổ sung và lưu thành công ${created.length} học sinh vào lớp ${targetClass.name} (Đã đồng bộ lên máy chủ)!`
    );
    setTimeout(() => setToastMessage(''), 6000);
  };

  return (
    <div className="space-y-5 pb-12 text-slate-800">
      {/* Toast alert */}
      {toastMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 font-bold text-xs flex items-center justify-between shadow-md animate-fade-in">
          <span>✅ {toastMessage}</span>
          <button onClick={() => setToastMessage('')} className="p-1 text-emerald-700 hover:text-emerald-950">✕</button>
        </div>
      )}

      {/* Header and Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
            <span className="w-1.5 h-6 bg-blue-600 rounded-full"></span>
            <span>Hồ Sơ Học Sinh Lớp {classInfo.name}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Sĩ số: <strong className="text-slate-900 font-bold">{students.length} học sinh</strong> ({filteredStudents.length} đang hiển thị)
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setIsOfficerAppointmentModalOpen(true)}
            className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md shadow-purple-600/25 flex items-center gap-2 text-white transition-all active:scale-95 cursor-pointer ring-2 ring-purple-300"
            title="Bổ nhiệm Ban Cán bộ lớp & Phân quyền truy cập mục Cán bộ báo cáo"
          >
            <ShieldCheck className="w-4 h-4 text-amber-300" />
            <span>Bổ Nhiệm Cán Bộ Lớp</span>
            <span className="ml-1 px-2 py-0.5 rounded-full bg-white/25 text-[11px] font-black">
              {classAppointments.length}
            </span>
          </button>

          <button
            onClick={() => setIsShareModalOpen(true)}
            className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md shadow-emerald-600/20 flex items-center gap-2 text-white transition-all active:scale-95 cursor-pointer"
            title="Chia sẻ link và đồng bộ danh sách học sinh mới nhất"
          >
            <Share2 className="w-4 h-4" />
            <span>Chia Sẻ & Đồng Bộ Cho HS</span>
          </button>

          <button
            onClick={() => {
              setEditingStudent(null);
              setIsFormOpen(true);
            }}
            className="bg-blue-600 hover:bg-blue-700 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md shadow-blue-600/20 flex items-center gap-2 text-white transition-all active:scale-95 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>+ Thêm Học Sinh</span>
          </button>

          <button
            onClick={() => setActiveTab('passwords')}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-900 text-xs sm:text-sm font-bold transition-all active:scale-95 cursor-pointer"
            title="Quản lý và cấp mật khẩu đăng nhập cho tất cả học sinh trong lớp"
          >
            <KeyRound className="w-4 h-4 text-amber-600" />
            <span>Cấp Mật Khẩu Lớp</span>
          </button>

          <button
            onClick={handleDeduplicateStudents}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-teal-50 border border-teal-300 hover:bg-teal-100 text-teal-900 text-xs sm:text-sm font-bold transition-all active:scale-95 cursor-pointer shadow-2xs"
            title="Tự động kiểm tra và lọc những học sinh trùng lặp trong lớp, chỉ giữ lại 1 học sinh duy nhất"
          >
            <Sparkles className="w-4 h-4 text-teal-600" />
            <span>Lọc Trùng Học Sinh</span>
          </button>

          {classInfo.id === 'cls-11a2' && (
            <button
              onClick={() => {
                restoreDefaultRoster('cls-11a2');
                setToastMessage('Đã khôi phục thành công danh sách 42 học sinh chính thức Lớp 11A2!');
              }}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-300 hover:bg-blue-100 text-blue-900 text-xs sm:text-sm font-bold transition-all active:scale-95 cursor-pointer shadow-2xs"
              title="Khôi phục đầy đủ 42 học sinh chính thức ban đầu của Lớp 11A2 (GVCN Võ Văn Triết)"
            >
              <RotateCcw className="w-4 h-4 text-blue-600" />
              <span>Khôi Phục 42 HS</span>
            </button>
          )}

          <button
            onClick={() => setIsImportOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition-all active:scale-95 cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            <span>Import Excel</span>
          </button>

          <button
            onClick={handleExportExcel}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs sm:text-sm font-semibold transition-all active:scale-95 cursor-pointer"
          >
            <Download className="w-4 h-4 text-blue-600" />
            <span>Xuất Excel</span>
          </button>

          {selectedStudentIds.length > 0 && (
            <button
              onClick={() => setIsBatchDeleteModalOpen(true)}
              className="bg-rose-600 hover:bg-rose-700 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm shadow-md shadow-rose-600/30 flex items-center gap-2 text-white transition-all active:scale-95 cursor-pointer ring-2 ring-rose-300 animate-pulse"
              title="Xóa đồng loạt các học sinh đã tích chọn"
            >
              <Trash2 className="w-4 h-4" />
              <span>Xóa {selectedStudentIds.length} HS Đã Chọn</span>
            </button>
          )}
        </div>
      </div>

      {/* Thông báo kết quả lọc trùng học sinh */}
      {deduplicateNotice && (
        <div className="p-4 rounded-2xl bg-teal-50 border-2 border-teal-300 text-teal-900 flex items-center justify-between gap-3 shadow-md animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-teal-100 border border-teal-200 text-teal-700 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-teal-600" />
            </div>
            <div>
              <p className="text-xs font-bold text-teal-800 uppercase tracking-wider">Cấu Hình Lọc Trùng Học Sinh</p>
              <p className="text-sm font-semibold text-teal-950 mt-0.5">{deduplicateNotice}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setDeduplicateNotice(null)}
            className="p-1.5 hover:bg-teal-200/60 rounded-xl text-teal-800 cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Batch Actions Alert Banner when students are selected */}
      {selectedStudentIds.length > 0 && (
        <div className="p-4 rounded-2xl bg-rose-50 border-2 border-rose-300 text-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-md animate-fade-in">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-100 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-extrabold text-slate-900 text-sm">
                  Đã tích chọn: <span className="text-rose-700 text-base font-black">{selectedStudentIds.length}</span> / {students.length} học sinh
                </span>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-200 text-rose-900">
                  Dư {selectedStudentIds.length} HS so với sĩ số thực
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Đang chọn xóa học sinh dư thừa, trùng lặp hoặc đã chuyển lớp để khớp với sĩ số thực của lớp {classInfo.name}.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              onClick={handleToggleSelectAllFiltered}
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold transition-all cursor-pointer shadow-xs"
            >
              {isAllFilteredSelected ? 'Bỏ chọn đang lọc' : `Chọn tất cả (${filteredStudents.length})`}
            </button>

            <button
              type="button"
              onClick={handleClearSelection}
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold transition-all cursor-pointer shadow-xs"
            >
              Hủy chọn
            </button>

            <button
              type="button"
              onClick={() => setIsBatchDeleteModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-black shadow-md shadow-rose-600/30 flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>XÓA {selectedStudentIds.length} HỌC SINH ĐÃ CHỌN</span>
            </button>
          </div>
        </div>
      )}

      {/* Search and Filters Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Search Box */}
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 absolute left-3.5 top-3.5 text-slate-400" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm kiếm theo tên, mã HS, SĐT, địa chỉ..."
              className="w-full pl-9 pr-4 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-900 placeholder-slate-400 text-xs font-medium outline-none transition-all"
            />
          </div>

          {/* Group Filter */}
          <div>
            <select
              value={selectedGroup}
              onChange={(e) => setSelectedGroup(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-800 text-xs font-medium outline-none"
            >
              <option value="all">Tất cả các Tổ (1 - 4)</option>
              <option value="Tổ 1">Tổ 1</option>
              <option value="Tổ 2">Tổ 2</option>
              <option value="Tổ 3">Tổ 3</option>
              <option value="Tổ 4">Tổ 4</option>
            </select>
          </div>

          {/* Gender Filter */}
          <div>
            <select
              value={selectedGender}
              onChange={(e) => setSelectedGender(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-800 text-xs font-medium outline-none"
            >
              <option value="all">Tất cả Giới tính</option>
              <option value="Nam">Nam</option>
              <option value="Nữ">Nữ</option>
            </select>
          </div>

          {/* View Mode & Status & Select Toggle */}
          <div className="flex items-center gap-2">
            <select
              value={officerFilter}
              onChange={(e) => setOfficerFilter(e.target.value as any)}
              className="w-full px-3 py-2.5 rounded-xl bg-purple-50 border border-purple-200 focus:border-purple-500 focus:bg-white text-purple-900 text-xs font-bold outline-none"
            >
              <option value="all">Ban cán bộ: Tất cả</option>
              <option value="officers_only">⭐ Chỉ Ban Cán Bộ Lớp ({classAppointments.length})</option>
            </select>

            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200 focus:border-blue-500 focus:bg-white text-slate-800 text-xs font-medium outline-none"
            >
              <option value="all">Trạng thái: Tất cả</option>
              <option value="Đang học">Đang học</option>
              <option value="Nghỉ học">Nghỉ học</option>
              <option value="Chuyển trường">Chuyển trường</option>
            </select>

            <button
              type="button"
              onClick={handleToggleSelectAllFiltered}
              className={`p-2.5 rounded-xl border text-xs font-bold transition-all flex items-center justify-center shrink-0 cursor-pointer ${
                isAllFilteredSelected
                  ? 'bg-rose-50 border-rose-300 text-rose-700'
                  : 'bg-slate-50 border-slate-200 hover:bg-slate-100 text-slate-700'
              }`}
              title={isAllFilteredSelected ? 'Bỏ tích tất cả' : 'Tích chọn tất cả'}
            >
              <CheckSquare className="w-4 h-4 text-rose-600" />
            </button>

            <div className="flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200 shrink-0">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'grid' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Dạng lưới"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                  viewMode === 'table' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Dạng bảng"
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Empty State when class has 0 students */}
      {students.length === 0 && (
        <div className="bg-gradient-to-br from-amber-50 to-orange-50 border-2 border-dashed border-amber-300 rounded-3xl p-8 text-center space-y-4 shadow-sm my-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center mx-auto shadow-inner">
            <Users className="w-7 h-7" />
          </div>
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-base sm:text-lg font-black text-amber-950">
              Chưa Có Học Sinh Trong Lớp {classInfo.name}
            </h3>
            <p className="text-xs sm:text-sm text-amber-800">
              Danh sách học sinh của lớp hiện đang trống. Thầy/Cô có thể bấm vào nút dưới đây để khôi phục ngay 42 học sinh chính thức ban đầu của lớp 11A2 hoặc nhập từ file Excel.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {classInfo.id === 'cls-11a2' && (
              <button
                onClick={() => {
                  restoreDefaultRoster('cls-11a2');
                  setToastMessage('Đã khôi phục thành công danh sách 42 học sinh chính thức Lớp 11A2!');
                }}
                className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-600/25 flex items-center gap-2 cursor-pointer transition-all active:scale-95"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Khôi phục 42 học sinh Lớp 11A2</span>
              </button>
            )}
            <button
              onClick={() => setIsImportOpen(true)}
              className="px-4 py-2.5 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-bold shadow-xs flex items-center gap-2 cursor-pointer transition-all active:scale-95"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span>Import từ File Excel</span>
            </button>
          </div>
        </div>
      )}

      {/* No matching filter results */}
      {students.length > 0 && filteredStudents.length === 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 my-4">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Search className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-slate-700">
            Không tìm thấy học sinh nào phù hợp với điều kiện tìm kiếm.
          </p>
          <button
            onClick={() => {
              setSearchTerm('');
              setSelectedGroup('all');
              setSelectedGender('all');
              setSelectedStatus('all');
              setOfficerFilter('all');
            }}
            className="px-4 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
          >
            Xóa bộ lọc
          </button>
        </div>
      )}

      {/* Grid Mode View */}
      {viewMode === 'grid' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredStudents.map((st) => {
            const isSelected = isStudentSelected(st.id);
            return (
              <div
                key={st.id}
                className={`bg-white rounded-2xl border p-5 shadow-xs flex flex-col justify-between transition-all space-y-3.5 group relative ${
                  isSelected
                    ? 'border-rose-400 ring-2 ring-rose-200 bg-rose-50/20 shadow-sm'
                    : 'border-slate-200 hover:border-blue-300 hover:shadow-md'
                }`}
              >
                {/* Selection Checkbox & Code Bar */}
                <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                  <label
                    className="flex items-center gap-2 cursor-pointer select-none"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      aria-label={`Chọn học sinh ${st.fullName}`}
                      checked={isSelected}
                      onChange={() => toggleSelectStudent(st.id)}
                      className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 cursor-pointer accent-rose-600"
                    />
                    <span
                      className={`text-[11px] font-bold ${
                        isSelected ? 'text-rose-700 font-extrabold' : 'text-slate-500 group-hover:text-slate-700'
                      }`}
                    >
                      {isSelected ? 'Đã tích chọn' : 'Tích chọn'}
                    </span>
                  </label>

                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-bold font-mono px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                      {st.studentCode}
                    </span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200">
                      {st.group}
                    </span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <img
                    src={st.avatar}
                    alt={st.fullName}
                    className="w-12 h-12 rounded-2xl object-cover ring-2 ring-blue-100 shrink-0 cursor-pointer"
                    onClick={() => {
                      setViewingStudent(st);
                      setIsDetailOpen(true);
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <h3
                      onClick={() => {
                        setViewingStudent(st);
                        setIsDetailOpen(true);
                      }}
                      className="text-sm font-bold text-slate-900 truncate hover:text-blue-600 cursor-pointer"
                    >
                      {st.fullName}
                    </h3>
                  {(() => {
                    const appt = classAppointments.find((a) => a.studentId === st.id);
                    if (!appt) return null;
                    return (
                      <div className="mt-1">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 border border-purple-200 text-purple-800 font-extrabold text-[10px]">
                          <ShieldCheck className="w-3 h-3 text-purple-600" />
                          <span>{appt.role}</span>
                        </span>
                      </div>
                    );
                  })()}
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {st.gender} • {st.dob}
                  </p>
                </div>
              </div>

              {/* Student quick stats */}
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
                <span className="text-slate-500 font-medium">Điểm thi đua:</span>
                <span className="font-bold text-emerald-700 flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                  {st.totalScore}
                </span>
              </div>

              {/* Parent Contact bar */}
              <div className="text-[11px] text-slate-600 space-y-1">
                <div className="truncate text-slate-500">
                  PH: <strong className="text-slate-800">{st.fatherName || st.motherName || 'Chưa cập nhật'}</strong>
                </div>
                {(st.fatherPhone || st.motherPhone) && (
                  <div className="flex items-center gap-1 text-blue-700 font-medium">
                    <Phone className="w-3 h-3 shrink-0" />
                    <a href={`tel:${st.fatherPhone || st.motherPhone}`} className="hover:underline">
                      {st.fatherPhone || st.motherPhone}
                    </a>
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-1.5">
                <button
                  onClick={() => {
                    setViewingStudent(st);
                    setIsDetailOpen(true);
                  }}
                  className="flex-1 py-2 px-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition-all flex items-center justify-center gap-1 border border-slate-200 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-blue-600" />
                  <span>Hồ Sơ</span>
                </button>

                <button
                  onClick={() => {
                    setEditingStudent(st);
                    setIsFormOpen(true);
                  }}
                  className="p-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-600 hover:text-slate-900 transition-all border border-slate-200 cursor-pointer"
                  title="Sửa thông tin"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={() => handleDelete(st)}
                  className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 transition-all border border-rose-200 cursor-pointer"
                  title="Xóa học sinh"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    )}

      {/* Table Mode View */}
      {viewMode === 'table' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 text-slate-600 uppercase font-bold text-[11px] border-b border-slate-200">
                <tr>
                  <th className="p-3 w-10 text-center">
                    <input
                      type="checkbox"
                      aria-label="Chọn tất cả học sinh đang hiển thị"
                      checked={isAllFilteredSelected}
                      ref={(el) => {
                        if (el) el.indeterminate = isSomeFilteredSelected;
                      }}
                      onChange={handleToggleSelectAllFiltered}
                      className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 cursor-pointer accent-rose-600"
                      title="Tích chọn / Bỏ chọn tất cả học sinh đang hiển thị"
                    />
                  </th>
                  <th className="p-3">STT</th>
                  <th className="p-3">Mã HS</th>
                  <th className="p-3">Họ và Tên</th>
                  <th className="p-3">Giới tính</th>
                  <th className="p-3">Tổ</th>
                  <th className="p-3">Điểm Thi Đua</th>
                  <th className="p-3">Phụ Huynh</th>
                  <th className="p-3">SĐT Liên Hệ</th>
                  <th className="p-3">Trạng Thái</th>
                  <th className="p-3 text-right">Thao Tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredStudents.map((st, idx) => {
                  const isSelected = isStudentSelected(st.id);
                  return (
                    <tr
                      key={st.id}
                      className={`transition-colors ${
                        isSelected
                          ? 'bg-rose-50/75 hover:bg-rose-100/75'
                          : 'hover:bg-slate-50'
                      }`}
                    >
                      <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          aria-label={`Chọn học sinh ${st.fullName}`}
                          checked={isSelected}
                          onChange={() => toggleSelectStudent(st.id)}
                          className="w-4 h-4 rounded text-rose-600 focus:ring-rose-500 cursor-pointer accent-rose-600"
                        />
                      </td>
                      <td className="p-3 text-slate-500 font-semibold">{idx + 1}</td>
                      <td className="p-3 font-mono font-bold text-blue-700">{st.studentCode}</td>
                      <td
                        onClick={() => {
                          setViewingStudent(st);
                          setIsDetailOpen(true);
                        }}
                        className="p-3 font-bold text-slate-900 hover:text-blue-600 cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span>{st.fullName}</span>
                          {(() => {
                            const appt = classAppointments.find((a) => a.studentId === st.id);
                            if (!appt) return null;
                            return (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-purple-50 border border-purple-200 text-purple-800 font-extrabold text-[10px]">
                                <ShieldCheck className="w-2.5 h-2.5 text-purple-600" />
                                <span>{appt.role}</span>
                              </span>
                            );
                          })()}
                        </div>
                      </td>
                      <td className="p-3 text-slate-600">{st.gender}</td>
                      <td className="p-3 text-purple-700 font-semibold">{st.group}</td>
                      <td className="p-3 font-black text-amber-600">{st.totalScore} đ</td>
                      <td className="p-3 text-slate-700">{st.fatherName || st.motherName || '-'}</td>
                      <td className="p-3 text-emerald-700 font-semibold">
                        {st.fatherPhone || st.motherPhone || st.phoneNumber || '-'}
                      </td>
                      <td className="p-3">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                          {st.status}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setViewingStudent(st);
                              setIsDetailOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 cursor-pointer"
                            title="Xem chi tiết"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setEditingStudent(st);
                              setIsFormOpen(true);
                            }}
                            className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                            title="Sửa"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDelete(st)}
                            className="p-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 cursor-pointer"
                            title="Xóa"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredStudents.length === 0 && (
                  <tr>
                    <td colSpan={11} className="p-8 text-center text-slate-500 font-medium">
                      Không có học sinh nào phù hợp với bộ lọc hiện tại.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Floating Bottom Action Pill when items are selected */}
      {selectedStudentIds.length > 0 && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 text-white px-5 py-3 rounded-2xl shadow-2xl border border-slate-700 flex items-center gap-4 backdrop-blur-md animate-fade-in max-w-lg w-[92%] sm:w-auto">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping shrink-0"></span>
            <span className="text-xs font-bold whitespace-nowrap">
              Đã chọn: <strong className="text-rose-400 text-sm font-black">{selectedStudentIds.length}</strong> học sinh
            </span>
          </div>
          <div className="h-4 w-px bg-slate-700 shrink-0"></div>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={handleClearSelection}
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-slate-300 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              Hủy chọn
            </button>
            <button
              type="button"
              onClick={() => setIsBatchDeleteModalOpen(true)}
              className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black shadow-md flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Xóa ngay ({selectedStudentIds.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      <StudentFormModal
        isOpen={isFormOpen}
        student={editingStudent}
        onClose={() => setIsFormOpen(false)}
        onSave={addStudent}
        onUpdate={updateStudent}
      />

      <StudentDetailModal
        isOpen={isDetailOpen}
        student={viewingStudent}
        onClose={() => setIsDetailOpen(false)}
        onEdit={(st) => {
          setEditingStudent(st);
          setIsFormOpen(true);
        }}
        onDelete={(st) => setStudentToDelete(st)}
      />

      <ExcelImportModal
        isOpen={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImport={handleBulkImport}
      />

      {/* Custom Reliable Delete Confirmation Modal for Single Student */}
      {studentToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 my-auto relative">
            <button
              type="button"
              onClick={() => setStudentToDelete(null)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Đóng cửa sổ"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="w-12 h-12 rounded-2xl bg-rose-100 border border-rose-200 text-rose-700 flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>

            <div className="text-center space-y-1">
              <h3 className="text-base font-extrabold text-slate-900">Xác Nhận Xóa Học Sinh?</h3>
              <p className="text-xs text-slate-600">
                Bạn có chắc chắn muốn xóa học sinh <strong className="text-rose-700 font-bold">{studentToDelete.fullName}</strong> ({studentToDelete.studentCode} - {studentToDelete.group}) khỏi danh sách lớp {classInfo.name}?
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-[11px] text-rose-800 space-y-1">
              <p className="font-bold">⚠️ Lưu ý quan trọng:</p>
              <ul className="list-disc pl-4 space-y-0.5 text-slate-700">
                <li>Dữ liệu điểm danh, điểm thi đua và tài khoản đăng nhập của học sinh sẽ bị gỡ bỏ khỏi lớp.</li>
                <li>Thao tác này sẽ cập nhật ngay sĩ số lớp {classInfo.name}.</li>
              </ul>
            </div>

            <div className="flex items-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setStudentToDelete(null)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs shadow-md shadow-rose-600/30 transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Xác Nhận Xóa</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Delete Confirmation Modal - Guaranteed Sticky Footer & Fully Responsive */}
      {isBatchDeleteModalOpen && selectedStudentsList.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto animate-fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full shadow-2xl flex flex-col max-h-[92vh] sm:max-h-[88vh] my-auto overflow-hidden relative">
            {/* Header Area (Fixed at top of modal, shrink-0) */}
            <div className="p-4 sm:p-5 pb-3 border-b border-slate-100 shrink-0 bg-white relative">
              <button
                type="button"
                onClick={() => setIsBatchDeleteModalOpen(false)}
                className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
                title="Đóng cửa sổ"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-rose-100 border border-rose-200 text-rose-700 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="min-w-0 pr-6">
                  <h3 className="text-base sm:text-lg font-black text-slate-900 leading-tight">
                    Xác Nhận Xóa {selectedStudentsList.length} Học Sinh Đã Tích?
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Điều chỉnh danh sách học sinh lớp <strong className="text-slate-800 font-bold">{classInfo.name}</strong> về đúng sĩ số thực.
                  </p>
                </div>
              </div>

              {/* Sĩ số difference summary */}
              <div className="mt-3 p-3 rounded-2xl bg-amber-50 border border-amber-200 text-xs flex items-center justify-between">
                <div>
                  <span className="text-slate-500 block text-[11px]">Sĩ số trước xóa:</span>
                  <span className="font-bold text-slate-800 text-xs sm:text-sm">{students.length} học sinh</span>
                </div>
                <div className="text-center text-rose-600 font-extrabold text-xs px-2">
                  ➔ Giảm {selectedStudentsList.length} HS ➔
                </div>
                <div className="text-right">
                  <span className="text-slate-500 block text-[11px]">Sĩ số thực sau xóa:</span>
                  <span className="font-black text-emerald-700 text-xs sm:text-sm">{Math.max(0, students.length - selectedStudentsList.length)} học sinh</span>
                </div>
              </div>
            </div>

            {/* Middle Area: Scrollable list of students and warning (flex-1 min-h-0 overflow-y-auto) */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-5 py-3 space-y-3 bg-slate-50/50">
              <div className="text-[11px] font-bold text-slate-600 uppercase px-1 flex items-center justify-between sticky top-0 bg-slate-50/95 py-1 z-10 backdrop-blur-xs">
                <span>Danh sách {selectedStudentsList.length} học sinh sẽ bị xóa:</span>
                <span className="text-[10px] text-slate-400 font-normal">Nhấn &apos;Bỏ chọn&apos; nếu muốn giữ lại</span>
              </div>
              <div className="space-y-1.5">
                {selectedStudentsList.map((st, idx) => (
                  <div
                    key={st.id}
                    className="flex items-center justify-between p-2 sm:p-2.5 rounded-xl bg-white border border-slate-200 text-xs shadow-2xs hover:border-slate-300 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-[10px] text-slate-400 font-bold w-5 text-right shrink-0">{idx + 1}.</span>
                      <img src={st.avatar} alt={st.fullName} className="w-7 h-7 rounded-lg object-cover shrink-0 border border-slate-100" />
                      <div className="min-w-0">
                        <span className="font-bold text-slate-900 truncate block text-xs">{st.fullName}</span>
                        <span className="text-[10px] text-slate-500 font-mono">{st.studentCode} • {st.group}</span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleSelectStudent(st.id)}
                      className="px-2.5 py-1 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 text-[11px] font-bold border border-slate-200 hover:border-rose-200 transition-colors cursor-pointer shrink-0"
                      title="Bỏ chọn học sinh này khỏi danh sách xóa"
                    >
                      Bỏ chọn
                    </button>
                  </div>
                ))}
              </div>

              {/* Warning alert inside scrollable body */}
              <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-[11px] text-rose-900 space-y-1">
                <p className="font-bold flex items-center gap-1.5 text-rose-800">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" /> Lưu ý quan trọng:
                </p>
                <p className="text-slate-600 leading-relaxed pl-5">
                  Toàn bộ tài khoản đăng nhập, hồ sơ nề nếp thi đua và điểm danh của {selectedStudentsList.length} học sinh này sẽ bị gỡ bỏ khỏi lớp {classInfo.name}.
                </p>
              </div>
            </div>

            {/* Sticky / Fixed Footer: ALWAYS VISIBLE AND CLICKABLE */}
            <div className="p-3 sm:p-4 border-t border-slate-200 bg-white shrink-0 flex items-center gap-2.5 shadow-lg">
              <button
                type="button"
                onClick={() => setIsBatchDeleteModalOpen(false)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs sm:text-sm transition-colors cursor-pointer"
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmBatchDelete}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs sm:text-sm shadow-md shadow-rose-600/30 transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-2"
              >
                <Trash2 className="w-4 h-4" />
                <span>Xác Nhận Xóa {selectedStudentsList.length} Học Sinh</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
