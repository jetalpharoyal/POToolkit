'use client';

/**
 * CollapsibleText — clamps long AI-generated text to `lines` lines with a
 * subtle Show more / Show less toggle. Keeps orientation panels (phase
 * overview, scope assessment) from pushing a page's primary content below
 * the fold. Expansion state is local only (resets on re-mount).
 */
import { useState } from 'react';

export default function CollapsibleText({
  text,
  lines = 3,
  className = '',
}: {
  text: string;
  lines?: number;
  className?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const clampClass = lines === 3 ? 'line-clamp-3' : lines === 4 ? 'line-clamp-4' : 'line-clamp-2';

  return (
    <span className={className}>
      <span className={expanded ? '' : clampClass}>{text}</span>
      {' '}
      <button
        type="button"
        onClick={() => setExpanded(e => !e)}
        className="text-xs font-medium text-indigo-500 hover:text-indigo-700 whitespace-nowrap"
      >
        {expanded ? 'Show less' : 'Show more'}
      </button>
    </span>
  );
}
