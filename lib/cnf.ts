// lib/cnf.ts
// Shared access to the Canadian Nutrient File (CNF) tables in Neon — the read-only
// nutrition source that replaced the per-user `user_nutrition` table.
//
//   nutrient_amount  one wide row per food (food_code), values per 100 g edible portion
//   cnf_food_name    food_code -> food_description, food_group_code
//   cnf_food_group   food_group_code -> food_group_description (dropdown names), alias
//
// CNF rows are mapped onto the app's IMealDetail field names (desc1 = food group,
// desc2 = food description, portion 1 = 100 g) so panels/totals keep working. Missing CNF macros
// come back as 0 (as all totals code treats them); GI is omitted (CNF has none) so it stays undefined.
// The user's own recipes are exposed alongside CNF foods in a "Recipes" group,
// with per-100 g macros computed from user_recipes.details at read time.

import type { Pool } from 'pg';
import { IMealDetail, IRecipex } from '../types_interfaces/interfaces';
import { calculateTotals, calculatePer100g } from '../utils/methods';

export const RECIPES_GROUP = 'Recipes';

export interface IFoodGroup {
  food_group_code: number | null; // null for the "Recipes" pseudo-group
  food_group_description: string;
  alias: string | null;
}

const CNF_FOOD_SELECT = `
  SELECT fn.food_code,
         fg.food_group_code,
         fg.food_group_description AS desc1,
         fn.food_description       AS desc2,
         1                         AS portion,
         COALESCE(na.kcal, 0)      AS calories,
         COALESCE(na.carb, 0)      AS carb,
         COALESCE(na.fat,  0)      AS fat,
         COALESCE(na.prot, 0)      AS protein,
         COALESCE(na.tdf,  0)      AS fiber,
         ''                        AS note
  FROM nutrient_amount na
  JOIN cnf_food_name  fn ON fn.food_code       = na.food_code
  JOIN cnf_food_group fg ON fg.food_group_code = fn.food_group_code`;

/**
 * Extended nutrients, keyed by the column names the panels and utils/rda.ts already use,
 * mapped to CNF nutrient_amount columns (all per 100 g).
 * NULL = not present in nutrient_amount (sodium) or not tracked by CNF (iodine).
 */
const n = (col: string) => `COALESCE(na.${col}, 0)`;
export const LIPID_SQL: Record<string, string> = {
  omega3: `COALESCE(na.f18_3cccn_3, na.f18_3undiff, 0) + ${n('f20_5n_3epa')} + ${n('f22_5n_3dpa')} + ${n('f22_6n_3dha')}`,
  omega6: `COALESCE(na.f18_2ccn_6, na.f18_2undiff, 0) + COALESCE(na.f20_4n_6, na.f20_4undiff, 0)`,
  cholesterol_mg: 'na.chol',
  sodium_mg: 'NULL',
  potassium_mg: 'na.k',
  calcium_mg: 'na.ca',
  iron_mg: 'na.fe',
  magnesium_mg: 'na.mg',
  iodine_mcg: 'NULL',
  manganese_mg: 'na.mn',
  selenium_mcg: 'na.se',
  zinc_mg: 'na.zn',
};
export const VITAMIN_SQL: Record<string, string> = {
  vit_a_mcg: 'na.rae',
  vit_b1_mg: 'na.thia',
  vit_b2_mg: 'na.ribo',
  vit_b3_mg: 'na.n_ne',
  vit_b5_mg: 'na.pant',
  vit_b6_mg: 'na.b6',
  vit_b12_mcg: 'na.b12',
  biotin_mcg: 'na.biot',
  choline_mg: 'na.choln',
  folate_mcg: 'na.dfe',
  vit_c_mg: 'na.vitc',
  vit_d_mcg: 'na.d3_d2_ug',
  vit_e_mg: 'na.atmg',
  vit_k_mcg: 'na.vitk',
};
export const LIPID_COLS = Object.keys(LIPID_SQL);
export const VITAMIN_COLS = Object.keys(VITAMIN_SQL);
export const EXTENDED_COLS = [...LIPID_COLS, ...VITAMIN_COLS];

export async function getFoodGroups(pool: Pool, userId: string): Promise<IFoodGroup[]> {
  const [groups, recipes] = await Promise.all([
    pool.query(
      `SELECT food_group_code, food_group_description, alias
       FROM cnf_food_group
       ORDER BY food_group_code`
    ),
    pool.query(`SELECT 1 FROM user_recipes WHERE user_id = $1 LIMIT 1`, [userId]),
  ]);
  const result: IFoodGroup[] = groups.rows;
  if (recipes.rows.length > 0) {
    result.push({ food_group_code: null, food_group_description: RECIPES_GROUP, alias: null });
  }
  return result;
}

/** The user's recipes as per-100 g food rows. Optional case-insensitive name filter. */
export async function getRecipeFoods(pool: Pool, userId: string, nameLike?: string): Promise<IMealDetail[]> {
  const result = nameLike
    ? await pool.query(
        `SELECT name, details, category FROM user_recipes WHERE user_id = $1 AND name ILIKE $2 ORDER BY name`,
        [userId, `%${nameLike}%`]
      )
    : await pool.query(
        `SELECT name, details, category FROM user_recipes WHERE user_id = $1 ORDER BY name`,
        [userId]
      );
  return result.rows.map((recipe: IRecipex) => {
    const per100g = calculatePer100g(calculateTotals(recipe.details ?? []));
    return {
      food_code: null,
      desc1: RECIPES_GROUP,
      desc2: recipe.name,
      portion: 1,
      calories: per100g.caloriesPer100g,
      carb: per100g.carbPer100g,
      fat: per100g.fatPer100g,
      protein: per100g.proteinPer100g,
      fiber: per100g.fiberPer100g,
      GI: undefined,
      note: recipe.category ?? '',
    };
  });
}

/** All CNF foods followed by the user's recipes. */
export async function getFoods(pool: Pool, userId: string): Promise<IMealDetail[]> {
  const [cnf, recipes] = await Promise.all([
    pool.query(`${CNF_FOOD_SELECT} ORDER BY fg.food_group_code, fn.food_description`),
    getRecipeFoods(pool, userId),
  ]);
  return [...cnf.rows, ...recipes];
}

/** CNF foods and user recipes whose name contains `term`. */
export async function searchFoods(pool: Pool, userId: string, term: string): Promise<IMealDetail[]> {
  const [cnf, recipes] = await Promise.all([
    pool.query(`${CNF_FOOD_SELECT} WHERE fn.food_description ILIKE $1 ORDER BY fn.food_description`, [`%${term}%`]),
    getRecipeFoods(pool, userId, term),
  ]);
  return [...cnf.rows, ...recipes];
}

/**
 * Extended nutrients (per 100 g) for the given foods, keyed by food_code.
 * Items without a food_code (older saved meals/recipes) are matched by desc2 = CNF food_description.
 */
export async function getExtendedNutrients(
  pool: Pool,
  items: { food_code?: number | null; desc2: string }[]
): Promise<{ byCode: Map<number, Record<string, number | null>>; byName: Map<string, Record<string, number | null>> }> {
  const codes = [...new Set(items.map(i => i.food_code).filter((c): c is number => Number.isInteger(c)))];
  const names = [...new Set(items.filter(i => !Number.isInteger(i.food_code)).map(i => i.desc2).filter(Boolean))];
  const byCode = new Map<number, Record<string, number | null>>();
  const byName = new Map<string, Record<string, number | null>>();
  if (codes.length === 0 && names.length === 0) return { byCode, byName };

  const select = EXTENDED_COLS.map(c => `${{ ...LIPID_SQL, ...VITAMIN_SQL }[c]} AS ${c}`).join(',\n         ');
  const result = await pool.query(
    `SELECT fn.food_code, fn.food_description,
         ${select}
     FROM nutrient_amount na
     JOIN cnf_food_name fn ON fn.food_code = na.food_code
     WHERE fn.food_code = ANY($1::int[]) OR fn.food_description = ANY($2::text[])`,
    [codes, names]
  );
  for (const row of result.rows) {
    byCode.set(row.food_code, row);
    byName.set(row.food_description, row);
  }
  return { byCode, byName };
}
