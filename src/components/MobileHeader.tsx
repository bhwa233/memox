'use client';
import classNames from 'classnames';
import NavigationDrawer from './NavigationDrawer';
import { ModeToggle } from './LeftSide/ModeToggle';
import { Setting } from './LeftSide/Setting';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './ui/dropdown-menu';
import { Button } from './ui/button';
import {
  CalendarRange,
  Compass,
  Footprints,
  History,
  Loader2,
  MessageSquareText,
  Search,
} from 'lucide-react';
import useWalkStore from '@/store/walk';

interface Props {
  className?: string;
  children?: React.ReactNode;
  onInsightClick?: () => void;
  isInsightLoading?: boolean;
  hasInsights?: boolean;
  onSearchClick?: () => void;
  onReviewClick?: () => void;
  onSemanticSearchClick?: () => void;
}

const MobileHeader = (props: Props) => {
  const {
    className,
    onInsightClick,
    isInsightLoading = false,
    hasInsights = false,
    onSearchClick,
    onReviewClick,
    onSemanticSearchClick,
  } = props;

  const startWalk = useWalkStore((s) => s.startWalk);

  // 响应式由 Tailwind `md:hidden` 控制，避免 SSR/CSR 因 window 宽度不一致导致 hydration 报错
  return (
    <div
      className={classNames(
        'sticky top-0 px-4 py-2 bg-opacity-80 backdrop-blur-lg flex md:hidden flex-row justify-between items-center w-full h-auto flex-nowrap shrink-0 z-1000',
        className,
      )}
    >
      <div className="flex flex-row justify-start items-center mr-2 shrink-0 overflow-hidden">
        <NavigationDrawer />
      </div>
      <div className="flex flex-row justify-end items-center gap-1.5">
        {/* 记忆与 AI 探索菜单 */}
        {(onInsightClick || onSearchClick || onReviewClick || onSemanticSearchClick) && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="outline"
                size="icon"
                className="relative"
                title="记忆与 AI 探索"
              >
                {hasInsights && !isInsightLoading && (
                  <span className="absolute -top-1 -right-1 h-2.5 w-2.5 rounded-full border-2 border-background bg-emerald-500" />
                )}

                {isInsightLoading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Compass className="h-4 w-4" />
                )}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-44">
              {(onReviewClick || onSemanticSearchClick) && (
                <>
                  <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                    记忆检索
                  </DropdownMenuLabel>
                  {onReviewClick && (
                    <DropdownMenuItem
                      onClick={onReviewClick}
                      className="flex items-center gap-2"
                    >
                      <History className="h-4 w-4 text-muted-foreground" />
                      <span>今日回顾</span>
                    </DropdownMenuItem>
                  )}
                  {onSemanticSearchClick && (
                    <DropdownMenuItem
                      onClick={onSemanticSearchClick}
                      className="flex items-center gap-2"
                    >
                      <Search className="h-4 w-4 text-muted-foreground" />
                      <span>语义搜索</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                AI 探索
              </DropdownMenuLabel>
              {onSearchClick && (
                <DropdownMenuItem
                  onClick={onSearchClick}
                  className="flex items-center gap-2"
                >
                  <MessageSquareText className="h-4 w-4 text-muted-foreground" />
                  <span>AI 对话</span>
                </DropdownMenuItem>
              )}
              {onInsightClick && (
                <DropdownMenuItem
                  onClick={onInsightClick}
                  disabled={isInsightLoading}
                  className="flex items-center gap-2"
                >
                  {isInsightLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  ) : (
                    <CalendarRange className="h-4 w-4 text-muted-foreground" />
                  )}
                  <span>{isInsightLoading ? '报告生成中' : 'AI 周期报告'}</span>
                  {hasInsights && !isInsightLoading && (
                    <span className="ml-auto h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  )}
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                onClick={() => startWalk()}
                className="flex items-center gap-2"
              >
                <Footprints className="h-4 w-4 text-muted-foreground" />
                <span>漫游</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <ModeToggle />
        <Setting />
      </div>
    </div>
  );
};

export default MobileHeader;
