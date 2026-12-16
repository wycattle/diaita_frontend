// utils/nutrientSections.ts
// Shared types/helpers for the Lipids / Minerals / Vitamins tables shown on the Recipe, Day Planner
// and totals pages. The API (pages/api/recipe_related/nutrition_details.ts) returns `sections`,
// built from cnf_nutrient_name; the legacy fixed lists are kept as a fallback.

export interface NutrientItem {
  key: string;      // key into per100g
  label: string;    // e.g. "Calcium (mg)"
  rdaKey?: string;  // key into RDA (utils/rda.ts) when one exists
}

export interface NutrientSectionData {
  category: string; // 'lipid' | 'mineral' | 'vitamin' (cnf_nutrient_name.category)
  items: NutrientItem[];
}

export interface NutritionDetails {
  per100g: Record<string, number>;
  lipidCols: string[];
  vitaminCols: string[];
  sections?: NutrientSectionData[];
}

export const SECTION_TITLES: Record<string, string> = { lipid: 'Lipids', mineral: 'Minerals', vitamin: 'Vitamins' };

const LEGACY_LABELS: Record<string, string> = {
  omega3: 'Omega-3 (g)', omega6: 'Omega-6 (g)', cholesterol_mg: 'Cholesterol (mg)',
  sodium_mg: 'Sodium (mg)', potassium_mg: 'Potassium (mg)', calcium_mg: 'Calcium (mg)',
  iron_mg: 'Iron (mg)', magnesium_mg: 'Magnesium (mg)', iodine_mcg: 'Iodine (mcg)',
  manganese_mg: 'Manganese (mg)', selenium_mcg: 'Selenium (mcg)', zinc_mg: 'Zinc (mg)',
  vit_a_mcg: 'Vitamin A (mcg)', vit_b1_mg: 'Vitamin B1 (mg)', vit_b2_mg: 'Vitamin B2 (mg)',
  vit_b3_mg: 'Vitamin B3 (mg)', vit_b5_mg: 'Vitamin B5 (mg)', vit_b6_mg: 'Vitamin B6 (mg)',
  vit_b12_mcg: 'Vitamin B12 (mcg)', biotin_mcg: 'Biotin (mcg)', choline_mg: 'Choline (mg)',
  folate_mcg: 'Folate (mcg)', vit_c_mg: 'Vitamin C (mg)', vit_d_mcg: 'Vitamin D (mcg)',
  vit_e_mg: 'Vitamin E (mg)', vit_k_mcg: 'Vitamin K (mcg)',
};
const LEGACY_LIPID_KEYS = ['omega3', 'omega6', 'cholesterol_mg'];

const toItems = (cols: string[]): NutrientItem[] => cols.map(c => ({ key: c, label: LEGACY_LABELS[c] ?? c }));

/** The sections to render: the API's table-driven ones, or the legacy fixed lists. */
export function resolveSections(details: NutritionDetails | null | undefined): NutrientSectionData[] {
  if (!details) return [];
  if (details.sections?.length) return details.sections;
  return [
    { category: 'lipid', items: toItems(details.lipidCols.filter(c => LEGACY_LIPID_KEYS.includes(c))) },
    { category: 'mineral', items: toItems(details.lipidCols.filter(c => !LEGACY_LIPID_KEYS.includes(c))) },
    { category: 'vitamin', items: toItems(details.vitaminCols) },
  ];
}
