import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { getStudentStatsMap, sortStudentsByDisciplineAndBonus } from '../../utils/studentRanking';
import { sortRecordsByEventDate } from '../../utils/dateSort';
import {
  verifyParentPhone,
  maskPhoneNumber,
  markParentPhoneAsVerified,
  checkIsParentPhoneVerified,
  clearParentPhoneVerification,
} from '../../utils/phoneUtils';
import {
  Users2,
  HeartHandshake,
  Phone,
  MessageSquare,
  Send,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  Star,
  Award,
  Sparkles,
  ShieldCheck,
  Lock,
  ArrowRight,
  AlertCircle,
  FileText,
  Download,
  Camera,
  FileSpreadsheet,
  BookOpen,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { WordExportService } from '../../services/wordExportService';
import { evaluateConductQD88 } from '../../services/decision88Service';
import { GradebookService } from '../../services/gradebookService';
import { MediaLightboxModal } from '../common/MediaLightboxModal';

export const ParentPortal: React.FC = () => {
  const {
    currentStudent,
    students,
    allStudents,
    classInfo,
    allClasses,
    attendance,
    violations,
    achievements,
    competitionLogs,
    notifications,
    currentUser,
    loginAs,
  } = useApp();

  const student = currentStudent || students[0];

  // Resolve accurate class and teacher info for this student
  const studentClass =
    (student?.classId ? allClasses.find((c) => c.id === student.classId) : null) ||
    (currentUser?.classId ? allClasses.find((c) => c.id === currentUser.classId) : null) ||
    classInfo;
  const teacherName = studentClass.homeroomTeacher || classInfo.homeroomTeacher || 'GVCN';
  const teacherPhone = studentClass.teacherPhone || classInfo.teacherPhone || '0919.566.710';

  // Get student list for this specific class
  const classStudents = allStudents.filter(
    (s) => s.classId === studentClass.id || (!s.classId && studentClass.id === 'cls-11a2')
  );
  const currentClassStudentList = classStudents.length > 0 ? classStudents : students;

  // Messages between parent and teacher
  const [messages, setMessages] = useState<
    { id: string; sender: 'parent' | 'teacher'; text: string; time: string }[]
  >([
    {
      id: 'm1',
      sender: 'teacher',
      text: `Kính gửi Phụ huynh em ${student?.fullName || 'học sinh'}, GVCN ${teacherName} xin gửi lời chào. Tình hình học tập và nề nếp của em trong tuần vừa qua rất tốt!`,
      time: '08:30 - Hôm qua',
    },
    {
      id: 'm2',
      sender: 'parent',
      text: 'Dạ cảm ơn Thầy/Cô nhiều ạ, gia đình luôn nhắc nhở cháu học bài và trực nhật đầy đủ.',
      time: '09:15 - Hôm qua',
    },
  ]);

  const [inputMessage, setInputMessage] = useState('');
  const [viewingMedia, setViewingMedia] = useState<{ url: string; title: string; subtitle?: string; date?: string; author?: string } | null>(null);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMessage.trim()) return;

    const newMsg = {
      id: `m-${Date.now()}`,
      sender: 'parent' as const,
      text: inputMessage.trim(),
      time: 'Vừa xong',
    };

    setMessages((prev) => [...prev, newMsg]);
    setInputMessage('');

    // Simulated instant reply from GVCN
    setTimeout(() => {
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now() + 1}`,
          sender: 'teacher',
          text: `GVCN ${teacherName} đã nhận được tin nhắn từ quý phụ huynh. Thầy/Cô sẽ hỗ trợ em ${student?.fullName} ngay nhé!`,
          time: 'Vừa xong',
        },
      ]);
    }, 1500);
  };

  // Student specific data
  const myAttendance = attendance.filter((a) => a.studentId === student?.id);
  const presentCount = myAttendance.filter((a) => a.status === 'present').length;
  const lateCount = myAttendance.filter((a) => a.status === 'late').length;
  const excusedCount = myAttendance.filter((a) => a.status === 'excused').length;
  const unexcusedCount = myAttendance.filter((a) => a.status === 'unexcused').length;

  const myViolations = sortRecordsByEventDate(
    violations.filter((v) => v.studentId === student?.id),
    'desc'
  );
  const myAchievements = sortRecordsByEventDate(
    achievements.filter((a) => a.studentId === student?.id),
    'desc'
  );

  // Ranking theo quy tắc: Không vi phạm và có điểm cộng nhiều nhất xếp hạng nhất
  const statsMap = useMemo(() => {
    return getStudentStatsMap(currentClassStudentList, violations || [], achievements || [], competitionLogs || [], attendance || []);
  }, [currentClassStudentList, violations, achievements, competitionLogs, attendance]);

  const sortedClass = useMemo(() => {
    return sortStudentsByDisciplineAndBonus(currentClassStudentList, statsMap, (s) => s.totalScore ?? 100);
  }, [currentClassStudentList, statsMap]);
  const classRank = sortedClass.findIndex((s) => s.id === student?.id) + 1;

  // Phone verification state for Parent Portal
  const [verifyPhoneInput, setVerifyPhoneInput] = useState('');
  const [verifyError, setVerifyError] = useState('');
  const [verifySuccess, setVerifySuccess] = useState('');
  const [sessionVerified, setSessionVerified] = useState(false);
  const [isDownloadingDoc, setIsDownloadingDoc] = useState(false);
  const [parentGradeSemester, setParentGradeSemester] = useState<1 | 2 | 'year'>(1);
  const [isGradebookExpanded, setIsGradebookExpanded] = useState(true);

  // Subject scores for this student (synced with SMAS / vnEdu Gradebook)
  const studentSubjectScores = useMemo(() => {
    if (!student) return [];
    return GradebookService.getStudentAllSubjectScores(
      student.id,
      student.studentCode,
      studentClass.id || 'cls-11a2',
      parentGradeSemester,
      currentClassStudentList,
      studentClass
    );
  }, [student, studentClass, parentGradeSemester, currentClassStudentList]);

  // Xếp loại rèn luyện chuẩn theo Điều 8 Quyết định số 88/QĐ-THPTQT
  const conductEvaluation = (() => {
    const score = student?.totalScore ?? 100;
    const evalRes = evaluateConductQD88(score, myViolations);

    let desc = '';
    if (evalRes.rating === 'Tốt') {
      desc = 'Học sinh đạt kết quả rèn luyện xuất sắc, tuân thủ nghiêm kỷ cương nề nếp và phong trào (Khen thưởng tháng, Bảng Vàng).';
    } else if (evalRes.rating === 'Khá') {
      desc = evalRes.isDowngradedDueToDiscipline && evalRes.downgradeReason
        ? evalRes.downgradeReason
        : 'Học sinh có ý thức kỷ luật tốt, đạt chuẩn nề nếp tiên tiến.';
    } else if (evalRes.rating === 'Đạt') {
      desc = evalRes.isDowngradedDueToDiscipline && evalRes.downgradeReason
        ? evalRes.downgradeReason
        : 'Học sinh cơ bản hoàn thành nhiệm vụ, cần chú ý khắc phục kịp thời các lỗi nề nếp (Nhắc nhở, giao nhiệm vụ sửa sai).';
    } else {
      desc = evalRes.isDowngradedDueToDiscipline && evalRes.downgradeReason
        ? evalRes.downgradeReason
        : 'Điểm rèn luyện dưới mức chuẩn (Dưới 50đ), cần kiểm điểm và phối hợp chặt chẽ giữa gia đình và GVCN.';
    }

    return {
      rating: evalRes.ratingFullText,
      color: `${evalRes.textClass} ${evalRes.bgClass} ${evalRes.borderClass}`,
      badge: evalRes.badgeClass,
      desc,
      measure: evalRes.educationalMeasure,
      isDowngraded: evalRes.isDowngradedDueToDiscipline,
    };
  })();

  const handleDownloadDoc = async () => {
    try {
      setIsDownloadingDoc(true);
      await WordExportService.downloadEmulationRulesWordFile();
    } catch (e) {
      console.error('Download error:', e);
    } finally {
      setIsDownloadingDoc(false);
    }
  };

  // Check if phone has been verified for this student
  const isPhoneVerified =
    sessionVerified ||
    (currentUser?.isPhoneVerified && currentUser?.studentId === student?.id) ||
    checkIsParentPhoneVerified(student, currentUser?.phoneNumber);

  const handleVerifyPhoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError('');
    setVerifySuccess('');

    if (!verifyPhoneInput.trim()) {
      setVerifyError('Vui lòng nhập số điện thoại của Cha hoặc Mẹ để xác thực!');
      return;
    }

    const res = verifyParentPhone(student, verifyPhoneInput);
    if (!res.isValid) {
      setVerifyError(
        res.errorMessage ||
        `Số điện thoại "${verifyPhoneInput}" không khớp với SĐT Cha (${student.fatherName || 'Chưa cập nhật'}) hoặc Mẹ (${student.motherName || 'Chưa cập nhật'}) của em ${student.fullName}.`
      );
      return;
    }

    markParentPhoneAsVerified(student.id, res.matchedPhone || verifyPhoneInput);
    setVerifySuccess(`Xác thực thành công! Kính chào Phụ huynh ${res.parentName || ''} (${res.parentType} em ${student.fullName}).`);
    setTimeout(() => {
      setSessionVerified(true);
    }, 400);
  };

  if (!student) return <div className="text-slate-900 p-6">Không tìm thấy dữ liệu học sinh.</div>;

  return (
    <div className="space-y-5 pb-12 text-xs text-slate-800">
      {/* Switch child dropdown for parent portal */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2">
          <HeartHandshake className="w-5 h-5 text-amber-600" />
          <span className="text-slate-900 font-bold text-sm">Sổ liên lạc học sinh:</span>
        </div>
        <select
          value={student.id}
          onChange={(e) => {
            const chosen = currentClassStudentList.find((s) => s.id === e.target.value);
            setSessionVerified(false);
            setVerifyPhoneInput('');
            setVerifyError('');
            setVerifySuccess('');
            loginAs('PHUHUYNH', e.target.value, chosen?.fullName, studentClass.id);
          }}
          className="w-full sm:w-auto px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold text-xs outline-none focus:border-amber-600 cursor-pointer"
        >
          {currentClassStudentList.map((s) => (
            <option key={s.id} value={s.id}>
              Em: {s.fullName} - Mã HS: {s.studentCode} ({s.group})
            </option>
          ))}
        </select>
      </div>

      {/* Lock Screen if Parent Phone is NOT Verified */}
      {!isPhoneVerified ? (
        <div className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-sm max-w-2xl mx-auto space-y-6">
          <div className="text-center space-y-2">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 border border-amber-300 text-amber-800 flex items-center justify-center mx-auto shadow-inner">
              <Lock className="w-7 h-7" />
            </div>
            <div className="inline-block px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[11px] font-extrabold uppercase tracking-wider">
              Xác thực quyền riêng tư Phụ Huynh
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              Nhập Số Điện Thoại Cha Hoặc Mẹ
            </h2>
            <p className="text-slate-600 text-xs max-w-lg mx-auto leading-relaxed">
              Để bảo mật thông tin và đảm bảo quyền riêng tư, quý phụ huynh phải nhập đúng số điện thoại của <strong>Cha</strong> hoặc <strong>Mẹ</strong> đã đăng ký với nhà trường mới có thể xem kết quả thi đua, nề nếp và học tập của con.
            </p>
          </div>

          {/* Target Student Info Card */}
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center gap-3.5">
            <img
              src={student.avatar}
              alt={student.fullName}
              className="w-14 h-14 rounded-xl object-cover ring-2 ring-amber-300 shadow-xs"
            />
            <div className="flex-1 min-w-0">
              <h3 className="font-black text-slate-900 text-sm truncate">
                {student.fullName}
              </h3>
              <p className="text-slate-600 text-xs">
                Mã HS: <strong className="font-mono text-slate-900">{student.studentCode}</strong> • Lớp: <strong className="text-amber-800">{studentClass.name}</strong>
              </p>
              <p className="text-[11px] text-slate-500">
                GVCN: {teacherName} ({teacherPhone})
              </p>
            </div>
          </div>

          {/* Masked Hints */}
          <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200 space-y-1.5 text-xs">
            <span className="font-bold text-amber-950 flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-amber-700" /> Số điện thoại đã đăng ký trong hồ sơ:
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
              <div className="bg-white p-2.5 rounded-xl border border-amber-200/80">
                <span className="text-slate-500 text-[11px] block">Cha / Bố:</span>
                <span className="font-bold text-slate-800">{student.fatherName || 'Chưa cập nhật tên'}</span>
                <span className="block text-amber-700 font-mono text-[11px] font-semibold mt-0.5">
                  SĐT: {student.fatherPhone ? maskPhoneNumber(student.fatherPhone) : 'Chưa có SĐT'}
                </span>
              </div>
              <div className="bg-white p-2.5 rounded-xl border border-amber-200/80">
                <span className="text-slate-500 text-[11px] block">Mẹ:</span>
                <span className="font-bold text-slate-800">{student.motherName || 'Chưa cập nhật tên'}</span>
                <span className="block text-amber-700 font-mono text-[11px] font-semibold mt-0.5">
                  SĐT: {student.motherPhone ? maskPhoneNumber(student.motherPhone) : 'Chưa có SĐT'}
                </span>
              </div>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleVerifyPhoneSubmit} className="space-y-3.5">
            {verifyError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="font-semibold">{verifyError}</span>
              </div>
            )}

            {verifySuccess && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="font-semibold">{verifySuccess}</span>
              </div>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide">
                Nhập chính xác số điện thoại Cha hoặc Mẹ:
              </label>
              <div className="relative">
                <input
                  type="tel"
                  value={verifyPhoneInput}
                  onChange={(e) => {
                    setVerifyPhoneInput(e.target.value);
                    setVerifyError('');
                  }}
                  placeholder="Ví dụ: 0913... hoặc 033..."
                  className="w-full px-4 py-3 pl-11 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold text-sm outline-none focus:border-amber-600 focus:bg-white focus:ring-2 focus:ring-amber-600/20 transition-all"
                  autoFocus
                />
                <Phone className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 px-4 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-black text-sm tracking-wide shadow-md shadow-amber-600/30 flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
            >
              <ShieldCheck className="w-5 h-5" />
              <span>XÁC THỰC SĐT & MỞ KHÓA KẾT QUẢ HỌC TẬP</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Assistance contact */}
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>Cần đổi SĐT hoặc chưa đăng ký hồ sơ?</span>
            <a
              href={`tel:${teacherPhone}`}
              className="inline-flex items-center gap-1 font-bold text-blue-700 hover:underline"
            >
              <Phone className="w-3.5 h-3.5" /> Liên hệ GVCN {teacherName}
            </a>
          </div>
        </div>
      ) : (
        <>
          {/* Verified Identity Badge */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 p-3.5 px-5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 shadow-xs">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0" />
              <div>
                <p className="font-bold text-xs text-emerald-950">
                  Đã xác thực số điện thoại Cha/Mẹ thành công!
                </p>
                <p className="text-[11px] text-emerald-700">
                  Phụ huynh đang truy cập sổ liên lạc chính thức của em <strong>{student.fullName}</strong>.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                clearParentPhoneVerification(student.id);
                setSessionVerified(false);
                setVerifyPhoneInput('');
              }}
              className="text-[11px] font-bold text-emerald-800 hover:text-emerald-950 hover:underline px-2.5 py-1 rounded-lg hover:bg-emerald-100 transition-colors"
            >
              🔒 Xác thực lại SĐT khác
            </button>
          </div>

          {/* Parent Banner */}
          <div className="p-6 rounded-3xl bg-linear-to-r from-amber-50/80 via-yellow-50/50 to-orange-50/60 border border-amber-200/80 shadow-xs relative overflow-hidden">
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-4 relative z-10">
              <img
                src={student.avatar}
                alt={student.fullName}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover ring-4 ring-amber-300 shadow-md"
              />

              <div className="text-center sm:text-left space-y-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold">
                  <HeartHandshake className="w-3.5 h-3.5 text-amber-700" />
                  <span>Sổ Liên Lạc Điện Tử • Cổng Phụ Huynh</span>
                </div>

                <h2 className="text-xl sm:text-2xl font-black text-slate-900">
                  Học Sinh: {student.fullName}
                </h2>

                <p className="text-slate-600 text-xs">
                  Mã HS: <span className="font-mono font-bold text-slate-900">{student.studentCode}</span> | Lớp:{' '}
                  <strong className="text-slate-900 font-bold">{studentClass.name}</strong> | {student.group}
                </p>

                <p className="text-slate-700 text-xs font-semibold pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-1">
                  <span>Giáo viên chủ nhiệm: <strong className="text-amber-800 font-bold">{teacherName}</strong></span>
                  <a
                    href={`tel:${teacherPhone}`}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-bold hover:bg-emerald-200 ml-2 border border-emerald-300 transition-colors"
                  >
                    <Phone className="w-3 h-3 text-emerald-700" /> Gọi GVCN: {teacherPhone}
                  </a>
                </p>
              </div>
            </div>
          </div>

      {/* 4 Summary Score Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs text-center space-y-1">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            Điểm Thi Đua Của Con
          </span>
          <span className="text-2xl sm:text-3xl font-black text-amber-700">{student.totalScore} đ</span>
          <span className="text-[10px] text-emerald-700 block font-bold">+{student.weeklyScore} tuần này</span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs text-center space-y-1">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            Thứ Hạng Trong Lớp
          </span>
          <div className="text-2xl sm:text-3xl font-black text-slate-900">
            #{classRank}
          </div>
          <span className="text-[10px] text-slate-500 block font-semibold">trên {currentClassStudentList.length} học sinh</span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs text-center space-y-1">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            Hiện Diện Chuyên Cần
          </span>
          <div className="text-2xl sm:text-3xl font-black text-emerald-700">
            {presentCount} buổi
          </div>
          <span className="text-[10px] text-slate-500 block font-semibold">
            {lateCount > 0 ? `${lateCount} lần trễ` : 'Không đi trễ'}
          </span>
        </div>

        <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs text-center space-y-1">
          <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
            Khen Thưởng / Vi Phạm
          </span>
          <div className="text-xl sm:text-2xl font-black flex items-center justify-center gap-2 mt-1">
            <span className="text-amber-700">⭐ {myAchievements.length}</span>
            <span className="text-rose-700">⚠️ {myViolations.length}</span>
          </div>
          <span className="text-[10px] text-slate-500 block font-semibold">Cập nhật theo tuần</span>
        </div>
      </div>

      {/* Decision 88 Conduct Rating & Rules Card */}
      <div className="p-5 sm:p-6 rounded-3xl bg-linear-to-r from-blue-900 to-indigo-950 text-white shadow-md relative overflow-hidden space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 relative z-10 border-b border-white/15 pb-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/20 text-blue-100 text-[11px] font-bold">
              <Award className="w-3.5 h-3.5 text-amber-300" />
              <span>Quy Chế Đánh Giá Rèn Luyện Học Sinh</span>
            </div>
            <h3 className="text-base sm:text-lg font-black tracking-tight text-white flex items-center gap-2">
              <span>Đánh Giá Theo Quyết Định Số 88/QĐ-THPTQT</span>
            </h3>
            <p className="text-xs text-blue-200 leading-relaxed max-w-xl">
              Thang điểm thi đua: 0 - 100 điểm • Điểm chuẩn khởi điểm: 100 điểm • Tối đa +15đ/tháng phong trào, +5đ khắc phục vi phạm.
            </p>
          </div>

          <button
            type="button"
            onClick={handleDownloadDoc}
            disabled={isDownloadingDoc}
            className="shrink-0 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-xs shadow-md flex items-center gap-2 transition-all active:scale-[0.98] cursor-pointer disabled:opacity-75"
          >
            {isDownloadingDoc ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                <span>Đang xuất file...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>TẢI BẢN QUY ĐỊNH 88 (.DOCX)</span>
              </>
            )}
          </button>
        </div>

        {/* Rating Details Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 pt-1">
          {/* Current Conduct Classification */}
          <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15 space-y-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-200 block">
              Xếp Loại Rèn Luyện Của Con
            </span>
            <div className="flex items-center gap-3">
              <span className={`px-3 py-1 rounded-xl text-xs font-black tracking-wide ${conductEvaluation.badge}`}>
                XẾP LOẠI {conductEvaluation.rating}
              </span>
              <span className="text-xl font-black text-amber-300">{student.totalScore} / 100 đ</span>
            </div>
            <p className="text-[11px] text-blue-100/90 leading-normal">
              {conductEvaluation.desc}
            </p>
          </div>

          {/* Classification Thresholds */}
          <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15 space-y-1.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-200 block">
              Khung Xếp Loại (Quyết Định Số 88 Mới Bổ Sung)
            </span>
            <div className="grid grid-cols-2 gap-1.5 text-[11px]">
              <div className="flex items-center gap-1.5" title="Điểm ≥ 90đ: Loại Tốt (Không vi phạm quy định tại Điều 2)">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
                <span>Tốt: ≥ 90 điểm</span>
              </div>
              <div className="flex items-center gap-1.5" title="Điểm 70 – 89đ: Loại Khá (Không có biên bản kỷ luật mức thấp hơn)">
                <span className="w-2 h-2 rounded-full bg-blue-400 shrink-0"></span>
                <span>Khá: 70 - 89 điểm</span>
              </div>
              <div className="flex items-center gap-1.5" title="Điểm 50 – 69đ: Loại Đạt (Không có biên bản kỷ luật mức thấp hơn)">
                <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0"></span>
                <span>Đạt: 50 - 69 điểm</span>
              </div>
              <div className="flex items-center gap-1.5" title="Điểm < 50đ: Loại Chưa đạt hoặc vi phạm nghiêm trọng chưa khắc phục">
                <span className="w-2 h-2 rounded-full bg-rose-400 shrink-0"></span>
                <span>Chưa đạt: &lt; 50 điểm</span>
              </div>
            </div>
            <p className="text-[10px] text-blue-300 pt-1 leading-tight">
              * Điều 9: Đánh giá Học kỳ (HKI: 4 tháng; HKII: 5 tháng). Điều 10: Đánh giá Cả năm (Thông tư 22/2021/TT-BGDĐT).
            </p>
          </div>

          {/* Privacy & Phone authentication guarantee & Điều 11 Khiếu nại */}
          <div className="p-4 rounded-2xl bg-white/10 backdrop-blur-xs border border-white/15 space-y-1.5 sm:col-span-2 lg:col-span-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300 block flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Điều 11: Quyền Khiếu Nại (03 Ngày)
            </span>
            <p className="text-[11px] text-blue-100/90 leading-relaxed">
              Phụ huynh có quyền yêu cầu xem minh chứng trong vòng <strong>03 ngày</strong> kể từ khi công bố điểm tháng. <strong>Cấp 1:</strong> GVCN {teacherName} ({teacherPhone}) giải quyết. <strong>Cấp 2:</strong> Lãnh đạo Trường THPT Quốc Thái giải quyết.
            </p>
          </div>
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
                <span>Bảng Điểm Các Môn Học (Thông Tư 22/2021/TT-BGDĐT)</span>
                <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300">
                  Chính thức
                </span>
              </h3>
              <p className="text-[11px] text-slate-500">
                Lớp: <strong className="text-slate-800">{studentClass.name}</strong> • Học sinh: <strong className="text-slate-800">{student.fullName}</strong> ({student.studentCode}) • GVCN: <strong className="text-blue-700">{teacherName}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto justify-between sm:justify-end">
            {/* Semester Switcher */}
            <div className="inline-flex rounded-xl p-1 bg-slate-100 border border-slate-200 text-xs font-bold">
              <button
                type="button"
                onClick={() => setParentGradeSemester(1)}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  parentGradeSemester === 1
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Học kỳ 1
              </button>
              <button
                type="button"
                onClick={() => setParentGradeSemester(2)}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  parentGradeSemester === 2
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Học kỳ 2
              </button>
              <button
                type="button"
                onClick={() => setParentGradeSemester('year')}
                className={`px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                  parentGradeSemester === 'year'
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
        <div className="p-3 rounded-2xl bg-amber-50/70 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
          <span className="font-bold shrink-0">📌 Lưu ý:</span>
          <span>
            Theo Thông tư 22/2021/TT-BGDĐT, điểm trung bình môn học kỳ (<strong>ĐTBmhk</strong>) được tính tự động theo công thức: <code>(Tổng ĐĐGtx + 2×ĐĐGgk + 3×ĐĐGck) ÷ (Số ĐĐGtx + 5)</code> sau khi hoàn thành kỳ thi Cuối kỳ.
          </span>
        </div>

        {isGradebookExpanded && (
          <div className="overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100/90 text-slate-700 text-[11px] font-bold border-b border-slate-200 divide-x divide-slate-200">
                  <th className="py-2.5 px-3 w-10 text-center">STT</th>
                  <th className="py-2.5 px-3 min-w-[150px]">Môn học & Giáo viên</th>
                  {parentGradeSemester === 'year' ? (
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
                      {parentGradeSemester === 'year' ? (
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

      {/* Main Grid: Direct Chat with GVCN & Behavior Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Direct Chat Box with Teacher */}
        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4 flex flex-col justify-between">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4 text-emerald-600" />
              <h3 className="text-sm font-bold text-slate-900">
                Trao Đổi Trực Tiếp Với GVCN {teacherName}
              </h3>
            </div>
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500" title="GVCN đang trực tuyến"></span>
          </div>

          {/* Messages list */}
          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`flex flex-col ${
                  m.sender === 'parent' ? 'items-end' : 'items-start'
                }`}
              >
                <div
                  className={`p-3 rounded-2xl max-w-[85%] text-xs font-medium ${
                    m.sender === 'parent'
                      ? 'bg-blue-600 text-white rounded-br-none shadow-xs'
                      : 'bg-slate-100 border border-slate-200 text-slate-800 rounded-bl-none'
                  }`}
                >
                  <p className="leading-relaxed">{m.text}</p>
                </div>
                <span className="text-[10px] text-slate-500 mt-0.5 px-1 font-semibold">{m.time}</span>
              </div>
            ))}
          </div>

          {/* Chat input form */}
          <form onSubmit={handleSendMessage} className="flex items-center gap-2 pt-3 border-t border-slate-200">
            <input
              type="text"
              value={inputMessage}
              onChange={(e) => setInputMessage(e.target.value)}
              placeholder={`Nhắn tin gửi GVCN ${teacherName} (xin phép nghỉ học, trao đổi học tập)...`}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 text-xs outline-none focus:border-blue-500 focus:bg-white"
            />
            <button
              type="submit"
              className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition-all active:scale-95 shadow-xs cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Detailed Conduct, Violations & Achievements List */}
        <div className="p-5 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-blue-600" />
              <span>Ghi Nhận Kỷ Luật & Khen Thưởng Của Con</span>
            </h3>
            <span className="text-[11px] text-slate-500 font-semibold">Minh bạch học đường</span>
          </div>

          <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
            {myAchievements.length === 0 && myViolations.length === 0 && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 font-bold text-center">
                ✅ Em {student.fullName} chấp hành rất tốt mọi nề nếp của trường THPT Quốc Thái.
              </div>
            )}

            {myAchievements.map((ach) => (
              <div
                key={ach.id}
                className="p-3 rounded-2xl bg-amber-50 border border-amber-200 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-amber-950 flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                    {ach.title}
                  </span>
                  <span className="text-[10px] text-amber-800 font-black">+{ach.pointsBonus}đ</span>
                </div>
                <p className="text-[11px] text-slate-700">{ach.description}</p>
                <div className="text-[10px] text-slate-500 font-semibold">{ach.date} • Cấp {ach.level}</div>
                {ach.proofImageUrl && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setViewingMedia({
                          url: ach.proofImageUrl!,
                          title: `Minh chứng khen thưởng: ${student.fullName}`,
                          subtitle: `${ach.category} • ${ach.title}`,
                          date: ach.date,
                          author: 'Nhà trường / GVCN',
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-100 hover:bg-amber-200 border border-amber-300 text-amber-900 font-bold text-[10px] transition-all cursor-pointer shadow-2xs"
                    >
                      <Camera className="w-3 h-3 text-amber-700" />
                      <span>Xem ảnh minh chứng khen thưởng</span>
                    </button>
                  </div>
                )}
              </div>
            ))}

            {myViolations.map((vio) => (
              <div
                key={vio.id}
                className="p-3 rounded-2xl bg-rose-50 border border-rose-200 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-rose-950 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                    {vio.type}
                  </span>
                  <span className="text-[10px] text-rose-800 font-black">-{vio.pointsDeducted}đ</span>
                </div>
                <p className="text-[11px] text-slate-700">{vio.content}</p>
                <div className="text-[10px] text-slate-500 font-semibold">
                  Ngày: {vio.date} • Biện pháp GVCN: <span className="text-amber-800 font-bold">{vio.actionTaken}</span>
                </div>
                {vio.proofImageUrl && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        setViewingMedia({
                          url: vio.proofImageUrl!,
                          title: `Minh chứng vi phạm: ${student.fullName}`,
                          subtitle: `${vio.type} • ${vio.content}`,
                          date: vio.date,
                          author: vio.reportedBy,
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-rose-100 hover:bg-rose-200 border border-rose-300 text-rose-900 font-bold text-[10px] transition-all cursor-pointer shadow-2xs"
                    >
                      <Camera className="w-3 h-3 text-rose-700" />
                      <span>Xem ảnh minh chứng vi phạm</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
        </>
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
