'use client';

import { useState } from 'react';
import { useRequest } from 'ahooks';
import {
  AlertCircle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  History,
  ImageIcon,
  Link2,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Badge } from './ui/badge';
import {
  clearMemoryHint,
  getScopeChips,
  openMemory,
  useMemory,
  useScope,
} from '@/store/memory';
import { dailyReview, findMemories } from '@/api/memoryActions';
import { getMemoByIdAction } from '@/api/dbActions';
import ImageViewer from './ImageViewer';
import Tag from './Tag';
import { RelatedMemosDialog } from './RelatedMemosDialog';
import { cn } from '@/lib/utils';

function formatDate(dateString: string) {
  try {
    return new Date(dateString).toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '未知日期';
  }
}

function formatDateTime(dateString: string) {
  try {
    return new Date(dateString).toLocaleString('zh-CN', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '未知时间';
  }
}

function formatMatchPercent(distance: number) {
  return Math.max(0, Math.min(100, Math.round((1 - distance) * 100)));
}

function Original({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, loading, error, refresh } = useRequest(() =>
    getMemoByIdAction(id),
  );
  const [related, setRelated] = useState(false);

  if (loading) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2.5 py-16 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>正在加载笔记原文…</span>
      </div>
    );
  }

  if (!data || error) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 py-16 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="h-5 w-5" />
        </div>
        <div className="space-y-1">
          <p role="alert" className="text-sm font-medium text-foreground">
            无法读取笔记
          </p>
          <p className="text-xs text-muted-foreground">
            这条记录可能已被删除，或暂时无法连接数据库。
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={refresh}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          重试
        </Button>
      </div>
    );
  }

  const hasContent = Boolean(data.content.trim());

  return (
    <>
      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4 [overflow-wrap:anywhere]">
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
          <Clock className="h-3.5 w-3.5 shrink-0" />
          <time dateTime={data.createdAt}>
            {formatDateTime(data.createdAt)}
          </time>
        </div>

        {hasContent && (
          <div className="whitespace-pre-wrap text-sm leading-7 text-foreground">
            {data.content}
          </div>
        )}

        {data.images.length > 0 && (
          <div
            className={cn(
              'grid gap-2',
              data.images.length > 1 ? 'grid-cols-2' : 'grid-cols-1',
            )}
          >
            {data.images.map((src: string, i: number) => (
              <div
                key={`${src}-${i}`}
                className="overflow-hidden rounded-lg border bg-muted/20"
              >
                <ImageViewer src={src} alt={`笔记图片 ${i + 1}`} />
              </div>
            ))}
          </div>
        )}

        {data.link?.link && (
          <a
            href={data.link.link}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-sm text-blue-600 transition-colors hover:bg-muted dark:text-blue-400"
          >
            <ExternalLink className="h-4 w-4 shrink-0" />
            <span className="truncate">{data.link.text || data.link.link}</span>
          </a>
        )}

        {data.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {data.tags.map((t) => (
              <span key={t.id} onClick={onClose}>
                <Tag
                  text={t.name}
                  className="inline-block rounded-md bg-blue-50 px-2 py-0.5 text-xs text-blue-700 transition-colors hover:bg-blue-100 dark:bg-blue-900 dark:text-blue-300 dark:hover:bg-blue-800"
                >
                  #{t.name}
                </Tag>
              </span>
            ))}
          </div>
        )}
      </div>

      {hasContent && (
        <div className="flex items-center justify-end border-t bg-muted/20 px-5 py-3">
          <Button
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={() => setRelated(true)}
          >
            <Link2 className="h-3.5 w-3.5" />
            查看相关笔记
          </Button>
        </div>
      )}

      <RelatedMemosDialog
        open={related}
        onOpenChange={setRelated}
        memoId={id}
        originalMemo={data}
        onMemoClick={openMemory}
      />
    </>
  );
}

export function MemoryDetail() {
  const stack = useMemory((s) => s.stack);
  const id = stack[stack.length - 1];
  const closeDrawer = () => useMemory.setState({ stack: [] });

  return (
    <Dialog
      open={!!id}
      onOpenChange={(open) => {
        if (!open) closeDrawer();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="left-auto right-0 top-0 flex h-dvh w-full max-w-xl translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden border-l p-0 sm:rounded-none"
      >
        <div className="flex items-center justify-between border-b px-5 py-3.5">
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            {stack.length > 1 && (
              <Button
                size="icon"
                variant="ghost"
                className="-ml-1.5 h-8 w-8"
                title="返回上一条"
                onClick={() =>
                  useMemory.setState({ stack: stack.slice(0, -1) })
                }
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
            )}
            <span>笔记原文</span>
            {stack.length > 1 && (
              <Badge variant="secondary" className="font-normal">
                第 {stack.length} 条
              </Badge>
            )}
          </DialogTitle>
          <DialogClose asChild>
            <Button
              size="icon"
              variant="ghost"
              className="h-8 w-8 text-muted-foreground"
              aria-label="关闭"
            >
              <X className="h-4 w-4" />
            </Button>
          </DialogClose>
        </div>
        {id && <Original key={id} id={id} onClose={closeDrawer} />}
      </DialogContent>
    </Dialog>
  );
}

function DailyReviewBody() {
  const { data, error, loading, refresh } = useRequest(() =>
    dailyReview(Intl.DateTimeFormat().resolvedOptions().timeZone),
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center gap-2.5 py-14 text-sm text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        <span>正在翻阅过往回忆…</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <AlertCircle className="h-5 w-5" />
        </div>
        <p role="alert" className="text-sm text-destructive">
          读取回忆失败，请稍后再试
        </p>
        <Button size="sm" variant="outline" onClick={refresh}>
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          重试
        </Button>
      </div>
    );
  }

  const sections = Object.entries(data).filter(([, rows]) => rows.length > 0);
  if (sections.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
        <History className="h-8 w-8 text-muted-foreground/50" />
        <p className="text-sm font-medium text-foreground">
          还没有今天之前的记录
        </p>
        <p className="text-xs text-muted-foreground">
          继续记录生活与想法，过些天就能在这里重逢过去的自己。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {sections.map(([title, rows]) => (
        <section key={title} className="space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                {title}
              </h3>
              <Badge variant="secondary" className="px-2 py-0 text-[11px]">
                {rows.length}
              </Badge>
            </div>
            {title === '随机回忆' && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 gap-1 px-2 text-xs text-muted-foreground"
                onClick={refresh}
              >
                <RefreshCw className="h-3 w-3" />
                换一批
              </Button>
            )}
          </div>
          <div className="space-y-2">
            {rows.map((row) => (
              <button
                key={row.id}
                type="button"
                className="group flex w-full items-start gap-3 rounded-lg border bg-card p-3.5 text-left transition-colors hover:border-primary/30 hover:bg-accent/50"
                onClick={() => openMemory(row.id)}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <time className="block text-xs text-muted-foreground">
                    {formatDate(row.createdAt)}
                  </time>
                  <p className="line-clamp-3 whitespace-pre-wrap break-words text-sm leading-6 text-foreground/90 group-hover:text-foreground">
                    {row.content || '（图片笔记）'}
                  </p>
                </div>
                {row.images.length > 0 && (
                  <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-md border bg-muted">
                    <img
                      src={row.images[0]}
                      alt="笔记图片"
                      className="h-full w-full object-cover"
                    />
                    {row.images.length > 1 && (
                      <span className="absolute bottom-1 right-1 inline-flex items-center gap-0.5 rounded bg-black/65 px-1 py-0.5 text-[10px] text-white">
                        <ImageIcon className="h-2.5 w-2.5" />
                        {row.images.length}
                      </span>
                    )}
                  </div>
                )}
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function DailyReviewDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] w-[94vw] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        <div className="flex items-start justify-between border-b px-5 py-4">
          <div className="space-y-1">
            <DialogTitle className="flex items-center gap-2 text-base font-semibold">
              <History className="h-4 w-4 text-primary" />
              今日回顾
            </DialogTitle>
            <DialogDescription className="text-xs">
              历史上的今天与随机重逢的过往片段
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <Button
              size="icon"
              variant="ghost"
              className="-mr-1 -mt-1 h-8 w-8 text-muted-foreground"
              aria-label="关闭"
            >
              <X className="h-4 w-4" />
            </Button>
          </DialogClose>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {open && <DailyReviewBody />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SemanticSearchBody() {
  const scope = useScope();
  const scopeChips = getScopeChips(scope, false);
  const initialQuery = scope.text?.trim() || '';
  const [query, setQuery] = useState(initialQuery);
  const [submittedQuery, setSubmittedQuery] = useState(initialQuery);

  const search = useRequest(
    (text: string) => findMemories(text, { ...scope, text: undefined }),
    {
      manual: !initialQuery,
      defaultParams: initialQuery ? [initialQuery] : undefined,
    },
  );

  const runSearch = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) return;
    setSubmittedQuery(trimmed);
    search.run(trimmed);
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="space-y-2.5 border-b px-5 py-3.5">
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            runSearch(query);
          }}
        >
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="搜索内容"
              autoFocus
              placeholder="输入想法、事件或一句话，按语义找回笔记…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-9 pr-8"
            />
            {query && (
              <button
                type="button"
                aria-label="清空输入"
                onClick={() => setQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
          <Button type="submit" disabled={!query.trim() || search.loading}>
            {search.loading ? (
              <>
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                搜索中
              </>
            ) : (
              '搜索'
            )}
          </Button>
        </form>

        {scopeChips.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">限定范围：</span>
            {scopeChips.map((chip) => (
              <Badge
                key={chip.key}
                variant="secondary"
                className="px-2 py-0 text-[11px] font-normal"
              >
                {chip.label}
              </Badge>
            ))}
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {search.loading ? (
          <div className="flex flex-col items-center justify-center gap-2.5 py-14 text-sm text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>正在进行语义检索…</span>
          </div>
        ) : search.error ? (
          <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-destructive/10 text-destructive">
              <AlertCircle className="h-5 w-5" />
            </div>
            <p role="alert" className="text-sm text-destructive">
              语义检索失败，请检查向量服务
            </p>
            {submittedQuery && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => runSearch(submittedQuery)}
              >
                <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
                重试
              </Button>
            )}
          </div>
        ) : !search.data ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <Search className="h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm font-medium text-foreground">
              按语义查找相似笔记
            </p>
            <p className="max-w-sm text-xs text-muted-foreground">
              即使记不清原词，也可以用自然语言描述你想找的片段或灵感。
            </p>
          </div>
        ) : search.data.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
            <Search className="h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm font-medium text-foreground">
              没有找到匹配的记录
            </p>
            <p className="text-xs text-muted-foreground">
              {scopeChips.length > 0
                ? '当前已启用筛选条件，可以尝试放宽筛选范围或换个描述方式。'
                : '可以换个说法或关键词再试一次。'}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            <p className="text-xs text-muted-foreground">
              找到 {search.data.length} 条相关记录
            </p>
            {search.data.map((row) => (
              <button
                key={row.id}
                type="button"
                className="group block w-full space-y-1.5 rounded-lg border bg-card p-3.5 text-left transition-colors hover:border-primary/30 hover:bg-accent/50"
                onClick={() => openMemory(row.id)}
              >
                <div className="flex items-center justify-between gap-2">
                  <time className="text-xs text-muted-foreground">
                    {formatDate(row.createdAt)}
                  </time>
                  <Badge
                    variant="outline"
                    className="border-emerald-500/30 bg-emerald-500/5 px-2 py-0 text-[11px] font-normal text-emerald-700 dark:text-emerald-300"
                  >
                    相关度 {formatMatchPercent(row.distance)}%
                  </Badge>
                </div>
                <p className="line-clamp-3 whitespace-pre-wrap break-words text-sm leading-6 text-foreground/90 group-hover:text-foreground">
                  {row.content}
                </p>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export function SemanticSearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85dvh] w-[94vw] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        <div className="flex items-start justify-between border-b px-5 py-4">
          <div className="space-y-1">
            <DialogTitle className="flex items-center gap-2 text-base font-semibold">
              <Search className="h-4 w-4 text-primary" />
              语义搜索
            </DialogTitle>
            <DialogDescription className="text-xs">
              基于语义相似度检索笔记，自动继承当前筛选范围
            </DialogDescription>
          </div>
          <DialogClose asChild>
            <Button
              size="icon"
              variant="ghost"
              className="-mr-1 -mt-1 h-8 w-8 text-muted-foreground"
              aria-label="关闭"
            >
              <X className="h-4 w-4" />
            </Button>
          </DialogClose>
        </div>
        {open && <SemanticSearchBody />}
      </DialogContent>
    </Dialog>
  );
}

export function RelatedMemoryBanner() {
  const hint = useMemory((s) => s.hint);
  const [expanded, setExpanded] = useState(false);

  if (!hint || hint.count === 0) return null;

  return (
    <div className="mb-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2 text-xs">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-2 text-left text-foreground hover:text-primary transition-colors"
          onClick={() => {
            if (hint.items.length > 0) {
              setExpanded((prev) => !prev);
            } else {
              openMemory(hint.id);
            }
          }}
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" />
          <span className="truncate font-medium">
            发现 {hint.count} 条与刚记下内容相关的历史记忆
          </span>
          {hint.items.length > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-primary">
              {expanded ? (
                <>
                  收起
                  <ChevronUp className="h-3.5 w-3.5" />
                </>
              ) : (
                <>
                  展开查看
                  <ChevronDown className="h-3.5 w-3.5" />
                </>
              )}
            </span>
          )}
        </button>
        <button
          type="button"
          aria-label="忽略提示"
          onClick={() => {
            setExpanded(false);
            clearMemoryHint();
          }}
          className="rounded p-0.5 text-muted-foreground hover:bg-background/70 hover:text-foreground transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {expanded && hint.items.length > 0 && (
        <div className="mt-2.5 max-h-60 space-y-1.5 overflow-y-auto border-t border-primary/10 pt-2.5">
          {hint.items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openMemory(item.id)}
              className="block w-full rounded-md border bg-background/80 p-2.5 text-left transition-colors hover:border-primary/30 hover:bg-background"
            >
              <div className="mb-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <time>{formatDate(item.createdAt)}</time>
                <span className="text-emerald-700 dark:text-emerald-300">
                  相关度 {formatMatchPercent(item.distance)}%
                </span>
              </div>
              <p className="line-clamp-2 whitespace-pre-wrap break-words text-xs leading-5 text-foreground/90">
                {item.content}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
