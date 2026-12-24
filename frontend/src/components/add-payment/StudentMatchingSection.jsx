import { AlertCircle, CheckCircle2, Users } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Badge } from '../common/Badge';
import { Card, CardHeader } from '../common/Card';
import { EmptyState } from '../common/EmptyState';
import { SearchBar } from '../common/SearchBar';

export function StudentMatchingSection({
  candidates,
  allStudents,
  batches,
  selectedStudentId,
  onSelectStudent,
}) {
  const [studentSearch, setStudentSearch] = useState('');
  const batchMap = useMemo(() => new Map(batches.map((b) => [b.id, b])), [batches]);

  const activeStudents = useMemo(
    () => allStudents.filter((s) => s.status === 'active'),
    [allStudents],
  );

  const searchResults = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    if (!q) return [];
    return activeStudents
      .filter((stu) => {
        const batchName = batchMap.get(stu.batchId)?.name || '';
        return `${stu.name} ${stu.rollNo} ${stu.classLevel} ${batchName} ${stu.classDays || ''}`
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 8);
  }, [studentSearch, activeStudents, batchMap]);

  const displayedList = studentSearch.trim()
    ? searchResults.map((stu) => ({
        student: stu,
        batch: batchMap.get(stu.batchId),
        reasons: ['Manual search match'],
      }))
    : candidates;

  return (
    <Card>
      <CardHeader
        title="3. Student Matching"
        subtitle="Search registered students or pick from suggested matches (never auto-creates new students)"
      />

      <div className="mb-4">
        <SearchBar
          value={studentSearch}
          onChange={setStudentSearch}
          placeholder="Search registered students by name, ID, class, or batch..."
        />
      </div>

      {!studentSearch.trim() && candidates.length === 0 && (
        <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            No automatic student match found from the screenshot. Use the search bar above or the
            dropdown below to select a registered student manually.
          </span>
        </div>
      )}

      {!studentSearch.trim() && candidates.length > 1 && (
        <div className="mb-4 flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
          <Users className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            <strong>Multiple possible matches ({candidates.length}):</strong> Select the correct
            student below.
          </span>
        </div>
      )}

      {displayedList.length === 0 && studentSearch.trim() ? (
        <div className="mb-4">
          <EmptyState
            icon={Users}
            title="No registered students match your search"
            description="Try searching with a different student name, ID, or batch."
          />
        </div>
      ) : (
        displayedList.length > 0 && (
          <div className="space-y-2 mb-4">
            {displayedList.map(({ student, batch, reasons }) => {
              const isSelected = selectedStudentId === student.id;
              return (
                <button
                  key={student.id}
                  type="button"
                  onClick={() => onSelectStudent(student.id)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer flex items-start justify-between gap-3 ${
                    isSelected
                      ? 'bg-emerald-50/80 border-emerald-500 ring-1 ring-emerald-200'
                      : 'bg-white border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900">{student.name}</span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {student.rollNo}
                      </span>
                      <Badge variant={student.classLevel} />
                    </div>
                    <p className="text-xs text-slate-700 mt-1">
                      <strong>Batch:</strong> {batch?.name || 'Unassigned'} ·{' '}
                      <strong>Class Days:</strong> {student.classDays || 'Mon, Wed, Fri'}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Parent: {student.guardianName} · {reasons.join(' · ')}
                    </p>
                  </div>
                  {isSelected && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                  )}
                </button>
              );
            })}
          </div>
        )
      )}

      {/* Manual Registered Student Selector */}
      <div>
        <label className="block text-xs font-medium text-slate-700 mb-1">
          Manual Student Selection ({activeStudents.length} Registered Active Students)
        </label>
        <select
          value={selectedStudentId}
          onChange={(e) => onSelectStudent(e.target.value)}
          className="w-full h-9 px-3 text-sm rounded-lg border border-[#e2e1dc] bg-[#fafaf8] focus:bg-white transition-all focus:outline-none focus:ring-3 focus:ring-[#111214]/8 focus:border-[#111214]"
        >
          <option value="">-- Select registered student --</option>
          {activeStudents.map((stu) => {
            const batch = batchMap.get(stu.batchId);
            return (
              <option key={stu.id} value={stu.id}>
                {stu.name} ({stu.rollNo} · {stu.classLevel} · {batch?.name || 'Batch'} ·{' '}
                {stu.classDays})
              </option>
            );
          })}
        </select>
      </div>
    </Card>
  );
}
