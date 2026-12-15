"use client";
/**
 * app/(pages)/combinedTotalsByDateRange/page.tsx
 * Logic container: date range, SWR fetching, sorting/grouping. Renders CombinedTotalsByDateRangePanel.
 */
import React, { useState, useMemo, useEffect } from 'react';
import useSWR from 'swr';
import axios from 'axios';
import { getApiUrl } from '../../../utils/getApiUrl';
import { fetcher, defaultSwrOptions } from '../../../utils/swrHelper';
import CombinedTotalsByDateRangePanel, {
  NutrientRow,
  NutrientSums,
  NutrientGroup,
  NutritionDetails,
  SortDir,
} from '../../../components/panels/CombinedTotalsByDateRangePanel';

const EMPTY_SUMS: NutrientSums = { calories: 0, carb: 0, fat: 0, protein: 0, fiber: 0, portion: 0 };

const addRow = (acc: NutrientSums, row: NutrientRow): NutrientSums => ({
  calories: acc.calories + (Number(row.calories) || 0),
  carb:     acc.carb     + (Number(row.carb)     || 0),
  fat:      acc.fat      + (Number(row.fat)      || 0),
  protein:  acc.protein  + (Number(row.protein)  || 0),
  fiber:    acc.fiber    + (Number(row.fiber)    || 0),
  portion:  acc.portion  + (Number(row.portion)  || 0),
});

const toYmd = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

export default function CombinedTotalsByDateRange() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sortCol, setSortCol] = useState<string>('carb');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const [nutritionDetails, setNutritionDetails] = useState<NutritionDetails | null>(null);
  const [nutritionDetailsLoading, setNutritionDetailsLoading] = useState(false);

  const effectiveEndDate = useMemo(() => endDate || new Date().toISOString().slice(0, 10), [endDate]);

  const apiUrl = getApiUrl();
  const shouldFetch = !!startDate;
  const range = `start=${startDate}&end=${effectiveEndDate}`;

  const { data: totalsData, error: totalsError, isValidating: loadingTotals } = useSWR(
    shouldFetch ? `${apiUrl}/api/meal_related/meal_totals_by_date?${range}` : null,
    fetcher,
    defaultSwrOptions
  );
  const { data: nutrientsData, error: nutrientsError, isValidating: loadingNutrients } = useSWR(
    shouldFetch ? `${apiUrl}/api/meal_related/nutrient_totals_by_food?${range}` : null,
    fetcher,
    defaultSwrOptions
  );

  const totals: any[] = totalsData?.totals || [];
  const nutrients: NutrientRow[] = useMemo(() => nutrientsData?.totals || [], [nutrientsData]);

  useEffect(() => {
    if (nutrients.length === 0) { setNutritionDetails(null); return; }
    setNutritionDetailsLoading(true);
    axios.post('/api/recipe_related/nutrition_details', {
      details: nutrients.map(f => ({ food_code: (f as any).food_code ?? null, desc1: f.desc1, desc2: f.desc2, portion: f.portion })),
    })
      .then(res => setNutritionDetails(res.data))
      .catch(() => setNutritionDetails(null))
      .finally(() => setNutritionDetailsLoading(false));
  }, [nutrients]);

  const groupedNutrients: NutrientGroup[] = useMemo(() => {
    if (nutrients.length === 0) return [];
    const groupMap: Record<string, NutrientRow[]> = {};
    nutrients.forEach(row => {
      const key = row.desc1 ?? '(unknown)';
      (groupMap[key] ||= []).push(row);
    });
    const rowCol = sortCol === 'desc1' ? 'desc2' : sortCol;
    const groups = Object.entries(groupMap).map(([desc1, rows]) => {
      const subtotal = rows.reduce(addRow, EMPTY_SUMS);
      const sortedRows = [...rows].sort((a, b) => {
        const aRaw = a[rowCol]; const bRaw = b[rowCol];
        const aNum = Number(aRaw); const bNum = Number(bRaw);
        if (!isNaN(aNum) && !isNaN(bNum)) return sortDir === 'asc' ? aNum - bNum : bNum - aNum;
        return sortDir === 'asc'
          ? String(aRaw ?? '').localeCompare(String(bRaw ?? ''))
          : String(bRaw ?? '').localeCompare(String(aRaw ?? ''));
      });
      return { desc1, rows: sortedRows, subtotal };
    });
    groups.sort((a, b) => {
      if (sortCol === 'desc1' || sortCol === 'desc2') {
        return sortDir === 'asc' ? a.desc1.localeCompare(b.desc1) : b.desc1.localeCompare(a.desc1);
      }
      const aVal = a.subtotal[sortCol as keyof NutrientSums];
      const bVal = b.subtotal[sortCol as keyof NutrientSums];
      return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
    });
    return groups;
  }, [nutrients, sortCol, sortDir]);

  const grandTotal = useMemo(
    () => nutrients
      .filter(row => !String(row.desc1).toLowerCase().includes('avg'))
      .reduce(addRow, EMPTY_SUMS),
    [nutrients]
  );

  const numDays = startDate
    ? Math.max(1, Math.round((new Date(effectiveEndDate).getTime() - new Date(startDate).getTime()) / 86400000) + 1)
    : 1;

  const handleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortCol(col);
      setSortDir('desc');
    }
  };

  const handleToggleGroup = (desc1: string) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(desc1)) next.delete(desc1); else next.add(desc1);
      return next;
    });
  };

  return (
    <CombinedTotalsByDateRangePanel
      startDate={startDate}
      endDate={endDate}
      effectiveEndDate={effectiveEndDate}
      numDays={numDays}
      onStartDateChange={date => setStartDate(date ? toYmd(date) : '')}
      onEndDateChange={date => setEndDate(date ? toYmd(date) : '')}
      totals={totals}
      loadingTotals={loadingTotals}
      totalsError={!!totalsError}
      nutrients={nutrients}
      groupedNutrients={groupedNutrients}
      grandTotal={grandTotal}
      loadingNutrients={loadingNutrients}
      nutrientsError={!!nutrientsError}
      sortCol={sortCol}
      sortDir={sortDir}
      onSort={handleSort}
      expandedGroups={expandedGroups}
      onToggleGroup={handleToggleGroup}
      nutritionDetails={nutritionDetails}
      nutritionDetailsLoading={nutritionDetailsLoading}
    />
  );
}
