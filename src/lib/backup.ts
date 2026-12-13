export type BackupNote = {
  id: string;
  content: string;
  createdAt: string;
  updatedAt: string;
  images: string[];
  tags: string[];
  link?: { link: string; text: string | null; createdAt: string };
};

export function validateNote(row: BackupNote) {
  if (
    !row ||
    typeof row.id !== 'string' ||
    !row.id ||
    typeof row.content !== 'string' ||
    !Array.isArray(row.tags) ||
    !Array.isArray(row.images) ||
    [...row.tags, ...row.images].some(
      (s) => typeof s !== 'string' || !s.trim(),
    ) ||
    (!row.content.trim() && !row.images.length) ||
    [row.createdAt, row.updatedAt].some(
      (d) => typeof d !== 'string' || !Number.isFinite(Date.parse(d)),
    ) ||
    (row.link &&
      (!/^https?:\/\//i.test(row.link.link) ||
        !Number.isFinite(Date.parse(row.link.createdAt)) ||
        (row.link.text !== null && typeof row.link.text !== 'string')))
  )
    throw new Error('备份记录格式无效');
}
