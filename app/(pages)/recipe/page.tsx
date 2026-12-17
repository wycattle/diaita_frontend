"use client";
/**
 * app/(pages)/recipe/page.tsx
 * Recipe page container – holds state, data-fetching and handlers;
 * rendering lives in components/panels/RecipePanel.tsx.
 */

import React, { useEffect, useRef, useState } from 'react';
import useSWR, { mutate } from 'swr';
import axios from 'axios';
import { IOption, IRecipex, IMealDetail } from '../../../types_interfaces/interfaces';
import { calculatePer100g } from '../../../utils/methods';
import { fetcher, defaultSwrOptions } from '../../../utils/swrHelper';
import { FOODS_KEY, FOOD_GROUPS_ALIAS_KEY, useFoodGroupOptions, nutritionSwrOptions } from '../../../utils/nutritionApi';
import RecipePanel, { NutritionDetails } from '../../../components/panels/RecipePanel';

function Recipes() {
  // --- Data fetching ---
  const [selectedValue, setSelectedValue] = useState<IOption | null>(null);
  const { data: recipes = [], isLoading } = useSWR<IRecipex[]>('/api/recipe_related/recipes', fetcher, defaultSwrOptions);

  const options: IOption[] = (recipes || []).map(recipe => ({ label: recipe.name, value: recipe.name }));
  const { data: notesData } = useSWR<{ markdown: string }>(
    selectedValue ? `/api/recipe_related/notes?name=${encodeURIComponent(selectedValue.value)}` : null,
    fetcher
  );
  const selectedRecipe = selectedValue ? recipes.find(r => r.name === selectedValue.value) || null : null;

  // --- Edit state ---
  const [editRows, setEditRows] = useState<IMealDetail[]>([]);  //data source of the table
  const [totals     , setTotals]      = useState({
    portionTot: 0,
    caloriesTot: 0,
    carbTot: 0,
    fatTot: 0,
    proteinTot: 0,
    fiberTot: 0,
  });
  const [recipeName, setRecipeName] = useState<string>('');
  const [message, setMessage] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [categories, setCategories] = useState<string[]>([]);
  const [recipeCategory, setRecipeCategory] = useState<string>('');
  const [nutritionDetails, setNutritionDetails] = useState<NutritionDetails | null>(null);
  const [nutritionDetailsLoading, setNutritionDetailsLoading] = useState(false);

  // --- Food lookup panel state (for Add Row) ---
  // Foods come from the CNF tables (+ the user's recipes); dropdown names from cnf_food_group.
  const { data: nutritionData = [] } = useSWR<IMealDetail[]>(FOODS_KEY, fetcher, nutritionSwrOptions);
  const [showFoodLookup, setShowFoodLookup] = useState(false);
  const foodGroupOptions = useFoodGroupOptions(true); // groups merged by alias
  const [selectedFoodGroup, setSelectedFoodGroup] = useState<IOption | null>(null);
  const [selectedFoodItem, setSelectedFoodItem] = useState<IMealDetail | null>(null);
  const [lookupPortion, setLookupPortion] = useState<number>(0);
  const portionInputRef = useRef<HTMLInputElement>(null);

  // Fetch categories for recipe-level category selector
  useEffect(() => {
    axios.get('/api/recipe_related/categories')
      .then(res => setCategories((res.data || []).map((c: { name: string }) => c.name)))
      .catch(() => setCategories([]));
  }, []);
  const [per100g, setPer100g] = useState({
    caloriesPer100g: 0,
    carbPer100g: 0,
    fatPer100g: 0,
    proteinPer100g: 0,
    fiberPer100g: 0,
  });

  // When recipe changes, reset editRows, checkedRows, recipeCategory, and recipeName
  useEffect(() => {
    if (selectedRecipe) {
      setEditRows(selectedRecipe.details.map(row => ({ ...row })));  //The spread { ...row } makes a shallow copy so edits don't mutate the original prop.
      setRecipeCategory(selectedRecipe.category ?? '');
      setRecipeName(selectedRecipe.name ?? '');
    } else {
      setEditRows([]);
      setRecipeCategory('');
      setRecipeName('');
    }
  }, [selectedRecipe]);

  // Saved recipes predate the water column: backfill missing water from the CNF food list
  // (per 100 g x portion), matching by food_code, else by name. Runs once per loaded recipe.
  const waterFilledFor = useRef<IRecipex | null>(null);
  useEffect(() => {
    if (!selectedRecipe || nutritionData.length === 0 || waterFilledFor.current === selectedRecipe) return;
    waterFilledFor.current = selectedRecipe;
    const byCode = new Map<number, IMealDetail>();
    const byName = new Map<string, IMealDetail>();
    for (const f of nutritionData) {
      if (f.food_code != null) byCode.set(f.food_code, f);
      const key = (f.desc2 ?? '').trim().toLowerCase();
      if (key && !byName.has(key)) byName.set(key, f);
    }
    setEditRows(prev => prev.map(row => {
      if (row.water != null) return row;
      const food = (row.food_code != null ? byCode.get(row.food_code) : undefined)
        ?? byName.get((row.desc2 ?? '').trim().toLowerCase());
      return food?.water != null ? { ...row, water: food.water * (row.portion ?? 0) } : row;
    }));
  }, [selectedRecipe, nutritionData]);

  // Auto-fetch nutrition details when editRows change
  useEffect(() => {
    if (editRows.length === 0) { setNutritionDetails(null); return; }
    setNutritionDetailsLoading(true);
    axios.post('/api/recipe_related/nutrition_details', {
      details: editRows.map(r => ({ food_code: r.food_code ?? null, desc1: r.desc1, desc2: r.desc2, portion: r.portion })),
    })
      .then(res => setNutritionDetails(res.data))
      .catch(() => setNutritionDetails(null))
      .finally(() => setNutritionDetailsLoading(false));
  }, [editRows]);

  // Recalculate totals when editRows change
  useEffect(() => {
    const newTotals = editRows.reduce((acc, curr) => ({
      portionTot:   acc.portionTot  + (curr.portion ?? 0),
      caloriesTot:  acc.caloriesTot + (curr.calories ?? 0),
      carbTot:      acc.carbTot     + (curr.carb ?? 0),
      fatTot:       acc.fatTot      + (curr.fat ?? 0),
      proteinTot:   acc.proteinTot  + (curr.protein ?? 0),
      fiberTot:     acc.fiberTot    + (curr.fiber ?? 0),
    }), {
      portionTot: 0,
      caloriesTot: 0,
      carbTot: 0,
      fatTot: 0,
      proteinTot: 0,
      fiberTot: 0,
    });
    setTotals(newTotals);
    setPer100g(calculatePer100g(newTotals));
  }, [editRows]);

  // --- Handlers ---
  const handleDeleteRow = (idx: number) => {
    setEditRows(prev => prev.filter((_, i) => i !== idx));
  };

  const handlePortionChange = (idx: number, value: string) => {
    const portion = parseFloat(value);
    setEditRows(prev => prev.map((row, i) =>
      i === idx
        ? {
            ...row,
            portion: isNaN(portion) ? 0 : portion,
            calories: (selectedRecipe?.details[idx].calories  || 0) /  (selectedRecipe?.details[idx].portion || 1) * (isNaN(portion) ? 0 : portion),
            carb:     (selectedRecipe?.details[idx].carb      || 0) /  (selectedRecipe?.details[idx].portion || 1) * (isNaN(portion) ? 0 : portion),
            fat:      (selectedRecipe?.details[idx].fat       || 0) /  (selectedRecipe?.details[idx].portion || 1) * (isNaN(portion) ? 0 : portion),
            protein:  (selectedRecipe?.details[idx].protein   || 0) /  (selectedRecipe?.details[idx].portion || 1) * (isNaN(portion) ? 0 : portion),
            fiber:    (selectedRecipe?.details[idx].fiber     || 0) /  (selectedRecipe?.details[idx].portion || 1) * (isNaN(portion) ? 0 : portion),
            // water may have been backfilled, so scale from the row's current value when possible
            water:    row.water != null && (row.portion ?? 0) > 0
              ? row.water / (row.portion as number) * (isNaN(portion) ? 0 : portion)
              : (selectedRecipe?.details[idx].water || 0) / (selectedRecipe?.details[idx].portion || 1) * (isNaN(portion) ? 0 : portion),
          }
        : row
    ));
  };

  const handleCellChange = (idx: number, field: keyof IMealDetail, value: string) => {
    if (field === 'note' || field === 'desc1' || field === 'desc2') {
      setEditRows(prev => prev.map((row, i) => i === idx ? { ...row, [field]: value } : row));
    } else {
      const numVal = parseFloat(value);
      setEditRows(prev => prev.map((row, i) =>
        i === idx ? { ...row, [field]: isNaN(numVal) ? undefined : numVal } : row
      ));
    }
  };

  const handleAddRow = () => {
    setShowFoodLookup(true);
    setSelectedFoodGroup(null);
    setSelectedFoodItem(null);
    setLookupPortion(0);
  };

  const handleFoodLookupSelect = (item: IMealDetail) => {
    setSelectedFoodItem(item);
    setLookupPortion(0);
    setTimeout(() => { if (portionInputRef.current) portionInputRef.current.focus(); }, 0);
  };

  const handleFoodLookupAdd = () => {
    if (!selectedFoodItem) return;
    const portion = lookupPortion || 0;
    const newRow: IMealDetail = {
      ...selectedFoodItem,
      portion,
      calories: (selectedFoodItem.calories || 0) * portion,
      carb:     (selectedFoodItem.carb     || 0) * portion,
      fat:      (selectedFoodItem.fat      || 0) * portion,
      protein:  (selectedFoodItem.protein  || 0) * portion,
      fiber:    (selectedFoodItem.fiber    || 0) * portion,
      water:    (selectedFoodItem.water    || 0) * portion,
    };
    setEditRows(prev => [...prev, newRow]);
    // Reset for another pick
    setSelectedFoodItem(null);
    setLookupPortion(0);
  };

  const handleFoodLookupClose = () => {
    setShowFoodLookup(false);
    setSelectedFoodGroup(null);
    setSelectedFoodItem(null);
    setLookupPortion(0);
  };

  const handleSave = async () => {
    if (!selectedRecipe) return;
    if (!recipeName.trim()) { setMessage('Recipe name cannot be empty.'); return; }
    setIsSaving(true);
    try {
      const updatedRecipe = {
        ...selectedRecipe,
        name: recipeName.trim(),
        category: recipeCategory,
        details: editRows,
      };
      await axios.post('/api/recipe_related/recipes', updatedRecipe);
      setMessage('Recipe saved!');
      // Recipes appear as foods (per 100 g), so refresh the food list and groups
      mutate(FOODS_KEY);
      mutate(FOOD_GROUPS_ALIAS_KEY);
    } catch (err) {
      setMessage('Error saving recipe.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFoodGroupChange = (option: IOption | null) => {
    setSelectedFoodGroup(option);
    setSelectedFoodItem(null);
    setLookupPortion(0);
  };

  return (
    <RecipePanel
      recipeOptions={options}
      recipesLoading={isLoading}
      selectedValue={selectedValue}
      onSelectRecipe={setSelectedValue}
      hasSelectedRecipe={!!selectedRecipe}
      notesMarkdown={notesData?.markdown ?? ''}

      categories={categories}
      recipeCategory={recipeCategory}
      onCategoryChange={setRecipeCategory}

      editRows={editRows}
      onCellChange={handleCellChange}
      onPortionChange={handlePortionChange}
      onDeleteRow={handleDeleteRow}

      showFoodLookup={showFoodLookup}
      onAddRow={handleAddRow}
      onFoodLookupClose={handleFoodLookupClose}
      foodGroupOptions={foodGroupOptions}
      selectedFoodGroup={selectedFoodGroup}
      onFoodGroupChange={handleFoodGroupChange}
      nutritionData={nutritionData}
      selectedFoodItem={selectedFoodItem}
      onFoodLookupSelect={handleFoodLookupSelect}
      lookupPortion={lookupPortion}
      onLookupPortionChange={setLookupPortion}
      portionInputRef={portionInputRef}
      onFoodLookupAdd={handleFoodLookupAdd}

      recipeName={recipeName}
      onRecipeNameChange={setRecipeName}
      onSave={handleSave}
      isSaving={isSaving}
      message={message}

      totals={totals}
      per100g={per100g}
      nutritionDetails={nutritionDetails}
      nutritionDetailsLoading={nutritionDetailsLoading}
    />
  );
}

export default Recipes;
