"use client";
/**
 * components/panels/DayPlanner.tsx
 * Presentational component for the One Day Diet Planner page.
 * Receives all state and handlers from the page container; no data-fetching in here.
 */
import React from 'react';
import Link from 'next/link';
import Select from 'react-dropdown-select';

import { RDA } from '../../utils/rda';
import { NutrientItem, NutritionDetails, resolveSections, SECTION_TITLES } from '../../utils/nutrientSections';
import {
  IOption,
  IMealDetail,
  IDayPlanDetail,
} from '../../types_interfaces/interfaces';
import Spinner from '../../utils/Spinner';
import { foodAliasOf } from '../../utils/nutritionApi';

// ── Shared types ───────────────────────────────────────────────────────────

export interface DayPlanTotals {
  portionTot: number;
  caloriesTot: number;
  carbTot: number;
  fatTot: number;
  proteinTot: number;
  fiberTot: number;
}

export interface DayPlanPer100g {
  caloriesPer100g: number;
  carbPer100g: number;
  fatPer100g: number;
  proteinPer100g: number;
  fiberPer100g: number;
}

export interface DayPlanGroup {
  desc1: string;
  rows: IDayPlanDetail[];
  sub: DayPlanTotals;
}

export type { NutritionDetails } from '../../utils/nutrientSections';

export interface DayPlannerPanelProps {
  // Plan selector / name / notes
  planOptions: IOption[];
  plansLoading: boolean;
  selectedPlanOption: IOption | null;
  onSelectPlan: (option: IOption | null) => void;
  isLoadingPlan: boolean;
  planName: string;
  onPlanNameChange: (value: string) => void;
  planNotes: string;
  onPlanNotesChange: (value: string) => void;
  onClearPlan: () => void;

  // Food picker
  dropdownOptions: IOption[];
  dropdownSelectedValue: IOption | null;
  onDropdownChange: (value: IOption | null) => void;
  nutritionData: IMealDetail[];
  dropdownCheckedRows: Set<number>;
  onDropdownCheckboxChange: (index: number, item: IMealDetail) => void;

  // Search
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  onSearch: () => void;
  isSearching: boolean;
  searchResults: IMealDetail[];
  searchCheckedIdx: number | null;
  onSearchCheckboxChange: (idx: number, item: IMealDetail) => void;

  // Portion entry
  portionSize: number;
  onPortionSizeChange: (value: number) => void;
  isBlinking: boolean;
  focusPortionInputRef: React.RefObject<HTMLInputElement | null>;
  onApplyPortion: () => void;
  selectedPickerRow: IMealDetail | null;

  // Plan table
  editRows: IDayPlanDetail[];
  checkedRows: Set<number>;
  onToggleChecked: (idx: number) => void;
  onDeleteRow: (idx: number) => void;
  onRowPortionChange: (idx: number, value: string) => void;
  onCellChange: (idx: number, field: keyof IDayPlanDetail, value: string) => void;
  onAddBlankRow: () => void;
  totals: DayPlanTotals;

  // Breakdown / per-100g / details
  groupedByDesc1: DayPlanGroup[];
  expandedGroups: Set<string>;
  onToggleGroup: (key: string) => void;
  per100g: DayPlanPer100g;
  nutritionDetails: NutritionDetails | null;
  nutritionDetailsLoading: boolean;

  // Save / delete
  isSaving: boolean;
  onSave: () => void;
  onDeletePlan: () => void;
  message: string;
}

// ── Constants & style helpers ──────────────────────────────────────────────

const TIME_OF_DAY_OPTIONS = ['', 'Breakfast', 'Lunch', 'Dinner', 'Snack', 'Other'];

const colors = {
  accent: '#c6a3dd',
  heading: '#52e87a',
  muted: '#725e5e',
  danger: '#ed5b5b',
  info: '#07efc8',
  headRow: '#f7c1c1',
  headBg: '#3b4144',
  totalBg: '#32232c',
};

const btnStyle: React.CSSProperties = {
  background: colors.totalBg,
  color: colors.accent,
  border: `2px solid ${colors.muted}`,
  borderRadius: '10px',
  padding: '6px 18px',
  fontSize: '15px',
  cursor: 'pointer',
  marginRight: '0.5em',
};

const sectionHeading: React.CSSProperties = { color: colors.heading, margin: '0 0 0.5em 0' };
const sectionDivider: React.CSSProperties = {
  borderTop: `1px solid ${colors.muted}`,
  paddingTop: '1em',
  marginBottom: '1em',
};

const left = (pad: string): React.CSSProperties => ({ textAlign: 'left', padding: pad });
const right = (pad: string): React.CSSProperties => ({ textAlign: 'right', padding: pad });

const roundCell = (v: number | null | undefined) => (v != null ? Math.round(v) : '');
const oneDecimal = (v: number | null | undefined) => (v != null ? Number(v.toFixed(1)) : '');

// ── Sub-components ─────────────────────────────────────────────────────────

/** Header cells for the picker / search tables (Cal … Fiber). */
const MacroHeaders: React.FC<{ pad: string }> = ({ pad }) => (
  <>
    <th style={right(pad)}>Cal</th>
    <th style={right(pad)}>Carb</th>
    <th style={right(pad)}>Fat</th>
    <th style={right(pad)}>Protein</th>
    <th style={right(pad)}>Fiber</th>
  </>
);

/** Read-only macro cells for a food item. */
const MacroCells: React.FC<{ item: IMealDetail; pad: string }> = ({ item, pad }) => (
  <>
    <td style={right(pad)}>{item.calories}</td>
    <td style={right(pad)}>{item.carb}</td>
    <td style={right(pad)}>{item.fat}</td>
    <td style={right(pad)}>{item.protein}</td>
    <td style={right(pad)}>{item.fiber}</td>
  </>
);

/** Water column (g): header + read-only cell. Not part of the totals tables. */
const WaterHeader: React.FC<{ pad: string }> = ({ pad }) => <th style={right(pad)}>Water</th>;
const WaterCell: React.FC<{ value: number | null | undefined; pad: string }> = ({ value, pad }) => (
  <td style={right(pad)}>{oneDecimal(value)}</td>
);

/** Rounded totals cells (Portion … Fiber), shared by plan table and group breakdown. */
const TotalsCells: React.FC<{ t: DayPlanTotals; pad: string }> = ({ t, pad }) => (
  <>
    <td style={right(pad)}>{t.portionTot.toFixed(2)}</td>
    <td style={right(pad)}>{Math.round(t.caloriesTot)}</td>
    <td style={right(pad)}>{Math.round(t.carbTot)}</td>
    <td style={right(pad)}>{Math.round(t.fatTot)}</td>
    <td style={right(pad)}>{Math.round(t.proteinTot)}</td>
    <td style={right(pad)}>{Math.round(t.fiberTot)}</td>
  </>
);

const NutrientSection: React.FC<{
  title: string;
  items: NutrientItem[];
  per100g: Record<string, number>;
}> = ({ title, items, per100g }) => (
  <div style={{ marginBottom: '1em' }}>
    <h4 style={{ color: colors.headRow, margin: '0 0 4px 0' }}>{title}</h4>
    <table style={{ fontSize: '0.9em', borderCollapse: 'collapse', width: 320 }}>
      <thead>
        <tr style={{ background: colors.headBg, color: colors.headRow }}>
          <th style={left('4px 12px')}>Nutrient</th>
          <th style={right('4px 12px')}>Per 100g</th>
          <th style={right('4px 12px')}>% RDA</th>
        </tr>
      </thead>
      <tbody>
        {items.map(({ key: col, label, rdaKey }, i) => {
          const val = per100g[col];
          const rda = RDA[rdaKey ?? col];
          const pct = val && rda ? Math.round((val / rda) * 100) : null;
          return (
            <tr key={col} style={{ background: i % 2 === 0 ? colors.totalBg : '#3b2d36', color: colors.accent }}>
              <td style={left('3px 12px')}>{label}</td>
              <td style={right('3px 12px')}>{val === 0 ? '—' : val}</td>
              <td style={right('3px 12px')}>{pct !== null ? `${pct}%` : '—'}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

// ── Panel ──────────────────────────────────────────────────────────────────

const DayPlanner: React.FC<DayPlannerPanelProps> = ({
  planOptions,
  plansLoading,
  selectedPlanOption,
  onSelectPlan,
  isLoadingPlan,
  planName,
  onPlanNameChange,
  planNotes,
  onPlanNotesChange,
  onClearPlan,

  dropdownOptions,
  dropdownSelectedValue,
  onDropdownChange,
  nutritionData,
  dropdownCheckedRows,
  onDropdownCheckboxChange,

  searchTerm,
  onSearchTermChange,
  onSearch,
  isSearching,
  searchResults,
  searchCheckedIdx,
  onSearchCheckboxChange,

  portionSize,
  onPortionSizeChange,
  isBlinking,
  focusPortionInputRef,
  onApplyPortion,
  selectedPickerRow,

  editRows,
  checkedRows,
  onToggleChecked,
  onDeleteRow,
  onRowPortionChange,
  onCellChange,
  onAddBlankRow,
  totals,

  groupedByDesc1,
  expandedGroups,
  onToggleGroup,
  per100g,
  nutritionDetails,
  nutritionDetailsLoading,

  isSaving,
  onSave,
  onDeletePlan,
  message,
}) => {
  const groupItems = dropdownSelectedValue
    ? [...(nutritionData ?? [])]
        .filter(item => foodAliasOf(item) === dropdownSelectedValue.value)
        .sort((a, b) => (a.desc2 ?? '').localeCompare(b.desc2 ?? ''))
    : [];

  return (
    <div style={{ padding: '0 2vw 4em 2vw' }}>

      {/* ── Header ── */}
      <div style={{ display: 'inline-block' }}>
        <Link href="/">
          <span className="globalButton">Back to Home Page</span>
        </Link>
      </div>
      <h2 style={{ color: colors.accent, margin: '0.3em 0 0.75em 0' }}>One Day Diet Planner</h2>

      {/* ── Plan selector / name / notes ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1em', flexWrap: 'wrap', marginBottom: '1.25em', borderBottom: `1px solid ${colors.muted}`, paddingBottom: '1em' }}>
        <div style={{ minWidth: 240 }}>
          <Select
            options={planOptions}
            onChange={vals => onSelectPlan(vals[0] || null)}
            placeholder={plansLoading ? 'Loading...' : 'Load existing plan...'}
            values={selectedPlanOption ? [selectedPlanOption] : []}
            disabled={plansLoading}
          />
        </div>
        {isLoadingPlan && <Spinner size={20} />}

        <span style={{ color: colors.muted }}>or type a name:</span>
        <input
          type="text"
          value={planName}
          onChange={e => onPlanNameChange(e.target.value)}
          placeholder="e.g. My Monday Plan"
          style={{ minWidth: 200 }}
          className="my-input-class"
        />
        <button style={btnStyle} onClick={onClearPlan}>New / Clear</button>

        <label style={{ color: colors.accent, marginLeft: '0.5em' }}>Notes:</label>
        <input
          type="text"
          value={planNotes}
          onChange={e => onPlanNotesChange(e.target.value)}
          placeholder="optional"
          style={{ minWidth: 160 }}
          className="my-input-class"
        />
      </div>

      {/* ── Food Picker ── */}
      <div style={{ marginBottom: '1.25em' }}>
        <h3 style={sectionHeading}>Add Food to Plan</h3>

        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '2em', flexWrap: 'wrap' }}>
          {/* Food group dropdown */}
          <div style={{ minWidth: 320 }}>
            <label style={{ color: colors.accent, display: 'block', marginBottom: 3, fontSize: '0.9em' }}>
              Select food group
            </label>
            <Select
              options={dropdownOptions}
              onChange={vals => onDropdownChange(vals[0] || null)}
              placeholder="Click here..."
              values={dropdownSelectedValue ? [dropdownSelectedValue] : []}
              dropdownHeight="auto"
            />
          </div>

          {/* Search */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5em', flexWrap: 'wrap' }}>
            <label style={{ color: colors.accent, fontSize: '0.9em' }}>Search nutrition table:</label>
            <input
              type="text"
              value={searchTerm}
              onChange={e => onSearchTermChange(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') onSearch(); }}
              placeholder="type & press Enter..."
              style={{ minWidth: 180 }}
              className="my-input-class"
            />
            {isSearching && <Spinner size={18} />}
            {!isSearching && searchTerm.trim() && searchResults.length === 0 && (
              <span style={{ color: colors.danger, fontSize: '0.85em' }}>Not found</span>
            )}
            {searchResults.length > 0 && (
              <span style={{ color: colors.info, fontSize: '0.85em' }}>
                {searchResults.length} result{searchResults.length !== 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>

        {/* Food-group item table */}
        {dropdownSelectedValue && (
          <div style={{ overflowX: 'auto', marginTop: '0.75em' }}>
            <table style={{ fontSize: '0.9em', borderCollapse: 'collapse', minWidth: 640 }}>
              <thead>
                <tr style={{ color: colors.heading, borderBottom: `2px solid ${colors.danger}` }}>
                  <th style={{ padding: '0.25em 0.5em' }}>Select</th>
                  <th style={left('0.25em 0.5em')}>Desc 1</th>
                  <th style={left('0.25em 0.5em')}>Desc 2</th>
                  <th style={right('0.25em 0.5em')}>Portion</th>
                  <MacroHeaders pad="0.25em 0.5em" />
                  <WaterHeader pad="0.25em 0.5em" />
                </tr>
              </thead>
              <tbody>
                {groupItems.map((item, index) => (
                  <tr key={index} style={{ borderBottom: `1px solid ${colors.headBg}` }}>
                    <td style={{ textAlign: 'center', padding: '0.2em 0.5em' }}>
                      <input
                        type="checkbox"
                        style={{ transform: 'scale(1.7)' }}
                        checked={dropdownCheckedRows.has(index)}
                        onChange={() => onDropdownCheckboxChange(index, item)}
                      />
                    </td>
                    <td style={{ padding: '0.2em 0.5em' }}>{item.desc1}</td>
                    <td style={{ padding: '0.2em 0.5em' }}>{item.desc2}</td>
                    <td style={right('0.2em 0.5em')}>{item.portion}</td>
                    <MacroCells item={item} pad="0.2em 0.5em" />
                    <WaterCell value={item.water} pad="0.2em 0.5em" />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Search results table */}
        {searchResults.length > 0 && (
          <div style={{ overflowX: 'auto', marginTop: '0.75em', border: `2px solid ${colors.info}`, borderRadius: 8, background: '#23272b' }}>
            <table style={{ fontSize: '0.9em', borderCollapse: 'collapse', minWidth: 520 }}>
              <thead>
                <tr style={{ color: colors.heading, borderBottom: `2px solid ${colors.danger}` }}>
                  <th style={{ padding: '0.25em 0.5em' }}>Select</th>
                  <th style={left('0.25em 0.5em')}>Desc 1</th>
                  <th style={left('0.25em 0.5em')}>Desc 2</th>
                  <MacroHeaders pad="0.25em 0.5em" />
                  <WaterHeader pad="0.25em 0.5em" />
                </tr>
              </thead>
              <tbody>
                {searchResults.map((item, idx) => (
                  <tr
                    key={idx}
                    style={{
                      borderBottom: `1px solid ${colors.muted}`,
                      background: searchCheckedIdx === idx ? '#2a3a2a' : 'transparent',
                    }}
                  >
                    <td style={{ textAlign: 'center', padding: '0.2em 0.5em' }}>
                      <input
                        type="checkbox"
                        style={{ transform: 'scale(1.7)' }}
                        checked={searchCheckedIdx === idx}
                        onChange={() => onSearchCheckboxChange(idx, item)}
                      />
                    </td>
                    <td style={{ padding: '0.2em 0.5em' }}>{item.desc1}</td>
                    <td style={{ padding: '0.2em 0.5em' }}>{item.desc2}</td>
                    <MacroCells item={item} pad="0.2em 0.5em" />
                    <WaterCell value={item.water} pad="0.2em 0.5em" />
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Portion entry */}
        <div style={{ marginTop: '0.75em', display: 'flex', alignItems: 'center', gap: '1em', flexWrap: 'wrap' }}>
          <label style={{ color: isBlinking ? colors.danger : colors.accent, fontWeight: isBlinking ? 'bold' : 'normal' }}>
            Portion size (1 = 100g) — press Enter to add:
          </label>
          <input
            ref={focusPortionInputRef}
            type="number"
            min="0"
            step="0.1"
            value={portionSize === 0 ? '' : portionSize}
            onFocus={e => e.target.select()}
            onChange={e => onPortionSizeChange(Number(e.target.value))}
            onKeyDown={e => { if (e.key === 'Enter') onApplyPortion(); }}
            style={{ width: 80, textAlign: 'center' }}
            className="my-input-class"
          />
          <button style={btnStyle} onClick={onApplyPortion}>+ Add to Plan</button>
          {selectedPickerRow && (
            <span style={{ color: colors.info, fontSize: '0.85em' }}>
              Selected: <strong>{selectedPickerRow.desc1}</strong> / {selectedPickerRow.desc2}
            </span>
          )}
        </div>
      </div>

      {/* ── Plan Table ── */}
      <div style={sectionDivider}>
        <h3 style={sectionHeading}>
          Plan:{' '}
          {planName
            ? <span style={{ color: colors.accent }}>{planName}</span>
            : <em style={{ color: colors.muted }}>unnamed — enter a name above</em>}
        </h3>

        <div style={{ overflowX: 'auto' }}>
          <table style={{ fontSize: '0.9em', borderCollapse: 'collapse', minWidth: 920 }}>
            <thead>
              <tr style={{ color: colors.headRow, background: colors.headBg, borderBottom: `2px solid ${colors.muted}` }}>
                <th style={{ padding: '0.3em 0.4em' }}>Del</th>
                <th style={{ padding: '0.3em 0.4em' }}>☑</th>
                <th style={left('0.3em 0.5em')}>Time of Day</th>
                <th style={left('0.3em 0.5em')}>Desc 1</th>
                <th style={left('0.3em 0.5em')}>Desc 2</th>
                <th style={right('0.3em 0.5em')}>Portion</th>
                <MacroHeaders pad="0.3em 0.5em" />
                <WaterHeader pad="0.3em 0.5em" />
                <th style={right('0.3em 0.5em')}>GI</th>
                <th style={left('0.3em 0.5em')}>Note</th>
              </tr>
            </thead>
            <tbody>
              {editRows.map((item, idx) => (
                <tr
                  key={idx}
                  style={{
                    background: idx % 2 === 0 ? '#23272b' : '#1f2226',
                    borderBottom: `1px solid ${colors.headBg}`,
                  }}
                >
                  {/* Delete button */}
                  <td style={{ textAlign: 'center', padding: '0.2em 0.3em' }}>
                    <button
                      onClick={() => onDeleteRow(idx)}
                      title="Remove row"
                      style={{ background: 'none', border: 'none', color: colors.danger, cursor: 'pointer', fontSize: '1em', padding: '0 4px' }}
                    >✕</button>
                  </td>
                  {/* Include-in-totals checkbox */}
                  <td style={{ textAlign: 'center', padding: '0.2em 0.3em' }}>
                    <input type="checkbox" checked={checkedRows.has(idx)} onChange={() => onToggleChecked(idx)} />
                  </td>
                  {/* Time of day */}
                  <td style={{ padding: '0.2em 0.3em' }}>
                    <select
                      value={item.time_of_day || ''}
                      onChange={e => onCellChange(idx, 'time_of_day', e.target.value)}
                      className="my-input-class"
                      style={{ fontSize: '0.85em', minWidth: 95 }}
                    >
                      {TIME_OF_DAY_OPTIONS.map(t => (
                        <option key={t} value={t}>{t || '—'}</option>
                      ))}
                    </select>
                  </td>
                  {/* Desc1 (read-only display) */}
                  <td style={{ padding: '0.2em 0.4em', color: '#aaa', fontSize: '0.88em' }}>{item.desc1}</td>
                  {/* Desc2 editable */}
                  <td style={{ padding: '0.2em 0.3em' }}>
                    <input
                      type="text"
                      value={item.desc2 ?? ''}
                      onChange={e => onCellChange(idx, 'desc2', e.target.value)}
                      style={{ width: 140 }}
                      className="my-input-class"
                    />
                  </td>
                  {/* Portion editable — recalculates all nutrients */}
                  <td style={right('0.2em 0.3em')}>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={item.portion ?? ''}
                      onChange={e => onRowPortionChange(idx, e.target.value)}
                      style={{ width: 60, textAlign: 'center' }}
                      className="my-input-class"
                    />
                  </td>
                  <td style={right('0.2em 0.5em')}>{roundCell(item.calories)}</td>
                  <td style={right('0.2em 0.5em')}>{oneDecimal(item.carb)}</td>
                  <td style={right('0.2em 0.5em')}>{oneDecimal(item.fat)}</td>
                  <td style={right('0.2em 0.5em')}>{oneDecimal(item.protein)}</td>
                  <td style={right('0.2em 0.5em')}>{oneDecimal(item.fiber)}</td>
                  <WaterCell value={item.water} pad="0.2em 0.5em" />
                  <td style={right('0.2em 0.3em')}>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={item.GI ?? ''}
                      onChange={e => onCellChange(idx, 'GI', e.target.value)}
                      style={{ width: 45, textAlign: 'center' }}
                      className="my-input-class"
                    />
                  </td>
                  <td style={{ padding: '0.2em 0.3em' }}>
                    <input
                      type="text"
                      value={item.note ?? ''}
                      onChange={e => onCellChange(idx, 'note', e.target.value)}
                      style={{ width: 110 }}
                      className="my-input-class"
                    />
                  </td>
                </tr>
              ))}

              {/* Totals row */}
              {editRows.length > 0 && (
                <tr style={{ background: colors.totalBg, color: colors.accent, fontWeight: 'bold', borderTop: `2px solid ${colors.muted}` }}>
                  <td colSpan={5} style={{ padding: '0.3em 0.5em' }}>Totals</td>
                  <TotalsCells t={totals} pad="0.3em 0.5em" />
                  <td colSpan={3}></td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div style={{ marginTop: '0.5em' }}>
          <button style={btnStyle} onClick={onAddBlankRow}>+ Add Blank Row</button>
        </div>
      </div>

      {/* ── Breakdown by Food Group ── */}
      {groupedByDesc1.length > 0 && (
        <div style={sectionDivider}>
          <h3 style={sectionHeading}>Breakdown by Food Group</h3>
          <p style={{ color: '#aaa', fontSize: '0.85em', margin: '0 0 0.5em 0' }}>
            Click a group row to expand / collapse details.
          </p>
          <table style={{ fontSize: '0.9em', borderCollapse: 'collapse', minWidth: 500 }}>
            <thead>
              <tr style={{ color: colors.headRow, background: colors.headBg }}>
                <th style={left('0.3em 0.6em')}>Group</th>
                <th style={right('0.3em 0.6em')}>Portion</th>
                <MacroHeaders pad="0.3em 0.6em" />
              </tr>
            </thead>
            <tbody>
              {groupedByDesc1.map(({ desc1, rows, sub }) => (
                <React.Fragment key={desc1}>
                  {/* Group summary row (clickable) */}
                  <tr
                    style={{ background: '#2a2a33', cursor: 'pointer', borderBottom: `1px solid ${colors.muted}` }}
                    onClick={() => onToggleGroup(desc1)}
                  >
                    <td style={{ padding: '0.3em 0.6em', color: colors.accent, fontWeight: 'bold' }}>
                      {expandedGroups.has(desc1) ? '▼' : '▶'} {desc1}
                    </td>
                    <TotalsCells t={sub} pad="0.3em 0.6em" />
                  </tr>
                  {/* Detail rows (when expanded) */}
                  {expandedGroups.has(desc1) && rows.map((row, i) => (
                    <tr key={i} style={{ background: '#23272b', borderBottom: `1px solid ${colors.headBg}`, color: '#aaa' }}>
                      <td style={{ padding: '0.2em 0.6em 0.2em 1.8em' }}>{row.desc2}</td>
                      <td style={right('0.2em 0.6em')}>{row.portion?.toFixed(2)}</td>
                      <td style={right('0.2em 0.6em')}>{roundCell(row.calories)}</td>
                      <td style={right('0.2em 0.6em')}>{oneDecimal(row.carb)}</td>
                      <td style={right('0.2em 0.6em')}>{oneDecimal(row.fat)}</td>
                      <td style={right('0.2em 0.6em')}>{oneDecimal(row.protein)}</td>
                      <td style={right('0.2em 0.6em')}>{oneDecimal(row.fiber)}</td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}

              {/* Grand total row */}
              <tr style={{ background: colors.totalBg, color: colors.accent, fontWeight: 'bold', borderTop: `2px solid ${colors.muted}` }}>
                <td style={{ padding: '0.3em 0.6em' }}>Grand Total</td>
                <TotalsCells t={totals} pad="0.3em 0.6em" />
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* ── Per 100g ── */}
      {editRows.length > 0 && (
        <div style={{ marginBottom: '1em' }}>
          <h3 style={sectionHeading}>Per 100g (whole plan)</h3>
          <table style={{ fontSize: '0.9em', borderCollapse: 'collapse' }}>
            <tbody>
              <tr style={{ background: colors.headBg, color: colors.headRow }}>
                <th style={right('0.3em 0.8em')}>100g</th>
                <th style={right('0.3em 0.8em')}>Calories</th>
                <th style={right('0.3em 0.8em')}>Carb</th>
                <th style={right('0.3em 0.8em')}>Fat</th>
                <th style={right('0.3em 0.8em')}>Protein</th>
                <th style={right('0.3em 0.8em')}>Fiber</th>
              </tr>
              <tr style={{ background: colors.totalBg, color: colors.accent }}>
                <td style={right('0.3em 0.8em')}>100g</td>
                <td style={right('0.3em 0.8em')}>{Math.round(per100g.caloriesPer100g)}</td>
                <td style={right('0.3em 0.8em')}>{Math.round(per100g.carbPer100g)}</td>
                <td style={right('0.3em 0.8em')}>{Math.round(per100g.fatPer100g)}</td>
                <td style={right('0.3em 0.8em')}>{Math.round(per100g.proteinPer100g)}</td>
                <td style={right('0.3em 0.8em')}>{Math.round(per100g.fiberPer100g)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      )}

      {/* ── Nutrition Details (Lipids, Minerals, Vitamins) ── */}
      {nutritionDetailsLoading && <div style={{ marginBottom: '1em' }}><Spinner size={20} /></div>}
      {!nutritionDetailsLoading && nutritionDetails && (
        <div style={{ ...sectionDivider, display: 'flex', gap: '2em', flexWrap: 'wrap' }}>
          {resolveSections(nutritionDetails).map(sec => (
            <NutrientSection key={sec.category} title={SECTION_TITLES[sec.category] ?? sec.category} items={sec.items} per100g={nutritionDetails.per100g} />
          ))}
        </div>
      )}

      {/* ── Save / Delete ── */}
      <div style={{ borderTop: `1px solid ${colors.muted}`, paddingTop: '1em', display: 'flex', alignItems: 'center', gap: '1em', flexWrap: 'wrap' }}>
        <button className="globalButton" onClick={onSave} disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save Plan'}
        </button>
        {isSaving && <Spinner size={20} />}
        {planName && (
          <button
            style={{ ...btnStyle, color: colors.danger, borderColor: colors.danger }}
            onClick={onDeletePlan}
          >
            Delete Plan
          </button>
        )}
        {message && (
          <span style={{ color: colors.accent, background: colors.totalBg, borderRadius: 6, padding: '4px 14px', border: `1px solid ${colors.muted}` }}>
            {message}
          </span>
        )}
      </div>

    </div>
  );
};

export default DayPlanner;
