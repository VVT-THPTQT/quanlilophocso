import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { Violation } from '../../types';
import { getStudentStatsMap, sortStudentsByDisciplineAndBonus } from '../../utils/studentRanking';
import { sortRecordsByEventDate } from '../../utils/dateSort';
import { MediaLightboxModal } from '../common/MediaLightboxModal';
import {
  Trophy,
  Star,
  Award,
  CheckSquare,
  Bell,
  Clock,
  Calendar,
  AlertTriangle,
  UserCheck,
  TrendingUp,
  Sparkles,
  CheckCircle2,
  Lock,
  ShieldCheck,
  MessageSquare,
  Send,
  XCircle,
  Camera,
  FileSpreadsheet,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { GradebookService } from '../../services/gradebookService';

export const StudentPortal: React.FC = () => {
  const {
    currentStudent,
    students,
    allStudents,
    classInfo,
    allClasses,
    attendance,
    competitionLogs,
    violations,
    achievements,
    notifications,
    assignments,
    currentUser,
    toggleCompleteAssignment,
    officerAppointments,
    setActiveTab,
    loginAs,
    appealViolation,
  } = useApp();

  const [studentAppealVio, setStudentAppealVio] = useState<Violation | null>(null);
  const [studentAppealReason, setStudentAppealReason] = useState<string>('');
  const [appealSentFeedback, setAppealSentFeedback] = useState<string | null>(null);
  const [viewingMedia, setViewingMedia] = useState<{ url: string; title: string; subtitle?: string; date?: string; author?: string } | null>(null);
  const [studentGradeSemester, setStudentGradeSemester] = useState<1 | 2 | 'year'>(1);
  const [isGradebookExpanded, setIsGradebookExpanded] = useState(true);

  const student = currentStudent || students[0];

  // Resolve accurate class and teacher info for this student
  const studentClass =
    (student?.classId && allClasses ? allClasses.find((c) => c.id === student.classId) : null) ||
    (currentUser?.classId && allClasses ? allClasses.find((c) => c.id === currentUser.classId) : null) ||
    classInfo;
  const teacherName = studentClass?.homeroomTeacher || classInfo?.homeroomTeacher || 'GVCN';

  // Check if this student is appointed as an officer by GVCN
  const appointment = (officerAppointments || []).find(
    (a) => a.studentId === student?.id && (a.classId === studentClass?.id || (!a.classId && studentClass?.id === 'cls-11a2'))
  );

  // Get student list for this specific class
  const classStudents = (allStudents || []).filter(
    (s) => s.classId === studentClass?.id || (!s.classId && studentClass?.id === 'cls-11a2')
  );
  const currentClassStudentList = classStudents.length > 0 ? classStudents : (students || []);

  // Subject scores for this student (synced with SMAS / vnEdu electronic gradebook)
  const studentSubjectScores = useMemo(() => {
    if (!student) return [];
    return GradebookService.getStudentAllSubjectScores(
      student.id,
      student.studentCode,
      studentClass?.id || 'cls-11a2',
      studentGradeSemester,
      currentClassStudentList,
      studentClass
    );
  }, [student, studentClass, studentGradeSemester, currentClassStudentList]);

  // Calculate student ranking in class & group according to rule:
  // "Những học sinh không vi phạm nề nếp và có số điểm cộng nhiều nhất sẽ xếp được hạng nhất, theo thứ tự đó xếp tiếp theo cho các học sinh còn lại."
  const statsMap = useMemo(() => {
    return getStudentStatsMap(currentClassStudentList, violations || [], achievements || [], competitionLogs || [], attendance || []);
  }, [currentClassStudentList, violations, achievements, competitionLogs, attendance]);

  const sortedClass = useMemo(() => {
    return sortStudentsByDisciplineAndBonus(currentClassStudentList, statsMap, (s) => s.totalScore ?? 100);
  }, [currentClassStudentList, statsMap]);
  const classRank = sortedClass.findIndex((s) => s.id === student?.id) + 1;

  const groupStudents = useMemo(() => {
    const list = currentClassStudentList.filter((s) => s.group === student?.group);
    return sortStudentsByDisciplineAndBonus(list, statsMap, (s) => s.totalScore ?? 100);
  }, [currentClassStudentList, student?.group, statsMap]);
  const groupRank = groupStudents.findIndex((s) => s.id === student?.id) + 1;

  // Attendance stats for student
  const myAttendance = (attendance || []).filter((a) => a.studentId === student?.id);
  const presentCount = myAttendance.filter((a) => a.status === 'present').length;
  const lateCount = myAttendance.filter((a) => a.status === 'late').length;
  const excusedCount = myAttendance.filter((a) => a.status === 'excused').length;
  const unexcusedCount = myAttendance.filter((a) => a.status === 'unexcused').length;

  const myLogs = sortRecordsByEventDate(
    (competitionLogs || []).filter((l) => l.studentId === student?.id),
    'desc'
  );
  const myViolations = sortRecordsByEventDate(
    (violations || []).filter((v) => v.studentId === student?.id),
    'desc'
  );
  const myAchievements = sortRecordsByEventDate(
    (achievements || []).filter((a) => a.studentId === student?.id),
    'desc'
  );

  // Filter assignments for student's class
  const classAssignments = (assignments || []).filter(
    (a) => !a.classId || a.classId === 'all' || a.classId === studentClass?.id || a.classId === classInfo?.id
  );

  // Filter and format notifications for student's class
  const classNotifications = (notifications || [])
    .filter(
      (n) => !n.classId || n.classId === 'all' || n.classId === studentClass?.id || n.classId === classInfo?.id
    )
    .filter((n) => StorageService.isNotificationWithin7Days(n));

  if (!student) {
    return <div className="text-slate-900 p-6">Không tìm thấy thông tin học sinh.</div>;
  }

  return (
    <div className="space-y-5 pb-12 text-xs text-slate-800">
      {/* Strict Student Privacy Banner */}
      <div className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <span className="font-extrabold text-xs block">Không Gian Học Tập Cá Nhân Riêng Tư</span>
            <span className="text-[11px] text-emerald-700 font-medium">
              Bạn đang xem dữ liệu cá nhân của <strong>{student.fullName}</strong> ({student.studentCode}). Dữ liệu được bảo mật tuyệt đối.
            </span>
          </div>
        </div>
        <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-emerald-300 text-emerald-800 text-[11px] font-bold">
          <Lock className="w-3 h-3 text-emerald-600" />
          <span>Bảo Mật Cá Nhân</span>
        </div>
      </div>

      {/* Student Profile Card Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-blue-50/80 via-indigo-50/60 to-purple-50/70 border border-blue-200/80 shadow-xs relative overflow-hidden">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 relative z-10">
          <img
            src={student.avatar}
            alt={student.fullName}
            className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover ring-4 ring-blue-300 shadow-md"
          />

          <div className="text-center sm:text-left space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 border border-blue-300 text-blue-900 text-[11px] font-bold">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Cổng Học Sinh • Năm học {studentClass.academicYear || classInfo.academicYear}</span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-slate-900">{student.fullName}</h2>

            {appointment ? (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-100 border border-purple-300 text-purple-900 font-extrabold text-xs shadow-xs">
                  <ShieldCheck className="w-3.5 h-3.5 text-purple-700" />
                  <span>Ban Cán Sự: {appointment.role}</span>
                </span>
                <span className="text-[11px] text-purple-700 font-medium">
                  (QĐ số {appointment.decisionNumber} • Phê duyệt bởi GVCN {appointment.appointedBy})
                </span>
              </div>
            ) : (
              <div className="pt-0.5">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-600 font-medium text-[11px]">
                  Học sinh thành viên lớp
                </span>
              </div>
            )}

            <p className="text-slate-600 text-xs">
              Mã HS: <span className="font-mono font-bold text-slate-900">{student.studentCode}</span> | Lớp:{' '}
              <strong className="text-slate-900 font-bold">{studentClass.name}</strong> | {student.group} | GVCN:{' '}
              <strong className="text-blue-700 font-bold">{teacherName}</strong>
            </p>
          </div>
        </div>

        {/* Quick entry to Officer Portal if appointed */}
        {appointment && (
          <div className="mt-5 pt-4 border-t border-purple-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-purple-50/70 p-3.5 rounded-2xl border border-purple-200">
            <div className="flex items-center gap-2.5">
              <Award className="w-5 h-5 text-purple-700 shrink-0" />
              <div>
                <span className="font-extrabold text-xs text-purple-950 block">
                  Quyền Hạn Báo Cáo Cán Bộ Lớp Được GVCN Phân Công
                </span>
                <span className="text-[11px] text-purple-800">
                  Bạn có quyền ghi nhận vi phạm nề nếp và đề xuất khen thưởng việc tốt trong lớp.
                </span>
              </div>
            </div>
            <button
              onClick={() => setActiveTab('officer_portal')}
              className="px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer shrink-0"
            >
              <ShieldCheck className="w-4 h-4 text-amber-300" />
              <span>Vào Mục Cán Bộ Báo Cáo</span>
            </button>
          </div>
        )}
      </div>

      {/* 3 Trụ Cột Nề Nếp & Chuyên Cần Cá Nhân Của Học Sinh */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
        {/* 1. Chuyên Cần & Điểm Danh (Semantic Emerald) */}
        <div className="p-4 rounded-2xl bg-white border border-emerald-200/90 shadow-2xs text-center space-y-1 hover:border-emerald-400 transition-colors">
          <span className="text-[10px] font-black text-emerald-800 uppercase tracking-wider block">
            1. Chuyên Cần & Điểm Danh
          </span>
          <div className="text-2xl sm:text-3xl font-black text-emerald-700">
            {presentCount} buổi
          </div>
          <span className="text-[10px] text-slate-600 block font-semibold">
            {lateCount > 0 ? `${lateCount} trễ • ` : 'Không trễ • '}{excusedCount + unexcusedCount} vắng
          </span>
        </div>

        {/* 2. Điểm Tích Lũy Thi Đua QĐ 88 (Semantic Amber) */}
        <div className="p-4 rounded-2xl bg-white border border-amber-200/90 shadow-2xs text-center space-y-1 hover:border-amber-400 transition-colors">
          <span className="text-[10px] font-black text-amber-800 uppercase tracking-wider block">
            2. Điểm Thi Đua (QĐ 88)
          </span>
          <span className="text-2xl sm:text-3xl font-black text-amber-700">{student.totalScore} đ</span>
          <span className="text-[10px] text-emerald-700 block font-bold">+{student.weeklyScore} tuần này</span>
        </div>

        {/* 3. Xếp Hạng Trong Lớp 11A2 (Semantic Indigo) */}
        <div className="p-4 rounded-2xl bg-white border border-blue-200/90 shadow-2xs text-center space-y-1 hover:border-blue-400 transition-colors">
          <span className="text-[10px] font-black text-blue-800 uppercase tracking-wider block">
            3. Xếp Hạng Trong Lớp
          </span>
          <div className="text-2xl sm:text-3xl font-black text-blue-700 flex items-center justify-center gap-1">
            {classRank === 1 ? '🥇 #1' : classRank === 2 ? '🥈 #2' : classRank === 3 ? '🥉 #3' : `#${classRank}`}
          </div>
          <span className="text-[10px] text-slate-500 block font-semibold">
            {classRank === 1 ? 'Quán Quân • ' : ''}trên {currentClassStudentList.length} học sinh
          </span>
        </div>

        {/* 4. Xếp Hạng Trong Tổ */}
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-2xs text-center space-y-1 hover:border-slate-300 transition-colors">
          <span className="text-[10px] font-black text-slate-500 uppercase tracking-wider block">
            Hạng Trong {student.group}
          </span>
          <div className="text-2xl sm:text-3xl font-black text-slate-900">#{groupRank}</div>
          <span className="text-[10px] text-slate-500 block font-semibold">trên {groupStudents.length} bạn</span>
        </div>
      </div>

      {/* Sổ Điểm Chi Tiết Các Môn Học (Thông tư 22/2021/TT-BGDĐT) */}
      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center font-bold">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
                <span>Bảng Điểm Cá Nhân Các Môn Học (Thông Tư 22)</span>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-300">
                  SMAS / vnEdu
                </span>
              </h3>
              <p className="text-[11px] text-slate-500">
                Lớp: <strong className="text-slate-800">{studentClass.name}</strong> • Học sinh: <strong className="text-slate-800">{student.fullName}</strong> • Mã HS: <span className="font-mono font-bold text-slate-800">{student.studentCode}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            {/* Semester Switcher */}
            <div className="inline-flex rounded-xl p-1 bg-slate-100 border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setStudentGradeSemester(1)}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  studentGradeSemester === 1
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Học kỳ 1
              </button>
              <button
                type="button"
                onClick={() => setStudentGradeSemester(2)}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  studentGradeSemester === 2
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Học kỳ 2
              </button>
              <button
                type="button"
                onClick={() => setStudentGradeSemester('year')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  studentGradeSemester === 'year'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Cả Năm
              </button>
            </div>

            <button
              type="button"
              onClick={() => setIsGradebookExpanded(!isGradebookExpanded)}
              className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              title={isGradebookExpanded ? 'Thu gọn' : 'Mở rộng'}
            >
              {isGradebookExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Note on TT22 */}
        <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200 text-[11px] text-blue-900 flex items-start gap-2">
          <span className="font-bold shrink-0">💡 Quy định:</span>
          <span>
            Điểm ĐĐGtx (Thường xuyên), ĐĐGgk (Giữa kỳ - HS2), ĐĐGck (Cuối kỳ - HS3). Điểm trung bình môn (ĐTBmhk) sẽ được hệ thống chốt tự động sau khi hoàn tất kỳ thi cuối kỳ.
          </span>
        </div>

        {isGradebookExpanded && (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100/90 text-slate-700 text-[11px] font-bold border-b border-slate-200 divide-x divide-slate-200">
                  <th className="py-2.5 px-3 w-10 text-center">STT</th>
                  <th className="py-2.5 px-3 min-w-[150px]">Môn học & Giáo viên</th>
                  {studentGradeSemester === 'year' ? (
                    <>
                      <th className="py-2.5 px-3 text-center w-24 bg-blue-50/50 text-blue-900" title="Điểm TB môn Học kỳ 1">
                        ĐTB HK1
                      </th>
                      <th className="py-2.5 px-3 text-center w-24 bg-blue-50/50 text-blue-900" title="Điểm TB môn Học kỳ 2">
                        ĐTB HK2
                      </th>
                      <th className="py-2.5 px-3 text-center w-28 bg-emerald-50 text-emerald-950 font-black">
                        ĐTB Cả Năm
                      </th>
                    </>
                  ) : (
                    <>
                      <th className="py-2.5 px-2 text-center w-12" title="Thường xuyên 1">TX1</th>
                      <th className="py-2.5 px-2 text-center w-12" title="Thường xuyên 2">TX2</th>
                      <th className="py-2.5 px-2 text-center w-12" title="Thường xuyên 3">TX3</th>
                      <th className="py-2.5 px-2 text-center w-12" title="Thường xuyên 4">TX4</th>
                      <th className="py-2.5 px-2 text-center w-12" title="Thường xuyên 5">TX5</th>
                      <th className="py-2.5 px-3 text-center w-20 bg-blue-50/50 text-blue-900" title="Giữa kỳ (Hệ số 2)">
                        ĐĐGgk
                      </th>
                      <th className="py-2.5 px-3 text-center w-20 bg-indigo-50/50 text-indigo-900" title="Cuối kỳ (Hệ số 3)">
                        ĐĐGck
                      </th>
                      <th className="py-2.5 px-3 text-center w-24 bg-amber-50 text-amber-950 font-black">
                        ĐTBmhk
                      </th>
                    </>
                  )}
                  <th className="py-2.5 px-3 min-w-[200px]">Nhận xét của Giáo viên bộ môn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {studentSubjectScores.map((item, idx) => {
                  const s = item.score;
                  const isScored = item.subject.isScored;
                  const previewAvg = isScored ? GradebookService.calculatePreviewTBM(s) : null;
                  const officialQualHK = !isScored
                    ? GradebookService.parseQualitativeGrade(s.avgScore) ??
                      GradebookService.calculateRemarkResultHK(s)
                    : null;
                  const previewQualHK =
                    !isScored && !officialQualHK
                      ? GradebookService.calculatePreviewRemarkResultHK(s)
                      : null;
                  const yearQual = !isScored
                    ? GradebookService.parseQualitativeGrade(s.avgYear ?? s.avgScore) ??
                      GradebookService.calculateYearRemark(s.avgHK1 ?? null, s.avgHK2 ?? null)
                    : null;

                  const renderCellVal = (val: any, numericColor: string) => {
                    if (!isScored) {
                      const q = GradebookService.parseQualitativeGrade(val);
                      if (q === 'Đ') {
                        return (
                          <span className="inline-block px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                            Đạt
                          </span>
                        );
                      }
                      if (q === 'CĐ') {
                        return (
                          <span className="inline-block px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10px] font-extrabold">
                            CĐ
                          </span>
                        );
                      }
                      return <span className="text-slate-300">-</span>;
                    }
                    if (typeof val === 'number') {
                      return <span className={numericColor}>{val.toFixed(1)}</span>;
                    }
                    return <span className="text-slate-300">-</span>;
                  };

                  return (
                    <tr
                      key={item.subject.id}
                      className={`hover:bg-slate-50/80 transition-colors divide-x divide-slate-200 ${
                        idx % 2 === 1 ? 'bg-slate-50/30' : 'bg-white'
                      }`}
                    >
                      <td className="py-2.5 px-3 text-center font-bold text-slate-500">{idx + 1}</td>
                      <td className="py-2.5 px-3">
                        <div className="font-extrabold text-slate-900 flex items-center gap-1.5 flex-wrap">
                          <span>{item.subject.name}</span>
                          {!isScored && (
                            <span className="px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 text-[9px] font-bold">
                              Nhận xét Đ/CĐ
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500">GV: {item.subject.teacherName}</div>
                      </td>
                      {studentGradeSemester === 'year' ? (
                        <>
                          <td className="py-2.5 px-3 text-center font-bold font-mono bg-blue-50/20">
                            {renderCellVal(s.avgHK1, 'text-blue-800')}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold font-mono bg-blue-50/20">
                            {renderCellVal(s.avgHK2, 'text-blue-800')}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono bg-emerald-50/40">
                            {!isScored ? (
                              yearQual === 'Đ' ? (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  Đạt
                                </span>
                              ) : yearQual === 'CĐ' ? (
                                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                                  Chưa đạt
                                </span>
                              ) : (
                                <span className="text-slate-300">-</span>
                              )
                            ) : typeof s.avgYear === 'number' ? (
                              <span className="text-base font-black text-emerald-800">
                                {s.avgYear.toFixed(1)}
                              </span>
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </td>
                        </>
                      ) : (
                        <>
                          <td className="py-2.5 px-2 text-center font-bold font-mono">
                            {renderCellVal(s.tx1, 'text-blue-700')}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold font-mono">
                            {renderCellVal(s.tx2, 'text-blue-700')}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold font-mono">
                            {renderCellVal(s.tx3, 'text-blue-700')}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold font-mono">
                            {renderCellVal(s.tx4, 'text-blue-700')}
                          </td>
                          <td className="py-2.5 px-2 text-center font-bold font-mono">
                            {renderCellVal(s.tx5, 'text-blue-700')}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold font-mono bg-blue-50/30">
                            {renderCellVal(s.gk, 'text-indigo-700')}
                          </td>
                          <td className="py-2.5 px-3 text-center font-bold font-mono bg-indigo-50/30">
                            {renderCellVal(s.ck, 'text-purple-700')}
                          </td>
                          <td className="py-2.5 px-3 text-center font-mono bg-amber-50/60">
                            {!isScored ? (
                              officialQualHK === 'Đ' ? (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  Đạt
                                </span>
                              ) : officialQualHK === 'CĐ' ? (
                                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold">
                                  Chưa đạt
                                </span>
                              ) : previewQualHK ? (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    previewQualHK === 'Đ'
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                      : 'bg-rose-50 text-rose-700 border border-rose-200'
                                  }`}
                                  title="Kết quả tạm tính trước khi có đánh giá cuối kỳ"
                                >
                                  {previewQualHK === 'Đ' ? 'Đạt' : 'CĐ'} (tạm)
                                </span>
                              ) : (
                                <span className="text-slate-400 text-[10px] italic">Chờ CK</span>
                              )
                            ) : typeof s.avgScore === 'number' ? (
                              <span className="text-base font-black text-amber-800">
                                {s.avgScore.toFixed(1)}
                              </span>
                            ) : previewAvg !== null ? (
                              <span className="text-xs font-bold text-slate-600" title="Điểm tạm tính">
                                {previewAvg.toFixed(1)} <span className="text-[9px] text-slate-400 font-normal">(tạm)</span>
                              </span>
                            ) : (
                              <span className="text-slate-400 text-[10px] italic">Chờ CK</span>
                            )}
                          </td>
                        </>
                      )}
                      <td className="py-2.5 px-3 text-[11px] text-slate-700">
                        {s.comment ? (
                          <span className="italic">“{s.comment}”</span>
                        ) : (
                          <span className="text-slate-400 italic">Chưa có nhận xét</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Main Content Sections: Assignments & Announcements & Score Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Assigned Tasks */}
        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-3.5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <CheckSquare className="w-4 h-4 text-blue-600" />
              <span>Nhiệm Vụ Được Giao ({classAssignments.length})</span>
            </h3>
            <span className="text-[11px] text-slate-500 font-semibold">Đánh dấu hoàn thành</span>
          </div>

          <div className="space-y-2.5">
            {classAssignments.map((asg) => {
              const isDone = Array.isArray(asg.completedBy)
                ? asg.completedBy.some((c: any) => (typeof c === 'string' ? c === student.id : c?.studentId === student.id))
                : false;
              return (
                <div
                  key={asg.id}
                  className={`p-3.5 rounded-2xl border transition-all space-y-2 ${
                    isDone
                      ? 'bg-emerald-50/60 border-emerald-200'
                      : 'bg-slate-50 border-slate-200'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                        {isDone && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                        <span className={isDone ? 'line-through text-slate-400' : ''}>{asg.title}</span>
                      </h4>
                      <p className="text-slate-600 text-[11px] mt-0.5">{asg.description}</p>
                    </div>

                    <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full border border-amber-300 shrink-0">
                      Hạn: {asg.dueDate}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                    <span className="text-[10px] text-slate-500 font-semibold">Người giao: {asg.assignedBy || teacherName}</span>
                    <button
                      onClick={() => toggleCompleteAssignment(asg.id, student.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                        isDone
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
                      }`}
                    >
                      {isDone ? '✓ Đã hoàn thành' : 'Đánh dấu đã làm xong'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Class Announcements Feed */}
        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-3.5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Bell className="w-4 h-4 text-amber-600" />
              <span>Thông Báo Của Lớp & GVCN</span>
            </h3>
            <span className="text-[11px] text-slate-500 font-semibold">Bảng tin {studentClass.name}</span>
          </div>

          <div className="space-y-3">
            {classNotifications.map((n) => {
              // Format notification text dynamically for current student's class and teacher
              const rawContent = n.content || '';
              const formattedContent = rawContent.replace(/lớp\s+11A2/gi, `lớp ${studentClass?.name || '11A2'}`);
              let formattedAuthor = n.author || teacherName || 'GVCN';
              if (
                typeof formattedAuthor === 'string' &&
                (formattedAuthor.includes('GVCN') || formattedAuthor.includes('VÕ VĂN TRIẾT'))
              ) {
                formattedAuthor = `${teacherName} (GVCN)`;
              }

              return (
                <div
                  key={n.id}
                  className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-slate-900 text-xs">{n.title}</h4>
                    <span className="text-[10px] text-slate-500 font-semibold">{n.publishedDate}</span>
                  </div>
                  <p className="text-slate-600 text-xs leading-relaxed">{formattedContent}</p>
                  <div className="text-[10px] text-blue-700 font-bold pt-1">
                    Đăng bởi {formattedAuthor}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* History of Student Points & Achievements */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Trophy className="w-4 h-4 text-amber-600" />
            <span>Lịch Sử Thi Đua & Đánh Giá Cá Nhân ({myLogs.length})</span>
          </h3>
          <span className="text-[11px] text-slate-500 font-semibold">Tự động cộng/trừ</span>
        </div>

        {myLogs.length === 0 ? (
          <p className="text-slate-500 italic">Chưa có lịch sử cộng trừ điểm.</p>
        ) : (
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
            {myLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200"
              >
                <div>
                  <div className="font-bold text-slate-900 text-xs">{log.title}</div>
                  <div className="text-[11px] text-slate-500 font-semibold">
                    {log.date} • {log.category} • Người ghi: {log.recordedBy}
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full font-black text-xs ${
                    log.points > 0
                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                      : 'bg-rose-100 text-rose-800 border border-rose-200'
                  }`}
                >
                  {log.points > 0 ? `+${log.points}` : log.points} đ
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Violations & Appeals History for this student */}
      <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-600" />
            <span>Nề Nếp & Hồ Sơ Giải Trình Của Em ({myViolations.length})</span>
          </h3>
          <span className="text-[11px] text-slate-500 font-semibold">Bảo vệ quyền lợi nề nếp</span>
        </div>

        {appealSentFeedback && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{appealSentFeedback}</span>
          </div>
        )}

        {myViolations.length === 0 ? (
          <p className="text-slate-500 italic">Em không có vi phạm nề nếp nào. Ý thức học tập rất tốt!</p>
        ) : (
          <div className="space-y-3">
            {myViolations.map((vio) => (
              <div
                key={vio.id}
                className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-xs">{vio.type}</span>
                      <span className="text-rose-600 font-bold text-xs">(-{vio.pointsDeducted}đ)</span>
                    </div>
                    <p className="text-slate-600 text-xs">{vio.content}</p>
                    <p className="text-[11px] text-slate-400">
                      Ngày: {vio.date} • Người ghi nhận: {vio.reportedBy}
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
                          <span>Xem ảnh minh chứng</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Appeal Status or Button */}
                  {vio.appealed ? (
                    <div className="shrink-0">
                      {vio.appealStatus === 'accepted' ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                          <span>BCH đã chấp thuận (Đã hoàn điểm)</span>
                        </span>
                      ) : vio.appealStatus === 'rejected' ? (
                        <span className="px-2.5 py-1 rounded-full bg-slate-200 text-slate-700 border border-slate-300 text-[10px] font-bold inline-flex items-center gap-1">
                          <XCircle className="w-3 h-3 text-slate-500" />
                          <span>BCH đã bác bỏ</span>
                        </span>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-300 text-[10px] font-bold inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-amber-600" />
                          <span>Đang chờ BCH Đoàn duyệt</span>
                        </span>
                      )}
                    </div>
                  ) : (
                    <button
                      onClick={() => {
                        setStudentAppealVio(vio);
                        setStudentAppealReason('');
                      }}
                      className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-900 font-bold text-[11px] shrink-0 active:scale-95 transition-all cursor-pointer shadow-xs flex items-center gap-1"
                    >
                      <MessageSquare className="w-3.5 h-3.5 text-amber-600" />
                      <span>Gửi Giải Trình</span>
                    </button>
                  )}
                </div>

                {/* If appealed, display reason */}
                {vio.appealed && (
                  <div className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px] space-y-1">
                    <p className="text-amber-900 font-medium">
                      💬 Giải trình đã gửi: <span className="italic font-normal">"{vio.appealReason}"</span>
                    </p>
                    {vio.appealResponse && (
                      <p className="text-emerald-800 font-bold">
                        👉 Phản hồi BCH: {vio.appealResponse}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Student Appeal Modal */}
      {studentAppealVio && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 max-w-lg w-full p-6 shadow-2xl space-y-4 animate-in fade-in zoom-in duration-200">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-amber-600" />
                <span>GỬI GIẢI TRÌNH ĐẾN BCH ĐOÀN TRƯỜNG</span>
              </h3>
              <button
                onClick={() => setStudentAppealVio(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="flex items-center justify-between font-bold text-slate-800">
                <span>Lỗi: {studentAppealVio.type}</span>
                <span className="text-rose-600 font-extrabold">-{studentAppealVio.pointsDeducted} điểm</span>
              </div>
              <p className="text-slate-600">{studentAppealVio.content}</p>
              <p className="text-[10px] text-slate-400">
                Ngày: {studentAppealVio.date} • Ghi nhận: {studentAppealVio.reportedBy}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <div className="font-bold flex items-center gap-1 text-amber-950">
                <span>💡 Điều 11 QĐ 88: Quyền khiếu nại & xem minh chứng (03 ngày)</span>
              </div>
              <p className="text-[11px] leading-relaxed">
                Học sinh có quyền yêu cầu xem minh chứng trong vòng <strong>03 ngày</strong> kể từ khi công bố điểm tháng. Cấp 1 do GVCN ({teacherName}) xem xét giải quyết, Cấp 2 do Lãnh đạo nhà trường / BCH Đoàn trường xem xét giải quyết.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!studentAppealReason.trim() || !studentAppealVio) return;
                appealViolation(
                  studentAppealVio.id,
                  studentAppealReason.trim(),
                  student.fullName
                );
                setAppealSentFeedback('Đã gửi giải trình đến BCH Đoàn trường thành công!');
                setTimeout(() => setAppealSentFeedback(null), 5000);
                setStudentAppealVio(null);
                setStudentAppealReason('');
              }}
              className="space-y-4"
            >
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 uppercase">
                  Lý Do Giải Trình Của Em:
                </label>
                <textarea
                  rows={4}
                  value={studentAppealReason}
                  onChange={(e) => setStudentAppealReason(e.target.value)}
                  placeholder="Ghi rõ lý do tại sao em vi phạm (ví dụ: bị đau bụng phải xuống phòng y tế, có giấy phép của thầy cô, v.v.)..."
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-xs font-medium focus:outline-none focus:border-amber-500"
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setStudentAppealVio(null)}
                  className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs cursor-pointer"
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-extrabold text-xs shadow-md shadow-amber-600/20 flex items-center gap-1.5 active:scale-95 transition-all cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>XÁC NHẬN GỬI GIẢI TRÌNH</span>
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
    </div>
  );
};
