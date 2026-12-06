export const PACKAGE_CATEGORIES = [
  "FUNCTIONAL_TRAINING",
  "STUDIO",
  "PERSONAL_TRAINING",
  "PRE_POST_NATAL",
  "MIXED",
  "SPACE_MEMBERSHIP",
  "ULTIMATE_MINDSPACER",
  "OPEN_GYM",
] as const;

export const CLASS_CATEGORIES = [
  "FUNCTIONAL_TRAINING",
  "STUDIO",
  "PRE_POST_NATAL",
  "WORKSHOPS",
  "WORKSPACE",
] as const;

export const SHADOW_COACH_CATEGORIES = [
  { value: "FUNCTIONAL_TRAINING", label: "Functional Training", shortLabel: "Functional" },
  { value: "STUDIO", label: "Studio", shortLabel: "Studio" },
  { value: "PERSONAL_TRAINING", label: "Personal Training (PT)", shortLabel: "PT" },
  { value: "PRE_POST_NATAL", label: "Pre/Post Natal", shortLabel: "Pre/Post Natal" },
] as const;

export function normalizeClassCategoryToShadowCategory(
  rawCategory?: string | null
): "FUNCTIONAL_TRAINING" | "STUDIO" | "PERSONAL_TRAINING" | "PRE_POST_NATAL" | null {
  if (!rawCategory || typeof rawCategory !== "string") return null;
  const cleaned = rawCategory
    .trim()
    .toUpperCase()
    .replace(/[\s/-]+/g, "_");

  if (cleaned === "FUNCTIONAL_TRAINING" || cleaned === "FUNCTIONAL") {
    return "FUNCTIONAL_TRAINING";
  }
  if (cleaned === "STUDIO") {
    return "STUDIO";
  }
  if (
    cleaned === "PERSONAL_TRAINING" ||
    cleaned === "PT" ||
    cleaned === "ONLINE_PERSONAL_TRAINING"
  ) {
    return "PERSONAL_TRAINING";
  }
  if (cleaned === "PRE_POST_NATAL" || cleaned === "PRENATAL" || cleaned === "POSTNATAL") {
    return "PRE_POST_NATAL";
  }
  return null;
}

export function deriveUniqueCategories(
  items: { category: string }[],
  fallback: readonly string[] = []
): string[] {
  const set = new Set([...fallback, ...items.map((i) => i.category).filter(Boolean)]);
  return [...set].sort();
}

export function formatCategory(category: string): string {
  return category
    .replace(/_/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (l) => l.toUpperCase());
}

export function getCategoryColor(category: string): string {
  switch (category) {
    case "FUNCTIONAL_TRAINING":
      return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400";
    case "STUDIO":
      return "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400";
    case "SWIMMING":
      return "bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-400";
    case "PERSONAL_TRAINING":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
    case "OPEN_GYM":
      return "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400";
    default:
      return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400";
  }
}

export function formatSessionCount(sessions: string): string {
  return sessions === "1000" ? "Unlimited" : sessions;
}

export function getEffectivePackageNote(pkg: {
  name?: string;
  category?: string;
  numberOfSessions?: string | number;
  notes?: string | null;
}): string {
  if (pkg.notes !== undefined && pkg.notes !== null) {
    return pkg.notes.trim();
  }

  const packageName = (pkg.name ?? "").toLowerCase().trim();
  const category = (pkg.category ?? "")
    .toLowerCase()
    .replace(/_/g, " ")
    .trim();
  const numberOfSessions = String(pkg.numberOfSessions ?? "").trim();

  if (
    category === "ultimate mindspacer" ||
    packageName.includes("ultimate mindspacer")
  ) {
    return "Can book only two Reformer Pilates classes per month";
  }

  const isStudioFiveByFields =
    category === "studio" && numberOfSessions === "5";
  const isStudioFiveByName =
    packageName.includes("studio") && /\b5\b/.test(packageName);
  if (isStudioFiveByFields || isStudioFiveByName) {
    return "Can’t book Reformer Pilates classes";
  }

  if (
    category === "mixed" ||
    category === "spacer mix" ||
    packageName.includes("spacer mix")
  ) {
    return "Can’t book Reformer Pilates classes";
  }

  return "";
}

