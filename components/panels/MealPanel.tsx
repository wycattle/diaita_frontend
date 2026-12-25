"use client";
/**
 * components/panels/MealPanel.tsx
 * Presentational component for the meal creation page.
 * Receives all state and handlers from the page unit.
 */
import React from 'react';
import Link from 'next/link';
import Select from 'react-dropdown-select';
import DatePicker from 'react-datepicker';
import 'react-datepicker/dist/react-datepicker.css';

import { IOption, IMealDetail } from '../../types_interfaces/interfaces';
import Spinner from '../../utils/Spinner';
import { foodAliasOf } from '../../utils/nutritionApi';
import styles from '@/styles/Meal_styles.module.scss';

interface Totals {
  portionTot: number;
  caloriesTot: number;
  carbTot: number;
  fatTot: number;
  proteinTot: number;
  fiberTot: number;
}

interface NutrientCalories {
  carbCalories: number;
  fatCalories: number;
  proteinCalories: number;
  grandTotal: number;
}

export interface MealPanelProps {
  dropdownOptions: IOption[];
  dropdownSelectedValue: IOption | null;
  onDropdownChange: (value: IOption | null) => void;

  nutritionData: IMealDetail[];
  dropdownCheckedRows: Set<number>;
  onDropdownCheckboxChange: (index: number, item: IMealDetail) => void;

  portionSize: number;
  onPortionChange: (value: number) => void;
  isBlinking: boolean;
  focusPortionInputRef: React.RefObject<HTMLInputElement | null>;
  onApplyPortion: () => void;

  searchTerm: string;
  onSearchChange: (value: string) => void;
  onSearch: () => void;
  onSelectSearchResult: (item: IMealDetail) => void;
  isSearching: boolean;
  searchResults: IMealDetail[];

  selectedRows: IMealDetail[];
  onRemoveRow: (index: number) => void;
  totals: Totals;
  nutrientCalories: NutrientCalories;

  message: string;

  namex: string;
  onNameChange: (value: string) => void;
  categoryOptions: IOption[];
  selectedCategory: string;
  onCategoryChange: (value: string) => void;

  showNameInput: boolean;
  showDatePicker: boolean;
  showConfirmSaveButton: boolean;
  isSavingMeal: boolean;
  meal_recipeDate: Date | null;
  onMealDateChange: (date: Date | null) => void;

  onSaveAsMeal: () => void;
  onConfirmSaveMeal: () => void;
  onSaveAsRecipe: () => void;
  onRefresh: () => void;
}

const MealPanel: React.FC<MealPanelProps> = ({
  dropdownOptions,
  dropdownSelectedValue,
  onDropdownChange,
  nutritionData,
  dropdownCheckedRows,
  onDropdownCheckboxChange,
  portionSize,
  onPortionChange,
  isBlinking,
  focusPortionInputRef,
  onApplyPortion,
  searchTerm,
  onSearchChange,
  onSearch,
  onSelectSearchResult,
  isSearching,
  searchResults,
  selectedRows,
  onRemoveRow,
  totals,
  nutrientCalories,
  message,
  namex,
  onNameChange,
  categoryOptions,
  selectedCategory,
  onCategoryChange,
  showNameInput,
  showDatePicker,
  showConfirmSaveButton,
  isSavingMeal,
  meal_recipeDate,
  onMealDateChange,
  onSaveAsMeal,
  onConfirmSaveMeal,
  onSaveAsRecipe,
  onRefresh,
}) => {
  const safeSearchResults = searchResults ?? [];
  const safeSelectedRows = selectedRows ?? [];
  const safeCategoryOptions = categoryOptions ?? [];

  return (
    <div className={styles['page-root']}>
      <div style={{ display: 'inline-block' }}>
        <Link href="/">
          <span className="globalButton">Back to Home Page</span>
        </Link>
      </div>
      <div style={{ display: 'inline-block', marginLeft: 24 }}>
        <button
          onClick={onRefresh}
          style={{
            background: '#32232c',
            color: '#c6a3dd',
            border: '2px solid #725e5e',
            borderRadius: '10px',
            padding: '6px 18px',
            fontSize: '16px',
            cursor: 'pointer',
          }}
        >
          Refresh Food Groups
        </button>
      </div>

      {/* Controls Row: food group dropdown and search box */}
      <div style={{ display: 'flex', alignItems: 'center', width: '100%', margin: '1.5em 0 0', boxSizing: 'border-box', padding: '0 2vw' }}>
        <div className={styles['select-food-group-container']} style={{ flex: '0 0 420px', minWidth: 320 }}>
          <label htmlFor="select-food-group-item">
            Select a food group
          </label>
          <div id="select-food-group-item">
            <Select
              options={dropdownOptions}
              onChange={(newValue) => {
                onDropdownChange(newValue[0] || null);
              }}
              placeholder='Click here . . .'
              values={dropdownSelectedValue ? [dropdownSelectedValue] : []}
              dropdownHeight="auto"
            />
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5em', marginLeft: '2vw', flex: 1 }}>
          <label htmlFor="nutrition-search-box" style={{ marginRight: 4 }}>
            food search (click !)
          </label>
          <input
            id="nutrition-search-box"
            type="text"
            placeholder="type & press Enter..."
            value={searchTerm || ''}
            onChange={e => onSearchChange(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') onSearch(); }}
            style={{ minWidth: 180 }}
          />
          {isSearching && <Spinner />}
          {!isSearching && searchTerm?.trim() && safeSearchResults.length === 0 && (
            <span style={{ color: '#ed5b5b', fontSize: '0.85em' }}>
              Item not found
            </span>
          )}
          {!isSearching && safeSearchResults.length > 0 && (
            <span style={{ color: '#07efc8', fontSize: '0.85em' }}>
              {safeSearchResults.length} result{safeSearchResults.length !== 1 ? 's' : ''}
            </span>
          )}
        </div>
      </div>

      {/* Search results table */}
      {safeSearchResults.length > 0 && (
        <div
          style={{
            width: '100%',
            margin: '2em 0',
            border: '2px solid #07efc8',
            borderRadius: 12,
            background: '#23272b',
            boxShadow: '0 2px 8px rgba(44,68,66,0.12)',
            overflowX: 'auto',
          }}
        >
          <table
            style={{
              fontSize: '0.95em',
              borderCollapse: 'collapse',
              width: '100%',
              tableLayout: 'fixed',
              minWidth: '100%',
            }}
          >
            <colgroup>
              <col style={{ width: '15%' }} />
              <col style={{ width: '85%' }} />
            </colgroup>
            <thead>
              <tr style={{ borderBottom: '2px solid #ed5b5b', color: '#52e87a' }}>
                <th style={{ padding: '0.3em 0.6em', textAlign: 'left' }}>Food (click a row to pick it, then enter a portion)</th>
                <th
                  style={{
                    padding: '0.3em 0.6em',
                    textAlign: 'left',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                >
                  Desc 2
                </th>
              </tr>
            </thead>
            <tbody>
              {safeSearchResults.map((item, idx) => (
                <tr
                  key={idx}
                  onClick={() => onSelectSearchResult(item)}
                  style={{ borderBottom: '1px solid #725e5e', cursor: 'pointer' }}
                >
                  <td style={{ padding: '0.3em 0.6em', textAlign: 'left' }}>{item.food_alias ?? item.desc1}</td>
                  <td
                    style={{
                      padding: '0.3em 0.6em',
                      textAlign: 'left',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {item.desc2}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Food group table */}
      {dropdownSelectedValue && (
        <div
          style={{
            width: '100%',
            margin: '2em 0',
            overflowX: 'auto',
          }}
        >
          <table
            id="meal_table"
            className={styles['table-style']}
            style={{
              fontSize: '0.95em',
              borderCollapse: 'collapse',
              width: '60%',
              tableLayout: 'fixed',
              minWidth: '60%',
            }}
          >
            <colgroup>
              <col style={{ width: '5%' }} />
              <col style={{ width: '25%' }} />
              <col style={{ width: '32%' }} />
              <col style={{ width: '5%' }} />
              <col style={{ width: '8%' }} />
              <col style={{ width: '5%' }} />
              <col style={{ width: '5%' }} />
              <col style={{ width: '5%' }} />
              <col style={{ width: '5%' }} />
              <col style={{ width: '5%' }} />
            </colgroup>
            <thead className={styles['table-style']}>
              <tr>
                <th style={{ textAlign: 'left' }}>Select</th>
                <th style={{ textAlign: 'left' }}>Desc 1</th>
                <th style={{ textAlign: 'left' }}>Desc 2</th>
                <th style={{ textAlign: 'right' }}>Portion</th>
                <th style={{ textAlign: 'right' }}>Calories</th>
                <th style={{ textAlign: 'right' }}>Carb</th>
                <th style={{ textAlign: 'right' }}>Fat</th>
                <th style={{ textAlign: 'right' }}>Protein</th>
                <th style={{ textAlign: 'right' }}>Fiber</th>
                <th style={{ textAlign: 'right' }}>Water</th>
              </tr>
            </thead>
            <tbody>
              {nutritionData
                .filter((item: IMealDetail) => foodAliasOf(item) === dropdownSelectedValue?.value)
                .sort((a: IMealDetail, b: IMealDetail) => (a.desc2 ?? '').localeCompare(b.desc2 ?? ''))
                .map((item: IMealDetail, index: number) => (
                  <tr key={index} style={{ height: '32px', background: index % 2 === 0 ? '#23272b' : '#1f2226' }}>
                    <td style={{ textAlign: 'center', border: '1px solid #000', background: 'inherit' }}>
                      <input
                        type="checkbox"
                        style={{ transform: "scale(2)" }}
                        checked={dropdownCheckedRows.has(index)}
                        onChange={() => onDropdownCheckboxChange(index, item)}
                      />
                    </td>
                    <td style={{ textAlign: 'left', border: '1px solid #000', background: 'inherit' }}>{item.desc1}</td>
                    <td style={{ textAlign: 'left', border: '1px solid #000', background: 'inherit' }}>{item.desc2}</td>
                    <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{item.portion}</td>
                    <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{item.calories != null ? Math.round(item.calories) : ''}</td>
                    <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{item.carb != null ? Math.round(item.carb) : ''}</td>
                    <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{item.fat != null ? Math.round(item.fat) : ''}</td>
                    <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{item.protein != null ? Math.round(item.protein) : ''}</td>
                    <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{item.fiber != null ? Math.round(item.fiber) : ''}</td>
                    <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{item.water != null ? Math.round(item.water) : ''}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Portion input */}
      <div className={styles['portion-container']} style={{ margin: '20px 0 20px 5vw' }}>
        <label
          htmlFor="portionSize"
          className={isBlinking ? styles['blink'] : ''}
        >
          enter a portion size number and click Enter (1=100g)
        </label>
        <input
          id="portionSize"
          ref={focusPortionInputRef}
          className={`${styles['portion-size-inputbox']} ${isBlinking ? styles['blink'] : ''}`}
          type="number"
          placeholder=""
          onFocus={(e) => { e.target.select(); }}
          value={portionSize === 0 ? '' : portionSize}
          onChange={(e) => onPortionChange(Number(e.target.value))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              onApplyPortion();
            }
          }}
        />
      </div>

      {/* Selected rows table */}
      <h2 className={styles.h2}>Selected Rows (check box to delete)</h2>
      <div
        style={{
          width: '100%',
            margin: '2em 0',
            overflowX: 'auto',
        }}
      >
        <table className={styles['table-style']} style={{ fontSize: '0.95em', 
          borderCollapse: 'collapse', 
          width: '60%', 
          tableLayout: 'fixed', 
          minWidth: '60%' }}>
          <colgroup>
            <col style={{ width: '5%' }} />
            <col style={{ width: '25%' }} />
            <col style={{ width: '32%' }} />
            <col style={{ width: '5%' }} />
            <col style={{ width: '8%' }} />
            <col style={{ width: '5%' }} />
            <col style={{ width: '5%' }} />
            <col style={{ width: '5%' }} />
            <col style={{ width: '5%' }} />
            <col style={{ width: '5%' }} />
          </colgroup>
          <thead className={styles['table-style']}>
            <tr>
              <th style={{ textAlign: 'left' }}>Remove</th>
              <th style={{ textAlign: 'left' }}>Desc 1</th>
              <th style={{ textAlign: 'left' }}>Desc 2</th>
              <th style={{ textAlign: 'right' }}>Portion</th>
              <th style={{ textAlign: 'right' }}>Calories</th>
              <th style={{ textAlign: 'right' }}>Carb</th>
              <th style={{ textAlign: 'right' }}>Fat</th>
              <th style={{ textAlign: 'right' }}>Protein</th>
              <th style={{ textAlign: 'right' }}>Fiber</th>
              <th style={{ textAlign: 'right' }}>Water</th>
            </tr>
          </thead>
          <tbody className={styles['table-style']}>
            {safeSelectedRows.map((item, index) => (
              <tr key={index} style={{ height: '32px', background: index % 2 === 0 ? '#23272b' : '#1f2226' }}>
                <td style={{ textAlign: 'center', border: '1px solid #000', background: 'inherit' }}>
                  <input
                    type="checkbox"
                    onChange={() => onRemoveRow(index)}
                  />
                </td>
                <td style={{ textAlign: 'left', border: '1px solid #000', background: 'inherit' }}>{item.desc1}</td>
                <td style={{ textAlign: 'left', border: '1px solid #000', background: 'inherit' }}>{item.desc2}</td>
                <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{item.portion}</td>
                <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{item.calories != null ? Math.round(item.calories) : ''}</td>
                <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{item.carb != null ? Math.round(item.carb) : ''}</td>
                <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{item.fat != null ? Math.round(item.fat) : ''}</td>
                <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{item.protein != null ? Math.round(item.protein) : ''}</td>
                <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{item.fiber != null ? Math.round(item.fiber) : ''}</td>
                <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{item.water != null ? Math.round(item.water) : ''}</td>
              </tr>
            ))}
            {/* Totals row */}
            <tr>
              <td style={{ border: '1px solid #000', background: 'inherit' }}>Totals</td>
              <td style={{ border: '1px solid #000', background: 'inherit' }}></td>
              <td style={{ border: '1px solid #000', background: 'inherit' }}></td>
              <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{totals?.portionTot}</td>
              <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{totals?.caloriesTot != null ? Math.round(totals.caloriesTot) : ''}</td>
              <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{totals?.carbTot != null ? Math.round(totals.carbTot) : ''}</td>
              <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{totals?.fatTot != null ? Math.round(totals.fatTot) : ''}</td>
              <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{totals?.proteinTot != null ? Math.round(totals.proteinTot) : ''}</td>
              <td style={{ textAlign: 'right', border: '1px solid #000', background: 'inherit' }}>{totals?.fiberTot != null ? Math.round(totals.fiberTot) : ''}</td>
              <td style={{ border: '1px solid #000', background: 'inherit' }}></td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Nutrient Calories */}
      <h2 className={styles.h2}>Non-protein nutrient calories</h2>
      <div className={styles['nutrient-calories-container']} style={{ marginTop: '1.5em', marginBottom: '1.5em' }}>
        <div style={{ display: 'flex', gap: '2em', alignItems: 'center' }}>
          <span style={{ fontWeight: 'bold' }}>Nutrient Calories</span>
          <span>total non_protein cals: {nutrientCalories.grandTotal.toFixed(1)}</span>
          <span>Carb: {nutrientCalories.carbCalories.toFixed(1)}</span>
          <span>Fat: {nutrientCalories.fatCalories.toFixed(1)}</span>
        </div>
      </div>

      {/* Save controls */}
      {safeSelectedRows.length > 0 && (
        <>
          {showNameInput && (
            <div className={styles['name-it-box']}>
              <label htmlFor="nameItBox">Give it a name:</label>
              <input
                id="nameItBox"
                className={styles['name-it-box-inputStyle']}
                type="text"
                value={namex}
                onChange={e => onNameChange(e.target.value)}
                placeholder="fill me in"
              />
              <div style={{ marginTop: '0.5em' }}>
                <label>Category:</label>
                <Select
                  options={safeCategoryOptions}
                  onChange={vals => onCategoryChange(vals[0]?.value || '')}
                  placeholder="Select category"
                  values={selectedCategory ? [{ label: selectedCategory, value: selectedCategory }] : []}
                  style={{ width: '200px', marginTop: '0.25em' }}
                />
              </div>
            </div>
          )}

          <div style={{ marginTop: '1em' }}>
            <button
              id="saveAsMealButton"
              className="globalButton"
              onClick={onSaveAsMeal}
              disabled={isSavingMeal}
            >
              Save as Meal?
            </button>
          </div>
          {showDatePicker && (
            <div style={{ marginTop: '0.75em' }}>
              <label>Pick a date for the meal:&nbsp;</label>
              <DatePicker
                selected={meal_recipeDate}
                onChange={(date: Date | null) => onMealDateChange(date)}
                showTimeSelect
                dateFormat="yyyy-MM-dd HH:mm"
                placeholderText="Pick a date"
                isClearable
                disabled={isSavingMeal}
              />
            </div>
          )}
          {showConfirmSaveButton && !isSavingMeal && (
            <div style={{ marginTop: '1em' }}>
              <button
                id="confirmSaveMealButton"
                className="globalButton"
                onClick={onConfirmSaveMeal}
              >
                Confirm Save Meal
              </button>
            </div>
          )}
          {isSavingMeal && <Spinner />}

          <div>
            <button
              id="saveAsRecipeButton"
              className="globalButton"
              onClick={onSaveAsRecipe}
            >
              Save as Recipe
            </button>
          </div>
        </>
      )}

      {message && <div className={styles['alert-popup2']}>{message}</div>}
    </div>
  );
};

export default MealPanel;