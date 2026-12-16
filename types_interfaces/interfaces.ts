//    /pages/interfaces.ts

import { Timestamp } from "next/dist/server/lib/cache-handlers/types";

// export interface HomepageType{      }

export interface GlobalState {
    globalStateVariable: any;
    setGlobalStateVariable: (newValue: any) => void;
}

export interface IOption {
    label: string;
    value: string;   }


export interface IMealx {
  date: string;
  timestamp: string;
  details: IMealDetail[];     //example of 'composition'
  user_id?: string;
}


export interface IMealDetail {
    food_alias?: string; // grouping label for the Meal/Recipe dropdowns: cnf_food_group.alias, else the group name
    food_code?: number | null; // CNF food_code; null/absent for recipes and pre-CNF rows
    desc1   : string;
    desc2   : string;
    portion : number | undefined; 
    calories: number | undefined;
    carb    : number | undefined;
    fat     : number | undefined;
    protein : number | undefined;
    fiber   : number | undefined;
    water?  : number | undefined; // g; CNF 'h2o'
    GI      : number | undefined;
    note    : string;    }

export interface NutrientCalories {
  carbCalories: number;
  fatCalories: number;
  proteinCalories: number;
  grandTotal: number;
}


export interface IRecipex {
  name: string;
  details: IMealDetail[];
  category?: string;
}    

 

export interface IDailyMealTotalx {
  id: number;
  date: string;
  timestamp: string;
  caloriesTot: number;
  carbTot: number;
  fatTot: number;
  fiberTot: number;
  portionTot: number;
  proteinTot: number;
  user_id?: string;
}


// For Day Diet Planner
export interface IDayPlanDetail extends IMealDetail {
  time_of_day?: string; // 'Breakfast' | 'Lunch' | 'Dinner' | 'Snack' | 'Other' | ''
}

export interface IDayPlan {
  name: string;
  details: IDayPlanDetail[];
  notes?: string;
}

// For recipe totals row
export interface IRecipeTotals {
  name: string;
  caloriesTot: number;
  carbTot: number;
  fatTot: number;
  fiberTot: number;
  portionTot: number;
  proteinTot: number;
}
