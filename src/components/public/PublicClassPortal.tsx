import React, { useState, useMemo } from 'react';
import { StorageService } from '../../services/storage';
import { getStudentStatsMap, sortStudentsByDisciplineAndBonus } from '../../utils/studentRanking';
import {
  ClassInfo,
  NotificationItem,
  AssignmentItem,
  Student,
  UserRole,
} from '../../types';
import {
  Megaphone,
  Bell,
  Calendar,
  Award,
  BookOpen,
  Phone,
  Mail,
  MapPin,
  Clock,
  CheckCircle2,
  AlertTriangle,
  Search,
  Share2,
  Sparkles,
  ShieldCheck,
  Users,
  ChevronRight,
  ExternalLink,
  Flame,
  Filter,
  UserCheck,
  GraduationCap,
  MessageSquare,
  FileText,
  X,
  Printer,
} from 'lucide-react';

interface PublicClassPortalProps {
  selectedClass: ClassInfo;
  allClasses: ClassInfo[];
  onSelectClass: (cls: ClassInfo) => void;
  notifications: NotificationItem[];
  assignments: AssignmentItem[];
  students: Student[];
  onOpenLoginRole: (role: UserRole) => void;
  onScrollToLogin: () => void;
}

export const PublicClassPortal: React.FC<PublicClassPortalProps> = ({
  selectedClass,
  allClasses,
  onSelectClass,
  notifications,
  assignments,
  students,
  onOpenLoginRole,
  onScrollToLogin,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeDetailNotice, setActiveDetailNotice] = useState<NotificationItem | null>(null);

  // Filter notifications relevant to this class or global (only within 7 days)
  const classNotifications = useMemo(() => {
    return notifications
      .filter((n) => StorageService.isNotificationWithin7Days(n))
      .filter(
        (n) =>
          n.isGlobal ||
          !n.classId ||
          n.classId === selectedClass.id ||
          (selectedClass.id === 'cls-11a2' && (!n.classId || n.classId === 'cls-11a2'))
      );
  }, [notifications, selectedClass.id]);

  // Filter by category and search
  const filteredNotifications = useMemo(() => {
    return classNotifications.filter((n) => {
      const matchSearch =
        !searchQuery.trim() ||
        n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        n.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (n.author && n.author.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchSearch) return false;

      if (selectedCategory === 'all') return true;
      if (selectedCategory === 'urgent') return n.priority === 'urgent' || n.priority === 'high';
      if (selectedCategory === 'parents') return n.targetAudience === 'parents' || n.targetAudience === 'both';
      if (selectedCategory === 'discipline')
        return (
          n.type?.toLowerCase().includes('nề nếp') ||
          n.title.toLowerCase().includes('nề nếp') ||
          n.title.toLowerCase().includes('trang phục')
        );
      if (selectedCategory === 'study')
        return (
          n.type?.toLowerCase().includes('học tập') ||
          n.title.toLowerCase().includes('học tập') ||
          n.title.toLowerCase().includes('ôn tập') ||
          n.title.toLowerCase().includes('thi')
        );
      if (selectedCategory === 'labor')
        return (
          n.type?.toLowerCase().includes('trực nhật') ||
          n.title.toLowerCase().includes('trực nhật') ||
          n.title.toLowerCase().includes('vệ sinh')
        );
      return true;
    });
  }, [classNotifications, searchQuery, selectedCategory]);

  // Top exemplary students (Hoa điểm 10 / Gương việc tốt: Không vi phạm và nhiều điểm cộng nhất)
  const topStudents = useMemo(() => {
    const vios = StorageService.getViolations();
    const achs = StorageService.getAchievements();
    const logs = StorageService.getCompetitionLogs();
    const statsMap = getStudentStatsMap(students, vios, achs, logs);
    return sortStudentsByDisciplineAndBonus(students, statsMap, (s) => s.totalScore ?? 100).slice(0, 5);
  }, [students]);

  // Priority badge helper
  const renderPriorityBadge = (priority?: string) => {
    switch (priority) {
      case 'urgent':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
            <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-pulse"></span>
            Thông báo Khẩn
          </span>
        );
      case 'high':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
            <AlertTriangle className="w-3 h-3 text-amber-600" />
            Quan trọng
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-800 border border-blue-200">
            <Bell className="w-3 h-3 text-blue-600" />
            Tin nề nếp lớp
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Class Switcher Ribbon */}
      <div className="bg-white/90 backdrop-blur-md p-2 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-100 mb-2">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-600" />
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              Chọn Lớp Để Xem Bảng Tin GVCN:
            </span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">
            {allClasses.length} lớp trực thuộc trường
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 px-1 scrollbar-thin">
          {allClasses.map((cls) => {
            const isSelected = cls.id === selectedClass.id;
            return (
              <button
                key={cls.id}
                type="button"
                onClick={() => onSelectClass(cls)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all flex items-center gap-2 cursor-pointer ${
                  isSelected
                    ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/30 ring-2 ring-blue-400/40'
                    : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200/80 hover:border-slate-300'
                }`}
              >
                <span>Lớp {cls.name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                    isSelected ? 'bg-blue-700 text-blue-100' : 'bg-slate-200 text-slate-600'
                  }`}
                >
                  GVCN: {cls.homeroomTeacher?.split(' ').slice(-1)[0]}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Homeroom Teacher Card */}
      <div className="bg-gradient-to-br from-white via-blue-50/40 to-indigo-50/50 rounded-3xl border border-blue-200/80 p-5 sm:p-6 shadow-sm relative overflow-hidden">
        {/* Subtle decorative glow */}
        <div className="absolute top-0 right-0 w-64 h-64 bg-blue-400/10 rounded-full blur-3xl pointer-events-none -mr-20 -mt-20"></div>

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 relative z-10">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-tr from-blue-700 via-indigo-600 to-purple-600 text-white flex flex-col items-center justify-center font-black shadow-md shadow-blue-600/20 shrink-0 ring-4 ring-white">
              <span className="text-xl sm:text-2xl">👨‍🏫</span>
              <span className="text-[10px] tracking-wider uppercase opacity-90">GVCN</span>
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-[11px] font-bold border border-blue-200">
                  Phụ trách Lớp {selectedClass.name}
                </span>
                <span className="text-xs text-slate-500 font-medium">
                  Phòng: <strong className="text-slate-800 font-semibold">{selectedClass.room}</strong> • Sĩ số: <strong className="text-slate-800 font-semibold">{selectedClass.totalStudents || students.length} em</strong>
                </span>
              </div>

              <h2 className="text-lg sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>{selectedClass.homeroomTeacher}</span>
                <span title="Giáo viên chủ nhiệm chính thức" className="inline-flex items-center text-blue-600">
                  <CheckCircle2 className="w-5 h-5 text-blue-600 fill-blue-50" />
                </span>
              </h2>

              <p className="text-xs text-slate-600 flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Phone className="w-3.5 h-3.5 text-blue-600" />
                  <a
                    href={`tel:${selectedClass.teacherPhone}`}
                    className="hover:underline font-bold text-slate-800"
                  >
                    {selectedClass.teacherPhone || '0919566710'}
                  </a>
                </span>
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Mail className="w-3.5 h-3.5 text-blue-600" />
                  <a
                    href={`mailto:${selectedClass.teacherEmail}`}
                    className="hover:underline text-slate-700"
                  >
                    {selectedClass.teacherEmail || 'votrietqt@gmail.com'}
                  </a>
                </span>
              </p>
            </div>
          </div>

          {/* Quick action buttons for parents and students */}
          <div className="flex flex-wrap sm:flex-col items-stretch gap-2 shrink-0 border-t md:border-t-0 md:border-l border-blue-200/60 pt-3 md:pt-0 md:pl-5">
            <button
              type="button"
              onClick={() => onOpenLoginRole('PHUHUYNH')}
              className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs shadow-xs flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
            >
              <span>👨‍👩‍👧 Phụ Huynh Tra Cứu Sổ Liên Lạc</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => onOpenLoginRole('CANBOLOP')}
              className="flex-1 sm:flex-initial px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer"
            >
              <span>🛡️ Cán Bộ Lớp Báo Cáo Nề Nếp</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Homeroom Teacher's Welcome / Quote */}
        <div className="mt-4 pt-3.5 border-t border-blue-200/60 bg-white/80 p-3.5 rounded-2xl border border-blue-100 flex items-start gap-3 text-xs text-slate-700">
          <MessageSquare className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-bold text-slate-900 block">
              Lời dặn dò đầu tuần từ Giáo viên chủ nhiệm:
            </span>
            <p className="italic text-slate-600 leading-relaxed">
              "{selectedClass.slogan || `Chào mừng Quý Phụ huynh và các em học sinh đến với trang thông tin nề nếp lớp ${selectedClass.name}. Kính mong Quý Phụ huynh cùng đồng hành với GVCN trong việc theo dõi chuyên cần, trang phục và rèn luyện đạo đức để các em ngày càng hoàn thiện bản thân!`}"
            </p>
          </div>
        </div>
      </div>

      {/* 3. BẢNG TIN THÔNG BÁO & DẶN DÒ CỦA GVCN */}
      <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center font-bold">
              <Megaphone className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                <span>BẢNG TIN THÔNG BÁO CỦA GIÁO VIÊN CHỦ NHIỆM</span>
                <span className="px-2 py-0.5 rounded-full bg-purple-100 text-purple-800 text-[11px] font-bold">
                  {filteredNotifications.length} tin
                </span>
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                Cập nhật thông tin nề nếp, kế hoạch học tập, thi đua và dặn dò của GVCN {selectedClass.homeroomTeacher}
              </p>
            </div>
          </div>

          {/* Real-time search box */}
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm kiếm thông báo, từ khóa..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:bg-white transition-all font-medium"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs"
              >
                ✕
              </button>
            )}
          </div>
        </div>

        {/* Category filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
          {[
            { id: 'all', label: 'Tất cả' },
            { id: 'urgent', label: '🚨 Khẩn / Quan trọng' },
            { id: 'discipline', label: '👔 Nề nếp & Trang phục' },
            { id: 'study', label: '📚 Học tập & Ôn thi' },
            { id: 'labor', label: '🧹 Trực nhật & Lao động' },
            { id: 'parents', label: '👨‍👩‍👧 Dành cho Phụ huynh' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedCategory(tab.id)}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all whitespace-nowrap cursor-pointer ${
                selectedCategory === tab.id
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Notification Cards List */}
        {filteredNotifications.length === 0 ? (
          <div className="py-12 text-center text-slate-400 space-y-2">
            <Bell className="w-10 h-10 mx-auto text-slate-300" />
            <p className="text-sm font-semibold text-slate-600">
              Không tìm thấy thông báo phù hợp với bộ lọc
            </p>
            <p className="text-xs text-slate-400">
              Vui lòng thử tìm kiếm với từ khóa khác hoặc bấm "Tất cả"
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5">
            {filteredNotifications.map((notif) => (
              <div
                key={notif.id}
                onClick={() => setActiveDetailNotice(notif)}
                className={`p-4 sm:p-5 rounded-2xl border transition-all cursor-pointer hover:shadow-md relative group ${
                  notif.priority === 'urgent'
                    ? 'bg-rose-50/40 border-rose-200 hover:border-rose-300'
                    : notif.priority === 'high'
                    ? 'bg-amber-50/30 border-amber-200 hover:border-amber-300'
                    : 'bg-white hover:bg-slate-50/80 border-slate-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {renderPriorityBadge(notif.priority)}
                    {notif.type && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-semibold border border-slate-200">
                        {notif.type}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-500 flex items-center gap-1 font-medium">
                      <Clock className="w-3 h-3" />
                      {notif.publishedDate || notif.date || 'Gần đây'}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs text-blue-700 font-bold group-hover:translate-x-0.5 transition-transform">
                    <span>Xem toàn văn</span>
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </div>

                <h4 className="text-sm sm:text-base font-extrabold text-slate-900 group-hover:text-blue-700 transition-colors line-clamp-2">
                  {notif.title}
                </h4>

                <p className="text-xs text-slate-600 mt-1.5 line-clamp-3 leading-relaxed">
                  {notif.content}
                </p>

                <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <div className="flex items-center gap-1.5 font-bold text-slate-700">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                    <span>Người ký duyệt: {notif.author || selectedClass.homeroomTeacher}</span>
                  </div>

                  <div className="flex items-center gap-2 text-slate-500">
                    <span className="bg-slate-100 px-2 py-0.5 rounded-md font-medium">
                      Đối tượng: {notif.targetAudience === 'both' ? 'Toàn thể học sinh & Phụ huynh' : notif.targetAudience === 'parents' ? 'Quý Phụ huynh' : 'Học sinh lớp'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. LỊCH HOẠT ĐỘNG TUẦN & DẶN DÒ NỀ NẾP CỦA GVCN */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Lịch Nề Nếp & Hoạt Động Tuần */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-3.5">
          <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100">
            <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold">
              <Calendar className="w-4 h-4" />
            </div>
            <div>
              <h4 className="text-sm font-extrabold text-slate-900">
                LỊCH NỀ NẾP & HOẠT ĐỘNG TUẦN LỚP {selectedClass.name}
              </h4>
              <p className="text-[11px] text-slate-500">
                Theo quy định của Nhà trường & Kế hoạch của GVCN
              </p>
            </div>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="p-3 rounded-2xl bg-blue-50/60 border border-blue-100 flex items-start gap-3">
              <span className="px-2 py-1 rounded-lg bg-blue-600 text-white font-extrabold text-[10px] shrink-0">
                THỨ 2
              </span>
              <div className="space-y-0.5">
                <span className="font-bold text-slate-900 block">06h45: Chào cờ đầu tuần & Kiểm tra nề nếp</span>
                <p className="text-slate-600 text-[11px]">
                  Toàn lớp mặc đồng phục lễ nghiêm túc, sơ vin áo trắng, đeo phù hiệu, đi dép quai hậu/giày. Ban thi đua và Sao đỏ kiểm tra sĩ số.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-start gap-3">
              <span className="px-2 py-1 rounded-lg bg-slate-700 text-white font-extrabold text-[10px] shrink-0">
                THỨ 3 - 5
              </span>
              <div className="space-y-0.5">
                <span className="font-bold text-slate-900 block">07h00: Học chính khóa & 15 phút truy bài</span>
                <p className="text-slate-600 text-[11px]">
                  Cán bộ phụ trách môn và các tổ trưởng điều hành 15 phút đầu giờ: kiểm tra bài tập về nhà, nhắc nhở nề nếp, chuẩn bị dụng cụ học tập.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-amber-50/60 border border-amber-200/80 flex items-start gap-3">
              <span className="px-2 py-1 rounded-lg bg-amber-600 text-white font-extrabold text-[10px] shrink-0">
                THỨ 6
              </span>
              <div className="space-y-0.5">
                <span className="font-bold text-slate-900 block">16h30: Vệ sinh lớp học & Chăm sóc cây xanh</span>
                <p className="text-slate-600 text-[11px]">
                  Tổ trực nhật tuần thực hiện quét dọn, lau bảng, đổ rác, đóng cửa sổ, khóa quạt và tắt đèn trước khi ra về.
                </p>
              </div>
            </div>

            <div className="p-3 rounded-2xl bg-purple-50/60 border border-purple-100 flex items-start gap-3">
              <span className="px-2 py-1 rounded-lg bg-purple-700 text-white font-extrabold text-[10px] shrink-0">
                THỨ 7
              </span>
              <div className="space-y-0.5">
                <span className="font-bold text-slate-900 block">10h15: Tiết Sinh hoạt lớp cùng GVCN</span>
                <p className="text-slate-600 text-[11px]">
                  Lớp trưởng & Bí thư báo cáo điểm thi đua tuần; GVCN tổng kết, tuyên dương học sinh tiêu biểu và triển khai kế hoạch tuần mới.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bảng Vàng Khen Thưởng & Gương Người Tốt Việc Tốt */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 shadow-xs space-y-3.5 flex flex-col justify-between">
          <div className="space-y-3.5">
            <div className="flex items-center gap-2.5 pb-2.5 border-b border-slate-100">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center font-bold">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  BẢNG VÀNG THI ĐUA & GƯƠNG SÁNG LỚP {selectedClass.name}
                </h4>
                <p className="text-[11px] text-slate-500">
                  Biểu dương các cá nhân tiêu biểu được GVCN khen thưởng tuần qua
                </p>
              </div>
            </div>

            <div className="space-y-2">
              {topStudents.map((st, idx) => (
                <div
                  key={st.id}
                  className="p-2.5 rounded-xl bg-slate-50 hover:bg-amber-50/50 border border-slate-200/80 flex items-center justify-between transition-colors text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center font-black text-xs ${
                        idx === 0
                          ? 'bg-amber-400 text-slate-950 shadow-xs'
                          : idx === 1
                          ? 'bg-slate-300 text-slate-800'
                          : idx === 2
                          ? 'bg-amber-700 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div>
                      <span className="font-extrabold text-slate-900 block">{st.fullName}</span>
                      <span className="text-[10px] text-slate-500">
                        {st.group || 'Tổ 1'} • Mã: {st.studentCode}
                      </span>
                    </div>
                  </div>

                  <div className="text-right">
                    <span className="font-black text-blue-700 text-xs block">
                      {st.totalScore || 100} Điểm
                    </span>
                    <span className="text-[10px] text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                      Hoa điểm 10
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Dặn dò phụ huynh hotline */}
          <div className="p-3 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 text-xs text-blue-950 flex items-center justify-between gap-3">
            <div className="space-y-0.5">
              <span className="font-extrabold text-[11px] block">Cần liên hệ nhanh với GVCN?</span>
              <span className="text-[11px] text-blue-800 font-medium">
                Hotline: <strong>{(selectedClass.name === '11A2' || (selectedClass.homeroomTeacher || '').toLowerCase().includes('triết')) && (!selectedClass.teacherPhone || selectedClass.teacherPhone === '0918.456.789') ? '0919566710' : (selectedClass.teacherPhone || '0919566710')}</strong>
              </span>
            </div>
            <a
              href={`tel:${(selectedClass.name === '11A2' || (selectedClass.homeroomTeacher || '').toLowerCase().includes('triết')) && (!selectedClass.teacherPhone || selectedClass.teacherPhone === '0918.456.789') ? '0919566710' : (selectedClass.teacherPhone || '0919566710')}`}
              className="px-3 py-1.5 rounded-xl bg-blue-600 text-white font-bold text-xs shadow-xs hover:bg-blue-700 shrink-0"
            >
              Gọi Ngay
            </a>
          </div>
        </div>
      </div>

      {/* 5. MODAL XEM CHI TIẾT TOÀN VĂN THÔNG BÁO CỦA GVCN */}
      {activeDetailNotice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 sm:p-8 space-y-5 animate-in zoom-in-95">
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-blue-100 text-blue-800">
                    THÔNG BÁO CHÍNH THỨC
                  </span>
                  {renderPriorityBadge(activeDetailNotice.priority)}
                </div>
                <h3 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
                  {activeDetailNotice.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveDetailNotice(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Official Metadata Info */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
              <div>
                <span className="text-slate-500 block text-[10px]">Người phát hành:</span>
                <span className="font-bold text-slate-900">
                  {activeDetailNotice.author || selectedClass.homeroomTeacher}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Lớp áp dụng:</span>
                <span className="font-bold text-slate-900">
                  Lớp {selectedClass.name} (THPT Đặng Huy Trứ)
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Ngày công bố:</span>
                <span className="font-bold text-slate-900">
                  {activeDetailNotice.publishedDate || activeDetailNotice.date || 'Hôm nay'}
                </span>
              </div>
            </div>

            {/* Notification Body */}
            <div className="space-y-3 text-sm text-slate-800 leading-relaxed font-normal bg-white p-4 rounded-2xl border border-slate-100 shadow-2xs">
              <p className="whitespace-pre-line">{activeDetailNotice.content}</p>
            </div>

            {/* Sign-off & Verification Footer */}
            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-xs text-emerald-700 font-bold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Đã được Giáo viên chủ nhiệm ký duyệt ban hành</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    window.print();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In thông báo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDetailNotice(null)}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
