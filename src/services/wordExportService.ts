import {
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
} from 'docx';
import { WeeklyReport, MonthlyReport, Student, ClassInfo, School, StudentWeeklyScore, AttendanceRecord } from '../types';
import { getGroupColorStyle, getStudentRankColorStyle } from '../utils/reportColors';

// Helper to create table headers
function createTableHeaderCell(text: string, widthPercent: number) {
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
            size: 20,
            font: 'Times New Roman',
          }),
        ],
      }),
    ],
  });
}

// Helper to create table cells
function createTableCell(
  text: string,
  optionsOrWidth:
    | number
    | {
        widthPercent?: number;
        bold?: boolean;
        color?: string;
        align?: (typeof AlignmentType)[keyof typeof AlignmentType];
        bg?: string;
      } = {},
  alignArg?: (typeof AlignmentType)[keyof typeof AlignmentType],
  boldArg?: boolean
) {
  let widthPercent = 25;
  let bold = false;
  let color = '000000';
  let align: (typeof AlignmentType)[keyof typeof AlignmentType] = AlignmentType.LEFT;
  let bg = 'FFFFFF';

  if (typeof optionsOrWidth === 'number') {
    widthPercent = optionsOrWidth;
    if (alignArg !== undefined) align = alignArg;
    if (boldArg !== undefined) bold = boldArg;
  } else if (optionsOrWidth && typeof optionsOrWidth === 'object') {
    if (optionsOrWidth.widthPercent !== undefined) widthPercent = optionsOrWidth.widthPercent;
    if (optionsOrWidth.bold !== undefined) bold = optionsOrWidth.bold;
    if (optionsOrWidth.color !== undefined) color = optionsOrWidth.color;
    if (optionsOrWidth.align !== undefined) align = optionsOrWidth.align;
    if (optionsOrWidth.bg !== undefined) bg = optionsOrWidth.bg;
  }

  return new TableCell({
    width: { size: widthPercent, type: WidthType.PERCENTAGE },
    shading: { type: ShadingType.CLEAR, fill: bg },
    margins: { top: 90, bottom: 90, left: 110, right: 110 },
    children: [
      new Paragraph({
        alignment: align,
        children: [
          new TextRun({
            text,
            bold,
            color,
            size: 20,
            font: 'Times New Roman',
          }),
        ],
      }),
    ],
  });
}

function createP(
  text: string,
  options: {
    bold?: boolean;
    italics?: boolean;
    size?: number;
    align?: (typeof AlignmentType)[keyof typeof AlignmentType];
    color?: string;
  } = {}
) {
  const {
    bold = false,
    italics = false,
    size = 22,
    align = AlignmentType.LEFT,
    color = '000000',
  } = options;

  return new Paragraph({
    alignment: align,
    spacing: { after: 90, before: 30 },
    children: [
      new TextRun({
        text,
        bold,
        italics,
        size,
        color,
        font: 'Times New Roman',
      }),
    ],
  });
}

function createHeading(title: string, level: 1 | 2 = 1) {
  return new Paragraph({
    heading: level === 1 ? HeadingLevel.HEADING_1 : HeadingLevel.HEADING_2,
    spacing: { before: 200, after: 100 },
    children: [
      new TextRun({
        text: title,
        bold: true,
        size: level === 1 ? 26 : 22,
        color: '1E3A8A',
        font: 'Times New Roman',
      }),
    ],
  });
}

export const WordExportService = {
  /**
   * Generate the complete Decision 88 Emulation Rules Word Document
   */
  async generateEmulationRulesDoc(): Promise<Blob> {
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
            // Header: School & National Motto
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
                            new TextRun({ text: 'SỞ GD&ĐT TỈNH AN GIANG\n', bold: true, size: 20, font: 'Times New Roman' }),
                            new TextRun({ text: 'TRƯỜNG THPT QUỐC THÁI\n', bold: true, size: 22, color: '1E3A8A', font: 'Times New Roman' }),
                            new TextRun({ text: 'LỚP 11A2 - GVCN: VÕ VĂN TRIẾT\n', bold: true, size: 20, font: 'Times New Roman' }),
                            new TextRun({ text: 'Số: 88/QĐ-THPTQT', italics: true, size: 18, font: 'Times New Roman' }),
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
                            new TextRun({ text: 'Quốc Thái, ngày 30 tháng 08 năm 2026', italics: true, size: 18, font: 'Times New Roman' }),
                          ],
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),

            new Paragraph({ spacing: { after: 150 } }),

            // Title
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { before: 100, after: 60 },
              children: [
                new TextRun({
                  text: 'QUY ĐỊNH ĐÁNH GIÁ, RÈN LUYỆN HỌC SINH',
                  bold: true,
                  size: 30,
                  color: '1E3A8A',
                  font: 'Times New Roman',
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 60 },
              children: [
                new TextRun({
                  text: '(BAN HÀNH KÈM THEO QUYẾT ĐỊNH SỐ 88/QĐ-THPTQT NGÀY 30/08/2026)',
                  bold: true,
                  size: 22,
                  color: 'B45309',
                  font: 'Times New Roman',
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 200 },
              children: [
                new TextRun({
                  text: 'VÀ HƯỚNG DẪN CÁCH TÍNH ĐIỂM THI ĐUA TRÊN ỨNG DỤNG LỚP 11A2',
                  bold: true,
                  size: 20,
                  color: '334155',
                  font: 'Times New Roman',
                }),
              ],
            }),

            // CHƯƠNG I
            createHeading('CHƯƠNG I: NHỮNG QUY ĐỊNH CHUNG', 1),
            createP('Điều 1. Mục đích và nguyên tắc đánh giá rèn luyện:', { bold: true }),
            createP('1. Mục đích: Khích lệ học sinh tự giác rèn luyện đạo đức, nâng cao ý thức học tập, chấp hành nghiêm nội quy nhà trường và pháp luật; phát huy tinh thần tự quản và xây dựng tập thể lớp 11A2 xuất sắc.'),
            createP('2. Nguyên tắc đánh giá:'),
            createP('• Lấy tinh thần giáo dục tích cực làm trọng tâm, tạo cơ hội cho học sinh sửa sai và khắc phục khuyết điểm.'),
            createP('• Đảm bảo tính công bằng, công khai, khách quan và minh bạch. Mọi điểm thưởng, điểm trừ đều có minh chứng rõ ràng và người phê duyệt theo thẩm quyền.'),
            createP('• Điểm rèn luyện được tính toán tự động trên ứng dụng quản lý nề nếp của lớp 11A2 theo thời gian thực.'),

            createP('Điều 2. Thang điểm cơ sở và công thức tính điểm rèn luyện:', { bold: true }),
            createP('1. Điểm cơ sở ban đầu: Mỗi học sinh được cấp 100 điểm rèn luyện chuẩn vào đầu mỗi tháng.'),
            createP('2. Công thức toán học tính điểm rèn luyện tháng:'),

            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    new TableCell({
                      width: { size: 100, type: WidthType.PERCENTAGE },
                      shading: { type: ShadingType.CLEAR, fill: 'EFF6FF' },
                      margins: { top: 120, bottom: 120, left: 160, right: 160 },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          spacing: { before: 40, after: 40 },
                          children: [
                            new TextRun({
                              text: 'ĐIỂM RÈN LUYỆN THÁNG = (100 - TỔNG ĐIỂM TRỪ) + (TỔNG ĐIỂM THƯỞNG + TỔNG ĐIỂM PHỤC HỒI)',
                              bold: true,
                              size: 22,
                              color: '1E3A8A',
                              font: 'Times New Roman',
                            }),
                          ],
                        }),
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [
                            new TextRun({
                              text: 'Quy định ràng buộc (Điều 2 & Điều 4): Điểm rèn luyện tháng quy về tối đa là 100 điểm, không dưới 0 điểm. Tổng điểm thưởng tối đa không quá 15 điểm/tháng.',
                              italics: true,
                              size: 19,
                              color: '1E293B',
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

            new Paragraph({ spacing: { after: 100 } }),

            createP('Điều 3. Các nhóm hành vi đánh giá rèn luyện:', { bold: true }),
            createP('1. Ý thức học tập: Chuẩn bị bài vở, kiểm tra miệng, kiểm tra định kỳ, phát biểu và thái độ trong giờ học.'),
            createP('2. Chấp hành nội quy trường lớp: Giờ giấc chuyên cần, trang phục đồng phục, vệ sinh trực nhật, thiết bị di động.'),
            createP('3. Đạo đức và văn hóa ứng xử: Lễ phép với thầy cô, hòa nhã với bạn bè, nói lời văn minh, thật thà.'),
            createP('4. Hoạt động phong trào: Tham gia văn nghệ, thể thao, thi HSG, lao động công ích, việc làm tử tế.'),
            createP('5. Vi phạm đặc biệt nghiêm trọng: Đánh nhau, vi phạm an toàn giao thông, chất cấm, gian lận, vô lễ.'),

            // CHƯƠNG II
            createHeading('CHƯƠNG II: TIÊU CHUẨN CỘNG, TRỪ VÀ PHỤC HỒI ĐIỂM (THEO QĐ 88)', 1),
            createP('Điều 5. Bảng danh mục 12 hành vi vi phạm và mức trừ điểm:', { bold: true }),
            createP('Khi học sinh vi phạm các nội quy sau, hệ thống sẽ thực hiện trừ điểm tương ứng vào quỹ 100 điểm:'),

            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    createTableHeaderCell('STT', 6),
                    createTableHeaderCell('Hành vi vi phạm nội quy', 44),
                    createTableHeaderCell('Mức điểm trừ', 16),
                    createTableHeaderCell('Minh chứng xác thực', 18),
                    createTableHeaderCell('Người xác nhận', 16),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('1', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Trễ học giờ tập trung đầu buổi (Đoàn trường trực)', { widthPercent: 44, bold: true }),
                    createTableCell('-2 điểm/lần', { widthPercent: 16, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                    createTableCell('Kết quả trực cổng', { widthPercent: 18 }),
                    createTableCell('Đoàn trường', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('2', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Trễ học khi đã vào lớp (Sổ đầu bài)', { widthPercent: 44, bold: true }),
                    createTableCell('-3 điểm/lần', { widthPercent: 16, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                    createTableCell('Sổ đầu bài', { widthPercent: 18 }),
                    createTableCell('GVCN, GVBM', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('3', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Vắng học không phép (Sổ đầu bài)', { widthPercent: 44, bold: true }),
                    createTableCell('-10 điểm/buổi', { widthPercent: 16, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                    createTableCell('Sổ đầu bài', { widthPercent: 18 }),
                    createTableCell('GVCN, GVBM', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('4', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Không thuộc bài, không làm bài tập, làm việc riêng trong giờ học', { widthPercent: 44 }),
                    createTableCell('-3 điểm/lần', { widthPercent: 16, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                    createTableCell('Sổ đầu bài', { widthPercent: 18 }),
                    createTableCell('GVBM, GVCN', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('5', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Mất trật tự trong giờ học (Sổ đầu bài)', { widthPercent: 44 }),
                    createTableCell('-2 điểm/lần', { widthPercent: 16, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                    createTableCell('Sổ đầu bài', { widthPercent: 18 }),
                    createTableCell('GVBM, GVCN', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('6', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Không đúng trang phục, tác phong; xả rác bừa bãi; nam đeo khuyên tai', { widthPercent: 44 }),
                    createTableCell('-3 điểm/lần', { widthPercent: 16, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                    createTableCell('Hình ảnh, Sổ trực', { widthPercent: 18 }),
                    createTableCell('Đoàn trường, GV', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('7', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Sử dụng điện thoại sai quy định trong giờ học', { widthPercent: 44, bold: true }),
                    createTableCell('-5 điểm/lần', { widthPercent: 16, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                    createTableCell('Sổ đầu bài, Thiết bị', { widthPercent: 18 }),
                    createTableCell('GVBM, GVCN', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('8', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Sử dụng điện thoại trong giờ kiểm tra (Gian lận)', { widthPercent: 44, bold: true }),
                    createTableCell('-20 điểm/lần', { widthPercent: 16, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                    createTableCell('Sổ đầu bài, Biên bản', { widthPercent: 18 }),
                    createTableCell('GVBM, GVCN', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('9', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Nói tục, chửi thề trong khuôn viên nhà trường', { widthPercent: 44 }),
                    createTableCell('-5 điểm/lần', { widthPercent: 16, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                    createTableCell('Sổ đầu bài, Phản ánh', { widthPercent: 18 }),
                    createTableCell('GVCN, GVBM', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('10', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Vô lễ, xúc phạm nhân phẩm người khác (Hành vi nghiêm trọng)', { widthPercent: 44, bold: true }),
                    createTableCell('-50 điểm/lần', { widthPercent: 16, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                    createTableCell('Biên bản làm việc', { widthPercent: 18 }),
                    createTableCell('PHT, GVCN', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('11', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Báo cáo sai họ tên, thông tin khi vi phạm nề nếp', { widthPercent: 44, bold: true }),
                    createTableCell('-10 điểm/lần', { widthPercent: 16, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                    createTableCell('Danh sách Đội nề nếp', { widthPercent: 18 }),
                    createTableCell('Đoàn trường', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('12', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Đánh nhau, vi phạm ATGT, vi phạm pháp luật, thuốc lá, ma túy, lừa dối GV', { widthPercent: 44, bold: true }),
                    createTableCell('-50 điểm/lần', { widthPercent: 16, bold: true, color: 'B91C1C', align: AlignmentType.CENTER }),
                    createTableCell('Biên bản, Hồ sơ kỷ luật', { widthPercent: 18 }),
                    createTableCell('Hội đồng kỷ luật', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
              ],
            }),

            new Paragraph({ spacing: { after: 120 } }),

            createP('Điều 6. Bảng danh mục điểm thưởng khen thưởng (Tối đa 15 điểm/tháng):', { bold: true }),
            createP('Học sinh có thành tích học tập và phong trào tích cực được cộng điểm theo bảng sau:'),

            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    createTableHeaderCell('STT', 6),
                    createTableHeaderCell('Nội dung khen thưởng / Đóng góp', 44),
                    createTableHeaderCell('Mức điểm cộng', 16),
                    createTableHeaderCell('Minh chứng xác thực', 18),
                    createTableHeaderCell('Người xác nhận', 16),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('1', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Đạt điểm 8, 9, 10 kiểm tra thường xuyên trước khi học bài mới (trả bài, làm bài tập)', { widthPercent: 44, bold: true }),
                    createTableCell('+2 điểm/lần', { widthPercent: 16, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                    createTableCell('Sổ đầu bài, Bài KT', { widthPercent: 18 }),
                    createTableCell('GVBM, GVCN', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('2', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Nhặt được của rơi và nộp trả lại cho người đánh mất', { widthPercent: 44, bold: true }),
                    createTableCell('+3 điểm/lần', { widthPercent: 16, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                    createTableCell('Ghi nhận việc tốt', { widthPercent: 18 }),
                    createTableCell('Giáo viên', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('3', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Tham gia phong trào thi đua, lao động công ích của trường/lớp', { widthPercent: 44 }),
                    createTableCell('+3 điểm/lần', { widthPercent: 16, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                    createTableCell('Danh sách tham gia', { widthPercent: 18 }),
                    createTableCell('Đoàn trường, GVCN', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('4', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Đạt giải phong trào thi đua cấp trường (Văn nghệ, Thể thao, Báo tường...)', { widthPercent: 44, bold: true }),
                    createTableCell('+5 điểm/lần', { widthPercent: 16, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                    createTableCell('Danh sách đạt giải', { widthPercent: 18 }),
                    createTableCell('Đoàn trường, Các PHT', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('5', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Đạt giải cấp Tỉnh, Quốc gia (HSG văn hóa, KHKT, STEM, TDTT...)', { widthPercent: 44, bold: true }),
                    createTableCell('+15 điểm/lần', { widthPercent: 16, bold: true, color: '15803D', align: AlignmentType.CENTER }),
                    createTableCell('QĐ khen thưởng', { widthPercent: 18 }),
                    createTableCell('Các Phó Hiệu Trưởng', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
              ],
            }),

            new Paragraph({ spacing: { after: 120 } }),

            createP('Điều 7. Cơ chế sửa sai và phục hồi điểm (Chỉ áp dụng cho lỗi nhẹ):', { bold: true }),
            createP('Học sinh có khuyết điểm nhẹ, nếu có tinh thần cầu tiến và tích cực sửa sai sẽ được xem xét phục hồi điểm:'),

            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    createTableHeaderCell('STT', 6),
                    createTableHeaderCell('Hình thức sửa sai / Khắc phục', 44),
                    createTableHeaderCell('Mức phục hồi', 16),
                    createTableHeaderCell('Điều kiện áp dụng', 18),
                    createTableHeaderCell('Người xác nhận', 16),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('1', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Tự nguyện trực nhật, dọn vệ sinh phòng học sạch sẽ gương mẫu', { widthPercent: 44, bold: true }),
                    createTableCell('+2 điểm/lần', { widthPercent: 16, bold: true, color: '0369A1', align: AlignmentType.CENTER }),
                    createTableCell('Không tái phạm trong tuần', { widthPercent: 18 }),
                    createTableCell('Lớp phó LĐ, GVCN', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('2', { widthPercent: 6, align: AlignmentType.CENTER }),
                    createTableCell('Nhận nhiệm vụ hỗ trợ Giáo viên hoặc tập thể lớp hoàn thành xuất sắc', { widthPercent: 44, bold: true }),
                    createTableCell('+3 điểm/lần', { widthPercent: 16, bold: true, color: '0369A1', align: AlignmentType.CENTER }),
                    createTableCell('Hoàn thành tốt nhiệm vụ', { widthPercent: 18 }),
                    createTableCell('GVCN xác nhận', { widthPercent: 16, align: AlignmentType.CENTER }),
                  ],
                }),
              ],
            }),

            new Paragraph({ spacing: { after: 120 } }),

            // CHƯƠNG III
            createHeading('CHƯƠNG III: XẾP LOẠI RÈN LUYỆN VÀ THI ĐUA TẬP THỂ', 1),
            createP('Điều 8. Tiêu chuẩn xếp loại rèn luyện học sinh (Theo Điều 8 Quyết định 88):', { bold: true }),
            createP('Kết thúc mỗi tháng và học kỳ, điểm rèn luyện của học sinh được quy đổi xếp loại như sau:'),

            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  children: [
                    createTableHeaderCell('Xếp loại rèn luyện', 20),
                    createTableHeaderCell('Khung điểm rèn luyện', 22),
                    createTableHeaderCell('Điều kiện kỷ luật kèm theo', 38),
                    createTableHeaderCell('Biện pháp giáo dục', 20),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('TỐT (XUẤT SẮC)', { widthPercent: 20, bold: true, color: '15803D' }),
                    createTableCell('Từ 80 điểm trở lên', { widthPercent: 22, bold: true, align: AlignmentType.CENTER }),
                    createTableCell('Không vi phạm lỗi nặng có biên bản xử lý hoặc bị trừ từ 20 điểm trở lên.', { widthPercent: 38 }),
                    createTableCell('Khen thưởng tháng, Bảng Vàng', { widthPercent: 20 }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('KHÁ', { widthPercent: 20, bold: true, color: '1D4ED8' }),
                    createTableCell('Từ 65 đến dưới 80 điểm', { widthPercent: 22, bold: true, align: AlignmentType.CENTER }),
                    createTableCell('Không vi phạm lỗi bị trừ từ 20 điểm trở lên.', { widthPercent: 38 }),
                    createTableCell('Đạt chuẩn nề nếp tiên tiến', { widthPercent: 20 }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('ĐẠT', { widthPercent: 20, bold: true, color: 'B45309' }),
                    createTableCell('Từ 50 đến dưới 65 điểm', { widthPercent: 22, bold: true, align: AlignmentType.CENTER }),
                    createTableCell('Không vi phạm lỗi bị trừ từ 50 điểm trở lên.', { widthPercent: 38 }),
                    createTableCell('Nhắc nhở, giao nhiệm vụ sửa sai', { widthPercent: 20 }),
                  ],
                }),
                new TableRow({
                  children: [
                    createTableCell('CHƯA ĐẠT', { widthPercent: 20, bold: true, color: 'B91C1C' }),
                    createTableCell('Dưới 50 điểm', { widthPercent: 22, bold: true, align: AlignmentType.CENTER }),
                    createTableCell('Hoặc vi phạm bất kỳ lỗi nào bị trừ từ 50 điểm trở lên (vô lễ, đánh nhau, ATGT...).', { widthPercent: 38 }),
                    createTableCell('Kiểm điểm, mời phụ huynh làm việc', { widthPercent: 20 }),
                  ],
                }),
              ],
            }),

            new Paragraph({ spacing: { after: 120 } }),

            createP('Điều 9. Cách tính điểm thi đua và xếp hạng 4 Tổ trong lớp 11A2:', { bold: true }),
            createP('1. Công thức tính điểm trung bình Tổ:'),
            createP('• Điểm Trung Bình Tổ = (Tổng điểm rèn luyện của các thành viên trong Tổ) ÷ (Sĩ số học sinh của Tổ).'),
            createP('• Điểm trung bình được hệ thống tự động làm tròn đến 1 chữ số thập phân và cập nhật thời gian thực.'),
            createP('2. Xếp hạng và quyền lợi: Tổ xếp thứ 1 nhận Cờ Luân Lưu nề nếp và phần thưởng của lớp; Tổ xếp thứ 4 phân tích lỗi vi phạm trong giờ sinh hoạt và phân công hỗ trợ trực nhật tuần tiếp theo.'),

            // CHƯƠNG IV
            createHeading('CHƯƠNG IV: QUY TRÌNH DUYỆT ĐIỂM VÀ BẢO MẬT CỔNG PHỤ HUYNH', 1),
            createP('Điều 10. Quy trình kiểm duyệt điểm 3 bước trên phần mềm:', { bold: true }),
            createP('• Bước 1 - Đề xuất: Cán bộ lớp (Lớp trưởng, Bí thư, Tổ trưởng) hoặc Sao đỏ nhập báo cáo sự vụ qua tính năng "+ Cán Bộ Báo Cáo".'),
            createP('• Bước 2 - Chờ duyệt: Báo cáo ở trạng thái "Chờ GVCN duyệt" và chưa tác động vào điểm số chính thức của học sinh.'),
            createP('• Bước 3 - Phê duyệt: Thầy Võ Văn Triết kiểm tra đối chiếu sổ đầu bài, minh chứng. Khi GVCN duyệt, hệ thống cập nhật điểm, tính lại xếp hạng và đẩy thông báo sang Sổ liên lạc.'),

            createP('Điều 11. Cơ chế bảo mật tra cứu dành cho Phụ huynh học sinh (PHHS):', { bold: true }),
            createP('• Nhằm bảo vệ tuyệt đối thông tin riêng tư của học sinh, Phụ huynh muốn xem kết quả học tập và rèn luyện của con em BẮT BUỘC PHẢI NHẬP ĐÚNG SỐ ĐIỆN THOẠI CỦA CHA HOẶC MẸ đã đăng ký trong hồ sơ quản lý lớp 11A2.'),
            createP('• Hệ thống chỉ cấp quyền truy cập và hiển thị Sổ liên lạc khi số điện thoại hoàn toàn trùng khớp với hồ sơ học sinh.'),
            createP('• Phụ huynh chỉ được xem dữ liệu con em mình, không xem được thông tin riêng tư của học sinh khác.'),

            // CHỮ KÝ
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
                            new TextRun({ text: 'LỚP TRƯỞNG 11A2\n\n\n\n', italics: true, size: 18, font: 'Times New Roman' }),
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
                            new TextRun({ text: 'HIỆU TRƯỞNG\n', bold: true, size: 20, font: 'Times New Roman' }),
                            new TextRun({ text: 'TRƯỜNG THPT QUỐC THÁI\n\n\n\n', italics: true, size: 18, font: 'Times New Roman' }),
                            new TextRun({ text: '(Đã ký Quyết định số 88)', italics: true, size: 18, font: 'Times New Roman' }),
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

    return await Packer.toBlob(doc);
  },

  /**
   * Download the file to user's device
   */
  async downloadEmulationRulesWordFile(filename = 'Quy_Dinh_88_Tinh_Diem_Thi_Dua_Hoc_Sinh_THPT_Quoc_Thai.docx') {
    // Dynamic browser generation to guarantee the latest Decision 88 rules
    try {
      const blob = await this.generateEmulationRulesDoc();
      this.triggerBrowserDownload(blob, filename);
    } catch (err) {
      console.error('Lỗi khi tạo file Word động:', err);
      // Fallback: try fetching from public if generation fails
      const res = await fetch(`/docs/${filename}`);
      if (res.ok) {
        const blob = await res.blob();
        this.triggerBrowserDownload(blob, filename);
      }
    }
  },

  triggerBrowserDownload(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },

  /**
   * Tạo văn bản Word Báo Cáo Thi Đua Tuần Gửi Ban Giám Hiệu & Đoàn Trường
   */
  async generateWeeklyBGHReportDoc(
    report: WeeklyReport,
    students: Student[],
    classInfo: ClassInfo,
    school: School,
    attendance: AttendanceRecord[] = []
  ): Promise<Blob> {
    const studentScores = report.studentWeeklyScores || [];

    // Header cells for student table
    const tableHeaderRow = new TableRow({
      tableHeader: true,
      children: [
        createTableHeaderCell('STT', 5),
        createTableHeaderCell('Hạng', 6),
        createTableHeaderCell('Mã HS', 8),
        createTableHeaderCell('Họ và Tên', 22),
        createTableHeaderCell('Tổ', 6),
        createTableHeaderCell('ĐK', 6),
        createTableHeaderCell('Trừ (-)', 8),
        createTableHeaderCell('Thưởng (+)', 9),
        createTableHeaderCell('Điểm Tuần', 9),
        createTableHeaderCell('Xếp Loại', 9),
        createTableHeaderCell('Chi Tiết Vi Phạm / Khen Thưởng / Chuyên Cần', 12),
      ],
    });

    // Student rows
    const studentTableRows = studentScores.map((s, idx) => {
      const notesList: string[] = [];
      if (s.violations && s.violations.length > 0) {
        s.violations.forEach((v) => notesList.push(`${v.type} (-${v.pointsDeducted}đ)`));
      }
      if (s.attendancePenalties && s.attendancePenalties.length > 0) {
        s.attendancePenalties.forEach((p) => notesList.push(`${p.status}${p.penalty > 0 ? ` (-${p.penalty}đ)` : ''}`));
      }
      if (s.achievements && s.achievements.length > 0) {
        s.achievements.forEach((a) => notesList.push(`${a.title} (+${a.pointsBonus}đ)`));
      }
      const noteStr = notesList.length > 0 ? notesList.join('; ') : 'Nề nếp tốt, không vi phạm';

      const groupColor = getGroupColorStyle(s.group);
      const rankStyle = getStudentRankColorStyle(s.rank);

      return new TableRow({
        children: [
          createTableCell((idx + 1).toString(), { widthPercent: 5, align: AlignmentType.CENTER, bg: groupColor.bgHex }),
          createTableCell(s.rank.toString(), { widthPercent: 6, align: AlignmentType.CENTER, bold: true, bg: rankStyle.badgeBgHex, color: rankStyle.badgeTextHex }),
          createTableCell(s.studentCode, { widthPercent: 8, align: AlignmentType.CENTER, bg: groupColor.bgHex }),
          createTableCell(s.fullName, { widthPercent: 22, align: AlignmentType.LEFT, bold: true, bg: rankStyle.bgHex, color: rankStyle.textHex }),
          createTableCell(s.group, { widthPercent: 6, align: AlignmentType.CENTER, bold: true, bg: groupColor.accentBgHex, color: groupColor.textHex }),
          createTableCell(s.baseScore.toString(), { widthPercent: 6, align: AlignmentType.CENTER, bg: groupColor.bgHex }),
          createTableCell(s.deductions > 0 ? `-${s.deductions}` : '0', { widthPercent: 8, align: AlignmentType.CENTER, bold: s.deductions > 0, color: s.deductions > 0 ? 'B91C1C' : '334155', bg: groupColor.bgHex }),
          createTableCell(s.bonuses > 0 ? `+${s.bonuses}` : '0', { widthPercent: 9, align: AlignmentType.CENTER, bold: s.bonuses > 0, color: s.bonuses > 0 ? '047857' : '334155', bg: groupColor.bgHex }),
          createTableCell(`${s.weeklyScore}đ`, { widthPercent: 9, align: AlignmentType.CENTER, bold: true, bg: rankStyle.bgHex, color: rankStyle.textHex }),
          createTableCell(s.rating, { widthPercent: 9, align: AlignmentType.CENTER, bold: true, bg: groupColor.bgHex, color: groupColor.textHex }),
          createTableCell(noteStr, { widthPercent: 12, align: AlignmentType.LEFT, bg: groupColor.bgHex }),
        ],
      });
    });

    // 4 Groups Table Rows
    const groupTableRows = report.groupScores.map((g) => {
      const evalText = g.rank === 1 ? 'Xuất sắc (Hạng 1)' : g.rank === 2 ? 'Tốt (Hạng 2)' : g.rank === 3 ? 'Khá (Hạng 3)' : 'Cần cố gắng (Hạng 4)';
      const groupColor = getGroupColorStyle(g.group);
      const rankStyle = getStudentRankColorStyle(g.rank);
      return new TableRow({
        children: [
          createTableCell(g.rank.toString(), { widthPercent: 10, align: AlignmentType.CENTER, bold: true, bg: rankStyle.badgeBgHex, color: rankStyle.badgeTextHex }),
          createTableCell(g.group, { widthPercent: 25, align: AlignmentType.LEFT, bold: true, bg: groupColor.accentBgHex, color: groupColor.textHex }),
          createTableCell(`${g.score} điểm`, { widthPercent: 20, align: AlignmentType.CENTER, bold: true, bg: groupColor.bgHex, color: groupColor.textHex }),
          createTableCell(g.violationsCount.toString(), { widthPercent: 15, align: AlignmentType.CENTER, bg: groupColor.bgHex }),
          createTableCell(g.achievementsCount.toString(), { widthPercent: 15, align: AlignmentType.CENTER, bg: groupColor.bgHex }),
          createTableCell(evalText, { widthPercent: 15, align: AlignmentType.CENTER, bold: true, bg: groupColor.bgHex, color: groupColor.textHex }),
        ],
      });
    });

    // Attendance breakdown rows for Section 3
    const weekAttendanceItems =
      report.attendanceDetails && report.attendanceDetails.length > 0
        ? report.attendanceDetails
        : attendance
            .filter(
              (at) =>
                at.date >= report.startDate &&
                at.date <= report.endDate &&
                at.status !== 'present'
            )
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((at) => {
              const st = students.find((s) => s.id === at.studentId);
              const pen =
                at.penaltyApplied !== undefined
                  ? Math.abs(at.penaltyApplied)
                  : at.status === 'unexcused'
                  ? 10
                  : at.status === 'late'
                  ? at.lateMinutes && at.lateMinutes > 15
                    ? 3
                    : 2
                  : 0;
              return {
                date: at.date,
                session: (at.session || 'morning') as 'morning' | 'afternoon',
                studentId: at.studentId,
                studentName: st?.fullName || 'Học sinh',
                studentCode: st?.studentCode || '',
                group: st?.group || 'Tổ 1',
                status: at.status as 'late' | 'excused' | 'unexcused',
                lateMinutes: at.lateMinutes,
                reason: at.reason || '',
                penalty: pen,
                note: '',
              };
            });

    const attendanceTableRows =
      weekAttendanceItems.length === 0
        ? [
            new TableRow({
              children: [
                createTableCell('1', 5, AlignmentType.CENTER),
                createTableCell('Toàn tuần', 15, AlignmentType.CENTER),
                createTableCell('-', 10, AlignmentType.CENTER),
                createTableCell('Toàn bộ học sinh lớp ' + classInfo.name, 20, AlignmentType.LEFT, true),
                createTableCell('Cả lớp', 8, AlignmentType.CENTER),
                createTableCell('100% Chuyên cần', 15, AlignmentType.CENTER, true),
                createTableCell('Đi học đúng giờ, đầy đủ, không vắng', 15, AlignmentType.LEFT),
                createTableCell('0đ', 6, AlignmentType.CENTER),
                createTableCell('Biểu dương nề nếp chuyên cần trước toàn trường', 16, AlignmentType.LEFT),
              ],
            }),
          ]
        : weekAttendanceItems.map((item, idx) => {
            const sessionText = item.session === 'afternoon' ? 'Chiều' : 'Sáng';
            const statusText =
              item.status === 'unexcused'
                ? 'Vắng không phép'
                : item.status === 'late'
                ? `Đi học muộn${item.lateMinutes ? ` (${item.lateMinutes}p)` : ''}`
                : 'Vắng có phép';
            const penaltyText = item.penalty > 0 ? `-${item.penalty}đ` : '0đ';
            const teacherAction =
              item.status === 'unexcused'
                ? 'Liên hệ phụ huynh, nhắc nhở trước lớp'
                : item.status === 'late'
                ? 'Nhắc nhở nề nếp đầu giờ, trừ điểm tổ'
                : 'Đã nhận đơn xin phép của phụ huynh';

            const attGroupColor = getGroupColorStyle(item.group);
            return new TableRow({
              children: [
                createTableCell((idx + 1).toString(), { widthPercent: 5, align: AlignmentType.CENTER, bg: attGroupColor.bgHex }),
                createTableCell(`${item.date} (${sessionText})`, { widthPercent: 15, align: AlignmentType.CENTER, bg: attGroupColor.bgHex }),
                createTableCell(item.studentCode, { widthPercent: 10, align: AlignmentType.CENTER, bg: attGroupColor.bgHex }),
                createTableCell(item.studentName, { widthPercent: 20, align: AlignmentType.LEFT, bold: true, bg: attGroupColor.bgHex }),
                createTableCell(item.group, { widthPercent: 8, align: AlignmentType.CENTER, bold: true, bg: attGroupColor.accentBgHex, color: attGroupColor.textHex }),
                createTableCell(statusText, { widthPercent: 15, align: AlignmentType.CENTER, bg: attGroupColor.bgHex }),
                createTableCell(item.reason || 'Theo quy chế QĐ 88', { widthPercent: 15, align: AlignmentType.LEFT, bg: attGroupColor.bgHex }),
                createTableCell(penaltyText, { widthPercent: 6, align: AlignmentType.CENTER, bold: true, color: 'B91C1C', bg: attGroupColor.bgHex }),
                createTableCell(teacherAction, { widthPercent: 16, align: AlignmentType.LEFT, bg: attGroupColor.bgHex }),
              ],
            });
          });

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: {
                top: convertInchesToTwip(0.8),
                right: convertInchesToTwip(0.8),
                bottom: convertInchesToTwip(0.8),
                left: convertInchesToTwip(0.9),
              },
            },
          },
          children: [
            // Header table (Quốc hiệu tiêu ngữ & Trường lớp)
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
                            new TextRun({ text: (school.name || 'TRƯỜNG THPT QUỐC THÁI').toUpperCase(), bold: true, size: 20, font: 'Times New Roman' }),
                          ],
                        }),
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [
                            new TextRun({ text: `SỞ GD&ĐT AN GIANG - LỚP ${classInfo.name}`, bold: true, size: 18, font: 'Times New Roman' }),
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
                            new TextRun({ text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', bold: true, size: 20, font: 'Times New Roman' }),
                          ],
                        }),
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [
                            new TextRun({ text: 'Độc lập - Tự do - Hạnh phúc', bold: true, size: 19, font: 'Times New Roman' }),
                          ],
                        }),
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [
                            new TextRun({ text: '-----------------------', size: 18, font: 'Times New Roman' }),
                          ],
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),

            new Paragraph({ text: '', spacing: { before: 180, after: 120 } }),

            // Title
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: `BÁO CÁO THI ĐUA NỀ NẾP ${report.title.toUpperCase()}`,
                  bold: true,
                  size: 26,
                  font: 'Times New Roman',
                  color: '1E3A8A',
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: `(Thời gian: ${report.dateRangeText} - Năm học ${classInfo.academicYear} - Chủ đề: ${report.theme || 'Ổn định nề nếp thi đua'})`,
                  italics: true,
                  size: 20,
                  font: 'Times New Roman',
                }),
              ],
            }),

            new Paragraph({ text: '', spacing: { before: 120, after: 120 } }),

            new Paragraph({
              children: [
                new TextRun({ text: 'Kính gửi: ', bold: true, size: 21, font: 'Times New Roman' }),
                new TextRun({ text: 'Ban Giám Hiệu & Ban Chấp Hành Đoàn Trường THPT Quốc Thái', bold: true, size: 21, font: 'Times New Roman' }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: `- Giáo viên chủ nhiệm: Thầy ${classInfo.homeroomTeacher || 'Võ Văn Triết'} | Sĩ số: ${students.length} học sinh | Tỷ lệ chuyên cần: ${report.attendanceRate}%`,
                  size: 20,
                  font: 'Times New Roman',
                }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: `- Tình hình nề nếp: Đi học muộn: ${report.lateCount || 0} lượt | Vắng học: ${report.totalAbsents || 0} lượt (${report.excusedAbsents || 0} có phép, ${report.unexcusedAbsents || 0} không phép) | Điểm TB: ${report.avgScore}đ | Dẫn đầu: ${report.leadingGroup}`,
                  size: 20,
                  font: 'Times New Roman',
                }),
              ],
            }),

            new Paragraph({ text: '', spacing: { before: 140, after: 80 } }),

            // Section 1
            new Paragraph({
              children: [
                new TextRun({ text: 'I. KẾT QUẢ THI ĐUA 4 TỔ TRONG TUẦN', bold: true, size: 22, font: 'Times New Roman', color: '1E3A8A' }),
              ],
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  tableHeader: true,
                  children: [
                    createTableHeaderCell('Hạng', 10),
                    createTableHeaderCell('Tổ', 25),
                    createTableHeaderCell('Điểm Tuần', 20),
                    createTableHeaderCell('Số Vi Phạm', 15),
                    createTableHeaderCell('Số Khen Thưởng', 15),
                    createTableHeaderCell('Xếp Loại', 15),
                  ],
                }),
                ...groupTableRows,
              ],
            }),

            new Paragraph({ text: '', spacing: { before: 200, after: 80 } }),

            // Section 2
            new Paragraph({
              children: [
                new TextRun({
                  text: `II. BẢNG TỔNG HỢP CỘNG / TRỪ ĐIỂM CHI TIẾT TOÀN BỘ ${students.length} HỌC SINH LỚP ${classInfo.name} (BÁO CÁO BGH)`,
                  bold: true,
                  size: 22,
                  font: 'Times New Roman',
                  color: '1E3A8A',
                }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: 'Điểm tổng kết = Điểm khởi điểm (100đ) - Điểm trừ vi phạm/chuyên cần + Điểm thưởng thành tích',
                  italics: true,
                  size: 19,
                  font: 'Times New Roman',
                }),
              ],
            }),
            new Paragraph({ text: '', spacing: { before: 60, after: 60 } }),

            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                tableHeaderRow,
                ...studentTableRows,
              ],
            }),

            new Paragraph({ text: '', spacing: { before: 200, after: 80 } }),

            // Section 3: Attendance Breakdown Table
            new Paragraph({
              children: [
                new TextRun({ text: 'III. BẢNG THỐNG KÊ CHI TIẾT HỌC SINH ĐI TRỄ & VẮNG HỌC TRONG TUẦN (BÁO CÁO BAN GIÁM HIỆU)', bold: true, size: 22, font: 'Times New Roman', color: '1E3A8A' }),
              ],
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  tableHeader: true,
                  children: [
                    createTableHeaderCell('STT', 5),
                    createTableHeaderCell('Ngày & Buổi', 15),
                    createTableHeaderCell('Mã HS', 10),
                    createTableHeaderCell('Họ và Tên', 20),
                    createTableHeaderCell('Tổ', 8),
                    createTableHeaderCell('Tình Trạng Nề Nếp', 15),
                    createTableHeaderCell('Lý Do / Ghi Nhận', 15),
                    createTableHeaderCell('Điểm Trừ', 6),
                    createTableHeaderCell('Biện Pháp Xử Lý Của GVCN', 16),
                  ],
                }),
                ...attendanceTableRows,
              ],
            }),

            new Paragraph({ text: '', spacing: { before: 200, after: 80 } }),

            // Section 4
            new Paragraph({
              children: [
                new TextRun({ text: 'IV. NHẬN XÉT CỦA GIÁO VIÊN CHỦ NHIỆM & KIẾN NGHỊ VỚI BGH', bold: true, size: 22, font: 'Times New Roman', color: '1E3A8A' }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({ text: '1. Nhận xét chung: ', bold: true, size: 20, font: 'Times New Roman' }),
                new TextRun({ text: report.teacherFeedback || 'Nề nếp lớp ổn định, các tổ chấp hành tốt các quy định của nhà trường.', size: 20, font: 'Times New Roman' }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({ text: '2. Ưu điểm nổi bật: ', bold: true, size: 20, font: 'Times New Roman' }),
                new TextRun({ text: report.strengths || 'Đa số các em học sinh có ý thức học tập tốt, đi học đúng giờ, mặc đúng đồng phục.', size: 20, font: 'Times New Roman' }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({ text: '3. Tồn tại, hạn chế: ', bold: true, size: 20, font: 'Times New Roman' }),
                new TextRun({ text: report.weaknesses || 'Còn một vài trường hợp cá biệt chưa chú ý trong giờ học, đã được nhắc nhở kiểm điểm.', size: 20, font: 'Times New Roman' }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({ text: '4. Phương hướng, kế hoạch tuần tới: ', bold: true, size: 20, font: 'Times New Roman' }),
                new TextRun({ text: report.nextWeekPlan || 'Tiếp tục duy trì nề nếp 15 phút đầu giờ, đẩy mạnh phong trào hoa điểm mười thi đua chào mừng ngày lễ.', size: 20, font: 'Times New Roman' }),
              ],
            }),

            new Paragraph({ text: '', spacing: { before: 240, after: 120 } }),

            // Signatures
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
                      width: { size: 50, type: WidthType.PERCENTAGE },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [
                            new TextRun({ text: 'BAN GIÁM HIỆU PHÊ DUYỆT\n', bold: true, size: 21, font: 'Times New Roman' }),
                            new TextRun({ text: '(Ký, ghi rõ họ tên và đóng dấu)\n\n\n\n\n', italics: true, size: 19, font: 'Times New Roman' }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      width: { size: 50, type: WidthType.PERCENTAGE },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [
                            new TextRun({ text: 'GIÁO VIÊN CHỦ NHIỆM\n', bold: true, size: 21, font: 'Times New Roman' }),
                            new TextRun({ text: '(Ký và ghi rõ họ tên)\n\n\n\n', italics: true, size: 19, font: 'Times New Roman' }),
                            new TextRun({ text: `Thầy ${classInfo.homeroomTeacher || 'Võ Văn Triết'}`, bold: true, size: 22, font: 'Times New Roman' }),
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

    return await Packer.toBlob(doc);
  },

  /**
   * Tải về file Word Báo cáo Tuần gửi BGH
   */
  async downloadWeeklyBGHReportWord(
    report: WeeklyReport,
    students: Student[],
    classInfo: ClassInfo,
    school: School,
    attendance: AttendanceRecord[] = []
  ) {
    try {
      const blob = await this.generateWeeklyBGHReportDoc(report, students, classInfo, school, attendance);
      const filename = `Bao_Cao_${report.title.replace(/\s+/g, '_')}_Lop_${classInfo.name}_Gui_BGH.docx`;
      this.triggerBrowserDownload(blob, filename);
    } catch (err) {
      console.error('Lỗi khi xuất file Word Báo Cáo BGH:', err);
    }
  },

  /**
   * Tạo văn bản Word Báo Cáo Thi Đua Tháng & Giai Đoạn (Từ Tuần ... Đến Tuần ...) Gửi Ban Giám Hiệu & Đoàn Trường
   */
  async generateMonthlyBGHReportDoc(
    report: MonthlyReport,
    students: Student[],
    classInfo: ClassInfo,
    school: School,
    attendance: AttendanceRecord[] = []
  ): Promise<Blob> {
    const studentScores = report.studentMonthlyScores || [];

    // Helper for DOB format
    const formatDobHelper = (dobStr?: string): string => {
      if (!dobStr) return '';
      if (dobStr.includes('/')) return dobStr;
      const parts = dobStr.split('-');
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
      }
      return dobStr;
    };

    // Header cells for student table
    const tableHeaderRow = new TableRow({
      tableHeader: true,
      children: [
        createTableHeaderCell('STT', 5),
        createTableHeaderCell('Họ và Tên', 22),
        createTableHeaderCell('Ngày Sinh', 11),
        createTableHeaderCell('Phái', 6),
        createTableHeaderCell('Tổ', 6),
        createTableHeaderCell('ĐK', 6),
        createTableHeaderCell('Thưởng (+)', 8),
        createTableHeaderCell('Trừ (-)', 8),
        createTableHeaderCell('Điểm Tháng', 9),
        createTableHeaderCell('Xếp Loại', 8),
        createTableHeaderCell('Chi Tiết Kỷ Luật & Khen Thưởng', 11),
      ],
    });

    // Student rows
    const studentTableRows = studentScores.map((s, idx) => {
      const st = students.find((item) => item.id === s.studentId || item.studentCode === s.studentCode);
      const dobText = formatDobHelper(st?.dob || s.dob);
      const genderText = st?.gender || s.gender || 'Nam';

      const notesList: string[] = [];
      if (s.violations && s.violations.length > 0) {
        s.violations.forEach((v) => notesList.push(`${v.type} (-${v.pointsDeducted}đ)`));
      }
      if (s.attendancePenalties && s.attendancePenalties.length > 0) {
        s.attendancePenalties.forEach((p) => notesList.push(`${p.status}${p.penalty > 0 ? ` (-${p.penalty}đ)` : ''}`));
      }
      if (s.achievements && s.achievements.length > 0) {
        s.achievements.forEach((a) => notesList.push(`${a.title} (+${a.pointsBonus}đ)`));
      }
      const noteStr = notesList.length > 0 ? notesList.join('; ') : 'Nề nếp tốt, không vi phạm';

      const groupColor = getGroupColorStyle(s.group);
      const rankStyle = getStudentRankColorStyle(s.rank || idx + 1);

      return new TableRow({
        children: [
          createTableCell((idx + 1).toString(), { widthPercent: 5, align: AlignmentType.CENTER, bold: true, bg: rankStyle.badgeBgHex, color: rankStyle.badgeTextHex }),
          createTableCell(s.fullName, { widthPercent: 22, align: AlignmentType.LEFT, bold: true, bg: rankStyle.bgHex, color: rankStyle.textHex }),
          createTableCell(dobText, { widthPercent: 11, align: AlignmentType.CENTER, bg: groupColor.bgHex }),
          createTableCell(genderText, { widthPercent: 6, align: AlignmentType.CENTER, bg: groupColor.bgHex }),
          createTableCell(s.group, { widthPercent: 6, align: AlignmentType.CENTER, bold: true, bg: groupColor.accentBgHex, color: groupColor.textHex }),
          createTableCell(s.baseScore.toString(), { widthPercent: 6, align: AlignmentType.CENTER, bg: groupColor.bgHex }),
          createTableCell(s.bonuses > 0 ? `+${s.bonuses}` : '0', { widthPercent: 8, align: AlignmentType.CENTER, bold: s.bonuses > 0, color: s.bonuses > 0 ? '047857' : '334155', bg: groupColor.bgHex }),
          createTableCell(s.deductions > 0 ? `-${s.deductions}` : '0', { widthPercent: 8, align: AlignmentType.CENTER, bold: s.deductions > 0, color: s.deductions > 0 ? 'B91C1C' : '334155', bg: groupColor.bgHex }),
          createTableCell(`${s.weeklyScore}đ`, { widthPercent: 9, align: AlignmentType.CENTER, bold: true, bg: rankStyle.bgHex, color: rankStyle.textHex }),
          createTableCell(s.rating, { widthPercent: 8, align: AlignmentType.CENTER, bold: true, bg: groupColor.bgHex, color: groupColor.textHex }),
          createTableCell(noteStr, { widthPercent: 11, align: AlignmentType.LEFT, bg: groupColor.bgHex }),
        ],
      });
    });

    // 4 Groups Table Rows
    const groupTableRows = report.groupScores.map((g) => {
      const evalText = g.rank === 1 ? 'Xuất sắc (Hạng 1)' : g.rank === 2 ? 'Tốt (Hạng 2)' : g.rank === 3 ? 'Khá (Hạng 3)' : 'Cần cố gắng (Hạng 4)';
      const groupColor = getGroupColorStyle(g.group);
      const rankStyle = getStudentRankColorStyle(g.rank);
      return new TableRow({
        children: [
          createTableCell(g.rank.toString(), { widthPercent: 10, align: AlignmentType.CENTER, bold: true, bg: rankStyle.badgeBgHex, color: rankStyle.badgeTextHex }),
          createTableCell(g.group, { widthPercent: 25, align: AlignmentType.LEFT, bold: true, bg: groupColor.accentBgHex, color: groupColor.textHex }),
          createTableCell(`${g.score} điểm`, { widthPercent: 20, align: AlignmentType.CENTER, bold: true, bg: groupColor.bgHex, color: groupColor.textHex }),
          createTableCell(g.violationsCount.toString(), { widthPercent: 15, align: AlignmentType.CENTER, bg: groupColor.bgHex }),
          createTableCell(g.achievementsCount.toString(), { widthPercent: 15, align: AlignmentType.CENTER, bg: groupColor.bgHex }),
          createTableCell(evalText, { widthPercent: 15, align: AlignmentType.CENTER, bold: true, bg: groupColor.bgHex, color: groupColor.textHex }),
        ],
      });
    });

    // Attendance breakdown items
    const monthAttendanceItems =
      report.attendanceDetails && report.attendanceDetails.length > 0
        ? report.attendanceDetails
        : attendance
            .filter(
              (at) =>
                at.date >= report.startDate &&
                at.date <= report.endDate &&
                at.status !== 'present'
            )
            .sort((a, b) => a.date.localeCompare(b.date))
            .map((at) => {
              const st = students.find((s) => s.id === at.studentId || s.studentCode === at.studentId);
              const pen =
                at.penaltyApplied !== undefined
                  ? Math.abs(at.penaltyApplied)
                  : at.status === 'unexcused'
                  ? 10
                  : at.status === 'late'
                  ? at.lateMinutes && at.lateMinutes > 15
                    ? 3
                    : 2
                  : 0;
              return {
                date: at.date,
                session: (at.session || 'morning') as 'morning' | 'afternoon',
                studentId: at.studentId,
                studentName: st?.fullName || 'Học sinh',
                studentCode: st?.studentCode || '',
                group: st?.group || 'Tổ 1',
                status: at.status as 'late' | 'excused' | 'unexcused',
                lateMinutes: at.lateMinutes,
                reason: at.reason || '',
                penalty: pen,
                note: '',
              };
            });

    const attendanceTableRows =
      monthAttendanceItems.length === 0
        ? [
            new TableRow({
              children: [
                createTableCell('1', 5, AlignmentType.CENTER),
                createTableCell('Toàn giai đoạn', 15, AlignmentType.CENTER),
                createTableCell('-', 10, AlignmentType.CENTER),
                createTableCell('Toàn bộ học sinh lớp ' + classInfo.name, 20, AlignmentType.LEFT, true),
                createTableCell('Cả lớp', 8, AlignmentType.CENTER),
                createTableCell('100% Chuyên cần', 15, AlignmentType.CENTER, true),
                createTableCell('Đi học đúng giờ, đầy đủ, không vắng', 15, AlignmentType.LEFT),
                createTableCell('0đ', 6, AlignmentType.CENTER),
                createTableCell('Biểu dương nề nếp chuyên cần trước toàn trường', 16, AlignmentType.LEFT),
              ],
            }),
          ]
        : monthAttendanceItems.map((item, idx) => {
            const sessionText = item.session === 'afternoon' ? 'Chiều' : 'Sáng';
            const statusText =
              item.status === 'unexcused'
                ? 'Vắng không phép'
                : item.status === 'late'
                ? `Đi học muộn${item.lateMinutes ? ` (${item.lateMinutes}p)` : ''}`
                : 'Vắng có phép';
            const penaltyText = item.penalty > 0 ? `-${item.penalty}đ` : '0đ';
            const teacherAction =
              item.status === 'unexcused'
                ? 'Liên hệ phụ huynh, nhắc nhở trước lớp'
                : item.status === 'late'
                ? 'Nhắc nhở nề nếp đầu giờ, trừ điểm tổ'
                : 'Đã nhận đơn xin phép của phụ huynh';

            const attGroupColor = getGroupColorStyle(item.group);
            return new TableRow({
              children: [
                createTableCell((idx + 1).toString(), { widthPercent: 5, align: AlignmentType.CENTER, bg: attGroupColor.bgHex }),
                createTableCell(`${item.date} (${sessionText})`, { widthPercent: 15, align: AlignmentType.CENTER, bg: attGroupColor.bgHex }),
                createTableCell(item.studentCode, { widthPercent: 10, align: AlignmentType.CENTER, bg: attGroupColor.bgHex }),
                createTableCell(item.studentName, { widthPercent: 20, align: AlignmentType.LEFT, bold: true, bg: attGroupColor.bgHex }),
                createTableCell(item.group, { widthPercent: 8, align: AlignmentType.CENTER, bold: true, bg: attGroupColor.accentBgHex, color: attGroupColor.textHex }),
                createTableCell(statusText, { widthPercent: 15, align: AlignmentType.CENTER, bg: attGroupColor.bgHex }),
                createTableCell(item.reason || 'Theo quy chế QĐ 88', { widthPercent: 15, align: AlignmentType.LEFT, bg: attGroupColor.bgHex }),
                createTableCell(penaltyText, { widthPercent: 6, align: AlignmentType.CENTER, bold: true, color: 'B91C1C', bg: attGroupColor.bgHex }),
                createTableCell(teacherAction, { widthPercent: 16, align: AlignmentType.LEFT, bg: attGroupColor.bgHex }),
              ],
            });
          });

    const doc = new Document({
      sections: [
        {
          properties: {
            page: {
              margin: {
                top: convertInchesToTwip(0.8),
                right: convertInchesToTwip(0.8),
                bottom: convertInchesToTwip(0.8),
                left: convertInchesToTwip(0.9),
              },
            },
          },
          children: [
            // Header table (Quốc hiệu tiêu ngữ & Trường lớp)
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
                            new TextRun({ text: (school.name || 'TRƯỜNG THPT QUỐC THÁI').toUpperCase(), bold: true, size: 20, font: 'Times New Roman' }),
                          ],
                        }),
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [
                            new TextRun({ text: `SỞ GD&ĐT AN GIANG - LỚP ${classInfo.name}`, bold: true, size: 18, font: 'Times New Roman' }),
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
                            new TextRun({ text: 'CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', bold: true, size: 20, font: 'Times New Roman' }),
                          ],
                        }),
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [
                            new TextRun({ text: 'Độc lập - Tự do - Hạnh phúc', bold: true, size: 19, font: 'Times New Roman' }),
                          ],
                        }),
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [
                            new TextRun({ text: '-----------------------', size: 18, font: 'Times New Roman' }),
                          ],
                        }),
                      ],
                    }),
                  ],
                }),
              ],
            }),

            new Paragraph({ text: '', spacing: { before: 180, after: 120 } }),

            // Title
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: `BÁO CÁO THI ĐUA NỀ NẾP ${report.title.toUpperCase()}`,
                  bold: true,
                  size: 26,
                  font: 'Times New Roman',
                  color: '1E3A8A',
                }),
              ],
            }),
            new Paragraph({
              alignment: AlignmentType.CENTER,
              children: [
                new TextRun({
                  text: `(Thời gian: ${report.dateRangeText} - Từ Tuần ${report.startWeek} đến Tuần ${report.endWeek} - Năm học ${classInfo.academicYear})`,
                  italics: true,
                  size: 20,
                  font: 'Times New Roman',
                }),
              ],
            }),

            new Paragraph({ text: '', spacing: { before: 120, after: 120 } }),

            new Paragraph({
              children: [
                new TextRun({ text: 'Kính gửi: ', bold: true, size: 21, font: 'Times New Roman' }),
                new TextRun({ text: 'Ban Giám Hiệu & Ban Chấp Hành Đoàn Trường THPT Quốc Thái', bold: true, size: 21, font: 'Times New Roman' }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: `- Giáo viên chủ nhiệm: Thầy ${classInfo.homeroomTeacher || 'Võ Văn Triết'} | Sĩ số: ${students.length} học sinh | Tỷ lệ chuyên cần: ${report.attendanceRate}%`,
                  size: 20,
                  font: 'Times New Roman',
                }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({
                  text: `- Tình hình nề nếp tháng: Đi học muộn: ${report.lateCount || 0} lượt | Vắng học: ${report.totalAbsents || 0} lượt (${report.excusedAbsents || 0} có phép, ${report.unexcusedAbsents || 0} không phép) | Điểm TB: ${report.avgScore}đ | Dẫn đầu: ${report.leadingGroup}`,
                  size: 20,
                  font: 'Times New Roman',
                }),
              ],
            }),

            new Paragraph({ text: '', spacing: { before: 140, after: 80 } }),

            // Section 1
            new Paragraph({
              children: [
                new TextRun({ text: `I. KẾT QUẢ THI ĐUA 4 TỔ TRONG GIAI ĐOẠN (TUẦN ${report.startWeek} - TUẦN ${report.endWeek})`, bold: true, size: 22, font: 'Times New Roman', color: '1E3A8A' }),
              ],
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  tableHeader: true,
                  children: [
                    createTableHeaderCell('Hạng', 10),
                    createTableHeaderCell('Tổ', 25),
                    createTableHeaderCell('Điểm Tháng', 20),
                    createTableHeaderCell('Số Vi Phạm', 15),
                    createTableHeaderCell('Số Khen Thưởng', 15),
                    createTableHeaderCell('Xếp Loại', 15),
                  ],
                }),
                ...groupTableRows,
              ],
            }),

            new Paragraph({ text: '', spacing: { before: 200, after: 80 } }),

            // Section 2
            new Paragraph({
              children: [
                new TextRun({
                  text: `II. BẢNG TỔNG HỢP CỘNG / TRỪ ĐIỂM CHI TIẾT TOÀN BỘ ${students.length} HỌC SINH LỚP ${classInfo.name} (BÁO CÁO THÁNG BGH)`,
                  bold: true,
                  size: 22,
                  font: 'Times New Roman',
                  color: '1E3A8A',
                }),
              ],
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [tableHeaderRow, ...studentTableRows],
            }),

            new Paragraph({ text: '', spacing: { before: 200, after: 80 } }),

            // Section 3
            new Paragraph({
              children: [
                new TextRun({
                  text: `III. THỐNG KÊ CHI TIẾT CÁC TRƯỜNG HỢP ĐI MUỘN & VẮNG HỌC (TỪ TUẦN ${report.startWeek} ĐẾN TUẦN ${report.endWeek})`,
                  bold: true,
                  size: 22,
                  font: 'Times New Roman',
                  color: '1E3A8A',
                }),
              ],
            }),
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                new TableRow({
                  tableHeader: true,
                  children: [
                    createTableHeaderCell('STT', 5),
                    createTableHeaderCell('Ngày & Buổi', 15),
                    createTableHeaderCell('Mã HS', 10),
                    createTableHeaderCell('Họ và Tên', 20),
                    createTableHeaderCell('Tổ', 8),
                    createTableHeaderCell('Tình Trạng Nề Nếp', 15),
                    createTableHeaderCell('Lý Do / Ghi Nhận', 15),
                    createTableHeaderCell('Điểm Trừ', 6),
                    createTableHeaderCell('Biện Pháp Xử Lý Của GVCN', 16),
                  ],
                }),
                ...attendanceTableRows,
              ],
            }),

            new Paragraph({ text: '', spacing: { before: 200, after: 80 } }),

            // Section 4
            new Paragraph({
              children: [
                new TextRun({ text: 'IV. NHẬN XÉT CỦA GIÁO VIÊN CHỦ NHIỆM & PHƯƠNG HƯỚNG THÁNG TỚI', bold: true, size: 22, font: 'Times New Roman', color: '1E3A8A' }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({ text: '1. Nhận xét chung: ', bold: true, size: 20, font: 'Times New Roman' }),
                new TextRun({ text: report.teacherFeedback || 'Nề nếp lớp ổn định, các tổ chấp hành tốt các quy định của nhà trường.', size: 20, font: 'Times New Roman' }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({ text: '2. Ưu điểm nổi bật: ', bold: true, size: 20, font: 'Times New Roman' }),
                new TextRun({ text: report.strengths || 'Đa số các em học sinh có ý thức học tập tốt, đi học đúng giờ, mặc đúng đồng phục.', size: 20, font: 'Times New Roman' }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({ text: '3. Tồn tại, hạn chế: ', bold: true, size: 20, font: 'Times New Roman' }),
                new TextRun({ text: report.weaknesses || 'Còn một vài trường hợp cá biệt chưa chú ý trong giờ học, đã được nhắc nhở kiểm điểm.', size: 20, font: 'Times New Roman' }),
              ],
            }),
            new Paragraph({
              children: [
                new TextRun({ text: '4. Kế hoạch tháng tiếp theo: ', bold: true, size: 20, font: 'Times New Roman' }),
                new TextRun({ text: report.nextMonthPlan || 'Tiếp tục duy trì nề nếp 15 phút đầu giờ, đẩy mạnh phong trào hoa điểm mười thi đua chào mừng ngày lễ.', size: 20, font: 'Times New Roman' }),
              ],
            }),

            new Paragraph({ text: '', spacing: { before: 240, after: 120 } }),

            // Signatures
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
                      width: { size: 50, type: WidthType.PERCENTAGE },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [
                            new TextRun({ text: 'BAN GIÁM HIỆU PHÊ DUYỆT\n', bold: true, size: 21, font: 'Times New Roman' }),
                            new TextRun({ text: '(Ký, ghi rõ họ tên và đóng dấu)\n\n\n\n\n', italics: true, size: 19, font: 'Times New Roman' }),
                          ],
                        }),
                      ],
                    }),
                    new TableCell({
                      width: { size: 50, type: WidthType.PERCENTAGE },
                      children: [
                        new Paragraph({
                          alignment: AlignmentType.CENTER,
                          children: [
                            new TextRun({ text: 'GIÁO VIÊN CHỦ NHIỆM\n', bold: true, size: 21, font: 'Times New Roman' }),
                            new TextRun({ text: '(Ký và ghi rõ họ tên)\n\n\n\n', italics: true, size: 19, font: 'Times New Roman' }),
                            new TextRun({ text: `Thầy ${classInfo.homeroomTeacher || 'Võ Văn Triết'}`, bold: true, size: 22, font: 'Times New Roman' }),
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

    return await Packer.toBlob(doc);
  },

  /**
   * Tải về file Word Báo cáo Tháng gửi BGH
   */
  async downloadMonthlyBGHReportWord(
    report: MonthlyReport,
    students: Student[],
    classInfo: ClassInfo,
    school: School,
    attendance: AttendanceRecord[] = []
  ) {
    try {
      const blob = await this.generateMonthlyBGHReportDoc(report, students, classInfo, school, attendance);
      const filename = `Bao_Cao_${report.title.replace(/\s+/g, '_').replace(/[\/\(\)]/g, '_')}_Lop_${classInfo.name}_Gui_BGH.docx`;
      this.triggerBrowserDownload(blob, filename);
    } catch (err) {
      console.error('Lỗi khi xuất file Word Báo Cáo Tháng BGH:', err);
    }
  },
};
