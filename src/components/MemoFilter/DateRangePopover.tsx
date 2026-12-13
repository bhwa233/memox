'use client';

import { useState } from 'react';
import { CalendarDays, X } from 'lucide-react';
import { format, startOfMonth, endOfMonth, subDays, subMonths } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import useFilterStore from '@/store/filter';
import { cn } from '@/lib/utils';

const toDateKey = (date: Date) => format(date, 'yyyy-MM-dd');

export function DateRangePopover() {
  const { timeFilter, through, setTimeFilter } = useFilterStore();
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const today = toDateKey(new Date());
  const isActive = Boolean(timeFilter);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen) {
      const initialFrom = timeFilter ? toDateKey(new Date(timeFilter)) : '';
      const initialTo = through || initialFrom;
      setFrom(initialFrom);
      setTo(initialTo);
    }
    setOpen(nextOpen);
  };

  const applyRange = (startKey: string, endKey: string) => {
    if (!startKey || !endKey || startKey > endKey) return;
    setTimeFilter(
      new Date(`${startKey}T00:00:00`),
      endKey === startKey ? undefined : endKey,
    );
    setOpen(false);
  };

  const applyPreset = (preset: '7d' | '30d' | 'thisMonth' | 'lastMonth') => {
    const now = new Date();
    if (preset === '7d') {
      applyRange(toDateKey(subDays(now, 6)), toDateKey(now));
    } else if (preset === '30d') {
      applyRange(toDateKey(subDays(now, 29)), toDateKey(now));
    } else if (preset === 'thisMonth') {
      applyRange(toDateKey(startOfMonth(now)), toDateKey(now));
    } else {
      const lastMonth = subMonths(now, 1);
      applyRange(
        toDateKey(startOfMonth(lastMonth)),
        toDateKey(endOfMonth(lastMonth)),
      );
    }
  };

  const invalidRange = Boolean(from && to && from > to);
  const canApply = Boolean(from && to && !invalidRange);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            'gap-1.5',
            isActive &&
              'border-primary/40 bg-primary/5 text-primary hover:bg-primary/10 hover:text-primary',
          )}
        >
          <CalendarDays className="h-3.5 w-3.5" />
          <span>日期范围</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 space-y-3 p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-muted-foreground">
            快捷选择
          </span>
          {isActive && (
            <button
              type="button"
              onClick={() => {
                setTimeFilter();
                setOpen(false);
              }}
              className="inline-flex items-center gap-0.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="h-3 w-3" />
              清除
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-8 text-xs font-normal"
            onClick={() => applyPreset('7d')}
          >
            近 7 天
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-8 text-xs font-normal"
            onClick={() => applyPreset('30d')}
          >
            近 30 天
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-8 text-xs font-normal"
            onClick={() => applyPreset('thisMonth')}
          >
            本月
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="h-8 text-xs font-normal"
            onClick={() => applyPreset('lastMonth')}
          >
            上月
          </Button>
        </div>

        <div className="space-y-2 border-t pt-3">
          <span className="block text-xs font-medium text-muted-foreground">
            自定义区间
          </span>
          <div className="grid grid-cols-2 gap-2">
            <label className="space-y-1 text-xs text-muted-foreground">
              <span>开始日期</span>
              <Input
                type="date"
                max={today}
                value={from}
                onChange={(e) => setFrom(e.target.value)}
                className="h-8 px-2 text-xs"
              />
            </label>
            <label className="space-y-1 text-xs text-muted-foreground">
              <span>结束日期</span>
              <Input
                type="date"
                min={from || undefined}
                max={today}
                value={to}
                onChange={(e) => setTo(e.target.value)}
                className="h-8 px-2 text-xs"
              />
            </label>
          </div>
          {invalidRange && (
            <p className="text-xs text-destructive">结束日期不能早于开始日期</p>
          )}
          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 px-2.5 text-xs"
              onClick={() => setOpen(false)}
            >
              取消
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-8 px-3 text-xs"
              disabled={!canApply}
              onClick={() => applyRange(from, to)}
            >
              应用范围
            </Button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
