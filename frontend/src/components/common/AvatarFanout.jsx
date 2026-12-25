const PALETTE = [
  'bg-[#111214] text-white',
  'bg-emerald-700 text-white',
  'bg-stone-700 text-white',
  'bg-amber-700 text-white',
  'bg-indigo-700 text-white',
];

function getInitials(name) {
  return String(name || 'S')
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

/**
 * Overlapping avatar cluster that fans out horizontally with micro-tilt on hover/focus.
 */
export function AvatarFanout({
  people = [],
  maxVisible = 4,
  emptyLabel = 'No students assigned yet',
  onClick,
  className = '',
}) {
  if (!people || people.length === 0) {
    return (
      <span className={`text-[11px] text-stone-500 italic ${className}`}>{emptyLabel}</span>
    );
  }

  const visible = people.slice(0, maxVisible);
  const remaining = Math.max(0, people.length - maxVisible);
  const Container = onClick ? 'button' : 'div';

  return (
    <Container
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      aria-label={onClick ? `Inspect ${people.length} enrolled students` : undefined}
      className={`group/fanout inline-flex items-center focus:outline-none ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      <div className="flex items-center">
        {visible.map((person, index) => {
          const initials = getInitials(person.name);
          const colorCls = PALETTE[index % PALETTE.length];
          const tiltDeg = (index - (visible.length - 1) / 2) * 3;
          return (
            <span
              key={person.id || `${person.name}-${index}`}
              title={person.name}
              style={{ '--fan-tilt': `${tiltDeg}deg` }}
              className={`relative inline-flex items-center justify-center w-7 h-7 rounded-full text-[10px] font-semibold font-display ring-2 ring-white select-none transition-all duration-200 ease-out ${colorCls} ${
                index > 0 ? '-ml-2.5 group-hover/fanout:ml-1 group-focus-visible/fanout:ml-1' : ''
              } group-hover/fanout:scale-110 group-hover/fanout:[transform:rotate(var(--fan-tilt))] group-focus-visible/fanout:scale-110`}
            >
              {initials}
            </span>
          );
        })}

        {remaining > 0 && (
          <span
            className="relative inline-flex items-center justify-center h-7 min-w-7 px-1.5 rounded-full text-[10px] font-mono font-semibold bg-[#f3f3f0] text-stone-700 ring-2 ring-white -ml-2.5 group-hover/fanout:ml-1.5 transition-all duration-200 ease-out tabular-nums"
            title={`${remaining} more student(s)`}
          >
            +{remaining}
          </span>
        )}
      </div>
    </Container>
  );
}
