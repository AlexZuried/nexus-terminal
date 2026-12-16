import React from 'react';

export type SkeletonVariant = 'chart' | 'table' | 'foundry' | 'cards';

interface InstantLoaderProps {
  message?: string;
  subtext?: string;
  variant?: SkeletonVariant;
  rows?: number;
}

export const SkeletonTableRows: React.FC<{ rows?: number; cols?: number }> = ({
  rows = 6,
  cols = 6,
}) => (
  <div className="divide-y divide-line-subtle w-full">
    {Array.from({ length: rows }).map((_, rIdx) => (
      <div
        key={rIdx}
        className="grid gap-3 py-2.5 px-3 items-center"
        style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      >
        {Array.from({ length: cols }).map((__, cIdx) => (
          <div
            key={cIdx}
            className={`h-3.5 rounded bg-surface-subtle skeleton-shimmer ${
              cIdx === 0 ? 'w-4/5' : cIdx === cols - 1 ? 'w-3/5 ml-auto' : 'w-full'
            }`}
          />
        ))}
      </div>
    ))}
  </div>
);

export const SkeletonFoundryPanel: React.FC<{ message?: string; subtext?: string }> = ({
  message = 'Synchronizing Compute State',
  subtext = 'Fetching live quantitative telemetry and matrices',
}) => (
  <div className="flex flex-col gap-3 p-4 w-full h-full min-h-[260px] bg-surface-primary select-none">
    <div className="flex items-center justify-between gap-4 pb-3 border-b border-line-subtle">
      <div className="space-y-1">
        <div className="text-xs font-medium text-ink-secondary">{message}</div>
        <div className="text-[11px] text-ink-muted">{subtext}</div>
      </div>
      <div className="flex items-center gap-2">
        <div className="h-7 w-24 rounded-md bg-surface-subtle skeleton-shimmer" />
        <div className="h-7 w-20 rounded-md bg-surface-subtle skeleton-shimmer" />
      </div>
    </div>

    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="h-[74px] rounded-xl bg-surface-card border border-line-subtle p-3 flex flex-col justify-between"
        >
          <div className="h-2.5 w-20 rounded bg-surface-subtle skeleton-shimmer" />
          <div className="h-5 w-28 rounded bg-surface-subtle skeleton-shimmer" />
        </div>
      ))}
    </div>

    <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-[180px]">
      <div className="lg:col-span-8 rounded-xl bg-surface-card border border-line-subtle p-3 flex flex-col justify-between">
        <div className="h-3.5 w-48 rounded bg-surface-subtle skeleton-shimmer" />
        <div className="flex items-end gap-2 h-32 pt-4">
          {[42, 58, 50, 72, 66, 79, 64, 84, 71, 89, 76, 68].map((h, i) => (
            <div
              key={i}
              className="flex-1 rounded-t bg-surface-subtle skeleton-shimmer"
              style={{ height: `${h}%` }}
            />
          ))}
        </div>
      </div>
      <div className="lg:col-span-4 rounded-xl bg-surface-card border border-line-subtle p-3 flex flex-col gap-2.5">
        <div className="h-3.5 w-36 rounded bg-surface-subtle skeleton-shimmer" />
        <SkeletonTableRows rows={4} cols={2} />
      </div>
    </div>
  </div>
);

export const InstantLoader: React.FC<InstantLoaderProps> = ({
  message = 'Loading Market Stream',
  subtext = 'Syncing candlestick series and order book depth',
  variant = 'chart',
  rows = 6,
}) => {
  if (variant === 'table') {
    return (
      <div className="flex flex-col w-full h-full min-h-[220px] bg-surface-primary border border-line-subtle rounded-xl overflow-hidden select-none">
        <div className="flex items-center justify-between gap-4 px-4 py-3 bg-surface-elevated border-b border-line-subtle">
          <div className="space-y-0.5">
            <div className="text-xs font-medium text-ink-secondary">{message}</div>
            <div className="text-[11px] text-ink-muted">{subtext}</div>
          </div>
          <div className="h-6 w-24 rounded bg-surface-subtle skeleton-shimmer" />
        </div>
        <div className="flex-1 overflow-hidden">
          <SkeletonTableRows rows={rows} cols={6} />
        </div>
      </div>
    );
  }

  if (variant === 'foundry') {
    return <SkeletonFoundryPanel message={message} subtext={subtext} />;
  }

  if (variant === 'cards') {
    return (
      <div className="flex flex-col gap-3 p-4 w-full h-full min-h-[220px] bg-surface-primary select-none">
        <div className="flex items-center justify-between gap-4 pb-2 border-b border-line-subtle">
          <div className="space-y-0.5">
            <div className="text-xs font-medium text-ink-secondary">{message}</div>
            <div className="text-[11px] text-ink-muted">{subtext}</div>
          </div>
          <div className="h-6 w-20 rounded bg-surface-subtle skeleton-shimmer" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-28 rounded-xl bg-surface-card border border-line-subtle p-3 flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <div className="h-3 w-24 rounded bg-surface-subtle skeleton-shimmer" />
                <div className="h-3 w-12 rounded bg-surface-subtle skeleton-shimmer" />
              </div>
              <div className="h-5 w-32 rounded bg-surface-subtle skeleton-shimmer" />
              <div className="h-2.5 w-full rounded bg-surface-subtle skeleton-shimmer" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col justify-between p-4 w-full h-full min-h-[220px] bg-surface-primary select-none">
      {/* Geometry-matched top chart skeleton strip */}
      <div className="flex items-center justify-between gap-4 pb-3 border-b border-line-subtle">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-ink-secondary">{message}</div>
          <div className="text-[11px] text-ink-muted">{subtext}</div>
        </div>
        <div className="flex items-center gap-2">
          <div className="h-5 w-16 rounded bg-surface-subtle skeleton-shimmer" />
          <div className="h-5 w-12 rounded bg-surface-subtle skeleton-shimmer" />
        </div>
      </div>

      {/* Candlestick column skeleton bars */}
      <div className="flex-1 flex items-end justify-between gap-2 py-6 px-2 opacity-65">
        {[38, 54, 46, 68, 62, 74, 58, 82, 70, 64, 78, 88, 72, 60, 69, 80].map((h, i) => (
          <div
            key={i}
            className="flex-1 rounded-t bg-surface-card border border-line-subtle skeleton-shimmer"
            style={{ height: `${h}%` }}
          />
        ))}
      </div>

      {/* Baseline x-axis skeleton */}
      <div className="pt-2 border-t border-line-subtle flex items-center justify-between gap-4">
        <div className="h-3 w-20 rounded bg-surface-subtle skeleton-shimmer" />
        <div className="h-3 w-20 rounded bg-surface-subtle skeleton-shimmer" />
        <div className="h-3 w-20 rounded bg-surface-subtle skeleton-shimmer hidden sm:block" />
        <div className="h-3 w-20 rounded bg-surface-subtle skeleton-shimmer hidden md:block" />
      </div>
    </div>
  );
};
