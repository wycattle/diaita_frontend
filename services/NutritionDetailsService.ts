// services/NutritionDetailsService.ts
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

// cnf_food_group.alias is a short grouping name ('meat' covers Beef, Pork, Poultry, ...);
// 'x' / NULL means the group has no alias and stands alone under its own description.
const ALIAS_SQL = `CASE WHEN fg.alias IS NULL OR fg.alias = 'x' THEN fg.food_group_description ELSE fg.alias END`;

const CNF_FOOD_SELECT = `
  SELECT fn.food_code,
         fg.food_group_code,
         fg.food_group_description AS desc1,
         fn.food_description       AS desc2,
         ${ALIAS_SQL}              AS food_alias,
         1                         AS portion,
         COALESCE(na.kcal, 0)      AS calories,
         COALESCE(na.carb, 0)      AS carb,
         COALESCE(na.fat,  0)      AS fat,
         COALESCE(na.prot, 0)      AS protein,
         COALESCE(na.tdf,  0)      AS fiber,
         COALESCE(na.h2o, 0)       AS water,
         ''                        AS note
  FROM cnf_food_name fn
  JOIN cnf_food_group fg ON fg.food_group_code = fn.food_group_code
  LEFT JOIN nutrient_amount na ON na.food_code = fn.food_code`;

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
  sodium_mg: 'na.na',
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

// ── Table-driven nutrient catalog (cnf_nutrient_name) ─────────────────────────
// The panels' Lipids / Minerals / Vitamins sections list every nutrient in those categories of
// cnf_nutrient_name that has a column in nutrient_amount (column = lower(nutrient_symbol)).
// Nutrients with no matching column are reported in `unmatched` (and logged) instead of failing.

export interface INutrientItem {
  key: string;      // key in the per100g map (nutrient_amount column, or a legacy key such as omega3)
  label: string;    // e.g. "Calcium (mg)"
  rdaKey?: string;  // key into utils/rda.ts RDA, when one exists
}
export interface INutrientSection {
  category: string; // 'lipid' | 'mineral' | 'vitamin'
  items: INutrientItem[];
}

const PANEL_CATEGORIES = ['lipid', 'mineral', 'vitamin'];
const UNIT_ABBR: Record<string, string> = { gram: 'g', milligram: 'mg', microgram: 'mcg' };

// nutrient_amount column -> RDA key, derived from the legacy single-column mappings above.
const COLUMN_TO_RDA: Record<string, string> = { na: 'sodium_mg', p: 'phosphorus_mg' };
for (const [rdaKey, sql] of Object.entries({ ...LIPID_SQL, ...VITAMIN_SQL })) {
  const m = /^na\.(\w+)$/.exec(sql);
  if (m) COLUMN_TO_RDA[m[1]] = rdaKey;
}

const OMEGA_ITEMS: INutrientItem[] = [
  { key: 'omega3', label: 'Omega-3 (g)', rdaKey: 'omega3' },
  { key: 'omega6', label: 'Omega-6 (g)', rdaKey: 'omega6' },
];

let catalogCache: { sections: INutrientSection[]; columns: string[]; unmatched: string[] } | null = null;

export async function getNutrientCatalog(pool: Pool) {
  if (catalogCache) return catalogCache;
  const result = await pool.query(
    `SELECT n.category, n.nutrient_symbol, n.nutrient_name, n.nutrient_unit, c.column_name
     FROM cnf_nutrient_name n
     LEFT JOIN information_schema.columns c
       ON c.table_schema = 'public' AND c.table_name = 'nutrient_amount'
      AND c.column_name = lower(n.nutrient_symbol)
     WHERE n.category = ANY($1::text[])
     ORDER BY n.category, n.nutrient_code`,
    [PANEL_CATEGORIES]
  );
  const sections: INutrientSection[] = PANEL_CATEGORIES.map(category => ({
    category,
    items: category === 'lipid' ? [...OMEGA_ITEMS] : [],
  }));
  const columns: string[] = [];
  const unmatched: string[] = [];
  for (const row of result.rows) {
    if (!row.column_name) { unmatched.push(`${row.category}:${row.nutrient_symbol}`); continue; }
    const unit = UNIT_ABBR[String(row.nutrient_unit ?? '').toLowerCase()] ?? String(row.nutrient_unit ?? '').toLowerCase();
    columns.push(row.column_name);
    sections.find(s => s.category === row.category)!.items.push({
      key: row.column_name,
      label: unit ? `${row.nutrient_name} (${unit})` : row.nutrient_name,
      rdaKey: COLUMN_TO_RDA[row.column_name],
    });
  }
  if (unmatched.length) console.warn('cnf catalog: no nutrient_amount column for', unmatched.join(', '));
  catalogCache = { sections, columns, unmatched };
  return catalogCache;
}

/**
 * Food groups for the dropdowns. With byAlias, groups that share a cnf_food_group.alias are merged
 * into one entry named by the alias (food_group_description = the alias, matching food_alias on the
 * food rows). Groups with alias 'x' (Babyfoods, Beverages, ...) are left out of this list; their foods
 * are still reachable through search.
 */
export async function getFoodGroups(pool: Pool, userId: string, byAlias = false): Promise<IFoodGroup[]> {
  const groupsQuery = byAlias
    ? `SELECT MIN(fg.food_group_code) AS food_group_code,
              ${ALIAS_SQL} AS food_group_description,
              ${ALIAS_SQL} AS alias
       FROM cnf_food_group fg
       WHERE fg.alias IS DISTINCT FROM 'x'
       GROUP BY ${ALIAS_SQL}
       ORDER BY MIN(fg.food_group_code)`
    : `SELECT food_group_code, food_group_description, alias
       FROM cnf_food_group
       ORDER BY food_group_code`;
  const [groups, recipes] = await Promise.all([
    pool.query(groupsQuery),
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
    const details = recipe.details ?? [];
    const per100g = calculatePer100g(calculateTotals(details));
    const portionTot = details.reduce((s, d) => s + (d.portion ?? 0), 0);
    const waterTot = details.reduce((s, d) => s + (d.water ?? 0), 0);
    return {
      food_code: null,
      desc1: RECIPES_GROUP,
      food_alias: RECIPES_GROUP,
      desc2: recipe.name,
      portion: 1,
      calories: per100g.caloriesPer100g,
      carb: per100g.carbPer100g,
      fat: per100g.fatPer100g,
      protein: per100g.proteinPer100g,
      fiber: per100g.fiberPer100g,
      water: portionTot > 0 ? waterTot / portionTot : 0,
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
  items: { food_code?: number | null; desc2: string }[],
  extraCols: string[] = []
): Promise<{ byCode: Map<number, Record<string, number | null>>; byName: Map<string, Record<string, number | null>> }> {
  const codes = [...new Set(items.map(i => i.food_code).filter((c): c is number => Number.isInteger(c)))];
  const names = [...new Set(items.filter(i => !Number.isInteger(i.food_code)).map(i => i.desc2).filter(Boolean))];
  const byCode = new Map<number, Record<string, number | null>>();
  const byName = new Map<string, Record<string, number | null>>();
  if (codes.length === 0 && names.length === 0) return { byCode, byName };

  const legacy = EXTENDED_COLS.map(c => `${{ ...LIPID_SQL, ...VITAMIN_SQL }[c]} AS ${c}`);
  // extraCols come from information_schema (see getNutrientCatalog); quoted anyway.
  const extra = extraCols.map(c => `na."${c.replace(/"/g, '""')}" AS "${c.replace(/"/g, '""')}"`);
  const select = [...legacy, ...extra].join(',\n         ');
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
