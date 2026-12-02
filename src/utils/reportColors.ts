export interface GroupColorStyle {
  rowBgClass: string;
  cardClass: string;
  badgeClass: string;
  titleClass: string;
  bgHex: string;
  accentBgHex: string;
  textHex: string;
  bgRgb: [number, number, number];
  textRgb: [number, number, number];
}

export interface RankColorStyle {
  badgeClass: string;
  nameTextClass: string;
  rowTintClass: string;
  bgHex: string;
  textHex: string;
  badgeBgHex: string;
  badgeTextHex: string;
  bgRgb: [number, number, number];
  textRgb: [number, number, number];
  badgeBgRgb: [number, number, number];
  badgeTextRgb: [number, number, number];
}

const GROUP_PALETTE: GroupColorStyle[] = [
  // Tổ 1 - Xanh Dương Nhạt (Sky Blue)
  {
    rowBgClass: 'bg-sky-50/75 hover:bg-sky-100/70',
    cardClass: 'bg-sky-50/90 border-sky-300',
    badgeClass: 'bg-sky-100 text-sky-900 border border-sky-300 font-bold',
    titleClass: 'text-sky-950',
    bgHex: 'E0F2FE',
    accentBgHex: 'BAE6FD',
    textHex: '0369A1',
    bgRgb: [224, 242, 254],
    textRgb: [3, 105, 161],
  },
  // Tổ 2 - Xanh Ngọc / Lá (Emerald)
  {
    rowBgClass: 'bg-emerald-50/75 hover:bg-emerald-100/70',
    cardClass: 'bg-emerald-50/90 border-emerald-300',
    badgeClass: 'bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold',
    titleClass: 'text-emerald-950',
    bgHex: 'DCFCE7',
    accentBgHex: 'BBF7D0',
    textHex: '047857',
    bgRgb: [220, 252, 231],
    textRgb: [4, 120, 87],
  },
  // Tổ 3 - Vàng Hổ Phách (Amber)
  {
    rowBgClass: 'bg-amber-50/75 hover:bg-amber-100/70',
    cardClass: 'bg-amber-50/90 border-amber-300',
    badgeClass: 'bg-amber-100 text-amber-900 border border-amber-300 font-bold',
    titleClass: 'text-amber-950',
    bgHex: 'FEF3C7',
    accentBgHex: 'FDE68A',
    textHex: 'B45309',
    bgRgb: [254, 243, 199],
    textRgb: [180, 83, 9],
  },
  // Tổ 4 - Tím Lavender (Violet)
  {
    rowBgClass: 'bg-violet-50/75 hover:bg-violet-100/70',
    cardClass: 'bg-violet-50/90 border-violet-300',
    badgeClass: 'bg-violet-100 text-violet-900 border border-violet-300 font-bold',
    titleClass: 'text-violet-950',
    bgHex: 'EDE9FE',
    accentBgHex: 'DDD6FE',
    textHex: '6D28D9',
    bgRgb: [237, 233, 254],
    textRgb: [109, 40, 217],
  },
  // Tổ 5+ Fallback - Hồng Nhạt (Rose)
  {
    rowBgClass: 'bg-rose-50/75 hover:bg-rose-100/70',
    cardClass: 'bg-rose-50/90 border-rose-300',
    badgeClass: 'bg-rose-100 text-rose-900 border border-rose-300 font-bold',
    titleClass: 'text-rose-950',
    bgHex: 'FFE4E6',
    accentBgHex: 'FECDD3',
    textHex: 'BE123C',
    bgRgb: [255, 228, 230],
    textRgb: [190, 18, 60],
  },
];

export function getGroupColorStyle(groupName?: string): GroupColorStyle {
  const raw = String(groupName || '').trim();
  const numMatch = raw.match(/(\d+)/);
  if (numMatch) {
    const idx = Math.max(0, parseInt(numMatch[1], 10) - 1) % GROUP_PALETTE.length;
    return GROUP_PALETTE[idx];
  }
  return GROUP_PALETTE[0];
}

export function getStudentRankColorStyle(rank: number): RankColorStyle {
  const r = Number(rank) || 99;
  if (r === 1) {
    return {
      badgeClass: 'bg-amber-400 text-amber-950 border border-amber-500 font-black shadow-xs',
      nameTextClass: 'text-amber-900 font-black',
      rowTintClass: 'bg-amber-50/90',
      bgHex: 'FEF3C7',
      textHex: '92400E',
      badgeBgHex: 'F59E0B',
      badgeTextHex: 'FFFFFF',
      bgRgb: [254, 243, 199],
      textRgb: [146, 64, 14],
      badgeBgRgb: [245, 158, 11],
      badgeTextRgb: [255, 255, 255],
    };
  }
  if (r === 2) {
    return {
      badgeClass: 'bg-blue-600 text-white border border-blue-700 font-black shadow-xs',
      nameTextClass: 'text-blue-900 font-extrabold',
      rowTintClass: 'bg-blue-50/85',
      bgHex: 'DBEAFE',
      textHex: '1E40AF',
      badgeBgHex: '2563EB',
      badgeTextHex: 'FFFFFF',
      bgRgb: [219, 234, 254],
      textRgb: [30, 64, 175],
      badgeBgRgb: [37, 99, 235],
      badgeTextRgb: [255, 255, 255],
    };
  }
  if (r === 3) {
    return {
      badgeClass: 'bg-orange-500 text-white border border-orange-600 font-black shadow-xs',
      nameTextClass: 'text-orange-900 font-extrabold',
      rowTintClass: 'bg-orange-50/85',
      bgHex: 'FFEDD5',
      textHex: '9A3412',
      badgeBgHex: 'EA580C',
      badgeTextHex: 'FFFFFF',
      bgRgb: [255, 237, 213],
      textRgb: [154, 52, 18],
      badgeBgRgb: [234, 88, 12],
      badgeTextRgb: [255, 255, 255],
    };
  }
  if (r === 4) {
    return {
      badgeClass: 'bg-emerald-600 text-white border border-emerald-700 font-bold',
      nameTextClass: 'text-emerald-900 font-bold',
      rowTintClass: 'bg-emerald-50/75',
      bgHex: 'D1FAE5',
      textHex: '065F46',
      badgeBgHex: '059669',
      badgeTextHex: 'FFFFFF',
      bgRgb: [209, 250, 229],
      textRgb: [6, 95, 70],
      badgeBgRgb: [5, 150, 105],
      badgeTextRgb: [255, 255, 255],
    };
  }
  if (r === 5) {
    return {
      badgeClass: 'bg-teal-600 text-white border border-teal-700 font-bold',
      nameTextClass: 'text-teal-900 font-bold',
      rowTintClass: 'bg-teal-50/75',
      bgHex: 'CCFBF1',
      textHex: '115E59',
      badgeBgHex: '0D9488',
      badgeTextHex: 'FFFFFF',
      bgRgb: [204, 251, 241],
      textRgb: [17, 94, 89],
      badgeBgRgb: [13, 148, 136],
      badgeTextRgb: [255, 255, 255],
    };
  }
  if (r <= 10) {
    return {
      badgeClass: 'bg-indigo-100 text-indigo-900 border border-indigo-300 font-bold',
      nameTextClass: 'text-indigo-900 font-bold',
      rowTintClass: 'bg-indigo-50/65',
      bgHex: 'E0E7FF',
      textHex: '3730A3',
      badgeBgHex: 'C7D2FE',
      badgeTextHex: '312E81',
      bgRgb: [224, 231, 255],
      textRgb: [55, 48, 163],
      badgeBgRgb: [199, 210, 254],
      badgeTextRgb: [49, 46, 129],
    };
  }
  if (r <= 15) {
    return {
      badgeClass: 'bg-cyan-100 text-cyan-900 border border-cyan-300 font-bold',
      nameTextClass: 'text-cyan-900 font-semibold',
      rowTintClass: 'bg-cyan-50/60',
      bgHex: 'CFFAFE',
      textHex: '155E75',
      badgeBgHex: 'A5F3FC',
      badgeTextHex: '164E63',
      bgRgb: [207, 250, 254],
      textRgb: [21, 94, 117],
      badgeBgRgb: [165, 243, 252],
      badgeTextRgb: [22, 78, 99],
    };
  }
  if (r <= 20) {
    return {
      badgeClass: 'bg-lime-100 text-lime-900 border border-lime-300 font-bold',
      nameTextClass: 'text-lime-900 font-semibold',
      rowTintClass: 'bg-lime-50/60',
      bgHex: 'ECFCCB',
      textHex: '3F6212',
      badgeBgHex: 'D9F99D',
      badgeTextHex: '365314',
      bgRgb: [236, 252, 203],
      textRgb: [63, 98, 18],
      badgeBgRgb: [217, 249, 157],
      badgeTextRgb: [54, 83, 20],
    };
  }
  if (r <= 28) {
    return {
      badgeClass: 'bg-purple-100 text-purple-900 border border-purple-300 font-bold',
      nameTextClass: 'text-purple-900 font-semibold',
      rowTintClass: 'bg-purple-50/60',
      bgHex: 'F3E8FF',
      textHex: '6B21A8',
      badgeBgHex: 'E9D5FF',
      badgeTextHex: '581C87',
      bgRgb: [243, 232, 255],
      textRgb: [107, 33, 168],
      badgeBgRgb: [233, 213, 255],
      badgeTextRgb: [88, 28, 135],
    };
  }
  if (r <= 35) {
    return {
      badgeClass: 'bg-yellow-100 text-yellow-900 border border-yellow-300 font-bold',
      nameTextClass: 'text-yellow-900 font-semibold',
      rowTintClass: 'bg-yellow-50/65',
      bgHex: 'FEF9C3',
      textHex: '854D0E',
      badgeBgHex: 'FEF08A',
      badgeTextHex: '713F12',
      bgRgb: [254, 249, 195],
      textRgb: [133, 77, 14],
      badgeBgRgb: [254, 240, 138],
      badgeTextRgb: [113, 63, 18],
    };
  }
  return {
    badgeClass: 'bg-rose-100 text-rose-900 border border-rose-300 font-bold',
    nameTextClass: 'text-rose-900 font-semibold',
    rowTintClass: 'bg-rose-50/70',
    bgHex: 'FFE4E6',
    textHex: '9F1239',
    badgeBgHex: 'FECDD3',
    badgeTextHex: '881337',
    bgRgb: [255, 228, 230],
    textRgb: [159, 18, 57],
    badgeBgRgb: [254, 205, 211],
    badgeTextRgb: [136, 19, 55],
  };
}

/**
 * Applies rich Excel header, group background, and student ranking colors
 * onto an xlsx-js-style worksheet without altering any cell values or structure.
 */
export function styleExcelWorksheet(
  ws: any,
  options: {
    headerRowIndex?: number;
    groupColIndex?: number;
    rankColIndex?: number;
    nameColIndex?: number;
    rowGroups?: Array<string | undefined>;
    rowRanks?: Array<number | undefined>;
    colorWholeRowByGroup?: boolean;
    colorWholeRowByRank?: boolean;
  }
): void {
  if (!ws || !ws['!ref']) return;
  const refParts = String(ws['!ref']).split(':');
  if (refParts.length !== 2) return;

  const colToNum = (col: string): number => {
    let n = 0;
    for (let i = 0; i < col.length; i++) {
      n = n * 26 + (col.charCodeAt(i) - 64);
    }
    return n - 1;
  };
  const numToCol = (n: number): string => {
    let s = '';
    let x = n + 1;
    while (x > 0) {
      const rem = (x - 1) % 26;
      s = String.fromCharCode(65 + rem) + s;
      x = Math.floor((x - 1) / 26);
    }
    return s;
  };
  const decode = (addr: string) => {
    const m = addr.match(/^([A-Z]+)(\d+)$/);
    if (!m) return { c: 0, r: 0 };
    return { c: colToNum(m[1]), r: parseInt(m[2], 10) - 1 };
  };

  const start = decode(refParts[0]);
  const end = decode(refParts[1]);
  const headerRow = options.headerRowIndex ?? 0;

  const thinBorder = {
    top: { style: 'thin', color: { rgb: 'CBD5E1' } },
    bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
    left: { style: 'thin', color: { rgb: 'CBD5E1' } },
    right: { style: 'thin', color: { rgb: 'CBD5E1' } },
  };

  for (let r = start.r; r <= end.r; r++) {
    for (let c = start.c; c <= end.c; c++) {
      const addr = `${numToCol(c)}${r + 1}`;
      const cell = ws[addr];
      if (!cell) continue;

      if (r === headerRow) {
        cell.s = {
          font: { bold: true, color: { rgb: 'FFFFFF' }, name: 'Arial', sz: 10 },
          fill: { patternType: 'solid', fgColor: { rgb: '1E3A8A' } },
          alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
          border: thinBorder,
        };
        continue;
      }

      if (r < headerRow) {
        cell.s = {
          font: { bold: true, color: { rgb: '1E3A8A' }, name: 'Arial', sz: 11 },
          fill: { patternType: 'solid', fgColor: { rgb: 'EFF6FF' } },
          alignment: { horizontal: 'center', vertical: 'center' },
          border: thinBorder,
        };
        continue;
      }

      const dataIdx = r - headerRow - 1;
      const groupName = options.rowGroups?.[dataIdx];
      const rankNum = options.rowRanks?.[dataIdx];
      const groupStyle = groupName ? getGroupColorStyle(groupName) : null;
      const rankStyle = rankNum !== undefined ? getStudentRankColorStyle(rankNum) : null;

      let fillRgb = 'FFFFFF';
      let fontRgb = '0F172A';
      let isBold = false;

      if (options.colorWholeRowByGroup && groupStyle) {
        fillRgb = groupStyle.bgHex;
        fontRgb = groupStyle.textHex;
        if (c === options.groupColIndex || c === options.rankColIndex) isBold = true;
      } else if (options.colorWholeRowByRank && rankStyle) {
        fillRgb = rankStyle.bgHex;
        fontRgb = rankStyle.textHex;
        if (c === options.rankColIndex || c === options.nameColIndex) isBold = true;
      } else if (groupStyle) {
        fillRgb = groupStyle.bgHex;
      }

      // Override Rank cell with vibrant rank badge colors
      if (options.rankColIndex !== undefined && c === options.rankColIndex && rankStyle) {
        fillRgb = rankStyle.badgeBgHex;
        fontRgb = rankStyle.badgeTextHex;
        isBold = true;
      }

      // Override Student Name cell with distinct rank text & background tint
      if (options.nameColIndex !== undefined && c === options.nameColIndex && rankStyle) {
        fillRgb = rankStyle.bgHex;
        fontRgb = rankStyle.textHex;
        isBold = true;
      }

      // Override Group cell with distinct Tổ background & text color
      if (options.groupColIndex !== undefined && c === options.groupColIndex && groupStyle) {
        fillRgb = groupStyle.accentBgHex;
        fontRgb = groupStyle.textHex;
        isBold = true;
      }

      cell.s = {
        font: { bold: isBold, color: { rgb: fontRgb }, name: 'Arial', sz: 10 },
        fill: { patternType: 'solid', fgColor: { rgb: fillRgb } },
        alignment: { vertical: 'center', wrapText: true },
        border: thinBorder,
      };
    }
  }
}
