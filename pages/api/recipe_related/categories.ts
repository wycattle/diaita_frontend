import type { NextApiRequest, NextApiResponse } from 'next';
import pool from '../../../lib/postgres';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  try {
    const result = await pool.query('SELECT name FROM recipe_categories ORDER BY name');
    res.status(200).json(result.rows); // returns [{ name: 'Bread' }, { name: 'Soup' }, ...]
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ message: 'Internal Server Error' });
  }
}
