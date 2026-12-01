import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { ClassOfficerRole, Student } from '../../types';
import {
  X,
  ShieldCheck,
  Award,
  Users,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Edit3,
  Search,
  FileText,
  Printer,
  History,
  Lock,
  Unlock,
  ChevronRight,
  Sparkles,
  UserCheck,
  Crown,
  BookOpen,
  HelpCircle,
  Check,
  Cloud,
  RefreshCw,
} from 'lucide-react';

interface OfficerAppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  preSelectedStudentId?: string;
  preSelectedRole?: ClassOfficerRole;
}

interface RoleDefinition {
  role: ClassOfficerRole;
  title: string;
  category: 'ban_can_su' | 'to_truong' | 'doan_the';
  badgeColor: string;
  icon: string;
  defaultResponsibilities: string;
  scopeDescription: string;
}

const ALL_ROLES: RoleDefinition[] = [
  {
    role: 'Lớp trưởng',
    title: 'Lớp Trưởng',
    category: 'ban_can_su',
    badgeColor: 'bg-amber-100 text-amber-900 border-amber-300',
    icon: '👑',
    defaultResponsibilities:
      'Bao quát toàn diện hoạt động lớp học, chủ trì sinh hoạt 15 phút đầu giờ, tổng hợp báo cáo thi đua tuần gửi GVCN, đại diện lớp liên hệ Đoàn trường & Ban Giám Hiệu.',
    scopeDescription: 'Quản lý toàn bộ 45 học sinh lớp 11A2 và các tổ',
  },
  {
    role: 'Lớp phó học tập',
    title: 'Lớp Phó Học Tập',
    category: 'ban_can_su',
    badgeColor: 'bg-blue-100 text-blue-900 border-blue-300',
    icon: '📚',
    defaultResponsibilities:
      'Theo dõi tình hình chuẩn bị bài, quản lý sổ đầu bài, đôn đốc truy bài 15 phút, tổ chức các nhóm học tập đôi bạn cùng tiến và báo cáo chuyên cần học tập cho GVCN.',
    scopeDescription: 'Theo dõi bài tập, kiểm tra và phong trào học tập cả lớp',
  },
  {
    role: 'Lớp phó kỷ luật',
    title: 'Lớp Phó Kỷ Luật',
    category: 'ban_can_su',
    badgeColor: 'bg-red-100 text-red-900 border-red-300',
    icon: '🛡️',
    defaultResponsibilities:
      'Kiểm tra tác phong, đồng phục, bảng tên, dép quai hậu; giám sát trật tự trong giờ học và giờ tự quản; ghi nhận các trường hợp vi phạm nề nếp để báo cáo GVCN.',
    scopeDescription: 'Quản lý nề nếp, tác phong và kỷ luật cả lớp',
  },
  {
    role: 'Lớp phó phong trào',
    title: 'Lớp Phó Phong Trào (Văn - Thể - Mỹ)',
    category: 'ban_can_su',
    badgeColor: 'bg-purple-100 text-purple-900 border-purple-300',
    icon: '🎨',
    defaultResponsibilities:
      'Chủ trì các hoạt động văn nghệ, thể dục thể thao, làm báo tường, tổ chức sinh hoạt ngoại khóa và các phong trào thi đua do Đoàn trường phát động.',
    scopeDescription: 'Các hoạt động ngoại khóa, văn nghệ, thể dục thể thao',
  },
  {
    role: 'Lớp phó lao động',
    title: 'Lớp Phó Lao Động',
    category: 'ban_can_su',
    badgeColor: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    icon: '🧹',
    defaultResponsibilities:
      'Phân công và kiểm tra vệ sinh lớp học trước giờ học, bảo vệ tài sản lớp (bàn ghế, máy chiếu, quạt đèn), kiểm tra vệ sinh khu vực được phân công.',
    scopeDescription: 'Vệ sinh phòng học, giữ gìn tài sản lớp học',
  },
  {
    role: 'Ban thi đua - Sao đỏ',
    title: 'Ban Thi Đua - Sao Đỏ',
    category: 'ban_can_su',
    badgeColor: 'bg-rose-100 text-rose-900 border-rose-300',
    icon: '🚩',
    defaultResponsibilities:
      'Theo dõi và chấm điểm thi đua chéo theo hướng dẫn của Đoàn trường, trực ban cổng trường, báo cáo lỗi vi phạm và điểm cộng khách quan.',
    scopeDescription: 'Chấm điểm thi đua, trực tuần cổng trường và lớp học',
  },
  {
    role: 'Tổ trưởng Tổ 1',
    title: 'Tổ Trưởng Tổ 1',
    category: 'to_truong',
    badgeColor: 'bg-sky-100 text-sky-900 border-sky-300',
    icon: '📌',
    defaultResponsibilities:
      'Điểm danh sĩ số thành viên Tổ 1 đầu giờ, kiểm tra việc làm bài tập về nhà của các thành viên trong tổ, ghi sổ theo dõi nề nếp thi đua Tổ 1 nộp cho Lớp phó kỷ luật.',
    scopeDescription: 'Quản lý toàn diện các thành viên thuộc Tổ 1',
  },
  {
    role: 'Tổ trưởng Tổ 2',
    title: 'Tổ Trưởng Tổ 2',
    category: 'to_truong',
    badgeColor: 'bg-cyan-100 text-cyan-900 border-cyan-300',
    icon: '📌',
    defaultResponsibilities:
      'Điểm danh sĩ số thành viên Tổ 2 đầu giờ, kiểm tra việc làm bài tập về nhà của các thành viên trong tổ, ghi sổ theo dõi nề nếp thi đua Tổ 2 nộp cho Lớp phó kỷ luật.',
    scopeDescription: 'Quản lý toàn diện các thành viên thuộc Tổ 2',
  },
  {
    role: 'Tổ trưởng Tổ 3',
    title: 'Tổ Trưởng Tổ 3',
    category: 'to_truong',
    badgeColor: 'bg-teal-100 text-teal-900 border-teal-300',
    icon: '📌',
    defaultResponsibilities:
      'Điểm danh sĩ số thành viên Tổ 3 đầu giờ, kiểm tra việc làm bài tập về nhà của các thành viên trong tổ, ghi sổ theo dõi nề nếp thi đua Tổ 3 nộp cho Lớp phó kỷ luật.',
    scopeDescription: 'Quản lý toàn diện các thành viên thuộc Tổ 3',
  },
  {
    role: 'Tổ trưởng Tổ 4',
    title: 'Tổ Trưởng Tổ 4',
    category: 'to_truong',
    badgeColor: 'bg-indigo-100 text-indigo-900 border-indigo-300',
    icon: '📌',
    defaultResponsibilities:
      'Điểm danh sĩ số thành viên Tổ 4 đầu giờ, kiểm tra việc làm bài tập về nhà của các thành viên trong tổ, ghi sổ theo dõi nề nếp thi đua Tổ 4 nộp cho Lớp phó kỷ luật.',
    scopeDescription: 'Quản lý toàn diện các thành viên thuộc Tổ 4',
  },
  {
    role: 'Bí thư Chi đoàn',
    title: 'Bí Thư Chi Đoàn',
    category: 'doan_the',
    badgeColor: 'bg-blue-100 text-blue-900 border-blue-300',
    icon: '🤝',
    defaultResponsibilities:
      'Quản lý sổ đoàn viên, thu đoàn phí, tổ chức các buổi sinh hoạt Chi đoàn định kỳ, triển khai các nghị quyết và phong trào thi đua của Đoàn trường THPT Quốc Thái.',
    scopeDescription: 'Công tác Đoàn TNCS Hồ Chí Minh và đoàn viên trong lớp',
  },
  {
    role: 'Thủ quỹ lớp',
    title: 'Thủ Quỹ Lớp',
    category: 'doan_the',
    badgeColor: 'bg-amber-100 text-amber-900 border-amber-300',
    icon: '💰',
    defaultResponsibilities:
      'Quản lý quỹ lớp, ghi chép sổ thu - chi rõ ràng, công khai tài chính định kỳ hàng tháng cho toàn thể lớp và GVCN phê duyệt.',
    scopeDescription: 'Quản lý thu chi quỹ học tập, phong trào của lớp',
  },
];

export const OfficerAppointmentModal: React.FC<OfficerAppointmentModalProps> = ({
  isOpen,
  onClose,
  preSelectedStudentId,
  preSelectedRole,
}) => {
  const {
    classInfo,
    school,
    students,
    officerAppointments,
    appointOfficer,
    removeOfficer,
    auditLogs,
    cloudSyncStatus,
    syncCloudNow,
    lastSyncedTime,
    lastAutoSavedAt,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'positions' | 'decision' | 'history'>('positions');
  const [editingRole, setEditingRole] = useState<RoleDefinition | null>(
    preSelectedRole ? ALL_ROLES.find((r) => r.role === preSelectedRole) || null : null
  );

  // Form states when appointing
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    preSelectedStudentId || students[0]?.id || ''
  );
  const [studentSearch, setStudentSearch] = useState<string>('');
  const [customResponsibilities, setCustomResponsibilities] = useState<string>('');
  const [successToast, setSuccessToast] = useState<string>('');
  const [isModalSyncing, setIsModalSyncing] = useState<boolean>(false);

  const handleModalSync = async () => {
    setIsModalSyncing(true);
    try {
      await syncCloudNow();
      const timeStr = new Date().toLocaleTimeString('vi-VN');
      setSuccessToast(`Đã đồng bộ thành công danh sách cán bộ lớp lên đám mây lúc ${timeStr}!`);
      setTimeout(() => setSuccessToast(''), 4000);
    } catch {
      setSuccessToast('Đã lưu trữ dữ liệu cán bộ lớp an toàn trên thiết bị.');
      setTimeout(() => setSuccessToast(''), 4000);
    } finally {
      setIsModalSyncing(false);
    }
  };

  // Category filter
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'ban_can_su' | 'to_truong' | 'doan_the'>('all');

  // Filtered roles
  const filteredRoles = useMemo(() => {
    if (categoryFilter === 'all') return ALL_ROLES;
    return ALL_ROLES.filter((r) => r.category === categoryFilter);
  }, [categoryFilter]);

  // Map of active appointments by role
  const appointmentMap = useMemo(() => {
    const map = new Map<string, typeof officerAppointments[0]>();
    const currentClassAppointments = officerAppointments.filter(
      (a) => a.classId === classInfo.id || (!a.classId && classInfo.id === 'cls-11a2')
    );
    currentClassAppointments.forEach((a) => {
      map.set(a.role, a);
    });
    return map;
  }, [officerAppointments, classInfo.id]);

  const appointedCount = appointmentMap.size;
  const totalRoles = ALL_ROLES.length;

  // Search students for selection
  const searchedStudents = useMemo(() => {
    if (!studentSearch.trim()) return students;
    const q = studentSearch.toLowerCase();
    return students.filter(
      (s) =>
        s.fullName.toLowerCase().includes(q) ||
        s.studentCode.toLowerCase().includes(q) ||
        s.group.toLowerCase().includes(q)
    );
  }, [students, studentSearch]);

  const handleOpenAppoint = (roleDef: RoleDefinition) => {
    setEditingRole(roleDef);
    const existing = appointmentMap.get(roleDef.role);
    if (existing) {
      setSelectedStudentId(existing.studentId);
      setCustomResponsibilities(existing.responsibilities || roleDef.defaultResponsibilities);
    } else {
      setSelectedStudentId(preSelectedStudentId || students[0]?.id || '');
      setCustomResponsibilities(roleDef.defaultResponsibilities);
    }
  };

  const handleConfirmAppointment = () => {
    if (!editingRole || !selectedStudentId) return;

    appointOfficer(
      editingRole.role,
      selectedStudentId,
      customResponsibilities.trim() || editingRole.defaultResponsibilities
    );

    const st = students.find((s) => s.id === selectedStudentId);
    const timeNow = new Date().toLocaleTimeString('vi-VN');
    setSuccessToast(
      `Đã chuẩn y bổ nhiệm ${st?.fullName || 'học sinh'} giữ chức vụ ${editingRole.title} • Tự động lưu & đồng bộ lúc ${timeNow}!`
    );
    setTimeout(() => setSuccessToast(''), 4500);
    setEditingRole(null);
  };

  const handleRemoveAppointment = (roleDef: RoleDefinition) => {
    const existing = appointmentMap.get(roleDef.role);
    if (!existing) return;

    if (
      window.confirm(
        `Xác nhận miễn nhiệm học sinh ${existing.studentName} khỏi chức vụ ${roleDef.title}?\n\nSau khi miễn nhiệm, hệ thống sẽ tự động cập nhật lại tài khoản học sinh và đồng bộ ngay lập tức.`
      )
    ) {
      removeOfficer(roleDef.role);
      const timeNow = new Date().toLocaleTimeString('vi-VN');
      setSuccessToast(`Đã miễn nhiệm chức vụ ${roleDef.title} • Tự động lưu & đồng bộ lúc ${timeNow}.`);
      setTimeout(() => setSuccessToast(''), 4500);
    }
  };

  // Filter audit logs related to appointments
  const appointmentLogs = auditLogs.filter(
    (log) =>
      log.action.includes('bổ nhiệm') ||
      log.action.includes('Bổ nhiệm') ||
      log.action.includes('Miễn nhiệm') ||
      log.action.includes('cán bộ')
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-2 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-5xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="p-5 sm:p-6 border-b border-slate-200 bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 text-white flex items-start justify-between relative shrink-0">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/20 backdrop-blur-md border border-white/30 flex items-center justify-center text-white shadow-inner">
              <ShieldCheck className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-white text-[11px] font-bold uppercase tracking-wider mb-1">
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span>Quyền Hạn Giáo Viên Chủ Nhiệm (GVCN)</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black tracking-tight">
                Bổ Nhiệm Ban Cán Bộ Lớp {classInfo.name}
              </h2>
              <p className="text-xs text-blue-100 font-medium">
                Năm học {classInfo.academicYear} • GVCN: <span className="font-bold text-white">{classInfo.homeroomTeacher}</span> • Phân quyền truy cập mục Cán bộ báo cáo
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Real-Time Auto-Save & Cloud Sync Status Banner */}
        <div className="bg-gradient-to-r from-emerald-50 via-teal-50 to-blue-50 border-b border-emerald-200/90 px-5 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
            </span>
            <span className="font-bold text-emerald-950">
              Tự động lưu: <span className="text-emerald-700">Đang bật</span>
            </span>
            <span className="text-slate-400 hidden sm:inline">•</span>
            <span className="text-slate-600 hidden sm:inline">
              Mọi quyết định bổ nhiệm / miễn nhiệm đều được tự lưu và đồng bộ đa thiết bị tức thì.
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="text-slate-500 font-medium text-[11px]">
              {lastSyncedTime
                ? `Đồng bộ lúc ${new Date(lastSyncedTime).toLocaleTimeString('vi-VN')}`
                : `Lưu gần nhất: ${lastAutoSavedAt || 'Vừa xong'}`}
            </span>
            <button
              onClick={handleModalSync}
              disabled={isModalSyncing || cloudSyncStatus === 'syncing'}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 font-bold text-xs shadow-2xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              title="Nhấn để đồng bộ dữ liệu cán bộ lớp ngay lập tức"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-emerald-600 ${
                  isModalSyncing || cloudSyncStatus === 'syncing' ? 'animate-spin text-amber-500' : ''
                }`}
              />
              <span>
                {isModalSyncing || cloudSyncStatus === 'syncing' ? 'Đang đồng bộ...' : 'Đồng bộ ngay'}
              </span>
            </button>
          </div>
        </div>

        {/* Success Toast Notice */}
        {successToast && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-6 py-2.5 text-emerald-800 font-bold text-xs flex items-center gap-2 animate-fadeIn shrink-0">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successToast}</span>
          </div>
        )}

        {/* Role Access Security Notice */}
        <div className="bg-blue-50/80 border-b border-blue-200 px-5 sm:px-6 py-3 flex items-center justify-between text-xs text-blue-900 shrink-0">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-blue-600 shrink-0" />
            <span>
              <strong>Cơ chế bảo mật RBAC:</strong> Chỉ những học sinh có tên trong danh sách bổ nhiệm dưới đây mới có quyền mở và gửi báo cáo trong <strong>Mục Cán bộ lớp báo cáo</strong>.
            </span>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white border border-blue-200 font-bold text-[11px] text-blue-700">
            <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
            {appointedCount}/{totalRoles} vị trí đã chuẩn y
          </span>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center border-b border-slate-200 px-6 bg-slate-50/70 shrink-0">
          <button
            onClick={() => setActiveTab('positions')}
            className={`flex items-center gap-2 py-3 px-4 font-bold text-xs border-b-2 transition-all ${
              activeTab === 'positions'
                ? 'border-blue-600 text-blue-700 bg-white shadow-2xs'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Award className="w-4 h-4" />
            <span>Bổ Nhiệm Chức Danh ({appointedCount}/{totalRoles})</span>
          </button>

          <button
            onClick={() => setActiveTab('decision')}
            className={`flex items-center gap-2 py-3 px-4 font-bold text-xs border-b-2 transition-all ${
              activeTab === 'decision'
                ? 'border-blue-600 text-blue-700 bg-white shadow-2xs'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <Printer className="w-4 h-4" />
            <span>In Quyết Định Chuẩn Y</span>
          </button>

          <button
            onClick={() => setActiveTab('history')}
            className={`flex items-center gap-2 py-3 px-4 font-bold text-xs border-b-2 transition-all ${
              activeTab === 'history'
                ? 'border-blue-600 text-blue-700 bg-white shadow-2xs'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            <History className="w-4 h-4" />
            <span>Nhật Ký Bổ Nhiệm</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
          {/* TAB 1: POSITIONS & APPOINTMENTS */}
          {activeTab === 'positions' && (
            <div className="space-y-5">
              {/* Category Filter Pills */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200">
                  <button
                    onClick={() => setCategoryFilter('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      categoryFilter === 'all'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tất cả chức danh ({ALL_ROLES.length})
                  </button>
                  <button
                    onClick={() => setCategoryFilter('ban_can_su')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      categoryFilter === 'ban_can_su'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Ban Cán sự & Sao đỏ (6)
                  </button>
                  <button
                    onClick={() => setCategoryFilter('to_truong')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      categoryFilter === 'to_truong'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tổ trưởng (4)
                  </button>
                  <button
                    onClick={() => setCategoryFilter('doan_the')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      categoryFilter === 'doan_the'
                        ? 'bg-white text-slate-900 shadow-2xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Đoàn thể & Tài chính (2)
                  </button>
                </div>

                <div className="text-xs text-slate-500">
                  Click <strong className="text-blue-700">"Bổ nhiệm"</strong> hoặc <strong className="text-slate-700">"Thay đổi"</strong> để chỉ định học sinh.
                </div>
              </div>

              {/* Roles Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredRoles.map((roleDef) => {
                  const appointment = appointmentMap.get(roleDef.role);
                  const isAppointed = !!appointment;
                  const appointedStudent = isAppointed
                    ? students.find((s) => s.id === appointment.studentId)
                    : null;

                  return (
                    <div
                      key={roleDef.role}
                      className={`p-4 rounded-2xl border transition-all relative ${
                        isAppointed
                          ? 'bg-white border-blue-200 shadow-xs hover:border-blue-400'
                          : 'bg-slate-50 border-dashed border-slate-300 hover:border-slate-400'
                      }`}
                    >
                      {/* Top Role Header */}
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="text-xl p-2 rounded-xl bg-slate-100 border border-slate-200/80">
                            {roleDef.icon}
                          </span>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <h3 className="font-extrabold text-sm text-slate-900">
                                {roleDef.title}
                              </h3>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                                  isAppointed
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
                                    : 'bg-slate-200 text-slate-600 border-slate-300'
                                }`}
                              >
                                {isAppointed ? 'Đã bổ nhiệm' : 'Chưa chỉ định'}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500">{roleDef.scopeDescription}</p>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex items-center gap-1 shrink-0">
                          {isAppointed ? (
                            <>
                              <button
                                onClick={() => handleOpenAppoint(roleDef)}
                                className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 transition-colors"
                                title="Thay đổi người đảm nhiệm"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleRemoveAppointment(roleDef)}
                                className="p-1.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-600 transition-colors"
                                title="Miễn nhiệm chức danh"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          ) : (
                            <button
                              onClick={() => handleOpenAppoint(roleDef)}
                              className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-all active:scale-95"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Bổ nhiệm</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Appointed Student Info Card */}
                      {isAppointed && appointment ? (
                        <div className="mt-3 p-3 rounded-xl bg-gradient-to-r from-blue-50/80 to-indigo-50/60 border border-blue-200/80 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2.5">
                              <img
                                src={
                                  appointedStudent?.avatar ||
                                  `https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=100&auto=format&fit=crop&q=80`
                                }
                                alt={appointment.studentName}
                                className="w-8 h-8 rounded-full object-cover ring-2 ring-blue-300"
                              />
                              <div>
                                <h4 className="font-extrabold text-xs text-slate-900">
                                  {appointedStudent?.fullName || appointment.studentName}
                                </h4>
                                <span className="text-[11px] text-slate-500 font-mono">
                                  Mã: {appointedStudent?.studentCode || appointment.studentCode} • {appointedStudent?.group || appointment.group || 'Tổ 1'}
                                </span>
                              </div>
                            </div>

                            <div className="text-right">
                              <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 font-bold bg-white px-2 py-0.5 rounded-md border border-emerald-200">
                                <Unlock className="w-3 h-3 text-emerald-600" />
                                Quyền Cán bộ báo cáo
                              </span>
                              <span className="text-[10px] text-slate-600 block mt-0.5">
                                Bổ nhiệm: {appointment.appointedAt}
                              </span>
                            </div>
                          </div>

                          {/* Responsibilities */}
                          <div className="pt-2 border-t border-blue-200/60 text-[11px] text-slate-700">
                            <span className="font-bold text-slate-800">Nhiệm vụ: </span>
                            <span>{appointment.responsibilities || roleDef.defaultResponsibilities}</span>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-3 p-3 rounded-xl bg-slate-100/60 text-center">
                          <span className="text-xs text-slate-600">
                            Vị trí này đang trống. Nhấn <strong>"Bổ nhiệm"</strong> để chỉ định một học sinh phụ trách.
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: PRINTABLE DECISION */}
          {activeTab === 'decision' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between bg-blue-50 p-4 rounded-2xl border border-blue-200">
                <div>
                  <h3 className="font-extrabold text-sm text-blue-950">
                    Quyết Định Chuẩn Y Ban Cán Sự Lớp {classInfo.name}
                  </h3>
                  <p className="text-xs text-blue-700">
                    Văn bản chuẩn hành chính theo Điều lệ trường THPT (Thông tư 32/2020/TT-BGDĐT). Bạn có thể in trực tiếp hoặc lưu PDF.
                  </p>
                </div>
                <button
                  onClick={() => window.print()}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-sm transition-all active:scale-95"
                >
                  <Printer className="w-4 h-4" />
                  <span>In Văn Bản (Print / PDF)</span>
                </button>
              </div>

              {/* Printable Document Preview Paper */}
              <div className="p-8 sm:p-12 rounded-2xl bg-white border border-slate-300 shadow-md font-serif text-slate-900 max-w-3xl mx-auto space-y-6 leading-relaxed">
                {/* Header */}
                <div className="flex justify-between items-start border-b border-slate-200 pb-4">
                  <div className="text-center font-bold text-xs uppercase tracking-wider space-y-0.5">
                    <p className="text-slate-600">SỞ GIÁO DỤC VÀ ĐÀO TẠO AN GIANG</p>
                    <p className="text-slate-900 font-extrabold">{school.name.toUpperCase()}</p>
                    <p className="text-slate-600 font-normal">LỚP {classInfo.name}</p>
                    <p className="text-[11px] font-normal text-slate-500">Số: 01/QĐ-BN-11A2</p>
                  </div>

                  <div className="text-center font-bold text-xs uppercase space-y-0.5">
                    <p className="text-slate-900">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
                    <p className="underline tracking-widest text-[11px]">Độc lập - Tự do - Hạnh phúc</p>
                    <p className="text-[11px] font-normal italic text-slate-600 normal-case pt-1">
                      Quốc Thái, ngày 05 tháng 09 năm 2026
                    </p>
                  </div>
                </div>

                {/* Title */}
                <div className="text-center space-y-1 pt-2">
                  <h2 className="text-base sm:text-lg font-black uppercase tracking-wide text-slate-900">
                    QUYẾT ĐỊNH
                  </h2>
                  <h3 className="text-xs sm:text-sm font-bold uppercase text-slate-700">
                    Về việc chuẩn y Ban Cán sự và Cán bộ lớp {classInfo.name}
                  </h3>
                  <p className="text-xs italic text-slate-600 font-normal">Năm học {classInfo.academicYear}</p>
                </div>

                {/* Legal Basis */}
                <div className="text-xs text-justify space-y-1 text-slate-700 italic">
                  <p>
                    - Căn cứ Điều lệ trường trung học cơ sở, trường trung học phổ thông ban hành kèm theo Thông tư số 32/2020/TT-BGDĐT ngày 15/9/2020 của Bộ trưởng Bộ Giáo dục và Đào tạo;
                  </p>
                  <p>
                    - Căn cứ Kế hoạch năm học 2026 - 2027 của Trường THPT Quốc Thái;
                  </p>
                  <p>
                    - Căn cứ kết quả bầu cử tại Đại hội Chi đội / Đại hội Chi đoàn và sự tín nhiệm của tập thể học sinh lớp {classInfo.name};
                  </p>
                  <p>- Xét phẩm chất đạo đức, năng lực và tinh thần trách nhiệm của học sinh,</p>
                </div>

                {/* Decisions */}
                <div className="text-xs space-y-3 pt-2">
                  <p className="font-bold uppercase text-center text-slate-900">QUYẾT ĐỊNH:</p>

                  <p>
                    <strong>Điều 1.</strong> Chuẩn y Ban cán bộ lớp {classInfo.name}, năm học {classInfo.academicYear} gồm các em học sinh có tên sau đây:
                  </p>

                  <table className="w-full border-collapse border border-slate-300 text-[11px] mt-2">
                    <thead>
                      <tr className="bg-slate-100 text-slate-800">
                        <th className="border border-slate-300 p-2 text-center w-10">STT</th>
                        <th className="border border-slate-300 p-2 text-left">Chức Vụ</th>
                        <th className="border border-slate-300 p-2 text-left">Họ Và Tên</th>
                        <th className="border border-slate-300 p-2 text-center w-24">Mã Học Sinh</th>
                        <th className="border border-slate-300 p-2 text-left">Nhiệm Vụ Phân Công</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ALL_ROLES.map((r, idx) => {
                        const app = appointmentMap.get(r.role);
                        return (
                          <tr key={r.role} className="hover:bg-slate-50">
                            <td className="border border-slate-300 p-2 text-center font-mono">{idx + 1}</td>
                            <td className="border border-slate-300 p-2 font-bold text-slate-900">{r.title}</td>
                            <td className="border border-slate-300 p-2 font-semibold text-blue-900">
                              {app ? app.studentName : <span className="text-slate-600 italic">Chưa bổ nhiệm</span>}
                            </td>
                            <td className="border border-slate-300 p-2 text-center font-mono text-slate-600">
                              {app ? app.studentCode : '-'}
                            </td>
                            <td className="border border-slate-300 p-2 text-slate-700 text-[10px]">
                              {app?.responsibilities || r.defaultResponsibilities}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>

                  <p className="pt-2">
                    <strong>Điều 2.</strong> Các em học sinh có tên tại Điều 1 có nhiệm vụ và quyền hạn:
                  </p>
                  <ul className="list-disc list-inside text-slate-700 space-y-1 pl-2">
                    <li>Chịu trách nhiệm trước Giáo viên chủ nhiệm về các mặt công tác được phân công.</li>
                    <li>Đôn đốc, kiểm tra nề nếp, chuyên cần, tác phong và học tập của học sinh trong lớp.</li>
                    <li>
                      <strong>Truy cập vào hệ thống Cán bộ lớp báo cáo</strong> để ghi nhận vi phạm, đề xuất khen thưởng, chấm điểm thi đua và gửi báo cáo định kỳ cho GVCN.
                    </li>
                  </ul>

                  <p className="pt-2">
                    <strong>Điều 3.</strong> Quyết định này có hiệu lực kể từ ngày ký. Tập thể lớp {classInfo.name} và các học sinh có tên tại Điều 1 chịu trách nhiệm thi hành Quyết định này./.
                  </p>
                </div>

                {/* Signatures */}
                <div className="pt-8 flex justify-between items-start text-xs">
                  <div className="space-y-1 text-slate-600">
                    <p className="font-bold text-slate-800 italic">Nơi nhận:</p>
                    <p>- BGH Nhà trường (để báo cáo);</p>
                    <p>- Đoàn Thanh niên trường;</p>
                    <p>- Như Điều 3 (để thực hiện);</p>
                    <p>- Lưu hồ sơ lớp.</p>
                  </div>

                  <div className="text-center space-y-16">
                    <div>
                      <p className="font-bold uppercase text-slate-900">GIÁO VIÊN CHỦ NHIỆM</p>
                      <p className="text-[11px] italic text-slate-500">(Ký và ghi rõ họ tên)</p>
                    </div>
                    <div>
                      <p className="font-extrabold text-sm uppercase text-slate-900">
                        {classInfo.homeroomTeacher || 'VÕ VĂN TRIẾT'}
                      </p>
                      <p className="text-[10px] text-slate-500">THPT Quốc Thái • Lớp 11A2</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: AUDIT HISTORY */}
          {activeTab === 'history' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-sm text-slate-900">
                    Nhật Ký Bổ Nhiệm & Miễn Nhiệm Cán Bộ Lớp
                  </h3>
                  <p className="text-xs text-slate-500">
                    Ghi lại tất cả các hoạt động thay đổi nhân sự Ban cán sự của lớp {classInfo.name}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                  {appointmentLogs.length} Bản ghi
                </span>
              </div>

              {appointmentLogs.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 rounded-2xl border border-slate-200">
                  <p className="text-xs text-slate-500">Chưa có thay đổi nhân sự nào gần đây.</p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {appointmentLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3.5 rounded-2xl bg-white border border-slate-200 shadow-2xs flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold shrink-0">
                          <History className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="font-bold text-slate-900 block">{log.action}</span>
                          <span className="text-[11px] text-slate-600">{log.details}</span>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span className="font-mono text-[10px] text-slate-600 block">{log.timestamp}</span>
                        <span className="text-[10px] text-blue-700 font-bold">Thực hiện: {log.userName}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <span className="text-xs text-slate-500 hidden sm:inline">
            Học sinh được bổ nhiệm sẽ có tài khoản và quyền gửi báo cáo trong Cổng Cán bộ lớp.
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-900 text-white font-bold text-xs shadow-sm transition-all ml-auto"
          >
            Đóng Giao Diện
          </button>
        </div>
      </div>

      {/* APPOINTMENT FORM MODAL (Sub-modal) */}
      {editingRole && (
        <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/70 p-4 animate-fadeIn">
          <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-lg p-6 space-y-5">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <span className="text-2xl">{editingRole.icon}</span>
                <div>
                  <h3 className="font-black text-base text-slate-900">
                    Bổ Nhiệm: {editingRole.title}
                  </h3>
                  <p className="text-xs text-slate-500">{editingRole.scopeDescription}</p>
                </div>
              </div>
              <button
                onClick={() => setEditingRole(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Student Search & Picker */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">
                Chọn học sinh đảm nhiệm chức vụ:
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Tìm theo tên học sinh, mã HS hoặc tổ..."
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500"
                />
              </div>

              {/* Student Radio / List */}
              <div className="max-h-48 overflow-y-auto space-y-1 border border-slate-200 rounded-xl p-1.5 bg-slate-50/50">
                {searchedStudents.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedStudentId(st.id)}
                    className={`w-full p-2 rounded-lg flex items-center justify-between text-left transition-colors ${
                      selectedStudentId === st.id
                        ? 'bg-blue-600 text-white font-bold'
                        : 'hover:bg-white text-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={st.avatar}
                        alt={st.fullName}
                        className="w-7 h-7 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="text-xs block truncate font-bold">{st.fullName}</span>
                        <span
                          className={`text-[10px] block font-mono ${
                            selectedStudentId === st.id ? 'text-blue-100' : 'text-slate-400'
                          }`}
                        >
                          {st.studentCode} • {st.group}
                        </span>
                      </div>
                    </div>

                    {selectedStudentId === st.id && (
                      <Check className="w-4 h-4 text-white shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Responsibilities */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 block">
                Nhiệm vụ & Quyền hạn phân công:
              </label>
              <textarea
                rows={3}
                value={customResponsibilities}
                onChange={(e) => setCustomResponsibilities(e.target.value)}
                placeholder="Nhập nhiệm vụ cụ thể của cán sự lớp..."
                className="w-full p-3 text-xs rounded-xl border border-slate-200 focus:outline-hidden focus:ring-2 focus:ring-blue-500 leading-relaxed"
              />
              <button
                type="button"
                onClick={() => setCustomResponsibilities(editingRole.defaultResponsibilities)}
                className="text-[11px] text-blue-600 hover:underline font-semibold"
              >
                Sử dụng mẫu nhiệm vụ chuẩn của {editingRole.title}
              </button>
            </div>

            {/* Privilege Highlight */}
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                Học sinh được chọn sẽ có quyền đăng nhập và nộp báo cáo trong <strong>Mục Cán bộ lớp báo cáo</strong>.
              </span>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingRole(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmAppointment}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-sm transition-all active:scale-95"
              >
                Xác Nhận Bổ Nhiệm
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
