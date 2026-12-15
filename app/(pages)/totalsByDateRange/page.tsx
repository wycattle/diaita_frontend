"use client";
// app/(pages)/totalsByDateRange/page.tsx
// Container: state, data-fetching and derived data. Rendering lives in
// components/panels/TotalsByDateRangePanel.tsx.


import React, { useState, useEffect, useMemo } from 'react';
import useSWR from 'swr';
import axios from 'axios';
import { getApiUrl } from '../../../utils/getApiUrl';
import { fetcher, defaultSwrOptions } from '../../../utils/swrHelper';
import TotalsByDateRangePanel, {
  DailyTotalRow,
  NutritionDetails,
} from '../../../components/panels/TotalsByDateRangePanel';

// Format a Date as a local yyyy-MM-dd string ('' when cleared).
const toDateString = (date: Date | null) => {
  if (!date) return '';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function TotalsByDateRange() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const effectiveEndDate = useMemo(() => {
    if (endDate) return endDate;
    return toDateString(new Date());
  }, [endDate]);

  const apiUrl = getApiUrl();
  const shouldFetch = !!startDate;
  const fetchKey = shouldFetch ? `${apiUrl}/api/meal_related/meal_totals_by_date?start=${startDate}&end=${effectiveEndDate}` : null;

  const { data, error, isValidating } = useSWR(fetchKey, fetcher, defaultSwrOptions);

  const totals: DailyTotalRow[] = data?.totals || [];
  const loading = isValidating;
  const errorMessage = error ? 'Error fetching totals' : '';

  // Fetch nutrient breakdown (lipids/vitamins) via nutrient_totals_by_food + nutrition_details
  const foodsFetchKey = shouldFetch
    ? `${apiUrl}/api/meal_related/nutrient_totals_by_food?start=${startDate}&end=${effectiveEndDate}`
    : null;
  const { data: foodsData } = useSWR(foodsFetchKey, fetcher, defaultSwrOptions);
  const [nutritionDetails, setNutritionDetails] = useState<NutritionDetails | null>(null);
  const [nutritionDetailsLoading, setNutritionDetailsLoading] = useState(false);

  useEffect(() => {
    const foods: any[] = foodsData?.totals || [];
    if (foods.length === 0) { setNutritionDetails(null); return; }
    setNutritionDetailsLoading(true);
    axios.post('/api/recipe_related/nutrition_details', {
      details: foods.map((f: any) => ({ food_code: f.food_code ?? null, desc1: f.desc1, desc2: f.desc2, portion: f.portion })),
    })
      .then(res => setNutritionDetails(res.data))
      .catch(() => setNutritionDetails(null))
      .finally(() => setNutritionDetailsLoading(false));
  }, [foodsData]);

  const startDateObj = startDate ? new Date(startDate) : null;
  const endDateObj = endDate ? new Date(endDate) : new Date();

  // Split the trailing "Average" row from the per-day rows
  const dayRows = totals.filter(row => row.date !== 'Average');
  const lastRow = totals[totals.length - 1];
  const averageRow = lastRow && lastRow.date === 'Average' ? lastRow : null;

  // Inputs for turning per-100g nutrient values into per-day averages
  const foods: any[] = foodsData?.totals || [];
  const totalPortion = foods.reduce((sum: number, f: any) => sum + (Number(f.portion) || 0), 0);
  const numDays = startDateObj
    ? Math.max(1, Math.round((endDateObj.getTime() - startDateObj.getTime()) / 86400000) + 1)
    : 1;

  return (
    <TotalsByDateRangePanel
      startDateObj={startDateObj}
      endDateObj={endDateObj}
      onStartDateChange={date => setStartDate(toDateString(date))}
      onEndDateChange={date => setEndDate(toDateString(date))}
      loading={loading}
      errorMessage={errorMessage}
      dayRows={dayRows}
      averageRow={averageRow}
      hasTotals={totals.length > 0}
      nutritionDetails={nutritionDetails}
      nutritionDetailsLoading={nutritionDetailsLoading}
      totalPortion={totalPortion}
      numDays={numDays}
    />
  );
}
