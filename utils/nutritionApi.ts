// utils/nutritionApi.ts
// Client-side keys/helpers for the CNF nutrition source (pages/api/database_related/db_query.js).

import { useMemo } from 'react';
import useSWR from 'swr';
import { IOption } from '../types_interfaces/interfaces';
import { fetcher } from './swrHelper';

const BASE = '/api/database_related/db_query';

export const FOODS_KEY = `${BASE}?action=foods`;
export const FOOD_GROUPS_KEY = `${BASE}?action=food_groups`;
/** Food groups merged by cnf_food_group.alias (Meal and Recipe pages). */
export const FOOD_GROUPS_ALIAS_KEY = `${BASE}?action=food_groups&by=alias`;
export const foodSearchUrl = (term: string) => `${BASE}?action=search&q=${encodeURIComponent(term)}`;

/**
 * SWR options for the food list / food groups. CNF data is static and recipe changes are pushed
 * with an explicit mutate(FOODS_KEY / FOOD_GROUPS_KEY), so skip the periodic and on-focus refetches
 * that defaultSwrOptions does.
 */
export const nutritionSwrOptions = {
  revalidateOnFocus: false,
  revalidateOnReconnect: false,
  refreshInterval: 0,
  keepPreviousData: true,
};

interface IFoodGroup {
  food_group_code: number | null;
  food_group_description: string;
  alias: string | null;
}

/**
 * Food-group dropdown options from cnf_food_group (+ "Recipes" when the user has any).
 * value = group description, which equals each food row's desc1, so panels can filter on it.
 * With byAlias, value = the alias, which equals each food row's food_alias (use foodAliasOf()).
 */
export function useFoodGroupOptions(byAlias = false): IOption[] {
  const { data } = useSWR<IFoodGroup[]>(byAlias ? FOOD_GROUPS_ALIAS_KEY : FOOD_GROUPS_KEY, fetcher, nutritionSwrOptions);
  return useMemo(
    () =>
      (data ?? [])
        .map(g => ({ label: g.food_group_description, value: g.food_group_description }))
        .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })),
    [data]
  );
}

/** The group a food belongs to in the alias-merged dropdowns (Meal / Recipe pages). */
export const foodAliasOf = (item: { food_alias?: string; desc1: string }) => item.food_alias ?? item.desc1;

/**
 * Recipe category choices: the alias-merged food groups (same names as the Meal-page dropdown)
 * plus a catch-all 'Recipe'. Replaces the old recipe_categories table.
 */
export function useRecipeCategoryOptions(): IOption[] {
  const groups = useFoodGroupOptions(true);
  return useMemo(
    () =>
      [...groups.filter(g => g.value !== 'Recipes'), { label: 'Recipe', value: 'Recipe' }]
        .sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })),
    [groups]
  );
}
