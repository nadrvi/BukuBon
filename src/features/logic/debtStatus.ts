import { CustomerDebtStatus } from '../../data/models';

/**
 * Returns YYYY-MM-DD string in local date
 */
export function getTodayDateString(referenceDate = new Date()): string {
  const year = referenceDate.getFullYear();
  const month = String(referenceDate.getMonth() + 1).padStart(2, '0');
  const day = String(referenceDate.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const MONTH_NAMES_ID = [
  'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
  'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
];

/**
 * Formats YYYY-MM-DD to human Indonesian date: "20 Nov 2026"
 */
export function formatIndonesianDate(dateStr: string): string {
  if (!dateStr) return '';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const year = parts[0];
  const monthIndex = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);

  if (monthIndex >= 0 && monthIndex < 12) {
    return `${day} ${MONTH_NAMES_ID[monthIndex]} ${year}`;
  }
  return dateStr;
}

/**
 * Parses YYYY-MM-DD safely into [year, monthIndex, day]
 */
function parseDateParts(dateStr: string): [number, number, number] {
  const [y, m, d] = dateStr.split('-').map(Number);
  return [y, (m || 1) - 1, d || 1];
}

/**
 * Computes status for a single debt entry:
 * - 'lunas': remaining is 0 or voided
 * - 'belum_jatuh_tempo': today < dueDate
 * - 'jatuh_tempo': today === dueDate
 * - 'telat': today > dueDate and remaining > 0
 */
export function getDebtStatus(
  debt: { remaining: number; dueDate: string; voided?: boolean },
  todayString: string = getTodayDateString()
): CustomerDebtStatus {
  if (debt.voided || debt.remaining <= 0) {
    return 'lunas';
  }

  if (todayString < debt.dueDate) {
    return 'belum_jatuh_tempo';
  } else if (todayString === debt.dueDate) {
    return 'jatuh_tempo';
  } else {
    return 'telat';
  }
}

/**
 * Computes aggregate status for a customer:
 * - 'lunas': all active debts have remaining = 0 (or no active debts)
 * - 'telat': any active debt is overdue (telat)
 * - 'jatuh_tempo': no overdue debts, but at least one debt is due today
 * - 'belum_jatuh_tempo': all active debts are due in the future
 */
export function getCustomerOverallStatus(
  debts: Array<{ remaining: number; dueDate: string; voided?: boolean }>,
  todayString: string = getTodayDateString()
): CustomerDebtStatus {
  const activeDebts = debts.filter(d => !d.voided && d.remaining > 0);
  if (activeDebts.length === 0) {
    return 'lunas';
  }

  let hasDueToday = false;
  for (const debt of activeDebts) {
    const status = getDebtStatus(debt, todayString);
    if (status === 'telat') {
      return 'telat'; // Overdue takes highest urgency
    }
    if (status === 'jatuh_tempo') {
      hasDueToday = true;
    }
  }

  if (hasDueToday) {
    return 'jatuh_tempo';
  }

  return 'belum_jatuh_tempo';
}

/**
 * Computes calendar days difference between dueDate and today
 * Safe from UTC/local timezone shifts
 * positive: days overdue
 * 0: due today
 * negative: days until due
 */
export function getOverdueDays(dueDate: string, todayString: string = getTodayDateString()): number {
  const [y1, m1, d1] = parseDateParts(dueDate);
  const [y2, m2, d2] = parseDateParts(todayString);
  const utc1 = Date.UTC(y1, m1, d1);
  const utc2 = Date.UTC(y2, m2, d2);
  return Math.round((utc2 - utc1) / (1000 * 60 * 60 * 24));
}

export function getStatusBadgeDetails(status: CustomerDebtStatus) {
  switch (status) {
    case 'telat':
      return {
        label: 'Telat',
        bgColor: 'bg-red-50 text-red-700 border-red-200',
        badgeColor: 'bg-red-600',
        dotColor: 'bg-red-500',
      };
    case 'jatuh_tempo':
      return {
        label: 'Tempo Hari Ini',
        bgColor: 'bg-amber-50 text-amber-800 border-amber-200',
        badgeColor: 'bg-amber-600',
        dotColor: 'bg-amber-500',
      };
    case 'belum_jatuh_tempo':
      return {
        label: 'Belum Tempo',
        bgColor: 'bg-blue-50 text-blue-700 border-blue-200',
        badgeColor: 'bg-blue-600',
        dotColor: 'bg-blue-500',
      };
    case 'lunas':
    default:
      return {
        label: 'Lunas',
        bgColor: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        badgeColor: 'bg-emerald-600',
        dotColor: 'bg-emerald-500',
      };
  }
}
