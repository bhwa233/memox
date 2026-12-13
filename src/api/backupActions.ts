'use server';
import { db, memos, tags, memoTags, links, memoStatistics } from '@/db';
import { eq, isNull } from 'drizzle-orm';
import { after } from 'next/server';
import { generateMemoEmbedding } from './dbActions';
import { validateNote, type BackupNote } from '@/lib/backup';

export async function exportNotes(): Promise<BackupNote[]> {
  const rows = await db
    .select({
      id: memos.id,
      content: memos.content,
      createdAt: memos.createdAt,
      updatedAt: memos.updatedAt,
      images: memos.images,
      tag: tags.name,
      link: { link: links.link, text: links.text, createdAt: links.createdAt },
    })
    .from(memos)
    .leftJoin(memoTags, eq(memos.id, memoTags.memoId))
    .leftJoin(tags, eq(tags.id, memoTags.tagId))
    .leftJoin(links, eq(memos.id, links.memoId))
    .where(isNull(memos.deletedAt));
  const notes = new Map<string, BackupNote>();
  for (const { images, tag, link, ...row } of rows) {
    if (!notes.has(row.id))
      notes.set(row.id, {
        ...row,
        images: JSON.parse(images),
        tags: [],
        link: link ?? undefined,
      });
    if (tag) notes.get(row.id)!.tags.push(tag);
  }
  return [...notes.values()];
}

export async function existingIds() {
  return (await db.select({ id: memos.id }).from(memos)).map((r) => r.id);
}

export async function restoreNote(row: BackupNote) {
  validateNote(row);
  const { id, content, images, createdAt, updatedAt, link } = row;
  const added = await db.transaction(async (tx) => {
    const inserted = await tx
      .insert(memos)
      .values({
        id,
        content,
        createdAt,
        updatedAt,
        images: JSON.stringify(images),
      })
      .onConflictDoNothing()
      .returning({ id: memos.id });
    if (!inserted.length) return false;
    for (const name of new Set(row.tags)) {
      await tx
        .insert(tags)
        .values({ id: crypto.randomUUID(), name, createdAt })
        .onConflictDoNothing();
      const [tag] = await tx
        .select({ id: tags.id })
        .from(tags)
        .where(eq(tags.name, name));
      await tx.insert(memoTags).values({ memoId: id, tagId: tag.id });
    }
    if (link)
      await tx
        .insert(links)
        .values({
          id: crypto.randomUUID(),
          memoId: id,
          link: link.link,
          text: link.text,
          createdAt: link.createdAt,
        });
    await tx.delete(memoStatistics).where(eq(memoStatistics.id, 'latest'));
    return true;
  });
  if (added && content.trim()) after(() => generateMemoEmbedding(id, content));
  return added;
}
