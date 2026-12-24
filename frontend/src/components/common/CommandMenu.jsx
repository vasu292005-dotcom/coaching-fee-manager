import { ArrowRight, Command, CreditCard, GraduationCap, Layers, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SIDEBAR_NAV_ITEMS } from '../../config/navigation';
import { useCoachingData } from '../../hooks/useCoachingData';
import { usePermissions } from '../../hooks/usePermissions';

/**
 * Linear / Raycast-inspired Cmd+K / Ctrl+K quick command & jump palette.
 */
export function CommandMenu({ isOpen, onClose, onApplySearch }) {
  const navigate = useNavigate();
  const permissions = usePermissions();
  const { students, batches } = useCoachingData();
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const t = setTimeout(() => {
      setQuery('');
      inputRef.current?.focus();
    }, 10);
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey);
    };
  }, [isOpen, onClose]);

  const navActions = useMemo(
    () =>
      SIDEBAR_NAV_ITEMS.filter(
        (item) => !item.permission || permissions[item.permission],
      ).map((item) => ({
        id: `nav-${item.path}`,
        label: item.label,
        hint: item.description,
        group: 'Navigate',
        run: () => {
          onApplySearch?.('');
          navigate(item.path);
          onClose();
        },
      })),
    [permissions, navigate, onClose, onApplySearch],
  );

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matchedNav = navActions.filter(
      (n) => !q || `${n.label} ${n.hint}`.toLowerCase().includes(q),
    );

    const matchedStudents = q
      ? students
          .filter((s) =>
            `${s.name} ${s.rollNo} ${s.guardianName} ${s.classLevel}`
              .toLowerCase()
              .includes(q),
          )
          .slice(0, 5)
          .map((s) => ({
            id: `stu-${s.id}`,
            label: s.name,
            hint: `${s.rollNo} · Class ${s.classLevel}`,
            group: 'Students',
            icon: GraduationCap,
            run: () => {
              onApplySearch?.(s.name);
              navigate('/students');
              onClose();
            },
          }))
      : [];

    const matchedBatches = q
      ? batches
          .filter((b) =>
            `${b.name} ${b.batchCode || ''} ${b.classLevel}`.toLowerCase().includes(q),
          )
          .slice(0, 4)
          .map((b) => ({
            id: `batch-${b.id}`,
            label: b.name,
            hint: `${b.batchCode || ''} · Class ${b.classLevel}`,
            group: 'Batches',
            icon: Layers,
            run: () => {
              onApplySearch?.(b.name);
              navigate('/batches');
              onClose();
            },
          }))
      : [];

    return { matchedNav, matchedStudents, matchedBatches };
  }, [query, navActions, students, batches, navigate, onClose, onApplySearch]);

  if (!isOpen) return null;

  const hasAny =
    results.matchedNav.length > 0 ||
    results.matchedStudents.length > 0 ||
    results.matchedBatches.length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-[#0b0c0e]/45 backdrop-blur-[2px] animate-fade-in"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-xl bg-white rounded-2xl border border-[#dfded8] shadow-[0_24px_64px_-12px_rgba(17,18,20,0.28)] overflow-hidden animate-modal-in"
        role="dialog"
        aria-modal="true"
        aria-label="Quick command palette"
      >
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#ecebe6]">
          <Search className="w-4 h-4 text-stone-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to a page, search a student, or find a batch..."
            className="flex-1 text-sm bg-transparent text-[#111214] placeholder:text-stone-400 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded bg-[#f4f4f1] border border-[#e2e1dc] text-[10px] font-mono text-stone-500">
            ESC
          </kbd>
        </div>

        <div className="max-h-[55vh] overflow-y-auto p-2 space-y-3">
          {!hasAny && (
            <div className="py-10 text-center text-xs text-stone-500">
              No matching pages, students, or batches found.
            </div>
          )}

          {results.matchedStudents.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                Students
              </p>
              {results.matchedStudents.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.run}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left hover:bg-[#f5f5f2] cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-stone-500 shrink-0" />
                      <span className="text-[13px] font-medium text-[#111214] truncate">
                        {item.label}
                      </span>
                      <span className="text-xs text-stone-400 truncate">{item.hint}</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}

          {results.matchedBatches.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                Batches
              </p>
              {results.matchedBatches.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={item.run}
                    className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left hover:bg-[#f5f5f2] cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 text-stone-500 shrink-0" />
                      <span className="text-[13px] font-medium text-[#111214] truncate">
                        {item.label}
                      </span>
                      <span className="text-xs text-stone-400 truncate">{item.hint}</span>
                    </div>
                    <ArrowRight className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                  </button>
                );
              })}
            </div>
          )}

          {results.matchedNav.length > 0 && (
            <div>
              <p className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-stone-400">
                Workspace Pages
              </p>
              {results.matchedNav.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.run}
                  className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left hover:bg-[#f5f5f2] cursor-pointer transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CreditCard className="w-3.5 h-3.5 text-stone-400 shrink-0" />
                    <span className="text-[13px] font-medium text-[#111214]">{item.label}</span>
                  </div>
                  <span className="text-[11px] text-stone-400 truncate max-w-[220px]">
                    {item.hint}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="px-4 py-2.5 bg-[#fafaf8] border-t border-[#ecebe6] flex items-center justify-between text-[11px] text-stone-400">
          <span className="inline-flex items-center gap-1.5">
            <Command className="w-3 h-3" />
            Quick jump across your coaching workspace
          </span>
          <span>Click any item to open</span>
        </div>
      </div>
    </div>
  );
}
