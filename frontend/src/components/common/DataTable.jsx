import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { LoadingState } from './LoadingState';

export function DataTable({
  columns,
  data,
  rowKey = (row) => row.id,
  onRowClick,
  emptyState,
  mobileCardRender,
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
    <div className="bg-white rounded-xl border border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.03)] overflow-hidden">
      {/* Desktop Table */}
      <div className={mobileCardRender ? 'hidden md:block overflow-x-auto' : 'overflow-x-auto'}>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50/85 border-b border-slate-200/85 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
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
          <tbody className="divide-y divide-slate-100 text-[13px]">
            {visibleData.map((row, idx) => (
              <tr
                key={resolveRowKey(row, idx)}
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
                className={`transition-colors duration-100 ${
                  onRowClick
                    ? 'hover:bg-indigo-50/35 cursor-pointer focus-visible:outline-none focus-visible:bg-indigo-50/40'
                    : 'hover:bg-slate-50/75'
                }`}
              >
                {columns.map((col) => (
                  <td key={col.key} className={`py-3.5 px-4 align-middle ${col.cellClassName || ''}`}>
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      {mobileCardRender && (
        <div className="md:hidden divide-y divide-slate-100">
          {visibleData.map((row, idx) => (
            <div
              key={resolveRowKey(row, idx)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`p-4 transition-colors ${onRowClick ? 'hover:bg-slate-50 cursor-pointer active:bg-slate-100/70' : ''}`}
            >
              {mobileCardRender(row)}
            </div>
          ))}
        </div>
      )}

      {/* Pagination Footer */}
      {shouldPaginate && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 bg-slate-50/70 border-t border-slate-200/80 text-xs text-slate-500">
          <span className="tabular-nums">
            Showing <strong className="font-semibold text-slate-700">{startIdx + 1}</strong>–
            <strong className="font-semibold text-slate-700">{endIdx}</strong> of{' '}
            <strong className="font-semibold text-slate-700">{totalItems}</strong>
          </span>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Prev
            </button>
            <span className="px-2 font-medium text-slate-700 tabular-nums">
              Page {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 h-7 px-2.5 rounded-md border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-50 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer transition-colors"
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
