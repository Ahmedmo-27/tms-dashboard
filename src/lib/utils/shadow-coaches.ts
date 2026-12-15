import { formatCategory, normalizeClassCategoryToShadowCategory } from "@/lib/utils/catalog";

/** "Ann (1/3), Ben (2/3)" */
export const formatShadowCoaches = (
  coaches: { name: string; currentPhase?: number }[] = []
): string =>
  coaches.map((c) => (c.currentPhase ? `${c.name} (${c.currentPhase}/3)` : c.name)).join(", ");

/**
 * MultiSelect label -> coach id for the shadow coaches that fit a class category.
 * Coaches already on the class are always included, so saving cannot drop them unseen.
 */
export const getShadowCoachOptions = (
  coaches: any[],
  classCategory?: string | null,
  assigned: { id: string; name: string }[] = []
): Map<string, string> => {
  const category = normalizeClassCategoryToShadowCategory(classCategory);
  const options = new Map<string, string>();
  for (const c of coaches) {
    if (!c.isShadowCoach) continue;
    const coachCategory = c.shadowCategory || "FUNCTIONAL_TRAINING";
    const isAssigned = assigned.some((a) => a.id === c._id);
    if (category && coachCategory !== category && !isAssigned) continue;
    options.set(`${c.coachName} (${formatCategory(coachCategory)})`, c._id);
  }
  const listed = new Set(options.values());
  for (const a of assigned) {
    if (a.id && !listed.has(a.id)) options.set(a.name, a.id);
  }
  return options;
};
