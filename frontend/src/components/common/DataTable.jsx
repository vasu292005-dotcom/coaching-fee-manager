import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { CollapseItem } from './CollapseItem';
import { LoadingState } from './LoadingState';
import { SwipeableRow } from './SwipeableRow';

export function DataTable({
  columns,
  data,
  rowKey = (row) => row.id,
  onRowClick,
  emptyState,
  mobileCardRender,
  mobileSwipeActions,
  collapsingRowKey,
  loading = false,
  paginate = true,
  pageSize = 10,
}) {
  const [page, setPage] = useState(1);

  if (loading) {
    return <LoadingState variant="table" rows={5} />;
  }

  if (!data || data.length === 0) {
    return emptyState || null;
  }

  const totalItems = data.length;
  const shouldPaginate = Boolean(paginate) && totalItems > pageSize;
  const totalPages = shouldPaginate ? Math.max(1, Math.ceil(totalItems / pageSize)) : 1;
  const safePage = Math.min(page, totalPages);
  const startIdx = shouldPaginate ? (safePage - 1) * pageSize : 0;
  const endIdx = shouldPaginate ? Math.min(startIdx + pageSize, totalItems) : totalItems;
  const visibleData = shouldPaginate ? data.slice(startIdx, endIdx) : data;

  const resolveRowKey = (row, idx) => {
    if (typeof rowKey === 'function') return rowKey(row) ?? idx;
    if (typeof rowKey === 'string' && row && row[rowKey] !== undefined) return row[rowKey];
    return row?.id ?? idx;
  };

  return (
    <div className="bg-white rounded-2xl border border-[#e6e5e0] shadow-[0_1px_2px_rgba(17,18,20,0.025)] overflow-hidden">
      {/* Desktop Table */}
      <div className={mobileCardRender ? 'hidden md:block overflow-x-auto' : 'overflow-x-auto'}>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#fafaf8] border-b border-[#ecebe6] text-[11px] font-medium uppercase tracking-[0.06em] text-stone-500">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`py-3 px-4 whitespace-nowrap ${col.headerClassName || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f1f0ec] text-[13px]">
            {visibleData.map((row, idx) => {
              const id = resolveRowKey(row, idx);
              const isCollapsing =
                collapsingRowKey !== undefined && collapsingRowKey !== null && collapsingRowKey === id;
              return (
                <tr
                  key={id}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                  onKeyDown={
                    onRowClick
                      ? (e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onRowClick(row);
                          }
                        }
                      : undefined
                  }
                  className={`group transition-all duration-200 ${
                    isCollapsing ? 'opacity-0 scale-y-75 bg-rose-50/40 pointer-events-none' : ''
                  } ${
                    onRowClick
                      ? 'hover:bg-[#fafaf7] cursor-pointer focus-visible:outline-none focus-visible:bg-[#fafaf7]'
                      : 'hover:bg-[#fafaf7]'
                  }`}
                >
                  {columns.map((col) => (
                    <td key={col.key} className={`py-3.5 px-4 align-middle ${col.cellClassName || ''}`}>
                      {col.render ? col.render(row) : row[col.key]}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards (with optional Swipe Actions + Delete Collapse) */}
      {mobileCardRender && (
        <div className="md:hidden divide-y divide-[#f1f0ec]">
          {mobileSwipeActions && visibleData.length > 0 && (
            <div className="px-4 py-1.5 bg-[#fafaf8] text-[10px] font-mono uppercase tracking-wider text-stone-500 flex items-center justify-between">
              <span>Records ({visibleData.length})</span>
              <span>Swipe left for quick actions</span>
            </div>
          )}
          {visibleData.map((row, idx) => {
            const id = resolveRowKey(row, idx);
            const isCollapsing =
              collapsingRowKey !== undefined && collapsingRowKey !== null && collapsingRowKey === id;
            const actions = typeof mobileSwipeActions === 'function' ? mobileSwipeActions(row) : [];

            const innerCard = (
              <div
                onClick={!actions?.length && onRowClick ? () => onRowClick(row) : undefined}
                className={`p-4 transition-colors ${
                  onRowClick ? 'hover:bg-[#fafaf7] cursor-pointer active:bg-[#f4f4f1]' : ''
                }`}
              >
                {mobileCardRender(row)}
              </div>
            );

            return (
              <CollapseItem key={id} collapsed={isCollapsing}>
                {actions && actions.length > 0 ? (
                  <SwipeableRow
                    actions={actions}
                    onPress={onRowClick ? () => onRowClick(row) : undefined}
                  >
                    {innerCard}
                  </SwipeableRow>
                ) : (
                  innerCard
                )}
              </CollapseItem>
            );
          })}
        </div>
      )}

      {/* Pagination Footer */}
      {shouldPaginate && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-[#fafaf8] border-t border-[#ecebe6] text-xs text-stone-500">
          <span className="tabular-nums">
            Showing <strong className="font-semibold text-[#111214]">{startIdx + 1}</strong>–
            <strong className="font-semibold text-[#111214]">{endIdx}</strong> of{' '}
            <strong className="font-semibold text-[#111214]">{totalItems}</strong>
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[#e2e1dc] bg-white text-[#111214] font-medium hover:bg-[#fafaf8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <span className="px-2 font-medium text-[#111214] tabular-nums">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-[#e2e1dc] bg-white text-[#111214] font-medium hover:bg-[#fafaf8] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              Next
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
