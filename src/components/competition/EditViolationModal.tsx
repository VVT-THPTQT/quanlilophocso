import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useApp } from '../../context/AppContext';
import { Violation } from '../../types';
import { X, AlertTriangle, Save, Trash2, Calendar, User, ShieldCheck, CheckCircle2, RotateCcw, ListFilter } from 'lucide-react';
import { getWeekInfoForDate } from '../../services/weeklyReportService';
import { getCommonDateOptions, PRESET_PENALTY_OPTIONS } from '../../utils/scoreDropdownOptions';

interface EditViolationModalProps {
  isOpen: boolean;
  onClose: () => void;
  violation: Violation | null;
  onDeleted?: () => void;
}

export const EditViolationModal: React.FC<EditViolationModalProps> = ({
  isOpen,
  onClose,
  violation,
  onDeleted,
}) => {
  const { students, updateViolation, deleteViolation, currentUser } = useApp();

  const [studentId, setStudentId] = useState(violation?.studentId || '');
  const [date, setDate] = useState(violation?.date || new Date().toISOString().split('T')[0]);
  const [type, setType] = useState(violation?.type || 'Mất trật tự trong giờ học');
  const [content, setContent] = useState(violation?.content || '');
  const [pointsDeducted, setPointsDeducted] = useState(violation?.pointsDeducted || 2);
  const [actionTaken, setActionTaken] = useState(violation?.actionTaken || 'Nhắc nhở trước lớp');
  const [status, setStatus] = useState<'Chờ GVCN duyệt' | 'Đã duyệt' | 'Từ chối'>(
    (violation?.status === 'Từ chối'
      ? 'Từ chối'
      : violation?.status === 'Chờ GVCN duyệt'
      ? 'Chờ GVCN duyệt'
      : 'Đã duyệt') as any
  );
  const [note, setNote] = useState(violation?.note || '');
  const [isDeleting, setIsDeleting] = useState(false);

  const prevOpenRef = useRef(false);
  const prevVioIdRef = useRef<string | undefined>(undefined);

  useEffect(() => {
    if (!isOpen) {
      prevOpenRef.current = false;
      return;
    }
    const isNewlyOpened = !prevOpenRef.current && isOpen;
    const isVioChanged = violation?.id !== prevVioIdRef.current;

    if (isNewlyOpened || isVioChanged) {
      prevOpenRef.current = true;
      prevVioIdRef.current = violation?.id;
      if (violation) {
        setStudentId(violation.studentId || '');
        setDate(violation.date || new Date().toISOString().split('T')[0]);
        setType(violation.type || 'Mất trật tự trong giờ học');
        setContent(violation.content || '');
        setPointsDeducted(Math.abs(violation.pointsDeducted) || 2);
        setActionTaken(violation.actionTaken || 'Nhắc nhở trước lớp');
        setStatus(
          violation.status === 'Từ chối'
            ? 'Từ chối'
            : violation.status === 'Chờ GVCN duyệt'
            ? 'Chờ GVCN duyệt'
            : 'Đã duyệt'
        );
        setNote(violation.note || '');
      }
    }
  }, [violation?.id, isOpen]);

  const weekInfo = getWeekInfoForDate(date);
  const dateOptions = useMemo(() => getCommonDateOptions(date), [date]);

  const handleSelectPenaltyDropdown = (presetContent: string) => {
    const matched = PRESET_PENALTY_OPTIONS.find((p) => p.content === presetContent);
    if (matched) {
      setType(matched.type);
      setPointsDeducted(matched.pts);
      setContent(matched.content);
      setActionTaken(matched.action);
    }
  };

  // Danh mục chuẩn theo Điều 5 Quyết định số 88/QĐ-THPTQT
  const violationTypes = [
    { label: 'Trễ học giờ tập trung (-2đ) [Đoàn trường trực cổng]', type: 'Trễ học tập trung', pts: 2 },
    { label: 'Trễ học khi đã vào lớp (-3đ) [Sổ đầu bài]', type: 'Trễ học vào lớp', pts: 3 },
    { label: 'Vắng học không phép (-10đ) [Sổ đầu bài]', type: 'Vắng không phép', pts: 10 },
    { label: 'Không thuộc bài, làm việc riêng (-3đ/lần) [Sổ đầu bài]', type: 'Không thuộc bài, làm việc riêng', pts: 3 },
    { label: 'Mất trật tự trong giờ học (-2đ/lần) [Sổ đầu bài]', type: 'Mất trật tự trong giờ', pts: 2 },
    { label: 'Sai đồng phục, tác phong, xả rác, khuyên tai (-3đ/lần)', type: 'Sai đồng phục, tác phong', pts: 3 },
    { label: 'Sử dụng điện thoại sai quy định (-5đ/lần)', type: 'Sử dụng ĐT trong giờ học', pts: 5 },
    { label: 'Sử dụng điện thoại trong giờ kiểm tra (-20đ/lần)', type: 'Sử dụng ĐT giờ kiểm tra', pts: 20 },
    { label: 'Nói tục, chửi thề (-5đ/lần)', type: 'Nói tục, chửi thề', pts: 5 },
    { label: 'Vô lễ, xúc phạm người khác (-50đ/lần)', type: 'Vô lễ, xúc phạm người khác', pts: 50 },
    { label: 'Báo cáo sai họ tên khi vi phạm nề nếp (-10đ/lần)', type: 'Báo cáo sai họ tên', pts: 10 },
    { label: 'Khác (Tùy chỉnh điểm theo thực tế)', type: 'Khác', pts: pointsDeducted },
  ];

  const handleSelectPredefined = (item: typeof violationTypes[0]) => {
    setType(item.type);
    setPointsDeducted(item.pts);
    if (!content || content === violation.content) {
      setContent(item.label);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const st = students.find((s) => s.id === studentId);
    if (!st) return;

    const updatedViolation: Violation = {
      ...violation,
      studentId: st.id,
      studentName: st.fullName,
      group: st.group,
      date,
      type,
      content: content.trim() || type,
      pointsDeducted: Math.abs(Number(pointsDeducted) || 0),
      actionTaken,
      status: status as any,
      note: note.trim() || `GVCN đã kiểm tra và điều chỉnh điểm`,
      approvedBy: status === 'Đã duyệt' ? currentUser?.fullName || 'VÕ VĂN TRIẾT (GVCN)' : undefined,
      approvedAt: status === 'Đã duyệt' ? new Date().toISOString().replace('T', ' ').substring(0, 19) : undefined,
    };

    updateViolation(updatedViolation);
    onClose();
  };

  const handleDelete = () => {
    const confirmed = window.confirm(
      `Thầy Võ Văn Triết có chắc chắn muốn XÓA bản ghi điểm trừ (-${violation.pointsDeducted}đ) này không?\n\n` +
      `• Học sinh: ${violation.studentName} (${violation.group})\n` +
      `• Lý do: ${violation.type} - ${violation.content}\n\n` +
      `Điểm của học sinh sẽ được tự động hoàn lại chuẩn xác ngay tức thì.`
    );
    if (!confirmed) return;

    setIsDeleting(true);
    try {
      deleteViolation(violation.id);
      if (onDeleted) onDeleted();
      onClose();
    } finally {
      setIsDeleting(false);
    }
  };

  if (!isOpen || !violation) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl w-full max-w-xl max-h-[92vh] flex flex-col shadow-2xl animate-in fade-in zoom-in-95 text-xs text-slate-800">
        {/* Header */}
        <div className="flex items-center justify-between p-4 sm:p-5 border-b border-slate-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 border border-rose-200 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-slate-900">
                  CHỈNH SỬA / XÓA ĐIỂM TRỪ VI PHẠM
                </h3>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-indigo-100 text-indigo-900">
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
              <p className="font-bold">Người ghi nhận ban đầu: <strong>{violation.reportedBy || 'Cán bộ lớp'}</strong> ({violation.reporterRole || 'CBL'})</p>
              <p className="text-[11px] text-amber-800 mt-0.5">
                Khi Thầy sửa số điểm trừ hoặc xóa bản ghi này, hệ thống sẽ tự động tính toán lại điểm thi đua của học sinh trên cả 3 bảng điểm (Tuần, Tháng và Tổng kết).
              </p>
            </div>
          </div>

          {/* Student selection (allows reassigning if reported for wrong student) */}
          <div>
            <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5 text-blue-600" />
              <span>Học sinh vi phạm:</span>
            </label>
            <select
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 font-bold text-slate-900 text-xs outline-none focus:border-rose-500 focus:bg-white"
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
                <span>Ngày xảy ra vi phạm:</span>
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 font-bold text-slate-900 text-xs outline-none focus:border-rose-500 focus:bg-white"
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

          {/* Points Deducted (Điểm trừ) & Quick Preset Buttons */}
          <div className="p-3.5 rounded-2xl bg-rose-50/50 border border-rose-200 space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-black text-rose-900 uppercase tracking-wider">
                Số Điểm Trừ Vi Phạm (QĐ 88):
              </label>
              <span className="text-lg font-black text-rose-700">
                -{pointsDeducted} điểm
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                max="100"
                step="1"
                value={pointsDeducted}
                onChange={(e) => setPointsDeducted(Math.max(0, Number(e.target.value)))}
                className="w-32 px-3 py-1.5 rounded-xl bg-white border border-rose-300 font-black text-rose-700 text-base outline-none focus:ring-2 focus:ring-rose-400"
              />
              <div className="flex flex-wrap items-center gap-1.5">
                {[1, 2, 3, 5, 10, 20, 50].map((pts) => (
                  <button
                    key={pts}
                    type="button"
                    onClick={() => setPointsDeducted(pts)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      pointsDeducted === pts
                        ? 'bg-rose-600 text-white shadow-xs'
                        : 'bg-white border border-rose-200 text-rose-800 hover:bg-rose-100'
                    }`}
                  >
                    -{pts}đ
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Status selector (Duyệt trừ / Chờ duyệt / Từ chối không trừ) */}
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
                <span>Đã duyệt (Trừ điểm)</span>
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
                <span>Từ chối (Hủy trừ)</span>
              </button>
            </div>
            {status === 'Từ chối' && (
              <p className="text-[11px] text-emerald-700 font-bold mt-1.5 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Khi chọn Từ chối: Học sinh sẽ không bị trừ điểm vi phạm này.
              </p>
            )}
          </div>

          {/* Quick presets for common errors */}
          <div>
            <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
              Chọn nhanh khung lỗi vi phạm (QĐ 88):
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-36 overflow-y-auto p-1 border border-slate-200 rounded-xl bg-slate-50/50">
              {violationTypes.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectPredefined(item)}
                  className={`p-1.5 text-left rounded-lg text-[11px] font-semibold transition-colors cursor-pointer truncate ${
                    type === item.type
                      ? 'bg-rose-100 text-rose-900 border border-rose-300 font-bold'
                      : 'hover:bg-white text-slate-700'
                  }`}
                  title={item.label}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Content / Detail */}
          <div>
            <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
              Chi tiết vi phạm / Diễn biến:
            </label>
            <input
              type="text"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="VD: Không mang phù hiệu và đi trễ tiết 1"
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 font-medium text-slate-900 text-xs outline-none focus:border-rose-500 focus:bg-white"
            />
          </div>

          {/* Action Taken */}
          <div>
            <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
              Biện pháp xử lý của GVCN:
            </label>
            <input
              type="text"
              value={actionTaken}
              onChange={(e) => setActionTaken(e.target.value)}
              placeholder="VD: Nhắc nhở trước lớp, liên hệ phụ huynh..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 font-medium text-slate-900 text-xs outline-none focus:border-rose-500 focus:bg-white"
            />
          </div>

          {/* Note / Reason for edit */}
          <div>
            <label className="block text-xs font-black text-slate-700 uppercase tracking-wider mb-1.5">
              Ghi chú điều chỉnh của GVCN:
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="VD: GVCN điều chỉnh lại điểm do CBL nhầm lẫn..."
              className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 font-medium text-slate-900 text-xs outline-none focus:border-rose-500 focus:bg-white"
            />
          </div>

          {/* Footer Actions */}
          <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleDelete}
              disabled={isDeleting}
              className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-xs active:scale-95"
              title="Xóa hẳn bản ghi vi phạm này và hoàn trả điểm số cho học sinh"
            >
              <Trash2 className="w-4 h-4 text-rose-600" />
              <span>Xóa Bản Ghi & Hoàn Điểm</span>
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
                className="flex-1 sm:flex-initial px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm shadow-indigo-600/30 transition-all cursor-pointer active:scale-95"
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
