"use client";
/**
 * components/panels/CombinedTotalsByDateRangePanel.tsx
 * Presentational component for the combined totals page: daily totals,
 * nutrients by food, and lipid/vitamin averages. All state comes from the page.
 */
import React from 'react';
import Link from 'next/link';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';
import { RDA } from '../../utils/rda';

export type SortDir = 'asc' | 'desc';

export interface NutrientRow {
  desc1?: string;
  desc2?: string;
  calories?: number | string;
  carb?: number | string;
  fat?: number | string;
  protein?: number | string;
  fiber?: number | string;
  portion?: number | string;
  [key: string]: unknown;
}

export interface NutrientSums {
  calories: number;
  carb: number;
  fat: number;
  protein: number;
  fiber: number;
  portion: number;
}

export interface NutrientGroup {
  desc1: string;
  rows: NutrientRow[];
  subtotal: NutrientSums;
}

export interface NutritionDetails {
  per100g: Record<string, number>;
  lipidCols: string[];
  vitaminCols: string[];
}

export interface CombinedTotalsByDateRangePanelProps {
  startDate: string;
  endDate: string;
  effectiveEndDate: string;
  numDays: number;
  onStartDateChange: (date: Date | null) => void;
  onEndDateChange: (date: Date | null) => void;

  totals: any[];
  loadingTotals: boolean;
  totalsError: boolean;

  nutrients: NutrientRow[];
  groupedNutrients: NutrientGroup[];
  grandTotal: NutrientSums;
  loadingNutrients: boolean;
  nutrientsError: boolean;
  sortCol: string;
  sortDir: SortDir;
  onSort: (col: string) => void;
  expandedGroups: Set<string>;
  onToggleGroup: (desc1: string) => void;

  nutritionDetails: NutritionDetails | null;
  nutritionDetailsLoading: boolean;
}

const LABELS: Record<string, string> = {
  omega3: 'Omega-3 (g)', omega6: 'Omega-6 (g)', cholesterol_mg: 'Cholesterol (mg)',
  sodium_mg: 'Sodium (mg)', potassium_mg: 'Potassium (mg)', calcium_mg: 'Calcium (mg)',
  iron_mg: 'Iron (mg)', magnesium_mg: 'Magnesium (mg)', iodine_mcg: 'Iodine (mcg)',
  manganese_mg: 'Manganese (mg)', selenium_mcg: 'Selenium (mcg)', zinc_mg: 'Zinc (mg)',
  vit_a_mcg: 'Vitamin A (mcg)', vit_b1_mg: 'Vitamin B1 (mg)', vit_b2_mg: 'Vitamin B2 (mg)',
  vit_b3_mg: 'Vitamin B3 (mg)', vit_b5_mg: 'Vitamin B5 (mg)', vit_b6_mg: 'Vitamin B6 (mg)',
  vit_b12_mcg: 'Vitamin B12 (mcg)', biotin_mcg: 'Biotin (mcg)', choline_mg: 'Choline (mg)',
  folate_mcg: 'Folate (mcg)', vit_c_mg: 'Vitamin C (mg)', vit_d_mcg: 'Vitamin D (mcg)',
  vit_e_mg: 'Vitamin E (mg)', vit_k_mcg: 'Vitamin K (mcg)',
};

const avgCell: React.CSSProperties = {
  fontWeight: 'bold', fontSize: '1.15em', background: '#222', color: '#f7c1c1', border: '2px solid #725e5e',
};

const CombinedTotalsByDateRangePanel: React.FC<CombinedTotalsByDateRangePanelProps> = ({
  startDate, endDate, effectiveEndDate, numDays, onStartDateChange, onEndDateChange,
  totals, loadingTotals, totalsError,
  nutrients, groupedNutrients, grandTotal, loadingNutrients, nutrientsError,
  sortCol, sortDir, onSort, expandedGroups, onToggleGroup,
  nutritionDetails, nutritionDetailsLoading,
}) => {
  const startDateObj = startDate ? new Date(startDate) : null;
  const endDateObj = endDate ? new Date(endDate) : new Date();
  const arrow = (active: boolean) => (active ? (sortDir === 'asc' ? '▲' : '▼') : '↕');
  const lastRow = totals.length > 0 ? totals[totals.length - 1] : null;

  const renderSection = (title: string, cols: string[], details: NutritionDetails) => (
    <div style={{ marginBottom: '1em' }}>
      <h4 style={{ color: '#f7c1c1', margin: '0 0 4px 0' }}>{title}</h4>
      <table style={{ fontSize: '0.9em', borderCollapse: 'collapse', width: 340 }}>
        <thead>
          <tr style={{ background: '#3b4144', color: '#f7c1c1' }}>
            <th style={{ textAlign: 'left', padding: '4px 12px' }}>Nutrient</th>
            <th style={{ textAlign: 'right', padding: '4px 12px' }}>Avg/Day</th>
            <th style={{ textAlign: 'right', padding: '4px 12px' }}>% RDA</th>
          </tr>
        </thead>
        <tbody>
          {cols.map((col, i) => {
            // per100g * totalPortion = total consumed (portion=1 means 100g); divide by numDays = avg per day
            const perDay = (details.per100g[col] ?? 0) * grandTotal.portion / numDays;
            const rda = RDA[col];
            const pct = perDay && rda ? Math.round((perDay / rda) * 100) : null;
            const display = perDay === 0 ? '—' : perDay < 1 ? perDay.toFixed(2) : perDay.toFixed(1);
            return (
              <tr key={col} style={{ background: i % 2 === 0 ? '#32232c' : '#3b2d36', color: '#c6a3dd' }}>
                <td style={{ textAlign: 'left', padding: '3px 12px' }}>{LABELS[col] ?? col}</td>
                <td style={{ textAlign: 'right', padding: '3px 12px' }}>{display}</td>
                <td style={{ textAlign: 'right', padding: '3px 12px' }}>{pct !== null ? `${pct}%` : '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: 24 }}>
      <div style={{ display: 'inline-block' }}>
        <Link href="/">
          <span className="globalButton">Back to Home Page</span>
        </Link>
      </div>

      <h1>Totals by Date Range & Nutrient Totals</h1>

      <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center' }}>
        <label style={{ marginRight: 8 }}>
          Start Date:
          <DatePicker
            selected={startDateObj}
            onChange={onStartDateChange}
            dateFormat="yyyy-MM-dd"
            maxDate={endDateObj || undefined}
            placeholderText="Select start date"
            isClearable
          />
        </label>
        <label style={{ marginLeft: 16, marginRight: 8 }}>
          End Date:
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

      <h2>Totals by Date Range</h2>
      {loadingTotals && <div>Loading...</div>}
      {totalsError && <div style={{ color: 'red' }}>Error fetching totals</div>}
      {totals.length > 0 && (
        <>
          <div style={{ marginBottom: 4, fontSize: '0.85em', color: '#c6a3dd', fontStyle: 'italic' }}>
            Calories shown are recalculated from carb and fat only (protein excluded). Stated calories are the total in the nutrition table. Carb/fat cals are the recalculated value.  Conversion: 1g carb = 4 cal, 1g fat = 10 cal.
          </div>
          <table border={1} cellPadding={6} style={{ marginTop: 8, borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th style={{ textAlign: 'center' }}>Date</th>
                <th style={{ textAlign: 'right' }}>Stated Calories</th>
                <th style={{ textAlign: 'right' }}>Carb/Fat Cals</th>
                <th style={{ textAlign: 'right' }}>Carb_cals</th>
                <th style={{ textAlign: 'right' }}>Fat_cals</th>
                <th style={{ textAlign: 'right' }}>Carb (g)</th>
                <th style={{ textAlign: 'right' }}>Fat (g)</th>
              </tr>
            </thead>
            <tbody>
              {totals.filter(row => row.date !== 'Average').map(row => {
                const carb_cals = (Number(row.carbTot) || 0) * 4.5;
                const fat_cals = (Number(row.fatTot) || 0) * 9.5;
                return (
                  <tr key={row.date}>
                    <td style={{ textAlign: 'center' }}>{typeof row.date === 'string' && row.date.length >= 10 ? row.date.slice(0, 10) : row.date}</td>
                    <td style={{ textAlign: 'right' }}>{Math.round(Number(row.caloriesTot) || 0)}</td>
                    <td style={{ textAlign: 'right' }}>{Math.round(carb_cals + fat_cals)}</td>
                    <td style={{ textAlign: 'right' }}>{Math.round(carb_cals)}</td>
                    <td style={{ textAlign: 'right' }}>{Math.round(fat_cals)}</td>
                    <td style={{ textAlign: 'right' }}>{Math.round(Number(row.carbTot) || 0)}</td>
                    <td style={{ textAlign: 'right' }}>{Math.round(Number(row.fatTot) || 0)}</td>
                  </tr>
                );
              })}
              {lastRow && lastRow.date === 'Average' && (() => {
                const carb_cals = (Number(lastRow.carbTot) || 0) * 4.0;
                const fat_cals = (Number(lastRow.fatTot) || 0) * 9.0;
                return (
                  <tr style={{ fontWeight: 'bold', background: '#222', color: '#c6a3dd', borderTop: '3px solid #725e5e', borderBottom: '3px solid #725e5e' }}>
                    <td style={{ ...avgCell, textAlign: 'center' }}>Average</td>
                    <td style={{ ...avgCell, textAlign: 'right' }}>{Math.round(Number(lastRow.caloriesTot) || 0)}</td>
                    <td style={{ ...avgCell, textAlign: 'right' }}>{Math.round(carb_cals + fat_cals)}</td>
                    <td style={{ ...avgCell, textAlign: 'right' }}>{Math.round(carb_cals)}</td>
                    <td style={{ ...avgCell, textAlign: 'right' }}>{Math.round(fat_cals)}</td>
                    <td style={{ ...avgCell, textAlign: 'right' }}>{Math.round(Number(lastRow.carbTot) || 0)}</td>
                    <td style={{ ...avgCell, textAlign: 'right' }}>{Math.round(Number(lastRow.fatTot) || 0)}</td>
                  </tr>
                );
              })()}
            </tbody>
          </table>
        </>
      )}
      {totals.length === 0 && !loadingTotals && <div>No totals found for this range.</div>}

      <h2 style={{ marginTop: 32 }}>Nutrients by Food</h2>
      {loadingNutrients && <div>Loading...</div>}
      {nutrientsError && <div style={{ color: 'red' }}>Error fetching data</div>}
      {nutrients.length > 0 && (
        <>
          <div style={{ marginBottom: 8, fontSize: '1.08em', color: '#f7c1c1', fontWeight: 500 }}>
            Nutrients aggregated (summed) by food. Click any column header to sort.
          </div>
          <table border={1} cellPadding={6} style={{ width: '100%', marginTop: 0, borderCollapse: 'collapse', cursor: 'pointer' }}>
            <thead>
              <tr style={{ background: '#333' }}>
                <th style={{ textAlign: 'left' }} onClick={() => onSort('desc1')}>
                  Food Group → Food {arrow(sortCol === 'desc1' || sortCol === 'desc2')}
                </th>
                {(['calories', 'carb', 'fat', 'protein', 'fiber', 'portion'] as const).map(col => (
                  <th key={col} style={{ textAlign: 'right' }} onClick={() => onSort(col)}>
                    {col.charAt(0).toUpperCase() + col.slice(1)} {arrow(sortCol === col)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groupedNutrients.map(group => (
                <React.Fragment key={group.desc1}>
                  <tr
                    style={{ background: '#3a2535', fontWeight: 'bold', color: '#f7c1c1', borderTop: '2px solid #725e5e', cursor: 'pointer', userSelect: 'none' }}
                    onClick={() => onToggleGroup(group.desc1)}
                  >
                    <td style={{ textAlign: 'left', textTransform: 'uppercase', fontSize: '0.9em', letterSpacing: '0.04em' }}>
                      {expandedGroups.has(group.desc1) ? '▾' : '▸'} {group.desc1}
                    </td>
                    <td style={{ textAlign: 'right' }}>{group.subtotal.calories.toFixed(0)}</td>
                    <td style={{ textAlign: 'right' }}>{group.subtotal.carb.toFixed(1)}</td>
                    <td style={{ textAlign: 'right' }}>{group.subtotal.fat.toFixed(1)}</td>
                    <td style={{ textAlign: 'right' }}>{group.subtotal.protein.toFixed(1)}</td>
                    <td style={{ textAlign: 'right' }}>{group.subtotal.fiber.toFixed(1)}</td>
                    <td style={{ textAlign: 'right' }}>{group.subtotal.portion.toFixed(0)}</td>
                  </tr>
                  {expandedGroups.has(group.desc1) && group.rows.map((row, i) => (
                    <tr key={i} style={{ background: '#1c1c1c' }}>
                      <td style={{ textAlign: 'left', paddingLeft: 24, color: '#ccc', fontSize: '0.95em' }}>{row.desc2}</td>
                      <td style={{ textAlign: 'right' }}>{Number(row.calories).toFixed(0)}</td>
                      <td style={{ textAlign: 'right' }}>{Number(row.carb).toFixed(1)}</td>
                      <td style={{ textAlign: 'right' }}>{Number(row.fat).toFixed(1)}</td>
                      <td style={{ textAlign: 'right' }}>{Number(row.protein).toFixed(1)}</td>
                      <td style={{ textAlign: 'right' }}>{Number(row.fiber).toFixed(1)}</td>
                      <td style={{ textAlign: 'right' }}>{Number(row.portion).toFixed(0)}</td>
                    </tr>
                  ))}
                </React.Fragment>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ fontWeight: 'bold', background: '#222', color: '#f7c1c1', borderTop: '3px solid #725e5e' }}>
                <td style={{ textAlign: 'left' }}>Total</td>
                <td style={{ textAlign: 'right' }}>{grandTotal.calories.toFixed(0)}</td>
                <td style={{ textAlign: 'right' }}>{grandTotal.carb.toFixed(1)}</td>
                <td style={{ textAlign: 'right' }}>{grandTotal.fat.toFixed(1)}</td>
                <td style={{ textAlign: 'right' }}>{grandTotal.protein.toFixed(1)}</td>
                <td style={{ textAlign: 'right' }}>{grandTotal.fiber.toFixed(1)}</td>
                <td style={{ textAlign: 'right' }}>{grandTotal.portion.toFixed(0)}</td>
              </tr>
            </tfoot>
          </table>
        </>
      )}
      {nutrients.length === 0 && !loadingNutrients && <div>No data found for this date range.</div>}

      {nutritionDetailsLoading && <div style={{ marginTop: 16 }}>Loading nutrition details...</div>}
      {!nutritionDetailsLoading && nutritionDetails && (
        <div style={{ borderTop: '1px solid #725e5e', paddingTop: '1em', marginTop: '1.5em' }}>
          <div style={{ fontSize: '0.85em', color: '#c6a3dd', fontStyle: 'italic', marginBottom: '0.75em' }}>
            Averages over {numDays} day{numDays !== 1 ? 's' : ''} ({startDate} – {effectiveEndDate})
          </div>
          <div style={{ display: 'flex', gap: '2em', flexWrap: 'wrap' }}>
            {renderSection('Lipids & Minerals', nutritionDetails.lipidCols, nutritionDetails)}
            {renderSection('Vitamins', nutritionDetails.vitaminCols, nutritionDetails)}
          </div>
        </div>
      )}
    </div>
  );
};

export default CombinedTotalsByDateRangePanel;
