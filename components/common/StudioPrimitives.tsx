import React from 'react';
import { soundService } from '@/services/system/soundService';

export interface StudioTabItem<T extends string = string> {
  id: T;
  label: string;
  count?: string | number;
}

export interface StudioHeaderProps<T extends string = string> {
  title: string;
  subtitle?: string;
  contextLabel?: string;
  tabs?: StudioTabItem<T>[];
  activeTab?: T;
  onTabChange?: (tabId: T) => void;
  actions?: React.ReactNode;
  secondaryRight?: React.ReactNode;
}

export function StudioHeader<T extends string = string>({
  title,
  subtitle,
  contextLabel,
  tabs,
  activeTab,
  onTabChange,
  actions,
  secondaryRight,
}: StudioHeaderProps<T>) {
  return (
    <div className="shrink-0 bg-surface-elevated border-b border-line-subtle">
      <div className="px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="font-display text-sm sm:text-base font-semibold tracking-tight text-ink-primary truncate">
              {title}
            </h1>
            {contextLabel && (
              <span className="text-xs font-mono tabular-nums text-accent whitespace-nowrap shrink-0">
                · {contextLabel}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-[11px] text-ink-muted truncate mt-0.5">{subtitle}</p>
          )}
        </div>

        {actions && (
          <div className="flex items-center gap-2 shrink-0 flex-wrap">{actions}</div>
        )}
      </div>

      {tabs && tabs.length > 0 && onTabChange && (
        <nav
          aria-label={`${title} sections`}
          className="px-4 border-t border-line-subtle bg-surface-primary/40 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar"
        >
          <div className="flex items-center gap-4">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    soundService.playClick();
                    onTabChange(tab.id);
                  }}
                  className={`min-h-[44px] sm:min-h-0 py-2 text-xs whitespace-nowrap shrink-0 border-b-2 transition-[color,border-color,background-color] duration-150 flex items-center gap-1.5 ${
                    isActive
                      ? 'border-accent text-ink-primary font-semibold'
                      : 'border-transparent text-ink-muted hover:text-ink-primary font-medium'
                  }`}
                >
                  <span>{tab.label}</span>
                  {tab.count !== undefined && (
                    <span
                      className={`font-mono tabular-nums text-[11px] ${
                        isActive ? 'text-accent' : 'text-ink-muted'
                      }`}
                    >
                      ({tab.count})
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {secondaryRight && (
            <div className="flex items-center gap-2 shrink-0">{secondaryRight}</div>
          )}
        </nav>
      )}
    </div>
  );
}

export interface MetricStripItem {
  label: string;
  value: React.ReactNode;
  subValue?: string;
  tone?: 'neutral' | 'positive' | 'negative' | 'accent' | 'info';
}

export interface MetricStripProps {
  items: MetricStripItem[];
  className?: string;
}

const TONE_CLASS: Record<NonNullable<MetricStripItem['tone']>, string> = {
  neutral: 'text-ink-primary',
  positive: 'text-emerald-400',
  negative: 'text-rose-400',
  accent: 'text-accent',
  info: 'text-sky-400',
};

export const MetricStrip: React.FC<MetricStripProps> = ({ items, className = '' }) => {
  return (
    <div
      className={`shrink-0 bg-surface-elevated/50 border-b border-line-subtle px-4 py-2 overflow-x-auto no-scrollbar ${className}`}
    >
      <div className="flex items-center divide-x divide-line-subtle min-w-max">
        {items.map((item, idx) => (
          <div
            key={`${item.label}-${idx}`}
            className={`flex flex-col ${idx === 0 ? 'pr-4' : 'px-4'} whitespace-nowrap shrink-0`}
          >
            <span className="text-[10px] font-sans uppercase tracking-wider text-ink-muted">
              {item.label}
            </span>
            <div className="flex items-baseline gap-1.5 mt-0.5">
              <span
                className={`text-xs sm:text-sm font-mono font-semibold tabular-nums ${
                  TONE_CLASS[item.tone || 'neutral']
                }`}
              >
                {item.value}
              </span>
              {item.subValue && (
                <span className="text-[10px] font-mono tabular-nums text-ink-muted">
                  {item.subValue}
                </span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export interface DataBlotterColumn<T> {
  key: string;
  header: string;
  align?: 'left' | 'right' | 'center';
  numeric?: boolean;
  className?: string;
  render: (row: T, index: number) => React.ReactNode;
}

export interface DataBlotterTableProps<T> {
  columns: DataBlotterColumn<T>[];
  rows: T[];
  getRowKey: (row: T, index: number) => string;
  onRowClick?: (row: T) => void;
  selectedKey?: string | null;
  emptyMessage?: string;
  maxHeightClass?: string;
}

export function DataBlotterTable<T>({
  columns,
  rows,
  getRowKey,
  onRowClick,
  selectedKey,
  emptyMessage = 'No records available',
  maxHeightClass = '',
}: DataBlotterTableProps<T>) {
  return (
    <div className={`w-full overflow-x-auto ${maxHeightClass}`}>
      <table className="w-full border-collapse text-xs">
        <thead className="sticky top-0 z-10 bg-surface-elevated border-b border-line-subtle">
          <tr>
            {columns.map((col) => (
              <th
                key={col.key}
                className={`py-2 px-3 text-[10px] font-sans font-semibold uppercase tracking-wider text-ink-muted whitespace-nowrap ${
                  col.align === 'right'
                    ? 'text-right'
                    : col.align === 'center'
                    ? 'text-center'
                    : 'text-left'
                } ${col.className || ''}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-subtle">
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="py-10 text-center text-xs text-ink-muted font-sans"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            rows.map((row, index) => {
              const key = getRowKey(row, index);
              const isSelected = selectedKey !== undefined && selectedKey !== null && selectedKey === key;
              return (
                <tr
                  key={key}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  className={`transition-colors ${
                    onRowClick ? 'cursor-pointer' : ''
                  } ${
                    isSelected
                      ? 'bg-accent-soft text-ink-primary'
                      : 'hover:bg-surface-subtle/60 text-ink-secondary'
                  }`}
                >
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={`py-2 px-3 whitespace-nowrap ${
                        col.numeric ? 'font-mono tabular-nums' : ''
                      } ${
                        col.align === 'right'
                          ? 'text-right'
                          : col.align === 'center'
                          ? 'text-center'
                          : 'text-left'
                      } ${col.className || ''}`}
                    >
                      {col.render(row, index)}
                    </td>
                  ))}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
