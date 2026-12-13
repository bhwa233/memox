/** @jest-environment node */
import { expect, jest, test, beforeEach } from '@jest/globals';

const mockRows = jest.fn<(...args: any[]) => any>();
const mockCache = jest.fn<(...args: any[]) => any>();
const mockUpsert = jest.fn<(...args: any[]) => any>();
const mockInsertedValue = jest.fn<(...args: any[]) => any>();
const mockSchema = jest.requireActual('@/db/schema') as typeof import('@/db/schema');
jest.mock('@/db', () => ({
  ...(jest.requireActual('@/db/schema') as typeof import('@/db/schema')),
  db: {
    select: () => ({ from: (table: unknown) => ({ where: () => table === mockSchema.syncMetadata
      ? { limit: () => mockCache() }
      : { orderBy: () => mockRows() } }) }),
    insert: () => ({ values: (value: unknown) => { mockInsertedValue(value); return { onConflictDoUpdate: mockUpsert }; } }),
  },
}));
jest.mock('ai', () => ({ streamText: jest.fn() }));
jest.mock('@ai-sdk/openai-compatible', () => ({ createOpenAICompatible: () => (model: string) => model }));
jest.mock('@/components/ai-elements/message', () => ({ MessageResponse: ({ children }: { children: string }) => children }));

const { period } = jest.requireActual<typeof import('./AIInsightDialog')>('./AIInsightDialog');
const { POST } = jest.requireActual<typeof import('../../app/api/ai/insights/route')>('../../app/api/ai/insights/route');
const { streamText } = jest.requireMock<typeof import('ai')>('ai');

const note = { id: 'memo-1', createdAt: '2026-01-02T15:00:00Z', content: '记录了一件事' };
const body = { start: '2026-01-01T00:00:00Z', end: '2026-02-01T00:00:00Z', timeZone: 'Asia/Hong_Kong' };
const request = (extra: Record<string, unknown> = {}) => POST(new Request('http://localhost/api/ai/insights', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, ...extra }),
}));
const stream = (parts: string[]) => ({ textStream: (async function* () { for (const part of parts) yield part; })() });

beforeEach(() => {
  jest.clearAllMocks();
  mockCache.mockResolvedValue([]);
  mockUpsert.mockResolvedValue(undefined);
  mockInsertedValue.mockReset();
  mockRows.mockResolvedValue([note]);
  jest.mocked(streamText).mockReturnValue(stream(['# 本期回顾', '\n写下的一件事']) as never);
});

test('calendar ranges cross years and include leap days', () => {
  expect(period('周报', -1, new Date(2026, 0, 5))).toEqual({ from: '2025-12-29', to: '2026-01-04' });
  expect(period('月报', -1, new Date(2024, 2, 31)).to).toBe('2024-02-29');
  expect(period('年报', 0, new Date(2026, 0, 5)).to).toBe('2026-01-05');
});

test('streams Markdown and saves it only after generation completes', async () => {
  const response = await request();
  expect(response.headers.get('X-Report-Cache')).toBe('miss');
  expect(await response.text()).toBe('# 本期回顾\n写下的一件事');
  expect(mockUpsert).toHaveBeenCalledTimes(1);
  expect(jest.mocked(streamText).mock.calls[0][0]).toMatchObject({ reasoning: 'none', providerOptions: { siliconflow: { enable_thinking: false } } });
  expect(jest.mocked(streamText).mock.calls[0][0].prompt).toContain('记录了一件事');
});

test('returns a matching cached report without calling the model', async () => {
  const generatedAt = '2026-02-01T00:00:00.000Z';
  await (await request()).text();
  const cachedValue = JSON.parse(mockInsertedValue.mock.calls[0][0].value as string);
  mockCache.mockResolvedValue([{ value: JSON.stringify({ ...cachedValue, generatedAt }) }]);
  jest.mocked(streamText).mockClear();

  const response = await request();
  expect(response.headers.get('X-Report-Cache')).toBe('hit');
  expect(response.headers.get('X-Report-Generated-At')).toBe(generatedAt);
  expect(await response.text()).toBe(cachedValue.markdown);
  expect(streamText).not.toHaveBeenCalled();
});

test('changed text bypasses cache and a failed stream does not replace it', async () => {
  const existing = { fingerprint: 'old-content', markdown: 'previous report', generatedAt: '2026-01-30' };
  mockCache.mockResolvedValue([{ value: JSON.stringify(existing) }]);
  jest.mocked(streamText).mockReturnValue({ textStream: (async function* () {
    yield 'partial';
    throw new Error('stream failed');
  })() } as never);

  const response = await request();
  await expect(response.text()).rejects.toThrow('stream failed');
  expect(mockUpsert).not.toHaveBeenCalled();
});

test('empty-text periods skip AI generation', async () => {
  mockRows.mockResolvedValue([{ ...note, content: '  ' }]);
  const response = await request();
  expect(response.headers.get('X-Report-Cache')).toBe('empty');
  expect(await response.text()).toBe('');
  expect(streamText).not.toHaveBeenCalled();
});
