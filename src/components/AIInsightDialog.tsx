import React, { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { MessageResponse } from '@/components/ai-elements/message';
import Icon from './Icon';

const modes = ['周报', '月报', '年报', '自定义'] as const;
type Mode = typeof modes[number];
const dateKey = (d: Date) => d.toLocaleDateString('sv-SE');

export function period(mode: Mode, offset: number, now: Date) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const monday = now.getDate() - (now.getDay() + 6) % 7;
  const boundary = (n: number) => {
    if (mode === '年报') return new Date(year + n, 0, 1);
    if (mode === '月报') return new Date(year, month + n, 1);
    return new Date(year, month, monday + 7 * n);
  };
  const last = boundary(offset + 1);
  last.setDate(last.getDate() - 1);
  return { from: dateKey(boundary(offset)), to: dateKey(last > now ? now : last) };
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLoadingChange: (loading: boolean) => void;
  onInsightGenerated: (hasData: boolean) => void;
}

export function AIInsightDialog({ open, onOpenChange, onLoadingChange, onInsightGenerated }: Props) {
  const [mode, setMode] = useState<Mode>('周报');
  const [offset, setOffset] = useState(-1);
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [report, setReport] = useState<string>();
  const [streamingReport, setStreamingReport] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const forceNext = useRef(false);
  const now = new Date();
  const today = dateKey(now);
  const { from, to } = mode === '自定义' ? custom : period(mode, offset, now);
  const valid = Boolean(from && to && from <= to && to <= today);

  function resetReport() {
    setReport(undefined);
    setStreamingReport('');
    setError('');
    onInsightGenerated(false);
    setRevision(n => n + 1);
  }

  function regenerate() {
    forceNext.current = true;
    setError('');
    setRevision(n => n + 1);
  }

  useEffect(() => {
    if (!open || !valid) return;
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
          method: 'POST', headers: { 'Content-Type': 'application/json' }, signal,
          body: JSON.stringify({ start, end, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone, force }),
        });
        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || `请求失败 (${response.status})`);
        }
        if (response.headers.get('X-Report-Cache') === 'empty') {
          setReport('');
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
        setReport(markdown);
        setStreamingReport('');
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

  return <Dialog open={open} onOpenChange={next => { resetReport(); onOpenChange(next); }}>
    <DialogContent className="flex max-h-[90dvh] w-[94vw] max-w-2xl flex-col gap-4 overflow-hidden p-4 sm:p-6">
      <DialogTitle>AI 周期报告</DialogTitle>
      <div className="grid grid-cols-4 rounded-md bg-muted p-1">
        {modes.map(value => <button key={value} aria-pressed={mode === value}
          className="rounded py-1.5 text-sm text-muted-foreground aria-pressed:bg-background aria-pressed:text-foreground aria-pressed:shadow-sm"
          onClick={() => { if (mode !== value) { resetReport(); setMode(value); setOffset(value === '周报' ? -1 : 0); } }}>
          {value}
        </button>)}
      </div>
      {mode === '自定义' && <div className="grid grid-cols-2 gap-2">
        {(['from', 'to'] as const).map(key => <label key={key} className="text-xs text-muted-foreground">
          {key === 'from' ? '开始日期' : '结束日期'}
          <input type="date" max={today} value={custom[key]} className="mt-1 block w-full min-w-0 rounded border bg-background p-1.5 text-sm text-foreground"
            onChange={e => { resetReport(); setCustom({ ...custom, [key]: e.target.value }); }} />
        </label>)}
      </div>}
      <div className="flex items-center justify-between gap-1">
        {mode !== '自定义' && <Button size="icon" variant="ghost" title="上一期" onClick={() => { resetReport(); setOffset(offset - 1); }}><Icon.ChevronLeft size={16} /></Button>}
        <DialogDescription className="flex-1 text-center text-xs sm:text-sm">
          {valid ? `${from} 至 ${to}${to === today ? ' · 截至今天' : ''}` : '请选择有效的起止日期'}
        </DialogDescription>
        {mode !== '自定义' && <Button size="icon" variant="ghost" disabled={!offset} title="下一期" onClick={() => { resetReport(); setOffset(offset + 1); }}><Icon.ChevronRight size={16} /></Button>}
      </div>
      <div key={`${from}-${to}`} className="min-h-0 overflow-y-auto text-sm leading-6" aria-live="polite">
        {loading && !visibleReport && <p className="flex justify-center gap-2 py-8"><Icon.Loader2 className="animate-spin" size={18} />正在生成报告…</p>}
        {visibleReport ? <MessageResponse className="[overflow-wrap:anywhere]">{visibleReport}</MessageResponse> : null}
        {report === '' && !loading && <p className="py-6 text-center text-muted-foreground">本期没有可分析的文字</p>}
        {loading && report && <p className="py-2 text-center text-xs text-muted-foreground">正在重新生成…</p>}
        {error && <p role="alert" className="py-4 text-destructive">{error}</p>}
      </div>
      {(report !== undefined || error) && <Button variant="outline" size="sm" className="self-center" onClick={regenerate}>
        <Icon.RefreshCw size={14} className="mr-2" />{error ? '重试' : '重新生成'}
      </Button>}
    </DialogContent>
  </Dialog>;
}
