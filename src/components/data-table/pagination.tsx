import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { formatNumber } from '@/lib/format';
import { cn } from '@/lib/utils';
import { PAGE_SIZE_OPTIONS, pageWindow } from './pagination-utils';

interface PaginationProps {
  /** Page courante, indexée à partir de 0 comme l'API. */
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  onSizeChange?: (size: number) => void;
  className?: string;
}

export function Pagination({
  page,
  size,
  totalElements,
  totalPages,
  onPageChange,
  onSizeChange,
  className,
}: PaginationProps) {
  const from = totalElements === 0 ? 0 : page * size + 1;
  const to = Math.min((page + 1) * size, totalElements);

  return (
    <nav
      aria-label="Pagination"
      className={cn(
        'flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex items-center gap-3 text-[13px] text-muted-foreground">
        <span className="tabular">
          <span className="font-medium text-foreground">
            {formatNumber(from)}–{formatNumber(to)}
          </span>{' '}
          sur <span className="font-medium text-foreground">{formatNumber(totalElements)}</span>
        </span>
        {onSizeChange && (
          <Select value={String(size)} onValueChange={(value) => onSizeChange(Number(value))}>
            <SelectTrigger className="h-8 w-auto gap-1.5 px-2.5 text-[13px]" aria-label="Lignes par page">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZE_OPTIONS.map((option) => (
                <SelectItem key={option} value={String(option)}>
                  {option} / page
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 0}
          aria-label="Page précédente"
        >
          <ChevronLeft />
        </Button>
        <div className="hidden items-center gap-1 sm:flex">
          {pageWindow(page, totalPages).map((item, index) =>
            item === 'ellipsis' ? (
              <span key={`e${index}`} className="px-1.5 text-muted-foreground" aria-hidden="true">
                …
              </span>
            ) : (
              <Button
                key={item}
                variant={item === page ? 'secondary' : 'ghost'}
                size="icon-sm"
                className={cn('tabular', item === page && 'font-semibold')}
                onClick={() => onPageChange(item)}
                aria-current={item === page ? 'page' : undefined}
                aria-label={`Page ${item + 1}`}
              >
                {item + 1}
              </Button>
            ),
          )}
        </div>
        <span className="px-2 text-[13px] text-muted-foreground sm:hidden">
          {page + 1} / {Math.max(totalPages, 1)}
        </span>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages - 1}
          aria-label="Page suivante"
        >
          <ChevronRight />
        </Button>
      </div>
    </nav>
  );
}
