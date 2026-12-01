export interface DateDropdownOption {
  value: string;
  label: string;
}

export function getCommonDateOptions(selectedDate?: string): DateDropdownOption[] {
  const options: DateDropdownOption[] = [];
  const now = new Date();

  const formatDate = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const getDayName = (d: Date) => {
    const days = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
    return days[d.getDay()];
  };

  const formatDisplay = (d: Date) => {
    const day = String(d.getDate()).padStart(2, '0');
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const y = d.getFullYear();
    return `${day}/${m}/${y}`;
  };

  // 1. Hôm nay
  const todayStr = formatDate(now);
  options.push({
    value: todayStr,
    label: `Hôm nay (${getDayName(now)}, ${formatDisplay(now)})`,
  });

  // 2. Hôm qua
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayStr = formatDate(yesterday);
  options.push({
    value: yesterdayStr,
    label: `Hôm qua (${getDayName(yesterday)}, ${formatDisplay(yesterday)})`,
  });

  // 3. Các ngày trong tuần học hiện tại (Thứ Hai đến Thứ Bảy)
  const currentDay = now.getDay();
  const distanceToMonday = currentDay === 0 ? -6 : 1 - currentDay;
  const monday = new Date(now);
  monday.setDate(now.getDate() + distanceToMonday);

  for (let i = 0; i < 6; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const dStr = formatDate(d);
    if (dStr !== todayStr && dStr !== yesterdayStr) {
      options.push({
        value: dStr,
        label: `${getDayName(d)} (${formatDisplay(d)})`,
      });
    }
  }

  // 4. Nếu selectedDate không nằm trong danh sách sẵn có thì thêm lên đầu
  if (selectedDate && !options.some((o) => o.value === selectedDate)) {
    const parts = selectedDate.split('-');
    if (parts.length === 3) {
      const y = Number(parts[0]);
      const m = Number(parts[1]);
      const day = Number(parts[2]);
      if (!isNaN(y) && !isNaN(m) && !isNaN(day)) {
        const d = new Date(y, m - 1, day);
        options.unshift({
          value: selectedDate,
          label: `Ngày đã chọn: ${getDayName(d)} (${formatDisplay(d)})`,
        });
      }
    }
  }

  return options;
}

export interface PresetBonusOption {
  pts: number;
  title: string;
  level: 'Lớp' | 'Trường' | 'Huyện' | 'Tỉnh';
  category: string;
}

export const PRESET_BONUS_OPTIONS: PresetBonusOption[] = [
  {
    pts: 1,
    title: 'Phát biểu xây dựng bài tích cực, trực nhật tốt (+1đ)',
    level: 'Lớp',
    category: 'Ý thức học tập',
  },
  {
    pts: 2,
    title: 'Đạt điểm 8, 9, 10 kiểm tra miệng hoặc 15 phút (+2đ)',
    level: 'Lớp',
    category: 'Ý thức học tập',
  },
  {
    pts: 2,
    title: 'Tự nguyện trực nhật, dọn vệ sinh lớp (Phục hồi điểm +2đ)',
    level: 'Lớp',
    category: 'Phục hồi sửa sai',
  },
  {
    pts: 3,
    title: 'Đạt điểm 9-10 kiểm tra 1 tiết, nhặt của rơi nộp lại (+3đ)',
    level: 'Lớp',
    category: 'Đạo đức, việc tốt',
  },
  {
    pts: 3,
    title: 'Tham gia tích cực phong trào, lao động công ích (+3đ)',
    level: 'Trường',
    category: 'Phong trào',
  },
  {
    pts: 3,
    title: 'Nhận nhiệm vụ hỗ trợ GV / tập thể lớp (Phục hồi điểm +3đ)',
    level: 'Lớp',
    category: 'Phục hồi sửa sai',
  },
  {
    pts: 5,
    title: 'Đạt giải phong trào cấp trường, gương người tốt việc tốt (+5đ)',
    level: 'Trường',
    category: 'Phong trào',
  },
  {
    pts: 10,
    title: 'Đạt giải HSG, STEM, KHKT, TDTT cấp Trường / Huyện (+10đ)',
    level: 'Trường',
    category: 'Học tập xuất sắc',
  },
  {
    pts: 15,
    title: 'Đạt giải cấp Tỉnh, Quốc gia (Mức thưởng tối đa tháng) (+15đ)',
    level: 'Tỉnh',
    category: 'Giải thưởng cao cấp',
  },
];

export interface PresetPenaltyOption {
  pts: number;
  type: string;
  content: string;
  action: string;
}

export const PRESET_PENALTY_OPTIONS: PresetPenaltyOption[] = [
  {
    pts: 2,
    type: 'Trễ học tập trung',
    content: 'Trễ học giờ tập trung đầu tuần / trực cổng (-2đ) [Đoàn trường trực cổng]',
    action: 'Nhắc nhở trước lớp',
  },
  {
    pts: 2,
    type: 'Mất trật tự trong giờ',
    content: 'Mất trật tự trong giờ học (-2đ/lần) [Sổ đầu bài]',
    action: 'Nhắc nhở trước lớp',
  },
  {
    pts: 3,
    type: 'Trễ học vào lớp',
    content: 'Trễ học khi đã vào lớp (-3đ/lần) [Sổ đầu bài]',
    action: 'Nhắc nhở trước lớp',
  },
  {
    pts: 3,
    type: 'Không thuộc bài, làm việc riêng',
    content: 'Không thuộc bài, không chuẩn bị bài, làm việc riêng (-3đ/lần) [Sổ đầu bài]',
    action: 'Viết bản tự kiểm điểm',
  },
  {
    pts: 3,
    type: 'Sai đồng phục, tác phong',
    content: 'Sai đồng phục, tác phong, xả rác bừa bãi, khuyên tai (-3đ/lần)',
    action: 'Nhắc nhở trước lớp',
  },
  {
    pts: 5,
    type: 'Sử dụng ĐT trong giờ học',
    content: 'Sử dụng điện thoại sai quy định trong giờ học (-5đ/lần) [Sổ đầu bài]',
    action: 'Tạm giữ ĐT & viết kiểm điểm',
  },
  {
    pts: 5,
    type: 'Nói tục, chửi thề',
    content: 'Nói tục, chửi thề, gây mất trật tự (-5đ/lần)',
    action: 'Gặp trao đổi riêng sau giờ học',
  },
  {
    pts: 10,
    type: 'Vắng không phép',
    content: 'Vắng học không phép (-10đ/buổi) [Sổ đầu bài]',
    action: 'Liên hệ mời phụ huynh',
  },
  {
    pts: 10,
    type: 'Báo cáo sai họ tên / Không dừng lại',
    content: 'Báo cáo sai họ tên khi vi phạm nề nếp. Không dừng lại khi đội nề nếp kiểm tra (-10đ/lần) [Đoàn trường]',
    action: 'Viết bản tự kiểm điểm & Báo cáo Đoàn trường',
  },
  {
    pts: 20,
    type: 'Sử dụng ĐT giờ kiểm tra',
    content: 'Sử dụng điện thoại trong giờ kiểm tra (-20đ/lần) [Biên bản]',
    action: 'Lập biên bản vi phạm quy chế',
  },
  {
    pts: 50,
    type: 'Vô lễ, xúc phạm người khác',
    content: 'Vô lễ, xúc phạm giáo viên, nhân viên nhà trường (-50đ/lần) [Biên bản]',
    action: 'Báo cáo Ban Giám Hiệu',
  },
  {
    pts: 50,
    type: 'Vi phạm nghiêm trọng',
    content: 'Đánh nhau, vi phạm ATGT, thuốc lá, ma túy (-50đ/lần) [Biên bản]',
    action: 'Báo cáo Hội đồng kỷ luật BGH',
  },
];
