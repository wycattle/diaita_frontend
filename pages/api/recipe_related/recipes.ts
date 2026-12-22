
import type { NextApiRequest, NextApiResponse } from 'next';
import { getAuthenticatedUser } from '../../../utils/getAuthenticatedUser';
import pool from '../../../lib/postgres';
import { IRecipex } from '../../../types_interfaces/interfaces';
import { calculateTotals } from '../../../utils/methods';


export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  // Authenticate ONCE at the top
  let userId: string;
  try {
    ({ userId } = await getAuthenticatedUser(req, res));
  } catch (err) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  try {
    if (req.method === 'GET') {
      const { name } = req.query;
      if (typeof name === 'string') {
        const result = await pool.query(
          `SELECT name, details, category FROM user_recipes WHERE user_id = $1 AND name = $2`,
          [userId, name]
        );
        if (result.rows.length > 0) {
          res.status(200).json(result.rows[0]);
        } else {
          res.status(404).json({ message: 'Recipe not found' });
        }
      } else {
        const result = await pool.query(
          `SELECT name, details, category FROM user_recipes WHERE user_id = $1 ORDER BY name`,
          [userId]
        );
        res.status(200).json(result.rows);
      }

    } else if (req.method === 'POST') {
      const recipeData: IRecipex = req.body;
      if (!recipeData.name || !Array.isArray(recipeData.details)) {
        return res.status(400).json({ message: 'Invalid recipe data' });
      }

      // Upsert into user_recipes
      await pool.query(
        `INSERT INTO user_recipes (user_id, name, details, category)
         VALUES ($1, $2, $3::jsonb, $4)
         ON CONFLICT (user_id, name) DO UPDATE
           SET details = EXCLUDED.details, category = EXCLUDED.category`,
        [userId, recipeData.name, JSON.stringify(recipeData.details), recipeData.category ?? null]
      );

      // The recipe appears as a food (per 100 g) via services/NutritionDetailsService.ts getRecipeFoods — computed from
      // user_recipes.details at read time, so nothing else needs to be written here.
      const totals = calculateTotals(recipeData.details);

      const recipeTotals = {
        name: recipeData.name,
        caloriesTot: totals.caloriesTot,
        carbTot: totals.carbTot,
        fatTot: totals.fatTot,
        fiberTot: totals.fiberTot,
        portionTot: totals.portionTot,
        proteinTot: totals.proteinTot,
      };
      res.status(200).json({ recipe: recipeData, message: 'Recipe saved', totals: recipeTotals });

    } else if (req.method === 'DELETE') {
      const { name } = req.query;
      if (typeof name !== 'string') return res.status(400).json({ message: 'Recipe name required' });

      await pool.query(
        `DELETE FROM user_recipes WHERE user_id = $1 AND name = $2`,
        [userId, name]
      );
      res.status(200).json({ message: 'Recipe deleted' });

    } else {
      res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
      res.status(405).end(`Method ${req.method} Not Allowed`);
    }
  } catch (error) {
    console.error('Error in /api/recipe_related/recipes:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
}
