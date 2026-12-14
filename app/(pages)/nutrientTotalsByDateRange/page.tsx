"use client";
// app/(pages)/nutrientTotalsByDateRange/page.tsx
// Container: state, data-fetching and derived data. Rendering lives in
// components/panels/NutrientTotalsByDateRangePanel.tsx.

import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import { getApiUrl } from '../../../utils/getApiUrl';
import { fetcher, defaultSwrOptions } from '../../../utils/swrHelper';
import NutrientTotalsByDateRangePanel, {
  NutrientGroup,
  NutrientRow,
  NutrientTotals,
} from '../../../components/panels/NutrientTotalsByDateRangePanel';

export default function NutrientTotalsByDateRange() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [manualTrigger, setManualTrigger] = useState(0);

  // Sorting state for table
  const [sortCol, setSortCol] = useState<string>('carb');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  // Collapsible groups: Set of desc1 keys that are expanded
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const toggleGroup = (desc1: string) => {
    setExpandedGroups(prev => {
      const next = new Set(prev);
      if (next.has(desc1)) next.delete(desc1); else next.add(desc1);
      return next;
    });
  };

  const effectiveEndDate = useMemo(() => {
    if (endDate) return endDate;
    return new Date().toISOString().slice(0, 10);
  }, [endDate]);

  const apiUrl = getApiUrl();
  const shouldFetch = !!startDate;
  const fetchKey = shouldFetch
    ? `${apiUrl}/api/meal_related/nutrient_totals_by_food?start=${startDate}&end=${effectiveEndDate}&t=${manualTrigger}`
    : null;

  const { data, error, isValidating } = useSWR(fetchKey, fetcher, defaultSwrOptions);

  const totals: NutrientRow[] = data?.totals || [];
  const loading = isValidating;
  const errorMessage = error ? 'Error fetching data' : '';

  const startDateObj = startDate ? new Date(startDate) : null;
  const endDateObj = endDate ? new Date(endDate) : new Date();

  // Grouped multi-index data: desc1 groups → desc2 detail rows
  const groupedTotals = useMemo<NutrientGroup[]>(() => {
    if (!totals || totals.length === 0) return [];
    const groupMap: Record<string, NutrientRow[]> = {};
    totals.forEach(row => {
      const key = row.desc1 ?? '(unknown)';
      if (!groupMap[key]) groupMap[key] = [];
      groupMap[key].push(row);
    });
    const groups = Object.entries(groupMap).map(([desc1, rows]) => {
      const subtotal = rows.reduce<NutrientTotals>((acc, row) => ({
        calories: acc.calories + (Number(row.calories) || 0),
        carb:     acc.carb     + (Number(row.carb)     || 0),
        fat:      acc.fat      + (Number(row.fat)      || 0),
        protein:  acc.protein  + (Number(row.protein)  || 0),
        fiber:    acc.fiber    + (Number(row.fiber)     || 0),
        portion:  acc.portion  + (Number(row.portion)  || 0),
      }), { calories: 0, carb: 0, fat: 0, protein: 0, fiber: 0, portion: 0 });
      const col = sortCol === 'desc1' ? 'desc2' : sortCol;
      const sortedRows = [...rows].sort((a, b) => {
        const aRaw = a[col as keyof NutrientRow]; const bRaw = b[col as keyof NutrientRow];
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
      const aVal = a.subtotal[sortCol as keyof NutrientTotals];
      const bVal = b.subtotal[sortCol as keyof NutrientTotals];
      return sortDir === 'asc' ? aVal - bVal : bVal - aVal;
    });
    return groups;
  }, [totals, sortCol, sortDir]);

  // Summed totals across all data rows (excluding any avg rows)
  const grandTotal = useMemo(() => {
    const dataRows = totals.filter(row => !String(row.desc1).toLowerCase().includes('avg'));
    return dataRows.reduce<NutrientTotals>((acc, row) => ({
      calories: acc.calories + (Number(row.calories) || 0),
      carb:     acc.carb     + (Number(row.carb)     || 0),
      fat:      acc.fat      + (Number(row.fat)      || 0),
      protein:  acc.protein  + (Number(row.protein)  || 0),
      fiber:    acc.fiber    + (Number(row.fiber)     || 0),
      portion:  acc.portion  + (Number(row.portion)  || 0),
    }), { calories: 0, carb: 0, fat: 0, protein: 0, fiber: 0, portion: 0 });
  }, [totals]);

  const handleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortCol(col);
      setSortDir('desc');
    }
  };

  return (
    <NutrientTotalsByDateRangePanel
      startDate={startDate}
      effectiveEndDate={effectiveEndDate}
      startDateObj={startDateObj}
      endDateObj={endDateObj}
      onStartDateChange={date => setStartDate(date ? date.toISOString().slice(0, 10) : '')}
      onEndDateChange={date => setEndDate(date ? date.toISOString().slice(0, 10) : '')}
      loading={loading}
      errorMessage={errorMessage}
      hasData={totals.length > 0}
      groupedTotals={groupedTotals}
      grandTotal={grandTotal}
      sortCol={sortCol}
      sortDir={sortDir}
      onSort={handleSort}
      expandedGroups={expandedGroups}
      onToggleGroup={toggleGroup}
    />
  );
}
