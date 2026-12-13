import React, { useState, useMemo, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Student, Violation, Achievement, CompetitionLog } from '../../types';
import { ExportService } from '../../services/exportService';
import { AddScoreModal } from './AddScoreModal';
import { ViolationModal } from './ViolationModal';
import { AchievementModal } from './AchievementModal';
import { SmartImportScoresModal } from './SmartImportScoresModal';
import { MediaLightboxModal } from '../common/MediaLightboxModal';
import { getStudentStatsMap, sortStudentsByDisciplineAndBonus } from '../../utils/studentRanking';
import { sortRecordsByEventDate } from '../../utils/dateSort';
import { getWeekInfoForDate } from '../../services/weeklyReportService';
import {
  Trophy,
  Award,
  Star,
  AlertTriangle,
  PlusCircle,
  Download,
  Search,
  Filter,
  Medal,
  TrendingUp,
  Layers,
  History,
  CheckCircle2,
  Clock,
  XCircle,
  MessageSquare,
  Send,
  FileText,
  RotateCcw,
  Edit3,
  Trash2,
  Camera,
  ArrowUpDown,
  ScanLine,
} from 'lucide-react';

export const CompetitionManager: React.FC = () => {
  const {
    students,
    classInfo,
    school,
    attendance,
    competitionLogs,
    violations,
    achievements,
    deleteCompetitionLog,
    deleteViolation,
    deleteAchievement,
    appealViolation,
    currentUser,
    activeTab: globalActiveTab,
    resetScoringData,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'individual' | 'groups' | 'logs' | 'violations' | 'achievements'>(() => {
    if (globalActiveTab === 'violations') return 'violations';
    if (globalActiveTab === 'achievements') return 'achievements';
    return 'individual';
  });

  useEffect(() => {
    if (globalActiveTab === 'violations') {
      setActiveTab('violations');
    } else if (globalActiveTab === 'achievements') {
      setActiveTab('achievements');
    }
  }, [globalActiveTab]);
  const [period, setPeriod] = useState<'total' | 'weekly' | 'monthly'>('total');
  const [selectedGroup, setSelectedGroup] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [dateSortOrder, setDateSortOrder] = useState<'desc' | 'asc'>('desc');

  const sortedCompetitionLogs = useMemo(
    () => sortRecordsByEventDate(competitionLogs, dateSortOrder),
    [competitionLogs, dateSortOrder]
  );
  const sortedViolations = useMemo(
    () => sortRecordsByEventDate(violations, dateSortOrder),
    [violations, dateSortOrder]
  );
  const sortedAchievements = useMemo(
    () => sortRecordsByEventDate(achievements, dateSortOrder),
    [achievements, dateSortOrder]
  );

  // Modals
  const [isAddScoreOpen, setIsAddScoreOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<CompetitionLog | null>(null);
  const [isViolationOpen, setIsViolationOpen] = useState(false);
  const [isAchievementOpen, setIsAchievementOpen] = useState(false);
  const [editingViolation, setEditingViolation] = useState<Violation | null>(null);
  const [editingAchievement, setEditingAchievement] = useState<Achievement | null>(null);
  const [appealModalViolation, setAppealModalViolation] = useState<Violation | null>(null);
  const [appealReason, setAppealReason] = useState<string>('');
  const [appealFeedback, setAppealFeedback] = useState<string | null>(null);
  const [viewingMedia, setViewingMedia] = useState<{ url: string; title: string; subtitle?: string; date?: string; author?: string } | null>(null);
  const [isSmartImportOpen, setIsSmartImportOpen] = useState(false);

  const currentWeekInfo = useMemo(() => {
    return getWeekInfoForDate(undefined, classInfo.academicYear);
  }, [classInfo.academicYear]);

  // Map thống kê điểm thưởng, điểm trừ và số lần vi phạm nề nếp của từng học sinh
  const statsMap = useMemo(() => {
    if (period === 'weekly') {
      return getStudentStatsMap(
        students,
        violations,
        achievements,
        competitionLogs,
        attendance,
        currentWeekInfo.startDate,
        currentWeekInfo.endDate
      );
    }
    return getStudentStatsMap(students, violations, achievements, competitionLogs, attendance);
  }, [students, violations, achievements, competitionLogs, attendance, period, currentWeekInfo]);

  // Quy tắc xếp hạng chuẩn theo yêu cầu:
  // "Những học sinh không vi phạm nề nếp và có số điểm cộng nhiều nhất sẽ xếp được hạng nhất, theo thứ tự đó xếp tiếp theo cho các học sinh còn lại."
  const sortedStudents = useMemo(() => {
    return sortStudentsByDisciplineAndBonus(students, statsMap, (s) => {
      if (period === 'weekly') return s.weeklyScore ?? 100;
      if (period === 'monthly') return s.monthlyScore ?? 100;
      return s.totalScore ?? 100;
    });
  }, [students, statsMap, period]);

  const filteredStudents = sortedStudents.filter((s) => {
    const matchSearch = s.fullName.toLowerCase().includes(searchTerm.toLowerCase()) || s.studentCode.includes(searchTerm);
    const matchGroup = selectedGroup === 'all' || s.group === selectedGroup;
    return matchSearch && matchGroup;
  });

  // Calculate Group Rankings
  const groupStats = ['Tổ 1', 'Tổ 2', 'Tổ 3', 'Tổ 4'].map((gName) => {
    const gStudents = students.filter((s) => s.group === gName);
    const count = gStudents.length || 1;
    const totalPts = gStudents.reduce((sum, s) => sum + s.totalScore, 0);
    const weeklyPts = gStudents.reduce((sum, s) => sum + s.weeklyScore, 0);
    const avgPts = Math.round(totalPts / count);

    return {
      name: gName,
      count,
      totalPts,
      weeklyPts,
      avgPts,
    };
  }).sort((a, b) => b.avgPts - a.avgPts);

  const handleExportRanking = () => {
    ExportService.exportCompetitionToExcel(
      students,
      competitionLogs,
      classInfo,
      violations,
      achievements,
      attendance
    );
  };

  const handleResetScoring = async () => {
    const confirmed = window.confirm(
      'Thầy Võ Văn Triết có chắc chắn muốn làm mới tất cả điểm cộng, điểm trừ về 100 điểm ban đầu để bắt đầu nhập lại từ đầu không?\n\nToàn bộ nhật ký vi phạm, thành tích và thi đua cũ sẽ được xóa sạch, điểm của tất cả học sinh sẽ quay về 100đ gốc chuẩn Quyết định 88.'
    );
    if (!confirmed) return;
    setIsResetting(true);
    try {
      await resetScoringData();
    } finally {
      setIsResetting(false);
    }
  };

  const getRankBadge = (index: number) => {
    if (index === 0) return <span className="text-xl">🥇</span>;
    if (index === 1) return <span className="text-xl">🥈</span>;
    if (index === 2) return <span className="text-xl">🥉</span>;
    return <span className="font-bold text-slate-500 font-mono text-sm">#{index + 1}</span>;
  };

  return (
    <div className="space-y-5 pb-12 text-xs text-slate-800">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 flex items-center gap-2">
            <span className="w-1.5 h-6 bg-amber-500 rounded-full"></span>
            <span>Bảng Thi Đua Lớp {classInfo.name}</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Hệ thống tính điểm nề nếp, chuyên cần và vinh danh học sinh
          </p>
        </div>

        {/* Top Actions */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setIsAddScoreOpen(true)}
            className="bg-blue-600 hover:bg-blue-700 px-4 py-2.5 rounded-xl font-bold text-xs shadow-md shadow-blue-600/20 flex items-center gap-2 text-white transition-all active:scale-95 cursor-pointer"
          >
            <PlusCircle className="w-4 h-4" />
            <span>+ Nhập Điểm Thi Đua</span>
          </button>

          <button
            onClick={() => setIsAchievementOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-300 hover:bg-amber-100 text-amber-900 font-bold text-xs transition-all active:scale-95 cursor-pointer"
          >
            <Star className="w-4 h-4 text-amber-600" />
            <span>+ Khen Thưởng</span>
          </button>

          <button
            onClick={() => setIsViolationOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 font-bold text-xs transition-all active:scale-95 cursor-pointer"
          >
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            <span>+ Vi Phạm</span>
          </button>

          <button
            onClick={() => setIsSmartImportOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-indigo-50 border border-indigo-200 hover:bg-indigo-100 text-indigo-800 font-bold text-xs transition-all active:scale-95 cursor-pointer"
            title="Quét ảnh chụp hoặc dán danh sách học sinh vi phạm / khen thưởng để tự động cập nhật"
          >
            <ScanLine className="w-4 h-4 text-indigo-600" />
            <span>Quét ảnh / Dán DS</span>
          </button>

          <button
            onClick={handleExportRanking}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-bold text-xs transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4 text-blue-600" />
            <span className="hidden sm:inline">Xuất Bảng Điểm</span>
          </button>

          <button
            onClick={() => ExportService.exportEmulationRulesWord()}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-800 font-bold text-xs transition-all active:scale-95 cursor-pointer"
            title="Tải văn bản Word tổng hợp quy chế và cách tính điểm thi đua"
          >
            <FileText className="w-4 h-4 text-blue-700" />
            <span className="hidden sm:inline">Quy Chế (Word)</span>
          </button>

          <button
            onClick={handleResetScoring}
            disabled={isResetting}
            className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-100 hover:bg-rose-50 border border-slate-300 hover:border-rose-300 text-slate-700 hover:text-rose-700 font-bold text-xs transition-all active:scale-95 cursor-pointer disabled:opacity-50"
            title="Xóa toàn bộ điểm mặc định và đưa điểm của tất cả học sinh về 100đ gốc để GVCN nhập lại từ đầu"
          >
            <RotateCcw className={`w-3.5 h-3.5 ${isResetting ? 'animate-spin text-rose-600' : 'text-slate-600'}`} />
            <span>Làm Mới Điểm (100đ Gốc)</span>
          </button>
        </div>
      </div>

      {/* Top 3 Podium (Vinh Danh Hạng Đầu) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
            <Medal className="w-5 h-5 text-amber-500" />
            <span>VINH DANH TOP 3 HỌC SINH DẪN ĐẦU</span>
          </h3>
          <span className="text-[11px] font-bold text-amber-800 px-3 py-1 rounded-full bg-amber-50 border border-amber-200">
            Năm học {classInfo.academicYear}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          {/* 2nd Place */}
          {sortedStudents[1] && (() => {
            const st1 = sortedStudents[1];
            const stats1 = statsMap.get(st1.id);
            return (
              <div className="order-2 sm:order-1 p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center text-center space-y-2 relative">
                <span className="text-3xl">🥈</span>
                <img
                  src={st1.avatar}
                  alt={st1.fullName}
                  className="w-14 h-14 rounded-2xl object-cover ring-2 ring-slate-300 shadow-xs"
                />
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{st1.fullName}</h4>
                  <p className="text-[11px] text-slate-500 font-medium">{st1.group}</p>
                  <div className="mt-1 flex items-center justify-center gap-1 flex-wrap">
                    {stats1?.isClean ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                        0 vi phạm
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold border border-rose-200">
                        -{stats1?.deductions}đ
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-bold border border-amber-300">
                      +{stats1?.bonuses || 0}đ thưởng
                    </span>
                  </div>
                </div>
                <div className="px-3 py-1 rounded-full bg-slate-200 text-slate-800 font-bold text-xs">
                  {period === 'weekly' ? st1.weeklyScore : period === 'monthly' ? st1.monthlyScore : st1.totalScore} Điểm
                </div>
              </div>
            );
          })()}

          {/* 1st Place (Champion) */}
          {sortedStudents[0] && (() => {
            const st0 = sortedStudents[0];
            const stats0 = statsMap.get(st0.id);
            return (
              <div className="order-1 sm:order-2 p-5 rounded-2xl bg-gradient-to-b from-amber-50 to-amber-100/50 border border-amber-300 flex flex-col items-center text-center space-y-2 relative transform sm:-translate-y-2 shadow-md">
                <div className="absolute -top-3 px-3 py-0.5 rounded-full bg-amber-500 text-slate-950 font-bold text-[10px] uppercase tracking-wider shadow-xs">
                  Quán Quân Hạng Nhất
                </div>
                <span className="text-4xl mt-1">🥇</span>
                <img
                  src={st0.avatar}
                  alt={st0.fullName}
                  className="w-16 h-16 rounded-2xl object-cover ring-2 ring-amber-400 shadow-md"
                />
                <div>
                  <h4 className="text-base font-black text-amber-950">{st0.fullName}</h4>
                  <p className="text-xs text-amber-800 font-medium">{st0.group}</p>
                  <div className="mt-1.5 flex items-center justify-center gap-1.5 flex-wrap">
                    {stats0?.isClean ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-black border border-emerald-300">
                        ✓ Không vi phạm nề nếp
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-900 text-[10px] font-black border border-rose-300">
                        -{stats0?.deductions}đ vi phạm
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-amber-200 text-amber-950 text-[10px] font-black border border-amber-400">
                      +{stats0?.bonuses || 0}đ thưởng
                    </span>
                  </div>
                </div>
                <div className="px-4 py-1.5 rounded-full bg-amber-500 text-slate-950 font-extrabold text-sm shadow-xs">
                  {period === 'weekly' ? st0.weeklyScore : period === 'monthly' ? st0.monthlyScore : st0.totalScore} Điểm
                </div>
              </div>
            );
          })()}

          {/* 3rd Place */}
          {sortedStudents[2] && (() => {
            const st2 = sortedStudents[2];
            const stats2 = statsMap.get(st2.id);
            return (
              <div className="order-3 sm:order-3 p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center text-center space-y-2 relative">
                <span className="text-3xl">🥉</span>
                <img
                  src={st2.avatar}
                  alt={st2.fullName}
                  className="w-14 h-14 rounded-2xl object-cover ring-2 ring-amber-300 shadow-xs"
                />
                <div>
                  <h4 className="text-sm font-bold text-slate-900">{st2.fullName}</h4>
                  <p className="text-[11px] text-slate-500 font-medium">{st2.group}</p>
                  <div className="mt-1 flex items-center justify-center gap-1 flex-wrap">
                    {stats2?.isClean ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold border border-emerald-200">
                        0 vi phạm
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-bold border border-rose-200">
                        -{stats2?.deductions}đ
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-bold border border-amber-300">
                      +{stats2?.bonuses || 0}đ thưởng
                    </span>
                  </div>
                </div>
                <div className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 font-bold text-xs border border-amber-200">
                  {period === 'weekly' ? st2.weeklyScore : period === 'monthly' ? st2.monthlyScore : st2.totalScore} Điểm
                </div>
              </div>
            );
          })()}
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-white border border-slate-200 overflow-x-auto shadow-xs">
        <button
          onClick={() => setActiveTab('individual')}
          className={`px-4 py-2 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-2 text-xs cursor-pointer ${
            activeTab === 'individual'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Trophy className="w-4 h-4" />
          <span>Bảng Xếp Hạng Học Sinh</span>
        </button>

        <button
          onClick={() => setActiveTab('groups')}
          className={`px-4 py-2 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-2 text-xs cursor-pointer ${
            activeTab === 'groups'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Bảng Xếp Hạng 4 Tổ</span>
        </button>

        <button
          onClick={() => setActiveTab('logs')}
          className={`px-4 py-2 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-2 text-xs cursor-pointer ${
            activeTab === 'logs'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Nhật Ký Ghi Điểm ({competitionLogs.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('violations')}
          className={`px-4 py-2 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-2 text-xs cursor-pointer ${
            activeTab === 'violations'
              ? 'bg-rose-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Sổ Vi Phạm ({violations.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('achievements')}
          className={`px-4 py-2 rounded-xl font-bold transition-all whitespace-nowrap flex items-center gap-2 text-xs cursor-pointer ${
            activeTab === 'achievements'
              ? 'bg-amber-500 text-slate-950 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Star className="w-4 h-4" />
          <span>Sổ Khen Thưởng ({achievements.length})</span>
        </button>
      </div>

      {/* 1. Tab Individual Student Rankings */}
      {activeTab === 'individual' && (
        <div className="space-y-4">
          {/* Quy tắc xếp hạng chuẩn của học sinh */}
          <div className="bg-gradient-to-r from-amber-50 via-blue-50 to-emerald-50 border border-amber-200/90 rounded-2xl p-3.5 sm:p-4 shadow-xs flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-amber-500 to-amber-600 text-slate-950 font-black shadow-xs shrink-0 mt-0.5">
              <Trophy className="w-5 h-5 text-white" />
            </div>
            <div className="text-xs space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-extrabold text-slate-900 text-sm">
                  Quy Tắc Xếp Hạng Thi Đua Học Sinh Lớp {classInfo.name}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px] border border-emerald-300">
                  Chuẩn QĐ 88/QĐ-THPTQT
                </span>
              </div>
              <p className="text-slate-700 leading-relaxed text-[11px] sm:text-xs">
                ⭐ <strong>Những học sinh không vi phạm nề nếp</strong> (0 điểm trừ) và có <strong>số điểm cộng nhiều nhất</strong> sẽ xếp được <strong>hạng nhất (Quán Quân)</strong>, theo thứ tự đó xếp tiếp theo cho các học sinh còn lại (ưu tiên điểm cộng giảm dần; đối với học sinh có vi phạm sẽ xếp sau và xét theo mức độ ít điểm trừ hơn, nhiều điểm cộng hơn).
              </p>
            </div>
          </div>

          {/* Filter and Period Selection */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="relative w-full sm:w-64">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Tìm tên học sinh..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 placeholder-slate-400 outline-none focus:border-blue-500 focus:bg-white text-xs font-medium"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
              <select
                value={selectedGroup}
                onChange={(e) => setSelectedGroup(e.target.value)}
                className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 font-medium outline-none focus:border-blue-500 text-xs"
              >
                <option value="all">Tất cả các Tổ</option>
                <option value="Tổ 1">Tổ 1</option>
                <option value="Tổ 2">Tổ 2</option>
                <option value="Tổ 3">Tổ 3</option>
                <option value="Tổ 4">Tổ 4</option>
              </select>

              {/* Period Filter Buttons */}
              <div className="flex items-center p-1 rounded-xl bg-slate-100 border border-slate-200">
                <button
                  onClick={() => setPeriod('total')}
                  className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                    period === 'total' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tích Lũy
                </button>
                <button
                  onClick={() => setPeriod('weekly')}
                  className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                    period === 'weekly' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tuần Này
                </button>
                <button
                  onClick={() => setPeriod('monthly')}
                  className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                    period === 'monthly' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tháng
                </button>
              </div>
            </div>
          </div>

          {/* Ranking Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-slate-100 text-slate-600 uppercase font-bold text-[11px] border-b border-slate-200">
                  <tr>
                    <th className="p-3.5 w-14 text-center">Hạng</th>
                    <th className="p-3.5">Học Sinh</th>
                    <th className="p-3.5">Mã HS</th>
                    <th className="p-3.5">Tổ</th>
                    <th className="p-3.5 text-center">Điểm Thưởng (+)</th>
                    <th className="p-3.5 text-center">Điểm Trừ (-)</th>
                    <th className="p-3.5 text-center">Điểm Tuần</th>
                    <th className="p-3.5 text-center">Điểm Tháng</th>
                    <th className="p-3.5 text-right">Tổng Điểm Tích Lũy</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredStudents.map((st) => {
                    const stStats = statsMap.get(st.id) || { bonuses: 0, deductions: 0, violationsCount: 0, isClean: true };
                    const rankInClass = sortedStudents.findIndex((s) => s.id === st.id);
                    const isRankOne = rankInClass === 0;
                    return (
                      <tr key={st.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3.5 text-center">
                          <div className="flex flex-col items-center justify-center">
                            {getRankBadge(rankInClass)}
                            {isRankOne && (
                              <span className="mt-0.5 px-1.5 py-0.2 rounded text-[8px] font-black uppercase tracking-wider bg-amber-400 text-slate-950 shadow-2xs">
                                Quán Quân
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-3.5">
                          <div className="flex items-center gap-2.5">
                            <img
                              src={st.avatar}
                              alt={st.fullName}
                              className="w-8 h-8 rounded-xl object-cover ring-1 ring-slate-200 shrink-0"
                            />
                            <div>
                              <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                                <span>{st.fullName}</span>
                                {stStats.isClean ? (
                                  <span className="px-1.5 py-0.2 rounded text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                    ✓ 0 vi phạm nề nếp
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-rose-100 text-rose-800 border border-rose-300">
                                    {stStats.violationsCount} vi phạm (-{stStats.deductions}đ)
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="p-3.5 font-mono font-bold text-blue-700">{st.studentCode}</td>
                        <td className="p-3.5 text-purple-700 font-bold">{st.group}</td>
                        <td className="p-3.5 text-center">
                          {stStats.bonuses > 0 ? (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-black text-[11px]">
                              +{stStats.bonuses}đ
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md font-bold text-xs text-slate-600 bg-slate-100 border border-slate-200">
                              0
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 text-center">
                          {stStats.deductions > 0 ? (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 font-black text-[11px]">
                              -{stStats.deductions}đ
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-md font-bold text-xs text-slate-600 bg-slate-100 border border-slate-200">
                              0
                            </span>
                          )}
                        </td>
                        <td className="p-3.5 text-center font-bold text-emerald-700">+{st.weeklyScore}</td>
                        <td className="p-3.5 text-center font-bold text-blue-700">+{st.monthlyScore}</td>
                        <td className="p-3.5 text-right">
                          <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 font-black border border-amber-300">
                            {st.totalScore} đ
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 2. Tab Group (Tổ) Rankings */}
      {activeTab === 'groups' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {groupStats.map((grp, idx) => {
            const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : '🎖️';
            return (
              <div
                key={grp.name}
                className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-blue-400 hover:shadow-md shadow-xs space-y-4 transition-all"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{medal}</span>
                    <div>
                      <h4 className="text-base font-bold text-slate-900">{grp.name}</h4>
                      <p className="text-xs text-slate-500">Sĩ số: {grp.count} học sinh</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-slate-500 block uppercase font-bold">Điểm TB</span>
                    <span className="text-2xl font-black text-amber-600">{grp.avgPts} đ</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-center pt-3 border-t border-slate-200">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium block">Tổng điểm</span>
                    <span className="text-base font-bold text-blue-700">{grp.totalPts} đ</span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <span className="text-[11px] text-slate-500 font-medium block">Điểm tuần</span>
                    <span className="text-base font-bold text-emerald-700">+{grp.weeklyPts} đ</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 3. Tab Logs */}
      {activeTab === 'logs' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50">
            <h3 className="font-bold text-slate-900 text-sm">Toàn Bộ Lịch Sử Điểm Thi Đua</h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDateSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-blue-50 border border-slate-200 text-slate-700 hover:text-blue-700 text-[11px] font-semibold transition-colors cursor-pointer"
                title="Đổi thứ tự sắp xếp theo ngày vi phạm / ghi nhận"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-blue-600" />
                <span>
                  Ngày: {dateSortOrder === 'desc' ? 'Mới nhất trước' : 'Cũ nhất trước'}
                </span>
              </button>
              <span className="text-xs text-slate-500 font-medium">{sortedCompetitionLogs.length} bản ghi</span>
            </div>
          </div>

          <div className="divide-y divide-slate-200">
            {sortedCompetitionLogs.map((log) => (
              <div
                key={log.id}
                className="p-3.5 flex items-center justify-between hover:bg-slate-50 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-xs">{log.studentName}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-800 border border-purple-200">
                      {log.group}
                    </span>
                    <span className="text-slate-500 text-xs font-medium">({log.category})</span>
                  </div>
                  <p className="text-xs text-slate-700 font-medium">{log.title}</p>
                  <p className="text-[11px] text-slate-500">
                    {log.date} • Người ghi: {log.recordedBy} {log.note ? `• ${log.note}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap justify-end">
                  <span
                    className={`px-3 py-1 rounded-full font-bold text-xs ${
                      log.points > 0
                        ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                        : 'bg-rose-100 text-rose-800 border border-rose-300'
                    }`}
                  >
                    {log.points > 0 ? `+${log.points}` : log.points} đ
                  </span>
                  <button
                    onClick={() => setEditingLog(log)}
                    className="px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-[11px] flex items-center gap-1 transition-all active:scale-95 cursor-pointer shadow-xs"
                    title="Sửa điểm thi đua này"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-amber-700" />
                    <span>Sửa điểm</span>
                  </button>
                  <button
                    onClick={() => {
                      if (
                        window.confirm(
                          `Xóa bản ghi điểm thi đua (${log.points > 0 ? '+' : ''}${log.points}đ) của học sinh ${
                            log.studentName
                          }?\n\nĐiểm số học sinh sẽ được hoàn lại tự động ngay tức thì.`
                        )
                      ) {
                        deleteCompetitionLog(log.id);
                      }
                    }}
                    className="px-2 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-semibold text-[11px] flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
                    title="Xóa bản ghi điểm này"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    <span>Xóa</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. Tab Violations */}
      {activeTab === 'violations' && (
        <div className="bg-white rounded-2xl border border-rose-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-rose-200 flex flex-wrap items-center justify-between gap-2 bg-rose-50/50">
            <h3 className="font-bold text-rose-700 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4" />
              <span>Danh Sách Vi Phạm Nề Nếp Đã Ghi Nhận</span>
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDateSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-rose-800 text-[11px] font-semibold transition-colors cursor-pointer"
                title="Đổi thứ tự sắp xếp theo ngày vi phạm"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-rose-600" />
                <span>
                  Ngày vi phạm: {dateSortOrder === 'desc' ? 'Mới nhất' : 'Cũ nhất'}
                </span>
              </button>
              <button
                onClick={() => setIsViolationOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer"
              >
                + Ghi Vi Phạm
              </button>
            </div>
          </div>

          {appealFeedback && (
            <div className="p-3 mx-4 mt-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{appealFeedback}</span>
            </div>
          )}

          <div className="divide-y divide-slate-200">
            {sortedViolations.map((vio) => (
              <div key={vio.id} className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-rose-50/30 transition-colors">
                <div className="space-y-1.5 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-slate-900 text-xs">{vio.studentName}</span>
                    <span className="text-purple-700 text-xs font-bold">({vio.group})</span>
                    <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold border border-rose-200">
                      {vio.type}
                    </span>

                    {/* Appeal status pills */}
                    {vio.appealed && (
                      <>
                        {(!vio.appealStatus || vio.appealStatus === 'pending') && (
                          <span className="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold border border-amber-300 flex items-center gap-1">
                            <Clock className="w-3 h-3 text-amber-600" />
                            <span>Đang chờ BCH Đoàn duyệt giải trình</span>
                          </span>
                        )}
                        {vio.appealStatus === 'accepted' && (
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold border border-emerald-300 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>BCH đã chấp thuận (Hoàn điểm)</span>
                          </span>
                        )}
                        {vio.appealStatus === 'rejected' && (
                          <span className="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold border border-slate-300 flex items-center gap-1">
                            <XCircle className="w-3 h-3 text-slate-500" />
                            <span>BCH đã bác bỏ</span>
                          </span>
                        )}
                      </>
                    )}
                  </div>
                  <p className="text-slate-800 text-xs">{vio.content}</p>
                  <p className="text-slate-500 text-[11px]">
                    Ngày: {vio.date} • Ghi nhận: {vio.reportedBy} • Xử lý: <span className="text-amber-700 font-bold">{vio.actionTaken}</span>
                  </p>

                  {/* Minh chứng ảnh đa phương tiện nếu có */}
                  {vio.proofImageUrl && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setViewingMedia({
                            url: vio.proofImageUrl!,
                            title: `Minh chứng vi phạm: ${vio.studentName}`,
                            subtitle: `${vio.type} • ${vio.content}`,
                            date: vio.date,
                            author: vio.reportedBy,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-700 font-bold text-[11px] transition-all cursor-pointer shadow-2xs"
                      >
                        <Camera className="w-3.5 h-3.5 text-blue-600" />
                        <span>Xem minh chứng ảnh</span>
                      </button>
                    </div>
                  )}

                  {/* Detail explanation snippet if appealed */}
                  {vio.appealed && (
                    <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200 text-[11px] space-y-1">
                      <div className="text-amber-900 font-bold flex items-center gap-1">
                        <MessageSquare className="w-3 h-3 text-amber-600" />
                        <span>Nội dung giải trình gửi BCH ({vio.appealedBy}):</span>
                      </div>
                      <p className="text-slate-700 italic pl-4">"{vio.appealReason}"</p>
                      {vio.appealResponse && (
                        <p className="text-emerald-800 font-medium pl-4">
                          👉 Phản hồi BCH: {vio.appealResponse}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex sm:flex-col items-end gap-2 shrink-0">
                  <span className="px-3 py-1 rounded-full bg-rose-100 text-rose-800 font-bold text-xs border border-rose-300">
                    -{vio.pointsDeducted} đ
                  </span>

                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    <button
                      onClick={() => setEditingViolation(vio)}
                      className="px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-[11px] flex items-center gap-1 transition-all active:scale-95 cursor-pointer shadow-xs"
                      title="Sửa điểm trừ vi phạm"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-amber-700" />
                      <span>Sửa điểm</span>
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(`Xóa điểm trừ vi phạm (-${vio.pointsDeducted}đ) của học sinh ${vio.studentName}?\n\nĐiểm số học sinh sẽ được hoàn lại ngay tức thì.`)) {
                          deleteViolation(vio.id);
                        }
                      }}
                      className="px-2 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-semibold text-[11px] flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
                      title="Xóa bản ghi vi phạm"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                      <span>Xóa</span>
                    </button>
                  </div>

                  {/* Appeal action button if not yet appealed */}
                  {!vio.appealed && (
                    <button
                      onClick={() => {
                        setAppealModalViolation(vio);
                        setAppealReason('');
                      }}
                      className="px-2.5 py-1 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 font-medium text-[10px] flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
                      title="Gửi giải trình vi phạm đến BCH Đoàn Trường"
                    >
                      <MessageSquare className="w-3 h-3 text-slate-500" />
                      <span>Giải Trình BCH</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 5. Tab Achievements */}
      {activeTab === 'achievements' && (
        <div className="bg-white rounded-2xl border border-amber-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-amber-200 flex flex-wrap items-center justify-between gap-2 bg-amber-50/50">
            <h3 className="font-bold text-amber-800 text-sm flex items-center gap-2">
              <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
              <span>Sổ Khen Thưởng & Tuyên Dương Học Sinh</span>
            </h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDateSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-300 text-amber-900 text-[11px] font-semibold transition-colors cursor-pointer"
                title="Đổi thứ tự sắp xếp theo ngày khen thưởng"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-amber-600" />
                <span>
                  Ngày thưởng: {dateSortOrder === 'desc' ? 'Mới nhất' : 'Cũ nhất'}
                </span>
              </button>
              <button
                onClick={() => setIsAchievementOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                + Khen Thưởng
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-200">
            {sortedAchievements.map((ach) => (
              <div key={ach.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-amber-50/30">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-slate-900 text-xs">{ach.studentName}</span>
                    <span className="text-purple-700 text-xs font-bold">({ach.group})</span>
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold border border-amber-300">
                      Cấp {ach.level}
                    </span>
                  </div>
                  <p className="text-amber-900 font-bold text-xs">{ach.title}</p>
                  <p className="text-slate-600 text-[11px]">{ach.description} • Ngày: {ach.date}</p>

                  {/* Minh chứng ảnh khen thưởng / giấy khen */}
                  {ach.proofImageUrl && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          setViewingMedia({
                            url: ach.proofImageUrl!,
                            title: `Minh chứng khen thưởng: ${ach.studentName}`,
                            subtitle: `${ach.title} • Cấp ${ach.level}`,
                            date: ach.date,
                            author: ach.reportedBy,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-[11px] transition-all cursor-pointer shadow-2xs"
                      >
                        <Award className="w-3.5 h-3.5 text-amber-600" />
                        <span>Xem ảnh giấy khen / chứng nhận</span>
                      </button>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-900 font-bold text-xs border border-amber-300">
                    +{ach.pointsBonus} đ
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => setEditingAchievement(ach)}
                      className="px-2.5 py-1 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-[11px] flex items-center gap-1 transition-all active:scale-95 cursor-pointer shadow-xs"
                      title="Sửa điểm thưởng thành tích"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-amber-700" />
                      <span>Sửa điểm</span>
                    </button>
                    <button
                      onClick={() => {
                        if (window.confirm(`Xóa điểm thưởng (+${ach.pointsBonus}đ) của học sinh ${ach.studentName}?\n\nĐiểm số học sinh sẽ được điều chỉnh trừ lại ngay tức thì.`)) {
                          deleteAchievement(ach.id);
                        }
                      }}
                      className="px-2 py-1 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 font-semibold text-[11px] flex items-center gap-1 transition-all active:scale-95 cursor-pointer"
                      title="Xóa bản ghi khen thưởng"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                      <span>Xóa</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Modals */}
      {(isAddScoreOpen || Boolean(editingLog)) && (
        <AddScoreModal
          isOpen={isAddScoreOpen || Boolean(editingLog)}
          initialLog={editingLog}
          onClose={() => {
            setIsAddScoreOpen(false);
            setEditingLog(null);
          }}
        />
      )}
      {(isViolationOpen || Boolean(editingViolation)) && (
        <ViolationModal
          isOpen={isViolationOpen || Boolean(editingViolation)}
          initialViolation={editingViolation}
          onClose={() => {
            setIsViolationOpen(false);
            setEditingViolation(null);
          }}
          onSwitchToAchievement={() => {
            setIsViolationOpen(false);
            setEditingViolation(null);
            setIsAchievementOpen(true);
          }}
        />
      )}
      {(isAchievementOpen || Boolean(editingAchievement)) && (
        <AchievementModal
          isOpen={isAchievementOpen || Boolean(editingAchievement)}
          initialAchievement={editingAchievement}
          onClose={() => {
            setIsAchievementOpen(false);
            setEditingAchievement(null);
          }}
          onSwitchToViolation={() => {
            setIsAchievementOpen(false);
            setEditingAchievement(null);
            setIsViolationOpen(true);
          }}
        />
      )}

      {/* Appeal Submission Modal */}
      {appealModalViolation && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-amber-600" />
                <span>GỬI GIẢI TRÌNH ĐẾN BCH ĐOÀN TRƯỜNG</span>
              </h3>
              <button
                onClick={() => setAppealModalViolation(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="flex items-center justify-between font-bold text-slate-800">
                <span>Học sinh: {appealModalViolation.studentName} ({appealModalViolation.group})</span>
                <span className="text-rose-600 font-extrabold">-{appealModalViolation.pointsDeducted} điểm</span>
              </div>
              <p className="text-slate-600">Lỗi: {appealModalViolation.type} - {appealModalViolation.content}</p>
              <p className="text-[10px] text-slate-400">
                Ngày: {appealModalViolation.date} • Ghi nhận: {appealModalViolation.reportedBy}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              💡 Giải trình sẽ được chuyển trực tiếp đến Cổng làm việc của Ban Chấp Hành Đoàn Trường & Ban Thi Đua Cờ Đỏ để xem xét hoàn lại điểm trừ thi đua cho lớp.
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!appealReason.trim() || !appealModalViolation) return;
                appealViolation(
                  appealModalViolation.id,
                  appealReason.trim(),
                  currentUser?.fullName || classInfo.homeroomTeacher || 'GVCN'
                );
                setAppealFeedback(`Đã gửi giải trình của em ${appealModalViolation.studentName} đến BCH Đoàn trường thành công!`);
                setTimeout(() => setAppealFeedback(null), 5000);
                setAppealModalViolation(null);
                setAppealReason('');
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase">
                  Lý Do Giải Trình & Minh Chứng (Giấy y tế, hoạt động đột xuất...):
                </label>
                <textarea
                  rows={4}
                  value={appealReason}
                  onChange={(e) => setAppealReason(e.target.value)}
                  placeholder="Nhập chi tiết căn cứ giải trình để BCH Đoàn trường thẩm định và hủy quyết định trừ điểm..."
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-medium focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAppealModalViolation(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-md shadow-amber-600/20 flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>XÁC NHẬN GỬI BCH ĐOÀN</span>
                </button>
              </div>
            </form>
          </div>
        </div>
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

      {/* Smart Scan Image & Paste List Modal */}
      {isSmartImportOpen && (
        <SmartImportScoresModal
          isOpen={isSmartImportOpen}
          onClose={() => setIsSmartImportOpen(false)}
        />
      )}
    </div>
  );
};
