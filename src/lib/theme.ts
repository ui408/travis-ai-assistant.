export type TimePeriod = 'morning' | 'afternoon' | 'night';

export type ThemePreference = 'auto' | TimePeriod;

export interface PeriodPalette {
  period: TimePeriod;
  label: string;
  timeRange: string;
  corePrimary: string;
  coreSecondary: string;
  coreCenterGlow: string;
  coreBg: string;
  coreBorder: string;
}

export const PERIOD_PALETTES: Record<TimePeriod, PeriodPalette> = {
  morning: {
    period: 'morning',
    label: 'Morning Blue',
    timeRange: '5:00 AM – 11:59 AM',
    corePrimary: '#38BDF8',
    coreSecondary: '#7DD3FC',
    coreCenterGlow: '#E0F2FE',
    coreBg: '#08101A',
    coreBorder: 'rgba(56, 189, 248, 0.45)',
  },
  afternoon: {
    period: 'afternoon',
    label: 'Afternoon Purple',
    timeRange: '12:00 PM – 5:59 PM',
    corePrimary: '#C084FC',
    coreSecondary: '#E879F9',
    coreCenterGlow: '#F5D0FE',
    coreBg: '#130924',
    coreBorder: 'rgba(192, 132, 252, 0.56)',
  },
  night: {
    period: 'night',
    label: 'Night Yellow',
    timeRange: '6:00 PM – 4:59 AM',
    corePrimary: '#FACC15',
    coreSecondary: '#FDE047',
    coreCenterGlow: '#FEF9C3',
    coreBg: '#121008',
    coreBorder: 'rgba(250, 204, 21, 0.48)',
  },
};

export function getTimePeriodForDate(date: Date = new Date()): TimePeriod {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 18) return 'afternoon';
  return 'night';
}
