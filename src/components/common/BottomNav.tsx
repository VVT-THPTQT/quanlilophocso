import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  LayoutDashboard,
  Users,
  ClipboardCheck,
  Trophy,
  MoreHorizontal,
  AlertTriangle,
  Star,
  Bell,
  CheckSquare,
  BarChart3,
  HeartHandshake,
  Settings,
  ShieldAlert,
  ShieldCheck,
  X,
  BookOpen,
  GraduationCap,
  FileSpreadsheet,
  Cloud,
  RefreshCw,
  PlusCircle,
} from 'lucide-react';

interface BottomNavProps {
  onOpenAddScore?: () => void;
  onOpenAddViolation?: () => void;
  onOpenAddAchievement?: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  onOpenAddScore,
  onOpenAddViolation,
  onOpenAddAchievement,
}) => {
  const {
    activeTab,
    setActiveTab,
    activeRole,
    isCurrentUserOfficer,
    syncCloudNow,
    cloudSyncStatus,
    lastSyncedTime,
    violations,
    achievements,
  } = useApp();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  const isPendingStatus = (s?: string) => {
    if (!s) return false;
    const l = s.toLowerCase().trim();
    return l === 'chờ gvcn duyệt' || l === 'chờ xử lý' || l === 'chờ duyệt' || l.includes('chờ');
  };
  const pendingOfficerCount = [...(violations || []), ...(achievements || [])].filter((r) => isPendingStatus(r.status)).length;

  const handleManualSync = async () => {
    setIsSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await syncCloudNow();
      setSyncFeedback(res.message || 'Đã đồng bộ dữ liệu mới nhất thành công!');
      setTimeout(() => setSyncFeedback(null), 3500);
    } catch {
      setSyncFeedback('Không thể kết nối máy chủ đồng bộ.');
      setTimeout(() => setSyncFeedback(null), 3500);
    } finally {
      setIsSyncing(false);
    }
  };

  // Primary bottom tabs for mobile based on role
  let primaryTabs = [
    { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard },
    { id: 'officer_portal', label: 'Cán bộ lớp', icon: ShieldCheck },
    { id: 'guide', label: 'Hướng dẫn', icon: BookOpen },
    { id: 'attendance', label: 'Điểm danh', icon: ClipboardCheck },
    { id: 'competition', label: 'Thi đua', icon: Trophy },
  ];

  if (activeRole === 'CANBOLOP') {
    primaryTabs = [
      { id: 'officer_portal', label: 'Báo cáo', icon: ShieldCheck },
      { id: 'attendance', label: 'Điểm danh', icon: ClipboardCheck },
      { id: 'competition', label: 'Thi đua', icon: Trophy },
      { id: 'students', label: 'Học sinh', icon: Users },
      { id: 'notifications', label: 'Thông báo', icon: Bell },
    ];
  } else if (activeRole === 'HOCSINH') {
    primaryTabs = [
      { id: 'student_portal', label: 'Cá nhân', icon: GraduationCap },
      ...(isCurrentUserOfficer
        ? [
            { id: 'officer_portal', label: 'Báo cáo', icon: ShieldCheck },
            { id: 'attendance', label: 'Điểm danh', icon: ClipboardCheck },
          ]
        : []),
      { id: 'competition', label: 'Thi đua', icon: Trophy },
      { id: 'assignments', label: 'Nhiệm vụ', icon: CheckSquare },
      { id: 'notifications', label: 'Thông báo', icon: Bell },
    ];
  } else if (activeRole === 'BCH') {
    primaryTabs = [
      { id: 'bch_portal', label: 'BCH & Cờ đỏ', icon: ShieldCheck },
      { id: 'competition', label: 'Bảng điểm', icon: Trophy },
      { id: 'reports', label: 'Báo cáo', icon: BarChart3 },
      { id: 'notifications', label: 'Thông báo', icon: Bell },
    ];
  }

  const allMenus = [
    { id: 'dashboard', label: 'Tổng quan', icon: LayoutDashboard, category: 'Chính' },
    { id: 'officer_portal', label: 'Báo cáo Cán bộ lớp & Sao đỏ', icon: ShieldCheck, category: 'Chính' },
    { id: 'guide', label: 'Hướng dẫn GVCN', icon: BookOpen, category: 'Chính' },
    { id: 'students', label: 'Quản lý Học sinh', icon: Users, category: 'Chính' },
    { id: 'gradebook', label: 'Sổ điểm các môn (TT22)', icon: FileSpreadsheet, category: 'Chính' },
    { id: 'attendance', label: 'Điểm danh hàng ngày', icon: ClipboardCheck, category: 'Chính' },
    { id: 'competition', label: 'Hệ thống Thi đua', icon: Trophy, category: 'Chính' },
    { id: 'violations', label: 'Ghi nhận Vi phạm', icon: AlertTriangle, category: 'Nề nếp' },
    { id: 'achievements', label: 'Khen thưởng & Thành tích', icon: Star, category: 'Nề nếp' },
    { id: 'notifications', label: 'Bảng Thông báo', icon: Bell, category: 'Tương tác' },
    { id: 'assignments', label: 'Giao Nhiệm vụ', icon: CheckSquare, category: 'Tương tác' },
    { id: 'reports', label: 'Báo cáo & Xuất Excel/PDF', icon: BarChart3, category: 'Thống kê' },
    { id: 'parents', label: 'Danh bạ Phụ huynh', icon: HeartHandshake, category: 'Kết nối' },
    { id: 'settings', label: 'Cài đặt quy chế lớp', icon: Settings, category: 'Hệ thống' },
    { id: 'account', label: 'Tài khoản & Firebase', icon: ShieldAlert, category: 'Hệ thống' },
  ];

  return (
    <>
      {/* Mobile Drawer Modal for full 12 menus */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-slate-900/40 backdrop-blur-sm lg:hidden animate-fade-in">
          <div className="bg-white border-t border-slate-200 rounded-t-3xl p-5 max-h-[80vh] overflow-y-auto space-y-4 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600">
                  <Trophy className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-extrabold text-slate-900 uppercase tracking-tight">Tất cả chức năng ({activeRole})</h3>
              </div>
              <button
                onClick={() => setIsDrawerOpen(false)}
                className="p-1.5 rounded-full bg-slate-100 text-slate-600 hover:text-slate-900 hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cloud Sync & Multi-Device Update Card for Mobile */}
            <div className="p-3.5 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cloud className="w-4 h-4 text-blue-600" />
                  <span className="text-xs font-bold text-slate-900">Đồng Bộ Dữ Liệu Máy Tính ⇄ Điện Thoại</span>
                </div>
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                  cloudSyncStatus === 'synced' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                }`}>
                  {cloudSyncStatus === 'synced' ? 'Đã kết nối' : 'Sẵn sàng'}
                </span>
              </div>
              <p className="text-[11px] text-slate-600">
                {lastSyncedTime
                  ? `Đồng bộ lần cuối: ${new Date(lastSyncedTime).toLocaleTimeString('vi-VN')} (${new Date(lastSyncedTime).toLocaleDateString('vi-VN')})`
                  : 'Bấm nút dưới để nạp dữ liệu mới nhất từ máy tính sang điện thoại ngay lập tức.'}
              </p>
              {syncFeedback && (
                <div className="p-2 rounded-xl bg-emerald-100 text-emerald-900 text-xs font-bold animate-fade-in flex items-center gap-1.5">
                  <span>✓</span>
                  <span>{syncFeedback}</span>
                </div>
              )}
              <button
                type="button"
                onClick={handleManualSync}
                disabled={isSyncing}
                className="w-full py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-98 text-white font-black text-xs shadow-md shadow-blue-500/20 flex items-center justify-center gap-2 cursor-pointer transition-all disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>{isSyncing ? 'Đang đồng bộ từ máy chủ...' : 'CẬP NHẬT ĐỒNG BỘ DỮ LIỆU NGAY'}</span>
              </button>
            </div>

            {/* Quick Points Entry Shortcuts for Mobile */}
            <div className="space-y-1.5">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">Lối tắt ghi nhận điểm nhanh:</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsDrawerOpen(false);
                    if (onOpenAddAchievement) onOpenAddAchievement();
                  }}
                  className="p-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 flex items-center gap-2 text-xs font-bold transition-all cursor-pointer"
                >
                  <Star className="w-4 h-4 fill-emerald-600 text-emerald-600 shrink-0" />
                  <div className="text-left">
                    <div className="font-extrabold text-[11px]">+ ĐIỂM CỘNG</div>
                    <div className="text-[9px] text-emerald-700">Khen thưởng học sinh</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsDrawerOpen(false);
                    if (onOpenAddViolation) onOpenAddViolation();
                  }}
                  className="p-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-900 flex items-center gap-2 text-xs font-bold transition-all cursor-pointer"
                >
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                  <div className="text-left">
                    <div className="font-extrabold text-[11px]">- ĐIỂM TRỪ</div>
                    <div className="text-[9px] text-rose-700">Vi phạm nề nếp</div>
                  </div>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {allMenus.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setIsDrawerOpen(false);
                    }}
                    className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-2xl border text-center transition-all ${
                      isActive
                        ? 'bg-blue-600 border-blue-600 text-white shadow-md shadow-blue-600/30 font-bold'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                    <span className="text-[11px] font-medium line-clamp-2 leading-tight">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Compact Mobile Bottom Navigation Bar */}
      <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white border-t border-slate-200 shadow-[0_-2px_10px_rgba(15,23,42,0.06)] px-2 py-1.5 safe-area-pb">
        <div className="flex items-center justify-around">
          {primaryTabs.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-lg transition-colors ${
                  isActive
                    ? 'text-[#0B5ED7] font-bold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <div
                  className={`p-1.5 rounded-lg transition-colors relative ${
                    isActive ? 'bg-[#0B5ED7] text-white' : ''
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.id === 'officer_portal' && pendingOfficerCount > 0 && (
                    <span className="absolute -top-1 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-600 text-white font-bold text-[9px] tabular-nums flex items-center justify-center ring-2 ring-white">
                      {pendingOfficerCount}
                    </span>
                  )}
                </div>
                <span className="text-[10px] tracking-tight mt-0.5">{item.label}</span>
              </button>
            );
          })}

          {/* More Drawer Button */}
          <button
            onClick={() => setIsDrawerOpen(true)}
            className="flex flex-col items-center justify-center py-1 px-2.5 rounded-lg text-slate-600 hover:text-slate-900"
          >
            <div className="p-1.5 rounded-lg bg-slate-100 border border-slate-200/80">
              <MoreHorizontal className="w-4 h-4" />
            </div>
            <span className="text-[10px] tracking-tight mt-0.5 font-medium">Thêm</span>
          </button>
        </div>
      </div>
    </>
  );
};
