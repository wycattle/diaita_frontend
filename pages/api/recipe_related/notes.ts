import type { NextApiRequest, NextApiResponse } from 'next';
import fs from 'fs';
import path from 'path';
import { getAuthenticatedUser } from '../../../utils/getAuthenticatedUser';

// Recipe notes are authored markdown files: Content/recipes/<slug>.md
// (images live in public/images/recipes and are referenced as /images/recipes/<file>).
// Files are shared by recipe name, not per-user.
const slugify = (name: string) =>
  name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    await getAuthenticatedUser(req, res);
  } catch {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  const { name } = req.query;
  if (req.method !== 'GET' || typeof name !== 'string') {
    return res.status(400).json({ message: 'GET with ?name= required' });
  }

  const slug = slugify(name);
  if (!slug) return res.status(200).json({ markdown: '' });

  try {
    const markdown = fs.readFileSync(path.join(process.cwd(), 'Content', 'recipes', `${slug}.md`), 'utf8');
    res.status(200).json({ markdown });
  } catch {
    res.status(200).json({ markdown: '' }); // no notes file for this recipe
  }
}
