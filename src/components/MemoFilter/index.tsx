'use client';
import classNames from 'classnames';
import { MessageSquareText } from 'lucide-react';
import Icon from '../Icon';
import useFilterStore, { ImageFilter } from '@/store/filter';
import { useDebounceFn, useUpdateEffect } from 'ahooks';
import useMemoStore from '@/store/memo';
import { Button } from '../ui/button';
import { FilterDropMenu } from './FilterDropMenu';
import { DateRangePopover } from './DateRangePopover';
import FilterTag from './FilterTag';
import { SortMenu } from './SortMenu';

interface Props {
  className?: string;
  onAskFiltered?: () => void;
}

const MemoFilter = ({ className, onAskFiltered }: Props) => {
  const {
    tagFilter,
    timeFilterText,
    setTimeFilter,
    removeTagFilter,
    clearFilter,
    setHasImageFilter,
    imageFilter,
    textFilter,
    setTextFilter,
    hasFilter,
    desc
  } = useFilterStore();
  const { fetchInitData } = useMemoStore();
  const { run: debounceFetchData } = useDebounceFn(fetchInitData, {
    wait: 300,
  });
  useUpdateEffect(() => {
    debounceFetchData();
  }, [tagFilter, timeFilterText, textFilter, imageFilter, desc]);
  return (
    <div
      className={classNames(
        `mb-2 w-full flex flex-row flex-wrap items-center gap-2 text-sm leading-7 dark:text-gray-400`,
        className,
      )}
    >
      <SortMenu />
      <FilterDropMenu />
      <DateRangePopover />
      {
        hasFilter && (<div className="flex justify-start items-center px-1 text-xs text-muted-foreground">
          <Icon.Filter className="w-3.5 h-3.5 mr-1" />
          <span>已筛选</span>
        </div>
        )
      }
      {textFilter && (
        <FilterTag onClear={() => setTextFilter('')} >
          关键字 : {textFilter}
        </FilterTag>
      )}
      {timeFilterText && (
        <FilterTag onClear={() => setTimeFilter()}>
          日期 : {timeFilterText}
        </FilterTag>
      )}
      {
        imageFilter !== ImageFilter.NO_FilTER && (
          <FilterTag onClear={() => setHasImageFilter(ImageFilter.NO_FilTER)}>
            {
              imageFilter === ImageFilter.HAS_IMAGE ? '仅显示有图片' : '仅显示没有图片'
            }
          </FilterTag>
        )
      }
      {tagFilter.map((item) => (
        <FilterTag key={item} onClear={() => removeTagFilter(item)}>
          标签 : {item}
        </FilterTag>
      ))}
      <div className="ml-auto flex items-center gap-1.5">
        {hasFilter && onAskFiltered && (
          <Button
            variant="secondary"
            size="sm"
            className="gap-1.5 px-3"
            onClick={onAskFiltered}
          >
            <MessageSquareText className="h-3.5 w-3.5" />
            问这些笔记
          </Button>
        )}
        <Button
          variant="outline"
          size="sm"
          className="px-4"
          disabled={!hasFilter}
          onClick={clearFilter}
        >
          重置
        </Button>
      </div>
    </div>
  );
};

export default MemoFilter;
