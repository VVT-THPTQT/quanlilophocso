import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Achievement } from '../../types';
import { X, Star, Save, Trash2, Calendar, User, ShieldCheck, CheckCircle2, RotateCcw, Award } from 'lucide-react';
import { getWeekInfoForDate } from '../../services/weeklyReportService';

interface EditAchievementModalProps {
  isOpen: boolean;
  onClose: () => void;
  achievement: Achievement | null;
  onDeleted?: () => void;
}

export const EditAchievementModal: React.FC<EditAchievementModalProps> = ({
  isOpen,
  onClose,
  achievement,
  onDeleted,
}) => {
  const { students, updateAchievement, deleteAchievement, currentUser } = useApp();

  const [studentId, setStudentId] = useState(achievement?.studentId || '');
  const [date, setDate] = useState(achievement?.date || new Date().toISOString().split('T')[0]);
  const [title, setTitle] = useState(achievement?.title || '');
  const [description, setDescription] = useState(achievement?.description || '');
  const [pointsBonus, setPointsBonus] = useState(achievement?.pointsBonus || 10);
  const [level, setLevel] = useState<'Lớp' | 'Trường' | 'Huyện' | 'Tỉnh'>((achievement?.level as any) || 'Lớp');
  const [status, setStatus] = useState<'Chờ GVCN duyệt' | 'Đã duyệt' | 'Từ chối'>(
    (achievement?.status === 'Từ chối'
      ? 'Từ chối'
      : achievement?.status === 'Chờ GVCN duyệt'
      ? 'Chờ GVCN duyệt'
      : 'Đã duyệt') as any
  );
  const [isDeleting, setIsDeleting] = useState(false);

  const prevOpenRef = useRef(false);
  const prevAchIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!isOpen) {
      prevOpenRef.current = false;
      return;
    }
    const isNewlyOpened = !prevOpenRef.current && isOpen;
    const isAchChanged = achievement?.id !== prevAchIdRef.current;

    if (isNewlyOpened || isAchChanged) {
      prevOpenRef.current = true;
      prevAchIdRef.current = achievement?.id;
      if (achievement) {
        setStudentId(achievement.studentId || '');
        setDate(achievement.date || new Date().toISOString().split('T')[0]);
        setTitle(achievement.title || '');
        setDescription(achievement.description || '');
        setPointsBonus(Math.abs(achievement.pointsBonus) || 10);
        setLevel((achievement.level as any) || 'Lớp');
        setStatus(
          achievement.status === 'Từ chối'
            ? 'Từ chối'
            : achievement.status === 'Chờ GVCN duyệt'
            ? 'Chờ GVCN duyệt'
            : 'Đã duyệt'
        );
      }
    }
  }, [achievement?.id, isOpen]);

  const weekInfo = getWeekInfoForDate(date);

  const presetAchievements = [
    { title: 'Đạt điểm 8, 9, 10 kiểm tra thường xuyên (+2đ)', pts: 2, level: 'Lớp' as const },
    { title: 'Nhặt được của rơi nộp trả người mất (+3đ)', pts: 3, level: 'Lớp' as const },
    { title: 'Tham gia phong trào, lao động công ích (+3đ)', pts: 3, level: 'Trường' as const },
    { title: 'Đạt giải phong trào cấp trường (+5đ)', pts: 5, level: 'Trường' as const },
    { title: 'Đạt giải HSG, STEM, KHKT, TDTT cấp Tỉnh/QG (+15đ)', pts: 15, level: 'Tỉnh' as const },
    { title: 'Tự nguyện trực nhật, dọn vệ sinh lớp (Phục hồi +2đ)', pts: 2, level: 'Lớp' as const },
    { title: 'Nhận nhiệm vụ hỗ trợ GV / tập thể (Phục hồi +3đ)', pts: 3, level: 'Lớp' as const },
  ];

  const handleSelectPreset = (item: typeof presetAchievements[0]) => {
    setTitle(item.title);
    setPointsBonus(item.pts);
    setLevel(item.level);
    if (!description || description === achievement.description) {
      setDescription(`Thành tích khen thưởng cấp ${item.level}`);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === studentId);
    if (!st) return;

    const updatedAchievement: Achievement = {
      ...achievement,
      studentId: st.id,
      studentName: st.fullName,
      group: st.group,
      date,
      title: title.trim() || 'Khen thưởng học sinh',
      description: description.trim() || `Thành tích cấp ${level}`,
      pointsBonus: Math.abs(Number(pointsBonus) || 0),
      level,
      status: status as any,
      approvedBy: status === 'Đã duyệt' ? currentUser?.fullName || 'VÕ VĂN TRIẾT (GVCN)' : undefined,
      approvedAt: status === 'Đã duyệt' ? new Date().toISOString().replace('T', ' ').substring(0, 19) : undefined,
    };

    updateAchievement(updatedAchievement);
    onClose();
  };

  const handleDelete = () => {
    const confirmed = window.confirm(
      `Thầy Võ Văn Triết có chắc chắn muốn XÓA bản ghi điểm thưởng (+${achievement.pointsBonus}đ) này không?\n\n` +
      `• Học sinh: ${achievement.studentName} (${achievement.group})\n` +
      `• Thành tích: ${achievement.title}\n\n` +
      `Hệ thống sẽ tự động cập nhật trừ lại điểm cộng thưởng bị nhầm này.`
    );
    if (!confirmed) return;

    setIsDeleting(true);
    try {
      deleteAchievement(achievement.id);
      if (onDeleted) onDeleted();
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  if (!isOpen || !achievement) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl animate-in fade-in zoom-in-95 text-xs text-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center">
              <Star className="w-5 h-5 fill-amber-500 text-amber-500" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-slate-900">
                  CHỈNH SỬA / XÓA ĐIỂM THƯỞNG KHEN THƯỞNG
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-100 text-amber-900">
                  Dành cho GVCN
                </span>
              </div>
              <p className="text-xs text-slate-500 font-medium">
                Điều chỉnh hoặc xóa khi cán bộ lớp báo cáo nhầm hoặc GVCN duyệt sai
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Form */}
        <form onSubmit={handleSave} className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
          {/* Info callout */}
          <div className="p-3 rounded-2xl bg-amber-50/80 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Người đề xuất ban đầu: <strong>{achievement.reportedBy || 'Cán bộ'}</strong> ({achievement.reporterRole || 'CBL'})</p>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Thầy có thể sửa số điểm cộng, danh hiệu hoặc xóa hẳn bản ghi nếu đề xuất này bị nhầm lẫn. Điểm của học sinh sẽ được tính toán lại ngay lập tức.
              </p>
            </div>
          </div>

          {/* Student selection */}
          <div>
            <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-blue-600" />
              <span>Học sinh được khen thưởng:</span>
            </label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 font-bold text-slate-900 text-xs outline-none focus:border-amber-500 focus:bg-white"
            >
              {students.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.fullName} ({st.studentCode}) • {st.group}
                </option>
              ))}
            </select>
          </div>

          {/* Date & Week */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                <span>Ngày đạt thành tích:</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 font-bold text-slate-900 text-xs outline-none focus:border-amber-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                Thuộc tuần học:
              </label>
              <div className="px-3 py-2 rounded-xl bg-slate-100 border border-slate-200 text-slate-700 font-bold text-xs flex items-center justify-between">
                <span>Tuần {weekInfo.weekNumber} (HK {weekInfo.semester})</span>
                <span className="text-[10px] text-slate-500 font-normal">Năm 2026 - 2027</span>
              </div>
            </div>
          </div>

          {/* Points Bonus (Điểm thưởng) & Quick Preset Buttons */}
          <div className="p-3.5 rounded-2xl bg-amber-50/50 border border-amber-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-amber-900 uppercase tracking-wider">
                Số Điểm Thưởng Cộng Thêm (QĐ 88):
              </label>
              <span className="text-lg font-black text-amber-800">
                +{pointsBonus} điểm
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                max="50"
                step="1"
                value={pointsBonus}
                onChange={(e) => setPointsBonus(Math.max(0, Number(e.target.value)))}
                className="w-32 px-3 py-1.5 rounded-xl bg-white border border-amber-300 font-black text-amber-800 text-base outline-none focus:ring-2 focus:ring-amber-400"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {[1, 2, 3, 5, 10, 15].map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    onClick={() => setPointsBonus(pts)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      pointsBonus === pts
                        ? 'bg-amber-500 text-slate-950 font-black shadow-xs'
                        : 'bg-white border border-amber-200 text-amber-800 hover:bg-amber-100'
                    }`}
                  >
                    +{pts}đ
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Status selector (Duyệt thưởng / Chờ duyệt / Từ chối không thưởng) */}
          <div>
            <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
              Trạng thái quyết định của GVCN:
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setStatus('Đã duyệt')}
                className={`p-2.5 rounded-xl border text-center font-bold text-xs transition-all cursor-pointer flex flex-col items-center gap-1 ${
                  status === 'Đã duyệt'
                    ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-emerald-50'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Đã duyệt (Cộng điểm)</span>
              </button>

              <button
                type="button"
                onClick={() => setStatus('Chờ GVCN duyệt')}
                className={`p-2.5 rounded-xl border text-center font-bold text-xs transition-all cursor-pointer flex flex-col items-center gap-1 ${
                  status === 'Chờ GVCN duyệt'
                    ? 'bg-amber-500 border-amber-500 text-white shadow-xs'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-amber-50'
                }`}
              >
                <RotateCcw className="w-4 h-4" />
                <span>Chờ xem xét</span>
              </button>

              <button
                type="button"
                onClick={() => setStatus('Từ chối')}
                className={`p-2.5 rounded-xl border text-center font-bold text-xs transition-all cursor-pointer flex flex-col items-center gap-1 ${
                  status === 'Từ chối'
                    ? 'bg-rose-600 border-rose-600 text-white shadow-xs'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-rose-50'
                }`}
              >
                <X className="w-4 h-4" />
                <span>Từ chối (Hủy thưởng)</span>
              </button>
            </div>
            {status === 'Từ chối' && (
              <p className="text-[11px] text-rose-700 font-bold mt-1.5 flex items-center gap-1">
                <X className="w-3.5 h-3.5" />
                Khi chọn Từ chối: Học sinh sẽ không được cộng điểm thưởng này.
              </p>
            )}
          </div>

          {/* Preset Buttons */}
          <div>
            <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
              Gợi ý khen thưởng chuẩn (QĐ 88):
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto p-1 border border-slate-200 rounded-xl bg-slate-50/50">
              {presetAchievements.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectPreset(item)}
                  className={`p-1.5 text-left rounded-lg text-[11px] font-semibold transition-colors cursor-pointer truncate ${
                    title === item.title
                      ? 'bg-amber-100 text-amber-950 border border-amber-300 font-bold'
                      : 'hover:bg-white text-slate-700'
                  }`}
                  title={item.title}
                >
                  {item.title}
                </button>
              ))}
            </div>
          </div>

          {/* Title & Level */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
                Danh hiệu / Tên thành tích:
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Đạt điểm 10 môn Toán kiểm tra 1 tiết"
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 font-medium text-slate-900 text-xs outline-none focus:border-amber-500 focus:bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Award className="w-3.5 h-3.5 text-amber-600" />
                <span>Cấp khen thưởng:</span>
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 font-bold text-slate-900 text-xs outline-none focus:border-amber-500 focus:bg-white"
              >
                <option value="Lớp">Cấp Lớp</option>
                <option value="Trường">Cấp Trường</option>
                <option value="Huyện">Cấp Huyện/Thị</option>
                <option value="Tỉnh">Cấp Tỉnh/QG</option>
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
              Mô tả chi tiết / Diễn giải:
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="VD: Học sinh nỗ lực phát biểu và đạt kết quả kiểm tra cao..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 font-medium text-slate-900 text-xs outline-none focus:border-amber-500 focus:bg-white"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-95"
              title="Xóa hẳn bản ghi khen thưởng này và cập nhật lại điểm số cho học sinh"
            >
              <Trash2 className="w-4 h-4 text-rose-600" />
              <span>Xóa Bản Ghi & Hủy Thưởng</span>
            </button>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 sm:flex-initial px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-all cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs flex items-center justify-center gap-1.5 shadow-sm transition-all cursor-pointer active:scale-95"
              >
                <Save className="w-4 h-4" />
                <span>Lưu & Cập Nhật Điểm</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
