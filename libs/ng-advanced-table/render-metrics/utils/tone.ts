import type { RowRenderFilterValue, RowRenderTone } from '../common/type';

export const getRowRenderTone = (durationMs: number): RowRenderTone => {
  if (durationMs > 16.66) {
    return 'slow';
  }

  if (durationMs > 12) {
    return 'watch';
  }

  return 'fast';
};

export const isRenderFilterValue = (value: unknown): value is RowRenderFilterValue => {
  return value === 'all' || value === 'fast' || value === 'watch' || value === 'slow';
};

export const roundToSingleDecimal = (value: number): number => {
  return Number(value.toFixed(1));
};
