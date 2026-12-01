import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { StorageService } from '../../services/storage';
import { ExportService } from '../../services/exportService';
import {
  Share2,
  Copy,
  Check,
  Download,
  Users,
  ShieldCheck,
  KeyRound,
  ExternalLink,
  Eye,
  EyeOff,
  Search,
  Filter,
  RefreshCw,
  Sparkles,
  Lock,
  MessageSquare,
  QrCode,
  CheckCircle2,
  AlertCircle,
  X,
} from 'lucide-react';

interface ShareClassModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const ShareClassModal: React.FC<ShareClassModalProps> = ({ isOpen, onClose }) => {
  const {
    classInfo,
    allClasses,
    school,
    students,
    allStudents,
    accounts,
    refreshAllData,
  } = useApp();

  const [activeTab, setActiveTab] = useState<'class' | 'students' | 'manual'>('class');
  const [selectedClassId, setSelectedClassId] = useState<string>(classInfo.id);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [searchStudent, setSearchStudent] = useState<string>('');
  const [selectedGroupFilter, setSelectedGroupFilter] = useState<string>('ALL');
  const [showPasswordMap, setShowPasswordMap] = useState<Record<string, boolean>>({});
  const [manualCodeInput, setManualCodeInput] = useState<string>('');
  const [syncFeedback, setSyncFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const activeClass = allClasses.find((c) => c.id === selectedClassId) || classInfo;

  // Filter students for the selected class
  const classStudents = useMemo(() => {
    return allStudents.filter(
      (s) => s.classId === activeClass.id || (!s.classId && activeClass.id === 'cls-11a2')
    );
  }, [allStudents, activeClass.id]);

  // Generate class-wide share link with freshest sync data
  const classShareLink = useMemo(() => {
    return StorageService.generateShareLink({
      role: 'HOCSINH',
      classId: activeClass.id,
      includeSyncData: false,
    });
  }, [activeClass.id, allStudents.length, accounts.length]);

  // Map student to account and individual share link
  const studentsWithLinks = useMemo(() => {
    return classStudents.map((st) => {
      const acc = accounts.find(
        (a) => a.studentId === st.id || a.username.toLowerCase() === st.studentCode.toLowerCase()
      );
      const studentShareLink = StorageService.generateShareLink({
        role: 'HOCSINH',
        classId: activeClass.id,
        studentCode: st.studentCode,
        studentId: st.id,
        includeSyncData: false,
      });

      return {
        student: st,
        account: acc,
        shareLink: studentShareLink,
      };
    });
  }, [classStudents, accounts, activeClass.id]);

  // Filtered student list for Tab 2
  const filteredStudentsWithLinks = useMemo(() => {
    return studentsWithLinks.filter((item) => {
      if (selectedGroupFilter !== 'ALL' && item.student.group !== selectedGroupFilter) {
        return false;
      }
      if (searchStudent.trim()) {
        const q = searchStudent.toLowerCase();
        const matchName = item.student.fullName.toLowerCase().includes(q);
        const matchCode = item.student.studentCode.toLowerCase().includes(q);
        return matchName || matchCode;
      }
      return true;
    });
  }, [studentsWithLinks, selectedGroupFilter, searchStudent]);

  if (!isOpen) return null;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 3000);
  };

  const togglePassword = (studentId: string) => {
    setShowPasswordMap((prev) => ({
      ...prev,
      [studentId]: !prev[studentId],
    }));
  };

  const getZaloTemplate = () => {
    return `THÔNG BÁO TỪ GVCN THẦY/CÔ ${activeClass.homeroomTeacher || 'GVCN'} - LỚP ${activeClass.name}
Trường: ${school.name}
----------------------------------------
Kính gửi Quý Phụ huynh và các em Học sinh Lớp ${activeClass.name},
Thầy/Cô gửi đường link truy cập "Quản Lý Lớp Học Số" đã cập nhật đầy đủ danh sách học sinh:

🔗 Link đăng nhập lớp: ${classShareLink}

📌 HƯỚNG DẪN ĐĂNG NHẬP:
1. Mở link trên điện thoại hoặc máy tính.
2. Chọn đúng Họ và Tên / Mã học sinh của mình.
3. Nhập đúng "Mật khẩu được cấp" để vào xem hồ sơ, điểm thi đua và điểm danh cá nhân.
(Học sinh chỉ xem được phần của mình và được bảo mật tuyệt đối).

Trân trọng!`;
  };

  const handleExportExcel = () => {
    ExportService.exportStudentShareLinksToExcel(studentsWithLinks, activeClass, school);
    setSyncFeedback({
      type: 'success',
      message: `Đã xuất danh sách ${studentsWithLinks.length} học sinh kèm link đăng nhập & mật khẩu ra file Excel!`,
    });
    setTimeout(() => setSyncFeedback(null), 4000);
  };

  const handleImportManualCode = () => {
    if (!manualCodeInput.trim()) {
      setSyncFeedback({ type: 'error', message: 'Vui lòng dán chuỗi mã đồng bộ!' });
      return;
    }
    const result = StorageService.importSharePayload(manualCodeInput.trim());
    if (result.success) {
      refreshAllData();
      setManualCodeInput('');
      setSyncFeedback({ type: 'success', message: result.message });
      setTimeout(() => setSyncFeedback(null), 4500);
    } else {
      setSyncFeedback({ type: 'error', message: result.message });
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto animate-fade-in">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden text-slate-800 my-auto">
        {/* Header */}
        <div className="px-5 sm:px-6 py-4 bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center backdrop-blur-md border border-white/20 shadow-inner">
              <Share2 className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base sm:text-lg font-black tracking-tight">
                  Chia Sẻ & Đồng Bộ Cho Học Sinh
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/25 border border-emerald-300/40 text-[11px] font-bold text-emerald-100 flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-emerald-300" /> Đã cập nhật mới
                </span>
              </div>
              <p className="text-xs text-blue-100 font-medium">
                Lớp {activeClass.name} • GVCN: {activeClass.homeroomTeacher || 'Võ Văn Triết'} • Sĩ số: {classStudents.length} học sinh
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors"
            title="Đóng"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Subheader feedback */}
        {syncFeedback && (
          <div
            className={`px-6 py-2.5 text-xs font-bold flex items-center gap-2 border-b ${
              syncFeedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-900 border-emerald-200'
                : 'bg-rose-50 text-rose-900 border-rose-200'
            }`}
          >
            {syncFeedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{syncFeedback.message}</span>
          </div>
        )}

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 px-5 sm:px-6 pt-3 border-b border-slate-200 bg-slate-50 shrink-0">
          <button
            onClick={() => setActiveTab('class')}
            className={`pb-3 px-3 text-xs sm:text-sm font-extrabold transition-all border-b-2 flex items-center gap-2 ${
              activeTab === 'class'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Share2 className="w-4 h-4" />
            <span>1. Link Chia Sẻ Toàn Lớp</span>
          </button>

          <button
            onClick={() => setActiveTab('students')}
            className={`pb-3 px-3 text-xs sm:text-sm font-extrabold transition-all border-b-2 flex items-center gap-2 ${
              activeTab === 'students'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <KeyRound className="w-4 h-4" />
            <span>2. Link & Mật Khẩu Từng Học Sinh ({classStudents.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('manual')}
            className={`pb-3 px-3 text-xs sm:text-sm font-extrabold transition-all border-b-2 flex items-center gap-2 ${
              activeTab === 'manual'
                ? 'border-blue-600 text-blue-700'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <RefreshCw className="w-4 h-4" />
            <span>3. Mã Đồng Bộ Thủ Công</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-5">
          {/* TAB 1: CLASS-WIDE SHARE */}
          {activeTab === 'class' && (
            <div className="space-y-5">
              {/* Security & Sync Banner */}
              <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h4 className="text-xs sm:text-sm font-extrabold text-emerald-950">
                      Bảo Mật Cá Nhân Hóa & Tự Động Cập Nhật Danh Sách
                    </h4>
                    <p className="text-xs text-emerald-800 mt-0.5 leading-relaxed">
                      Khi học sinh mở link này trên điện thoại/máy tính, hệ thống sẽ tự động cập nhật danh sách {classStudents.length} học sinh mới nhất. <strong>Mỗi học sinh chỉ xem được dữ liệu của chính mình khi nhập đúng mật khẩu được cấp.</strong>
                    </p>
                  </div>
                </div>
              </div>

              {/* Share URL Box */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Link Chia Sẻ Cho Học Sinh Lớp {activeClass.name}
                </label>
                <div className="flex flex-col sm:flex-row items-stretch gap-2">
                  <input
                    type="text"
                    readOnly
                    value={classShareLink}
                    className="flex-1 px-4 py-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-mono text-slate-800 select-all focus:ring-2 focus:ring-blue-500 focus:bg-white"
                  />
                  <button
                    onClick={() => handleCopy(classShareLink, 'classLink')}
                    className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 shadow-md shadow-blue-500/20 shrink-0"
                  >
                    {copiedKey === 'classLink' ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-300" />
                        <span>Đã Sao Chép!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Sao Chép Link</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Zalo Message Template */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                    <MessageSquare className="w-3.5 h-3.5 text-blue-600" />
                    Mẫu Tin Nhắn Gửi Nhóm Zalo / Facebook Lớp
                  </label>
                  <button
                    onClick={() => handleCopy(getZaloTemplate(), 'zaloText')}
                    className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1"
                  >
                    {copiedKey === 'zaloText' ? (
                      <span className="text-emerald-600 flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" /> Đã chép tin nhắn
                      </span>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" /> Chép toàn bộ tin nhắn
                      </>
                    )}
                  </button>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-xs text-slate-700 font-mono whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
                  {getZaloTemplate()}
                </div>
              </div>

              {/* Class Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="p-3 rounded-2xl bg-blue-50/70 border border-blue-200/60 flex items-center gap-3">
                  <Users className="w-6 h-6 text-blue-600" />
                  <div>
                    <div className="text-sm font-extrabold text-blue-900">{classStudents.length} Học Sinh</div>
                    <div className="text-[11px] text-blue-700 font-medium">Danh sách đã sẵn sàng</div>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-purple-50/70 border border-purple-200/60 flex items-center gap-3">
                  <KeyRound className="w-6 h-6 text-purple-600" />
                  <div>
                    <div className="text-sm font-extrabold text-purple-900">{accounts.filter(a => a.classId === activeClass.id || a.role === 'HOCSINH').length} Mật Khẩu</div>
                    <div className="text-[11px] text-purple-700 font-medium">Tài khoản được phân quyền</div>
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200/60 flex items-center gap-3">
                  <Lock className="w-6 h-6 text-emerald-600" />
                  <div>
                    <div className="text-sm font-extrabold text-emerald-900">Bảo Mật Cao</div>
                    <div className="text-[11px] text-emerald-700 font-medium">HS chỉ vào được tên mình</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: INDIVIDUAL STUDENT LINKS & PASSWORDS */}
          {activeTab === 'students' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div className="flex items-center gap-2 flex-1">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                    <input
                      type="text"
                      placeholder="Tìm theo tên học sinh hoặc mã HS..."
                      value={searchStudent}
                      onChange={(e) => setSearchStudent(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <select
                    value={selectedGroupFilter}
                    onChange={(e) => setSelectedGroupFilter(e.target.value)}
                    className="px-3 py-1.5 bg-white border border-slate-200 rounded-xl text-xs font-bold text-slate-700"
                  >
                    <option value="ALL">Tất cả tổ</option>
                    <option value="Tổ 1">Tổ 1</option>
                    <option value="Tổ 2">Tổ 2</option>
                    <option value="Tổ 3">Tổ 3</option>
                    <option value="Tổ 4">Tổ 4</option>
                  </select>
                </div>

                <button
                  onClick={handleExportExcel}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shrink-0 shadow-sm"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Xuất File Excel Kèm Link</span>
                </button>
              </div>

              {/* Students Table */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto max-h-96">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100/90 text-slate-700 font-extrabold uppercase text-[11px] sticky top-0 z-10 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2.5 w-10">STT</th>
                        <th className="px-3 py-2.5">Học Sinh</th>
                        <th className="px-3 py-2.5">Mã HS</th>
                        <th className="px-3 py-2.5">Mật Khẩu Được Cấp</th>
                        <th className="px-3 py-2.5 text-right">Thao Tác Chia Sẻ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {filteredStudentsWithLinks.map((item, idx) => {
                        const isRevealed = showPasswordMap[item.student.id];
                        const pwd = item.account?.password || '123456';
                        const isOfficer = item.account?.role === 'CANBOLOP';

                        const singleZaloMsg = `Chào em ${item.student.fullName}, đây là link Sổ Thi Đua của em:
🔗 Link cá nhân: ${item.shareLink}
🔑 Mật khẩu của em: ${pwd}
(Mở link và nhập mật khẩu trên để xem hồ sơ và điểm thi đua của mình).`;

                        return (
                          <tr key={item.student.id} className="hover:bg-blue-50/40 transition-colors">
                            <td className="px-3 py-2.5 text-slate-500 font-bold">{idx + 1}</td>
                            <td className="px-3 py-2.5">
                              <div className="font-extrabold text-slate-900 flex items-center gap-1.5">
                                <span>{item.student.fullName}</span>
                                {isOfficer && (
                                  <span className="px-1.5 py-0.2 rounded-md bg-blue-100 text-blue-700 text-[10px] font-bold">
                                    {item.account?.officerRole || 'Cán bộ'}
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-slate-500 font-medium">
                                {item.student.group} {item.student.phoneNumber ? `• SĐT: ${item.student.phoneNumber}` : ''}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 font-mono text-slate-700 font-bold">
                              {item.student.studentCode}
                            </td>
                            <td className="px-3 py-2.5">
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono font-extrabold text-slate-900 bg-slate-100 px-2 py-0.5 rounded-lg border border-slate-200 text-xs">
                                  {isRevealed ? pwd : '••••••'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => togglePassword(item.student.id)}
                                  className="p-1 text-slate-400 hover:text-slate-600 rounded-md"
                                  title={isRevealed ? 'Ẩn' : 'Hiện'}
                                >
                                  {isRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(pwd, `pwd-${item.student.id}`)}
                                  className="p-1 text-slate-400 hover:text-blue-600 rounded-md"
                                  title="Sao chép mật khẩu"
                                >
                                  {copiedKey === `pwd-${item.student.id}` ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  onClick={() => handleCopy(item.shareLink, `link-${item.student.id}`)}
                                  className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-xs flex items-center gap-1 transition-all border border-blue-200"
                                  title="Sao chép link đăng nhập riêng cho học sinh này"
                                >
                                  {copiedKey === `link-${item.student.id}` ? (
                                    <>
                                      <Check className="w-3 h-3 text-emerald-600" />
                                      <span>Đã Chép</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="w-3 h-3" />
                                      <span>Chép Link Riêng</span>
                                    </>
                                  )}
                                </button>

                                <button
                                  onClick={() => handleCopy(singleZaloMsg, `zalo-${item.student.id}`)}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs transition-all"
                                  title="Sao chép tin nhắn Zalo gửi riêng cho học sinh"
                                >
                                  {copiedKey === `zalo-${item.student.id}` ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <MessageSquare className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              </div>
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

          {/* TAB 3: MANUAL SYNC CODE */}
          {activeTab === 'manual' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Nhập Mã Đồng Bộ Từ Thiết Bị Khác
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Nếu bạn vừa cập nhật học sinh trên máy tính khác hoặc GVCN gửi mã chuỗi đồng bộ dữ liệu, dán mã vào ô bên dưới và nhấn <strong>Cập Nhật Ngay</strong>:
                </p>

                <textarea
                  rows={4}
                  value={manualCodeInput}
                  onChange={(e) => setManualCodeInput(e.target.value)}
                  placeholder="Dán chuỗi mã đồng bộ (Base64 / JSON) vào đây..."
                  className="w-full p-3 bg-white border border-slate-300 rounded-xl text-xs font-mono text-slate-800 focus:ring-2 focus:ring-blue-500"
                />

                <div className="flex justify-end">
                  <button
                    onClick={handleImportManualCode}
                    className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs transition-all shadow-md shadow-blue-500/20 flex items-center gap-1.5"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Cập Nhật Ngay</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <span className="text-[11px] text-slate-500 font-medium hidden sm:inline">
            Quản Lý Lớp Học Số • THPT Quốc Thái
          </span>
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold transition-all ml-auto"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
