import {
  and,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  like,
  lt,
  ne,
  sql,
} from 'drizzle-orm';
import { db, memos, memoTags, tags } from '@/db';
import { generateEmbedding } from '@/services/embeddingService';
import type { Scope } from './memory';

export async function memorySearch(
  query: string,
  scope: Scope,
  exclude?: string,
  top?: number,
) {
  const vector = JSON.stringify(await generateEmbedding(query));
  const distance = sql<number>`vector_distance_cos(${memos.embedding}, vector32(${vector}))`;
  const conditions = [
    isNull(memos.deletedAt),
    isNotNull(memos.embedding),
    ne(memos.content, ''),
    // Keep the chat route's existing cosine-distance relevance criterion.
    lt(distance, 0.8),
  ];
  if (scope.start) conditions.push(gte(memos.createdAt, scope.start));
  if (scope.end) conditions.push(lt(memos.createdAt, scope.end));
  if (scope.text) conditions.push(like(memos.content, `%${scope.text}%`));
  if (exclude) conditions.push(ne(memos.id, exclude));
  if (scope.images !== undefined)
    conditions.push(
      scope.images
        ? sql`json_array_length(${memos.images}) > 0`
        : sql`json_array_length(${memos.images}) = 0`,
    );
  for (const tag of scope.tags)
    conditions.push(
      inArray(
        memos.id,
        db
          .select({ id: memoTags.memoId })
          .from(memoTags)
          .innerJoin(tags, eq(tags.id, memoTags.tagId))
          .where(eq(tags.name, tag)),
      ),
    );
  const result = db
    .select({
      id: memos.id,
      content: memos.content,
      createdAt: memos.createdAt,
      distance,
    })
    .from(memos)
    .where(and(...conditions))
    .orderBy(distance);
  return top ? result.limit(top) : result;
}
