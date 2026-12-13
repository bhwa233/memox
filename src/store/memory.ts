import { create } from 'zustand';
import useFilterStore, { dayBounds, ImageFilter } from './filter';
import type { Scope } from '@/lib/memory';

export interface MemorySearchMatch {
  id: string;
  content: string;
  createdAt: string;
  distance: number;
}

export interface MemoryHint {
  id: string;
  count: number;
  items: MemorySearchMatch[];
}

export const useMemory = create<{
  stack: string[];
  hint?: MemoryHint;
}>(() => ({ stack: [] }));

export function openMemory(id: string) {
  useMemory.setState(({ stack }) => ({ stack: [...stack, id] }));
}

export function clearMemoryHint() {
  useMemory.setState({ hint: undefined });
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

export interface ScopeChip {
  key: string;
  label: string;
}

export function getScopeChips(scope: Scope, includeText = true): ScopeChip[] {
  const chips: ScopeChip[] = [];
  for (const tag of scope.tags) {
    chips.push({ key: `tag:${tag}`, label: `#${tag}` });
  }
  if (includeText && scope.text) {
    chips.push({ key: 'text', label: `关键词: ${scope.text}` });
  }
  if (scope.start) {
    const startText = new Date(scope.start).toLocaleDateString('zh-CN');
    const endText = scope.end
      ? new Date(Date.parse(scope.end) - 1).toLocaleDateString('zh-CN')
      : '';
    chips.push({
      key: 'date',
      label: endText && endText !== startText ? `${startText} 至 ${endText}` : startText,
    });
  }
  if (scope.images !== undefined) {
    chips.push({
      key: 'images',
      label: scope.images ? '仅含图片' : '仅无图片',
    });
  }
  return chips;
}
