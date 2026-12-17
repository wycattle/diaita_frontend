/**
 * next.config.js
 * Next.js configuration file for my_nutrition_app (ESM)
 */
export default {
  // Recipe notes are read from disk by the notes API route; make sure they ship in the trace.
  outputFileTracingIncludes: {
    '/api/recipe_related/notes': ['./Content/recipes/**/*'],
  },
  turbopack: {
    root: process.cwd(), // Explicitly set the root for Turbopack
  },
};
