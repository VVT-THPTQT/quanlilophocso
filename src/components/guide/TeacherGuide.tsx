import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import {
  BookOpen,
  Users,
  ClipboardCheck,
  Trophy,
  AlertTriangle,
  Star,
  Bell,
  CheckSquare,
  FileSpreadsheet,
  Printer,
  ChevronRight,
  Sparkles,
  HelpCircle,
  Clock,
  Search,
  CheckCircle2,
  Bookmark,
  Layers,
  ArrowRight,
  ShieldCheck,
  PhoneCall,
  Download,
  Calendar,
  Compass,
} from 'lucide-react';

interface TeacherGuideProps {
  onNavigateTab?: (tab: string) => void;
  onOpenAddScore?: () => void;
  onOpenAddViolation?: () => void;
  onOpenAddAchievement?: () => void;
}

export const TeacherGuide: React.FC<TeacherGuideProps> = ({
  onNavigateTab,
  onOpenAddScore,
  onOpenAddViolation,
  onOpenAddAchievement,
}) => {
  const { classInfo, students } = useApp();
  const [activeGuideSection, setActiveGuideSection] = useState<'routine' | 'modules' | 'scores' | 'faq'>('routine');
  const [activeModuleTab, setActiveModuleTab] = useState<string>('students');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedFaq, setExpandedFaq] = useState<number | null>(null);
  const [isDownloadingWord, setIsDownloadingWord] = useState(false);

  // Download official Emulation Scoring Rules Word document
  const handleDownloadWordDoc = async () => {
    setIsDownloadingWord(true);
    try {
      const { WordExportService } = await import('../../services/wordExportService');
      await WordExportService.downloadEmulationRulesWordFile();
    } catch (err) {
      console.error('Lỗi khi tải file Word:', err);
    } finally {
      setIsDownloadingWord(false);
    }
  };

  // Print Guide functionality
  const handlePrintGuide = () => {
    window.print();
  };

  const routineSteps = [
    {
      time: '07:00 - Đầu Ngày',
      period: 'Buổi Sáng',
      badge: 'Bắt Buộc',
      badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      title: 'Điểm Danh Chuyên Cần & Ghi Nhận Hiện Diện',
      desc: 'Mở phân hệ Điểm Danh, đánh dấu trạng thái 40 học sinh (Có mặt, Đi trễ, Vắng có phép/không phép).',
      actionTitle: 'Mở Điểm Danh',
      actionTab: 'attendance',
      keyTips: [
        'Hệ thống tự động trừ điểm thi đua tương ứng (Trễ -5đ, Vắng không phép -15đ).',
        'Phụ huynh có thể kiểm tra tức thì trạng thái điểm danh trong Sổ Liên Lạc.',
      ],
    },
    {
      time: '07:30 - 16:30',
      period: 'Trong Ngày',
      badge: 'Thường Nhật',
      badgeColor: 'bg-blue-100 text-blue-800 border-blue-300',
      title: 'Theo Dõi Nề Nếp, Khen Thưởng & Xử Lý Vi Phạm',
      desc: 'Ghi nhận điểm thi đua phát biểu, kiểm tra tốt (+10đ đến +30đ) hoặc xử lý vi phạm nề nếp (-5đ đến -20đ).',
      actionTitle: 'Ghi Điểm Thi Đua',
      actionTab: 'competition',
      keyTips: [
        'Sử dụng nút bấm nhanh "+ Vi Phạm" hoặc "+ Khen Thưởng" ngay trên Header / Dashboard.',
        'Chọn mẫu vi phạm có sẵn (Quên thẻ, mất trật tự, dùng ĐT...) để tiết kiệm thời gian.',
      ],
    },
    {
      time: '16:30 - 17:30',
      period: 'Cuối Ngày',
      badge: 'Quan Trọng',
      badgeColor: 'bg-amber-100 text-amber-800 border-amber-300',
      title: 'Đăng Thông Báo & Giao Nhiệm Vụ Cho Học Sinh / Tổ',
      desc: 'Nhắc nhở lịch kiểm tra, giao bài tập nhóm, phân công trực nhật tuần tới theo từng Tổ.',
      actionTitle: 'Đăng Thông Báo',
      actionTab: 'notifications',
      keyTips: [
        'Đặt hạn chót (Deadline) để học sinh nắm rõ và theo dõi tỷ lệ hoàn thành qua thanh tiến độ.',
        'Chọn đúng đối tượng nhận tin: "Toàn bộ lớp", "Chỉ học sinh" hoặc "Chỉ phụ huynh".',
      ],
    },
    {
      time: 'Thứ Bảy / Cuối Tuần',
      period: 'Tổng Kết',
      badge: 'Sinh Hoạt Lớp',
      badgeColor: 'bg-purple-100 text-purple-800 border-purple-300',
      title: 'Xếp Hạng Thi Đua 4 Tổ & Vinh Danh Cá Nhân',
      desc: 'Công bố Bảng Vàng danh dự tuần, tuyên dương Top 5 học sinh xuất sắc và nhắc nhở học sinh vi phạm.',
      actionTitle: 'Xem Xếp Hạng Tổ',
      actionTab: 'competition',
      keyTips: [
        'Hệ thống tự động tính điểm trung bình 4 Tổ dựa trên tổng điểm của các thành viên.',
        'Khen thưởng các bạn tiến bộ để tạo động lực thi đua lành mạnh.',
      ],
    },
    {
      time: 'Cuối Tháng / Học Kỳ',
      period: 'Hành Chính',
      badge: 'Báo Cáo BGH',
      badgeColor: 'bg-rose-100 text-rose-800 border-rose-300',
      title: 'Xuất Báo Cáo Thi Đua, In Ấn Nộp Ban Giám Hiệu',
      desc: 'Kết xuất dữ liệu Excel bảng thi đua, sổ điểm danh và phiếu in báo cáo PDF chuẩn mẫu GD&ĐT.',
      actionTitle: 'Trung Tâm Báo Cáo',
      actionTab: 'reports',
      keyTips: [
        'Phiếu in PDF tự động tích hợp Quốc hiệu, tiêu ngữ và tên GVCN Võ Văn Triết.',
        'File Excel tải về có thể lưu trữ offline hoặc gửi qua Zalo cho ban lãnh đạo nhà trường.',
      ],
    },
  ];

  const guideModules = [
    {
      id: 'students',
      label: 'Hồ Sơ & Sĩ Số Học Sinh',
      icon: Users,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
      summary: 'Quản lý toàn bộ 40 học sinh lớp 11A2, chia theo 4 Tổ thi đua, danh bạ phụ huynh chi tiết.',
      steps: [
        {
          title: 'Bước 1: Tra cứu & Tìm kiếm học sinh',
          desc: 'Sử dụng thanh tìm kiếm theo Tên, Mã định danh (HS11A2xx) hoặc lọc theo từng Tổ (Tổ 1, Tổ 2, Tổ 3, Tổ 4).',
        },
        {
          title: 'Bước 2: Xem chi tiết Hồ sơ & Danh bạ phụ huynh',
          desc: 'Click vào thẻ học sinh để xem ngày sinh, địa chỉ, số điện thoại của Bố/Mẹ và toàn bộ lịch sử điểm thi đua.',
        },
        {
          title: 'Bước 3: Thêm học sinh mới hoặc chỉnh sửa thông tin',
          desc: 'Nhấn nút "+ Thêm học sinh mới" để nhập thông tin hoặc nhấn icon Sửa để cập nhật số điện thoại khi phụ huynh thay đổi.',
        },
      ],
    },
    {
      id: 'attendance',
      label: 'Điểm Danh Nhanh 1 Chạm',
      icon: ClipboardCheck,
      color: 'text-emerald-600',
      bgColor: 'bg-emerald-100',
      summary: 'Ghi nhận hiện diện chuyên cần mỗi ngày chỉ với vài cú click, tự động trừ điểm thi đua.',
      steps: [
        {
          title: 'Bước 1: Chọn ngày điểm danh',
          desc: 'Mặc định hiển thị ngày hôm nay. GVCN có thể chọn ngày trong quá khứ để xem lại hoặc chỉnh sửa.',
        },
        {
          title: 'Bước 2: Đánh dấu trạng thái chuyên cần',
          desc: 'Mặc định tất cả học sinh được đánh dấu "Có mặt". Chỉ cần click vào những học sinh Vắng có phép (P), Vắng không phép (K) hoặc Đi trễ (T).',
        },
        {
          title: 'Bước 3: Nhập số phút trễ / Lý do vắng',
          desc: 'Nếu học sinh đi trễ, nhập số phút trễ (VD: 15 phút) và lý do để lưu vào sổ theo dõi.',
        },
      ],
    },
    {
      id: 'competition',
      label: 'Hệ Thống Thi Đua & Xếp Hạng',
      icon: Trophy,
      color: 'text-amber-600',
      bgColor: 'bg-amber-100',
      summary: 'Hệ sinh thái thi đua tự động tính điểm theo tuần, tháng và xếp hạng 4 Tổ cạnh tranh sôi nổi.',
      steps: [
        {
          title: 'Bước 1: Hiểu cơ chế tính điểm',
          desc: 'Mỗi học sinh bắt đầu với 100 điểm thi đua chuẩn. Điểm cộng sẽ tăng thêm và vi phạm sẽ bị trừ trực tiếp.',
        },
        {
          title: 'Bước 2: Chấm điểm nhanh cho cá nhân / tổ',
          desc: 'Sử dụng nút "Ghi Điểm Thi Đua" để cộng điểm học tập, phát biểu, làm việc tốt cho học sinh hoặc cả tổ.',
        },
        {
          title: 'Bước 3: Xem Bảng Vàng & Bảng Xếp Hạng 4 Tổ',
          desc: 'Theo dõi sự thay đổi thứ hạng thời gian thực giữa 4 Tổ và vinh danh học sinh dẫn đầu lớp.',
        },
      ],
    },
    {
      id: 'violations',
      label: 'Ghi Nhận Vi Phạm & Nề Nếp',
      icon: AlertTriangle,
      color: 'text-rose-600',
      bgColor: 'bg-rose-100',
      summary: 'Ghi nhận lỗi kỷ luật minh bạch, có định lượng điểm trừ và tự động gửi thông báo tới phụ huynh.',
      steps: [
        {
          title: 'Bước 1: Mở popup Ghi Nhận Vi Phạm',
          desc: 'Nhấn nút "+ Vi Phạm" màu đỏ trên thanh thao tác nhanh hoặc trang Vi Phạm.',
        },
        {
          title: 'Bước 2: Chọn học sinh và lỗi vi phạm',
          desc: 'Chọn học sinh trong danh sách. Bạn có thể bấm chọn nhanh các lỗi phổ biến (Đi trễ, Quên phù hiệu, Sử dụng ĐT...) để tự điền số điểm trừ.',
        },
        {
          title: 'Bước 3: Chọn hình thức xử lý & Thông báo phụ huynh',
          desc: 'Chọn hình thức (Nhắc nhở, Viết bản kiểm điểm, Mời phụ huynh...) và tích chọn "Gửi thông báo tới Sổ liên lạc" nếu cần.',
        },
      ],
    },
    {
      id: 'achievements',
      label: 'Tuyên Dương & Khen Thưởng',
      icon: Star,
      color: 'text-amber-600',
      bgColor: 'bg-amber-100',
      summary: 'Khen thưởng thành tích học tập, phong trào Đoàn - Đội, việc tốt để khích lệ tinh thần học sinh.',
      steps: [
        {
          title: 'Bước 1: Mở popup Khen Thưởng',
          desc: 'Nhấn nút "+ Khen Thưởng" màu vàng kim trên giao diện chính.',
        },
        {
          title: 'Bước 2: Chọn học sinh và hạng mục thành tích',
          desc: 'Chọn loại hình: Điểm 10 kiểm tra (+10đ), Giải HSG (+30đ), Hoạt động Văn nghệ/Thể thao (+20đ)...',
        },
        {
          title: 'Bước 3: Lưu và vinh danh trên Bảng Tin',
          desc: 'Sau khi lưu, thành tích sẽ xuất hiện trên Dashboard và trong hồ sơ cá nhân của học sinh.',
        },
      ],
    },
    {
      id: 'officer',
      label: 'Cán Bộ Lớp & Báo Cáo',
      icon: ShieldCheck,
      color: 'text-blue-600',
      bgColor: 'bg-blue-100',
      summary: 'Phân quyền cho Ban Cán sự (Lớp trưởng, Bí thư, Tổ trưởng) và Đội Cờ đỏ/Sao đỏ gửi báo cáo nề nếp chờ GVCN duyệt.',
      steps: [
        {
          title: 'Bước 1: Cán bộ lớp đăng nhập hoặc bấm "Cán Bộ Báo Cáo"',
          desc: 'Cán bộ lớp (Lớp trưởng, Tổ trưởng 1-4, Sao đỏ) đăng nhập tài khoản Cán bộ lớp hoặc GVCN/Cán bộ bấm "+ Cán Bộ Báo Cáo" trên thanh công cụ.',
        },
        {
          title: 'Bước 2: Nhập vi phạm hoặc đề xuất khen thưởng',
          desc: 'Chọn tên học sinh, loại sự vụ (lỗi nề nếp hoặc thành tích tốt), số điểm đề xuất và bấm "Gửi Báo Cáo Cho GVCN Duyệt". Trạng thái ban đầu luôn là "Chờ GVCN duyệt".',
        },
        {
          title: 'Bước 3: GVCN kiểm tra và 1-click Phê duyệt',
          desc: 'Trên Dashboard GVCN và thanh Header sẽ hiện thông báo số lượng báo cáo chờ duyệt. GVCN bấm "Duyệt & Trừ/Cộng điểm" để hệ thống tự động cập nhật vào Bảng Thi Đua của học sinh và Tổ.',
        },
      ],
    },
    {
      id: 'notifications',
      label: 'Thông Báo & Giao Việc',
      icon: Bell,
      color: 'text-purple-600',
      bgColor: 'bg-purple-100',
      summary: 'Kênh truyền đạt chỉ đạo từ GVCN tới học sinh & phụ huynh một cách chính xác, nhanh chóng.',
      steps: [
        {
          title: 'Bước 1: Tạo thông báo mới',
          desc: 'Đặt tiêu đề, chọn mức độ ưu tiên (Bình thường / Quan trọng / Khẩn cấp) và chọn đối tượng nhận tin.',
        },
        {
          title: 'Bước 2: Giao nhiệm vụ kèm Deadline',
          desc: 'Chuyển sang tab "Giao nhiệm vụ", tạo việc cần làm (VD: Trực nhật tuần 25, chuẩn bị slide) và gán cho từng Tổ.',
        },
        {
          title: 'Bước 3: Theo dõi tỷ lệ hoàn thành',
          desc: 'GVCN và Lớp trưởng có thể tích chọn hoàn thành cho từng học sinh, thanh % tiến độ sẽ tự động tăng.',
        },
      ],
    },
  ];

  const scoreMatrix = [
    {
      category: 'Điều 6: Điểm Thưởng (Tối đa 15đ/tháng)',
      type: 'bonus',
      rules: [
        { name: 'Đạt điểm 8, 9, 10 (KT thường xuyên: trả bài, làm BT)', points: '+2 điểm/lần' },
        { name: 'Nhặt được của rơi nộp trả người mất', points: '+3 điểm' },
        { name: 'Tham gia phong trào, lao động công ích', points: '+3 điểm' },
        { name: 'Đạt giải phong trào cấp trường', points: '+5 điểm' },
        { name: 'Đạt giải cấp Tỉnh / Quốc gia (HSG, KHKT, STEM, TDTT)', points: '+15 điểm' },
      ],
    },
    {
      category: 'Điều 7: Sửa Sai - Phục Hồi Điểm (Lỗi nhẹ)',
      type: 'bonus',
      rules: [
        { name: 'Tự nguyện trực nhật, dọn vệ sinh lớp sạch sẽ', points: '+2 điểm (phục hồi)' },
        { name: 'Nhận nhiệm vụ hỗ trợ GV / Tập thể lớp', points: '+3 điểm (phục hồi)' },
        { name: 'Điều kiện: Không tái phạm lỗi trong tuần, HT tốt nhiệm vụ', points: 'Căn cứ xem xét' },
      ],
    },
    {
      category: 'Điều 5: Điểm Trừ Vi Phạm (Trừ vào quỹ 100đ)',
      type: 'penalty',
      rules: [
        { name: 'Trễ học giờ tập trung đầu buổi (Đoàn trường trực)', points: '-2 điểm' },
        { name: 'Trễ học khi đã vào lớp (Sổ đầu bài)', points: '-3 điểm' },
        { name: 'Vắng học không phép (Sổ đầu bài)', points: '-10 điểm' },
        { name: 'Không thuộc bài, làm việc riêng trong giờ', points: '-3 điểm/lần' },
        { name: 'Mất trật tự trong giờ học (Sổ đầu bài)', points: '-2 điểm/lần' },
        { name: 'Sai đồng phục, tác phong, xả rác, nam đeo khuyên tai', points: '-3 điểm/lần' },
        { name: 'Sử dụng ĐT sai quy định trong giờ học', points: '-5 điểm/lần' },
        { name: 'Sử dụng điện thoại trong giờ kiểm tra', points: '-20 điểm/lần' },
        { name: 'Nói tục, chửi thề trong trường', points: '-5 điểm/lần' },
        { name: 'Báo cáo sai họ tên khi vi phạm nề nếp', points: '-10 điểm/lần' },
        { name: 'Vô lễ, xúc phạm người khác (Biên bản làm việc)', points: '-50 điểm/lần' },
        { name: 'Đánh nhau, ATGT, thuốc lá, ma túy, lừa dối GV', points: '-50 điểm/lần' },
      ],
    },
  ];

  const faqs = [
    {
      q: '1. Làm thế nào khi GVCN nhập nhầm điểm hoặc ghi nhầm vi phạm?',
      a: 'GVCN có thể vào phân hệ "Thi Đua" hoặc "Vi Phạm", tìm lại dòng nhật ký đã ghi và nhấn icon Xóa (Thùng rác) hoặc Chỉnh sửa. Điểm tổng kết của học sinh và Tổ sẽ tự động được bù trừ và tính toán lại ngay lập tức.',
    },
    {
      q: '2. Phụ huynh học sinh đăng nhập và xem kết quả như thế nào?',
      a: 'Phụ huynh chỉ cần chọn Cổng Phụ Huynh trên màn hình Đăng nhập và chọn tên con mình (hoặc nhập Mã định danh). Phụ huynh sẽ xem được đầy đủ Sổ Liên Lạc Điện Tử gồm điểm chuyên cần, bảng điểm thi đua và mọi lời nhắc nhở của GVCN.',
    },
    {
      q: '3. Cách xuất báo cáo nộp Ban Giám Hiệu vào cuối tuần/tháng?',
      a: 'GVCN vào mục "Báo Cáo" trên menu bên trái, nhấn "Xuất Phiếu Báo Cáo (PDF In Ấn)" để in trực tiếp hoặc "Tải Bảng Thi Đua (Excel)" để lấy file bảng tính nộp qua email/Zalo.',
    },
    {
      q: '4. Dữ liệu của lớp có bị mất khi tắt trình duyệt không?',
      a: 'Dữ liệu được lưu trữ an toàn trong bộ nhớ trạng thái hệ thống và đồng bộ với Cloud Firestore Firebase (khi được kích hoạt). GVCN cũng có thể nhấn nút "Cấu hình Firebase" ở góc trên để kết nối với cơ sở dữ liệu vĩnh viễn.',
    },
    {
      q: '5. Làm thế nào để phân công Ban Cán Sự Lớp chấm điểm thi đua?',
      a: 'Lớp trưởng và các Tổ trưởng có thể sử dụng Cổng Học Sinh để xem bảng nhiệm vụ, ghi nhận tiến độ trực nhật và gửi báo cáo sơ bộ cho GVCN duyệt.',
    },
  ];

  return (
    <div className="space-y-6 pb-16 text-slate-800 text-xs">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-r from-blue-50/90 via-indigo-50/60 to-purple-50/70 border border-blue-200/80 p-6 sm:p-8 shadow-xs">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-100 border border-blue-300 text-blue-900 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Cẩm Nang Nghiệp Vụ Chủ Nhiệm 4.0</span>
            </div>
            <h1 className="text-xl sm:text-2xl lg:text-3xl font-black text-slate-900 tracking-tight">
              Bảng Hướng Dẫn Quản Lý Học Sinh Dành Cho GVCN
            </h1>
            <p className="text-slate-600 text-xs sm:text-sm leading-relaxed font-medium">
              Tài liệu hướng dẫn chi tiết quy trình số hóa công tác chủ nhiệm lớp <strong className="text-slate-900 font-bold">{classInfo.name}</strong>, 
              thao tác điểm danh, chấm thi đua, xử lý vi phạm và xuất báo cáo nộp BGH trường <strong className="text-blue-700 font-bold">THPT Quốc Thái</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={handleDownloadWordDoc}
              disabled={isDownloadingWord}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold transition-all active:scale-95 shadow-md shadow-blue-700/20 cursor-pointer disabled:opacity-50"
              title="Tải văn bản Word tổng hợp quy chế thi đua"
            >
              <Download className="w-4 h-4" />
              <span>{isDownloadingWord ? 'Đang tạo...' : 'Tải File Word (.docx)'}</span>
            </button>
            <button
              onClick={handlePrintGuide}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-bold transition-all active:scale-95 shadow-xs cursor-pointer"
              title="In bản hướng dẫn này"
            >
              <Printer className="w-4 h-4 text-blue-600" />
              <span>In Hướng Dẫn</span>
            </button>
            <button
              onClick={() => onNavigateTab?.('dashboard')}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold transition-all active:scale-95 shadow-xs cursor-pointer"
            >
              <Compass className="w-4 h-4" />
              <span>Vào Bảng Điều Khiển</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Section Navigation Tabs */}
      <div className="flex items-center gap-2 p-1.5 rounded-2xl bg-white border border-slate-200 w-fit shadow-xs overflow-x-auto max-w-full">
        <button
          onClick={() => setActiveGuideSection('routine')}
          className={`px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer text-xs ${
            activeGuideSection === 'routine'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Quy Trình Chuẩn GVCN</span>
        </button>

        <button
          onClick={() => setActiveGuideSection('modules')}
          className={`px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer text-xs ${
            activeGuideSection === 'modules'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Layers className="w-4 h-4" />
          <span>Hướng Dẫn Từng Chức Năng</span>
        </button>

        <button
          onClick={() => setActiveGuideSection('scores')}
          className={`px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer text-xs ${
            activeGuideSection === 'scores'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Trophy className="w-4 h-4" />
          <span>Thang Điểm Thi Đua Chuẩn</span>
        </button>

        <button
          onClick={() => setActiveGuideSection('faq')}
          className={`px-4 py-2 rounded-xl font-bold transition-all flex items-center gap-2 whitespace-nowrap cursor-pointer text-xs ${
            activeGuideSection === 'faq'
              ? 'bg-blue-600 text-white shadow-xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          <span>Hỏi Đáp & Xử Lý Tình Huống</span>
        </button>
      </div>

      {/* 1. ROUTINE / TIMELINE SECTION */}
      {activeGuideSection === 'routine' && (
        <div className="space-y-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-blue-600" />
              <span>Quy Trình 5 Bước Quản Lý Học Sinh Trong Ngày & Tuần</span>
            </h2>
            <p className="text-slate-500 text-xs mt-0.5 font-medium">
              Các mốc thời gian vàng để GVCN thao tác nhanh gọn, duy trì nề nếp lớp 11A2 hiệu quả
            </p>
          </div>

          <div className="space-y-4">
            {routineSteps.map((step, idx) => (
              <div
                key={idx}
                className="p-5 sm:p-6 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4 transition-all hover:border-blue-300"
              >
                <div className="flex items-start gap-4">
                  {/* Step number badge */}
                  <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 text-blue-700 font-black text-sm flex items-center justify-center shrink-0">
                    0{idx + 1}
                  </div>

                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-amber-800">{step.time}</span>
                      <span className="text-slate-400">•</span>
                      <span className="text-xs text-slate-600 font-semibold">{step.period}</span>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${step.badgeColor}`}>
                        {step.badge}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900">{step.title}</h3>
                    <p className="text-slate-600 text-xs leading-relaxed max-w-3xl font-medium">{step.desc}</p>

                    {/* Key tips bullets */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                      {step.keyTips.map((tip, tIdx) => (
                        <div key={tIdx} className="flex items-start gap-2 text-[11px] text-slate-600 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{tip}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Quick Navigate Button */}
                <button
                  onClick={() => onNavigateTab?.(step.actionTab)}
                  className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 font-bold transition-all active:scale-95 shrink-0 text-xs cursor-pointer"
                >
                  <span>{step.actionTitle}</span>
                  <ArrowRight className="w-3.5 h-3.5 text-blue-600" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. MODULES GUIDE SECTION */}
      {activeGuideSection === 'modules' && (
        <div className="space-y-5">
          {/* Sub Tab Pills */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-2.5">
            {guideModules.map((m) => {
              const Icon = m.icon;
              const isSelected = activeModuleTab === m.id;
              return (
                <button
                  key={m.id}
                  onClick={() => setActiveModuleTab(m.id)}
                  className={`p-3 rounded-2xl border text-center transition-all flex flex-col items-center gap-1.5 cursor-pointer ${
                    isSelected
                      ? 'bg-blue-600 border-blue-600 text-white shadow-xs font-bold'
                      : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <Icon className={`w-5 h-5 ${isSelected ? 'text-white' : m.color}`} />
                  <span className="text-[11px] font-bold leading-tight line-clamp-1">{m.label}</span>
                </button>
              );
            })}
          </div>

          {/* Selected Module Detail */}
          {guideModules.find((m) => m.id === activeModuleTab) && (() => {
            const current = guideModules.find((m) => m.id === activeModuleTab)!;
            const Icon = current.icon;
            return (
              <div className="p-6 sm:p-8 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-6 animate-fade-in">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-2xl ${current.bgColor} ${current.color} flex items-center justify-center shrink-0`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">{current.label}</h3>
                      <p className="text-slate-500 text-xs mt-0.5 font-medium">{current.summary}</p>
                    </div>
                  </div>

                  <button
                    onClick={() => onNavigateTab?.(current.id)}
                    className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition-all active:scale-95 w-fit cursor-pointer shadow-xs"
                  >
                    <span>Mở Phân Hệ Này</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Steps container */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {current.steps.map((st, sIdx) => (
                    <div
                      key={sIdx}
                      className="p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800 px-2 py-0.5 rounded-md bg-blue-100 border border-blue-200">
                          Thao tác 0{sIdx + 1}
                        </span>
                        <h4 className="text-sm font-bold text-slate-900">{st.title}</h4>
                        <p className="text-slate-600 text-xs leading-relaxed font-medium">{st.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 3. SCORES MATRIX SECTION */}
      {activeGuideSection === 'scores' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-3xl bg-linear-to-r from-blue-900 to-indigo-900 text-white shadow-lg">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-500/30 text-blue-200 border border-blue-400/30 text-[10px] font-black uppercase tracking-wider">
                Văn Bản Quy Chế: Quyết Định Số 88/QĐ-THPTQT
              </div>
              <h2 className="text-base sm:text-lg font-bold flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" />
                <span>Quy Chế Đánh Giá, Rèn Luyện Học Sinh (QĐ 88) - Lớp 11A2</span>
              </h2>
              <p className="text-blue-200 text-xs font-medium max-w-2xl">
                Điểm cơ sở: 100 điểm. Công thức (Điều 2, 4): <strong className="text-white">Điểm Tháng = (100 - ΣĐiểm Trừ) + (ΣĐiểm Thưởng + ΣĐiểm Phục Hồi)</strong> (Quy về tối đa 100đ, không dưới 0). Thưởng tối đa 15đ/tháng.
              </p>
            </div>
            <button
              onClick={handleDownloadWordDoc}
              disabled={isDownloadingWord}
              className="px-4 py-2.5 rounded-2xl bg-white hover:bg-blue-50 text-blue-950 font-black text-xs sm:text-sm flex items-center justify-center gap-2 shadow-md transition-all active:scale-95 cursor-pointer shrink-0 disabled:opacity-50"
            >
              <Download className="w-4 h-4 text-blue-700" />
              <span>{isDownloadingWord ? 'Đang tạo...' : 'Tải Bản Word (.docx)'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {scoreMatrix.map((cat, cIdx) => (
              <div
                key={cIdx}
                className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                    <h3 className="text-sm font-bold text-slate-900">{cat.category}</h3>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        cat.type === 'bonus'
                          ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                          : 'bg-rose-100 text-rose-800 border border-rose-300'
                      }`}
                    >
                      {cat.type === 'bonus' ? 'Cộng Điểm' : 'Trừ Điểm'}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {cat.rules.map((r, rIdx) => (
                      <div
                        key={rIdx}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-[11px]"
                      >
                        <span className="text-slate-700 pr-2 leading-tight font-medium">{r.name}</span>
                        <span
                          className={`font-black shrink-0 ${
                            cat.type === 'bonus' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {r.points}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-200 flex justify-end">
                  {cat.type === 'bonus' ? (
                    <button
                      onClick={onOpenAddAchievement || onOpenAddScore}
                      className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
                    >
                      <span>+ Thêm Khen Thưởng</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      onClick={onOpenAddViolation}
                      className="text-xs font-bold text-rose-700 hover:text-rose-800 flex items-center gap-1 cursor-pointer"
                    >
                      <span>+ Ghi Nhận Vi Phạm</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4. FAQ & TROUBLESHOOTING SECTION */}
      {activeGuideSection === 'faq' && (
        <div className="space-y-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900 flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-blue-600" />
              <span>Câu Hỏi Thường Gặp & Mẹo Hay Dành Cho GVCN</span>
            </h2>
            <p className="text-slate-500 text-xs mt-0.5 font-medium">
              Giải đáp các thắc mắc nghiệp vụ trong quá trình vận hành và quản lý lớp học số
            </p>
          </div>

          <div className="space-y-3">
            {faqs.map((f, fIdx) => {
              const isOpen = expandedFaq === fIdx;
              return (
                <div
                  key={fIdx}
                  className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden transition-all"
                >
                  <button
                    onClick={() => setExpandedFaq(isOpen ? null : fIdx)}
                    className="w-full p-5 text-left font-bold text-slate-900 flex items-center justify-between gap-4 hover:bg-slate-50 transition-colors text-sm cursor-pointer"
                  >
                    <span>{f.q}</span>
                    <ChevronRight
                      className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-300 ${
                        isOpen ? 'rotate-90 text-blue-600' : ''
                      }`}
                    />
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-1 text-slate-600 text-xs leading-relaxed border-t border-slate-100 bg-slate-50/50 font-medium animate-fade-in">
                      {f.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Teacher Profile & Quick Support Card */}
      <div className="p-6 rounded-3xl bg-white border border-slate-200 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center font-black text-white text-base shadow-xs shrink-0">
            VT
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900">Thầy Võ Văn Triết - Giáo Viên Chủ Nhiệm Lớp 11A2</h4>
            <p className="text-slate-500 text-xs mt-0.5 font-medium">
              Trường THPT Quốc Thái • Hotline hỗ trợ kỹ thuật / SĐT GVCN: <a href="tel:0919566710" className="text-blue-700 font-bold hover:underline">0919566710</a>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => onNavigateTab?.('students')}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs border border-slate-200 transition-colors cursor-pointer"
          >
            Xem Danh Sách Lớp ({students.length} HS)
          </button>
          <button
            onClick={() => onNavigateTab?.('reports')}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs shadow-xs transition-colors cursor-pointer"
          >
            Xuất Báo Cáo Tuần
          </button>
        </div>
      </div>
    </div>
  );
};
