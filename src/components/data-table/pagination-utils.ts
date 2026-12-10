export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

/** Fenêtre de numéros de page (index 0) autour de la page courante, avec ellipses. */
export function pageWindow(page: number, totalPages: number, siblings = 1): (number | 'ellipsis')[] {
  if (totalPages <= 5 + siblings * 2) return Array.from({ length: totalPages }, (_, i) => i);
  const start = Math.max(1, page - siblings);
  const end = Math.min(totalPages - 2, page + siblings);
  const pages: (number | 'ellipsis')[] = [0];
  if (start > 1) pages.push('ellipsis');
  for (let i = start; i <= end; i++) pages.push(i);
  if (end < totalPages - 2) pages.push('ellipsis');
  pages.push(totalPages - 1);
  return pages;
}
