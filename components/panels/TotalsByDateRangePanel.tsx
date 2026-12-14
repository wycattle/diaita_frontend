"use client";
/**
 * components/panels/TotalsByDateRangePanel.tsx
 * Presentational component for the totals by date range page.
 * Receives all state and handlers from the page container; no data-fetching in here.
 */
import React from 'react';
import Link from 'next/link';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

import { RDA } from '../../utils/rda';

// ── Shared types ───────────────────────────────────────────────────────────

export interface DailyTotalRow {
  date: string;
  caloriesTot?: number | string;
  carbTot?: number | string;
  fatTot?: number | string;
}

export interface NutritionDetails {
  per100g: Record<string, number>;
  lipidCols: string[];
  vitaminCols: string[];
}

export interface TotalsByDateRangePanelProps {
  startDateObj: Date | null;
  endDateObj: Date | null;
  onStartDateChange: (date: Date | null) => void;
  onEndDateChange: (date: Date | null) => void;

  loading: boolean;
  errorMessage: string;

  /** Per-day rows (the "Average" row excluded). */
  dayRows: DailyTotalRow[];
  /** The trailing "Average" row, if the API returned one. */
  averageRow: DailyTotalRow | null;
  hasTotals: boolean;

  nutritionDetails: NutritionDetails | null;
  nutritionDetailsLoading: boolean;
  /** Sum of portions across all foods in the range. */
  totalPortion: number;
  /** Number of days in the range (used to turn totals into per-day averages). */
  numDays: number;
}

// ── Constants & helpers ────────────────────────────────────────────────────

const NUTRIENT_LABELS: Record<string, string> = {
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

// Calories-per-gram factors. NOTE: these differ between the daily rows and the
// Average row, and both differ from the 4 / 10 stated in the on-page note —
// kept exactly as they were before the panel split.
const DAY_FACTORS = { carb: 4.5, fat: 9.5 };
const AVERAGE_FACTORS = { carb: 4.0, fat: 9.0 };

const num = (v: number | string | undefined) => Number(v) || 0;

const cells = (row: DailyTotalRow, factors: { carb: number; fat: number }) => {
  const carbCals = num(row.carbTot) * factors.carb;
  const fatCals = num(row.fatTot) * factors.fat;
  return [
    Math.round(num(row.caloriesTot)),
    Math.round(carbCals + fatCals),
    Math.round(carbCals),
    Math.round(fatCals),
    Math.round(num(row.carbTot)),
    Math.round(num(row.fatTot)),
  ];
};

const averageCellStyle: React.CSSProperties = {
  fontWeight: 'bold',
  fontSize: '1.15em',
  background: '#222',
  color: '#f7c1c1',
  border: '2px solid #725e5e',
};

const HEADERS = ['Stated Calories', 'Carb/Fat Cals', 'Carb_cals', 'Fat_cals', 'Carb (g)', 'Fat (g)'];

// ── Sub-components ─────────────────────────────────────────────────────────

const NutrientSection: React.FC<{
  title: string;
  cols: string[];
  per100g: Record<string, number>;
  totalPortion: number;
  numDays: number;
}> = ({ title, cols, per100g, totalPortion, numDays }) => (
  <div style={{ marginBottom: '1em' }}>
    <h4 style={{ color: '#f7c1c1', margin: '0 0 4px 0' }}>{title}</h4>
    <table style={{ fontSize: '0.9em', borderCollapse: 'collapse', width: 320 }}>
      <thead>
        <tr style={{ background: '#3b4144', color: '#f7c1c1' }}>
          <th style={{ textAlign: 'left', padding: '4px 12px' }}>Nutrient</th>
          <th style={{ textAlign: 'right', padding: '4px 12px' }}>Avg/Day</th>
          <th style={{ textAlign: 'right', padding: '4px 12px' }}>% DV</th>
        </tr>
      </thead>
      <tbody>
        {cols.map((col, i) => {
          const perDay = ((per100g[col] ?? 0) * totalPortion) / numDays;
          const rda = RDA[col];
          const pct = perDay && rda ? Math.round((perDay / rda) * 100) : null;
          const display = perDay === 0 ? '—' : perDay < 1 ? perDay.toFixed(2) : perDay.toFixed(1);
          return (
            <tr key={col} style={{ background: i % 2 === 0 ? '#32232c' : '#3b2d36', color: '#c6a3dd' }}>
              <td style={{ textAlign: 'left', padding: '3px 12px' }}>{NUTRIENT_LABELS[col] ?? col}</td>
              <td style={{ textAlign: 'right', padding: '3px 12px' }}>{display}</td>
              <td style={{ textAlign: 'right', padding: '3px 12px' }}>{pct !== null ? `${pct}%` : '—'}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

// ── Panel ──────────────────────────────────────────────────────────────────

const TotalsByDateRangePanel: React.FC<TotalsByDateRangePanelProps> = ({
  startDateObj,
  endDateObj,
  onStartDateChange,
  onEndDateChange,
  loading,
  errorMessage,
  dayRows,
  averageRow,
  hasTotals,
  nutritionDetails,
  nutritionDetailsLoading,
  totalPortion,
  numDays,
}) => (
  <div style={{ maxWidth: 600, margin: '0 auto', padding: 24 }}>
    <div style={{ display: 'inline-block' }}>
      <Link href="/">
        <span className="globalButton">Back to Home Page</span>
      </Link>
    </div>
    <h2>Totals by Date Range - today&apos;s date is default end date, but modify if you want</h2>

    {/* Date range pickers */}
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

    {loading && <div>Loading...</div>}
    {errorMessage && <div style={{ color: 'red' }}>{errorMessage}</div>}

    {hasTotals && (
      <>
        <div style={{ marginBottom: 4, fontSize: '0.85em', color: '#c6a3dd', fontStyle: 'italic' }}>
          Calories shown are recalculated from carb and fat only (protein excluded). Stated calories are the total in the nutrition table. Carb/fat cals are the recalculated value.  Conversion: 1g carb = 4 cal, 1g fat = 10 cal.
        </div>
        <table border={1} cellPadding={6} style={{ width: '100%', marginTop: 16 }}>
          <thead>
            <tr>
              <th style={{ textAlign: 'center' }}>Date</th>
              {HEADERS.map(h => <th key={h} style={{ textAlign: 'right' }}>{h}</th>)}
            </tr>
          </thead>
          <tbody>
            {dayRows.map(row => (
              <tr key={row.date}>
                <td style={{ textAlign: 'center' }}>
                  {typeof row.date === 'string' && row.date.length >= 10 ? row.date.slice(0, 10) : row.date}
                </td>
                {cells(row, DAY_FACTORS).map((v, i) => (
                  <td key={i} style={{ textAlign: 'right' }}>{v}</td>
                ))}
              </tr>
            ))}
            {averageRow && (
              <tr style={{ fontWeight: 'bold', background: '#222', color: '#c6a3dd', borderTop: '3px solid #725e5e', borderBottom: '3px solid #725e5e' }}>
                <td style={{ ...averageCellStyle, textAlign: 'center' }}>Average</td>
                {cells(averageRow, AVERAGE_FACTORS).map((v, i) => (
                  <td key={i} style={{ ...averageCellStyle, textAlign: 'right' }}>{v}</td>
                ))}
              </tr>
            )}
          </tbody>
        </table>
      </>
    )}
    {!hasTotals && !loading && <div>No totals found for this range.</div>}

    {/* Lipids & Vitamins breakdown */}
    {nutritionDetailsLoading && <div style={{ marginTop: 16 }}>Loading nutrition details...</div>}
    {!nutritionDetailsLoading && nutritionDetails && (
      <div style={{ borderTop: '1px solid #725e5e', paddingTop: '1em', marginTop: '1.5em', display: 'flex', gap: '2em', flexWrap: 'wrap' }}>
        <NutrientSection
          title="Lipids & Minerals"
          cols={nutritionDetails.lipidCols}
          per100g={nutritionDetails.per100g}
          totalPortion={totalPortion}
          numDays={numDays}
        />
        <NutrientSection
          title="Vitamins"
          cols={nutritionDetails.vitaminCols}
          per100g={nutritionDetails.per100g}
          totalPortion={totalPortion}
          numDays={numDays}
        />
      </div>
    )}
  </div>
);

export default TotalsByDateRangePanel;
