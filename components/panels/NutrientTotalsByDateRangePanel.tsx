"use client";
/**
 * components/panels/NutrientTotalsByDateRangePanel.tsx
 * Presentational component for the nutrient totals by date range page.
 * Receives all state and handlers from the page container; no data-fetching in here.
 */
import React from 'react';
import Link from 'next/link';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

// ── Shared types ───────────────────────────────────────────────────────────

export type SortDir = 'asc' | 'desc';

export interface NutrientTotals {
  calories: number;
  carb: number;
  fat: number;
  protein: number;
  fiber: number;
  portion: number;
}

export interface NutrientRow {
  desc1?: string;
  desc2?: string;
  calories?: number | string;
  carb?: number | string;
  fat?: number | string;
  protein?: number | string;
  fiber?: number | string;
  portion?: number | string;
}

export interface NutrientGroup {
  desc1: string;
  rows: NutrientRow[];
  subtotal: NutrientTotals;
}

export interface NutrientTotalsByDateRangePanelProps {
  startDate: string;
  effectiveEndDate: string;
  startDateObj: Date | null;
  endDateObj: Date | null;
  onStartDateChange: (date: Date | null) => void;
  onEndDateChange: (date: Date | null) => void;

  loading: boolean;
  errorMessage: string;
  hasData: boolean;

  groupedTotals: NutrientGroup[];
  grandTotal: NutrientTotals;

  sortCol: string;
  sortDir: SortDir;
  onSort: (col: string) => void;

  expandedGroups: Set<string>;
  onToggleGroup: (desc1: string) => void;
}

// ── Column definitions ─────────────────────────────────────────────────────

type NumericKey = keyof NutrientTotals;

const NUMERIC_COLUMNS: { key: NumericKey; label: string; decimals: number }[] = [
  { key: 'calories', label: 'Calories', decimals: 0 },
  { key: 'carb',     label: 'Carb',     decimals: 1 },
  { key: 'fat',      label: 'Fat',      decimals: 1 },
  { key: 'protein',  label: 'Protein',  decimals: 1 },
  { key: 'fiber',    label: 'Fiber',    decimals: 1 },
  { key: 'portion',  label: 'Portion',  decimals: 0 },
];

const RIGHT: React.CSSProperties = { textAlign: 'right' };

// ── Panel ──────────────────────────────────────────────────────────────────

const NutrientTotalsByDateRangePanel: React.FC<NutrientTotalsByDateRangePanelProps> = ({
  startDate,
  effectiveEndDate,
  startDateObj,
  endDateObj,
  onStartDateChange,
  onEndDateChange,
  loading,
  errorMessage,
  hasData,
  groupedTotals,
  grandTotal,
  sortCol,
  sortDir,
  onSort,
  expandedGroups,
  onToggleGroup,
}) => {
  const sortIndicator = (active: boolean) => (active ? (sortDir === 'asc' ? '▲' : '▼') : '↕');

  return (
    <div style={{ maxWidth: 900, margin: '0 auto', padding: 24 }}>
      <div style={{ display: 'inline-block' }}>
        <Link href="/">
          <span className="globalButton">Back to Home Page</span>
        </Link>
      </div>
      <h2>
        Nutrient Averages by Date Range
        {startDate && (
          <span style={{ fontSize: '0.85em', fontWeight: 'normal', marginLeft: 16 }}>
            {startDate} → {effectiveEndDate}
          </span>
        )}
      </h2>

      {/* Date range pickers */}
      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <label>
          Start Date:&nbsp;
          <DatePicker
            selected={startDateObj}
            onChange={onStartDateChange}
            dateFormat="yyyy-MM-dd"
            maxDate={endDateObj || undefined}
            placeholderText="Select start date"
            isClearable
          />
        </label>
        <label style={{ marginLeft: 16 }}>
          End Date:&nbsp;
          <DatePicker
            selected={endDateObj}
            onChange={onEndDateChange}
            dateFormat="yyyy-MM-dd"
            minDate={startDateObj || undefined}
            placeholderText="Select end date"
            isClearable={false}
          />
        </label>
      </div>

      {loading && <div>Loading...</div>}
      {errorMessage && <div style={{ color: 'red' }}>{errorMessage}</div>}

      {hasData && (
        <>
          <div style={{ marginBottom: 8, fontSize: '1.08em', color: '#f7c1c1', fontWeight: 500 }}>
            Nutrients aggregated (summed) by food. Click any column header to sort.
          </div>
          <table border={1} cellPadding={6} style={{ width: '100%', marginTop: 0, borderCollapse: 'collapse', cursor: 'pointer' }}>
            <thead>
              <tr style={{ background: '#333' }}>
                <th style={{ textAlign: 'left' }} onClick={() => onSort('desc1')}>
                  Food Group → Food {sortIndicator(sortCol === 'desc1' || sortCol === 'desc2')}
                </th>
                {NUMERIC_COLUMNS.map(({ key, label }) => (
                  <th key={key} style={RIGHT} onClick={() => onSort(key)}>
                    {label} {sortIndicator(sortCol === key)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groupedTotals.map(group => {
                const expanded = expandedGroups.has(group.desc1);
                return (
                  <React.Fragment key={group.desc1}>
                    {/* Group summary row (clickable) */}
                    <tr
                      style={{ background: '#3a2535', fontWeight: 'bold', color: '#f7c1c1', borderTop: '2px solid #725e5e', cursor: 'pointer', userSelect: 'none' }}
                      onClick={() => onToggleGroup(group.desc1)}
                    >
                      <td style={{ textAlign: 'left', textTransform: 'uppercase', fontSize: '0.9em', letterSpacing: '0.04em' }}>
                        {expanded ? '▾' : '▸'} {group.desc1}
                      </td>
                      {NUMERIC_COLUMNS.map(({ key, decimals }) => (
                        <td key={key} style={RIGHT}>{group.subtotal[key].toFixed(decimals)}</td>
                      ))}
                    </tr>
                    {/* Detail rows (when expanded) */}
                    {expanded && group.rows.map((row, i) => (
                      <tr key={i} style={{ background: '#1c1c1c' }}>
                        <td style={{ textAlign: 'left', paddingLeft: 24, color: '#ccc', fontSize: '0.95em' }}>{row.desc2}</td>
                        {NUMERIC_COLUMNS.map(({ key, decimals }) => (
                          <td key={key} style={RIGHT}>{Number(row[key]).toFixed(decimals)}</td>
                        ))}
                      </tr>
                    ))}
                  </React.Fragment>
                );
              })}
            </tbody>
            <tfoot>
              <tr style={{ fontWeight: 'bold', background: '#222', color: '#f7c1c1', borderTop: '3px solid #725e5e' }}>
                <td style={{ textAlign: 'left' }}>Total</td>
                {NUMERIC_COLUMNS.map(({ key, decimals }) => (
                  <td key={key} style={RIGHT}>{grandTotal[key].toFixed(decimals)}</td>
                ))}
              </tr>
            </tfoot>
          </table>
        </>
      )}

      {!hasData && !loading && (
        <div>No data found for this date range.</div>
      )}
    </div>
  );
};

export default NutrientTotalsByDateRangePanel;
