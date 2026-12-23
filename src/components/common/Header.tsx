import React from 'react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { formatFriendlyFirestoreError } from '../../firebase';
import { MultiDeviceSyncModal } from './MultiDeviceSyncModal';
import {
  Bell,
  LogOut,
  ShieldCheck,
  Cloud,
  CloudOff,
  AlertTriangle,
  Loader2,
  UserCog,
  KeyRound,
  Menu,
  GraduationCap,
  CheckCircle2,
} from 'lucide-react';

interface HeaderProps {
  onOpenNotifications?: () => void;
  onOpenLogin?: () => void;
  onOpenMobileMenu?: () => void;
}

const TAB_LABELS: Record<string, string> = {
  dashboard: 'Tổng quan lớp học',
  attendance: 'Điểm danh nề nếp',
  competition: 'Bảng xếp hạng thi đua',
  officer_portal: 'Báo cáo Cán bộ lớp',
  gradebook: 'Sổ điểm các môn (TT22)',
  scores: 'Sổ điểm các môn (TT22)',
  students: 'Danh sách học sinh & Tổ',
  violations: 'Sổ ghi nhận vi phạm',
  achievements: 'Khen thưởng & Tuyên dương',
  reports: 'Sổ báo cáo & Thống kê',
  notifications: 'Thông báo lớp',
  assignments: 'Giao nhiệm vụ',
  parents: 'Sổ liên lạc phụ huynh',
  guide: 'Sổ tay hướng dẫn QĐ 88',
  passwords: 'Quản lý mật khẩu',
  settings: 'Cài đặt quy chế lớp',
  account: 'Tài khoản & Đồng bộ',
  student_portal: 'Hồ sơ học sinh',
  bgh_portal: 'Tổng quan Ban Giám Hiệu',
  bch_portal: 'Cổng BCH Đoàn & Cờ đỏ',
  admin_portal: 'Quản trị hệ thống',
};

export const Header: React.FC<HeaderProps> = ({ onOpenNotifications, onOpenMobileMenu }) => {
  const {
    currentUser,
    activeRole,
    logout,
    classInfo,
    school,
    notifications,
    violations,
    achievements,
    setIsClassOfficerModalOpen,
    activeTab,
    setActiveTab,
    cloudSyncStatus,
    syncCloudNow,
    firebaseSyncStatus,
    lastSyncedTime,
    lastAutoSavedAt,
    setIsTeacherProfileModalOpen,
    setIsAdminPasswordModalOpen,
  } = useApp();

  const [isHeaderSyncing, setIsHeaderSyncing] = React.useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = React.useState(false);
  const [syncMeta, setSyncMeta] = React.useState(() => StorageService.getSyncMeta());
  const [isOffline, setIsOffline] = React.useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false
  );

  React.useEffect(() => {
    const refreshMeta = () => setSyncMeta(StorageService.getSyncMeta());
    const onOnline = () => {
      setIsOffline(false);
      refreshMeta();
    };
    const onOffline = () => {
      setIsOffline(true);
      refreshMeta();
    };
    window.addEventListener('so_thi_dua_cloud_syncing', refreshMeta);
    window.addEventListener('so_thi_dua_cloud_pushed', refreshMeta);
    window.addEventListener('so_thi_dua_storage_synced', refreshMeta);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('so_thi_dua_cloud_syncing', refreshMeta);
      window.removeEventListener('so_thi_dua_cloud_pushed', refreshMeta);
      window.removeEventListener('so_thi_dua_storage_synced', refreshMeta);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const handleHeaderSync = () => {
    setSyncMeta(StorageService.getSyncMeta());
    setIsSyncModalOpen(true);
  };

  const isServerCloudPersistent = Boolean(
    syncMeta.persistent === true &&
      (syncMeta.storage === 'redis' ||
        syncMeta.storage === 'vercel-blob' ||
        syncMeta.storage === 'firebase-rtdb')
  );
  const isFirebaseLive = Boolean(firebaseSyncStatus?.connected && firebaseSyncStatus?.isAuthorized);
  const friendlyFirebaseError = firebaseSyncStatus?.error
    ? formatFriendlyFirestoreError(firebaseSyncStatus.error)
    : null;

  const serverSaveState: 'saving' | 'saved' | 'warning' | 'error' | 'idle' = (() => {
    if (isOffline) return 'error';
    if (isHeaderSyncing || cloudSyncStatus === 'syncing' || firebaseSyncStatus?.syncing) return 'saving';
    if (isServerCloudPersistent) return 'saved';
    if (firebaseSyncStatus?.quotaExceeded) return 'warning';
    if (isFirebaseLive && !friendlyFirebaseError) return 'saved';
    if (syncMeta.persistent === false || syncMeta.storage === 'vercel-tmp') return 'warning';
    if (cloudSyncStatus === 'error' || friendlyFirebaseError) return 'error';
    if (cloudSyncStatus === 'synced' || syncMeta.status === 'synced') return 'saved';
    return 'idle';
  })();

  const formattedLastSaved =
    firebaseSyncStatus?.lastSyncedAt
      ? new Date(firebaseSyncStatus.lastSyncedAt).toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : lastSyncedTime
      ? new Date(lastSyncedTime).toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : syncMeta.lastSyncedAt
      ? new Date(syncMeta.lastSyncedAt).toLocaleTimeString('vi-VN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : lastAutoSavedAt || null;

  const serverStatusMeta = (() => {
    switch (serverSaveState) {
      case 'saving':
        return {
          label: 'Đang lưu...',
          dotClass: 'bg-[#0B5ED7] animate-pulse',
          btnClass: 'bg-blue-50/90 text-[#0B5ED7] border-blue-200 hover:bg-blue-100/80',
          tooltip: 'Đang lưu và đồng bộ dữ liệu lên đám mây...',
        };
      case 'saved':
        return {
          label: isServerCloudPersistent || isFirebaseLive ? 'Cloud Sync' : 'Đã lưu server',
          dotClass: 'bg-emerald-500',
          btnClass: 'bg-emerald-50/70 text-emerald-800 border-emerald-200 hover:bg-emerald-100/70',
          tooltip: isServerCloudPersistent
            ? `Đang đồng bộ đa thiết bị trên Vercel (${
                syncMeta.storage === 'redis'
                  ? 'Upstash Redis'
                  : syncMeta.storage === 'vercel-blob'
                  ? 'Vercel Blob'
                  : 'Cloud DB'
              })${formattedLastSaved ? ` • Cập nhật lúc ${formattedLastSaved}` : ''}`
            : isFirebaseLive
            ? `Đã kết nối Firebase Cloud (${firebaseSyncStatus.userEmail}) • Đã nén dữ liệu tiết kiệm hạn mức${
                formattedLastSaved ? ` • Cập nhật lúc ${formattedLastSaved}` : ''
              }`
            : formattedLastSaved
            ? `Dữ liệu đã lưu thành công lên server lúc ${formattedLastSaved} — Nhấn để mở trung tâm đồng bộ`
            : 'Dữ liệu đã lưu thành công lên server — Nhấn để mở trung tâm đồng bộ',
        };
      case 'warning':
        return {
          label: firebaseSyncStatus?.quotaExceeded ? 'Hết hạn mức ngày' : 'Bật đồng bộ Cloud',
          dotClass: 'bg-amber-500 animate-pulse',
          btnClass: 'bg-amber-50 text-amber-900 border-amber-300 hover:bg-amber-100/80',
          tooltip: firebaseSyncStatus?.quotaExceeded
            ? friendlyFirebaseError || 'Đã tạm hết hạn mức đồng bộ miễn phí trong ngày. Dữ liệu vẫn được lưu an toàn trên thiết bị.'
            : 'Nhấn để đăng nhập Google và bật đồng bộ đa thiết bị qua Firebase Cloud Firestore',
        };
      case 'error':
        return {
          label: isOffline ? 'Ngoại tuyến' : 'Chưa lưu server',
          dotClass: 'bg-rose-500 animate-pulse',
          btnClass: 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100',
          tooltip: isOffline
            ? 'Mất kết nối mạng — Dữ liệu đang lưu tạm trên máy và sẽ tự đồng bộ khi có mạng'
            : friendlyFirebaseError || syncMeta.warning || 'Chưa lưu được lên server — Nhấn để thử đồng bộ lại',
        };
      default:
        return {
          label: 'Chờ đồng bộ',
          dotClass: 'bg-slate-400',
          btnClass: 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50',
          tooltip: 'Nhấn để mở trung tâm đồng bộ đa thiết bị...',
        };
    }
  })();

  const unreadCount = (notifications || [])
    .filter((n) => StorageService.isNotificationWithin7Days(n))
    .filter(
      (n) => !currentUser || !(n.readBy && Array.isArray(n.readBy) && n.readBy.includes(currentUser.id))
    ).length;

  const isPendingStatus = (s?: string) => {
    if (!s) return false;
    const l = s.toLowerCase().trim();
    return l === 'chờ gvcn duyệt' || l === 'chờ xử lý' || l === 'chờ duyệt' || l.includes('chờ');
  };

  const pendingOfficerCount = [...(violations || []), ...(achievements || [])].filter((r) =>
    isPendingStatus(r.status)
  ).length;

  const getRoleLabel = () => {
    switch (activeRole) {
      case 'GVCN':
        return 'Giáo viên chủ nhiệm';
      case 'CANBOLOP':
        return currentUser?.officerRole || 'Cán bộ lớp';
      case 'HOCSINH':
        return 'Học sinh';
      case 'PHUHUYNH':
        return 'Phụ huynh';
      case 'BGH':
        return 'Ban Giám Hiệu';
      case 'BCH':
        return 'BCH Đoàn trường';
      case 'ADMIN':
        return 'Quản trị viên';
      default:
        return 'Người dùng';
    }
  };

  const currentSectionTitle = TAB_LABELS[activeTab] || 'Quản lý lớp học';

  const handleJumpToOfficerReports = () => {
    if (activeRole === 'CANBOLOP') {
      setActiveTab('officer_portal');
    } else if (activeRole === 'GVCN') {
      setActiveTab('dashboard');
      setTimeout(() => {
        const el = document.getElementById('pending-officer-reports-section');
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
          el.classList.add('ring-2', 'ring-[#0B5ED7]');
          setTimeout(() => el.classList.remove('ring-2', 'ring-[#0B5ED7]'), 2000);
        } else {
          setActiveTab('officer_portal');
        }
      }, 120);
    } else {
      setIsClassOfficerModalOpen(true);
    }
  };

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200/90 px-4 sm:px-6 flex items-center justify-between gap-4 select-none">
      {/* Left: Mobile Menu Trigger + Pedagogical Breadcrumb */}
      <div className="flex items-center gap-3 min-w-0">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="lg:hidden p-2 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer shrink-0"
            aria-label="Mở menu điều hướng"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}

        {/* Mobile mini crest */}
        <div className="lg:hidden w-8 h-8 rounded-lg bg-[#0B5ED7] text-white flex items-center justify-center shrink-0">
          <GraduationCap className="w-4 h-4" />
        </div>

        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 truncate">
            <span className="truncate">{school?.name || 'Trường THPT Quốc Thái'}</span>
            <span className="text-slate-300">/</span>
            <span className="text-[#0B5ED7] font-semibold whitespace-nowrap">
              Lớp {classInfo.name || '11A2'}
            </span>
            <span className="hidden md:inline text-slate-300">·</span>
            <span className="hidden md:inline whitespace-nowrap">
              Năm học {classInfo.academicYear || '2026 - 2027'}
            </span>
          </div>
          <h1 className="text-sm sm:text-[15px] font-bold text-slate-900 tracking-tight truncate">
            {currentSectionTitle}
          </h1>
        </div>
      </div>

      {/* Right: Streamlined Essential Actions */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {/* Pending Officer Reports Shortcut */}
        {(activeRole === 'GVCN' || activeRole === 'CANBOLOP') && (
          <button
            type="button"
            onClick={handleJumpToOfficerReports}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              pendingOfficerCount > 0
                ? 'bg-amber-50 hover:bg-amber-100/80 border-amber-300 text-amber-950'
                : 'bg-blue-50/70 hover:bg-blue-100/70 border-blue-200 text-[#0B5ED7]'
            }`}
            title={
              activeRole === 'GVCN'
                ? `Xem ${pendingOfficerCount} báo cáo từ Ban cán sự lớp chờ duyệt`
                : 'Mở Cổng Báo cáo Cán bộ lớp'
            }
          >
            <ShieldCheck className={`w-3.5 h-3.5 ${pendingOfficerCount > 0 ? 'text-amber-700' : 'text-[#0B5ED7]'}`} />
            <span className="hidden sm:inline">
              {pendingOfficerCount > 0 ? 'Chờ duyệt' : 'Báo cáo CBL'}
            </span>
            {pendingOfficerCount > 0 && (
              <span className="px-1.5 py-0.5 rounded bg-amber-600 text-white text-[10px] font-bold tabular-nums leading-none">
                {pendingOfficerCount}
              </span>
            )}
          </button>
        )}

        {/* Server Save Status Indicator */}
        <button
          type="button"
          onClick={handleHeaderSync}
          disabled={isHeaderSyncing}
          aria-live="polite"
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${serverStatusMeta.btnClass}`}
          title={serverStatusMeta.tooltip}
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${serverStatusMeta.dotClass}`} />
          {serverSaveState === 'saving' ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#0B5ED7] shrink-0" />
          ) : serverSaveState === 'saved' ? (
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          ) : serverSaveState === 'warning' ? (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          ) : serverSaveState === 'error' ? (
            <CloudOff className="w-3.5 h-3.5 text-rose-600 shrink-0" />
          ) : (
            <Cloud className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          )}
          <span className="hidden sm:inline">{serverStatusMeta.label}</span>
          {serverSaveState === 'saved' && formattedLastSaved && (
            <span className="hidden xl:inline text-[10px] font-medium text-emerald-700/80 tabular-nums">
              {formattedLastSaved.slice(0, 5)}
            </span>
          )}
        </button>

        {/* Notifications Bell */}
        <button
          type="button"
          onClick={() => {
            if (onOpenNotifications) {
              onOpenNotifications();
            } else {
              setActiveTab('notifications');
            }
          }}
          className="relative p-2 rounded-lg bg-white hover:bg-slate-50 border border-slate-200 text-slate-600 hover:text-[#0B5ED7] transition-colors cursor-pointer"
          title="Thông báo lớp"
          aria-label="Thông báo lớp"
        >
          <Bell className="w-4 h-4" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-rose-600 text-white rounded-full text-[10px] font-bold tabular-nums flex items-center justify-center ring-2 ring-white">
              {unreadCount}
            </span>
          )}
        </button>

        {/* Divider */}
        <div className="hidden sm:block h-6 w-px bg-slate-200 mx-0.5" />

        {/* Profile / Password Quick Action */}
        {currentUser?.role === 'GVCN' && (
          <button
            type="button"
            onClick={() => setIsTeacherProfileModalOpen(true)}
            className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 hover:border-blue-200 text-slate-700 hover:text-[#0B5ED7] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            title="Cập nhật thông tin GVCN"
          >
            <UserCog className="w-3.5 h-3.5 text-[#0B5ED7]" />
            <span>Hồ sơ GVCN</span>
          </button>
        )}

        {currentUser?.role === 'ADMIN' && (
          <button
            type="button"
            onClick={() => setIsAdminPasswordModalOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 border border-blue-200 text-[#0B5ED7] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            title="Đổi mật khẩu Quản trị viên"
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Đổi MK Admin</span>
          </button>
        )}

        {/* User Name & Role Text (Clean, unboxed) */}
        <div className="hidden md:flex flex-col items-end leading-tight pl-1">
          <span className="text-xs font-bold text-slate-900 truncate max-w-[160px]">
            {currentUser?.fullName}
          </span>
          <span className="text-[11px] font-medium text-slate-500 truncate max-w-[160px]">
            {getRoleLabel()}
          </span>
        </div>

        {/* Logout */}
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 text-slate-600 hover:text-rose-700 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
          title="Đăng xuất / Chuyển vai trò"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Đăng xuất</span>
        </button>
      </div>

      {/* Multi-Device & Multimedia Sync Center Modal */}
      <MultiDeviceSyncModal
        isOpen={isSyncModalOpen}
        onClose={() => setIsSyncModalOpen(false)}
      />
    </header>
  );
};
