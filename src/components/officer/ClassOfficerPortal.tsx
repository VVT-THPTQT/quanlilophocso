import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  ShieldCheck,
  PlusCircle,
  AlertTriangle,
  Star,
  CheckCircle2,
  Clock,
  XCircle,
  Users,
  Search,
  Filter,
  Sparkles,
  Calendar,
  Layers,
  ChevronRight,
  TrendingUp,
  FileSpreadsheet,
  ClipboardCheck,
  Edit3,
  Trash2,
  Camera,
} from 'lucide-react';
import { ClassOfficerModal, EditingOfficerReport } from './ClassOfficerModal';
import { MediaLightboxModal } from '../common/MediaLightboxModal';
import { AttendanceManager } from '../attendance/AttendanceManager';
import { ClassOfficerRole, Violation, Achievement } from '../../types';

export const ClassOfficerPortal: React.FC = () => {
  const {
    currentUser,
    classInfo,
    students,
    violations,
    achievements,
    approveViolation,
    approveAchievement,
    rejectViolation,
    rejectAchievement,
    deleteViolation,
    deleteAchievement,
    activeRole,
    officerAppointments,
    setIsOfficerAppointmentModalOpen,
  } = useApp();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalAction, setModalAction] = useState<'violation' | 'achievement' | 'weekly_summary'>('violation');
  const [selectedStudentForModal, setSelectedStudentForModal] = useState<string | undefined>();
  const [editingOfficerReport, setEditingOfficerReport] = useState<EditingOfficerReport | null>(null);

  const [filterType, setFilterType] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [reportGroupFilter, setReportGroupFilter] = useState<string>('all');
  const [reportKindFilter, setReportKindFilter] = useState<'all' | 'violation' | 'achievement'>('all');
  const [activeTab, setActiveTab] = useState<'reports' | 'attendance' | 'roster' | 'handbook'>('reports');
  const [searchQuery, setSearchQuery] = useState('');

  const officerRoleName = currentUser?.officerRole || 'Lớp trưởng';
  const officerStudent = students.find((s) => s.id === currentUser?.studentId) || students[0];

  const isGroupLeader = officerRoleName.startsWith('Tổ trưởng');
  const assignedGroup = isGroupLeader ? officerRoleName.replace('Tổ trưởng ', '').trim() : null;
  const [rosterGroupFilter, setRosterGroupFilter] = useState<string>(assignedGroup || 'all');
  const [viewingMedia, setViewingMedia] = useState<{ url: string; title: string; subtitle?: string; date?: string; author?: string } | null>(null);

  const classAppointments = officerAppointments.filter(
    (a) => a.classId === classInfo.id || (!a.classId && classInfo.id === 'cls-11a2')
  );
  const myAppointment = classAppointments.find((a) => a.studentId === currentUser?.studentId);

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

  // Filter violations and achievements belonging to class 11A2
  const classViolations = violations.filter(isClassViolation);
  const classAchievements = achievements.filter(isClassAchievement);

  // Combined list of officer submissions
  const allOfficerReports = [
    ...classViolations.map((v) => ({
      id: v.id,
      type: 'violation' as const,
      title: v.content,
      category: v.type,
      studentName: v.studentName,
      group: v.group,
      date: v.date,
      points: -Math.abs(v.pointsDeducted),
      status: v.status || 'Chờ GVCN duyệt',
      reportedBy: v.reportedBy,
      reporterRole: v.reporterRole,
      approvedBy: v.approvedBy,
      proofImageUrl: v.proofImageUrl,
      note: v.note,
    })),
    ...classAchievements.map((a) => ({
      id: a.id,
      type: 'achievement' as const,
      title: a.title,
      category: a.category,
      studentName: a.studentName,
      group: a.group,
      date: a.date,
      points: a.pointsBonus,
      status: a.status || 'Đã duyệt',
      reportedBy: a.reportedBy || 'GVCN',
      reporterRole: a.reporterRole,
      approvedBy: a.approvedBy,
      proofImageUrl: a.proofImageUrl,
      note: a.description,
    })),
  ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  const filteredReports = allOfficerReports.filter((r) => {
    if (filterType === 'pending' && r.status !== 'Chờ GVCN duyệt') return false;
    if (filterType === 'approved' && r.status !== 'Đã duyệt' && r.status !== 'Đã xử lý') return false;
    if (filterType === 'rejected' && r.status !== 'Từ chối') return false;
    if (reportKindFilter !== 'all' && r.type !== reportKindFilter) return false;
    if (reportGroupFilter !== 'all' && r.group !== reportGroupFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        r.studentName.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.group.toLowerCase().includes(q) ||
        (r.category && r.category.toLowerCase().includes(q)) ||
        (r.reportedBy && r.reportedBy.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const pendingCount = allOfficerReports.filter((r) => r.status === 'Chờ GVCN duyệt').length;
  const approvedCount = allOfficerReports.filter((r) => r.status === 'Đã duyệt' || r.status === 'Đã xử lý').length;

  const handleOpenReport = (action: 'violation' | 'achievement' | 'weekly_summary', studentId?: string) => {
    setEditingOfficerReport(null);
    setModalAction(action);
    setSelectedStudentForModal(studentId);
    setIsModalOpen(true);
  };

  return (
    <div className="space-y-5 animate-fade-in text-xs text-slate-800">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-blue-50 via-indigo-50/70 to-purple-50 p-5 sm:p-7 border border-blue-200/80 shadow-sm">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-md shadow-blue-600/30 shrink-0">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 font-bold border border-blue-200 text-[11px]">
                  Cổng Cán Bộ Lớp & Sao Đỏ
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-purple-100 text-purple-800 font-bold border border-purple-200 text-[11px]">
                  Năm học {classInfo.academicYear}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-200 text-[11px]">
                  Lớp {classInfo.name}
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                Không Gian Làm Việc Ban Cán Sự Lớp
              </h1>
              {activeRole === 'GVCN' ? (
                <p className="text-slate-600 text-xs mt-1 max-w-2xl leading-relaxed">
                  Xin chào <strong className="text-slate-900 font-bold">{classInfo.homeroomTeacher || 'Thầy Võ Văn Triết'} (GVCN Lớp {classInfo.name})</strong>! Thầy đang ở <strong>Cổng Sổ Báo Cáo Cán Bộ Lớp</strong> để theo dõi trực tiếp, kiểm tra và phê duyệt kịp thời toàn bộ các báo cáo nề nếp thi đua do Ban cán sự lớp & Đội Sao đỏ gửi lên.
                </p>
              ) : (
                <p className="text-slate-600 text-xs mt-1 max-w-2xl leading-relaxed">
                  Xin chào <strong className="text-slate-900 font-bold">{officerRoleName} - {currentUser?.fullName || officerStudent?.fullName}</strong>!{' '}
                  {isGroupLeader && assignedGroup ? (
                    <span>
                      Theo quy định phân quyền của GVCN, bạn chịu trách nhiệm <strong>theo dõi và báo cáo nề nếp, vi phạm, việc tốt cho các thành viên thuộc {assignedGroup}</strong>.
                    </span>
                  ) : (
                    <span>
                      Theo quy định phân quyền của GVCN, bạn chịu trách nhiệm <strong>theo dõi và báo cáo chung cho toàn thể Tập thể Lớp {classInfo.name}</strong>. Khi báo cáo tập thể lớp, học sinh có điểm hồng/khen thưởng đã được tính điểm cho tổ nên hệ thống không cộng thêm điểm vào báo cáo này.
                    </span>
                  )}
                </p>
              )}
              {myAppointment && (
                <div className="mt-2.5 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-purple-100/80 border border-purple-300 text-purple-900 text-[11px] font-semibold">
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-700" />
                  <span>
                    Bổ nhiệm theo Quyết định số <strong className="font-bold">{myAppointment.decisionNumber}</strong> bởi GVCN {myAppointment.appointedBy} ({myAppointment.appointmentDate})
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Quick Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {(currentUser?.role === 'GVCN' || currentUser?.role === 'ADMIN' || currentUser?.role === 'BGH') && (
              <button
                onClick={() => setIsOfficerAppointmentModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs shadow-md shadow-purple-600/20 active:scale-95 transition-all cursor-pointer"
                title="Bổ nhiệm cán bộ lớp và phân quyền báo cáo"
              >
                <ShieldCheck className="w-4 h-4 text-amber-300" />
                <span>Quản Lý Bổ Nhiệm ({classAppointments.length})</span>
              </button>
            )}
            <button
              onClick={() => setActiveTab('attendance')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-md shadow-blue-600/20 active:scale-95 transition-all cursor-pointer"
            >
              <ClipboardCheck className="w-4 h-4 text-emerald-300" />
              <span>📋 Điểm Danh Lớp / Tổ</span>
            </button>

            <button
              onClick={() => handleOpenReport('violation')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-600/20 active:scale-95 transition-all cursor-pointer"
            >
              <AlertTriangle className="w-4 h-4" />
              <span>+ Nhập Báo Cáo Vi Phạm</span>
            </button>

            <button
              onClick={() => handleOpenReport('achievement')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-600/20 active:scale-95 transition-all cursor-pointer"
            >
              <Star className="w-4 h-4" />
              <span>+ Báo Cáo Khen Thưởng</span>
            </button>

            <button
              onClick={() => handleOpenReport('weekly_summary')}
              className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-100 border border-slate-300 text-slate-800 font-bold text-xs shadow-xs active:scale-95 transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-blue-600" />
              <span>
                {officerRoleName === 'Lớp phó học tập'
                  ? 'Báo Cáo Học Tập (Toàn Lớp)'
                  : officerRoleName.startsWith('Tổ trưởng')
                  ? 'Báo Cáo Nề Nếp Tổ'
                  : 'Báo Cáo Nề Nếp Chung'}
              </span>
            </button>
          </div>
        </div>

        {/* Stats strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6 pt-5 border-t border-blue-200/60">
          <div className="p-3 rounded-2xl bg-white border border-slate-200 shadow-xs">
            <span className="text-slate-500 text-[11px] font-semibold block">Tổng số báo cáo:</span>
            <span className="text-lg sm:text-xl font-black text-slate-900">{allOfficerReports.length}</span>
          </div>
          <div className="p-3 rounded-2xl bg-amber-50 border border-amber-200 shadow-xs">
            <span className="text-amber-800 text-[11px] font-semibold block">Đang chờ GVCN duyệt:</span>
            <span className="text-lg sm:text-xl font-black text-amber-700">{pendingCount} hồ sơ</span>
          </div>
          <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 shadow-xs">
            <span className="text-emerald-800 text-[11px] font-semibold block">Đã duyệt & tính điểm:</span>
            <span className="text-lg sm:text-xl font-black text-emerald-700">{approvedCount} hồ sơ</span>
          </div>
          <div className="p-3 rounded-2xl bg-purple-50 border border-purple-200 shadow-xs">
            <span className="text-purple-800 text-[11px] font-semibold block">GVCN Phụ trách:</span>
            <span className="text-xs sm:text-sm font-bold text-purple-950 block truncate">{classInfo.homeroomTeacher || 'Võ Văn Triết'}</span>
          </div>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('reports')}
            className={`px-4 py-2 rounded-xl font-bold transition-all text-xs flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'reports'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 bg-slate-100'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Danh Sách Báo Cáo Của Cán Bộ Lớp ({allOfficerReports.length})</span>
          </button>
          <button
            onClick={() => setActiveTab('attendance')}
            className={`px-4 py-2 rounded-xl font-bold transition-all text-xs flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'attendance'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 bg-slate-100'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>Sổ Điểm Danh Lớp / Tổ</span>
          </button>
          <button
            onClick={() => setActiveTab('roster')}
            className={`px-4 py-2 rounded-xl font-bold transition-all text-xs flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'roster'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 bg-slate-100'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Danh Sách Học Sinh Lớp ({students.length})</span>
          </button>
        </div>

        {activeTab === 'reports' && (
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-white border border-slate-300 rounded-xl px-3 py-1.5 shadow-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 mr-2" />
              <input
                type="text"
                placeholder="Tìm học sinh, nội dung, tổ, người báo..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-transparent text-slate-900 placeholder-slate-400 text-xs outline-none w-48 font-medium"
              />
            </div>

            {/* Filter by Category: All / Vi phạm / Khen thưởng */}
            <div className="flex items-center bg-slate-100 border border-slate-200 rounded-xl p-0.5">
              <button
                onClick={() => setReportKindFilter('all')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  reportKindFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tất cả loại
              </button>
              <button
                onClick={() => setReportKindFilter('violation')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  reportKindFilter === 'violation'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-rose-700 hover:text-rose-900'
                }`}
              >
                ⚠️ Vi phạm
              </button>
              <button
                onClick={() => setReportKindFilter('achievement')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  reportKindFilter === 'achievement'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-emerald-700 hover:text-emerald-900'
                }`}
              >
                ⭐ Khen thưởng
              </button>
            </div>

            {/* Filter by Group */}
            <div className="flex items-center bg-slate-100 border border-slate-200 rounded-xl p-0.5">
              {(['all', 'Tổ 1', 'Tổ 2', 'Tổ 3', 'Tổ 4', 'Toàn lớp'] as const).map((grp) => (
                <button
                  key={grp}
                  onClick={() => setReportGroupFilter(grp)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    reportGroupFilter === grp
                      ? 'bg-white text-blue-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {grp === 'all' ? 'Tất cả tổ' : grp}
                </button>
              ))}
            </div>

            {/* Filter by Status */}
            <div className="flex items-center bg-slate-100 border border-slate-200 rounded-xl p-0.5">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((mode) => (
                <button
                  key={mode}
                  onClick={() => setFilterType(mode)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    filterType === mode
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === 'all' && `Tất cả (${allOfficerReports.length})`}
                  {mode === 'pending' && `Chờ duyệt (${pendingCount})`}
                  {mode === 'approved' && `Đã duyệt (${approvedCount})`}
                  {mode === 'rejected' && 'Từ chối'}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Main Tab Content */}
      {activeTab === 'reports' && (
        <div className="space-y-3">
          {filteredReports.length === 0 ? (
            <div className="p-12 text-center bg-white border border-slate-200 rounded-3xl space-y-3 shadow-xs">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Không có báo cáo nào phù hợp với bộ lọc</h3>
              <p className="text-slate-500 text-xs max-w-md mx-auto">
                Vui lòng chuyển bộ lọc sang "Tất cả" hoặc nhấn nút báo cáo phía trên để thêm mới.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {filteredReports.map((report) => {
                const isPending = report.status === 'Chờ GVCN duyệt';
                const isApproved = report.status === 'Đã duyệt' || report.status === 'Đã xử lý';
                const isRejected = report.status === 'Từ chối';
                const isReminded = report.status === 'Đã nhắc nhở';

                return (
                  <div
                    key={`${report.type}-${report.id}`}
                    className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs ${
                      isPending
                        ? 'bg-amber-50/40 border-amber-300'
                        : isApproved
                        ? 'bg-white border-slate-200 hover:border-slate-300'
                        : isReminded
                        ? 'bg-sky-50/40 border-sky-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div
                        className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${
                          report.type === 'violation'
                            ? 'bg-rose-100 border border-rose-200 text-rose-600'
                            : 'bg-emerald-100 border border-emerald-200 text-emerald-600'
                        }`}
                      >
                        {report.type === 'violation' ? (
                          <AlertTriangle className="w-5 h-5" />
                        ) : (
                          <Star className="w-5 h-5 fill-emerald-600 text-emerald-600" />
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-sm text-slate-900">{report.studentName}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full font-bold text-[10px] border ${
                              report.group === 'Toàn lớp'
                                ? 'bg-blue-100 text-blue-800 border-blue-200'
                                : 'bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                          >
                            {report.group}
                          </span>
                          {report.category && (
                            <span className="px-2 py-0.5 rounded-full font-bold text-[10px] bg-slate-100 text-slate-800 border border-slate-200">
                              {report.category}
                            </span>
                          )}
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] border ${
                              isPending
                                ? 'bg-amber-100 text-amber-900 border-amber-300'
                                : isApproved
                                ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                                : isReminded
                                ? 'bg-sky-100 text-sky-900 border-sky-300'
                                : 'bg-rose-100 text-rose-900 border-rose-300'
                            }`}
                          >
                            {isPending && `⏳ Chờ GVCN (${classInfo.homeroomTeacher || 'Thầy Võ Văn Triết'}) duyệt`}
                            {isApproved && '✓ Đã duyệt & Ghi điểm'}
                            {isReminded && 'ℹ Đã nhắc nhở'}
                            {isRejected && '✕ Từ chối'}
                          </span>
                          <span className="text-slate-500 text-[11px] flex items-center gap-1 font-medium">
                            <Calendar className="w-3 h-3 text-slate-400" />
                            {report.date}
                          </span>
                        </div>

                        <p className="text-slate-800 text-xs font-semibold">{report.title}</p>

                        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 pt-0.5">
                          <span className="text-blue-700 font-bold flex items-center gap-1">
                            👤 Người báo: {report.reportedBy}
                          </span>
                          {report.approvedBy && (
                            <span className="text-emerald-700 font-bold flex items-center gap-1">
                              ✓ Người duyệt: {report.approvedBy}
                            </span>
                          )}
                          {report.note && (
                            <span className="text-slate-600 italic">
                              "{report.note}"
                            </span>
                          )}
                        </div>

                        {/* Minh chứng ảnh đa phương tiện nếu có */}
                        {report.proofImageUrl && (
                          <div className="pt-1">
                            <button
                              type="button"
                              onClick={() =>
                                setViewingMedia({
                                  url: report.proofImageUrl!,
                                  title: `Minh chứng ${report.type === 'violation' ? 'vi phạm' : 'khen thưởng'}: ${report.studentName}`,
                                  subtitle: `${report.category} • ${report.title}`,
                                  date: report.date,
                                  author: report.reportedBy,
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
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200">
                      <span
                        className={`text-sm sm:text-base font-black px-3 py-1 rounded-xl ${
                          report.points < 0
                            ? 'bg-rose-100 text-rose-800 border border-rose-200'
                            : 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        {report.points > 0 ? `+${report.points} điểm` : `${report.points} điểm`}
                      </span>

                      {/* Actions for Pending Reports */}
                      {isPending && (
                        <div className="flex items-center gap-1.5 flex-wrap justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              const targetSt = students.find((s) => s.fullName === report.studentName);
                              setEditingOfficerReport({
                                id: report.id,
                                type: report.type,
                                studentId: targetSt?.id,
                                studentName: report.studentName,
                                date: report.date,
                                category: report.category,
                                title: report.title,
                                content: report.title,
                                points: Math.abs(report.points),
                                note: report.note,
                                reportedBy: report.reportedBy,
                                reporterRole: report.reporterRole as ClassOfficerRole | undefined,
                              });
                              setModalAction(report.type);
                              setIsModalOpen(true);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] border border-blue-200 transition-colors flex items-center gap-1 cursor-pointer"
                            title="Chỉnh sửa nội dung hoặc điểm của báo cáo trước khi GVCN duyệt"
                          >
                            <Edit3 className="w-3 h-3" />
                            <span>Sửa báo cáo</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Bạn có chắc chắn muốn rút/xóa báo cáo "${report.title}" của học sinh ${report.studentName}?`)) {
                                if (report.type === 'violation') {
                                  deleteViolation(report.id);
                                } else {
                                  deleteAchievement(report.id);
                                }
                              }
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] border border-rose-200 transition-colors flex items-center gap-1 cursor-pointer"
                            title="Rút lại báo cáo này khỏi danh sách chờ duyệt"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Rút</span>
                          </button>

                          {activeRole === 'GVCN' && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  if (report.type === 'violation') approveViolation(report.id);
                                  else approveAchievement(report.id);
                                }}
                                className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] shadow-xs cursor-pointer flex items-center gap-1"
                                title="GVCN Phê duyệt báo cáo và tính điểm"
                              >
                                <CheckCircle2 className="w-3 h-3" />
                                <span>Duyệt Ngay</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`GVCN có chắc chắn muốn TỪ CHỐI báo cáo "${report.title}" của học sinh ${report.studentName}?`)) {
                                    if (report.type === 'violation') rejectViolation(report.id);
                                    else rejectAchievement(report.id);
                                  }
                                }}
                                className="px-2.5 py-1 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-[11px] cursor-pointer flex items-center gap-1"
                                title="GVCN Từ chối báo cáo này (không cộng/trừ điểm)"
                              >
                                <XCircle className="w-3 h-3 text-slate-600" />
                                <span>Từ Chối</span>
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Roster Tab */}
      {activeTab === 'roster' && (
        <div className="p-4 sm:p-5 rounded-3xl bg-white border border-slate-200 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-600" />
                <span>Danh Sách Học Sinh Lớp {classInfo.name} ({classInfo.academicYear})</span>
              </h3>
              <p className="text-slate-500 text-xs mt-0.5">
                {isGroupLeader && assignedGroup ? (
                  <span>
                    Bạn là <strong className="text-amber-800">{officerRoleName}</strong>: Có quyền báo cáo vi phạm và khen thưởng cho <strong>thành viên {assignedGroup}</strong>.
                  </span>
                ) : (
                  <span>Cán bộ lớp có quyền báo cáo nề nếp chung cho toàn thể học sinh trong lớp.</span>
                )}
              </p>
            </div>

            {/* Filter buttons */}
            <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
              {isGroupLeader && assignedGroup && (
                <button
                  onClick={() => setRosterGroupFilter(assignedGroup)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    rosterGroupFilter === assignedGroup
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ⭐ Thành viên {assignedGroup}
                </button>
              )}
              <button
                onClick={() => setRosterGroupFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  rosterGroupFilter === 'all'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Toàn Lớp ({students.length})
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {students
              .filter((st) => (rosterGroupFilter === 'all' ? true : st.group === rosterGroupFilter))
              .map((st) => {
                const isMemberOfLeaderGroup = isGroupLeader ? st.group === assignedGroup : true;
                return (
                  <div
                    key={st.id}
                    className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between gap-2 group ${
                      isGroupLeader && st.group === assignedGroup
                        ? 'bg-amber-50/50 border-amber-300'
                        : 'bg-slate-50 border-slate-200 hover:border-blue-400 hover:bg-blue-50/30'
                    }`}
                  >
                    <div className="space-y-1 truncate">
                      <div className="flex items-center gap-1.5">
                        <span className="font-bold text-slate-900 text-xs">{st.fullName}</span>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                            isGroupLeader && st.group === assignedGroup
                              ? 'bg-amber-200 text-amber-900 font-bold'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {st.group}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500">
                        <span>Mã: {st.studentCode}</span>
                        <span className="text-amber-700 font-bold">{st.totalScore}đ thi đua</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isMemberOfLeaderGroup ? (
                        <>
                          <button
                            title={`Báo cáo vi phạm cho ${st.fullName}`}
                            onClick={() => handleOpenReport('violation', st.id)}
                            className="p-1.5 rounded-lg bg-rose-100 hover:bg-rose-200 text-rose-700 transition-colors cursor-pointer"
                          >
                            <AlertTriangle className="w-3.5 h-3.5" />
                          </button>
                          <button
                            title={`Báo cáo khen thưởng cho ${st.fullName}`}
                            onClick={() => handleOpenReport('achievement', st.id)}
                            className="p-1.5 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-700 transition-colors cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" />
                          </button>
                        </>
                      ) : (
                        <span
                          className="text-[10px] text-slate-400 italic px-2 py-1 bg-slate-100 rounded-md border border-slate-200"
                          title="Tổ trưởng chỉ phụ trách thành viên tổ mình"
                        >
                          Ngoài tổ
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Attendance Tab View */}
      {activeTab === 'attendance' && (
        <div className="pt-2">
          <AttendanceManager />
        </div>
      )}

      {/* Class Officer Report Modal */}
      {isModalOpen && (
        <ClassOfficerModal
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingOfficerReport(null);
          }}
          defaultAction={modalAction}
          defaultStudentId={selectedStudentForModal}
          editingReport={editingOfficerReport}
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
    </div>
  );
};
