import { create } from 'zustand';
import useFilterStore, { dayBounds, ImageFilter } from './filter';
import type { Scope } from '@/lib/memory';

export const useMemory = create<{
  stack: string[];
  hint?: { id: string; count: number };
}>(() => ({ stack: [] }));
export function openMemory(id: string) {
  useMemory.setState(({ stack }) => ({ stack: [...stack, id] }));
}
export function useScope(): Scope {
  const { tagFilter, textFilter, timeFilter, through, imageFilter } =
    useFilterStore();
  const [start, end] = timeFilter ? dayBounds(timeFilter, through) : [];
  return {
    tags: tagFilter,
    text: textFilter,
    start,
    end,
    images:
      imageFilter === ImageFilter.NO_FilTER
        ? undefined
        : imageFilter === ImageFilter.HAS_IMAGE,
  };
}
