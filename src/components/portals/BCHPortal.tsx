import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { ClassInfo, Violation } from '../../types';
import {
  Trophy,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldCheck,
  Building2,
  RefreshCw,
  PlusCircle,
  FileSpreadsheet,
  Download,
  Filter,
  Search,
  School as SchoolIcon,
  Sparkles,
  Send,
  MessageSquare,
  Award,
  Users,
  Check,
  X,
  Megaphone,
} from 'lucide-react';

export const BCHPortal: React.FC = () => {
  const {
    school,
    allClasses,
    classInfo,
    violations,
    competitionLogs,
    addCompetitionScore,
    respondToAppeal,
    addNotification,
    cloudSyncStatus,
    lastSyncedTime,
    syncCloudNow,
    currentUser,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'appeals' | 'record' | 'ranking' | 'broadcast'>('appeals');
  const [appealFilter, setAppealFilter] = useState<'all' | 'pending' | 'accepted' | 'rejected'>('pending');
  const [appealSearch, setAppealSearch] = useState<string>('');
  const [responseModalViolation, setResponseModalViolation] = useState<Violation | null>(null);
  const [responseAction, setResponseAction] = useState<'accept' | 'reject'>('accept');
  const [responseNote, setResponseNote] = useState<string>('');

  // Quick Score Record Form State
  const [selectedClassId, setSelectedClassId] = useState<string>(allClasses[0]?.id || classInfo.id || 'cls-11a2');
  const [scoreType, setScoreType] = useState<'bonus' | 'penalty'>('penalty');
  const [scoreCategory, setScoreCategory] = useState<'discipline' | 'academic' | 'activity' | 'hygiene'>('discipline');
  const [scoreTitle, setScoreTitle] = useState<string>('Trật tự 15 phút đầu giờ');
  const [scorePoints, setScorePoints] = useState<number>(5);
  const [scoreNote, setScoreNote] = useState<string>('');
  const [scoreSuccessMsg, setScoreSuccessMsg] = useState<string | null>(null);

  // Broadcast Form State
  const [noticeTitle, setNoticeTitle] = useState<string>('');
  const [noticeContent, setNoticeContent] = useState<string>('');
  const [noticeType, setNoticeType] = useState<'general' | 'urgent' | 'activity'>('general');
  const [noticeSuccessMsg, setNoticeSuccessMsg] = useState<string | null>(null);

  // Cloud sync trigger
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  const handleSync = async () => {
    setIsSyncing(true);
    setSyncFeedback(null);
    try {
      const res = await syncCloudNow();
      setSyncFeedback(res.message);
      setTimeout(() => setSyncFeedback(null), 4000);
    } catch {
      setSyncFeedback('Không thể kết nối máy chủ');
    } finally {
      setIsSyncing(false);
    }
  };

  // Appealed violations list
  const appealedViolations = useMemo(() => {
    return violations.filter((v) => v.appealed);
  }, [violations]);

  const pendingAppealsCount = useMemo(() => {
    return appealedViolations.filter((v) => v.appealStatus === 'pending' || !v.appealStatus).length;
  }, [appealedViolations]);

  const filteredAppeals = useMemo(() => {
    return appealedViolations.filter((v) => {
      const status = v.appealStatus || 'pending';
      if (appealFilter !== 'all' && status !== appealFilter) return false;
      if (appealSearch.trim()) {
        const query = appealSearch.toLowerCase();
        const matched =
          v.studentName?.toLowerCase().includes(query) ||
          v.content?.toLowerCase().includes(query) ||
          v.appealReason?.toLowerCase().includes(query) ||
          v.appealedBy?.toLowerCase().includes(query) ||
          v.className?.toLowerCase().includes(query);
        if (!matched) return false;
      }
      return true;
    });
  }, [appealedViolations, appealFilter, appealSearch]);

  // Open modal to respond
  const handleOpenResponseModal = (violation: Violation, action: 'accept' | 'reject') => {
    setResponseModalViolation(violation);
    setResponseAction(action);
    setResponseNote(
      action === 'accept'
        ? 'BCH Đoàn trường đã xác minh minh chứng từ GVCN và chấp thuận giải trình. Điểm trừ được hoàn lại cho lớp.'
        : 'BCH Đoàn trường giữ nguyên kết quả chấm điểm do minh chứng giải trình chưa đủ căn cứ quy định.'
    );
  };

  // Submit response to appeal
  const handleSubmitResponse = (e: React.FormEvent) => {
    e.preventDefault();
    if (!responseModalViolation) return;

    respondToAppeal(
      responseModalViolation.id,
      responseAction === 'accept',
      responseNote.trim(),
      currentUser?.fullName || 'BCH Đoàn Trường'
    );

    setResponseModalViolation(null);
    setResponseNote('');
  };

  // Handle Quick Record Score for BCH
  const handleRecordScore = (e: React.FormEvent) => {
    e.preventDefault();
    const targetClass = allClasses.find((c) => c.id === selectedClassId) || classInfo;
    const finalPoints = scoreType === 'bonus' ? Math.abs(scorePoints) : -Math.abs(scorePoints);

    addCompetitionScore({
      classId: targetClass.id,
      studentId: `class-${targetClass.id}`,
      studentName: `Tập thể Lớp ${targetClass.name}`,
      group: 'Toàn lớp',
      date: new Date().toISOString().substring(0, 10),
      title: `[BCH Đoàn & Cờ Đỏ] ${scoreTitle}`,
      type: scoreType,
      points: finalPoints,
      category: scoreCategory,
      note: scoreNote.trim() || `Ghi nhận kiểm tra nề nếp lớp ${targetClass.name}`,
      recordedBy: currentUser?.fullName || 'Ban Thi Đua Cờ Đỏ',
    });

    setScoreSuccessMsg(`Đã ghi nhận ${finalPoints > 0 ? `+${finalPoints}` : finalPoints} điểm cho lớp ${targetClass.name} và đồng bộ lên máy chủ!`);
    setTimeout(() => setScoreSuccessMsg(null), 4000);
    setScoreNote('');
  };

  // Handle Broadcast Notification
  const handleBroadcastNotification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeContent.trim()) return;

    addNotification({
      title: `[Đoàn Trường] ${noticeTitle.trim()}`,
      content: noticeContent.trim(),
      type: noticeType,
      author: currentUser?.fullName || 'BCH Đoàn Trường',
      date: new Date().toISOString().substring(0, 10),
      isGlobal: true,
    });

    setNoticeSuccessMsg('Đã ban hành thông báo Đoàn trường đến toàn thể giáo viên và học sinh!');
    setTimeout(() => setNoticeSuccessMsg(null), 4000);
    setNoticeTitle('');
    setNoticeContent('');
  };

  // Export ranking
  const handleExportRanking = () => {
    const rows = [
      ['HẠNG', 'LỚP', 'KHỐI', 'GIÁO VIÊN CHỦ NHIỆM', 'SĨ SỐ', 'ĐIỂM TUẦN', 'TỔNG ĐIỂM THI ĐUA'],
      ...allClasses
        .sort((a, b) => b.totalPoints - a.totalPoints)
        .map((c, idx) => [
          idx + 1,
          c.name,
          c.grade,
          c.homeroomTeacher || 'Chưa phân công',
          c.totalStudents,
          c.weeklyPoints,
          c.totalPoints,
        ]),
    ];

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + rows.map((e) => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Bang_Xep_Hang_Thi_Dua_${school.academicYear.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-5 pb-16 text-slate-800">
      {/* Top Banner Header */}
      <div className="bg-gradient-to-r from-indigo-900 via-blue-900 to-indigo-950 rounded-3xl p-5 sm:p-6 text-white shadow-xl relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-white/5 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none"></div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full bg-red-500 text-white font-black text-xs uppercase tracking-wider flex items-center gap-1 shadow-sm">
                <span>🚩</span>
                <span>BCH ĐOÀN TRƯỜNG</span>
              </span>
              <span className="px-3 py-1 rounded-full bg-white/10 text-indigo-200 font-semibold text-xs border border-white/10">
                {school.name}
              </span>
              <span className="text-xs text-indigo-300 font-medium">Năm học {school.academicYear}</span>
            </div>

            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black tracking-tight text-white uppercase">
              CỔNG THI ĐUA & XỬ LÝ KHIẾU NẠI NỀ NẾP
            </h1>
            <p className="text-xs sm:text-sm text-indigo-200">
              Tiếp nhận giải trình từ GVCN, giám sát thi đua cờ đỏ và đồng bộ dữ liệu thời gian thực toàn trường
            </p>
          </div>

          {/* Sync status and action button */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              onClick={handleSync}
              disabled={isSyncing}
              className="px-4 py-2.5 rounded-2xl bg-white text-indigo-900 hover:bg-indigo-50 font-black text-xs flex items-center gap-2 shadow-lg shadow-black/20 transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 text-indigo-600 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Đang đồng bộ...' : 'Đồng Bộ Máy Chủ'}</span>
            </button>

            <button
              onClick={handleExportRanking}
              className="px-4 py-2.5 rounded-2xl bg-indigo-800/80 hover:bg-indigo-700 text-white border border-white/20 font-bold text-xs flex items-center gap-2 shadow-sm transition-all active:scale-95 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Xuất Bảng Điểm</span>
            </button>
          </div>
        </div>

        {syncFeedback && (
          <div className="mt-3 p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{syncFeedback}</span>
          </div>
        )}
      </div>

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div
          onClick={() => {
            setActiveTab('appeals');
            setAppealFilter('pending');
          }}
          className={`p-4 rounded-2xl border transition-all cursor-pointer ${
            pendingAppealsCount > 0
              ? 'bg-amber-50/80 border-amber-300 shadow-md shadow-amber-500/10 ring-2 ring-amber-400/50'
              : 'bg-white border-slate-200 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">Khiếu nại chờ duyệt</span>
            <div className="w-8 h-8 rounded-xl bg-amber-100 flex items-center justify-center text-amber-700 font-bold">
              ⚖️
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-amber-800">{pendingAppealsCount}</span>
            <span className="text-xs font-semibold text-amber-700">vụ việc</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">
            {pendingAppealsCount > 0 ? 'Cần BCH xem xét giải trình' : 'Không có khiếu nại tồn đọng'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">Tổng lớp theo dõi</span>
            <div className="w-8 h-8 rounded-xl bg-blue-100 flex items-center justify-center text-blue-700 font-bold">
              🏫
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-blue-900">{allClasses.length}</span>
            <span className="text-xs font-semibold text-blue-700">lớp học</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Khối 10, 11 và 12 toàn trường</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">Vi phạm đã ghi nhận</span>
            <div className="w-8 h-8 rounded-xl bg-rose-100 flex items-center justify-center text-rose-700 font-bold">
              ⚠️
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black text-rose-700">{violations.length}</span>
            <span className="text-xs font-semibold text-rose-600">lượt nề nếp</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1">Gồm vi phạm cờ đỏ và GVCN</p>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-600">Đồng bộ đám mây</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-100 flex items-center justify-center text-emerald-700 font-bold">
              ☁️
            </div>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-sm font-black text-emerald-700 uppercase">
              {cloudSyncStatus === 'syncing' ? 'Đang lưu...' : 'Sẵn sàng'}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-1 truncate">
            {lastSyncedTime ? `Lúc ${new Date(lastSyncedTime).toLocaleTimeString('vi-VN')}` : 'Đã kết nối máy chủ'}
          </p>
        </div>
      </div>

      {/* Main Tab Navigation */}
      <div className="bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs flex items-center gap-1 overflow-x-auto">
        <button
          onClick={() => setActiveTab('appeals')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'appeals'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <span>⚖️ Giải Trình & Khiếu Nại</span>
          {pendingAppealsCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black animate-pulse">
              {pendingAppealsCount}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveTab('record')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'record'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <span>🚩 Chấm Điểm & Nề Nếp Cờ Đỏ</span>
        </button>

        <button
          onClick={() => setActiveTab('ranking')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'ranking'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <span>🏆 Bảng Xếp Hạng Toàn Trường</span>
        </button>

        <button
          onClick={() => setActiveTab('broadcast')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs transition-all whitespace-nowrap cursor-pointer ${
            activeTab === 'broadcast'
              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/20'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
          }`}
        >
          <span>📢 Thông Báo Đoàn Trường</span>
        </button>
      </div>

      {/* 1. TAB APPEALS: Khiếu Nại & Giải Trình */}
      {activeTab === 'appeals' && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto">
              <button
                onClick={() => setAppealFilter('pending')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  appealFilter === 'pending'
                    ? 'bg-amber-500 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Chờ duyệt ({pendingAppealsCount})
              </button>
              <button
                onClick={() => setAppealFilter('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  appealFilter === 'all'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Tất cả ({appealedViolations.length})
              </button>
              <button
                onClick={() => setAppealFilter('accepted')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  appealFilter === 'accepted'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Đã chấp thuận
              </button>
              <button
                onClick={() => setAppealFilter('rejected')}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  appealFilter === 'rejected'
                    ? 'bg-rose-600 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                Đã bác bỏ
              </button>
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={appealSearch}
                onChange={(e) => setAppealSearch(e.target.value)}
                placeholder="Tìm học sinh, lớp, nội dung..."
                className="w-full pl-9 pr-4 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Appeals List */}
          {filteredAppeals.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto text-xl">
                🛡️
              </div>
              <h3 className="font-bold text-slate-800 text-sm">Không có khiếu nại nề nếp nào trong danh sách</h3>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Khi Giáo viên chủ nhiệm hoặc học sinh gửi giải trình cho các lỗi vi phạm bị Cờ đỏ trừ điểm, hồ sơ sẽ hiển thị ở đây để BCH Đoàn trường thẩm định.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredAppeals.map((item) => {
                const isPending = !item.appealStatus || item.appealStatus === 'pending';
                const isAccepted = item.appealStatus === 'accepted';
                const isRejected = item.appealStatus === 'rejected';

                return (
                  <div
                    key={item.id}
                    className={`bg-white rounded-2xl border p-4 sm:p-5 shadow-xs transition-all ${
                      isPending
                        ? 'border-amber-300 ring-1 ring-amber-200 hover:shadow-md'
                        : isAccepted
                        ? 'border-emerald-200 bg-emerald-50/10'
                        : 'border-slate-200 opacity-80'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="space-y-1.5 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2.5 py-0.5 rounded-lg bg-blue-100 text-blue-800 font-bold text-xs border border-blue-200">
                            {item.className || 'Lớp 11A2'}
                          </span>
                          <span className="font-extrabold text-slate-900 text-sm">{item.studentName}</span>
                          <span className="text-slate-500 text-xs font-semibold">({item.group})</span>

                          {/* Status Badge */}
                          {isPending && (
                            <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 font-extrabold text-[11px] border border-amber-300 flex items-center gap-1">
                              <Clock className="w-3 h-3 text-amber-600" />
                              <span>Chờ BCH Đoàn duyệt</span>
                            </span>
                          )}
                          {isAccepted && (
                            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-extrabold text-[11px] border border-emerald-300 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              <span>Đã chấp thuận giải trình (Hoàn điểm)</span>
                            </span>
                          )}
                          {isRejected && (
                            <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-extrabold text-[11px] border border-rose-300 flex items-center gap-1">
                              <XCircle className="w-3 h-3 text-rose-600" />
                              <span>Đã bác bỏ khiếu nại</span>
                            </span>
                          )}
                        </div>

                        {/* Violation details */}
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                          <div className="flex items-center justify-between font-bold text-slate-700">
                            <span>Lỗi ghi nhận: {item.type}</span>
                            <span className="text-rose-600 font-extrabold">-{item.pointsDeducted} điểm</span>
                          </div>
                          <p className="text-slate-600">{item.content}</p>
                          <p className="text-[10px] text-slate-400">
                            Ngày vi phạm: {item.date} • Ghi nhận bởi: {item.reportedBy}
                          </p>
                        </div>

                        {/* Appeal Explanation Box */}
                        <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-xs space-y-1.5">
                          <div className="flex items-center gap-1.5 text-amber-900 font-extrabold">
                            <MessageSquare className="w-3.5 h-3.5 text-amber-600" />
                            <span>Nội dung giải trình từ GVCN / Lớp:</span>
                          </div>
                          <p className="text-slate-800 font-medium whitespace-pre-wrap pl-5 italic">
                            "{item.appealReason}"
                          </p>
                          <p className="text-[11px] text-amber-800 font-semibold pl-5">
                            Người gửi: <span className="font-bold">{item.appealedBy}</span> • Lúc: {item.appealedAt}
                          </p>
                        </div>

                        {/* BCH Response Feedback if already processed */}
                        {item.appealResponse && (
                          <div
                            className={`p-3 rounded-xl text-xs space-y-1 border ${
                              isAccepted ? 'bg-emerald-50 border-emerald-200' : 'bg-slate-100 border-slate-300'
                            }`}
                          >
                            <span className="font-bold text-slate-800 block">
                              Quyết định từ BCH Đoàn trường:
                            </span>
                            <p className="text-slate-700 font-medium pl-2">{item.appealResponse}</p>
                          </div>
                        )}
                      </div>

                      {/* Action buttons for pending appeal */}
                      {isPending && (
                        <div className="flex sm:flex-col gap-2 shrink-0 pt-2 sm:pt-0">
                          <button
                            onClick={() => handleOpenResponseModal(item, 'accept')}
                            className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Chấp Thuận & Hoàn Điểm</span>
                          </button>

                          <button
                            onClick={() => handleOpenResponseModal(item, 'reject')}
                            className="flex-1 sm:flex-none px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm active:scale-95 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                            <span>Bác Bỏ Khiếu Nại</span>
                          </button>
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

      {/* 2. TAB RECORD: Chấm Điểm & Ghi Nhận Nề Nếp Cờ Đỏ */}
      {activeTab === 'record' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-sm space-y-6">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
              <span className="w-2 h-6 bg-red-600 rounded-full"></span>
              <span>GHI NHẬN ĐIỂM THI ĐUA & NỀ NẾP TUẦN CỦA CỜ ĐỎ</span>
            </h3>
            <p className="text-xs text-slate-500">
              Điểm số sau khi ghi nhận sẽ tự động cộng/trừ vào tổng điểm của lớp và đồng bộ ngay lên máy chủ
            </p>
          </div>

          {scoreSuccessMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{scoreSuccessMsg}</span>
            </div>
          )}

          <form onSubmit={handleRecordScore} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Select target class */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase">
                  Chọn Lớp Áp Dụng:
                </label>
                <select
                  value={selectedClassId}
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-500"
                >
                  {allClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      Lớp {cls.name} (Khối {cls.grade}) - GVCN: {cls.homeroomTeacher || 'Chưa phân công'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Bonus or Penalty */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase">
                  Hình Thức Đánh Giá:
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setScoreType('penalty')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      scoreType === 'penalty'
                        ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <span>⚠️ Trừ Điểm Nề Nếp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setScoreType('bonus')}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                      scoreType === 'bonus'
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <span>⭐ Cộng Điểm Thi Đua</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Quick criteria templates */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase">
                Tiêu Chí Thường Gặp (Nhấn chọn nhanh):
              </label>
              <div className="flex flex-wrap gap-1.5 text-xs">
                {[
                  { title: 'Vắng truy bài 15 phút đầu giờ', pts: 5, type: 'penalty', cat: 'discipline' },
                  { title: 'Phòng học bẩn, rác ngoài hành lang', pts: 5, type: 'penalty', cat: 'hygiene' },
                  { title: 'Đồng phục không đúng quy định', pts: 3, type: 'penalty', cat: 'discipline' },
                  { title: 'Xếp hàng thể dục giữa giờ nhanh, nghiêm túc', pts: 5, type: 'bonus', cat: 'activity' },
                  { title: 'Vệ sinh phòng học sạch đẹp, đạt tuần hoàn hảo', pts: 10, type: 'bonus', cat: 'hygiene' },
                  { title: '100% học sinh tham gia phong trào Đoàn', pts: 10, type: 'bonus', cat: 'activity' },
                ].map((tmpl, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setScoreTitle(tmpl.title);
                      setScorePoints(tmpl.pts);
                      setScoreType(tmpl.type as any);
                      setScoreCategory(tmpl.cat as any);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold transition-all active:scale-95 cursor-pointer"
                  >
                    {tmpl.type === 'bonus' ? '🟢' : '🔴'} {tmpl.title} ({tmpl.type === 'bonus' ? `+${tmpl.pts}` : `-${tmpl.pts}`}đ)
                  </button>
                ))}
              </div>
            </div>

            {/* Title & Points */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase">
                  Nội Dung / Tên Hành Vi:
                </label>
                <input
                  type="text"
                  value={scoreTitle}
                  onChange={(e) => setScoreTitle(e.target.value)}
                  placeholder="Ví dụ: Vệ sinh khu vực hành lang sạch sẽ..."
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-semibold focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase">
                  Số Điểm ({scoreType === 'bonus' ? '+' : '-'}):
                </label>
                <input
                  type="number"
                  min="1"
                  max="100"
                  value={scorePoints}
                  onChange={(e) => setScorePoints(Number(e.target.value))}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>
            </div>

            {/* Note */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase">
                Ghi Chú Minh Chứng / Tên Cờ Đỏ Trực Ban:
              </label>
              <textarea
                rows={2}
                value={scoreNote}
                onChange={(e) => setScoreNote(e.target.value)}
                placeholder="Ghi chú chi tiết vị trí hoặc học sinh cụ thể (nếu có)..."
                className="w-full px-4 py-2 rounded-xl bg-slate-50 border border-slate-300 text-xs font-medium focus:outline-none focus:border-indigo-500"
              />
            </div>

            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wide shadow-md shadow-indigo-600/20 flex items-center justify-center gap-2 active:scale-95 transition-all cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>LƯU KẾT QUẢ & ĐỒNG BỘ LÊN MÁY CHỦ</span>
            </button>
          </form>
        </div>
      )}

      {/* 3. TAB RANKING: Bảng Xếp Hạng Toàn Trường */}
      {activeTab === 'ranking' && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden space-y-4 p-5 sm:p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-500" />
                <span>BẢNG XẾP HẠNG THI ĐUA TOÀN TRƯỜNG</span>
              </h3>
              <p className="text-xs text-slate-500">
                Cập nhật tự động dựa trên nề nếp, chuyên cần và hoạt động phong trào
              </p>
            </div>

            <button
              onClick={handleExportRanking}
              className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer self-start"
            >
              <Download className="w-4 h-4 text-indigo-600" />
              <span>Xuất CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 font-bold uppercase border-b border-slate-200 text-[11px]">
                <tr>
                  <th className="py-3 px-3 text-center">Hạng</th>
                  <th className="py-3 px-4">Lớp</th>
                  <th className="py-3 px-3">Khối</th>
                  <th className="py-3 px-4">GVCN</th>
                  <th className="py-3 px-3 text-center">Sĩ số</th>
                  <th className="py-3 px-3 text-center">Điểm Tuần</th>
                  <th className="py-3 px-4 text-right">Tổng Điểm</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allClasses
                  .slice()
                  .sort((a, b) => b.totalPoints - a.totalPoints)
                  .map((cls, idx) => {
                    const isTop1 = idx === 0;
                    const isTop2 = idx === 1;
                    const isTop3 = idx === 2;

                    return (
                      <tr
                        key={cls.id}
                        className={`hover:bg-slate-50 transition-colors ${
                          isTop1 ? 'bg-amber-50/40 font-bold' : ''
                        }`}
                      >
                        <td className="py-3 px-3 text-center font-black">
                          {isTop1 ? (
                            <span className="text-base">🥇 1</span>
                          ) : isTop2 ? (
                            <span className="text-base">🥈 2</span>
                          ) : isTop3 ? (
                            <span className="text-base">🥉 3</span>
                          ) : (
                            <span className="text-slate-500">#{idx + 1}</span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-extrabold text-slate-900 text-sm">{cls.name}</span>
                        </td>
                        <td className="py-3 px-3">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-bold text-[11px]">
                            K{cls.grade}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-700 font-semibold">
                          {cls.homeroomTeacher || 'Chưa phân công'}
                        </td>
                        <td className="py-3 px-3 text-center text-slate-600 font-medium">
                          {cls.totalStudents} HS
                        </td>
                        <td className="py-3 px-3 text-center font-bold">
                          <span
                            className={
                              cls.weeklyPoints >= 0 ? 'text-emerald-600' : 'text-rose-600'
                            }
                          >
                            {cls.weeklyPoints > 0 ? `+${cls.weeklyPoints}` : cls.weeklyPoints}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-black text-sm text-indigo-700">
                          {cls.totalPoints} đ
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 4. TAB BROADCAST: Ban Hành Thông Báo Đoàn Trường */}
      {activeTab === 'broadcast' && (
        <div className="bg-white rounded-3xl border border-slate-200 p-5 sm:p-7 shadow-sm space-y-5">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-indigo-600" />
              <span>BAN HÀNH THÔNG BÁO ĐOÀN TRƯỜNG TOÀN DIỆN</span>
            </h3>
            <p className="text-xs text-slate-500">
              Thông báo sẽ hiển thị ngay trên bảng tin của tất cả GVCN, Cán bộ lớp và Học sinh toàn trường
            </p>
          </div>

          {noticeSuccessMsg && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{noticeSuccessMsg}</span>
            </div>
          )}

          <form onSubmit={handleBroadcastNotification} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2 space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase">
                  Tiêu Đề Thông Báo:
                </label>
                <input
                  type="text"
                  value={noticeTitle}
                  onChange={(e) => setNoticeTitle(e.target.value)}
                  placeholder="Ví dụ: Lịch kiểm tra nề nếp tuần 24 & Kế hoạch Hội trại..."
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-semibold focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase">
                  Tính Chất Thông Báo:
                </label>
                <select
                  value={noticeType}
                  onChange={(e) => setNoticeType(e.target.value as any)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-bold text-slate-900 focus:outline-none focus:border-indigo-500"
                >
                  <option value="general">Thông báo chung</option>
                  <option value="urgent">Khẩn cấp / Lưu ý đặc biệt</option>
                  <option value="activity">Hoạt động Đoàn & Phong trào</option>
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase">
                Nội Dung Chi Tiết:
              </label>
              <textarea
                rows={5}
                value={noticeContent}
                onChange={(e) => setNoticeContent(e.target.value)}
                placeholder="Nhập chi tiết nội dung văn bản hướng dẫn từ BCH Đoàn Trường..."
                className="w-full px-4 py-3 rounded-2xl bg-slate-50 border border-slate-300 text-xs font-medium focus:outline-none focus:border-indigo-500"
                required
              />
            </div>

            <button
              type="submit"
              className="px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-xs tracking-wide shadow-md shadow-indigo-600/20 flex items-center gap-2 active:scale-95 transition-all cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>BAN HÀNH THÔNG BÁO & ĐỒNG BỘ TOÀN TRƯỜNG</span>
            </button>
          </form>
        </div>
      )}

      {/* Response to Appeal Modal */}
      {responseModalViolation && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                {responseAction === 'accept' ? (
                  <>
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span>CHẤP THUẬN GIẢI TRÌNH & HOÀN ĐIỂM</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-5 h-5 text-rose-600" />
                    <span>BÁC BỎ KHIẾU NẠI NỀ NẾP</span>
                  </>
                )}
              </h3>
              <button
                onClick={() => setResponseModalViolation(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="flex items-center justify-between font-bold text-slate-800">
                <span>Học sinh: {responseModalViolation.studentName}</span>
                <span className="text-blue-700 font-bold">{responseModalViolation.className || 'Lớp'}</span>
              </div>
              <p className="text-slate-600">Lỗi: {responseModalViolation.type} (-{responseModalViolation.pointsDeducted}đ)</p>
              <p className="text-amber-800 italic">"Giải trình: {responseModalViolation.appealReason}"</p>
            </div>

            {responseAction === 'accept' ? (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold">
                ℹ️ Khi chấp thuận, hệ thống sẽ tự động tạo bản ghi <strong>+{responseModalViolation.pointsDeducted} điểm hoàn lại</strong> cho lớp và đồng bộ ngay lập tức.
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                ℹ️ Khi bác bỏ, mức điểm trừ của lỗi vi phạm này sẽ được giữ nguyên hiệu lực.
              </div>
            )}

            <form onSubmit={handleSubmitResponse} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase">
                  Ý Kiến Phê Chuẩn Của Đoàn Trường:
                </label>
                <textarea
                  rows={3}
                  value={responseNote}
                  onChange={(e) => setResponseNote(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-medium focus:outline-none focus:border-indigo-500"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResponseModalViolation(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className={`px-5 py-2.5 rounded-xl text-white font-extrabold text-xs shadow-md transition-all active:scale-95 cursor-pointer ${
                    responseAction === 'accept'
                      ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-600/20'
                      : 'bg-rose-600 hover:bg-rose-700 shadow-rose-600/20'
                  }`}
                >
                  {responseAction === 'accept' ? 'XÁC NHẬN CHẤP THUẬN & HOÀN ĐIỂM' : 'XÁC NHẬN BÁC BỎ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
