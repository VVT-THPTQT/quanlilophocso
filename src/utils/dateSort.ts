/**
 * Chuẩn hóa chuỗi ngày (YYYY-MM-DD, DD/MM/YYYY, DD-MM-YYYY, ISO datetime...)
 * thành mốc thời gian (ms) để sắp xếp chính xác theo ngày vi phạm / ngày khen thưởng.
 */
export function parseEventDateToMs(dateStr?: string): number {
  if (!dateStr || typeof dateStr !== 'string') return 0;
  const raw = dateStr.trim();
  if (!raw) return 0;

  // YYYY-MM-DD hoặc YYYY/MM/DD (có thể kèm giờ phía sau)
  const isoMatch = raw.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const y = Number(isoMatch[1]);
    const m = Number(isoMatch[2]) - 1;
    const d = Number(isoMatch[3]);
    return Date.UTC(y, m, d);
  }

  // DD/MM/YYYY hoặc DD-MM-YYYY
  const vnMatch = raw.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (vnMatch) {
    const d = Number(vnMatch[1]);
    const m = Number(vnMatch[2]) - 1;
    const y = Number(vnMatch[3]);
    return Date.UTC(y, m, d);
  }

  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? 0 : parsed;
}

/**
 * Sắp xếp danh sách điểm thưởng, điểm trừ, vi phạm, nhật ký thi đua theo thứ tự ngày sự kiện (`date`).
 * - Ưu tiên so sánh chính xác trường `date` (ngày vi phạm / ngày ghi nhận).
 * - Nếu trùng cùng một ngày, so sánh tiếp `createdAt` làm tiêu chí phụ.
 */
export function sortRecordsByEventDate<T extends { date?: string; createdAt?: string }>(
  items: T[],
  direction: 'desc' | 'asc' = 'desc'
): T[] {
  if (!Array.isArray(items) || items.length <= 1) {
    return Array.isArray(items) ? [...items] : [];
  }
  const factor = direction === 'asc' ? 1 : -1;
  return [...items].sort((a, b) => {
    const dateA = parseEventDateToMs(a?.date);
    const dateB = parseEventDateToMs(b?.date);
    if (dateA !== dateB) {
      return (dateA - dateB) * factor;
    }
    const createdA = String(a?.createdAt || a?.date || '');
    const createdB = String(b?.createdAt || b?.date || '');
    return createdA.localeCompare(createdB) * factor;
  });
}
