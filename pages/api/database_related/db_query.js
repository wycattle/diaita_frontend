// pages/api/database_related/db_query.js
//
// Read-only nutrition data source for all panels (Meal, DayPlanner, Recipe, ...).
// Backed by the shared Canadian Nutrient File tables (see services/NutritionDetailsService.ts) plus the
// signed-in user's recipes, which appear as foods in a "Recipes" group.
// CNF data is reference data: there is no insert/update/delete here.
//
// GET ?action=food_groups   -> [{ food_group_code, food_group_description, alias }]  (dropdown)
// GET ?action=food_groups&by=alias -> same, with groups sharing an alias merged (Meal / Recipe pages)
// GET ?action=foods         -> all foods as IMealDetail rows (+ food_code)
// GET ?action=search&q=...  -> foods whose name contains q
//
// Client-side URL helpers live in utils/nutritionApi.ts.
import pool from '../../../lib/postgres';
import { getAuthenticatedUser } from '../../../utils/getAuthenticatedUser';
import { getFoodGroups, getFoods, searchFoods } from '../../../services/NutritionDetailsService';


export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, must-revalidate');

  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  let userId;
  try {
    ({ userId } = await getAuthenticatedUser(req, res));
  } catch {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { action, q, by } = req.query;

  try {
    if (action === 'food_groups') {
      return res.status(200).json(await getFoodGroups(pool, userId, by === 'alias'));
    }
    if (action === 'foods') {
      return res.status(200).json(await getFoods(pool, userId));
    }
    if (action === 'search') {
      const term = typeof q === 'string' ? q.trim() : '';
      if (!term) return res.status(400).json({ error: 'Missing q' });
      return res.status(200).json(await searchFoods(pool, userId, term));
    }
    return res.status(400).json({ error: 'Unknown or missing action (food_groups | foods | search)' });
  } catch (error) {
    console.error('db_query error:', error);
    return res.status(500).json({ error: 'Internal Server Error' });
  }
}
