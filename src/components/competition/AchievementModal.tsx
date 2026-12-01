import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Achievement } from '../../types';
import { X, Star, Save, Sparkles, Calendar, Trash2, AlertCircle, ListFilter, User, Users, AlertTriangle } from 'lucide-react';
import { getWeekInfoForDate } from '../../services/weeklyReportService';
import { getCommonDateOptions, PRESET_BONUS_OPTIONS } from '../../utils/scoreDropdownOptions';
import { MediaUploader } from '../common/MediaUploader';
import { StudentMultiSelector } from '../common/StudentMultiSelector';
import { StorageService } from '../../services/storage';

interface AchievementModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultStudentId?: string;
  initialAchievement?: Achievement | null;
  onSwitchToViolation?: () => void;
}

export const AchievementModal: React.FC<AchievementModalProps> = ({
  isOpen,
  onClose,
  defaultStudentId,
  initialAchievement,
  onSwitchToViolation,
}) => {
  const { students, allStudents, classInfo, addAchievement, batchAddAchievements, updateAchievement, deleteAchievement, currentUser, activeRole } = useApp();

  const isOfficerUser =
    currentUser?.role === 'CANBOLOP' ||
    currentUser?.role === 'HOCSINH' ||
    activeRole === 'CANBOLOP' ||
    activeRole === 'HOCSINH';
  const officerRoleLabel = currentUser?.officerRole || 'Lớp trưởng';

  const isEditMode = Boolean(initialAchievement);

  // Xác định đúng lớp học mục tiêu của bản ghi (đặc biệt khi sửa cho 11A6 hoặc lớp khác)
  const targetClassId = initialAchievement?.classId || classInfo?.id || 'cls-11a2';
  const targetClassStudents = React.useMemo(() => {
    let list = (allStudents || []).filter(
      (s) => s.classId === targetClassId || (!s.classId && targetClassId === 'cls-11a2')
    );
    if (list.length === 0) list = students.length > 0 ? students : allStudents;
    if (initialAchievement) {
      const matchSt = (allStudents || []).find(
        (s) =>
          s.id === initialAchievement.studentId ||
          s.studentCode === initialAchievement.studentId ||
          s.fullName === initialAchievement.studentName
      );
      if (matchSt && !list.some((s) => s.id === matchSt.id)) {
        list = [matchSt, ...list];
      }
    }
    return list;
  }, [allStudents, targetClassId, students, initialAchievement]);

  const [selectionMode, setSelectionMode] = useState<'single' | 'multiple'>('multiple');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>(() => {
    if (defaultStudentId) return [defaultStudentId];
    return targetClassStudents[0] ? [targetClassStudents[0].id] : [];
  });
  const [studentId, setStudentId] = useState(defaultStudentId || targetClassStudents[0]?.id || '');
  const [date, setDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [title, setTitle] = useState('Đạt điểm 10 môn Toán');
  const [description, setDescription] = useState('');
  const [pointsBonus, setPointsBonus] = useState(10);
  const [level, setLevel] = useState<'Lớp' | 'Trường' | 'Huyện' | 'Tỉnh'>('Lớp');
  const [status, setStatus] = useState<'Chờ GVCN duyệt' | 'Đã duyệt' | 'Từ chối'>('Đã duyệt');
  const [proofImageUrl, setProofImageUrl] = useState<string | null>(null);
  const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

  const prevOpenRef = useRef(false);
  const prevInitialAchIdRef = useRef<string | undefined>(undefined);

  // Sync state ONLY when modal transitions from closed to open or initialAchievement changes
  useEffect(() => {
    if (!isOpen) {
      prevOpenRef.current = false;
      return;
    }

    const isNewlyOpened = !prevOpenRef.current && isOpen;
    const isAchChanged = initialAchievement?.id !== prevInitialAchIdRef.current;

    if (isNewlyOpened || isAchChanged) {
      prevOpenRef.current = true;
      prevInitialAchIdRef.current = initialAchievement?.id;

      if (initialAchievement) {
        setSelectionMode('single');
        setStudentId(initialAchievement.studentId);
        setSelectedStudentIds([initialAchievement.studentId]);
        setDate(initialAchievement.date || new Date().toISOString().split('T')[0]);
        setTitle(initialAchievement.title || '');
        setDescription(initialAchievement.description || '');
        setPointsBonus(Number(initialAchievement.pointsBonus) || 0);
        setLevel(initialAchievement.level || 'Lớp');
        setStatus(initialAchievement.status || 'Đã duyệt');
        setProofImageUrl(initialAchievement.proofImageUrl || null);
        setIsConfirmingDelete(false);
      } else {
        setSelectionMode('multiple');
        const firstId = defaultStudentId || targetClassStudents[0]?.id || '';
        setStudentId(firstId);
        setSelectedStudentIds(firstId ? [firstId] : []);
        setDate(new Date().toISOString().split('T')[0]);
        setTitle('Đạt điểm 10 môn Toán');
        setDescription('');
        setPointsBonus(10);
        setLevel('Lớp');
        setStatus('Đã duyệt');
        setProofImageUrl(null);
        setIsConfirmingDelete(false);
      }
    }
  }, [initialAchievement?.id, isOpen, defaultStudentId]);

  // Keep studentId synced on initial open if empty
  useEffect(() => {
    if (isOpen && !studentId && targetClassStudents.length > 0) {
      const defId = defaultStudentId || targetClassStudents[0]?.id || '';
      setStudentId(defId);
      if (selectedStudentIds.length === 0 && defId) {
        setSelectedStudentIds([defId]);
      }
    }
  }, [isOpen, studentId, defaultStudentId, targetClassStudents.length]);

  const weekInfo = getWeekInfoForDate(date);
  const dateOptions = useMemo(() => getCommonDateOptions(date), [date]);
  const [selectedBonusPreset, setSelectedBonusPreset] = useState<string>('');

  const handleSelectBonusDropdown = (presetTitle: string) => {
    setSelectedBonusPreset(presetTitle);
    const matched = PRESET_BONUS_OPTIONS.find((b) => b.title === presetTitle);
    if (matched) {
      setTitle(matched.title);
      setPointsBonus(matched.pts);
      setLevel(matched.level);
      if (!description) {
        setDescription(`Thành tích khen thưởng (${matched.category})`);
      }
    }
  };

  const presetAchievements = [
    { title: 'Đạt điểm 8, 9, 10 kiểm tra thường xuyên (+2đ)', pts: 2, level: 'Lớp' as const, note: 'Theo Điều 6 QĐ 88 (Sổ đầu bài)' },
    { title: 'Nhặt được của rơi nộp trả người mất (+3đ)', pts: 3, level: 'Lớp' as const, note: 'Theo Điều 6 QĐ 88 (Gương sáng trung thực)' },
    { title: 'Tham gia phong trào, lao động công ích (+3đ)', pts: 3, level: 'Trường' as const, note: 'Theo Điều 6 QĐ 88 (Xác nhận Đoàn trường)' },
    { title: 'Đạt giải phong trào cấp trường (+5đ)', pts: 5, level: 'Trường' as const, note: 'Theo Điều 6 QĐ 88 (Đoàn trường, các PHT)' },
    { title: 'Đạt giải HSG, STEM, KHKT, TDTT cấp Tỉnh/QG (+15đ)', pts: 15, level: 'Tỉnh' as const, note: 'Theo Điều 6 QĐ 88 (Các PHT)' },
    { title: 'Tự nguyện trực nhật, dọn vệ sinh (Phục hồi +2đ)', pts: 2, level: 'Lớp' as const, note: 'Theo Điều 7 QĐ 88 (Sửa sai lỗi nhẹ)' },
    { title: 'Nhận nhiệm vụ hỗ trợ GV / tập thể (Phục hồi +3đ)', pts: 3, level: 'Lớp' as const, note: 'Theo Điều 7 QĐ 88 (Hoàn thành tốt nhiệm vụ)' },
  ];

  const handleSelectPreset = (item: typeof presetAchievements[0]) => {
    setTitle(item.title);
    setPointsBonus(item.pts);
    setLevel(item.level);
    if (!description) setDescription(`Thành tích xuất sắc cấp ${item.level}`);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const reporter = isOfficerUser
      ? `${officerRoleLabel}: ${currentUser?.fullName || 'Cán bộ lớp'}`
      : currentUser?.fullName || classInfo?.homeroomTeacher || 'GVCN';
    const effectiveStatus: Achievement['status'] = isOfficerUser ? 'Chờ GVCN duyệt' : 'Đã duyệt';
    const effectiveDate = date || new Date().toISOString().split('T')[0];
    const pts = Math.abs(Number(pointsBonus) || 0);
    const achievementDesc =
      description.trim() ||
      (isOfficerUser
        ? `Đề xuất khen thưởng bởi ${officerRoleLabel} ${currentUser?.fullName || 'Cán bộ lớp'}`
        : `Thành tích cấp ${level}`);

    // 1. Chế độ sửa bản ghi hiện có
    if (isEditMode && initialAchievement) {
      const st =
        targetClassStudents.find((s) => s.id === studentId) ||
        allStudents.find((s) => s.id === studentId) ||
        targetClassStudents[0];
      if (!st) return;

      const effectiveClassId = st.classId || classInfo?.id || 'cls-11a2';
      updateAchievement({
        ...initialAchievement,
        studentId: st.id,
        studentName: st.fullName,
        group: st.group,
        classId: effectiveClassId,
        date: effectiveDate,
        title: title.trim(),
        description: achievementDesc,
        pointsBonus: pts,
        level,
        status: isOfficerUser ? 'Chờ GVCN duyệt' : status,
        proofImageUrl: proofImageUrl || undefined,
        updatedAt: new Date().toISOString(),
      });
      StorageService.pushToCloudServer().catch(() => {});
      onClose();
      return;
    }

    // 2. Chế độ chọn nhiều học sinh cùng nhận điểm cộng / thành tích
    if (selectionMode === 'multiple') {
      if (selectedStudentIds.length === 0) {
        alert('Vui lòng chọn ít nhất một học sinh được khen thưởng!');
        return;
      }

      const itemsToBatch: Omit<Achievement, 'id' | 'createdAt'>[] = [];
      selectedStudentIds.forEach((sid) => {
        const st = targetClassStudents.find((s) => s.id === sid) || allStudents.find((s) => s.id === sid);
        if (!st) return;
        const effectiveClassId = st.classId || classInfo?.id || 'cls-11a2';

        itemsToBatch.push({
          classId: effectiveClassId,
          category: 'Khác',
          studentId: st.id,
          studentName: st.fullName,
          group: st.group,
          date: effectiveDate,
          title: title.trim(),
          description: achievementDesc,
          pointsBonus: pts,
          level,
          status: effectiveStatus,
          proofImageUrl: proofImageUrl || undefined,
          reportedBy: reporter,
          reporterRole: isOfficerUser ? officerRoleLabel : undefined,
          reporterStudentId: isOfficerUser ? currentUser?.studentId : undefined,
        });
      });

      batchAddAchievements(itemsToBatch);
      StorageService.pushToCloudServer().catch(() => {});
      onClose();
      return;
    }

    // 3. Chế độ chọn 1 học sinh đơn lẻ
    const st =
      targetClassStudents.find((s) => s.id === studentId) ||
      allStudents.find((s) => s.id === studentId) ||
      targetClassStudents[0];
    if (!st) return;

    const effectiveClassId = st.classId || classInfo?.id || 'cls-11a2';
    addAchievement({
      classId: effectiveClassId,
      category: 'Khác',
      studentId: st.id,
      studentName: st.fullName,
      group: st.group,
      date: effectiveDate,
      title: title.trim(),
      description: achievementDesc,
      pointsBonus: pts,
      level,
      status: effectiveStatus,
      proofImageUrl: proofImageUrl || undefined,
      reportedBy: reporter,
      reporterRole: isOfficerUser ? officerRoleLabel : undefined,
      reporterStudentId: isOfficerUser ? currentUser?.studentId : undefined,
    });

    StorageService.pushToCloudServer().catch(() => {});
    onClose();
  };

  const handleDelete = () => {
    if (!initialAchievement) return;
    deleteAchievement(initialAchievement.id);
    setIsConfirmingDelete(false);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl animate-fade-in text-xs text-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-200 shrink-0 bg-slate-50/50 rounded-t-3xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center">
              <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">
                {isEditMode ? 'Chỉnh Sửa Điểm Thưởng / Khen Thưởng' : 'Tuyên Dương & Khen Thưởng Học Sinh'}
              </h3>
              <p className="text-xs text-slate-500">
                {isEditMode
                  ? 'Điều chỉnh số điểm thưởng hoặc xóa khen thưởng khi duyệt sai / CBL báo cáo nhầm'
                  : 'Cộng điểm thành tích thi đua và cập nhật báo cáo nộp BGH'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 transition-colors cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-4">
          {/* Warning banner in edit mode */}
          {isEditMode && (
            <div className="p-3 bg-blue-50 rounded-2xl border border-blue-200 text-blue-900 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div className="text-[11px] leading-relaxed">
                <strong>Chế độ điều chỉnh điểm thưởng của GVCN:</strong> Mọi thay đổi về số điểm cộng thưởng hoặc xóa bản ghi sẽ tự động tính toán lại điểm tổng kết, điểm tuần và điểm tháng cho học sinh ngay lập tức.
              </div>
            </div>
          )}

          {/* Tab chuyển đổi nhanh giữa Điểm Cộng và Điểm Trừ */}
          {!isEditMode && onSwitchToViolation && (
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 p-2 rounded-2xl bg-slate-100 border border-slate-200">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-600 text-white font-black text-xs shadow-xs">
                <Star className="w-4 h-4 fill-white" />
                <span>Đang chọn: GHI ĐIỂM CỘNG (KHEN THƯỞNG)</span>
              </div>
              <button
                type="button"
                onClick={onSwitchToViolation}
                className="flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 hover:text-rose-800 font-bold text-xs border border-slate-200 hover:border-rose-300 transition-all cursor-pointer shadow-2xs"
                title="Bấm để chuyển sang màn hình ghi nhận điểm trừ / vi phạm"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                <span>Chuyển sang: Điểm Trừ (Vi Phạm) &rarr;</span>
              </button>
            </div>
          )}

          {/* 1. Chọn học sinh được tuyên dương (Hỗ trợ 1 hoặc nhiều học sinh) */}
          <div className="space-y-2">
            {!isEditMode && (
              <div className="flex items-center justify-between gap-2 p-1 bg-slate-100 rounded-xl border border-slate-200">
                <button
                  type="button"
                  onClick={() => setSelectionMode('multiple')}
                  className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    selectionMode === 'multiple'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Chọn Nhiều Học Sinh Cùng Thành Tích (Nhanh)</span>
                  {selectedStudentIds.length > 0 && (
                    <span className="ml-1 px-1.5 py-0.2 rounded-full bg-white/25 text-white text-[10px] font-black">
                      {selectedStudentIds.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectionMode('single')}
                  className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                    selectionMode === 'single'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <User className="w-3.5 h-3.5 text-slate-500" />
                  <span>Chọn 1 Học Sinh (Sổ xuống)</span>
                </button>
              </div>
            )}

            {selectionMode === 'multiple' && !isEditMode ? (
              <StudentMultiSelector
                students={targetClassStudents}
                selectedStudentIds={selectedStudentIds}
                onChange={setSelectedStudentIds}
                accentColor="emerald"
                helperText="Thầy/Cô chọn các học sinh cùng đạt thành tích này (VD: nhóm học sinh đạt điểm 10, dọn vệ sinh, đoạt giải phong trào, v.v.). Bấm Lưu sẽ tự động cộng điểm cho tất cả các em."
              />
            ) : (
              <div>
                <label className="block text-slate-800 font-black mb-1.5 text-xs flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <User className="w-4 h-4 text-amber-600" />
                    <span>1. CHỌN HỌC SINH ĐƯỢC TUYÊN DƯƠNG (LIST SỔ XUỐNG) *</span>
                  </span>
                  <span className="text-[11px] font-semibold text-slate-500">
                    Lớp {classInfo?.name || '11A2'} ({targetClassStudents.length} HS)
                  </span>
                </label>
                <select
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold text-xs outline-none focus:border-amber-500 focus:bg-white shadow-xs cursor-pointer"
                >
                  {targetClassStudents.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.studentCode} - {st.fullName} ({st.group} • Điểm hiện tại: {st.totalScore || 100}đ)
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          {/* 2. List sổ xuống ngày tháng ghi nhận thành tích */}
          <div className="p-3.5 bg-amber-50/80 rounded-2xl border border-amber-200 space-y-2">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
              <label className="text-xs font-black text-amber-900 flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-amber-600" />
                <span>2. CHỌN NGÀY THÁNG KHEN THƯỞNG (LIST SỔ XUỐNG) *</span>
              </label>
              <span className="text-[11px] font-bold text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full border border-amber-300 w-fit">
                Thuộc {weekInfo.title} ({weekInfo.dateRangeText})
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <div>
                <span className="text-[10px] text-slate-500 block mb-1 font-semibold">List ngày trong tuần:</span>
                <select
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-amber-300 text-slate-900 font-bold outline-none focus:border-amber-500 text-xs shadow-xs cursor-pointer"
                >
                  {dateOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 block mb-1 font-semibold">Hoặc chọn lịch cụ thể:</span>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-amber-300 text-slate-900 font-bold outline-none focus:border-amber-500 text-xs shadow-xs"
                  required
                />
              </div>
            </div>
            <p className="text-[10px] text-slate-600">
              Chọn nhanh ngày từ list sổ xuống hoặc chọn từ lịch, hệ thống tự động gán vào <strong>{weekInfo.title}</strong> nộp BGH.
            </p>
          </div>

          {/* 3. List sổ xuống điểm thưởng */}
          <div className="space-y-1.5">
            <label className="block text-slate-800 font-black text-xs uppercase tracking-wide flex items-center gap-1.5">
              <ListFilter className="w-4 h-4 text-amber-600" />
              <span>3. CHỌN MỨC ĐIỂM THƯỞNG & THÀNH TÍCH (LIST SỔ XUỐNG) *</span>
            </label>
            <select
              value={selectedBonusPreset}
              onChange={(e) => handleSelectBonusDropdown(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-950 font-bold text-xs outline-none focus:border-amber-600 focus:bg-white shadow-xs cursor-pointer"
            >
              <option value="">-- Bấm vào đây để chọn nhanh mức điểm thưởng theo QĐ 88 --</option>
              {PRESET_BONUS_OPTIONS.map((b, idx) => (
                <option key={idx} value={b.title}>
                  +{b.pts} điểm (Cấp {b.level}): {b.title}
                </option>
              ))}
            </select>
          </div>

          {/* Quick preset suggestions */}
          <div className="space-y-1.5">
            <label className="block text-slate-700 font-bold text-[11px]">HOẶC CHỌN NHANH DANH MỤC THÀNH TÍCH GỢI Ý:</label>
            <div className="grid grid-cols-1 gap-1.5 max-h-32 overflow-y-auto p-2 rounded-xl bg-slate-50 border border-slate-200">
              {presetAchievements.map((item, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleSelectPreset(item)}
                  className={`p-2 rounded-xl text-left border text-[11px] transition-all flex items-center justify-between cursor-pointer ${
                    title === item.title
                      ? 'bg-amber-100 border-amber-400 text-amber-950 font-bold shadow-xs'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <span className="truncate pr-2 font-medium">⭐ {item.title}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] text-slate-600 px-2 py-0.5 rounded-full bg-slate-200 font-semibold">
                      Cấp {item.level}
                    </span>
                    <span className="text-amber-700 font-bold">+{item.pts}đ</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-slate-700 font-bold mb-1">TIÊU ĐỀ THÀNH TÍCH / GIẢI THƯỞNG *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Đạt điểm 10 môn Toán, đạt giải Nhất HSG..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-medium outline-none focus:border-blue-500 focus:bg-white"
                required
              />
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">ĐIỂM CỘNG THƯỞNG *</label>
              <div className="relative">
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={pointsBonus}
                  onChange={(e) => setPointsBonus(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 font-black text-center text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-200"
                  required
                />
                <span className="absolute right-3 top-2.5 font-bold text-amber-600">đ</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-700 font-bold mb-1">CẤP KHEN THƯỞNG</label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-medium outline-none focus:border-blue-500 focus:bg-white"
              >
                <option value="Lớp">Cấp Lớp</option>
                <option value="Trường">Cấp Trường</option>
                <option value="Huyện">Cấp Huyện</option>
                <option value="Tỉnh">Cấp Tỉnh</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-700 font-bold mb-1">TRẠNG THÁI PHÊ DUYỆT</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as any)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 font-bold outline-none focus:border-blue-500 focus:bg-white"
              >
                <option value="Đã duyệt">Đã duyệt (Có hiệu lực cộng điểm)</option>
                <option value="Chờ GVCN duyệt">Chờ GVCN duyệt (Chưa cộng điểm)</option>
                <option value="Từ chối">Từ chối (Không cộng điểm)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-slate-700 font-bold mb-1">MÔ TẢ CHI TIẾT THÀNH TÍCH</label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="VD: Đạt điểm kiểm tra cao, có tinh thần tương thân tương ái..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-slate-900 outline-none focus:border-blue-500 focus:bg-white"
            />
          </div>

          {/* Đính kèm minh chứng đa phương tiện (Giấy khen / Chứng nhận / Huy chương) */}
          <MediaUploader
            value={proofImageUrl}
            onChange={setProofImageUrl}
            category="achievement"
            label="Ảnh minh chứng thành tích (Giấy khen / Huy chương / Bài làm tốt)"
            helperText="Chụp ảnh trực tiếp hoặc tải ảnh giấy khen, chứng nhận để vinh danh và đồng bộ hóa đa thiết bị."
          />

          {/* Confirmation Box if Delete clicked */}
          {isConfirmingDelete && (
            <div className="p-4 bg-rose-50 rounded-2xl border-2 border-rose-300 text-rose-900 space-y-3 animate-fade-in">
              <div className="flex items-center gap-2 font-bold text-xs">
                <Trash2 className="w-4 h-4 text-rose-600" />
                <span>XÁC NHẬN XÓA ĐIỂM THƯỞNG NÀY?</span>
              </div>
              <p className="text-[11px] text-slate-600">
                Bản ghi khen thưởng sẽ được xóa vĩnh viễn. Điểm số của học sinh <strong>{initialAchievement?.studentName}</strong> sẽ được điều chỉnh trừ lại <strong className="text-rose-700">-{initialAchievement?.pointsBonus} điểm</strong> về đúng thực tế ngay lập tức.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDelete}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer shadow-sm transition-all"
                >
                  Xác Nhận Xóa Ngay
                </button>
                <button
                  type="button"
                  onClick={() => setIsConfirmingDelete(false)}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-slate-700 font-semibold text-xs cursor-pointer hover:bg-slate-100"
                >
                  Hủy Thao Tác
                </button>
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between gap-3 pt-4 border-t border-slate-200">
            {isEditMode ? (
              <button
                type="button"
                onClick={() => setIsConfirmingDelete(true)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold border border-rose-200 transition-colors cursor-pointer text-xs"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa Điểm Thưởng</span>
              </button>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold transition-colors cursor-pointer"
              >
                Đóng
              </button>
              <button
                type="submit"
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-white font-bold shadow-md transition-all active:scale-95 cursor-pointer ${
                  isEditMode ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/20' : 'bg-blue-600 hover:bg-blue-700 shadow-blue-600/20'
                }`}
              >
                {isEditMode ? <Save className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                <span>
                  {isEditMode
                    ? 'Lưu Điều Chỉnh Điểm'
                    : selectionMode === 'multiple'
                    ? `Vinh Danh & Cộng Điểm (${selectedStudentIds.length} HS)`
                    : 'Vinh Danh & Cộng Điểm'}
                </span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
