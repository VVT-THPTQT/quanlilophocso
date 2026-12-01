import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ReferenceLine,
  Cell,
} from 'recharts';
import {
  TrendingUp,
  BarChart2,
  Calendar,
  Award,
  ArrowUpRight,
  ArrowDownRight,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Star,
  Users,
  Layers,
  ChevronRight,
  Info,
  Sparkles,
} from 'lucide-react';
import { ClassInfo, Student, Violation, Achievement, AttendanceRecord, WeeklyReport } from '../../types';
import { WeeklyReportService } from '../../services/weeklyReportService';

interface WeeklyProgressTrackerProps {
  classInfo: ClassInfo;
  students: Student[];
  violations: Violation[];
  achievements: Achievement[];
  attendance: AttendanceRecord[];
  onNavigateTab: (tab: string) => void;
}

type TimeRangeFilter = 'past_and_current' | 'recent8' | 'sem1' | 'sem2' | 'all';

export const WeeklyProgressTracker: React.FC<WeeklyProgressTrackerProps> = ({
  classInfo,
  students,
  violations,
  achievements,
  attendance,
  onNavigateTab,
}) => {
  const [timeRange, setTimeRange] = useState<TimeRangeFilter>('recent8');
  const [selectedWeekDetail, setSelectedWeekDetail] = useState<WeeklyReport | null>(null);
  const [chartMetric, setChartMetric] = useState<'avgScore' | 'combined'>('avgScore');

  // Generate or retrieve all 37 weeks
  const allReports = useMemo(() => {
    return WeeklyReportService.getWeeklyReports(
      classInfo,
      students,
      violations,
      achievements,
      attendance
    );
  }, [classInfo, students, violations, achievements, attendance]);

  const currentWeekNumber = useMemo(() => {
    return WeeklyReportService.getCurrentWeekNumber(classInfo.academicYear);
  }, [classInfo.academicYear]);

  // Filtered reports based on selected range
  const filteredReports = useMemo(() => {
    switch (timeRange) {
      case 'recent8': {
        // 8 weeks around current week (or first 8 weeks)
        const start = Math.max(1, currentWeekNumber - 5);
        const end = Math.min(37, start + 7);
        return allReports.filter((r) => r.weekNumber >= start && r.weekNumber <= end);
      }
      case 'past_and_current': {
        return allReports.filter((r) => r.weekNumber <= Math.max(1, currentWeekNumber));
      }
      case 'sem1': {
        return allReports.filter((r) => r.semester === 1);
      }
      case 'sem2': {
        return allReports.filter((r) => r.semester === 2);
      }
      case 'all':
      default:
        return allReports;
    }
  }, [allReports, timeRange, currentWeekNumber]);

  // Transform data for recharts
  const chartData = useMemo(() => {
    return filteredReports.map((r, index, arr) => {
      const prev = index > 0 ? arr[index - 1] : null;
      const scoreDiff = prev ? Math.round((r.avgScore - prev.avgScore) * 10) / 10 : 0;
      const isCurrent = r.weekNumber === currentWeekNumber;
      const isPastOrCurrent = r.weekNumber <= currentWeekNumber;

      return {
        raw: r,
        weekNumber: r.weekNumber,
        name: `T${r.weekNumber}`,
        fullName: `Tuần ${r.weekNumber}`,
        dateRange: r.dateRangeText,
        theme: r.theme || 'Nề nếp thi đua',
        'Điểm TB Lớp': r.avgScore,
        'Chuyên Cần (%)': r.attendanceRate,
        violations: r.totalViolations,
        achievements: r.totalAchievements,
        leadingGroup: r.leadingGroup || 'Tổ 1',
        scoreDiff,
        isCurrent,
        isPastOrCurrent,
      };
    });
  }, [filteredReports, currentWeekNumber]);

  // Overall Statistics for Past and Current Evaluated Weeks
  const stats = useMemo(() => {
    const evaluatedWeeks = allReports.filter((r) => r.weekNumber <= currentWeekNumber);
    if (evaluatedWeeks.length === 0) {
      return {
        overallAvg: 95,
        highestWeek: allReports[0] || null,
        lowestWeek: allReports[0] || null,
        avgAttendance: 98,
        totalViolations: 0,
        totalAchievements: 0,
      };
    }

    const sumScore = evaluatedWeeks.reduce((acc, r) => acc + r.avgScore, 0);
    const overallAvg = Math.round((sumScore / evaluatedWeeks.length) * 10) / 10;

    const sumAtt = evaluatedWeeks.reduce((acc, r) => acc + r.attendanceRate, 0);
    const avgAttendance = Math.round(sumAtt / evaluatedWeeks.length);

    let highestWeek = evaluatedWeeks[0];
    let lowestWeek = evaluatedWeeks[0];

    evaluatedWeeks.forEach((r) => {
      if (r.avgScore > highestWeek.avgScore) highestWeek = r;
      if (r.avgScore < lowestWeek.avgScore) lowestWeek = r;
    });

    const totalViolations = evaluatedWeeks.reduce((acc, r) => acc + r.totalViolations, 0);
    const totalAchievements = evaluatedWeeks.reduce((acc, r) => acc + r.totalAchievements, 0);

    return {
      overallAvg,
      highestWeek,
      lowestWeek,
      avgAttendance,
      totalViolations,
      totalAchievements,
    };
  }, [allReports, currentWeekNumber]);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-sm space-y-6">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2 h-6 bg-blue-600 rounded-full"></span>
            <h3 className="text-base sm:text-lg font-black text-slate-900 tracking-tight flex items-center gap-2">
              <span>Tiến Độ Thi Đua Hàng Tuần Lớp {classInfo.name}</span>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
                Tuần Hiện Tại: T{currentWeekNumber}
              </span>
            </h3>
          </div>
          <p className="text-xs text-slate-500">
            Biểu đồ cột theo dõi sự biến thiên điểm số trung bình thi đua nề nếp và chuyên cần của cả lớp qua 37 tuần học (QĐ 88)
          </p>
        </div>

        {/* Range Filters & Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Chart Metric Toggle */}
          <div className="inline-flex rounded-xl p-1 bg-slate-100 border border-slate-200 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setChartMetric('avgScore')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                chartMetric === 'avgScore'
                  ? 'bg-white text-blue-700 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Điểm TB Cả Lớp
            </button>
            <button
              type="button"
              onClick={() => setChartMetric('combined')}
              className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                chartMetric === 'combined'
                  ? 'bg-white text-blue-700 font-bold shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Điểm & Chuyên Cần
            </button>
          </div>

          {/* Time Range Selector */}
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as TimeRangeFilter)}
            className="px-3 py-1.5 bg-white rounded-xl border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-blue-500 cursor-pointer shadow-xs"
          >
            <option value="recent8">8 Tuần trọng tâm</option>
            <option value="past_and_current">Đến tuần hiện tại (T1 - T{currentWeekNumber})</option>
            <option value="sem1">Học kỳ I (Tuần 1 - 19)</option>
            <option value="sem2">Học kỳ II (Tuần 20 - 37)</option>
            <option value="all">Toàn bộ 37 Tuần</option>
          </select>

          <button
            type="button"
            onClick={() => onNavigateTab('reports')}
            className="px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <span>Sổ Báo Cáo 37 Tuần</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onNavigateTab('reports')}
            className="px-3 py-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer"
            title="Mở Báo Cáo Tháng và Giai Đoạn Từ Tuần ... Đến Tuần ..."
          >
            <span>Báo Cáo Tháng & Giai Đoạn</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 4 Summary Highlight Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200/70 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] uppercase font-bold text-blue-700 tracking-wider">Điểm TB Toàn Khóa</p>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-black text-slate-900">{stats.overallAvg}</span>
              <span className="text-[11px] text-slate-500 font-semibold">/ 100đ</span>
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200/70 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Award className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] uppercase font-bold text-emerald-700 tracking-wider">Tuần Đạt Điểm Đỉnh</p>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-black text-slate-900">
                {stats.highestWeek ? `T${stats.highestWeek.weekNumber}` : '--'}
              </span>
              <span className="text-xs font-bold text-emerald-700">
                ({stats.highestWeek ? `${stats.highestWeek.avgScore}đ` : '--'})
              </span>
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-amber-50/60 border border-amber-200/70 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] uppercase font-bold text-amber-800 tracking-wider">Chuyên Cần TB</p>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-black text-slate-900">{stats.avgAttendance}%</span>
              <span className="text-[11px] text-slate-500 font-semibold">Hiện diện</span>
            </div>
          </div>
        </div>

        <div className="p-3.5 rounded-xl bg-indigo-50/60 border border-indigo-200/70 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
            <Sparkles className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] uppercase font-bold text-indigo-800 tracking-wider">Khen Thưởng / Lỗi</p>
            <div className="flex items-baseline gap-1.5">
              <span className="text-sm font-bold text-emerald-700">+{stats.totalAchievements}</span>
              <span className="text-xs text-slate-400">/</span>
              <span className="text-sm font-bold text-rose-600">-{stats.totalViolations}</span>
              <span className="text-[10px] text-slate-500">lượt</span>
            </div>
          </div>
        </div>
      </div>

      {/* Bar Chart Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-500 px-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm bg-blue-600 inline-block"></span>
              <strong className="text-slate-700">Điểm TB Lớp</strong>
            </span>
            {chartMetric === 'combined' && (
              <span className="inline-flex items-center gap-1.5 ml-2">
                <span className="w-3 h-3 rounded-sm bg-emerald-500 inline-block"></span>
                <strong className="text-slate-700">Chuyên Cần (%)</strong>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 ml-3 text-[11px] text-slate-400">
              <span className="w-3.5 border-t border-dashed border-emerald-600 inline-block"></span>
              <span>Chuẩn Loại Tốt (≥ 80đ)</span>
            </span>
          </div>
          <span className="text-[11px] font-medium italic hidden sm:inline">
            * Nhấp vào cột hoặc dòng bảng để xem nhanh chi tiết tuần
          </span>
        </div>

        <div className="h-72 sm:h-80 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 15, right: 10, left: -15, bottom: 5 }}
              onClick={(e: any) => {
                if (e && e.activePayload && e.activePayload[0]) {
                  setSelectedWeekDetail(e.activePayload[0].payload.raw);
                }
              }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" vertical={false} />
              <XAxis
                dataKey="name"
                stroke="#64748B"
                fontSize={11}
                tickLine={false}
                interval={0}
              />
              <YAxis
                stroke="#64748B"
                fontSize={11}
                tickLine={false}
                domain={[60, 100]}
                ticks={[60, 70, 80, 90, 100]}
              />
              <Tooltip
                content={({ active, payload }) => {
                  if (active && payload && payload.length) {
                    const data = payload[0].payload;
                    return (
                      <div className="bg-slate-900/95 text-white p-3 rounded-xl shadow-xl text-xs space-y-1.5 border border-slate-700 max-w-xs backdrop-blur-xs">
                        <div className="flex items-center justify-between gap-2 border-b border-slate-700 pb-1.5">
                          <span className="font-extrabold text-amber-400">{data.fullName} ({data.dateRange})</span>
                          {data.isCurrent && (
                            <span className="text-[9px] bg-blue-500 text-white px-1.5 py-0.5 rounded-full font-bold">
                              Tuần này
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-300 italic">{data.theme}</p>
                        <div className="grid grid-cols-2 gap-2 pt-1">
                          <div>
                            <span className="text-[10px] text-slate-400 block">Điểm TB Lớp:</span>
                            <span className="text-base font-black text-emerald-400">{data['Điểm TB Lớp']}đ</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block">So tuần trước:</span>
                            <span className={`text-xs font-bold ${data.scoreDiff >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {data.scoreDiff > 0 ? `+${data.scoreDiff}` : data.scoreDiff}đ
                            </span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block">Chuyên cần:</span>
                            <span className="text-xs font-bold text-blue-300">{data['Chuyên Cần (%)']}%</span>
                          </div>
                          <div>
                            <span className="text-[10px] text-slate-400 block">Tổ dẫn đầu:</span>
                            <span className="text-xs font-bold text-amber-300">{data.leadingGroup}</span>
                          </div>
                        </div>
                        <div className="pt-1 text-[10px] text-slate-400 flex justify-between border-t border-slate-800">
                          <span>Vi phạm: <strong className="text-rose-400">{data.violations}</strong></span>
                          <span>Khen thưởng: <strong className="text-emerald-400">{data.achievements}</strong></span>
                        </div>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <ReferenceLine
                y={80}
                stroke="#059669"
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: 'Chuẩn Tốt (80đ)',
                  position: 'insideTopLeft',
                  fill: '#059669',
                  fontSize: 10,
                  fontWeight: 'bold',
                }}
              />
              <Bar dataKey="Điểm TB Lớp" radius={[6, 6, 0, 0]}>
                {chartData.map((entry) => (
                  <Cell
                    key={`cell-${entry.weekNumber}`}
                    fill={
                      entry.isCurrent
                        ? '#2563EB' // Active current week: vibrant blue
                        : entry['Điểm TB Lớp'] >= 80
                        ? '#3B82F6' // Standard high score
                        : entry['Điểm TB Lớp'] >= 65
                        ? '#F59E0B' // Caution
                        : '#EF4444' // Low
                    }
                    className="cursor-pointer transition-opacity hover:opacity-80"
                  />
                ))}
              </Bar>
              {chartMetric === 'combined' && (
                <Bar dataKey="Chuyên Cần (%)" fill="#10B981" radius={[6, 6, 0, 0]} />
              )}
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Selected Week Detail Flyout Banner (if clicked) */}
      {selectedWeekDetail && (
        <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-all animate-fadeIn">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black text-sm shrink-0">
              T{selectedWeekDetail.weekNumber}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-bold text-slate-900">
                  {selectedWeekDetail.title}: {selectedWeekDetail.theme || 'Chủ đề thi đua'}
                </h4>
                <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-white text-blue-700 border border-blue-200">
                  {selectedWeekDetail.dateRangeText}
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Điểm TB: <strong className="text-blue-700">{selectedWeekDetail.avgScore}đ</strong> • Chuyên cần:{' '}
                <strong>{selectedWeekDetail.attendanceRate}%</strong> • Đi muộn:{' '}
                <strong className="text-amber-700">{selectedWeekDetail.lateCount || 0} lượt</strong> • Vắng:{' '}
                <strong className="text-rose-600">
                  {selectedWeekDetail.totalAbsents || 0} lượt
                  {selectedWeekDetail.totalAbsents ? ` (${selectedWeekDetail.excusedAbsents || 0} phép, ${selectedWeekDetail.unexcusedAbsents || 0} KP)` : ''}
                </strong> • Tổ dẫn đầu:{' '}
                <strong className="text-amber-700">{selectedWeekDetail.leadingGroup}</strong> • Vi phạm:{' '}
                <strong className="text-rose-600">{selectedWeekDetail.totalViolations}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
            <button
              type="button"
              onClick={() => onNavigateTab('reports')}
              className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs transition-all cursor-pointer"
            >
              Mở chi tiết báo cáo tuần
            </button>
            <button
              type="button"
              onClick={() => setSelectedWeekDetail(null)}
              className="px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-600 text-xs font-semibold border border-slate-200 cursor-pointer"
            >
              Đóng
            </button>
          </div>
        </div>
      )}

      {/* Progress Data Table */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-2">
            <BarChart2 className="w-4 h-4 text-blue-600" />
            <span>Bảng Tổng Hợp Chi Tiết Điểm Thi Đua Các Tuần</span>
          </h4>
          <span className="text-[11px] text-slate-500 font-semibold">
            Hiển thị {filteredReports.length} tuần học
          </span>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200 shadow-xs">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 text-[11px]">
                <th className="py-3 px-3.5">Tuần Học</th>
                <th className="py-3 px-3.5">Thời Gian</th>
                <th className="py-3 px-3.5">Chủ Đề Trọng Tâm</th>
                <th className="py-3 px-3.5 text-center">Điểm TB Cả Lớp</th>
                <th className="py-3 px-3.5 text-center">Biến Thiên (Δ)</th>
                <th className="py-3 px-3.5 text-center">Chuyên Cần</th>
                <th className="py-3 px-3.5 text-center">Vi Phạm / Thưởng</th>
                <th className="py-3 px-3.5">Tổ Dẫn Đầu</th>
                <th className="py-3 px-3.5 text-right">Chi Tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {filteredReports.map((report, idx) => {
                const prev = idx > 0 ? filteredReports[idx - 1] : null;
                const diff = prev ? Math.round((report.avgScore - prev.avgScore) * 10) / 10 : 0;
                const isCurrent = report.weekNumber === currentWeekNumber;
                const isSelected = selectedWeekDetail?.weekNumber === report.weekNumber;

                // Conduct rating color based on Decision 88
                const scoreColor =
                  report.avgScore >= 80
                    ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
                    : report.avgScore >= 65
                    ? 'text-blue-700 bg-blue-50 border-blue-200'
                    : report.avgScore >= 50
                    ? 'text-amber-700 bg-amber-50 border-amber-200'
                    : 'text-rose-700 bg-rose-50 border-rose-200';

                return (
                  <tr
                    key={report.id || `week-${report.weekNumber}`}
                    onClick={() => setSelectedWeekDetail(report)}
                    className={`hover:bg-blue-50/50 transition-colors cursor-pointer ${
                      isCurrent ? 'bg-blue-50/30 font-medium' : ''
                    } ${isSelected ? 'ring-2 ring-blue-500 bg-blue-50/70' : ''}`}
                  >
                    <td className="py-3 px-3.5">
                      <div className="flex items-center gap-2">
                        <span className={`w-7 h-7 rounded-lg flex items-center justify-center font-bold text-xs ${
                          isCurrent
                            ? 'bg-blue-600 text-white shadow-xs'
                            : 'bg-slate-100 text-slate-700'
                        }`}>
                          T{report.weekNumber}
                        </span>
                        <div>
                          <span className="font-bold text-slate-900 block leading-tight">{report.title}</span>
                          <span className="text-[10px] text-slate-400">HK{report.semester}</span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3.5 text-slate-600 whitespace-nowrap text-[11px]">
                      {report.dateRangeText}
                    </td>

                    <td className="py-3 px-3.5 text-slate-800 max-w-xs truncate text-[11px]" title={report.theme}>
                      {report.theme || 'Ổn định nề nếp thi đua'}
                    </td>

                    <td className="py-3 px-3.5 text-center whitespace-nowrap">
                      <span className={`inline-block px-2.5 py-1 rounded-full font-black text-xs border ${scoreColor}`}>
                        {report.avgScore}đ
                      </span>
                    </td>

                    <td className="py-3 px-3.5 text-center whitespace-nowrap font-bold text-xs">
                      {idx === 0 ? (
                        <span className="text-slate-400 text-[11px] font-normal">--</span>
                      ) : diff > 0 ? (
                        <span className="text-emerald-600 inline-flex items-center gap-0.5">
                          <ArrowUpRight className="w-3 h-3" /> +{diff}
                        </span>
                      ) : diff < 0 ? (
                        <span className="text-rose-600 inline-flex items-center gap-0.5">
                          <ArrowDownRight className="w-3 h-3" /> {diff}
                        </span>
                      ) : (
                        <span className="text-slate-400 text-[11px] font-normal">0.0</span>
                      )}
                    </td>

                    <td className="py-3 px-3.5 text-center whitespace-nowrap">
                      <div className="inline-flex flex-col items-center">
                        <span className="font-bold text-slate-800">{report.attendanceRate}%</span>
                        <div className="w-12 h-1.5 bg-slate-100 rounded-full overflow-hidden mt-0.5">
                          <div
                            className={`h-full rounded-full ${
                              report.attendanceRate >= 95 ? 'bg-emerald-500' : 'bg-amber-500'
                            }`}
                            style={{ width: `${report.attendanceRate}%` }}
                          />
                        </div>
                        {(Boolean(report.lateCount) || Boolean(report.totalAbsents)) && (
                          <span className="text-[9px] text-rose-600 font-bold mt-0.5">
                            {report.lateCount ? `${report.lateCount} trễ` : ''}
                            {report.lateCount && report.totalAbsents ? ' • ' : ''}
                            {report.totalAbsents ? `${report.totalAbsents} vắng` : ''}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className="py-3 px-3.5 text-center whitespace-nowrap text-[11px]">
                      <span className="text-rose-600 font-bold">{report.totalViolations} lỗi</span>
                      <span className="text-slate-300 mx-1">/</span>
                      <span className="text-emerald-600 font-bold">{report.totalAchievements} thưởng</span>
                    </td>

                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 bg-slate-100 px-2 py-0.5 rounded-md">
                        <Award className="w-3 h-3 text-amber-500" />
                        <span>{report.leadingGroup || 'Tổ 1'}</span>
                      </span>
                    </td>

                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onNavigateTab('reports');
                        }}
                        className="p-1 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors inline-flex items-center"
                        title="Xem báo cáo chi tiết tuần này"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
