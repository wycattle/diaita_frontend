"use client";
/**
 * app/(pages)/dayplanner/page.tsx
 * One Day Diet Planner container – holds state, data-fetching and handlers;
 * rendering lives in components/panels/DayPlanner.tsx.
 * Combines:
 *   - food picker UX from pages/meal/index.tsx
 *   - inline-editable table from pages/recipe/index.tsx
 *   - grouped food-group breakdown from pages/combinedTotalsByDateRange/index.tsx
 */
import React, { useState, useEffect, useMemo } from 'react';
import * as R from 'ramda';
import useSWR from 'swr';
import axios from 'axios';

import {
  IOption,
  IMealDetail,
  IDayPlanDetail,
  IDayPlan,
} from '../../../types_interfaces/interfaces';
import { fetcher, defaultSwrOptions } from '../../../utils/swrHelper';
import { calculateTotals, calculatePer100g } from '../../../utils/methods';
import DayPlannerPanel from '../../../components/panels/DayPlanner';

export default function DayPlanner() {
  // ── Plan list (SWR) ─────────────────────────────────────────────────────
  const {
    data: planList = [],
    isLoading: plansLoading,
    mutate: mutatePlans,
  } = useSWR<{ name: string; notes?: string }[]>('/api/day_planner/day_planner', fetcher, defaultSwrOptions);

  const planOptions: IOption[] = planList.map(p => ({ label: p.name, value: p.name }));

  // ── Plan meta state ────────────────────────────────────────────────────
  const [selectedPlanOption, setSelectedPlanOption] = useState<IOption | null>(null);
  const [planName, setPlanName] = useState('');
  const [planNotes, setPlanNotes] = useState('');
  const [isLoadingPlan, setIsLoadingPlan] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState('');

  // ── Plan rows ──────────────────────────────────────────────────────────
  // editRows: the displayed / edited rows
  // baseRows: per-portion-1 values used to recalculate nutrients when portion changes
  const [editRows, setEditRows] = useState<IDayPlanDetail[]>([]);
  const [baseRows, setBaseRows] = useState<IDayPlanDetail[]>([]);
  // checkedRows: which rows are included in totals (all by default)
  const [checkedRows, setCheckedRows] = useState<Set<number>>(new Set());

  // ── Totals (from checked rows only) ───────────────────────────────────
  const totals = useMemo(() => {
    const active = editRows.filter((_, i) => checkedRows.has(i));
    return calculateTotals(active);
  }, [editRows, checkedRows]);

  const per100g = useMemo(() => calculatePer100g(totals), [totals]);

  // ── Breakdown by food group (desc1) ───────────────────────────────────
  const groupedByDesc1 = useMemo(() => {
    const active = editRows.filter((_, i) => checkedRows.has(i));
    const map: Record<string, IDayPlanDetail[]> = {};
    active.forEach(row => {
      const key = row.desc1 || '(unknown)';
      if (!map[key]) map[key] = [];
      map[key].push(row);
    });
    return Object.entries(map).map(([desc1, rows]) => ({
      desc1,
      rows,
      sub: calculateTotals(rows),
    }));
  }, [editRows, checkedRows]);

  const [nutritionDetails, setNutritionDetails] = useState<{ per100g: Record<string, number>; lipidCols: string[]; vitaminCols: string[] } | null>(null);
  const [nutritionDetailsLoading, setNutritionDetailsLoading] = useState(false);

  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());
  const toggleGroup = (key: string) =>
    setExpandedGroups(prev => {
      const s = new Set(prev);
      s.has(key) ? s.delete(key) : s.add(key);
      return s;
    });

  // Auto-fetch nutrition details when editRows change
  useEffect(() => {
    const active = editRows.filter((_, i) => checkedRows.has(i));
    if (active.length === 0) { setNutritionDetails(null); return; }
    setNutritionDetailsLoading(true);
    axios.post('/api/recipe_related/nutrition_details', {
      details: active.map(r => ({ desc1: r.desc1, desc2: r.desc2, portion: r.portion })),
    })
      .then(res => setNutritionDetails(res.data))
      .catch(() => setNutritionDetails(null))
      .finally(() => setNutritionDetailsLoading(false));
  }, [editRows, checkedRows]);

  // ── Food picker state ──────────────────────────────────────────────────
  const focusPortionRef = React.useRef<HTMLInputElement>(null);
  const { data: nutritionData = [] } = useSWR('/api/nutrition', fetcher, defaultSwrOptions);
  const [dropdownOptions, setDropdownOptions] = useState<IOption[]>([]);
  const [dropdownSelectedValue, setDropdownSelectedValue] = useState<IOption | null>(null);
  const [dropdownCheckedRows, setDropdownCheckedRows] = useState<Set<number>>(new Set());
  const [selectedPickerRow, setSelectedPickerRow] = useState<IMealDetail | null>(null);
  const [portionSize, setPortionSize] = useState<number>(0);
  const [isBlinking, setIsBlinking] = useState(false);

  // ── Search state ───────────────────────────────────────────────────────
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<IMealDetail[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchCheckedIdx, setSearchCheckedIdx] = useState<number | null>(null);

  // Build food-group dropdown options when nutritionData loads
  useEffect(() => {
    const uniqueValues = R.uniq(R.map((item: IMealDetail) => item.desc1, nutritionData));
    const opts: IOption[] = R.map((v: string) => ({ label: v, value: v }), uniqueValues);
    setDropdownOptions(prev => {
      const prevStr = prev.map(o => o.label).join(',');
      const newStr = opts.map(o => o.label).join(',');
      return prevStr === newStr ? prev : opts;
    });
  }, [nutritionData]);

  // Trigger blink on portion label when a food item is checked
  useEffect(() => {
    if (dropdownCheckedRows.size > 0 || searchCheckedIdx !== null) setIsBlinking(true);
    else setIsBlinking(false);
  }, [dropdownCheckedRows, searchCheckedIdx]);

  const handleSearch = async () => {
    if (!searchTerm.trim()) return;
    setIsSearching(true);
    try {
      const res = await axios.get(
        `/api/nutrition_search?search_word=${encodeURIComponent(searchTerm)}`
      );
      setSearchResults(res.data);
      setSearchCheckedIdx(null);
    } catch {
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  };

  // Apply portion and add selected food item to plan
  const handleApplyPortion = () => {
    if (!selectedPickerRow || portionSize <= 0) return;
    const row = selectedPickerRow;
    const scaled: IDayPlanDetail = {
      ...row,
      portion: portionSize,
      calories: (row.calories || 0) * portionSize,
      carb:     (row.carb     || 0) * portionSize,
      fat:      (row.fat      || 0) * portionSize,
      protein:  (row.protein  || 0) * portionSize,
      fiber:    (row.fiber    || 0) * portionSize,
      time_of_day: '',
    };
    // base stores per-portion-1 values (the raw nutritionData row is already per-1-portion)
    const base: IDayPlanDetail = { ...row, time_of_day: '' };
    const newIdx = editRows.length;
    setEditRows(prev => [...prev, scaled]);
    setBaseRows(prev => [...prev, base]);
    setCheckedRows(prev => { const s = new Set(prev); s.add(newIdx); return s; });
    // Reset picker
    setDropdownCheckedRows(new Set());
    setSearchCheckedIdx(null);
    setSelectedPickerRow(null);
    setIsBlinking(false);
    setPortionSize(0);
    setTimeout(() => focusPortionRef.current?.focus(), 0);
  };

  // ── Plan table handlers ────────────────────────────────────────────────

  const handleCheckbox = (idx: number) =>
    setCheckedRows(prev => {
      const s = new Set(prev);
      s.has(idx) ? s.delete(idx) : s.add(idx);
      return s;
    });

  const handleDeleteRow = (idx: number) => {
    setEditRows(prev => prev.filter((_, i) => i !== idx));
    setBaseRows(prev => prev.filter((_, i) => i !== idx));
    setCheckedRows(prev => {
      const s = new Set<number>();
      prev.forEach(i => {
        if (i < idx) s.add(i);
        else if (i > idx) s.add(i - 1);
      });
      return s;
    });
  };

  const handlePortionChange = (idx: number, value: string) => {
    const portion = parseFloat(value);
    const base = baseRows[idx];
    if (!base) return;
    const p = isNaN(portion) ? 0 : portion;
    setEditRows(prev =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              portion: p,
              calories: (base.calories || 0) * p,
              carb:     (base.carb     || 0) * p,
              fat:      (base.fat      || 0) * p,
              protein:  (base.protein  || 0) * p,
              fiber:    (base.fiber    || 0) * p,
            }
          : row
      )
    );
  };

  const handleCellChange = (idx: number, field: keyof IDayPlanDetail, value: string) => {
    if (['note', 'desc1', 'desc2', 'time_of_day'].includes(field as string)) {
      setEditRows(prev => prev.map((row, i) => i === idx ? { ...row, [field]: value } : row));
    } else {
      const numVal = parseFloat(value);
      setEditRows(prev =>
        prev.map((row, i) =>
          i === idx ? { ...row, [field]: isNaN(numVal) ? undefined : numVal } : row
        )
      );
    }
  };

  const handleAddBlankRow = () => {
    const blank: IDayPlanDetail = {
      desc1: '', desc2: '', portion: 0,
      calories: 0, carb: 0, fat: 0, protein: 0, fiber: 0,
      GI: 0, note: '', time_of_day: '',
    };
    const newIdx = editRows.length;
    setEditRows(prev => [...prev, blank]);
    setBaseRows(prev => [...prev, blank]);
    setCheckedRows(prev => { const s = new Set(prev); s.add(newIdx); return s; });
  };

  // ── Load plan from DB ──────────────────────────────────────────────────
  const handleLoadPlan = async (name: string) => {
    setIsLoadingPlan(true);
    try {
      const res = await axios.get(
        `/api/day_planner/day_planner?name=${encodeURIComponent(name)}`
      );
      const plan: IDayPlan = res.data;
      const details: IDayPlanDetail[] = (plan.details || []).map(row => ({
        ...row,
        time_of_day: row.time_of_day || '',
      }));
      setEditRows(details);
      // Derive per-portion-1 base values from stored totals
      setBaseRows(
        details.map(row => ({
          ...row,
          calories: (row.calories || 0) / (row.portion || 1),
          carb:     (row.carb     || 0) / (row.portion || 1),
          fat:      (row.fat      || 0) / (row.portion || 1),
          protein:  (row.protein  || 0) / (row.portion || 1),
          fiber:    (row.fiber    || 0) / (row.portion || 1),
        }))
      );
      setCheckedRows(new Set(details.map((_, i) => i)));
      setPlanName(plan.name);
      setPlanNotes(plan.notes || '');
    } catch {
      setMessage('Could not load plan.');
      setTimeout(() => setMessage(''), 2500);
    } finally {
      setIsLoadingPlan(false);
    }
  };

  const handleClearPlan = () => {
    setEditRows([]);
    setBaseRows([]);
    setCheckedRows(new Set());
    setPlanNotes('');
    setSelectedPlanOption(null);
    setPlanName('');
  };

  // ── Save plan ──────────────────────────────────────────────────────────
  const handleSave = async () => {
    if (!planName.trim()) {
      setMessage('Enter a plan name first.');
      setTimeout(() => setMessage(''), 2500);
      return;
    }
    setIsSaving(true);
    try {
      const plan: IDayPlan = {
        name: planName.trim(),
        details: editRows,
        notes: planNotes || undefined,
      };
      await axios.post('/api/day_planner/day_planner', plan);
      setMessage('Plan saved!');
      mutatePlans();
      setTimeout(() => setMessage(''), 2500);
    } catch {
      setMessage('Error saving plan.');
      setTimeout(() => setMessage(''), 2500);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeletePlan = async () => {
    if (!planName.trim()) return;
    if (!window.confirm(`Delete plan "${planName}"?`)) return;
    try {
      await axios.delete(
        `/api/day_planner/day_planner?name=${encodeURIComponent(planName)}`
      );
      setMessage('Plan deleted.');
      handleClearPlan();
      mutatePlans();
      setTimeout(() => setMessage(''), 2500);
    } catch {
      setMessage('Error deleting plan.');
      setTimeout(() => setMessage(''), 2500);
    }
  };

  // ── Panel-facing wrappers ──────────────────────────────────────────────
  const handleSelectPlan = (opt: IOption | null) => {
    setSelectedPlanOption(opt);
    if (opt) handleLoadPlan(opt.value);
  };

  const handleDropdownChange = (opt: IOption | null) => {
    setDropdownSelectedValue(opt);
    setDropdownCheckedRows(new Set());
  };

  const handleDropdownCheckbox = (index: number, item: IMealDetail) => {
    setSelectedPickerRow(item);
    setSearchCheckedIdx(null);
    const next = new Set<number>();
    if (!dropdownCheckedRows.has(index)) next.add(index);
    setDropdownCheckedRows(next);
    setTimeout(() => focusPortionRef.current?.focus(), 0);
  };

  const handleSearchCheckbox = (idx: number, item: IMealDetail) => {
    const picking = searchCheckedIdx !== idx;
    setSelectedPickerRow(picking ? item : null);
    setDropdownCheckedRows(new Set());
    setSearchCheckedIdx(picking ? idx : null);
    if (picking) setTimeout(() => focusPortionRef.current?.focus(), 0);
  };

  return (
    <DayPlannerPanel
      planOptions={planOptions}
      plansLoading={plansLoading}
      selectedPlanOption={selectedPlanOption}
      onSelectPlan={handleSelectPlan}
      isLoadingPlan={isLoadingPlan}
      planName={planName}
      onPlanNameChange={setPlanName}
      planNotes={planNotes}
      onPlanNotesChange={setPlanNotes}
      onClearPlan={handleClearPlan}

      dropdownOptions={dropdownOptions}
      dropdownSelectedValue={dropdownSelectedValue}
      onDropdownChange={handleDropdownChange}
      nutritionData={nutritionData as IMealDetail[]}
      dropdownCheckedRows={dropdownCheckedRows}
      onDropdownCheckboxChange={handleDropdownCheckbox}

      searchTerm={searchTerm}
      onSearchTermChange={setSearchTerm}
      onSearch={handleSearch}
      isSearching={isSearching}
      searchResults={searchResults}
      searchCheckedIdx={searchCheckedIdx}
      onSearchCheckboxChange={handleSearchCheckbox}

      portionSize={portionSize}
      onPortionSizeChange={setPortionSize}
      isBlinking={isBlinking}
      focusPortionInputRef={focusPortionRef}
      onApplyPortion={handleApplyPortion}
      selectedPickerRow={selectedPickerRow}

      editRows={editRows}
      checkedRows={checkedRows}
      onToggleChecked={handleCheckbox}
      onDeleteRow={handleDeleteRow}
      onRowPortionChange={handlePortionChange}
      onCellChange={handleCellChange}
      onAddBlankRow={handleAddBlankRow}
      totals={totals}

      groupedByDesc1={groupedByDesc1}
      expandedGroups={expandedGroups}
      onToggleGroup={toggleGroup}
      per100g={per100g}
      nutritionDetails={nutritionDetails}
      nutritionDetailsLoading={nutritionDetailsLoading}

      isSaving={isSaving}
      onSave={handleSave}
      onDeletePlan={handleDeletePlan}
      message={message}
    />
  );
}
