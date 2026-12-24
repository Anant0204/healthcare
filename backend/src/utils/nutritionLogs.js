// Food, fluid and weight share one table; these filters split it into three logs.
// Older combined entries (food and a drink together) show in both the food and fluid logs.
export const NUTRITION_LOG_WHERE = {
  FOOD: {
    AND: [
      { recordType: { not: 'WEIGHT_MONITORING' } },
      { OR: [{ mealType: null }, { mealType: { not: 'FLUID' } }] },
    ],
  },
  FLUID: { fluidMl: { not: null } },
  WEIGHT: { OR: [{ recordType: 'WEIGHT_MONITORING' }, { weightKg: { not: null } }] },
};
