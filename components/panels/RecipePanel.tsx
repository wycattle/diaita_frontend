"use client";
/**
 * components/panels/RecipePanel.tsx
 * Presentational component for the recipe editing page.
 * Receives all state and handlers from the page container; no data-fetching in here.
 */
import React from 'react';
import Link from 'next/link';
import Select from 'react-dropdown-select';
import ReactMarkdown from 'react-markdown';

import { IOption, IMealDetail } from '../../types_interfaces/interfaces';
import Spinner from '../../utils/Spinner';
import { RDA } from '../../utils/rda';
import { foodAliasOf } from '../../utils/nutritionApi';
import { NutrientItem, NutritionDetails, resolveSections, SECTION_TITLES } from '../../utils/nutrientSections';
import styles from '@/styles/recipes.module.scss';

// ── Shared types ───────────────────────────────────────────────────────────

export interface RecipeTotals {
  portionTot: number;
  caloriesTot: number;
  carbTot: number;
  fatTot: number;
  proteinTot: number;
  fiberTot: number;
}

export interface RecipePer100g {
  caloriesPer100g: number;
  carbPer100g: number;
  fatPer100g: number;
  proteinPer100g: number;
  fiberPer100g: number;
}

export type { NutrientItem, NutrientSectionData, NutritionDetails } from '../../utils/nutrientSections';

export interface RecipePanelProps {
  // Recipe selector
  recipeOptions: IOption[];
  recipesLoading: boolean;
  selectedValue: IOption | null;
  onSelectRecipe: (option: IOption | null) => void;
  hasSelectedRecipe: boolean;
  notesMarkdown: string; // authored notes (Content/recipes/<slug>.md), may be empty

  // Category
  categories: string[];
  recipeCategory: string;
  onCategoryChange: (value: string) => void;

  // Editable rows
  editRows: IMealDetail[];
  onCellChange: (idx: number, field: keyof IMealDetail, value: string) => void;
  onPortionChange: (idx: number, value: string) => void;
  onDeleteRow: (idx: number) => void;

  // Food lookup (Add Row)
  showFoodLookup: boolean;
  onAddRow: () => void;
  onFoodLookupClose: () => void;
  foodGroupOptions: IOption[];
  selectedFoodGroup: IOption | null;
  onFoodGroupChange: (option: IOption | null) => void;
  nutritionData: IMealDetail[];
  selectedFoodItem: IMealDetail | null;
  onFoodLookupSelect: (item: IMealDetail) => void;
  lookupPortion: number;
  onLookupPortionChange: (value: number) => void;
  portionInputRef: React.RefObject<HTMLInputElement | null>;
  onFoodLookupAdd: () => void;

  // Save
  recipeName: string;
  onRecipeNameChange: (value: string) => void;
  onSave: () => void;
  isSaving: boolean;
  message: string;

  // Totals & details
  totals: RecipeTotals;
  per100g: RecipePer100g;
  nutritionDetails: NutritionDetails | null;
  nutritionDetailsLoading: boolean;
}

// ── Constants & style helpers ──────────────────────────────────────────────

const colors = {
  accent: '#c6a3dd',
  muted: '#725e5e',
  headRow: '#f7c1c1',
  headBg: '#3b4144',
  totalBg: '#32232c',
};

const buttonBase: React.CSSProperties = {
  background: colors.totalBg,
  color: colors.accent,
  border: `2px solid ${colors.muted}`,
  cursor: 'pointer',
};

const iconButton: React.CSSProperties = {
  background: 'transparent',
  color: colors.headRow,
  border: 'none',
  cursor: 'pointer',
};

const centered = (width: number): React.CSSProperties => ({ width, textAlign: 'center' });

// ── Sub-components ─────────────────────────────────────────────────────────

/** Number input in the editable recipe table. */
const NumberCell: React.FC<{
  value: number | null | undefined;
  display?: (v: number) => number;
  step: string;
  width: number;
  onChange: (value: string) => void;
}> = ({ value, display, step, width, onChange }) => (
  <td className="text-right">
    <input
      type="number"
      min="0"
      step={step}
      value={value != null ? (display ? display(value) : value) : ''}
      onChange={e => onChange(e.target.value)}
      style={centered(width)}
      className="my-input-class"
    />
  </td>
);

const oneDecimal = (v: number) => Number(v.toFixed(1));

/** Two-row header/value table used for Totals and Per 100g. */
const SummaryTable: React.FC<{ title: string; headers: string[]; values: (string | number)[] }> = ({
  title,
  headers,
  values,
}) => (
  <div>
    <h3 style={{ textAlign: 'center' }}>{title}</h3>
    <table className={styles['totals-table']}>
      <tbody>
        <tr style={{ background: colors.headBg, color: colors.headRow }}>
          {headers.map(h => <th key={h} className="text-right">{h}</th>)}
        </tr>
        <tr style={{ background: colors.totalBg, color: colors.accent }}>
          {values.map((v, i) => <td key={i} className="text-right">{v}</td>)}
        </tr>
      </tbody>
    </table>
  </div>
);

const NutrientSection: React.FC<{
  title: string;
  items: NutrientItem[];
  per100g: Record<string, number>;
}> = ({ title, items, per100g }) => (
  <div style={{ marginTop: 16 }}>
    <h4 style={{ textAlign: 'center', color: colors.headRow, marginBottom: 4 }}>{title}</h4>
    <table className={styles['totals-table']} style={{ minWidth: 160, width: 320, margin: '0 auto' }}>
      <thead>
        <tr style={{ background: colors.headBg, color: colors.headRow }}>
          <th style={{ textAlign: 'left', padding: '4px 12px' }}>Nutrient</th>
          <th style={{ textAlign: 'right', padding: '4px 12px' }}>Per 100g</th>
          <th style={{ textAlign: 'right', padding: '4px 12px' }}>% RDA</th>
        </tr>
      </thead>
      <tbody>
        {items.map(({ key: col, label, rdaKey }, i) => {
          const val = per100g[col];
          const rda = RDA[rdaKey ?? col];
          const pct = val && rda ? Math.round((val / rda) * 100) : null;
          return (
            <tr key={col} style={{ background: i % 2 === 0 ? colors.totalBg : '#3b2d36', color: colors.accent }}>
              <td style={{ textAlign: 'left' , padding: '3px 12px' }}>{label}</td>
              <td style={{ textAlign: 'right', padding: '3px 12px' }}>{val === 0 ? '—' : val}</td>
              <td style={{ textAlign: 'right', padding: '3px 12px' }}>{pct !== null ? `${pct}%` : '—'}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

// ── Panel ──────────────────────────────────────────────────────────────────

const RecipePanel: React.FC<RecipePanelProps> = ({
  recipeOptions,
  recipesLoading,
  selectedValue,
  onSelectRecipe,
  hasSelectedRecipe,
  notesMarkdown,

  categories,
  recipeCategory,
  onCategoryChange,

  editRows,
  onCellChange,
  onPortionChange,
  onDeleteRow,

  showFoodLookup,
  onAddRow,
  onFoodLookupClose,
  foodGroupOptions,
  selectedFoodGroup,
  onFoodGroupChange,
  nutritionData,
  selectedFoodItem,
  onFoodLookupSelect,
  lookupPortion,
  onLookupPortionChange,
  portionInputRef,
  onFoodLookupAdd,

  recipeName,
  onRecipeNameChange,
  onSave,
  isSaving,
  message,

  totals,
  per100g,
  nutritionDetails,
  nutritionDetailsLoading,
}) => {
  const sections = resolveSections(nutritionDetails);

  const lookupItems = selectedFoodGroup
    ? [...(nutritionData ?? [])]
        .filter(item => foodAliasOf(item) === selectedFoodGroup.value)
        .sort((a, b) => (a.desc2 ?? '').localeCompare(b.desc2 ?? ''))
    : [];

  return (
    <>
    <div style={{ padding: '1em 4em' }} className={styles['screen-only']}>
      <div style={{ display: 'inline-block' }}>
        <Link href="/">
          <span className="globalButton">Back to Home Page</span>
        </Link>
      </div>

      {/* ── Recipe selector + category ── */}
      <div style={{ marginTop: '1em', display: 'flex', alignItems: 'center', gap: '1em' }}>
        <Select
          options={recipeOptions}
          onChange={value => onSelectRecipe(value[0] || null)}
          placeholder={recipesLoading ? 'Loading recipes...' : 'Select a recipe'}
          values={selectedValue ? [selectedValue] : []}
          disabled={recipesLoading}
        />
        {recipesLoading && <Spinner size={24} />}
        {hasSelectedRecipe && (
          <>
            <label style={{ color: colors.accent, fontSize: '14px' }}>Category:</label>
            <select
              value={recipeCategory}
              onChange={e => onCategoryChange(e.target.value)}
              className="my-input-class"
              style={{ minWidth: '100px' }}
            >
              <option value="">-- select --</option>
              {categories.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </>
        )}
      </div>

      {hasSelectedRecipe && (
        <div>
          {/* ── Editable rows ── */}
          <div>
            <table className={styles['table-style']}>
              <thead>
                <tr>
                  <th style={{ textAlign: 'left' }}>Desc 1</th>
                  <th style={{ textAlign: 'left' }}>Desc 2</th>
                  <th className="text-right">Portion</th>
                  <th className="text-right">Calories</th>
                  <th className="text-right">Carb</th>
                  <th className="text-right">Fat</th>
                  <th className="text-right">Protein</th>
                  <th className="text-right">Fiber</th>
                  <th className="text-right">Water</th>
                  <th className="text-right">GI</th>
                  <th style={{ textAlign: 'left' }}>Note</th>
                  <th style={{ textAlign: 'center' }}>Delete</th>
                </tr>
              </thead>
              <tbody>
                {editRows.map((item, index) => (
                  <tr key={index}>
                    <td style={{ textAlign: 'left' }}>{item.desc1}</td>
                    <td style={{ textAlign: 'left' }}>
                      <input
                        type="text"
                        value={item.desc2 ?? ''}
                        onChange={e => onCellChange(index, 'desc2', e.target.value)}
                        style={{ width: '160px' }}
                        className="my-input-class"
                      />
                    </td>
                    <NumberCell value={item.portion} step="0.01" width={60} onChange={v => onPortionChange(index, v)} />
                    <NumberCell value={item.calories} display={Math.round} step="1" width={65} onChange={v => onCellChange(index, 'calories', v)} />
                    <NumberCell value={item.carb} display={oneDecimal} step="0.1" width={55} onChange={v => onCellChange(index, 'carb', v)} />
                    <NumberCell value={item.fat} display={oneDecimal} step="0.1" width={55} onChange={v => onCellChange(index, 'fat', v)} />
                    <NumberCell value={item.protein} display={oneDecimal} step="0.1" width={55} onChange={v => onCellChange(index, 'protein', v)} />
                    <NumberCell value={item.fiber} display={oneDecimal} step="0.1" width={55} onChange={v => onCellChange(index, 'fiber', v)} />
                    <NumberCell value={item.water} display={oneDecimal} step="0.1" width={55} onChange={v => onCellChange(index, 'water', v)} />
                    <NumberCell value={item.GI} step="1" width={45} onChange={v => onCellChange(index, 'GI', v)} />
                    <td style={{ textAlign: 'left' }}>
                      <input
                        type="text"
                        value={item.note ?? ''}
                        onChange={e => onCellChange(index, 'note', e.target.value)}
                        style={{ width: '120px' }}
                        className="my-input-class"
                      />
                    </td>
                    <td>
                      <button
                        onClick={() => onDeleteRow(index)}
                        title="Delete row"
                        style={{ ...iconButton, fontSize: '16px', padding: '0 4px' }}
                      >
                        🗑
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ marginTop: '0.5em' }}>
            <button
              onClick={onAddRow}
              style={{ ...buttonBase, borderRadius: '10px', padding: '6px 18px', fontSize: '16px' }}
            >
              + Add Row
            </button>
          </div>

          {/* ── Food lookup panel ── */}
          {showFoodLookup && (
            <div style={{ marginTop: '1em', border: `2px solid ${colors.muted}`, borderRadius: '10px', padding: '1em', background: '#23272b', maxWidth: '700px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75em' }}>
                <span style={{ color: colors.accent, fontWeight: 'bold' }}>Select food to add</span>
                <button onClick={onFoodLookupClose} style={{ ...iconButton, fontSize: '18px' }}>✕</button>
              </div>
              <div style={{ marginBottom: '0.75em' }}>
                <label style={{ color: colors.accent, fontSize: '14px', marginRight: '0.5em' }}>Food group:</label>
                <div style={{ display: 'inline-block', minWidth: '300px' }}>
                  <Select
                    options={foodGroupOptions}
                    onChange={val => onFoodGroupChange(val[0] || null)}
                    placeholder="Select a food group..."
                    values={selectedFoodGroup ? [selectedFoodGroup] : []}
                    dropdownHeight="auto"
                  />
                </div>
              </div>

              {selectedFoodGroup && (
                <div style={{ overflowX: 'auto', marginBottom: '0.75em' }}>
                  <table className={styles['table-style']} style={{ fontSize: '0.9em', width: '100%' }}>
                    <thead>
                      <tr>
                        <th style={{ textAlign: 'left' }}>Desc 2</th>
                        <th className="text-right">Portion</th>
                        <th className="text-right">Cal</th>
                        <th className="text-right">Carb</th>
                        <th className="text-right">Fat</th>
                        <th className="text-right">Protein</th>
                        <th className="text-right">Fiber</th>
                        <th className="text-right">Water</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lookupItems.map((item, idx) => (
                        <tr
                          key={idx}
                          onClick={() => onFoodLookupSelect(item)}
                          style={{
                            cursor: 'pointer',
                            background: selectedFoodItem?.desc2 === item.desc2 && selectedFoodItem?.desc1 === item.desc1 ? colors.headBg : undefined,
                          }}
                        >
                          <td style={{ textAlign: 'left' }}>{item.desc2}</td>
                          <td className="text-right">{item.portion}</td>
                          <td className="text-right">{item.calories}</td>
                          <td className="text-right">{item.carb}</td>
                          <td className="text-right">{item.fat}</td>
                          <td className="text-right">{item.protein}</td>
                          <td className="text-right">{item.fiber}</td>
                          <td className="text-right">{item.water != null ? Number(item.water.toFixed(1)) : ''}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {selectedFoodItem && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75em', marginTop: '0.5em' }}>
                  <span style={{ color: colors.accent, fontSize: '14px' }}>{selectedFoodItem.desc2}</span>
                  <label style={{ color: colors.accent, fontSize: '14px' }}>Portion (1=100g):</label>
                  <input
                    ref={portionInputRef}
                    type="number"
                    min="0"
                    step="0.01"
                    value={lookupPortion === 0 ? '' : lookupPortion}
                    onChange={e => onLookupPortionChange(parseFloat(e.target.value) || 0)}
                    onKeyDown={e => { if (e.key === 'Enter') onFoodLookupAdd(); }}
                    style={centered(70)}
                    className="my-input-class"
                  />
                  <button
                    onClick={onFoodLookupAdd}
                    style={{ ...buttonBase, borderRadius: '8px', padding: '4px 14px' }}
                  >
                    Add
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ── Save ── */}
          <div style={{ marginTop: '1em' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75em', flexWrap: 'wrap' }}>
              <button
                onClick={onSave}
                style={{ ...buttonBase, borderRadius: '10px', padding: '10px 24px', fontSize: '20px' }}
              >
                Save changes as
              </button>
              <input
                type="text"
                value={recipeName}
                onChange={e => onRecipeNameChange(e.target.value)}
                style={{ minWidth: '200px', fontSize: '16px' }}
                className="my-input-class"
                placeholder="Recipe name"
              />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75em', marginTop: '0.5em' }}>
              {isSaving && <Spinner size={24} />}
              {message && (
                <span style={{
                  marginLeft: '1em',
                  color: colors.accent,
                  background: colors.totalBg,
                  borderRadius: '6px',
                  padding: '4px 12px',
                  border: `1px solid ${colors.muted}`,
                }}>{message}</span>
              )}
            </div>
            <div style={{ marginTop: '0.75em' }}>
              <button
                onClick={() => window.print()}
                style={{ ...buttonBase, borderRadius: '10px', padding: '6px 18px', fontSize: '16px' }}
              >
                Print recipe
              </button>
            </div>
          </div>

          {/* ── Totals, per-100g and nutrition details ── */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '1.5em', marginTop: '1.5em' }}>
            <SummaryTable
              title="Totals"
              headers={['Portion', 'Calories', 'Carb', 'Fat', 'Protein', 'Fiber']}
              values={[
                totals.portionTot.toFixed(2),
                Math.round(totals.caloriesTot),
                Math.round(totals.carbTot),
                Math.round(totals.fatTot),
                Math.round(totals.proteinTot),
                Math.round(totals.fiberTot),
              ]}
            />
            <SummaryTable
              title="Per 100g"
              headers={['100g', 'Calories', 'Carb', 'Fat', 'Protein', 'Fiber']}
              values={[
                '100g',
                Math.round(per100g.caloriesPer100g),
                Math.round(per100g.carbPer100g),
                Math.round(per100g.fatPer100g),
                Math.round(per100g.proteinPer100g),
                Math.round(per100g.fiberPer100g),
              ]}
            />
            {nutritionDetailsLoading && <div style={{ marginTop: 8 }}><Spinner size={20} /></div>}
            {!nutritionDetailsLoading && nutritionDetails && (
              <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', gap: '2em' }}>
                {sections.map(s => (
                  <NutrientSection key={s.category} title={SECTION_TITLES[s.category] ?? s.category} items={s.items} per100g={nutritionDetails.per100g} />
                ))}
              </div>
            )}
          </div>

          {notesMarkdown && (
            <div className={styles['notes']} style={{ marginTop: '1.5em', color: colors.accent, maxWidth: 720 }}>
              <ReactMarkdown>{notesMarkdown}</ReactMarkdown>
            </div>
          )}
        </div>
      )}
    </div>

    {/* ── Print-only view: Desc 2 + portion ── */}
    {hasSelectedRecipe && (
      <div className={styles['print-only']}>
        <h2>{selectedValue?.label ?? recipeName}</h2>
        <table>
          <thead>
            <tr><th style={{ textAlign: 'left' }}>Item</th><th style={{ textAlign: 'right' }}>Portion</th><th style={{ textAlign: 'left' }}>Note</th></tr>
          </thead>
          <tbody>
            {editRows.map((item, i) => (
              <tr key={i}><td>{item.desc2}</td><td style={{ textAlign: 'right' }}>{item.portion}</td><td>{item.note}</td></tr>
            ))}
          </tbody>
        </table>
        {notesMarkdown && (
          <div className={styles['notes']}>
            <ReactMarkdown>{notesMarkdown}</ReactMarkdown>
          </div>
        )}
      </div>
    )}
    </>
  );
};

export default RecipePanel;
