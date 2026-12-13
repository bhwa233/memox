import { useState } from 'react';
import { Button } from '../ui/button';
import { exportNotes, existingIds, restoreNote } from '@/api/backupActions';
import { uploadToGalleryServer } from '@/api/upload';
import { validateNote, type BackupNote } from '@/lib/backup';

type Preview = {
  notes: BackupNote[];
  files: Record<string, Uint8Array>;
  types: Record<string, string>;
  existing: Set<string>;
};
export default function Backup() {
  const [preview, setPreview] = useState<Preview>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage('处理中…');
    try {
      await action();
    } catch (e) {
      setMessage(`操作未完成：${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  }
  async function save() {
    const { zipSync, strToU8 } = await import('fflate');
    const notes = await exportNotes();
    const files: Record<string, Uint8Array> = {},
      types: Record<string, string> = {};
    const missing: string[] = [];
    for (const [i, row] of notes.entries()) {
      validateNote(row);
      for (const [j, src] of row.images.entries()) {
        try {
          const res = await fetch(src, { credentials: 'omit' });
          const blob = await res.blob();
          if (!res.ok || !blob.type.startsWith('image/') || !blob.size)
            throw new Error('无法读取原图');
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
    files['memox.json'] = strToU8(JSON.stringify({ version: 1, notes, types }));
    const a = document.createElement('a');
    a.download = `MemoX-${new Date().toISOString().split('T')[0]}.zip`;
    a.href = URL.createObjectURL(
      new Blob([new Uint8Array(zipSync(files))], { type: 'application/zip' }),
    );
    a.click();
    URL.revokeObjectURL(a.href);
    setMessage(
      `已打包 ${notes.length} 条记录，${Object.keys(types).length} 张图片`,
    );
  }
  async function inspect(file: File) {
    setPreview(undefined);
    const { unzipSync, strFromU8 } = await import('fflate');
    const files = unzipSync(new Uint8Array(await file.arrayBuffer()));
    if (!files['memox.json']) throw new Error('未找到 MemoX 清单');
    const { version, notes, types } = JSON.parse(
      strFromU8(files['memox.json']),
    );
    if (version !== 1 || !Array.isArray(notes))
      throw new Error('备份格式不支持');
    const ids = new Set<string>();
    for (const row of notes) {
      validateNote(row);
      if (ids.has(row.id)) throw new Error('备份中有重复 ID');
      ids.add(row.id);
      for (const path of row.images)
        if (!files[path]?.length || !types[path]?.startsWith('image/'))
          throw new Error(`缺少图片 ${path}`);
    }
    const existing = new Set(await existingIds());
    setPreview({ notes, files, types, existing });
    const dates = notes.map((n) => n.createdAt).sort();
    setMessage(
      `${notes.length} 条记录，${notes.reduce((sum, n) => sum + n.images.length, 0)} 张图片。${dates.length ? dates[0].split('T')[0] + ' 至 ' + dates[dates.length - 1].split('T')[0] : ''}。跳过 ${notes.filter((n) => existing.has(n.id)).length} 条同 ID 记录，不覆盖。`,
    );
  }
  async function restore(p: Preview) {
    let count = 0;
    try {
      for (const row of p.notes) {
        if (p.existing.has(row.id)) continue;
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
    setMessage(
      `已恢复 ${count} 条，跳过 ${p.notes.length - count} 条。刷新页面查看。`,
    );
  }
  return (
    <div className="space-y-2 text-sm">
      <Button variant="outline" disabled={busy} onClick={() => run(save)}>
        下载完整备份
      </Button>
      <label className="block">
        从 ZIP 合并恢复
        <input
          className="block w-full py-2"
          type="file"
          accept=".zip"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) run(() => inspect(file));
            e.target.value = '';
          }}
        />
      </label>
      <p role="status" className="break-words">
        {message}
      </p>
      {preview && (
        <Button disabled={busy} onClick={() => run(() => restore(preview))}>
          确认合并恢复
        </Button>
      )}
    </div>
  );
}
