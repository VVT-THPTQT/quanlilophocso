const fs = require('fs');
const path = require('path');
const docx = require('docx');

const {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  AlignmentType,
  HeadingLevel,
  BorderStyle,
  WidthType,
  ShadingType,
  convertInchesToTwip,
} = docx;

// Helper to create a standard paragraph
function createP(text, options = {}) {
  const {
    bold = false,
    italics = false,
    size = 24, // 12pt
    align = AlignmentType.LEFT,
    spacing = { after: 120, before: 60 },
    color = '000000',
    font = 'Times New Roman',
  } = options;

  return new Paragraph({
    alignment: align,
    spacing,
    children: [
      new TextRun({
        text,
        bold,
        italics,
        size,
        color,
        font,
      }),
    ],
  });
}

function createHeading(title, level = 1) {
  return new Paragraph({
    heading: level === 1 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120 },
    children: [
      new TextRun({
        text: title,
        bold: true,
        size: level === 1 ? 28 : 24, // 14pt or 12pt
        color: '1E3A8A', // Blue-900
        font: 'Times New Roman',
      }),
    ],
  });
}

function createTableHeaderCell(text, widthPercent) {
  return new TableCell({
    width: { size: widthPercent, type: WidthType.PERCENTAGE },
    shading: { type: ShadingType.CLEAR, fill: '1E3A8A' },
    margins: { top: 120, bottom: 120, left: 140, right: 140 },
    children: [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [
          new TextRun({
            text,
            bold: true,
            color: 'FFFFFF',
            size: 22, // 11pt
            font: 'Times New Roman',
          }),
        ],
      }),
    ],
  });
}

function createTableCell(text, options = {}) {
  const {
    widthPercent = 25,
    bold = false,
    color = '000000',
    align = AlignmentType.LEFT,
    bg = 'FFFFFF',
  } = options;

  return new TableCell({
    width: { size: widthPercent, type: WidthType.PERCENTAGE },
    shading: { type: ShadingType.CLEAR, fill: bg },
    margins: { top: 100, bottom: 100, left: 120, right: 120 },
    children: [
      new Paragraph({
        alignment: align,
        children: [
          new TextRun({
            text,
            bold,
            color,
            size: 22, // 11pt
            font: 'Times New Roman',
          }),
        ],
      }),
    ],
  });
}

// Generate the Document
async function generateEmulationWordDoc() {
  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: {
              top: convertInchesToTwip(0.8),
              bottom: convertInchesToTwip(0.8),
              left: convertInchesToTwip(1.0),
              right: convertInchesToTwip(0.8),
            },
          },
        },
        children: [
          // 1. Header: School & National Motto
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.NONE },
              bottom: { style: BorderStyle.NONE },
              left: { style: BorderStyle.NONE },
              right: { style: BorderStyle.NONE },
              insideHorizontal: { style: BorderStyle.NONE },
              insideVertical: { style: BorderStyle.NONE },
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 45, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({ text: 'SỞ GD&ĐT TỈNH QUẢNG TRỊ\n', bold: true, size: 20, font: 'Times New Roman' }),
                          new TextRun({ text: 'TRƯỜNG THPT QUỐC THÁI\n', bold: true, size: 22, color: '1E3A8A', font: 'Times New Roman' }),
                          new TextRun({ text: 'BAN CHỦ NHIỆM LỚP 11A2\n', bold: true, size: 20, font: 'Times New Roman' }),
                          new TextRun({ text: 'Số: 01/HD-TĐ-11A2', italics: true, size: 18, font: 'Times New Roman' }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 55, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({ text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM\n', bold: true, size: 20, font: 'Times New Roman' }),
                          new TextRun({ text: 'Độc lập - Tự do - Hạnh phúc\n', bold: true, size: 22, font: 'Times New Roman' }),
                          new TextRun({ text: '----------o0o----------\n', bold: true, size: 18, font: 'Times New Roman' }),
                          new TextRun({ text: 'Quốc Thái, ngày 01 tháng 09 năm 2026', italics: true, size: 18, font: 'Times New Roman' }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),

          // Spacing
          new Paragraph({ spacing: { after: 180 } }),

          // 2. Title
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 120, after: 60 },
            children: [
              new TextRun({
                text: 'QUY CHẾ & HƯỚNG DẪN TỔNG HỢP',
                bold: true,
                size: 32, // 16pt
                color: '1E3A8A',
                font: 'Times New Roman',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 120 },
            children: [
              new TextRun({
                text: 'CÁCH TÍNH ĐIỂM THI ĐUA HỌC SINH VÀ XẾP HẠNG TỔ NỀ NẾP',
                bold: true,
                size: 26, // 13pt
                color: 'B45309', // Amber-700
                font: 'Times New Roman',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            children: [
              new TextRun({
                text: '(Áp dụng trên Ứng dụng Quản lý Nề nếp & Sổ liên lạc điện tử 4.0 - Năm học 2026 - 2027)',
                italics: true,
                size: 20,
                color: '475569',
                font: 'Times New Roman',
              }),
            ],
          }),

          // 3. Phần I: Mục đích & Nguyên tắc
          createHeading('I. MỤC ĐÍCH VÀ NGUYÊN TẮC THI ĐUA', 1),
          createP('1. Mục đích:', { bold: true }),
          createP('• Khuyến khích tinh thần thi đua học tập tích cực, xây dựng bài sôi nổi và rèn luyện đạo đức, tác phong của học sinh.'),
          createP('• Đảm bảo sự công bằng, minh bạch, kịp thời trong việc theo dõi chuyên cần, khen thưởng thành tích và uốn nắn các hành vi vi phạm.'),
          createP('• Tăng cường gắn kết giữa Gia đình - Nhà trường thông qua việc phụ huynh tra cứu điểm thi đua hàng ngày bằng SĐT xác thực.'),
          createP('• Thúc đẩy tinh thần đoàn kết, giúp đỡ lẫn nhau giữa 4 Tổ thi đua trong lớp 11A2.'),
          createP('2. Nguyên tắc vận hành trên ứng dụng:', { bold: true }),
          createP('• Tự động hóa & Khách quan: Mọi dữ liệu cộng, trừ điểm đều được hệ thống tính toán tự động theo thời gian thực (Real-time).'),
          createP('• Phân quyền chặt chẽ: Ban Cán sự lớp (Lớp trưởng, Bí thư, Tổ trưởng) và Đội Sao đỏ lập biên bản sự vụ -> Hệ thống chuyển trạng thái "Chờ GVCN duyệt" -> Chỉ khi GVCN Võ Văn Triết duyệt thì điểm mới cập nhật chính thức.'),
          createP('• Công khai & Có lưu vết: Mọi điểm thưởng hoặc vi phạm đều có ngày giờ, người báo cáo, nội dung chi tiết và minh chứng kèm theo.'),

          // 4. Phần II: Thang điểm chuẩn & Công thức tính
          createHeading('II. THANG ĐIỂM CƠ SỞ VÀ CÔNG THỨC TÍNH ĐIỂM', 1),
          createP('1. Điểm cơ sở (Base Score):', { bold: true }),
          createP('• Mỗi học sinh được cấp 100 điểm chuẩn (Điểm cơ sở) vào đầu mỗi tuần học.'),
          createP('• Thang điểm 100 là mốc chuẩn để đánh giá nề nếp bình thường (không có vi phạm và chưa có điểm cộng vượt trội).'),
          
          createP('2. Công thức toán học tính Tổng điểm thi đua cá nhân:', { bold: true }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    shading: { type: ShadingType.CLEAR, fill: 'EFF6FF' },
                    margins: { top: 140, bottom: 140, left: 180, right: 180 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 60, after: 60 },
                        children: [
                          new TextRun({
                            text: 'ĐIỂM TỔNG KẾT = 100 + Σ(ĐIỂM CỘNG KHEN THƯỞNG) - Σ(ĐIỂM TRỪ VI PHẠM & CHUYÊN CẦN)',
                            bold: true,
                            size: 24,
                            color: '1E3A8A',
                            font: 'Times New Roman',
                          }),
                        ],
                      }),
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({
                            text: 'Trong đó: 100 là điểm gốc; Σ(Điểm cộng) từ học tập, phong trào, việc tốt; Σ(Điểm trừ) từ điểm danh, nề nếp, bài vở.',
                            italics: true,
                            size: 20,
                            color: '334155',
                            font: 'Times New Roman',
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),

          new Paragraph({ spacing: { after: 120 } }),

          // 5. Phần III: Bảng danh mục điểm cộng
          createHeading('III. BẢNG DANH MỤC ĐIỂM CỘNG (KHEN THƯỞNG & PHONG TRÀO)', 1),
          createP('Học sinh tích cực tham gia các hoạt động sẽ được cộng điểm trực tiếp vào quỹ điểm cá nhân và tính vào điểm trung bình của Tổ:'),
          
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  createTableHeaderCell('STT', 8),
                  createTableHeaderCell('Nội dung khen thưởng / Việc tốt', 45),
                  createTableHeaderCell('Lĩnh vực', 20),
                  createTableHeaderCell('Mức điểm cộng', 15),
                  createTableHeaderCell('Ghi chú / Căn cứ', 12),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('1', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Chuyên cần xuất sắc: Đi học đầy đủ, đúng giờ suốt cả tuần', { widthPercent: 45, bold: true }),
                  createTableCell('Chuyên cần', { widthPercent: 20 }),
                  createTableCell('+5 điểm', { widthPercent: 15, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                  createTableCell('Tự động tính', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('2', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Phát biểu xây dựng bài sôi nổi, trả lời đúng câu hỏi', { widthPercent: 45 }),
                  createTableCell('Học tập', { widthPercent: 20 }),
                  createTableCell('+2 đến +5 điểm', { widthPercent: 15, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                  createTableCell('GVBM xác nhận', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('3', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Đạt điểm giỏi (9 - 10 điểm) kiểm tra miệng / 15 phút', { widthPercent: 45 }),
                  createTableCell('Học tập', { widthPercent: 20 }),
                  createTableCell('+5 đến +10 điểm', { widthPercent: 15, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                  createTableCell('Sổ ghi điểm', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('4', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Đạt điểm 10 kiểm tra định kỳ (Giữa kỳ / Học kỳ)', { widthPercent: 45, bold: true }),
                  createTableCell('Học tập', { widthPercent: 20 }),
                  createTableCell('+20 điểm', { widthPercent: 15, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                  createTableCell('Bảng điểm trường', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('5', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Đạt giải Học sinh Giỏi / STEM cấp Cụm - Huyện - Tỉnh', { widthPercent: 45, bold: true }),
                  createTableCell('Học tập & NC', { widthPercent: 20 }),
                  createTableCell('+30 đến +50 điểm', { widthPercent: 15, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                  createTableCell('Quyết định BGH', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('6', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Trực nhật lớp sạch sẽ, hoàn thành xuất sắc trước giờ quy định', { widthPercent: 45 }),
                  createTableCell('Nề nếp', { widthPercent: 20 }),
                  createTableCell('+3 đến +10 điểm', { widthPercent: 15, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                  createTableCell('Cờ đỏ chấm', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('7', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Đôi bạn cùng tiến: Kèm cặp bạn có hoàn cảnh khó khăn tiến bộ', { widthPercent: 45 }),
                  createTableCell('Nề nếp / Đạo đức', { widthPercent: 20 }),
                  createTableCell('+3 đến +10 điểm', { widthPercent: 15, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                  createTableCell('GVCN đánh giá', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('8', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Nhặt được của rơi trả người đánh mất / Việc làm tử tế', { widthPercent: 45, bold: true }),
                  createTableCell('Đạo đức', { widthPercent: 20 }),
                  createTableCell('+20 điểm', { widthPercent: 15, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                  createTableCell('Tuyên dương cờ', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('9', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Tham gia biểu diễn văn nghệ / thể thao / đại diện lớp thi đấu', { widthPercent: 45 }),
                  createTableCell('Phong trào Đoàn', { widthPercent: 20 }),
                  createTableCell('+10 đến +15 điểm', { widthPercent: 15, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                  createTableCell('Bí thư Đoàn', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('10', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Đóng góp sáng kiến, hỗ trợ kỹ thuật số hóa quản lý lớp', { widthPercent: 45 }),
                  createTableCell('Hoạt động chung', { widthPercent: 20 }),
                  createTableCell('+10 điểm', { widthPercent: 15, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                  createTableCell('GVCN ghi nhận', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
            ],
          }),

          new Paragraph({ spacing: { after: 120 } }),

          // 6. Phần IV: Bảng danh mục điểm trừ
          createHeading('IV. BẢNG DANH MỤC ĐIỂM TRỪ (VI PHẠM NỀ NẾP & KỶ LUẬT)', 1),
          createP('Mọi hành vi vi phạm nội quy nhà trường sẽ bị trừ điểm trực tiếp theo khung định lượng sau:'),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  createTableHeaderCell('STT', 8),
                  createTableHeaderCell('Hành vi vi phạm nội quy', 45),
                  createTableHeaderCell('Phân loại', 20),
                  createTableHeaderCell('Mức điểm trừ', 15),
                  createTableHeaderCell('Hình thức xử lý', 12),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('1', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Đi học muộn (Đến sau 06h45 sáng hoặc sau giờ trống vào tiết)', { widthPercent: 45, bold: true }),
                  createTableCell('Chuyên cần', { widthPercent: 20 }),
                  createTableCell('-2 đến -5 điểm', { widthPercent: 15, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                  createTableCell('Ghi sổ theo dõi', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('2', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Vắng học có phép (Phụ huynh gọi điện / làm đơn xin phép trước)', { widthPercent: 45 }),
                  createTableCell('Chuyên cần', { widthPercent: 20 }),
                  createTableCell('0 đến -2 điểm', { widthPercent: 15, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                  createTableCell('Cập nhật sổ', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('3', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Vắng học không phép (Nghỉ không báo GVCN hoặc trốn học)', { widthPercent: 45, bold: true }),
                  createTableCell('Chuyên cần', { widthPercent: 20 }),
                  createTableCell('-5 đến -15 điểm', { widthPercent: 15, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                  createTableCell('Báo phụ huynh', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('4', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Không chuẩn bị bài / Không làm bài tập về nhà / Quên SGK', { widthPercent: 45 }),
                  createTableCell('Học tập', { widthPercent: 20 }),
                  createTableCell('-3 đến -5 điểm', { widthPercent: 15, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                  createTableCell('Nhắc nhở học tập', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('5', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Mất trật tự, nói chuyện riêng, làm việc riêng trong giờ học', { widthPercent: 45 }),
                  createTableCell('Nề nếp lớp', { widthPercent: 20 }),
                  createTableCell('-2 đến -5 điểm', { widthPercent: 15, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                  createTableCell('Ghi sổ đầu bài', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('6', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Sử dụng điện thoại di động trong giờ học khi chưa được GV cho phép', { widthPercent: 45, bold: true }),
                  createTableCell('Kỷ luật', { widthPercent: 20 }),
                  createTableCell('-10 điểm', { widthPercent: 15, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                  createTableCell('Tạm giữ máy', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('7', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Sai quy cách đồng phục: Không mang phù hiệu, đi dép lê, áo ngoài chuẩn', { widthPercent: 45 }),
                  createTableCell('Tác phong', { widthPercent: 20 }),
                  createTableCell('-5 điểm', { widthPercent: 15, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                  createTableCell('Chấn chỉnh ngay', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('8', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Không thực hiện nhiệm vụ trực nhật / Vứt rác bừa bãi trong lớp', { widthPercent: 45 }),
                  createTableCell('Vệ sinh', { widthPercent: 20 }),
                  createTableCell('-4 đến -10 điểm', { widthPercent: 15, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                  createTableCell('Phạt trực bù', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('9', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Bỏ tiết, trốn học giữa buổi học', { widthPercent: 45, bold: true }),
                  createTableCell('Kỷ luật nghiêm', { widthPercent: 20 }),
                  createTableCell('-20 điểm', { widthPercent: 15, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                  createTableCell('Lập biên bản', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('10', { widthPercent: 8, align: AlignmentType.CENTER }),
                  createTableCell('Vi phạm nghiêm trọng: Gây gổ đánh nhau, gian lận thi cử, vô lễ với thầy cô', { widthPercent: 45, bold: true }),
                  createTableCell('Hạ bậc hạnh kiểm', { widthPercent: 20 }),
                  createTableCell('-10 đến -30 điểm', { widthPercent: 15, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                  createTableCell('Mời PH & BGH', { widthPercent: 12, align: AlignmentType.CENTER }),
                ],
              }),
            ],
          }),

          new Paragraph({ spacing: { after: 120 } }),

          // 7. Phần V: Tiêu chuẩn xếp loại cá nhân
          createHeading('V. TIÊU CHUẨN XẾP LOẠI THI ĐUA CÁ NHÂN (TUẦN & THÁNG)', 1),
          createP('Dựa trên tổng điểm thi đua cuối tuần, hệ thống tự động phân loại học sinh thành 5 mức:'),

          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  createTableHeaderCell('Xếp loại thi đua', 22),
                  createTableHeaderCell('Khung điểm chuẩn', 20),
                  createTableHeaderCell('Biểu hiện tiêu biểu', 38),
                  createTableHeaderCell('Hình thức khen thưởng / Xử lý', 20),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('🌟 XUẤT SẮC', { widthPercent: 22, bold: true, color: '15803D' }),
                  createTableCell('Từ 110 điểm trở lên', { widthPercent: 20, bold: true, align: AlignmentType.CENTER }),
                  createTableCell('Chuyên cần 100%, có nhiều điểm cộng phát biểu, kiểm tra tốt, không có bất kỳ lỗi kỷ luật nào.', { widthPercent: 38 }),
                  createTableCell('Tuyên dương Bảng Vàng lớp, khen thưởng tuần.', { widthPercent: 20 }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('✅ TỐT (ĐẠT CHUẨN)', { widthPercent: 22, bold: true, color: '1D4ED8' }),
                  createTableCell('Từ 90 đến 109 điểm', { widthPercent: 20, bold: true, align: AlignmentType.CENTER }),
                  createTableCell('Chấp hành nghiêm túc nội quy nề nếp trường lớp, không vi phạm đáng kể, học tập đều đặn.', { widthPercent: 38 }),
                  createTableCell('Đạt danh hiệu Tiên tiến tuần.', { widthPercent: 20 }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('⚠️ KHÁ', { widthPercent: 22, bold: true, color: 'B45309' }),
                  createTableCell('Từ 75 đến 89 điểm', { widthPercent: 20, bold: true, align: AlignmentType.CENTER }),
                  createTableCell('Có mắc một số lỗi nhẹ (quên phù hiệu, đi trễ 1 lần, nói chuyện riêng) nhưng đã kịp thời sửa chữa.', { widthPercent: 38 }),
                  createTableCell('Tổ trưởng nhắc nhở khắc phục.', { widthPercent: 20 }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('⚡ TRUNG BÌNH', { widthPercent: 22, bold: true, color: 'C2410C' }),
                  createTableCell('Từ 50 đến 74 điểm', { widthPercent: 20, bold: true, align: AlignmentType.CENTER }),
                  createTableCell('Vi phạm nhiều lần (vắng không phép, không làm bài tập, dùng ĐT), ý thức thi đua còn hạn chế.', { widthPercent: 38 }),
                  createTableCell('Nhắc nhở trước lớp trong giờ sinh hoạt.', { widthPercent: 20 }),
                ],
              }),
              new TableRow({
                children: [
                  createTableCell('⛔ CẦN RÈN LUYỆN THÊM (YẾU)', { widthPercent: 22, bold: true, color: 'B91C1C' }),
                  createTableCell('Dưới 50 điểm', { widthPercent: 20, bold: true, align: AlignmentType.CENTER }),
                  createTableCell('Vi phạm kỷ luật nghiêm trọng, tái phạm nhiều lỗi đã nhắc nhở, ảnh hưởng nặng đến thi đua của Tổ.', { widthPercent: 38 }),
                  createTableCell('Viết bản kiểm điểm, GVCN mời phụ huynh trao đổi trực tiếp.', { widthPercent: 20 }),
                ],
              }),
            ],
          }),

          new Paragraph({ spacing: { after: 120 } }),

          // 8. Phần VI: Cơ chế tính điểm tập thể 4 Tổ
          createHeading('VI. CƠ CHẾ TÍNH ĐIỂM TẬP THỂ VÀ XẾP HẠNG 4 TỔ', 1),
          createP('1. Công thức tính điểm trung bình Tổ (Group Emulation Score):', { bold: true }),
          createP('Để đảm bảo tính công bằng giữa các tổ (do sĩ số có thể chênh lệch 1-2 học sinh), ứng dụng áp dụng công thức tính điểm trung bình:'),
          
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 100, type: WidthType.PERCENTAGE },
                    shading: { type: ShadingType.CLEAR, fill: 'FEF3C7' }, // Amber-100
                    margins: { top: 120, bottom: 120, left: 160, right: 160 },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        spacing: { before: 40, after: 40 },
                        children: [
                          new TextRun({
                            text: 'ĐIỂM TRUNG BÌNH TỔ = (TỔNG ĐIỂM CỦA TẤT CẢ THÀNH VIÊN TRONG TỔ) ÷ (SĨ SỐ TỔ)',
                            bold: true,
                            size: 24,
                            color: '92400E',
                            font: 'Times New Roman',
                          }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),

          new Paragraph({ spacing: { after: 120 } }),
          createP('2. Xếp hạng và quyền lợi thi đua tập thể:', { bold: true }),
          createP('• Tổ Hạng 1 (Dẫn đầu tuần): Được trao Cờ Luân Lưu trong giờ sinh hoạt lớp thứ Bảy, tuyên dương trên Bảng tin điện tử của ứng dụng và nhận phần quà khích lệ từ quỹ lớp.'),
          createP('• Tổ Hạng 2 & 3: Duy trì nề nếp, phát huy các cá nhân xuất sắc.'),
          createP('• Tổ Hạng 4: Tổ trưởng cùng các thành viên họp tổ phân tích nguyên nhân các điểm trừ, phân công trực nhật tăng cường trong tuần kế tiếp để kéo điểm lên.'),

          // 9. Phần VII: Quy trình ghi nhận & Phân quyền
          createHeading('VII. QUY TRÌNH GHI NHẬN VÀ PHÂN QUYỀN TRÊN ỨNG DỤNG', 1),
          createP('Quy trình kiểm duyệt 3 bước đảm bảo tuyệt đối không xảy ra sai sót hoặc tự ý sửa điểm:'),
          createP('• Bước 1 - Ghi nhận (Cán bộ lớp / Sao đỏ / GVCN): Cán bộ lớp (Lớp trưởng, Bí thư, Tổ trưởng) hoặc Đội Sao đỏ ghi nhận sự vụ (lỗi nề nếp hoặc khen thưởng) qua nút "+ Cán Bộ Báo Cáo" trên giao diện.'),
          createP('• Bước 2 - Trạng thái chờ duyệt (Pending): Báo cáo được gửi lên hệ thống và hiển thị huy hiệu "Chờ GVCN duyệt". Tại bước này, điểm chưa bị trừ hay cộng vào hồ sơ học sinh.'),
          createP('• Bước 3 - Phê duyệt chính thức (GVCN): Thầy Võ Văn Triết kiểm tra tính xác thực. Khi GVCN bấm "Duyệt", hệ thống ngay lập tức cập nhật điểm số, tính lại xếp hạng lớp và đồng bộ sang Cổng Phụ huynh.'),

          // 10. Phần VIII: Kênh tra cứu của Phụ huynh
          createHeading('VIII. KÊNH GIÁM SÁT CỦA PHỤ HUYNH HỌC SINH', 1),
          createP('• Nhằm bảo vệ bí mật đời tư học sinh, Cổng Phụ Huynh trên ứng dụng yêu cầu xác thực bắt buộc Số Điện Thoại của Cha hoặc Mẹ đã lưu trong hồ sơ.'),
          createP('• Sau khi xác thực đúng SĐT, phụ huynh có thể tra cứu toàn diện: Chuyên cần từng ngày, điểm thi đua tuần, thứ hạng trong lớp, các lần khen thưởng / vi phạm và trao đổi trực tiếp với GVCN.'),

          // 11. Phần IX: Ký tên & Phê duyệt
          new Paragraph({ spacing: { before: 240, after: 120 } }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            borders: {
              top: { style: BorderStyle.NONE },
              bottom: { style: BorderStyle.NONE },
              left: { style: BorderStyle.NONE },
              right: { style: BorderStyle.NONE },
              insideHorizontal: { style: BorderStyle.NONE },
              insideVertical: { style: BorderStyle.NONE },
            },
            rows: [
              new TableRow({
                children: [
                  new TableCell({
                    width: { size: 33, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({ text: 'ĐẠI DIỆN BAN CÁN SỰ\n', bold: true, size: 20, font: 'Times New Roman' }),
                          new TextRun({ text: 'LỚP TRƯỞNG\n\n\n\n', italics: true, size: 18, font: 'Times New Roman' }),
                          new TextRun({ text: 'Nguyễn Văn An', bold: true, size: 20, font: 'Times New Roman' }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 34, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({ text: 'ĐOÀN TRƯỜNG THPT QUỐC THÁI\n', bold: true, size: 20, font: 'Times New Roman' }),
                          new TextRun({ text: 'BÍ THƯ ĐOÀN TRƯỜNG\n\n\n\n', italics: true, size: 18, font: 'Times New Roman' }),
                          new TextRun({ text: '(Đã ký duyệt)', italics: true, size: 18, font: 'Times New Roman' }),
                        ],
                      }),
                    ],
                  }),
                  new TableCell({
                    width: { size: 33, type: WidthType.PERCENTAGE },
                    children: [
                      new Paragraph({
                        alignment: AlignmentType.CENTER,
                        children: [
                          new TextRun({ text: 'GIÁO VIÊN CHỦ NHIỆM\n', bold: true, size: 20, font: 'Times New Roman' }),
                          new TextRun({ text: 'LỚP 11A2\n\n\n\n', italics: true, size: 18, font: 'Times New Roman' }),
                          new TextRun({ text: 'Thầy Võ Văn Triết', bold: true, size: 20, font: 'Times New Roman' }),
                        ],
                      }),
                    ],
                  }),
                ],
              }),
            ],
          }),
        ],
      },
    ],
  });

  const buffer = await Packer.toBuffer(doc);
  const outputPath = path.join(__dirname, '../public/docs/Quy_Dinh_Tinh_Diem_Thi_Dua_Hoc_Sinh_THPT_Quoc_Thai.docx');
  fs.writeFileSync(outputPath, buffer);
  console.log(`Successfully generated Word file at: ${outputPath} (${buffer.length} bytes)`);
}

generateEmulationWordDoc().catch((err) => {
  console.error('Error generating document:', err);
  process.exit(1);
});
