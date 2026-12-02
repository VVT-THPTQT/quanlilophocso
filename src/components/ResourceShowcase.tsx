import React from 'react';

interface ResourceItem {
  id: string;
  tag: string;
  title: string;
  description: string;
  url: string;
  buttonText: string;
}

// Thầy chỉ cần sửa tiêu đề, mô tả và dán đường link thật vào danh sách dưới đây:
const MY_RESOURCES: ResourceItem[] = [
  {
    id: 'kttx-online',
    tag: 'Ứng dụng kiểm tra',
    title: 'GV VVT KTTX Online',
    description: 'Hệ thống kiểm tra thường xuyên trực tuyến môn Toán, chấm điểm tự động và theo dõi kết quả tức thì.',
    url: 'https://link-kttx-cua-thay.vercel.app',
    buttonText: 'Vào làm bài',
  },
  {
    id: 'tai-lieu-toan',
    tag: 'Tài liệu Toán THPT',
    title: 'Kho Đề Ôn Tập & Chuyên Đề',
    description: 'Hệ thống phiếu bài tập, đề kiểm tra định kỳ theo chương trình GDPT 2018 (Kết nối tri thức).',
    url: 'https://drive.google.com',
    buttonText: 'Xem tài liệu',
  },
  {
    id: 'hoc-lieu-so',
    tag: 'Học liệu tương tác',
    title: 'Đấu Trường Toán Học & Tương Tác Trực Tiếp',
    description: 'Bài giảng tương tác, hình vẽ trực quan và mô phỏng thực tế hỗ trợ học sinh tự học.',
    url: 'https://tr-ch-i-to-n-h-c.vercel.app/',
    buttonText: 'Khám phá ngay',
  },
];

export const ResourceShowcase: React.FC = () => {
  return (
    <section className="max-w-6xl mx-auto px-4 py-6 mt-6 border-t border-slate-200">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-4 gap-1">
        <div>
          <h2 className="text-base font-bold text-slate-800">
            Tài liệu & Ứng dụng hỗ trợ học tập
          </h2>
          <p className="text-xs text-slate-500">
            Công cụ và nguồn học liệu biên soạn dành cho học sinh Trường THPT Quốc Thái
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {MY_RESOURCES.map((item) => (
          <div
            key={item.id}
            className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
          >
            <div>
              <span className="inline-block text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 mb-2">
                {item.tag}
              </span>
              <h3 className="text-sm font-semibold text-slate-900 mb-1">
                {item.title}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed mb-4">
                {item.description}
              </p>
            </div>

            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center w-full px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              {item.buttonText} ↗
            </a>
          </div>
        ))}
      </div>
    </section>
  );
};