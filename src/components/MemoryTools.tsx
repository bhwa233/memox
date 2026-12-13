'use client';
import { useState } from 'react';
import { useRequest } from 'ahooks';
import { CalendarDays, History, Search, ArrowLeft } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { openMemory, useMemory, useScope } from '@/store/memory';
import useFilterStore from '@/store/filter';
import { dailyReview, findMemories } from '@/api/memoryActions';
import { getMemoByIdAction } from '@/api/dbActions';
import ImageViewer from './ImageViewer';
import { RelatedMemosDialog } from './RelatedMemosDialog';

function Original({ id }: { id: string }) {
  const { data, loading, error } = useRequest(() => getMemoByIdAction(id));
  const [related, setRelated] = useState(false);
  if (loading) return <p>正在加载…</p>;
  if (!data || error) return <p role="alert">无法读取笔记，记录可能已删除。</p>;
  return (
    <div className="space-y-4 [overflow-wrap:anywhere]">
      <time className="text-xs text-muted-foreground">
        {new Date(data.createdAt).toLocaleString()}
      </time>
      <p className="whitespace-pre-wrap">{data.content}</p>
      <div className="flex flex-wrap gap-2">
        {data.images.map((src: string, i: number) => (
          <ImageViewer key={i} src={src} alt="笔记图片" />
        ))}
      </div>
      {data.link && (
        <a
          className="underline"
          href={data.link.link}
          target="_blank"
          rel="noreferrer"
        >
          {data.link.text || data.link.link}
        </a>
      )}
      <p className="text-sm text-muted-foreground">
        {data.tags.map((t) => `#${t.name}`).join(' ')}
      </p>
      {data.content.trim() && (
        <Button variant="outline" onClick={() => setRelated(true)}>
          相关笔记
        </Button>
      )}
      <RelatedMemosDialog
        open={related}
        onOpenChange={setRelated}
        memoId={id}
        originalMemo={data}
        onMemoClick={openMemory}
      />
    </div>
  );
}

export function MemoryDetail() {
  const stack = useMemory((s) => s.stack);
  const id = stack[stack.length - 1];
  return (
    <Dialog
      open={!!id}
      onOpenChange={(open) => {
        if (!open) useMemory.setState({ stack: [] });
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="left-auto right-0 top-0 flex h-dvh w-full max-w-xl translate-x-0 translate-y-0 flex-col overflow-y-auto sm:rounded-none"
      >
        <DialogTitle className="flex items-center gap-2">
          {stack.length > 1 && (
            <Button
              size="icon"
              variant="ghost"
              title="返回上一条"
              onClick={() => useMemory.setState({ stack: stack.slice(0, -1) })}
            >
              <ArrowLeft />
            </Button>
          )}
          笔记原文
        </DialogTitle>
        {id && <Original key={id} id={id} />}
      </DialogContent>
    </Dialog>
  );
}

function Review() {
  const { data, error, loading } = useRequest(() =>
    dailyReview(Intl.DateTimeFormat().resolvedOptions().timeZone),
  );
  if (loading) return <p>正在读取回忆…</p>;
  if (error || !data) return <p role="alert">读取回忆失败</p>;
  if (!Object.values(data).some((rows) => rows.length))
    return <p>还没有今天之前的记录。</p>;
  return (
    <>
      {Object.entries(data).map(
        ([title, rows]) =>
          rows.length > 0 && (
            <section key={title}>
              <h3 className="font-medium text-muted-foreground">
                {title} · {rows.length}
              </h3>
              {rows.map((row) => (
                <button
                  key={row.id}
                  className="flex w-full items-center gap-3 border-b py-3 text-left hover:bg-muted"
                  onClick={() => openMemory(row.id)}
                >
                  <span className="min-w-0 flex-1">
                    <time className="text-xs text-muted-foreground">
                      {new Date(row.createdAt).toLocaleDateString()}
                    </time>
                    <span className="line-clamp-3 whitespace-pre-wrap break-words">
                      {row.content}
                    </span>
                  </span>
                  {row.images.length > 0 && (
                    <span
                      className="size-16 rounded bg-cover bg-center"
                      role="img"
                      aria-label="笔记图片"
                      style={{
                        backgroundImage: `url(${JSON.stringify(row.images[0])})`,
                      }}
                    />
                  )}
                </button>
              ))}
            </section>
          ),
      )}
    </>
  );
}

export function MemoryTools({ ask }: { ask: () => void }) {
  const [panel, setPanel] = useState('');
  const [query, setQuery] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const filters = useFilterStore();
  const scope = useScope();
  const hint = useMemory((s) => s.hint);
  const search = useRequest(
    (text: string) => findMemories(text, { ...scope, text: undefined }),
    { manual: true },
  );
  return (
    <>
      <div className="flex flex-wrap items-center gap-1 py-1 text-xs">
        <Button
          size="sm"
          variant="ghost"
          className="gap-1 px-2"
          onClick={() => setPanel('今日回顾')}
        >
          <History size={15} />
          今日回顾
        </Button>
        <Button
          size="sm"
          variant="ghost"
          className="gap-1 px-2"
          onClick={() => {
            search.mutate(undefined);
            setQuery(scope.text || '');
            setPanel('语义搜索');
            if (scope.text) search.run(scope.text);
          }}
        >
          <Search size={15} />
          语义搜索
        </Button>
        <Button
          size="sm"
          variant="ghost"
          title="日期范围"
          onClick={() => setPanel('日期范围')}
        >
          <CalendarDays size={16} />
        </Button>
        {filters.hasFilter && (
          <Button size="sm" variant="ghost" onClick={ask}>
            问这些笔记
          </Button>
        )}
        {!!hint?.count && (
          <button
            className="text-primary underline"
            onClick={() => openMemory(hint.id)}
          >
            发现 {hint.count} 条相关记忆
          </button>
        )}
      </div>
      <Dialog
        open={!!panel}
        onOpenChange={(open) => {
          if (!open) setPanel('');
        }}
      >
        <DialogContent
          aria-describedby={undefined}
          className="max-h-[85dvh] w-[94vw] overflow-y-auto text-sm"
        >
          <DialogTitle>{panel}</DialogTitle>
          {panel === '今日回顾' && <Review />}
          {panel === '日期范围' && (
            <>
              <label>
                开始日期
                <Input
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </label>
              <label>
                结束日期
                <Input
                  type="date"
                  min={from}
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </label>
              <Button
                disabled={!from || !to || from > to}
                onClick={() => {
                  filters.setTimeFilter(new Date(`${from}T00:00:00`), to);
                  setPanel('');
                }}
              >
                应用
              </Button>
            </>
          )}
          {panel === '语义搜索' && (
            <>
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  search.run(query.trim());
                }}
              >
                <Input
                  aria-label="搜索内容"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                <Button disabled={!query.trim()}>搜索</Button>
              </form>
              {search.loading
                ? '搜索中…'
                : search.error
                  ? '语义检索失败，请检查向量服务'
                  : search.data?.length === 0
                    ? '没有匹配的记录'
                    : search.data?.map((row) => (
                        <button
                          key={row.id}
                          className="border-b pb-2 text-left"
                          onClick={() => openMemory(row.id)}
                        >
                          <time className="text-xs text-muted-foreground">
                            {new Date(row.createdAt).toLocaleDateString()}
                          </time>
                          <span className="line-clamp-3 break-words">
                            {row.content}
                          </span>
                        </button>
                      ))}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
