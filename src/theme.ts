import type { TaskType } from './engine/scheduleEngine';

export const colors = {
  paper: '#F4EFE6',
  paperDeep: '#E7DFD2',
  card: '#FFFBF6',
  ink: '#3C3648',
  inkSoft: '#7A7184',
  line: '#E4D9CC',
  sage: '#D7E8D6',
  sageDeep: '#3F6B4E',
  peach: '#F8D7CC',
  coral: '#A15A4A',
  lavender: '#E6DCF6',
  butter: '#F8EDC8',
  sky: '#D7E8F6',
  blush: '#F8DDE3',
  mist: '#E7E4F2',
};

export const fonts = {
  regular: 'Nunito_500Medium',
  semibold: 'Nunito_700Bold',
  bold: 'Nunito_800ExtraBold',
};

export const typeMeta: Record<TaskType, { label: string; tint: string; ink: string; emoji: string }> = {
  high_energy: { label: '费神', tint: colors.peach, ink: '#8A4B3C', emoji: '🌿' },
  break: { label: '缓冲', tint: colors.sage, ink: '#3E6B49', emoji: '🍵' },
  physical: { label: '身体', tint: colors.sky, ink: '#2C5878', emoji: '💃' },
  creative: { label: '创造', tint: colors.lavender, ink: '#5C4578', emoji: '🎨' },
  low_energy: { label: '轻柔', tint: colors.butter, ink: '#6E5A2A', emoji: '📖' },
  admin: { label: '杂事', tint: colors.mist, ink: '#4E4A66', emoji: '🫧' },
  social: { label: '见面', tint: colors.blush, ink: '#7A4454', emoji: '🌷' },
};
