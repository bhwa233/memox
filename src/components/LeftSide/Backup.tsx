'use client';

import { useRef, useState } from 'react';
import {
  AlertCircle,
  Archive,
  CheckCircle2,
  Download,
  Loader2,
  Upload,
} from 'lucide-react';
import { Button } from '../ui/button';
import { Label } from '../ui/label';
import { exportNotes, existingIds, restoreNote } from '@/api/backupActions';
import { uploadToGalleryServer } from '@/api/upload';
import { validateNote, type BackupNote } from '@/lib/backup';
import { cn } from '@/lib/utils';

type Preview = {
  fileName: string;
  notes: BackupNote[];
  files: Record<string, Uint8Array>;
  types: Record<string, string>;
  existing: Set<string>;
  imageCount: number;
  dateRange: string;
  skipCount: number;
  newCount: number;
};

type StatusState = {
  kind: 'progress' | 'success' | 'error';
  text: string;
};

export default function Backup() {
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<StatusState | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function run(action: () => Promise<void>, initialText = '处理中…') {
    setBusy(true);
    setStatus({ kind: 'progress', text: initialText });
    try {
      await action();
    } catch (e) {
      setStatus({
        kind: 'error',
        text: `操作未完成：${e instanceof Error ? e.message : String(e)}`,
      });
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const { zipSync, strToU8 } = await import('fflate');
    setStatus({ kind: 'progress', text: '正在读取所有笔记…' });
    const notes = await exportNotes();
    const totalImages = notes.reduce((sum, n) => sum + n.images.length, 0);
    const files: Record<string, Uint8Array> = {};
    const types: Record<string, string> = {};
    const missing: string[] = [];
    let processedImages = 0;

    for (const [i, row] of notes.entries()) {
      validateNote(row);
      for (const [j, src] of row.images.entries()) {
        processedImages += 1;
        setStatus({
          kind: 'progress',
          text: `正在打包图片 ${processedImages}/${totalImages}…`,
        });
        try {
          const res = await fetch(src, { credentials: 'omit' });
          const blob = await res.blob();
          if (!res.ok || !blob.type.startsWith('image/') || !blob.size) {
            throw new Error('无法读取原图');
          }
          const path = `images/${i}-${j}.${blob.type.split('/')[1].split('+')[0]}`;
          files[path] = new Uint8Array(await blob.arrayBuffer());
          types[path] = blob.type;
          row.images[j] = path;
        } catch (e) {
          missing.push(`${row.id} 图片 ${j + 1}: ${String(e)}`);
        }
      }
    }

    if (missing.length) throw new Error(missing.join('；'));

    setStatus({ kind: 'progress', text: '正在生成压缩包…' });
    files['memox.json'] = strToU8(JSON.stringify({ version: 1, notes, types }));
    const a = document.createElement('a');
    a.download = `MemoX-${new Date().toISOString().split('T')[0]}.zip`;
    a.href = URL.createObjectURL(
      new Blob([new Uint8Array(zipSync(files))], { type: 'application/zip' }),
    );
    a.click();
    URL.revokeObjectURL(a.href);

    setStatus({
      kind: 'success',
      text: `已导出 ${notes.length} 条笔记、${Object.keys(types).length} 张图片`,
    });
  }

  async function inspect(file: File) {
    setPreview(undefined);
    setStatus({ kind: 'progress', text: '正在校验备份文件…' });
    const { unzipSync, strFromU8 } = await import('fflate');
    const files = unzipSync(new Uint8Array(await file.arrayBuffer()));
    if (!files['memox.json']) throw new Error('未找到 MemoX 清单');
    const { version, notes, types } = JSON.parse(
      strFromU8(files['memox.json']),
    );
    if (version !== 1 || !Array.isArray(notes)) {
      throw new Error('备份格式不支持');
    }

    const ids = new Set<string>();
    for (const row of notes) {
      validateNote(row);
      if (ids.has(row.id)) throw new Error('备份中有重复 ID');
      ids.add(row.id);
      for (const path of row.images) {
        if (!files[path]?.length || !types[path]?.startsWith('image/')) {
          throw new Error(`缺少图片 ${path}`);
        }
      }
    }

    const existing = new Set(await existingIds());
    const dates = notes.map((n: BackupNote) => n.createdAt).sort();
    const dateRange = dates.length
      ? `${dates[0].split('T')[0]} 至 ${dates[dates.length - 1].split('T')[0]}`
      : '无日期';
    const imageCount = notes.reduce(
      (sum: number, n: BackupNote) => sum + n.images.length,
      0,
    );
    const skipCount = notes.filter((n: BackupNote) => existing.has(n.id)).length;
    const newCount = notes.length - skipCount;

    setPreview({
      fileName: file.name,
      notes,
      files,
      types,
      existing,
      imageCount,
      dateRange,
      skipCount,
      newCount,
    });
    setStatus(null);
  }

  async function restore(p: Preview) {
    let count = 0;
    const targetNotes = p.notes.filter((row) => !p.existing.has(row.id));
    try {
      for (const [index, row] of targetNotes.entries()) {
        setStatus({
          kind: 'progress',
          text: `正在恢复笔记 ${index + 1}/${targetNotes.length}…`,
        });
        const images: string[] = [];
        for (const path of row.images) {
          const url = await uploadToGalleryServer(
            new File([new Uint8Array(p.files[path])], path.split('/').pop()!, {
              type: p.types[path],
            }),
          );
          if (!url) throw new Error(`图片上传失败 ${path}`);
          images.push(url);
        }
        if (await restoreNote({ ...row, images })) count++;
      }
    } catch (e) {
      throw new Error(`已恢复 ${count} 条。${String(e)}`);
    } finally {
      setPreview(undefined);
    }

    setStatus({
      kind: 'success',
      text: `已恢复 ${count} 条笔记，跳过 ${p.notes.length - count} 条已有记录。刷新页面即可查看。`,
    });
  }

  return (
    <div className="space-y-4 text-sm">
      <div className="space-y-2">
        <Label className="flex flex-col space-y-1">
          <span>导出完整备份</span>
          <span className="text-xs font-normal leading-snug text-muted-foreground">
            打包所有笔记、标签、链接与原图为一个 ZIP 文件，方便离线归档或迁移
          </span>
        </Label>
        <Button
          type="button"
          variant="outline"
          className="w-full gap-2"
          disabled={busy}
          onClick={() => run(save, '正在准备导出…')}
        >
          {busy && status?.text.includes('打包') ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          下载完整备份 (.zip)
        </Button>
      </div>

      <div className="space-y-2">
        <Label className="flex flex-col space-y-1">
          <span>从 ZIP 合并恢复</span>
          <span className="text-xs font-normal leading-snug text-muted-foreground">
            自动跳过同 ID 记录，仅补充缺失的笔记，不会覆盖现有内容
          </span>
        </Label>
        <input
          ref={fileInputRef}
          type="file"
          accept=".zip"
          className="hidden"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) run(() => inspect(file), '正在校验备份文件…');
            e.target.value = '';
          }}
        />
        <Button
          type="button"
          variant="outline"
          className="w-full gap-2 border-dashed"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload className="h-4 w-4" />
          选择备份文件 (.zip)
        </Button>
      </div>

      {preview && (
        <div className="space-y-3 rounded-lg border bg-muted/30 p-3 text-xs">
          <div className="flex items-center gap-2 font-medium text-foreground">
            <Archive className="h-4 w-4 shrink-0 text-primary" />
            <span className="truncate">{preview.fileName}</span>
          </div>
          <div className="grid grid-cols-2 gap-2 text-muted-foreground">
            <div className="rounded-md bg-background px-2.5 py-1.5">
              <div className="text-[11px]">备份总量</div>
              <div className="font-medium text-foreground">
                {preview.notes.length} 条笔记 · {preview.imageCount} 张图
              </div>
            </div>
            <div className="rounded-md bg-background px-2.5 py-1.5">
              <div className="text-[11px]">预计写入</div>
              <div className="font-medium text-foreground">
                新增 {preview.newCount} 条 · 跳过 {preview.skipCount} 条
              </div>
            </div>
          </div>
          <p className="text-[11px] text-muted-foreground">
            时间跨度：{preview.dateRange}
          </p>
          <div className="flex items-center gap-2 pt-0.5">
            <Button
              type="button"
              size="sm"
              className="flex-1"
              disabled={busy || preview.newCount === 0}
              onClick={() => run(() => restore(preview), '正在合并恢复…')}
            >
              {preview.newCount === 0
                ? '没有需要新增的记录'
                : `确认恢复 ${preview.newCount} 条`}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => setPreview(undefined)}
            >
              取消
            </Button>
          </div>
        </div>
      )}

      {status && (
        <div
          role="status"
          className={cn(
            'flex items-start gap-2 rounded-lg border px-3 py-2 text-xs leading-5 break-words',
            status.kind === 'error' &&
              'border-destructive/30 bg-destructive/5 text-destructive',
            status.kind === 'success' &&
              'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
            status.kind === 'progress' &&
              'border-border bg-muted/40 text-muted-foreground',
          )}
        >
          {status.kind === 'progress' && (
            <Loader2 className="mt-0.5 h-3.5 w-3.5 shrink-0 animate-spin" />
          )}
          {status.kind === 'success' && (
            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          {status.kind === 'error' && (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          )}
          <span>{status.text}</span>
        </div>
      )}
    </div>
  );
}
