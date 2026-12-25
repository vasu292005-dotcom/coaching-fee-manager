/**
 * Smooth CSS grid-row + scale + opacity delete collapse container.
 * When `collapsed` flips to true, the wrapped element shrinks cleanly to zero height.
 */
export function CollapseItem({ collapsed = false, as = 'div', children, className = '' }) {
  const Tag = as;

  return (
    <Tag
      className={`grid transition-[grid-template-rows,opacity,transform,margin] duration-260 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        collapsed
          ? 'grid-rows-[0fr] opacity-0 scale-95 pointer-events-none'
          : 'grid-rows-[1fr] opacity-100 scale-100'
      } ${className}`}
    >
      <div className="overflow-hidden min-h-0">{children}</div>
    </Tag>
  );
}
