"use client";
/**
 * app/(pages)/meal/page.tsx
 * Meal creation and management page - logic container.
 * Renders the MealPanel presentational component.
 */
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import useSWR, { mutate } from 'swr';

import { IOption, IRecipex, IMealDetail, IMealx } from '../../../types_interfaces/interfaces';
import { fetcher, defaultSwrOptions } from '../../../utils/swrHelper';
import { FOODS_KEY, FOOD_GROUPS_ALIAS_KEY, foodSearchUrl, foodAliasOf, useFoodGroupOptions, useRecipeCategoryOptions, toRecipeName, nutritionSwrOptions } from '../../../utils/nutritionApi';
import MealPanel from '../../../components/panels/MealPanel';

const Meal = () => {
  const focusPortionInputRef = React.useRef<HTMLInputElement>(null);

  const [dropdownSelectedValue, setDropdownSelectedValue] = useState<IOption | null>(null);
  const [selectedRow, setSelectedRow] = useState<IMealDetail | null>(null);
  const [selectedRows, setSelectedRows] = useState<IMealDetail[]>([]);
  const [portionSize, setPortionSize] = useState<number>(0);
  const [dropdownCheckedRows, setDropdownCheckedRows] = useState<Set<number>>(new Set());
  const [isBlinking, setIsBlinking] = useState(false);
  const [namex, setName] = useState<string>('');
  const [message, setMessage] = useState<string>('');
  const [totals, setTotals] = useState({
    portionTot: 0,
    caloriesTot: 0,
    carbTot: 0,
    fatTot: 0,
    proteinTot: 0,
    fiberTot: 0,
  });

  const categoryOptions = useRecipeCategoryOptions(); // food groups from Neon
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [searchResults, setSearchResults] = useState<IMealDetail[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  const [showNameInput, setShowNameInput] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showConfirmSaveButton, setShowConfirmSaveButton] = useState(false);
  const [isSavingMeal, setIsSavingMeal] = useState(false);
  const [meal_recipeDate, setMeal_recipeDate] = useState<Date | null>(null);

  const handleSearch = async () => {
    if (!searchTerm.trim()) return;
    setIsSearching(true);
    try {
      const res = await axios.get(foodSearchUrl(searchTerm));
      setSearchResults(res.data);
    } catch (err) {
      setSearchResults([]);
      const detail = axios.isAxiosError(err)
        ? `${err.response?.status ?? ''} ${err.response?.data?.error ?? err.message}`.trim()
        : 'unknown error';
      console.error('food search failed:', err);
      setMessage(`Search failed: ${detail}`);
      setTimeout(() => setMessage(''), 5000);
    } finally {
      setIsSearching(false);
    }
  };

  // Foods come from the CNF tables (+ the user's recipes); dropdown names from cnf_food_group.
  const { data: nutritionData = [], error: nutritionError } = useSWR<IMealDetail[]>(
    FOODS_KEY,
    fetcher,
    nutritionSwrOptions
  );
  const dropdownOptions = useFoodGroupOptions(true); // groups merged by alias

  useEffect(() => {
    if (dropdownSelectedValue) {
      const groupRows = nutritionData.filter((item: IMealDetail) => foodAliasOf(item) === dropdownSelectedValue.value);
      const selectedRow = groupRows[0];
      setSelectedRow(selectedRow || null);
    }
  }, [dropdownSelectedValue, nutritionData]);

  useEffect(() => {
    if (selectedRows.length > 0) {
      handleCreateTotals({ details: selectedRows });
    }
  }, [selectedRows]);

  useEffect(() => {
    if (dropdownCheckedRows.size > 0) {
      setIsBlinking(true);
    }
  }, [dropdownCheckedRows]);

  const handleRowSelect = (row: IMealDetail) => {
    setSelectedRow(row);
  };

  const handleApplyPortion = () => {
    if (selectedRow) {
      const updatedRow = {
        ...selectedRow,
        portion: portionSize,
        calories: (selectedRow.calories || 0) * portionSize,
        carb: (selectedRow.carb || 0) * portionSize,
        fat: (selectedRow.fat || 0) * portionSize,
        protein: (selectedRow.protein || 0) * portionSize,
        fiber: (selectedRow.fiber || 0) * portionSize,
        water: (selectedRow.water || 0) * portionSize,
      };
      setSelectedRow(updatedRow);
      setSelectedRows(prevRows => [...prevRows, updatedRow]);
      setDropdownCheckedRows(new Set());
      setIsBlinking(false);
      setPortionSize(0);
      setSearchResults([]);
      setSearchTerm('');
      setTimeout(() => {
        if (focusPortionInputRef.current) {
          focusPortionInputRef.current.focus();
        }
      }, 0);
    }
  };

  const handleCreateTotals = (mealData: { details: IMealDetail[] }) => {
    const newTotals = mealData.details.reduce((acc, curr) => ({
      portionTot: acc.portionTot + (curr.portion ?? 0),
      caloriesTot: acc.caloriesTot + (curr.calories ?? 0),
      carbTot: acc.carbTot + (curr.carb ?? 0),
      fatTot: acc.fatTot + (curr.fat ?? 0),
      proteinTot: acc.proteinTot + (curr.protein ?? 0),
      fiberTot: acc.fiberTot + (curr.fiber ?? 0),
    }), {
      portionTot: 0,
      caloriesTot: 0,
      carbTot: 0,
      fatTot: 0,
      proteinTot: 0,
      fiberTot: 0,
    });
    setTotals(newTotals);
  };

  const nonProteinCalories = (totalsObj: { carbTot: number; fatTot: number; proteinTot: number }) => {
    const carbCalories = (totalsObj.carbTot ?? 0) * 4.5;
    const fatCalories = (totalsObj.fatTot ?? 0) * 9.5;
    const proteinCalories = (totalsObj.proteinTot ?? 0) * 0;
    const grandTotal = carbCalories + fatCalories;
    return { carbCalories, fatCalories, proteinCalories, grandTotal };
  };

  const nutrientCalories = nonProteinCalories(totals);

  const handleCheckboxChange = (index: number) => {
    setSelectedRows(prevRows => prevRows.filter((_, rowIndex) => rowIndex !== index));
  };

  const handleSaveAsMeal = () => {
    setShowNameInput(false);
    if (!showDatePicker) {
      setShowDatePicker(true);
      setShowConfirmSaveButton(false);
      return;
    }
  };

  useEffect(() => {
    if (showDatePicker && meal_recipeDate) {
      setShowConfirmSaveButton(true);
    } else {
      setShowConfirmSaveButton(false);
    }
  }, [showDatePicker, meal_recipeDate]);

  const handleConfirmSaveMeal = () => {
    if (!meal_recipeDate) {
      setMessage('Please pick a date for the meal.');
      return;
    }
    setIsSavingMeal(true);
    const mealDetails: IMealDetail[] = (selectedRows ?? []).map(row => ({
      food_code: row.food_code ?? null,
      desc1: row.desc1,
      desc2: row.desc2,
      portion: row.portion,
      calories: row.calories,
      carb: row.carb,
      fat: row.fat,
      protein: row.protein,
      fiber: row.fiber,
      water: row.water,
      GI: row.GI,
      note: row.note,
    }));
    const localDate = [
      meal_recipeDate.getFullYear(),
      String(meal_recipeDate.getMonth() + 1).padStart(2, '0'),
      String(meal_recipeDate.getDate()).padStart(2, '0'),
    ].join('-');
    const mealx: IMealx = {
      date: localDate,
      timestamp: meal_recipeDate.toISOString(),
      details: mealDetails,
    };
    axios.post('/api/meal_related/meals', mealx)
      .then(response => {
        if (response.data?.totals) {
          setTotals(response.data.totals);
        }
        setMessage('Meal created successfully');
        setShowDatePicker(false);
        setMeal_recipeDate(null);
        setSelectedRows([]);
        setDropdownSelectedValue(null);
        setTotals({
          portionTot: 0,
          caloriesTot: 0,
          carbTot: 0,
          fatTot: 0,
          proteinTot: 0,
          fiberTot: 0,
        });
        setTimeout(() => setMessage(''), 1500);
      })
      .catch(error => {
        if (axios.isAxiosError(error)) {
          setMessage(error.message);
        } else {
          setMessage('An error occurred');
        }
      })
      .finally(() => {
        setIsSavingMeal(false);
        setShowConfirmSaveButton(false);
      });
  };

  const handleSaveAsRecipe = () => {
    if (!showNameInput) {
      setShowNameInput(true);
      return;
    }
    if (!namex.trim()) {
      setMessage('Enter a name for the recipe.');
      return;
    }
    if (!selectedCategory) {
      setMessage('Please select a category for the recipe.');
      return;
    }
    const recipeDetails: IMealDetail[] = (selectedRows ?? []).map(row => ({
      food_code: row.food_code ?? null,
      desc1: row.desc1,
      desc2: row.desc2,
      portion: row.portion,
      calories: row.calories,
      carb: row.carb,
      fat: row.fat,
      protein: row.protein,
      fiber: row.fiber,
      water: row.water,
      GI: row.GI,
      note: row.note,
    }));
    const newRecipe: IRecipex = {
      name: toRecipeName(namex),
      details: recipeDetails,
      category: selectedCategory,
    };
    axios.post('/api/recipe_related/recipes', newRecipe)
      .then(() => {
        setMessage('Recipe saved!');
        setSelectedRows([]);
        setShowNameInput(false);
        setShowDatePicker(false);
        setName('');
        setSelectedCategory('');
        setMeal_recipeDate(null);
        mutate(FOODS_KEY);
        mutate(FOOD_GROUPS_ALIAS_KEY);
      })
      .catch(error => {
        if (axios.isAxiosError(error)) {
          setMessage(error.message);
        } else {
          setMessage('An error occurred');
        }
      });
  };

  const handleDropdownCheckboxChange = (index: number, item: IMealDetail) => {
    handleRowSelect(item);
    const newChecked = new Set(dropdownCheckedRows);
    if (newChecked.has(index)) {
      newChecked.delete(index);
    } else {
      newChecked.add(index);
      setTimeout(() => {
        if (focusPortionInputRef.current) {
          focusPortionInputRef.current.focus();
        }
      }, 0);
    }
    setDropdownCheckedRows(newChecked);
  };

  const handleSelectSearchResult = (item: IMealDetail) => {
    setSelectedRow(item);
    setDropdownCheckedRows(new Set());
    setIsBlinking(true);
    setTimeout(() => focusPortionInputRef.current?.focus(), 0);
  };

  const handleRefresh = () => {
    mutate(FOODS_KEY, undefined, { revalidate: true });
    mutate(FOOD_GROUPS_ALIAS_KEY, undefined, { revalidate: true });
  };

  const safeNutrientCalories = nutrientCalories ?? { carbCalories: 0, fatCalories: 0, proteinCalories: 0, grandTotal: 0 };
  const safeSearchResults = searchResults ?? [];
  const safeSelectedRows = selectedRows ?? [];
  const safeCategoryOptions = categoryOptions ?? [];

  return (
    <MealPanel
      dropdownOptions={dropdownOptions}
      dropdownSelectedValue={dropdownSelectedValue}
      onDropdownChange={setDropdownSelectedValue}
      nutritionData={nutritionData}
      dropdownCheckedRows={dropdownCheckedRows}
      onDropdownCheckboxChange={handleDropdownCheckboxChange}
      portionSize={portionSize}
      onPortionChange={setPortionSize}
      isBlinking={isBlinking}
      focusPortionInputRef={focusPortionInputRef}
      onApplyPortion={handleApplyPortion}
      searchTerm={searchTerm}
      onSearchChange={setSearchTerm}
      onSearch={handleSearch}
      onSelectSearchResult={handleSelectSearchResult}
      isSearching={isSearching}
      searchResults={safeSearchResults}
      selectedRows={safeSelectedRows}
      onRemoveRow={handleCheckboxChange}
      totals={totals}
      nutrientCalories={safeNutrientCalories}
      message={message}
      namex={namex}
      onNameChange={setName}
      categoryOptions={safeCategoryOptions}
      selectedCategory={selectedCategory}
      onCategoryChange={setSelectedCategory}
      showNameInput={showNameInput}
      showDatePicker={showDatePicker}
      showConfirmSaveButton={showConfirmSaveButton}
      isSavingMeal={isSavingMeal}
      meal_recipeDate={meal_recipeDate}
      onMealDateChange={setMeal_recipeDate}
      onSaveAsMeal={handleSaveAsMeal}
      onConfirmSaveMeal={handleConfirmSaveMeal}
      onSaveAsRecipe={handleSaveAsRecipe}
      onRefresh={handleRefresh}
    />
  );
};

export default Meal;