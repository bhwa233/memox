'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarRange,
  Check,
  Copy,
  FileText,
  X,
} from 'lucide-react';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { MessageResponse } from '@/components/ai-elements/message';
import Icon from './Icon';

const modes = ['周报', '月报', '年报', '自定义'] as const;
type Mode = (typeof modes)[number];
const dateKey = (d: Date) => d.toLocaleDateString('sv-SE');

export function period(mode: Mode, offset: number, now: Date) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const monday = now.getDate() - ((now.getDay() + 6) % 7);
  const boundary = (n: number) => {
    if (mode === '年报') return new Date(year + n, 0, 1);
    if (mode === '月报') return new Date(year, month + n, 1);
    return new Date(year, month, monday + 7 * n);
  };
  const last = boundary(offset + 1);
  last.setDate(last.getDate() - 1);
  return {
    from: dateKey(boundary(offset)),
    to: dateKey(last > now ? now : last),
  };
}

function formatGeneratedAt(iso?: string) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('zh-CN', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLoadingChange: (loading: boolean) => void;
  onInsightGenerated: (hasData: boolean) => void;
}

export function AIInsightDialog({
  open,
  onOpenChange,
  onLoadingChange,
  onInsightGenerated,
}: Props) {
  const [mode, setMode] = useState<Mode>('周报');
  const [offset, setOffset] = useState(-1);
  const [customDraft, setCustomDraft] = useState({ from: '', to: '' });
  const [customRange, setCustomRange] = useState({ from: '', to: '' });
  const [report, setReport] = useState<string>();
  const [streamingReport, setStreamingReport] = useState('');
  const [cacheMeta, setCacheMeta] = useState<{
    status: 'hit' | 'miss' | 'empty';
    generatedAt?: string;
  }>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [copied, setCopied] = useState(false);
  const forceNext = useRef(false);
  const loadedKeyRef = useRef('');

  const now = new Date();
  const today = dateKey(now);
  const { from, to } =
    mode === '自定义' ? customRange : period(mode, offset, now);
  const valid = Boolean(from && to && from <= to && to <= today);
  const draftValid = Boolean(
    customDraft.from &&
      customDraft.to &&
      customDraft.from <= customDraft.to &&
      customDraft.to <= today,
  );
  const draftInvalidOrder = Boolean(
    customDraft.from && customDraft.to && customDraft.from > customDraft.to,
  );

  function resetReport() {
    loadedKeyRef.current = '';
    setReport(undefined);
    setStreamingReport('');
    setCacheMeta(undefined);
    setError('');
    setCopied(false);
    onInsightGenerated(false);
    setRevision((n) => n + 1);
  }

  function regenerate() {
    loadedKeyRef.current = '';
    forceNext.current = true;
    setError('');
    setCopied(false);
    setRevision((n) => n + 1);
  }

  function applyCustomRange() {
    if (!draftValid) return;
    loadedKeyRef.current = '';
    setReport(undefined);
    setStreamingReport('');
    setCacheMeta(undefined);
    setError('');
    setCopied(false);
    setCustomRange({ ...customDraft });
    setRevision((n) => n + 1);
  }

  useEffect(() => {
    if (!open || !valid) return;
    const requestKey = `${from}-${to}-${revision}`;
    if (loadedKeyRef.current === requestKey && !forceNext.current) return;

    const controller = new AbortController();
    const { signal } = controller;
    const start = new Date(`${from}T00:00:00`);
    const end = new Date(`${to}T00:00:00`);
    end.setDate(end.getDate() + 1);
    const force = forceNext.current;
    forceNext.current = false;
    onLoadingChange(true);

    async function loadReport() {
      setLoading(true);
      setStreamingReport('');
      setError('');
      try {
        const response = await fetch('/api/ai/insights', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({
            start,
            end,
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            force,
          }),
        });
        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || `请求失败 (${response.status})`);
        }
        const cacheHeader = response.headers.get('X-Report-Cache');
        const generatedAt =
          response.headers.get('X-Report-Generated-At') || undefined;
        if (cacheHeader === 'empty') {
          loadedKeyRef.current = requestKey;
          setReport('');
          setCacheMeta({ status: 'empty' });
          onInsightGenerated(false);
          return;
        }
        if (!response.body) throw new Error('报告流不可用');

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let markdown = '';
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          markdown += decoder.decode(value, { stream: true });
          setStreamingReport(markdown);
        }
        markdown += decoder.decode();
        loadedKeyRef.current = requestKey;
        setReport(markdown);
        setStreamingReport('');
        setCacheMeta({
          status: cacheHeader === 'hit' ? 'hit' : 'miss',
          generatedAt,
        });
        onInsightGenerated(Boolean(markdown));
      } catch (cause) {
        if (!signal.aborted) {
          setStreamingReport('');
          setError(cause instanceof Error ? cause.message : '报告生成失败');
        }
      } finally {
        if (!signal.aborted) {
          setLoading(false);
          onLoadingChange(false);
        }
      }
    }

    void loadReport();
    return () => {
      controller.abort();
      onLoadingChange(false);
    };
  }, [open, valid, from, to, revision, onLoadingChange, onInsightGenerated]);

  const visibleReport = streamingReport || report;

  async function handleCopy() {
    if (!visibleReport) return;
    try {
      await navigator.clipboard.writeText(visibleReport);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  }

  const generatedLabel = formatGeneratedAt(cacheMeta?.generatedAt);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88dvh] w-[94vw] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        {/* Header */}
        <div className="flex items-center justify-between border-b px-5 py-3.5">
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <CalendarRange className="h-4 w-4 text-primary" />
            AI 周期报告
          </DialogTitle>
          <DialogClose asChild>
            <Button
              size="icon"
              variant="ghost"
              className="-mr-1 h-8 w-8 text-muted-foreground"
              aria-label="关闭"
            >
              <X className="h-4 w-4" />
            </Button>
          </DialogClose>
        </div>

        {/* Compact Controls */}
        <div className="space-y-3 border-b bg-muted/20 px-5 py-3">
          <div className="grid grid-cols-4 rounded-lg bg-muted p-1">
            {modes.map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={mode === value}
                className="rounded-md py-1.5 text-xs font-medium text-muted-foreground transition-all aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm sm:text-sm"
                onClick={() => {
                  if (mode !== value) {
                    resetReport();
                    setMode(value);
                    setOffset(value === '周报' ? -1 : 0);
                  }
                }}
              >
                {value}
              </button>
            ))}
          </div>

          {mode === '自定义' ? (
            <div className="space-y-2">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                <label className="space-y-1 text-xs text-muted-foreground">
                  <span>开始日期</span>
                  <Input
                    type="date"
                    max={today}
                    value={customDraft.from}
                    className="h-9 bg-background text-xs sm:text-sm"
                    onChange={(e) =>
                      setCustomDraft({ ...customDraft, from: e.target.value })
                    }
                  />
                </label>
                <label className="space-y-1 text-xs text-muted-foreground">
                  <span>结束日期</span>
                  <Input
                    type="date"
                    min={customDraft.from || undefined}
                    max={today}
                    value={customDraft.to}
                    className="h-9 bg-background text-xs sm:text-sm"
                    onChange={(e) =>
                      setCustomDraft({ ...customDraft, to: e.target.value })
                    }
                  />
                </label>
                <Button
                  type="button"
                  size="sm"
                  className="h-9 px-4"
                  disabled={!draftValid || loading}
                  onClick={applyCustomRange}
                >
                  生成报告
                </Button>
              </div>
              {draftInvalidOrder && (
                <p className="text-xs text-destructive">
                  结束日期不能早于开始日期
                </p>
              )}
              <DialogDescription className="text-xs">
                {valid
                  ? `当前区间：${from} 至 ${to}${to === today ? ' · 截至今天' : ''}`
                  : '选择起止日期后点击生成报告'}
              </DialogDescription>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2 rounded-lg border bg-background px-1.5 py-1">
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 shrink-0"
                title="上一期"
                onClick={() => {
                  resetReport();
                  setOffset(offset - 1);
                }}
              >
                <Icon.ChevronLeft size={16} />
              </Button>
              <DialogDescription className="flex flex-wrap items-center justify-center gap-1.5 text-center text-xs text-foreground sm:text-sm">
                <span className="font-medium tabular-nums">
                  {from} 至 {to}
                </span>
                {to === today && (
                  <Badge
                    variant="secondary"
                    className="px-1.5 py-0 text-[11px] font-normal"
                  >
                    截至今天
                  </Badge>
                )}
              </DialogDescription>
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 shrink-0"
                disabled={!offset}
                title="下一期"
                onClick={() => {
                  resetReport();
                  setOffset(offset + 1);
                }}
              >
                <Icon.ChevronRight size={16} />
              </Button>
            </div>
          )}
        </div>

        {/* Report Body */}
        <div
          key={`${from}-${to}`}
          className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-sm leading-7"
          aria-live="polite"
        >
          {loading && !visibleReport && (
            <div className="flex flex-col items-center justify-center gap-2.5 py-14 text-muted-foreground">
              <Icon.Loader2 className="animate-spin text-primary" size={22} />
              <p className="text-sm">正在梳理本期笔记并生成报告…</p>
            </div>
          )}

          {loading && report && !streamingReport && (
            <div className="mb-3 flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
              <Icon.Loader2 className="animate-spin" size={14} />
              正在重新生成本期报告…
            </div>
          )}

          {visibleReport ? (
            <div className="rounded-lg border bg-card/60 p-4 sm:p-5">
              <MessageResponse className="space-y-3 leading-7 [overflow-wrap:anywhere]">
                {visibleReport}
              </MessageResponse>
            </div>
          ) : null}

          {!loading && !visibleReport && !error && mode === '自定义' && !valid && (
            <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
              <CalendarRange className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-sm font-medium text-foreground">
                选择自定义时间范围
              </p>
              <p className="text-xs text-muted-foreground">
                指定开始和结束日期后，为你总结该阶段的所有记录。
              </p>
            </div>
          )}

          {report === '' && !loading && (
            <div className="flex flex-col items-center justify-center gap-2 py-14 text-center">
              <FileText className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-sm font-medium text-foreground">
                本期没有可分析的文字
              </p>
              <p className="text-xs text-muted-foreground">
                试试切换到上一期，或换一个更长的时间维度。
              </p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/5 p-3.5 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        {(report !== undefined || error) && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t bg-muted/20 px-5 py-3">
            <span className="text-xs text-muted-foreground">
              {cacheMeta?.status === 'hit' && generatedLabel
                ? `来自缓存 · 生成于 ${generatedLabel}`
                : cacheMeta?.status === 'miss' && generatedLabel
                  ? `生成于 ${generatedLabel}`
                  : ''}
            </span>
            <div className="flex items-center gap-2">
              {visibleReport && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 gap-1.5 text-xs"
                  onClick={handleCopy}
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      已复制
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      复制报告
                    </>
                  )}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 gap-1.5 text-xs"
                disabled={loading}
                onClick={regenerate}
              >
                <Icon.RefreshCw
                  size={13}
                  className={loading ? 'animate-spin' : ''}
                />
                {error ? '重试' : '重新生成'}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
