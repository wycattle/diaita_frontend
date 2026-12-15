// utils/nutritionApi.ts
// Client-side keys/helpers for the CNF nutrition source (pages/api/database_related/db_query.js).

import { useMemo } from 'react';
import useSWR from 'swr';
import { IOption } from '../types_interfaces/interfaces';
import { fetcher } from './swrHelper';

const BASE = '/api/database_related/db_query';

export const FOODS_KEY = `${BASE}?action=foods`;
export const FOOD_GROUPS_KEY = `${BASE}?action=food_groups`;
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
 */
export function useFoodGroupOptions(): IOption[] {
  const { data } = useSWR<IFoodGroup[]>(FOOD_GROUPS_KEY, fetcher, nutritionSwrOptions);
  return useMemo(
    () => (data ?? []).map(g => ({ label: g.food_group_description, value: g.food_group_description })),
    [data]
  );
}
