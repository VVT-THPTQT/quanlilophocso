import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import {
  LayoutDashboard,
  Users,
  ClipboardCheck,
  Trophy,
  AlertTriangle,
  Star,
  Bell,
  CheckSquare,
  BarChart3,
  HeartHandshake,
  Settings,
  ShieldAlert,
  GraduationCap,
  Building2,
  FileSpreadsheet,
  BookOpen,
  ShieldCheck,
  KeyRound,
  Award,
  UserCog,
  Search,
  X,
  Cloud,
} from 'lucide-react';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
  onTabChange?: (tab: string) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen = false, onClose, onTabChange }) => {
  const {
    activeTab,
    setActiveTab,
    activeRole,
    classInfo,
    currentUser,
    students,
    violations,
    achievements,
    isCurrentUserOfficer,
    setIsOfficerAppointmentModalOpen,
    setIsTeacherProfileModalOpen,
    setIsFirebaseModalOpen,
    school,
  } = useApp();

  const [menuQuery, setMenuQuery] = useState('');

  const isPendingStatus = (s?: string) => {
    if (!s) return false;
    const l = s.toLowerCase().trim();
    return l === 'chờ gvcn duyệt' || l === 'chờ xử lý' || l === 'chờ duyệt' || l.includes('chờ');
  };

  const pendingCount = [...violations, ...achievements].filter((r) => isPendingStatus(r.status)).length;
  const pendingAppealsCount = violations.filter((v) => v.appealed && (!v.appealStatus || v.appealStatus === 'pending')).length;

  interface MenuItem {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string | number;
    badgeTone?: 'blue' | 'amber' | 'neutral';
  }

  interface MenuSection {
    title: string;
    items: MenuItem[];
  }

  const getMenuSections = (): MenuSection[] => {
    if (activeRole === 'CANBOLOP') {
      return [
        {
          title: 'Điểm danh & Báo cáo',
          items: [
            { id: 'officer_portal', label: 'Cổng Cán bộ lớp', icon: ShieldCheck, badge: pendingCount > 0 ? pendingCount : undefined, badgeTone: 'amber' },
            { id: 'attendance', label: 'Điểm danh lớp / tổ', icon: ClipboardCheck },
          ],
        },
        {
          title: 'Thi đua & Học sinh',
          items: [
            { id: 'competition', label: 'Bảng xếp hạng thi đua', icon: Trophy },
            { id: 'students', label: 'Danh sách học sinh', icon: Users, badge: students.length || classInfo.totalStudents, badgeTone: 'neutral' },
          ],
        },
        {
          title: 'Thông tin & Hướng dẫn',
          items: [
            { id: 'notifications', label: 'Thông báo lớp', icon: Bell },
            { id: 'guide', label: 'Sổ tay hướng dẫn', icon: BookOpen },
          ],
        },
      ];
    }

    if (activeRole === 'HOCSINH') {
      return [
        {
          title: 'Không gian cá nhân',
          items: [
            { id: 'student_portal', label: 'Hồ sơ của tôi', icon: GraduationCap },
            ...(isCurrentUserOfficer
              ? [
                  { id: 'officer_portal', label: 'Cán bộ lớp báo cáo', icon: ShieldCheck, badge: currentUser?.officerRole || 'Cán sự', badgeTone: 'blue' as const },
                  { id: 'attendance', label: 'Điểm danh lớp / tổ', icon: ClipboardCheck },
                ]
              : []),
          ],
        },
        {
          title: 'Nề nếp & Học tập',
          items: [
            { id: 'competition', label: 'Bảng xếp hạng thi đua', icon: Trophy },
            { id: 'assignments', label: 'Nhiệm vụ của tôi', icon: CheckSquare },
            { id: 'notifications', label: 'Thông báo lớp', icon: Bell },
          ],
        },
      ];
    }

    if (activeRole === 'BGH') {
      return [
        {
          title: 'Quản lý toàn trường',
          items: [
            { id: 'bgh_portal', label: 'Tổng quan toàn trường', icon: Building2 },
            { id: 'passwords', label: 'Cấp & Đổi mật khẩu', icon: KeyRound },
          ],
        },
        {
          title: 'Học tập & Thi đua',
          items: [
            { id: 'gradebook', label: 'Sổ điểm các môn', icon: FileSpreadsheet },
            { id: 'reports', label: 'Báo cáo & Thống kê', icon: BarChart3 },
            { id: 'competition', label: 'Thi đua các lớp', icon: Trophy },
          ],
        },
      ];
    }

    if (activeRole === 'BCH') {
      return [
        {
          title: 'Đoàn trường & Cờ đỏ',
          items: [
            { id: 'bch_portal', label: 'Cổng BCH & Cờ đỏ', icon: ShieldCheck, badge: pendingAppealsCount > 0 ? pendingAppealsCount : undefined, badgeTone: 'amber' },
          ],
        },
        {
          title: 'Thi đua & Báo cáo',
          items: [
            { id: 'competition', label: 'Bảng xếp hạng tuần', icon: Trophy },
            { id: 'reports', label: 'Báo cáo & Xuất điểm', icon: BarChart3 },
            { id: 'notifications', label: 'Thông báo Đoàn trường', icon: Bell },
          ],
        },
      ];
    }

    if (activeRole === 'ADMIN') {
      return [
        {
          title: 'Quản trị hệ thống',
          items: [
            { id: 'admin_portal', label: 'Quản trị hệ thống', icon: Settings },
            { id: 'passwords', label: 'Quản lý mật khẩu', icon: KeyRound },
            { id: 'gradebook', label: 'Sổ điểm các môn', icon: FileSpreadsheet },
            { id: 'dashboard', label: 'Xem cổng GVCN', icon: LayoutDashboard },
          ],
        },
        {
          title: 'Dữ liệu & Lưu trữ',
          items: [
            { id: 'reports', label: 'Xuất dữ liệu & Backup', icon: BarChart3 },
            { id: 'account', label: 'Cấu hình đám mây', icon: ShieldAlert },
          ],
        },
      ];
    }

    // Default: GVCN Pedagogical Menu (VNEDU Standard)
    return [
      {
        title: 'Quản lý lớp học',
        items: [
          { id: 'dashboard', label: 'Tổng quan lớp học', icon: LayoutDashboard },
          { id: 'attendance', label: 'Điểm danh nề nếp', icon: ClipboardCheck },
          { id: 'officer_portal', label: 'Báo cáo Cán bộ lớp', icon: ShieldCheck, badge: pendingCount > 0 ? pendingCount : undefined, badgeTone: 'amber' },
          { id: 'gradebook', label: 'Sổ điểm các môn (TT22)', icon: FileSpreadsheet },
        ],
      },
      {
        title: 'Thi đua & Học sinh',
        items: [
          { id: 'competition', label: 'Bảng xếp hạng thi đua', icon: Trophy },
          { id: 'students', label: 'Học sinh & Sơ đồ tổ', icon: Users, badge: students.length || classInfo.totalStudents, badgeTone: 'neutral' },
          { id: 'violations', label: 'Sổ ghi nhận vi phạm', icon: AlertTriangle },
          { id: 'achievements', label: 'Khen thưởng & Tuyên dương', icon: Star },
        ],
      },
      {
        title: 'Báo cáo & Kết nối',
        items: [
          { id: 'reports', label: 'Sổ báo cáo & Thống kê', icon: BarChart3 },
          { id: 'notifications', label: 'Thông báo lớp', icon: Bell },
          { id: 'assignments', label: 'Giao nhiệm vụ', icon: CheckSquare },
          { id: 'parents', label: 'Sổ liên lạc phụ huynh', icon: HeartHandshake },
          { id: 'guide', label: 'Sổ tay hướng dẫn QĐ 88', icon: BookOpen },
        ],
      },
      {
        title: 'Thiết lập lớp',
        items: [
          { id: 'passwords', label: 'Cấp mật khẩu học sinh', icon: KeyRound },
          { id: 'settings', label: 'Cài đặt quy chế lớp', icon: Settings },
          { id: 'account', label: 'Tài khoản & Đồng bộ', icon: ShieldAlert },
        ],
      },
    ];
  };

  const sections = getMenuSections();

  const filteredSections = useMemo(() => {
    const q = menuQuery.trim().toLowerCase();
    if (!q) return sections;
    return sections
      .map((sec) => ({
        ...sec,
        items: sec.items.filter(
          (item) =>
            item.label.toLowerCase().includes(q) ||
            sec.title.toLowerCase().includes(q)
        ),
      }))
      .filter((sec) => sec.items.length > 0);
  }, [sections, menuQuery]);

  const handleSelectTab = (tabId: string) => {
    if (onTabChange) {
      onTabChange(tabId);
    } else {
      setActiveTab(tabId);
    }
    if (onClose) onClose();
  };

  const getInitials = (name?: string) => {
    if (!name) return 'VT';
    const parts = name.trim().split(' ');
    if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200/90 select-none">
      {/* VNEDU Pedagogical Brand Block */}
      <div className="h-16 px-4 bg-[#0B5ED7] text-white flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => handleSelectTab(activeRole === 'HOCSINH' ? 'student_portal' : activeRole === 'CANBOLOP' ? 'officer_portal' : 'dashboard')}
          className="flex items-center gap-3 min-w-0 text-left cursor-pointer focus:outline-none"
        >
          <div className="w-9 h-9 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="text-[13px] font-extrabold tracking-tight leading-tight uppercase truncate">
              Quản Lý Lớp Học Số
            </div>
            <div className="text-[11px] text-blue-100 font-medium truncate mt-0.5">
              {school.name || 'THPT Quốc Thái'} · Lớp {classInfo.name || '11A2'}
            </div>
          </div>
        </button>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
            aria-label="Đóng thanh điều hướng"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Quick Menu Search */}
      <div className="px-3.5 pt-3.5 pb-2 border-b border-slate-100 shrink-0">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={menuQuery}
            onChange={(e) => setMenuQuery(e.target.value)}
            placeholder="Tìm nhanh chức năng..."
            className="w-full pl-8 pr-7 py-2 rounded-lg bg-[#F4F7FB] border border-slate-200/90 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:border-[#0B5ED7] focus:ring-2 focus:ring-blue-100 outline-none transition-all"
          />
          {menuQuery && (
            <button
              type="button"
              onClick={() => setMenuQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Xóa từ khóa tìm kiếm"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Vertical Navigation Links */}
      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {filteredSections.length === 0 ? (
          <div className="px-3 py-6 text-center text-xs text-slate-500">
            Không tìm thấy mục "{menuQuery}"
          </div>
        ) : (
          filteredSections.map((section, sIdx) => (
            <div key={sIdx} className="space-y-1">
              <div className="px-2.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {section.title}
              </div>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectTab(item.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0B5ED7] text-white font-semibold shadow-[0_1px_2px_rgba(11,94,215,0.28)]'
                          : 'text-slate-700 font-medium hover:bg-blue-50/70 hover:text-[#0B5ED7]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-[17px] h-[17px] shrink-0 ${
                            isActive ? 'text-white' : 'text-slate-500'
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>

                      {item.badge !== undefined && (
                        <span
                          className={`text-[11px] px-1.5 py-0.5 rounded font-bold tabular-nums shrink-0 leading-none ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : item.badgeTone === 'amber'
                              ? 'bg-amber-100 text-amber-900'
                              : item.badgeTone === 'blue'
                              ? 'bg-blue-100 text-[#0B5ED7]'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}

        {/* Quick GVCN Management Links */}
        {activeRole === 'GVCN' && !menuQuery && (
          <div className="pt-3 border-t border-slate-100 space-y-1">
            <div className="px-2.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Thao tác nhanh GVCN
            </div>
            <button
              type="button"
              onClick={() => {
                setIsOfficerAppointmentModalOpen(true);
                if (onClose) onClose();
              }}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] font-medium text-slate-700 hover:bg-blue-50/70 hover:text-[#0B5ED7] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Award className="w-[17px] h-[17px] text-[#0B5ED7]" />
                <span>Bổ nhiệm Cán bộ lớp</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsTeacherProfileModalOpen(true);
                if (onClose) onClose();
              }}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] font-medium text-slate-700 hover:bg-blue-50/70 hover:text-[#0B5ED7] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <UserCog className="w-[17px] h-[17px] text-[#0B5ED7]" />
                <span>Hồ sơ & TT GVCN</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setIsFirebaseModalOpen(true);
                if (onClose) onClose();
              }}
              className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-[13px] font-medium text-slate-700 hover:bg-blue-50/70 hover:text-[#0B5ED7] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Cloud className="w-[17px] h-[17px] text-slate-500" />
                <span>Cấu hình Firebase</span>
              </span>
            </button>
          </div>
        )}
      </div>

      {/* User Identity Footer */}
      <div className="p-3 border-t border-slate-200/80 bg-[#F8FAFD] shrink-0">
        <div
          onClick={() => activeRole === 'GVCN' && setIsTeacherProfileModalOpen(true)}
          className={`flex items-center gap-2.5 p-2 rounded-xl border border-slate-200/80 bg-white ${
            activeRole === 'GVCN' ? 'cursor-pointer hover:border-[#0B5ED7]/40 transition-colors' : ''
          }`}
          title={activeRole === 'GVCN' ? 'Nhấn để chỉnh sửa thông tin GVCN' : undefined}
        >
          <div className="w-9 h-9 rounded-lg bg-[#0B5ED7] text-white font-bold text-xs flex items-center justify-center shrink-0">
            {getInitials(currentUser?.fullName)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-slate-900 truncate">
              {currentUser?.fullName || 'Võ Văn Triết'}
            </p>
            <p className="text-[11px] text-slate-500 font-medium truncate">
              {activeRole === 'GVCN' ? `GVCN Lớp ${classInfo.name || '11A2'}` : `Vai trò: ${activeRole}`}
            </p>
          </div>
        </div>
        <div className="mt-2 px-1 flex items-center justify-between text-[11px] text-slate-500">
          <span className="truncate">Năm học {classInfo.academicYear || '2026 - 2027'}</span>
          <span className="font-mono font-bold text-[#0B5ED7] tabular-nums">{classInfo.classCode}</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Full-Height Vertical Sidebar */}
      <aside className="hidden lg:block w-[264px] shrink-0 sticky top-0 h-screen z-30">
        {sidebarContent}
      </aside>

      {/* Mobile / Tablet Slide-Over Sidebar Drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={onClose}
          />
          <aside className="relative w-[280px] max-w-[85vw] h-full z-10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
