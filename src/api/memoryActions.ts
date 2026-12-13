'use server';
import { and, desc, inArray, isNull } from 'drizzle-orm';
import { db, memos } from '@/db';
import { reviewIds, type Scope } from '@/lib/memory';
import { memorySearch } from '@/lib/memorySearch';

export async function dailyReview(zone: string) {
  const all = await db
    .select({ id: memos.id, createdAt: memos.createdAt })
    .from(memos)
    .where(isNull(memos.deletedAt))
    .orderBy(desc(memos.createdAt), memos.id);
  const { anniversaries, random } = reviewIds(all, zone);
  const selected = await db
    .select({
      id: memos.id,
      createdAt: memos.createdAt,
      content: memos.content,
      images: memos.images,
    })
    .from(memos)
    .where(
      and(
        isNull(memos.deletedAt),
        inArray(memos.id, [...anniversaries, ...random]),
      ),
    );
  const byId = new Map(
    selected.map((row) => [
      row.id,
      { ...row, images: JSON.parse(row.images) as string[] },
    ]),
  );
  const pick = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? []);
  return { 历史上的今天: pick(anniversaries), 随机回忆: pick(random) };
}

export async function findMemories(
  text: string,
  scope: Scope,
  exclude?: string,
) {
  return memorySearch(text, scope, exclude);
}
