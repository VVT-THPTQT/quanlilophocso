import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { NotificationItem, AssignmentItem } from '../../types';
import {
  Bell,
  CheckSquare,
  PlusCircle,
  Pin,
  Calendar,
  Users,
  CheckCircle2,
  Clock,
  Send,
  X,
  FileText,
  Trash2,
  AlertTriangle,
  Filter,
  RotateCcw,
  Award,
  ShieldCheck,
  ChevronRight,
  ExternalLink,
  Printer,
} from 'lucide-react';

export const NotificationAssignmentManager: React.FC = () => {
  const {
    notifications,
    assignments,
    students,
    classInfo,
    currentUser,
    officerAppointments,
    setIsOfficerAppointmentModalOpen,
    addNotification,
    deleteNotification,
    toggleNotificationCompleted,
    addAssignment,
    toggleAssignmentComplete,
    toggleAssignmentCompleted,
    deleteAssignment,
    deleteAssignments,
    filterCompletedInfo,
    setFilterCompletedInfo,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'notifications' | 'assignments'>('notifications');

  // Modal for new announcement
  const [isNewNotifOpen, setIsNewNotifOpen] = useState(false);
  const [notifTitle, setNotifTitle] = useState('');
  const [notifContent, setNotifContent] = useState('');
  const [notifTarget, setNotifTarget] = useState<'both' | 'students' | 'parents'>('both');
  const [notifPriority, setNotifPriority] = useState<'normal' | 'high' | 'urgent'>('normal');

  // Modal for new assignment
  const [isNewAssignOpen, setIsNewAssignOpen] = useState(false);
  const [assignTitle, setAssignTitle] = useState('');
  const [assignDesc, setAssignDesc] = useState('');
  const [assignDueDate, setAssignDueDate] = useState('2026-09-05');
  const [assignTarget, setAssignTarget] = useState<'all' | 'Tổ 1' | 'Tổ 2' | 'Tổ 3' | 'Tổ 4'>('all');

  // Sub-filter tabs
  const [notifFilter, setNotifFilter] = useState<'all' | 'appointment' | 'active' | 'completed'>('all');
  const [assignmentFilter, setAssignmentFilter] = useState<'all' | 'active' | 'completed' | 'expired'>('all');
  const [assignmentToDelete, setAssignmentToDelete] = useState<AssignmentItem | null>(null);
  const [isBatchDeleteExpiredOpen, setIsBatchDeleteExpiredOpen] = useState(false);
  const [viewingAppointmentDecree, setViewingAppointmentDecree] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => {
      setToastMessage(null);
    }, 3500);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const todayStr = new Date().toISOString().split('T')[0];
  const isExpired = (dueDate: string) => Boolean(dueDate && dueDate < todayStr);

  // Check if a notification is an officer appointment decision
  const isAppointmentNotif = (n: NotificationItem) =>
    Boolean(
      n.type === 'Quyết định Bổ nhiệm' ||
      n.title?.toLowerCase().includes('bổ nhiệm') ||
      n.title?.toLowerCase().includes('quyết định') ||
      n.title?.toLowerCase().includes('miễn nhiệm')
    );

  // Notification status helper
  const isNotifCompleted = (n: NotificationItem) => Boolean(n.isCompleted || (n.expiresDate && n.expiresDate < todayStr));

  // 7-day filter rule: "Phần thông báo của giáo viên chủ nhiệm chỉ hiển thị những thông báo mới của giáo viên chủ nhiệm trong 7 ngày những thông báo lâu hơn 7 ngày không hiển thị trên app nữa."
  const isWithin7Days = (n: NotificationItem) => StorageService.isNotificationWithin7Days(n);

  const gvcnRecentNotifications = notifications.filter((n) => {
    if (notifFilter === 'appointment' && isAppointmentNotif(n)) return true;
    return isWithin7Days(n);
  });

  const appointmentNotifications = notifications.filter(isAppointmentNotif);
  const activeNotifications = gvcnRecentNotifications.filter((n) => !isNotifCompleted(n));
  const completedNotifications = gvcnRecentNotifications.filter((n) => isNotifCompleted(n));
  const hiddenOlderNotifsCount = notifications.filter((n) => !isWithin7Days(n) && !isAppointmentNotif(n)).length;

  const displayedNotifications = gvcnRecentNotifications.filter((n) => {
    const isAppt = isAppointmentNotif(n);
    if (notifFilter === 'appointment') return isAppt;
    const isDone = isNotifCompleted(n);
    // Appointments stay active for the academic year and should not be hidden by filterCompletedInfo
    if (filterCompletedInfo && isDone && notifFilter !== 'completed' && !isAppt) return false;
    if (notifFilter === 'active') return !isDone;
    if (notifFilter === 'completed') return isDone;
    return true;
  });

  // Assignment status helper
  const isAsgCompleted = (a: AssignmentItem) =>
    Boolean(a.isCompleted || (students.length > 0 && a.completedBy.length >= students.length));

  const expiredAssignments = assignments.filter((a) => isExpired(a.dueDate));
  const activeAssignments = assignments.filter((a) => !isAsgCompleted(a) && !isExpired(a.dueDate));
  const completedAssignments = assignments.filter((a) => isAsgCompleted(a));

  const displayedAssignments = assignments.filter((a) => {
    const isDone = isAsgCompleted(a);
    if (filterCompletedInfo && isDone && assignmentFilter !== 'completed') return false;
    if (assignmentFilter === 'expired') return isExpired(a.dueDate);
    if (assignmentFilter === 'active') return !isDone && !isExpired(a.dueDate);
    if (assignmentFilter === 'completed') return isDone;
    return true;
  });

  const handleConfirmDeleteAssignment = () => {
    if (!assignmentToDelete) return;
    const title = assignmentToDelete.title;
    deleteAssignment(assignmentToDelete.id);
    setAssignmentToDelete(null);
    setToastMessage(`Đã xóa nhiệm vụ "${title}" thành công.`);
  };

  const handleConfirmBatchDeleteExpired = () => {
    if (expiredAssignments.length === 0) return;
    const count = expiredAssignments.length;
    deleteAssignments(expiredAssignments.map((a) => a.id));
    setIsBatchDeleteExpiredOpen(false);
    setToastMessage(`Đã dọn dẹp ${count} nhiệm vụ cũ đã hết thời hạn thành công.`);
  };

  const handleCreateNotification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifContent.trim()) return;

    addNotification({
      classId: classInfo.id,
      title: notifTitle.trim(),
      content: notifContent.trim(),
      publishedDate: new Date().toISOString().split('T')[0],
      expiresDate: '2026-09-30',
      targetAudience: notifTarget,
      priority: notifPriority,
      author: currentUser?.fullName || 'VÕ VĂN TRIẾT (GVCN)',
    });

    setNotifTitle('');
    setNotifContent('');
    setIsNewNotifOpen(false);
  };

  const handleCreateAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignTitle.trim()) return;

    addAssignment({
      classId: classInfo.id,
      title: assignTitle.trim(),
      content: assignDesc.trim(),
      assignedDate: new Date().toISOString().split('T')[0],
      dueDate: assignDueDate,
      targetGroup: assignTarget,
    });

    setAssignTitle('');
    setAssignDesc('');
    setIsNewAssignOpen(false);
  };

  return (
    <div className="space-y-5 pb-12 text-xs text-slate-800">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
            <Bell className="w-6 h-6 text-amber-600" />
            <span>Thông Báo & Giao Nhiệm Vụ Lớp {classInfo.name}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 font-medium">
            Truyền đạt chỉ đạo của GVCN và theo dõi tiến độ hoàn thành
          </p>
        </div>

        {/* Action button */}
        <div className="flex items-center gap-2">
          {activeTab === 'notifications' ? (
            <button
              onClick={() => setIsNewNotifOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold shadow-xs transition-all active:scale-95 text-xs sm:text-sm cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 stroke-[2.5]" />
              <span>+ Đăng Thông Báo Mới</span>
            </button>
          ) : (
            <button
              onClick={() => setIsNewAssignOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-xs transition-all active:scale-95 text-xs sm:text-sm cursor-pointer"
            >
              <PlusCircle className="w-4 h-4 stroke-[2.5]" />
              <span>+ Giao Nhiệm Vụ Mới</span>
            </button>
          )}
        </div>
      </div>

      {/* GVCN Filter Mode Banner: Lọc bỏ thông tin đã thực hiện xong */}
      {currentUser?.role === 'GVCN' && (
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                filterCompletedInfo
                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                  : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}
            >
              <Filter className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-xs sm:text-sm font-bold text-slate-900">
                  Chế độ lọc bỏ thông tin đã thực hiện xong
                </h4>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    filterCompletedInfo
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}
                >
                  {filterCompletedInfo ? 'Đang lọc bỏ đã xong' : 'Hiện tất cả'}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {filterCompletedInfo
                  ? 'Đang ẩn các thông tin / nhiệm vụ đã hoàn thành hoặc hết hạn để bảng theo dõi gọn gàng.'
                  : 'Bật chế độ này để ẩn đi các thông báo và nhiệm vụ mà lớp đã thực hiện xong.'}
              </p>
            </div>
          </div>
          <button
            onClick={() => setFilterCompletedInfo(!filterCompletedInfo)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer self-start sm:self-center ${
              filterCompletedInfo
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{filterCompletedInfo ? 'Đang bật lọc bỏ đã xong' : 'Bật lọc bỏ đã xong'}</span>
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-white border border-slate-200 w-fit shadow-xs">
        <button
          onClick={() => setActiveTab('notifications')}
          className={`px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-2 text-xs cursor-pointer ${
            activeTab === 'notifications'
              ? 'bg-amber-500 text-slate-950 shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Bell className="w-4 h-4" />
          <span>Bảng Tin Thông Báo ({gvcnRecentNotifications.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('assignments')}
          className={`px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-2 text-xs cursor-pointer ${
            activeTab === 'assignments'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <CheckSquare className="w-4 h-4" />
          <span>Giao Nhiệm Vụ / Việc Cần Làm ({assignments.length})</span>
        </button>
      </div>

      {/* Tab 1: Notifications list */}
      {activeTab === 'notifications' && (
        <div className="space-y-4">
          {/* BANNER GHIM NỔI BẬT: QUYẾT ĐỊNH BỔ NHIỆM BAN CÁN SỰ LỚP CỦA GVCN */}
          <div className="p-5 sm:p-6 rounded-3xl bg-gradient-to-br from-amber-500/10 via-purple-500/10 to-blue-500/10 border-2 border-amber-300 shadow-xs relative overflow-hidden">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 text-white flex items-center justify-center shadow-md shrink-0">
                  <Award className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase bg-red-600 text-white shadow-2xs">
                      Văn bản phê chuẩn chính thức
                    </span>
                    <span className="text-[11px] text-slate-500 font-bold">
                      Số: 01/QĐ-BNS-11A2 • Năm học 2026 - 2027
                    </span>
                  </div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    Quyết Định Bổ Nhiệm Ban Cán Sự Lớp 11A2 (GVCN Võ Văn Triết)
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed font-medium">
                    Phê chuẩn danh sách Ban cán sự lớp, phân công nhiệm vụ và cấp quyền truy cập Cổng Cán Bộ Lớp để quản lý nề nếp thi đua theo Quyết định 88.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setViewingAppointmentDecree(true)}
                  className="px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>Xem toàn văn Quyết định</span>
                </button>
                {currentUser?.role === 'GVCN' && (
                  <button
                    type="button"
                    onClick={() => setIsOfficerAppointmentModalOpen(true)}
                    className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                  >
                    <span>⚙️ Quản lý bổ nhiệm</span>
                  </button>
                )}
              </div>
            </div>

            {/* Quick list of active officers */}
            {officerAppointments && officerAppointments.length > 0 && (
              <div className="mt-4 pt-3.5 border-t border-amber-200/80">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <span className="text-[11px] font-bold text-slate-700 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
                    Danh sách Cán bộ lớp đã được GVCN bổ nhiệm ({officerAppointments.length} chức danh):
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotifFilter('appointment')}
                    className="text-[11px] text-purple-700 font-bold hover:underline"
                  >
                    Lọc xem thông báo bổ nhiệm →
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {officerAppointments.map((appt) => (
                    <span
                      key={appt.id || appt.role}
                      className="px-2.5 py-1 rounded-xl bg-white/95 border border-amber-200 text-slate-800 text-[11px] font-medium flex items-center gap-1.5 shadow-2xs"
                    >
                      <strong className="text-purple-700 font-bold">{appt.role}:</strong>
                      <span>{appt.studentName}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sub-filter tabs for notifications */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setNotifFilter('all')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                  notifFilter === 'all'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                Tất cả ({gvcnRecentNotifications.length})
              </button>
              <button
                onClick={() => setNotifFilter('appointment')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer flex items-center gap-1.5 ${
                  notifFilter === 'appointment'
                    ? 'bg-purple-700 text-white shadow-xs'
                    : 'bg-white text-purple-700 hover:bg-purple-50 border border-purple-200'
                }`}
              >
                <Award className="w-3.5 h-3.5" />
                <span>Quyết định bổ nhiệm ({appointmentNotifications.length})</span>
              </button>
              <button
                onClick={() => setNotifFilter('active')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                  notifFilter === 'active'
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                ⚡ Đang thực hiện ({activeNotifications.length})
              </button>
              <button
                onClick={() => setNotifFilter('completed')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                  notifFilter === 'completed'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-emerald-700 hover:bg-emerald-50 border border-emerald-200'
                }`}
              >
                ✓ Đã thực hiện xong ({completedNotifications.length})
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200/80 px-2.5 py-1 rounded-full">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                Chỉ hiển thị trong 7 ngày gần nhất
                {hiddenOlderNotifsCount > 0 && (
                  <span className="text-amber-600 font-medium">({hiddenOlderNotifsCount} đã ẩn)</span>
                )}
              </span>
              {filterCompletedInfo && (
                <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                  <Filter className="w-3 h-3" /> Đang lọc bỏ {completedNotifications.length} thông tin đã xong
                </span>
              )}
            </div>
          </div>

          {displayedNotifications.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 shadow-xs space-y-2">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h4 className="text-sm font-bold text-slate-800">Không có thông báo nào trong danh sách</h4>
              <p className="text-xs text-slate-500">
                {filterCompletedInfo
                  ? 'Toàn bộ thông tin đã thực hiện xong! Thầy có thể tắt chế độ lọc để xem lại danh sách cũ.'
                  : 'Chưa có thông báo nào phù hợp với bộ lọc hiện tại.'}
              </p>
              {filterCompletedInfo && (
                <button
                  onClick={() => setFilterCompletedInfo(false)}
                  className="mt-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                >
                  Tắt lọc bỏ để hiện tất cả
                </button>
              )}
            </div>
          ) : (
            displayedNotifications.map((n) => {
              const done = isNotifCompleted(n);
              const isAppt = isAppointmentNotif(n);
              return (
                <div
                  key={n.id}
                  className={`p-6 rounded-3xl border shadow-xs transition-all relative ${
                    isAppt
                      ? 'bg-gradient-to-br from-amber-50/70 via-purple-50/40 to-blue-50/40 border-amber-300 ring-1 ring-amber-200'
                      : done
                      ? 'bg-slate-50/80 border-slate-200 opacity-90'
                      : n.priority === 'urgent'
                      ? 'bg-rose-50/50 border-rose-300'
                      : n.priority === 'high'
                      ? 'bg-amber-50/50 border-amber-300'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="space-y-2 pr-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{n.title}</h3>
                      {isAppt && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-purple-100 text-purple-800 border border-purple-300 flex items-center gap-1 shadow-2xs">
                          <Award className="w-3 h-3 text-purple-600" />
                          Quyết định Bổ nhiệm GVCN
                        </span>
                      )}
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        Gửi tới: {n.targetAudience === 'both' ? 'Toàn bộ lớp' : n.targetAudience === 'students' ? 'Học sinh' : 'Phụ huynh'}
                      </span>
                      {done ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          Đã thực hiện xong{n.completedAt ? ` (${n.completedAt.split(' ')[0]})` : ''}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-blue-500" />
                          {isAppt ? 'Hiệu lực cả năm học' : 'Đang triển khai'}
                        </span>
                      )}
                      {n.priority === 'urgent' && !done && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-300">
                          Khẩn
                        </span>
                      )}
                      {n.priority === 'high' && !done && !isAppt && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-800 border border-amber-300">
                          Quan trọng
                        </span>
                      )}
                    </div>

                    <p className="text-slate-700 text-xs leading-relaxed whitespace-pre-line font-medium">{n.content}</p>

                    <div className="flex flex-wrap items-center justify-between pt-3 border-t border-slate-200 text-[11px] text-slate-500 font-semibold gap-2">
                      <span>
                        Người phê chuẩn: <strong className="text-amber-800">{n.author || n.sender || 'Võ Văn Triết (GVCN)'}</strong> • Ngày: {n.publishedDate || n.date || '2026-09-07'}
                      </span>
                      <div className="flex items-center gap-2">
                        {isAppt && (
                          <button
                            type="button"
                            onClick={() => setViewingAppointmentDecree(true)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-purple-100 hover:bg-purple-200 text-purple-800 border border-purple-200 transition-all cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Xem toàn văn</span>
                          </button>
                        )}
                        {currentUser?.role === 'GVCN' && (
                          <button
                            onClick={() => toggleNotificationCompleted(n.id)}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                              n.isCompleted
                                ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200'
                            }`}
                            title={n.isCompleted ? 'Mở lại thông báo' : 'Đánh dấu thông tin đã thực hiện xong'}
                          >
                            {n.isCompleted ? <RotateCcw className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                            <span>{n.isCompleted ? 'Mở lại thông tin' : 'Đánh dấu đã thực hiện xong'}</span>
                          </button>
                        )}
                        {currentUser?.role === 'GVCN' && (
                          <button
                            onClick={() => deleteNotification(n.id)}
                            className="text-rose-600 hover:text-rose-700 transition-colors flex items-center gap-1 font-bold cursor-pointer px-2 py-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Xóa
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 2: Assignments list */}
      {activeTab === 'assignments' && (
        <div className="space-y-4">
          {/* GVCN Expired Tasks Cleanup Alert Banner */}
          {currentUser?.role === 'GVCN' && expiredAssignments.length > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-300 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-5 h-5 text-amber-700" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <span>Phát hiện {expiredAssignments.length} nhiệm vụ cũ đã hết thời hạn</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-200">
                      Cần dọn dẹp
                    </span>
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5 font-medium">
                    Các nhiệm vụ đã qua hạn chót. Thầy có thể dọn dẹp nhanh để sổ theo dõi nề nếp gọn gàng hơn.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsBatchDeleteExpiredOpen(true)}
                className="shrink-0 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs transition-all active:scale-95 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Xóa {expiredAssignments.length} nhiệm vụ hết hạn</span>
              </button>
            </div>
          )}

          {/* Sub-filter tabs */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 pb-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setAssignmentFilter('all')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                  assignmentFilter === 'all'
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                Tất cả ({assignments.length})
              </button>
              <button
                onClick={() => setAssignmentFilter('active')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                  assignmentFilter === 'active'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                ⚡ Đang thực hiện ({activeAssignments.length})
              </button>
              <button
                onClick={() => setAssignmentFilter('completed')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                  assignmentFilter === 'completed'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-emerald-700 hover:bg-emerald-50 border border-emerald-200'
                }`}
              >
                ✓ Đã hoàn thành ({completedAssignments.length})
              </button>
              <button
                onClick={() => setAssignmentFilter('expired')}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs transition-all cursor-pointer ${
                  assignmentFilter === 'expired'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-white text-rose-700 hover:bg-rose-50 border border-rose-200'
                }`}
              >
                Đã hết hạn ({expiredAssignments.length})
              </button>
            </div>
            {filterCompletedInfo && (
              <span className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                <Filter className="w-3 h-3" /> Đang lọc bỏ {completedAssignments.length} nhiệm vụ đã xong
              </span>
            )}
          </div>

          {displayedAssignments.length === 0 ? (
            <div className="p-12 text-center bg-white rounded-3xl border border-slate-200 shadow-xs space-y-2">
              <CheckSquare className="w-10 h-10 text-slate-300 mx-auto" />
              <h4 className="text-sm font-bold text-slate-700">Không có nhiệm vụ nào trong danh sách</h4>
              <p className="text-xs text-slate-500">
                {filterCompletedInfo
                  ? 'Toàn bộ nhiệm vụ đã hoàn thành hoặc hết hạn! Thầy có thể tắt lọc để xem lại.'
                  : assignmentFilter === 'expired'
                  ? 'Tuyệt vời! Không còn nhiệm vụ cũ nào bị quá hạn.'
                  : 'Chưa có nhiệm vụ nào phù hợp với bộ lọc hiện tại.'}
              </p>
              {filterCompletedInfo && (
                <button
                  onClick={() => setFilterCompletedInfo(false)}
                  className="mt-2 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all cursor-pointer"
                >
                  Tắt lọc bỏ để hiện tất cả
                </button>
              )}
            </div>
          ) : (
            displayedAssignments.map((asg) => {
              const completedCount = asg.completedBy.length;
              const progressPercent = Math.round((completedCount / (students.length || 1)) * 100);
              const expired = isExpired(asg.dueDate);
              const isDone = isAsgCompleted(asg);

              return (
                <div
                  key={asg.id}
                  className={`p-6 rounded-3xl border shadow-xs space-y-4 transition-all ${
                    isDone
                      ? 'bg-slate-50/70 border-slate-200'
                      : expired
                      ? 'bg-rose-50/20 border-rose-200/90'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                    <div className="space-y-1 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                          <CheckSquare className={`w-5 h-5 ${isDone ? 'text-emerald-600' : expired ? 'text-rose-600' : 'text-blue-600'}`} />
                          <span>{asg.title}</span>
                        </h3>
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                          Đối tượng: {asg.targetGroup}
                        </span>
                        {isDone ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            Đã thực hiện xong{asg.completedAt ? ` (${asg.completedAt.split(' ')[0]})` : ''}
                          </span>
                        ) : expired ? (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-300 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-rose-600" />
                            Đã hết hạn
                          </span>
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-blue-600" />
                            Đang tiến hành
                          </span>
                        )}
                      </div>
                      <p className="text-slate-600 text-xs font-medium leading-relaxed">{asg.content}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <div
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold w-fit ${
                          isDone
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : expired
                            ? 'bg-rose-50 text-rose-800 border-rose-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        <Clock className={`w-4 h-4 ${isDone ? 'text-emerald-600' : expired ? 'text-rose-600' : 'text-amber-700'}`} />
                        <span>Hạn chót: {asg.dueDate}</span>
                      </div>

                      {/* GVCN Mark Completed Action */}
                      {currentUser?.role === 'GVCN' && (
                        <button
                          onClick={() => toggleAssignmentCompleted(asg.id)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs ${
                            asg.isCompleted
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/20'
                          }`}
                          title={asg.isCompleted ? 'Mở lại nhiệm vụ này' : 'Đánh dấu nhiệm vụ này đã thực hiện xong'}
                        >
                          {asg.isCompleted ? <RotateCcw className="w-3.5 h-3.5" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                          <span>{asg.isCompleted ? 'Mở lại nhiệm vụ' : 'Đánh dấu đã xong'}</span>
                        </button>
                      )}

                      {/* GVCN Delete Assignment Action */}
                      {currentUser?.role === 'GVCN' && (
                        <button
                          onClick={() => setAssignmentToDelete(asg)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-2xs ${
                            expired
                              ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-rose-600/20'
                              : 'bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-700 border border-slate-200 hover:border-rose-200'
                          }`}
                          title={expired ? 'Xóa nhiệm vụ cũ đã hết thời hạn' : 'Xóa nhiệm vụ này'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>{expired ? 'Xóa nhiệm vụ hết hạn' : 'Xóa'}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1.5 pt-3 border-t border-slate-200">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-500 font-semibold">Tiến độ hoàn thành:</span>
                      <span className="font-bold text-emerald-700">
                        {completedCount} / {students.length} học sinh ({progressPercent}%)
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden border border-slate-200">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all duration-500"
                        style={{ width: `${progressPercent}%` }}
                      ></div>
                    </div>
                  </div>

                  {/* Quick toggle completion for test */}
                  <div className="pt-2 flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] text-slate-500 mr-1 font-bold">Học sinh đã nộp:</span>
                    {students.slice(0, 8).map((st) => {
                      const isDone = asg.completedBy.some((c: any) => (typeof c === 'string' ? c === st.id : c.studentId === st.id));
                      return (
                        <button
                          key={st.id}
                          onClick={() => toggleAssignmentComplete(asg.id, st.id)}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                            isDone
                              ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                              : 'bg-slate-100 text-slate-600 border border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {isDone ? '✓' : '+'} {st.fullName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Modal: New Notification */}
      {isNewNotifOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4 animate-fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Bell className="w-5 h-5 text-amber-600" />
                <span>Đăng Thông Báo Mới</span>
              </h3>
              <button onClick={() => setIsNewNotifOpen(false)} className="p-1 rounded-full text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNotification} className="space-y-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1">TIÊU ĐỀ THÔNG BÁO *</label>
                <input
                  type="text"
                  value={notifTitle}
                  onChange={(e) => setNotifTitle(e.target.value)}
                  placeholder="VD: Lịch thi giữa kỳ II, Họp phụ huynh..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-semibold outline-none focus:border-blue-500 focus:bg-white"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">ĐỐI TƯỢNG NHẬN TIN</label>
                  <select
                    value={notifTarget}
                    onChange={(e) => setNotifTarget(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold outline-none focus:border-blue-500"
                  >
                    <option value="both">Toàn bộ lớp</option>
                    <option value="students">Chỉ Học sinh</option>
                    <option value="parents">Chỉ Phụ huynh</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">MỨC ĐỘ ƯU TIÊN</label>
                  <select
                    value={notifPriority}
                    onChange={(e) => setNotifPriority(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold outline-none focus:border-blue-500"
                  >
                    <option value="normal">Bình thường</option>
                    <option value="high">Quan trọng</option>
                    <option value="urgent">Khẩn cấp</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">NỘI DUNG THÔNG BÁO *</label>
                <textarea
                  value={notifContent}
                  onChange={(e) => setNotifContent(e.target.value)}
                  rows={4}
                  placeholder="Nhập nội dung chi tiết..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 outline-none focus:border-blue-500 focus:bg-white font-medium"
                  required
                ></textarea>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsNewNotifOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
                >
                  Đăng Thông Báo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Assignment */}
      {isNewAssignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4 animate-fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <CheckSquare className="w-5 h-5 text-blue-600" />
                <span>Giao Nhiệm Vụ Mới</span>
              </h3>
              <button onClick={() => setIsNewAssignOpen(false)} className="p-1 rounded-full text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateAssignment} className="space-y-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1">TÊN NHIỆM VỤ / CÔNG VIỆC *</label>
                <input
                  type="text"
                  value={assignTitle}
                  onChange={(e) => setAssignTitle(e.target.value)}
                  placeholder="VD: Trực nhật tuần 25, Nộp slide thuyết trình Lịch sử..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-semibold outline-none focus:border-blue-500 focus:bg-white"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1">ĐỐI TƯỢNG GIAO</label>
                  <select
                    value={assignTarget}
                    onChange={(e) => setAssignTarget(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold outline-none focus:border-blue-500"
                  >
                    <option value="all">Toàn bộ lớp 11A2</option>
                    <option value="Tổ 1">Tổ 1</option>
                    <option value="Tổ 2">Tổ 2</option>
                    <option value="Tổ 3">Tổ 3</option>
                    <option value="Tổ 4">Tổ 4</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-bold mb-1">HẠN HOÀN THÀNH</label>
                  <input
                    type="date"
                    value={assignDueDate}
                    onChange={(e) => setAssignDueDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold outline-none focus:border-blue-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1">CHI TIẾT YÊU CẦU</label>
                <textarea
                  value={assignDesc}
                  onChange={(e) => setAssignDesc(e.target.value)}
                  rows={3}
                  placeholder="Mô tả cụ thể yêu cầu và cách thức nộp..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 outline-none focus:border-blue-500 focus:bg-white font-medium"
                ></textarea>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsNewAssignOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
                >
                  Giao Nhiệm Vụ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Confirm Delete Single Assignment */}
      {assignmentToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-md p-6 shadow-2xl space-y-4 animate-fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-600" />
                <span>Xác Nhận Xóa Nhiệm Vụ</span>
              </h3>
              <button
                onClick={() => setAssignmentToDelete(null)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-700 font-medium">
                Thầy có chắc chắn muốn xóa nhiệm vụ sau khỏi sổ theo dõi lớp không?
              </p>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div className="font-bold text-slate-900 text-sm">{assignmentToDelete.title}</div>
                <div className="text-slate-600">{assignmentToDelete.content}</div>
                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                  <span className="px-2 py-0.5 rounded-md bg-slate-200 text-slate-700 font-bold">
                    Đối tượng: {assignmentToDelete.targetGroup}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md font-bold ${
                      isExpired(assignmentToDelete.dueDate)
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    Hạn chót: {assignmentToDelete.dueDate}{' '}
                    {isExpired(assignmentToDelete.dueDate) ? '(Đã hết hạn)' : ''}
                  </span>
                </div>
              </div>

              <p className="text-[11px] text-amber-700 bg-amber-50 p-2.5 rounded-xl border border-amber-200 font-medium">
                ⚠️ Nhiệm vụ này sẽ được xóa hoàn toàn và đồng bộ tới toàn bộ thiết bị và học sinh trong lớp.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setAssignmentToDelete(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmDeleteAssignment}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs transition-all active:scale-95 cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Xóa Nhiệm Vụ</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirm Batch Delete Expired Assignments */}
      {isBatchDeleteExpiredOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/60 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-lg p-6 shadow-2xl space-y-4 animate-fade-in">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Trash2 className="w-5 h-5 text-rose-600" />
                <span>Xóa Các Nhiệm Vụ Cũ Đã Hết Hạn ({expiredAssignments.length})</span>
              </h3>
              <button
                onClick={() => setIsBatchDeleteExpiredOpen(false)}
                className="p-1 rounded-full text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-700 font-medium">
                Xác nhận dọn dẹp các nhiệm vụ đã quá hạn chót dưới đây khỏi sổ theo dõi lớp:
              </p>

              <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                {expiredAssignments.map((asg) => (
                  <div
                    key={asg.id}
                    className="p-3 rounded-xl bg-rose-50/50 border border-rose-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{asg.title}</div>
                      <div className="text-[11px] text-slate-500">Đối tượng: {asg.targetGroup}</div>
                    </div>
                    <div className="text-rose-700 font-bold text-[11px] shrink-0 bg-rose-100 px-2 py-0.5 rounded-md">
                      Hạn: {asg.dueDate}
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-[11px] text-slate-500 font-medium italic">
                Sau khi xóa, danh sách công việc của học sinh sẽ được làm mới, giúp các em tập trung vào những nhiệm vụ đang diễn ra.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsBatchDeleteExpiredOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                onClick={handleConfirmBatchDeleteExpired}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs transition-all active:scale-95 cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-4 h-4" />
                <span>Xác Nhận Xóa {expiredAssignments.length} Nhiệm Vụ Hết Hạn</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Xem toàn văn Quyết định Bổ nhiệm Ban Cán sự Lớp */}
      {viewingAppointmentDecree && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/70 backdrop-blur-xs">
          <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl animate-fade-in overflow-hidden">
            {/* Header with Print / Close */}
            <div className="flex items-center justify-between p-4 px-6 border-b border-slate-200 bg-slate-50">
              <div className="flex items-center gap-2 text-purple-800 font-extrabold text-sm">
                <Award className="w-5 h-5 text-amber-500" />
                <span>Văn Bản Phê Chuẩn Chính Thức Của GVCN</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In quyết định</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewingAppointmentDecree(false)}
                  className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Document Content formatted as official Vietnamese Decree */}
            <div className="p-6 sm:p-8 overflow-y-auto space-y-6 font-serif text-slate-900 leading-relaxed text-sm bg-[#fafafa]">
              {/* Quốc hiệu & Tiêu ngữ */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b-2 border-slate-300 text-center sm:text-left">
                <div>
                  <p className="font-bold text-xs uppercase tracking-wide">SỞ GD&ĐT QUẢNG TRỊ</p>
                  <p className="font-extrabold text-sm uppercase">TRƯỜNG THPT QUỐC THÁI</p>
                  <p className="font-bold text-xs text-purple-900">TẬP THỂ LỚP 11A2</p>
                  <p className="text-[11px] text-slate-500 italic mt-1">Số: 01/QĐ-BNS-11A2</p>
                </div>
                <div className="text-center sm:text-right">
                  <p className="font-bold text-xs uppercase tracking-wider">CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</p>
                  <p className="font-bold text-xs underline decoration-1 underline-offset-4">Độc lập - Tự do - Hạnh phúc</p>
                  <p className="text-[11px] text-slate-500 italic mt-2">Quốc Thái, ngày 07 tháng 09 năm 2026</p>
                </div>
              </div>

              {/* Tiêu đề quyết định */}
              <div className="text-center space-y-1.5 pt-2">
                <h2 className="text-lg sm:text-xl font-black uppercase text-slate-950 font-sans tracking-wide">
                  QUYẾT ĐỊNH
                </h2>
                <h3 className="text-sm sm:text-base font-bold italic text-slate-800">
                  Về việc chuẩn y kết quả bầu cử và bổ nhiệm Ban Cán sự Lớp 11A2<br />Năm học 2026 - 2027
                </h3>
                <p className="text-xs font-bold uppercase text-purple-950 pt-1">
                  GIÁO VIÊN CHỦ NHIỆM LỚP 11A2
                </p>
              </div>

              {/* Căn cứ pháp lý */}
              <div className="space-y-1.5 text-xs text-slate-700 italic">
                <p>— Căn cứ Điều lệ trường Trung học Phổ thông ban hành kèm theo Thông tư 32/2020/TT-BGDĐT của Bộ Giáo dục và Đào tạo;</p>
                <p>— Căn cứ Quyết định phân công nhiệm vụ Giáo viên chủ nhiệm năm học 2026 - 2027 của Hiệu trưởng Trường THPT Quốc Thái;</p>
                <p>— Căn cứ Quyết định số 88/QĐ-THPTQT ngày 30/08/2026 về việc ban hành Quy chế tính điểm thi đua và rèn luyện nề nếp học sinh;</p>
                <p>— Căn cứ kết quả phiên họp đại hội bầu cử Ban Cán sự Lớp 11A2 đầu năm học 2026 - 2027;</p>
                <p>— Xét phẩm chất đạo đức, tinh thần trách nhiệm và năng lực cán bộ của các em học sinh,</p>
              </div>

              {/* Quyết định */}
              <div className="space-y-4 pt-2 font-sans text-xs">
                <p className="font-serif font-bold text-center text-sm uppercase">QUYẾT ĐỊNH:</p>

                <div className="space-y-2">
                  <p className="font-bold text-slate-900">
                    <span className="text-purple-800">Điều 1.</span> Chuẩn y kết quả bầu cử và chính thức bổ nhiệm các em học sinh có tên sau đây giữ chức vụ trong Ban Cán sự Lớp 11A2 năm học 2026 - 2027:
                  </p>

                  <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs font-sans">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-100 text-slate-800 font-bold border-b border-slate-200 text-[11px]">
                        <tr>
                          <th className="p-2.5">Chức vụ</th>
                          <th className="p-2.5">Họ và tên</th>
                          <th className="p-2.5">Mã HS</th>
                          <th className="p-2.5">Nhiệm vụ trọng tâm</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {officerAppointments && officerAppointments.length > 0 ? (
                          officerAppointments.map((appt) => (
                            <tr key={appt.id || appt.role} className="hover:bg-purple-50/40">
                              <td className="p-2.5 font-bold text-purple-900">{appt.role}</td>
                              <td className="p-2.5 font-bold text-slate-900">{appt.studentName}</td>
                              <td className="p-2.5 text-slate-500 font-mono text-[11px]">{appt.studentCode}</td>
                              <td className="p-2.5 text-slate-600 text-[11px]">
                                {appt.role.includes('Lớp trưởng')
                                  ? 'Chỉ đạo toàn diện, đại diện lớp, điều hành sinh hoạt lớp'
                                  : appt.role.includes('học tập')
                                  ? 'Truy bài 15 phút, theo dõi bài tập, hỗ trợ học nhóm'
                                  : appt.role.includes('kỷ luật')
                                  ? 'Theo dõi chuyên cần, trang phục, duy trì kỷ cương tự quản'
                                  : appt.role.includes('phong trào')
                                  ? 'Phụ trách văn nghệ, thể dục thể thao, hoạt động Đoàn'
                                  : appt.role.includes('lao động')
                                  ? 'Phân công trực nhật vệ sinh, bảo quản cơ sở vật chất'
                                  : appt.role.includes('Bí thư')
                                  ? 'Quản lý sổ đoàn viên, phong trào thanh niên chi đoàn'
                                  : appt.role.includes('Thủ quỹ')
                                  ? 'Quản lý quỹ lớp, công khai tài chính minh bạch'
                                  : appt.role.includes('thi đua') || appt.role.includes('Sao đỏ')
                                  ? 'Chấm điểm thi đua, theo dõi chéo, kiểm tra tác phong'
                                  : 'Theo dõi thành viên trong tổ, đôn đốc học tập và vệ sinh'}
                              </td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={4} className="p-4 text-center text-slate-500 italic">
                              Đang tải danh sách cán bộ lớp...
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="space-y-1">
                  <p className="font-bold text-slate-900">
                    <span className="text-purple-800">Điều 2.</span> Quyền hạn và phân quyền hệ thống:
                  </p>
                  <p className="text-slate-700 pl-4">
                    Các học sinh có tên tại Điều 1 được cấp tài khoản Cán bộ lớp để đăng nhập Cổng Cán Bộ Lớp, có quyền điểm danh chuyên cần, lập biên bản ghi nhận vi phạm / tuyên dương theo đúng Quyết định 88 và gửi báo cáo định kỳ cho GVCN.
                  </p>
                </div>

                <div className="space-y-1">
                  <p className="font-bold text-slate-900">
                    <span className="text-purple-800">Điều 3.</span> Quyết định này có hiệu lực thi hành kể từ ngày ký cho đến hết năm học 2026 - 2027. Toàn thể học sinh lớp 11A2 có trách nhiệm chấp hành sự điều hành của Ban cán sự lớp.
                  </p>
                </div>
              </div>

              {/* Chữ ký GVCN & Nơi nhận */}
              <div className="pt-6 border-t border-slate-300 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-sans">
                <div className="space-y-1 text-[11px] text-slate-600">
                  <p className="font-bold uppercase text-slate-700">Nơi nhận:</p>
                  <p>• BGH Trường THPT Quốc Thái (báo cáo);</p>
                  <p>• Đoàn trường THPT Quốc Thái;</p>
                  <p>• Ban Cán sự Lớp 11A2 (thực hiện);</p>
                  <p>• Quý Phụ huynh & HS 11A2 (để biết);</p>
                  <p>• Lưu: Hồ sơ GVCN.</p>
                </div>

                <div className="text-center sm:text-right space-y-1">
                  <p className="font-bold uppercase text-slate-900 text-xs">GIÁO VIÊN CHỦ NHIỆM</p>
                  <p className="text-[11px] text-slate-500 italic">(Đã ký và phê chuẩn)</p>
                  <div className="pt-8 font-black text-sm text-purple-900">
                    Thầy Võ Văn Triết
                  </div>
                </div>
              </div>
            </div>

            {/* Modal footer */}
            <div className="p-4 px-6 border-t border-slate-200 bg-white flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Hiệu lực thi hành: <strong>Năm học 2026 - 2027</strong>
              </span>
              <button
                type="button"
                onClick={() => setViewingAppointmentDecree(false)}
                className="px-5 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow-xs transition-all cursor-pointer"
              >
                Đóng văn bản
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast notification feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-3 bg-slate-900 text-white rounded-2xl shadow-2xl border border-slate-700 text-xs animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="font-semibold">{toastMessage}</span>
          <button
            onClick={() => setToastMessage(null)}
            className="ml-2 p-1 text-slate-400 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};
