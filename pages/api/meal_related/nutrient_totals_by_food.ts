// pages/api/meal_related/nutrient_totals_by_food.ts
// Queries Neon (Postgres) directly — no FastAPI required.
// Unpacks the JSONB `details` array in user_meals, then groups/sums by food.

import type { NextApiRequest, NextApiResponse } from 'next';
import pool from '../../../lib/postgres';
import { getAuthenticatedUser } from '../../../utils/getAuthenticatedUser';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.status(405).json({ message: 'Method Not Allowed' });
    return;
  }

  let userId: string;
  try {
    ({ userId } = await getAuthenticatedUser(req, res));
  } catch {
    res.status(401).json({ message: 'Unauthorized' });
    return;
  }

  const { start, end } = req.query;

  if (!start || !end || typeof start !== 'string' || typeof end !== 'string') {
    res.status(400).json({ message: 'Missing or invalid start/end date' });
    return;
  }

  const sql = `
    SELECT
      (item->>'food_code')::int                       AS food_code,
      item->>'desc1'                                  AS desc1,
      item->>'desc2'                                  AS desc2,
      COALESCE(SUM((item->>'portion')::numeric),  0)  AS portion,
      COALESCE(SUM((item->>'calories')::numeric), 0)  AS calories,
      COALESCE(SUM((item->>'carb')::numeric),     0)  AS carb,
      COALESCE(SUM((item->>'fat')::numeric),      0)  AS fat,
      COALESCE(SUM((item->>'protein')::numeric),  0)  AS protein,
      COALESCE(SUM((item->>'fiber')::numeric),    0)  AS fiber
    FROM user_meals,
      jsonb_array_elements(details) AS item
    WHERE user_id = $1 AND date::date BETWEEN $2::date AND $3::date
    GROUP BY food_code, desc1, desc2
    ORDER BY calories DESC
  `;

  try {
    const { rows } = await pool.query(sql, [userId, start, end]);
    // Round all numeric fields to 0 decimal places (integers)
    const roundedRows = rows.map(row => ({
      food_code: row.food_code,
      desc1: row.desc1,
      desc2: row.desc2,
      portion:  Math.round(Number(row.portion)),
      calories: Math.round(Number(row.calories)),
      carb:     Math.round(Number(row.carb)),
      fat:      Math.round(Number(row.fat)),
      protein:  Math.round(Number(row.protein)),
      fiber:    Math.round(Number(row.fiber)),
    }));
    res.status(200).json({ totals: roundedRows });
  } catch (error) {
    console.error('Error querying nutrient totals by food:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
}
