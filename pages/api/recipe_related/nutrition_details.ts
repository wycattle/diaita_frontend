// pages/api/recipe_related/nutrition_details.ts
// Returns per-100g lipid/mineral and vitamin values for a list of foods (a recipe, a day plan,
// or a date range of meals), weighting each food by its portion (portion=1 means 100g).
// Nutrient values come from the CNF tables (see services/NutritionDetailsService.ts): matched by food_code, or by
// desc2 = CNF food_description for older rows saved without a food_code.
// Rows with no CNF match (e.g. recipes, pre-CNF foods) count toward the total portion but add no nutrients.

import type { NextApiRequest, NextApiResponse } from 'next';
import { getAuthenticatedUser } from '../../../utils/getAuthenticatedUser';
import pool from '../../../lib/postgres';
import { EXTENDED_COLS, LIPID_COLS, VITAMIN_COLS, getExtendedNutrients, getNutrientCatalog } from '../../../services/NutritionDetailsService';


interface IDetailItem {
  food_code?: number | null;
  desc1: string;
  desc2: string;
  portion: number;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  try {
    await getAuthenticatedUser(req, res);
  } catch {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  const { details } = req.body as { details: IDetailItem[] };
  if (!Array.isArray(details) || details.length === 0) {
    return res.status(400).json({ message: 'No details provided' });
  }

  try {
    const catalog = await getNutrientCatalog(pool);
    const allCols = [...new Set([...EXTENDED_COLS, ...catalog.columns])];
    const { byCode, byName } = await getExtendedNutrients(pool, details, catalog.columns);

    // Weighted sum across all foods
    const totalPortion = details.reduce((sum, d) => sum + (Number(d.portion) || 0), 0);
    const sums: Record<string, number> = {};
    allCols.forEach(col => { sums[col] = 0; });

    for (const item of details) {
      const row = Number.isInteger(item.food_code) ? byCode.get(item.food_code as number) : byName.get(item.desc2);
      if (!row) continue;
      const p = Number(item.portion) || 0;
      allCols.forEach(col => {
        sums[col] += (Number(row[col]) || 0) * p;
      });
    }

    // Divide by total portion to get per-100g values
    const per100g: Record<string, number> = {};
    allCols.forEach(col => {
      per100g[col] = totalPortion > 0 ? Number((sums[col] / totalPortion).toFixed(3)) : 0;
    });

    res.status(200).json({ per100g, lipidCols: LIPID_COLS, vitaminCols: VITAMIN_COLS, sections: catalog.sections });
  } catch (err: any) {
    console.error('nutrition_details error:', err);
    res.status(500).json({ message: err.message });
  }
}
