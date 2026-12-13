'use client';
import React from 'react';
import {
  CalendarRange,
  Footprints,
  History,
  Loader2,
  MessageSquareText,
  Search,
} from 'lucide-react';
import { ModeToggle } from './ModeToggle';
import { Setting } from './Setting';
import useWalkStore from '@/store/walk';
import { cn } from '@/lib/utils';

interface LeftSideProps {
  onInsightClick: () => void;
  isInsightLoading?: boolean;
  hasInsights?: boolean;
  onSearchClick: () => void;
  onReviewClick: () => void;
  onSemanticSearchClick: () => void;
}

const navItemClass =
  'relative flex w-full items-center gap-2.5 rounded-lg px-2.5 h-10 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50 disabled:cursor-not-allowed';

const LeftSide: React.FC<LeftSideProps> = ({
  onInsightClick,
  isInsightLoading = false,
  hasInsights = false,
  onSearchClick,
  onReviewClick,
  onSemanticSearchClick,
}) => {
  const startWalk = useWalkStore((s) => s.startWalk);

  return (
    <aside className="hidden md:flex flex-col justify-between fixed md:w-40 top-0 left-0 select-none border-r dark:border-zinc-800 h-full bg-zinc-50/90 dark:bg-zinc-900/50 transition-all z-2 p-3">
      <div className="flex flex-col gap-5">
        <div className="flex items-center justify-between px-0.5">
          <Setting />
        </div>

        <nav className="flex flex-col gap-4" aria-label="记忆与 AI 探索">
          <div className="flex flex-col gap-1">
            <span className="px-2.5 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground/70">
              记忆检索
            </span>
            <button
              type="button"
              onClick={onReviewClick}
              className={navItemClass}
              title="今日回顾 · 历史上的今天与随机回忆"
            >
              <History className="h-4 w-4 shrink-0" />
              <span className="truncate">今日回顾</span>
            </button>
            <button
              type="button"
              onClick={onSemanticSearchClick}
              className={navItemClass}
              title="语义搜索 · 按语义查找相关笔记"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="truncate">语义搜索</span>
            </button>
          </div>

          <div className="flex flex-col gap-1">
            <span className="px-2.5 pb-1 text-[11px] font-medium tracking-wide text-muted-foreground/70">
              AI 探索
            </span>
            <button
              type="button"
              onClick={onSearchClick}
              className={navItemClass}
              title="AI 对话 · 基于笔记进行问答"
            >
              <MessageSquareText className="h-4 w-4 shrink-0" />
              <span className="truncate">AI 对话</span>
            </button>
            <button
              type="button"
              onClick={onInsightClick}
              disabled={isInsightLoading}
              className={cn(navItemClass, isInsightLoading && 'text-primary')}
              title="AI 周期报告"
            >
              {isInsightLoading ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
              ) : (
                <CalendarRange className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate">
                {isInsightLoading ? '报告生成中' : 'AI 周期报告'}
              </span>
              {hasInsights && !isInsightLoading && (
                <span
                  aria-label="已生成报告"
                  className="ml-auto h-2 w-2 shrink-0 rounded-full bg-emerald-500"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => startWalk()}
              className={navItemClass}
              title="漫游 · 随机重逢过去的自己"
            >
              <Footprints className="h-4 w-4 shrink-0" />
              <span className="truncate">漫游</span>
            </button>
          </div>
        </nav>
      </div>

      <div className="flex flex-col items-start gap-2 px-0.5">
        <ModeToggle />
        {process.env.NEXT_PUBLIC_RELEASE_VERSION && (
          <span
            className="whitespace-nowrap text-[11px] tabular-nums text-muted-foreground"
            title={`发布时间：${process.env.NEXT_PUBLIC_RELEASE_TIME}（北京时间）`}
          >
            {process.env.NEXT_PUBLIC_RELEASE_VERSION}
          </span>
        )}
      </div>
    </aside>
  );
};

export default LeftSide;
