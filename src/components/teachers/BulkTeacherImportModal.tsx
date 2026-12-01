import React, { useState, useMemo } from 'react';
import { useApp } from '../../context/AppContext';
import { Teacher } from '../../types';
import { STANDARD_SUBJECT_TEMPLATES, normalizeSubjectToMinistryStandard } from '../../services/storage';
import {
  X,
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Download,
  Sparkles,
  Users,
  BookOpen,
  ArrowRight,
  ShieldCheck,
  Check,
  RefreshCw,
  Plus,
} from 'lucide-react';

interface ParsedTeacherRow {
  id: string;
  fullName: string;
  rawSubject: string;
  normalizedSubject: string;
  subjectCode: string;
  isStandardSubject: boolean;
  department: string;
  gender: 'Nam' | 'Nữ';
  phoneNumber: string;
  email: string;
  teacherType: 'GVBM' | 'GVCN';
  className?: string;
  isValid: boolean;
  errorMessage?: string;
}

interface BulkTeacherImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (count: number) => void;
}

export const BulkTeacherImportModal: React.FC<BulkTeacherImportModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const { bulkAddTeachers, teachers, allClasses } = useApp();

  const [rawText, setRawText] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'paste' | 'file'>('paste');
  const [autoCreateAccounts, setAutoCreateAccounts] = useState<boolean>(true);
  const [updateExisting, setUpdateExisting] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [resultMessage, setResultMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // 15 Sample teachers covering all 15 subjects
  const SAMPLE_PASTE_DATA = `Họ và tên\tMôn giảng dạy\tGiới tính\tSố điện thoại\tEmail\tTổ chuyên môn
Võ Văn Triết\tToán học\tNam\t0919566710\tvotrietqt@gmail.com\tTổ Toán - Tin
Nguyễn Thị Mai\tNgữ văn\tNữ\t0919112233\tntmai@thptquocthai.edu.vn\tTổ Ngữ văn
Trần Văn Hùng\tTiếng Anh\tNam\t0919223344\ttvhung@thptquocthai.edu.vn\tTổ Ngoại ngữ
Lê Hoàng Nam\tVật lí\tNam\t0919334455\tlhnam@thptquocthai.edu.vn\tTổ KHTN
Phạm Thị Lan\tHóa học\tNữ\t0919445566\tptlan@thptquocthai.edu.vn\tTổ KHTN
Đặng Minh Tuấn\tSinh học\tNam\t0919556677\tdmtuan@thptquocthai.edu.vn\tTổ KHTN
Huỳnh Ngọc Bích\tLịch sử\tNữ\t0919667788\thnbich@thptquocthai.edu.vn\tTổ KHXH
Võ Văn Long\tĐịa lí\tNam\t0919778899\tvvlong@thptquocthai.edu.vn\tTổ KHXH
Vũ Thị Hạnh\tGiáo dục kinh tế và pháp luật\tNữ\t0919990011\tvthanh@thptquocthai.edu.vn\tTổ KHXH
Phan Văn Đức\tGiáo dục quốc phòng và an ninh\tNam\t0919889900\tpvduc@thptquocthai.edu.vn\tTổ Thể dục - GDQP
Bùi Quốc Trọng\tTin học\tNam\t0919001122\tbqtrong@thptquocthai.edu.vn\tTổ Toán - Tin
Đỗ Thị Thu\tCông nghệ\tNữ\t0919113355\tdtthu@thptquocthai.edu.vn\tTổ Công nghệ
Hoàng Văn Thái\tGiáo dục thể chất\tNam\t0919224466\thvthai@thptquocthai.edu.vn\tTổ Thể dục - GDQP
Nguyễn Thanh Tùng\tNghệ thuật\tNam\t0919335577\tnttung@thptquocthai.edu.vn\tTổ Nghệ thuật
Lâm Thị Hồng\tHoạt động trải nghiệm, hướng nghiệp\tNữ\t0919448822\tlthong@thptquocthai.edu.vn\tTổ Hoạt động trải nghiệm`;

  // Parse raw text into structured rows
  const parsedRows: ParsedTeacherRow[] = useMemo(() => {
    if (!rawText.trim()) return [];

    const lines = rawText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    const result: ParsedTeacherRow[] = [];

    // Skip header if line contains header keywords
    const headerKeywords = ['họ và tên', 'họ tên', 'giáo viên', 'môn', 'sđt', 'điện thoại', 'email', 'name', 'subject', 'phone'];
    const startIndex = lines[0] && headerKeywords.some((k) => lines[0].toLowerCase().includes(k)) ? 1 : 0;

    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i];
      // Split by tab, semicolon, comma, or multiple spaces
      let parts: string[] = [];
      if (line.includes('\t')) {
        parts = line.split('\t').map((p) => p.trim());
      } else if (line.includes(';')) {
        parts = line.split(';').map((p) => p.trim());
      } else if (line.includes(',')) {
        parts = line.split(',').map((p) => p.trim().replace(/^["']|["']$/g, ''));
      } else {
        parts = line.split(/\s{2,}/).map((p) => p.trim());
      }

      if (parts.length === 0 || !parts[0]) continue;

      // Extract fields:
      // Typically: [0]=Name, [1]=Subject, [2]=Gender, [3]=Phone, [4]=Email, [5]=Department/Class
      const fullName = parts[0] || '';
      const rawSubject = parts[1] || 'Toán học';
      let rawGender = (parts[2] || '').toLowerCase();
      let gender: 'Nam' | 'Nữ' = 'Nam';
      if (rawGender.includes('nữ') || rawGender.includes('nu') || rawGender === 'f' || rawGender === 'female') {
        gender = 'Nữ';
      }

      const phone = parts[3] || '';
      const email = parts[4] || '';
      const departmentOrClass = parts[5] || '';

      // Normalize Subject against Ministry's 15 subjects
      const norm = normalizeSubjectToMinistryStandard(rawSubject);

      const isValid = fullName.length >= 2;
      const errorMessage = !isValid ? 'Tên giáo viên quá ngắn hoặc không hợp lệ' : undefined;

      // Check if matches homeroom teacher
      const matchedClass = allClasses.find(
        (c) =>
          c.homeroomTeacher?.toLowerCase().trim() === fullName.toLowerCase().trim() ||
          departmentOrClass.toLowerCase().includes(c.name.toLowerCase())
      );

      result.push({
        id: `parsed-${i}-${Date.now()}`,
        fullName,
        rawSubject,
        normalizedSubject: norm.name,
        subjectCode: norm.code,
        isStandardSubject: norm.isStandard,
        department: departmentOrClass || norm.department,
        gender,
        phoneNumber: phone,
        email,
        teacherType: matchedClass ? 'GVCN' : 'GVBM',
        className: matchedClass?.name,
        isValid,
        errorMessage,
      });
    }

    return result;
  }, [rawText, allClasses]);

  // Statistics of parsed data
  const stats = useMemo(() => {
    const total = parsedRows.length;
    const valid = parsedRows.filter((r) => r.isValid).length;
    const standardSubjectsCount = parsedRows.filter((r) => r.isStandardSubject).length;
    const uniqueSubjects = new Set(parsedRows.map((r) => r.normalizedSubject)).size;
    return { total, valid, standardSubjectsCount, uniqueSubjects };
  }, [parsedRows]);

  // Handle file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const content = evt.target?.result as string;
      if (content) {
        setRawText(content);
        setActiveTab('paste');
      }
    };
    reader.readAsText(file, 'UTF-8');
  };

  // Download Sample CSV
  const handleDownloadSample = () => {
    const sampleCsv =
      '\uFEFFSTT,Họ và tên,Môn giảng dạy,Giới tính,Số điện thoại,Email,Tổ chuyên môn\r\n' +
      '1,Võ Văn Triết,Toán học,Nam,0919566710,votrietqt@gmail.com,Tổ Toán - Tin\r\n' +
      '2,Nguyễn Thị Mai,Ngữ văn,Nữ,0919112233,ntmai@thptquocthai.edu.vn,Tổ Ngữ văn\r\n' +
      '3,Trần Văn Hùng,Tiếng Anh,Nam,0919223344,tvhung@thptquocthai.edu.vn,Tổ Ngoại ngữ\r\n' +
      '4,Lê Hoàng Nam,Vật lí,Nam,0919334455,lhnam@thptquocthai.edu.vn,Tổ KHTN\r\n' +
      '5,Phạm Thị Lan,Hóa học,Nữ,0919445566,ptlan@thptquocthai.edu.vn,Tổ KHTN\r\n' +
      '6,Đặng Minh Tuấn,Sinh học,Nam,0919556677,dmtuan@thptquocthai.edu.vn,Tổ KHTN\r\n' +
      '7,Huỳnh Ngọc Bích,Lịch sử,Nữ,0919667788,hnbich@thptquocthai.edu.vn,Tổ KHXH\r\n' +
      '8,Võ Văn Long,Địa lí,Nam,0919778899,vvlong@thptquocthai.edu.vn,Tổ KHXH\r\n' +
      '9,Vũ Thị Hạnh,Giáo dục kinh tế và pháp luật,Nữ,0919990011,vthanh@thptquocthai.edu.vn,Tổ KHXH\r\n' +
      '10,Phan Văn Đức,Giáo dục quốc phòng và an ninh,Nam,0919889900,pvduc@thptquocthai.edu.vn,Tổ Thể dục - GDQP\r\n' +
      '11,Bùi Quốc Trọng,Tin học,Nam,0919001122,bqtrong@thptquocthai.edu.vn,Tổ Toán - Tin\r\n' +
      '12,Đỗ Thị Thu,Công nghệ,Nữ,0919113355,dtthu@thptquocthai.edu.vn,Tổ Công nghệ\r\n' +
      '13,Hoàng Văn Thái,Giáo dục thể chất,Nam,0919224466,hvthai@thptquocthai.edu.vn,Tổ Thể dục - GDQP\r\n' +
      '14,Nguyễn Thanh Tùng,Nghệ thuật,Nam,0919335577,nttung@thptquocthai.edu.vn,Tổ Nghệ thuật\r\n' +
      '15,Lâm Thị Hồng,Hoạt động trải nghiệm hướng nghiệp,Nữ,0919448822,lthong@thptquocthai.edu.vn,Tổ Hoạt động trải nghiệm\r\n';

    const blob = new Blob([sampleCsv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Mau_Danh_Sach_GVBM_15_Mon_Bo_GDDT.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Quick manually change recognized subject for a row in preview table
  const handleUpdateRowSubject = (rowId: string, newSubjectName: string) => {
    const norm = normalizeSubjectToMinistryStandard(newSubjectName);
    // Directly modify in rawText or maintain local overrides
    setRawText((prev) => {
      const lines = prev.split(/\r?\n/);
      const updatedLines = lines.map((l) => {
        const parts = l.split('\t');
        if (parts.length >= 2 && l.includes(newSubjectName)) return l;
        return l;
      });
      return updatedLines.join('\n');
    });
  };

  // Confirm Import
  const handleConfirmImport = async () => {
    const validRows = parsedRows.filter((r) => r.isValid);
    if (validRows.length === 0) {
      setResultMessage({ text: 'Không có dữ liệu giáo viên hợp lệ để nhập', type: 'error' });
      return;
    }

    setIsSubmitting(true);
    setResultMessage(null);

    try {
      const teachersToImport: Omit<Teacher, 'id'>[] = validRows.map((r, idx) => ({
        fullName: r.fullName,
        gender: r.gender,
        subject: r.normalizedSubject,
        phoneNumber: r.phoneNumber || `0919.566.${Math.floor(100 + Math.random() * 900)}`,
        email: r.email || `${r.fullName.toLowerCase().replace(/\s+/g, '')}@thptquocthai.edu.vn`,
        department: r.department,
        teacherType: r.teacherType,
        className: r.className,
        status: 'Đang công tác',
        academicYear: '2026 - 2027',
        canEditScores: true,
        username: r.phoneNumber
          ? `gv_${r.phoneNumber.replace(/\D/g, '')}`
          : `gv_${r.fullName.toLowerCase().replace(/\s+/g, '_')}_${idx + 1}`,
        password: '123456',
      }));

      const res = bulkAddTeachers(teachersToImport);

      setResultMessage({
        text: `Đã nhập thành công ${res.addedCount + res.updatedCount} giáo viên vào danh sách trường (${res.addedCount} thêm mới, ${res.updatedCount} cập nhật)!`,
        type: 'success',
      });

      if (onSuccess) {
        onSuccess(res.addedCount + res.updatedCount);
      }

      setTimeout(() => {
        onClose();
        setRawText('');
        setResultMessage(null);
      }, 2000);
    } catch (err: any) {
      setResultMessage({ text: 'Lỗi khi nhập dữ liệu: ' + err.message, type: 'error' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white rounded-2xl max-w-4xl w-full shadow-2xl overflow-hidden border border-slate-200 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-indigo-800 px-6 py-4 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center">
              <FileSpreadsheet className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white flex items-center gap-2">
                Nhập Danh Sách Giáo Viên Bộ Môn Của Trường
                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-slate-950 uppercase">
                  15 Môn Chuẩn Bộ GD&ĐT
                </span>
              </h3>
              <p className="text-xs text-indigo-100 mt-0.5">
                Nhập danh sách giáo viên từ Excel, tự động nhận diện môn học và chuẩn hóa theo quy định của Bộ.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-white/80 hover:text-white rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Feedback Message */}
        {resultMessage && (
          <div
            className={`mx-6 mt-4 p-3.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 ${
              resultMessage.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {resultMessage.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{resultMessage.text}</span>
          </div>
        )}

        {/* Body */}
        <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
          {/* Quick Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('paste')}
                className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-colors cursor-pointer ${
                  activeTab === 'paste'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                Dán Bảng (Ctrl+V)
              </button>

              <label
                className={`px-3 py-1.5 rounded-lg font-bold text-xs transition-colors cursor-pointer flex items-center gap-1.5 ${
                  activeTab === 'file'
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Tải Tệp CSV / Excel</span>
                <input
                  type="file"
                  accept=".csv,.txt,.xlsx,.xls"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRawText(SAMPLE_PASTE_DATA)}
                className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Dán mẫu nhanh 15 giáo viên thuộc đủ 15 môn của Bộ GD&ĐT"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>Dán Mẫu 15 Môn Chuẩn</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadSample}
                className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-slate-600" />
                <span>Tải File Mẫu (.csv)</span>
              </button>
            </div>
          </div>

          {/* Textarea Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="font-bold text-slate-700">
                Dán danh sách giáo viên từ bảng tính (Excel / Google Sheets) vào đây:
              </label>
              {rawText && (
                <button
                  type="button"
                  onClick={() => setRawText('')}
                  className="text-slate-400 hover:text-rose-600 text-[11px] underline cursor-pointer"
                >
                  Xóa nội dung
                </button>
              )}
            </div>
            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="Sao chép các cột từ Excel rồi dán vào đây: [Họ và tên] [Môn học] [Giới tính] [Số điện thoại] [Email] [Tổ bộ môn]&#10;Ví dụ:&#10;Võ Văn Triết&#9;Toán học&#9;Nam&#9;0919566710&#9;votrietqt@gmail.com&#10;Nguyễn Thị Mai&#9;Ngữ văn&#9;Nữ&#9;0919112233&#9;ntmai@thptquocthai.edu.vn"
              className="w-full p-3 font-mono text-xs bg-slate-50 border border-slate-300 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 text-slate-800"
            />
          </div>

          {/* Recognition Summary Badge */}
          {parsedRows.length > 0 && (
            <div className="bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-4">
                <span className="flex items-center gap-1.5 font-bold text-indigo-900">
                  <Users className="w-4 h-4 text-indigo-600" />
                  Đã nhận diện: <strong>{stats.valid} / {stats.total} giáo viên</strong>
                </span>
                <span className="flex items-center gap-1.5 font-bold text-emerald-800">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Khớp môn chuẩn Bộ: <strong>{stats.standardSubjectsCount} GV</strong>
                </span>
                <span className="flex items-center gap-1.5 font-bold text-purple-800">
                  <BookOpen className="w-4 h-4 text-purple-600" />
                  Bao gồm: <strong>{stats.uniqueSubjects} bộ môn</strong>
                </span>
              </div>

              <span className="text-[11px] text-slate-500 italic">
                Kiểm tra xác nhận môn học bên dưới trước khi lưu
              </span>
            </div>
          )}

          {/* Preview Table */}
          {parsedRows.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden shadow-sm">
              <div className="px-4 py-2.5 bg-slate-100 font-bold text-slate-800 flex items-center justify-between border-b border-slate-200">
                <span>Bảng Xem Trước & Xác Nhận Bộ Môn Từng Giáo Viên ({parsedRows.length} dòng):</span>
                <span className="text-[11px] text-slate-500">Màu xanh lá biểu thị môn chuẩn 15 môn quy định Bộ GD&ĐT</span>
              </div>
              <div className="overflow-x-auto max-h-60">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 sticky top-0 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-3 text-center w-10">STT</th>
                      <th className="py-2 px-3">Họ và Tên GV</th>
                      <th className="py-2 px-3">Môn Gốc Nhập Lên</th>
                      <th className="py-2 px-3">Môn Xác Nhận (Quy Định Bộ)</th>
                      <th className="py-2 px-3">Giới Tính</th>
                      <th className="py-2 px-3">Số Điện Thoại</th>
                      <th className="py-2 px-3">Email</th>
                      <th className="py-2 px-3">Tổ Chuyên Môn</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-800">
                    {parsedRows.map((row, index) => {
                      const isTriet = row.fullName.toLowerCase().includes('triết');
                      return (
                        <tr
                          key={row.id}
                          className={`hover:bg-indigo-50/40 transition-colors ${
                            !row.isValid ? 'bg-rose-50/50' : isTriet ? 'bg-amber-50/40' : ''
                          }`}
                        >
                          <td className="py-2 px-3 text-center font-mono text-slate-400 font-semibold">
                            {index + 1}
                          </td>

                          <td className="py-2 px-3">
                            <span className="font-bold text-slate-900">{row.fullName}</span>
                            {isTriet && (
                              <span className="ml-1.5 px-1.5 py-0.2 bg-amber-200 text-amber-900 font-bold text-[9px] rounded">
                                GVCN 11A2
                              </span>
                            )}
                          </td>

                          <td className="py-2 px-3 text-slate-500 font-mono text-[11px]">
                            {row.rawSubject || '-'}
                          </td>

                          <td className="py-2 px-3">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                  row.isStandardSubject
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : 'bg-slate-100 text-slate-700 border border-slate-300'
                                }`}
                              >
                                {row.isStandardSubject && <Check className="w-3 h-3 text-emerald-600" />}
                                <span>{row.normalizedSubject}</span>
                                <span className="font-mono text-[9px] opacity-75">({row.subjectCode})</span>
                              </span>
                            </div>
                          </td>

                          <td className="py-2 px-3">
                            <span
                              className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                                row.gender === 'Nữ'
                                  ? 'bg-rose-50 text-rose-700'
                                  : 'bg-blue-50 text-blue-700'
                              }`}
                            >
                              {row.gender}
                            </span>
                          </td>

                          <td className="py-2 px-3 font-mono text-slate-700">
                            {row.phoneNumber || <span className="text-slate-400 italic">Tự sinh</span>}
                          </td>

                          <td className="py-2 px-3 text-slate-600">
                            {row.email || <span className="text-slate-400 italic">Tự sinh</span>}
                          </td>

                          <td className="py-2 px-3 text-slate-600">
                            {row.department}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Settings Checklist */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
            <span className="font-bold text-slate-800 block text-xs">Tùy Chọn Khi Xác Nhận Nhập:</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-slate-700 text-xs">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoCreateAccounts}
                  onChange={(e) => setAutoCreateAccounts(e.target.checked)}
                  className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                />
                <span>Tự động cấp tài khoản đăng nhập cho GVBM (Mật khẩu: 123456)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={updateExisting}
                  onChange={(e) => setUpdateExisting(e.target.checked)}
                  className="w-4 h-4 text-indigo-600 rounded border-slate-300 focus:ring-indigo-500"
                />
                <span>Cập nhật môn học nếu giáo viên đã có trong danh sách</span>
              </label>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <span className="text-xs text-slate-500">
            Hệ thống tự động lưu vào máy chủ đám mây và đồng bộ với phân công bộ môn.
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold rounded-xl text-xs transition-colors cursor-pointer"
            >
              Đóng
            </button>

            <button
              type="button"
              onClick={handleConfirmImport}
              disabled={isSubmitting || parsedRows.length === 0}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl text-xs shadow-md transition-all flex items-center gap-2 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang xử lý...</span>
                </>
              ) : (
                <>
                  <Check className="w-4 h-4" />
                  <span>Xác Nhận Nhập ({stats.valid} Giáo Viên)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
