import { EmptyState } from './EmptyState';
import { LoadingState } from './LoadingState';

export function DataTable({
  columns,
  data,
  rowKey = 'id',
  loading = false,
  onRowClick,
  mobileCardRender,
  emptyState,
}) {
  if (loading) {
    return <LoadingState variant="table" />;
  }

  if (!data || data.length === 0) {
    return (
      emptyState || (
        <EmptyState
          title="No records available"
          description="There are currently no items to display."
        />
      )
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Desktop Table */}
      <div className={mobileCardRender ? 'hidden md:block overflow-x-auto' : 'overflow-x-auto'}>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={`px-4 py-3 text-xs font-semibold text-slate-600 uppercase tracking-wider whitespace-nowrap ${col.headerClassName || ''}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {data.map((row) => (
              <tr
                key={row[rowKey]}
                onClick={onRowClick ? () => onRowClick(row) : undefined}
                className={`transition-colors ${
                  onRowClick ? 'hover:bg-slate-50 cursor-pointer' : 'hover:bg-slate-50/70'
                }`}
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`px-4 py-3 text-sm text-slate-700 align-middle ${col.cellClassName || ''}`}
                  >
                    {col.render ? col.render(row) : row[col.key]}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Card View */}
      {mobileCardRender && (
        <div className="md:hidden divide-y divide-slate-100 bg-white">
          {data.map((row) => (
            <div
              key={row[rowKey]}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={`p-4 ${onRowClick ? 'active:bg-slate-50 cursor-pointer' : ''}`}
            >
              {mobileCardRender(row)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
