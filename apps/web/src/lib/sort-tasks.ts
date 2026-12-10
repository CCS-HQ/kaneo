import type Task from "@/types/task";

export type SortField =
  | "position"
  | "createdAt"
  | "priority"
  | "dueDate"
  | "title"
  | "number";

export type SortDirection = "asc" | "desc";

export type SortConfig = {
  field: SortField;
  direction: SortDirection;
};

export type SortCustomFieldValue = {
  fieldId: string;
  fieldName?: string | null;
  value: string | null;
};

export type ProjectSortRule =
  | {
      type: "priority";
      direction?: SortDirection;
    }
  | {
      type: "customField";
      /** Matches custom field name (case-insensitive) or fieldId. */
      field: string;
      /** Map of option/value (case-insensitive) to numeric weight. */
      values: Record<string, number>;
      defaultWeight?: number;
      direction?: SortDirection;
    }
  | {
      type: "labels";
      /** Map of label name (case-insensitive) to numeric weight. */
      weights: Record<string, number>;
      /** How multiple matching labels combine. Defaults to "sum". */
      mode?: "sum" | "max";
      direction?: SortDirection;
    }
  | {
      type: "createdAt";
      direction?: SortDirection;
    }
  | {
      type: "dueDate";
      direction?: SortDirection;
    }
  | {
      type: "number";
      direction?: SortDirection;
    }
  | {
      type: "title";
      direction?: SortDirection;
    };

export type ProjectSortRules = {
  rules: ProjectSortRule[];
};

export type ParseProjectSortRulesResult =
  | { ok: true; value: ProjectSortRules | null }
  | { ok: false; error: string };

export type SortTasksOptions = {
  getCustomFieldValues?: (
    taskId: string,
  ) => ReadonlyArray<SortCustomFieldValue>;
  projectSortRules?: string | ProjectSortRules | null;
};

export const DEFAULT_SORT: SortConfig = {
  field: "priority",
  direction: "desc",
};

export const EXAMPLE_PROJECT_SORT_RULES: ProjectSortRules = {
  rules: [
    { type: "priority", direction: "desc" },
    {
      type: "customField",
      field: "Approvals",
      values: {
        "Approved - Farion (LGTM)": 3,
        "2/2": 2,
        "1/2": 1,
        "0/2": 0,
      },
      defaultWeight: 0,
    },
    {
      type: "labels",
      weights: {
        "Team-PR": 2,
        "Large-PR": -1,
      },
      mode: "sum",
    },
    { type: "createdAt", direction: "desc" },
    { type: "number", direction: "desc" },
  ],
};

export const EXAMPLE_PROJECT_SORT_RULES_JSON = JSON.stringify(
  EXAMPLE_PROJECT_SORT_RULES,
  null,
  2,
);

const VALID_DIRECTIONS = new Set<SortDirection>(["asc", "desc"]);

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseDirection(
  value: unknown,
  path: string,
):
  | { ok: true; value: SortDirection | undefined }
  | { ok: false; error: string } {
  if (value === undefined) return { ok: true, value: undefined };
  if (
    typeof value === "string" &&
    VALID_DIRECTIONS.has(value as SortDirection)
  ) {
    return { ok: true, value: value as SortDirection };
  }
  return { ok: false, error: `${path}: direction must be "asc" or "desc"` };
}

function parseNumericMap(
  value: unknown,
  path: string,
): { ok: true; value: Record<string, number> } | { ok: false; error: string } {
  if (!isPlainRecord(value)) {
    return {
      ok: false,
      error: `${path}: must be an object mapping names to numbers`,
    };
  }
  const result: Record<string, number> = {};
  for (const [key, rawWeight] of Object.entries(value)) {
    if (typeof rawWeight !== "number" || !Number.isFinite(rawWeight)) {
      return {
        ok: false,
        error: `${path}.${key}: weight must be a finite number`,
      };
    }
    result[key] = rawWeight;
  }
  return { ok: true, value: result };
}

function parseRule(
  raw: unknown,
  index: number,
): { ok: true; value: ProjectSortRule } | { ok: false; error: string } {
  const path = `rules[${index}]`;
  if (!isPlainRecord(raw)) {
    return { ok: false, error: `${path}: rule must be an object` };
  }

  const direction = parseDirection(raw.direction, path);
  if (!direction.ok) return direction;

  switch (raw.type) {
    case "priority":
    case "createdAt":
    case "dueDate":
    case "number":
    case "title":
      return {
        ok: true,
        value: {
          type: raw.type,
          ...(direction.value ? { direction: direction.value } : {}),
        },
      };
    case "customField": {
      if (typeof raw.field !== "string" || !raw.field.trim()) {
        return {
          ok: false,
          error: `${path}.field: must be a non-empty string`,
        };
      }
      const values = parseNumericMap(raw.values, `${path}.values`);
      if (!values.ok) return values;
      if (
        raw.defaultWeight !== undefined &&
        (typeof raw.defaultWeight !== "number" ||
          !Number.isFinite(raw.defaultWeight))
      ) {
        return {
          ok: false,
          error: `${path}.defaultWeight: must be a finite number`,
        };
      }
      return {
        ok: true,
        value: {
          type: "customField",
          field: raw.field.trim(),
          values: values.value,
          ...(raw.defaultWeight !== undefined
            ? { defaultWeight: raw.defaultWeight }
            : {}),
          ...(direction.value ? { direction: direction.value } : {}),
        },
      };
    }
    case "labels": {
      const weights = parseNumericMap(raw.weights, `${path}.weights`);
      if (!weights.ok) return weights;
      if (raw.mode !== undefined && raw.mode !== "sum" && raw.mode !== "max") {
        return { ok: false, error: `${path}.mode: must be "sum" or "max"` };
      }
      return {
        ok: true,
        value: {
          type: "labels",
          weights: weights.value,
          ...(raw.mode ? { mode: raw.mode } : {}),
          ...(direction.value ? { direction: direction.value } : {}),
        },
      };
    }
    default:
      return {
        ok: false,
        error: `${path}.type: unsupported rule type "${String(raw.type)}"`,
      };
  }
}

export function parseProjectSortRules(
  raw: string | ProjectSortRules | null | undefined,
): ParseProjectSortRulesResult {
  if (raw === null || raw === undefined) {
    return { ok: true, value: null };
  }

  let parsed: unknown;
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return { ok: true, value: null };
    try {
      parsed = JSON.parse(trimmed);
    } catch (error) {
      return {
        ok: false,
        error:
          error instanceof Error
            ? `Invalid JSON: ${error.message}`
            : "Invalid JSON",
      };
    }
  } else {
    parsed = raw;
  }

  const rawRules = Array.isArray(parsed)
    ? parsed
    : isPlainRecord(parsed) && Array.isArray(parsed.rules)
      ? parsed.rules
      : null;

  if (!rawRules) {
    return {
      ok: false,
      error: 'Expected a JSON object with a "rules" array (or a rules array)',
    };
  }

  if (rawRules.length === 0) {
    return { ok: true, value: null };
  }

  const rules: ProjectSortRule[] = [];
  for (let i = 0; i < rawRules.length; i += 1) {
    const rule = parseRule(rawRules[i], i);
    if (!rule.ok) return rule;
    rules.push(rule.value);
  }

  return { ok: true, value: { rules } };
}

export function hasCustomFieldSortRule(
  raw: string | ProjectSortRules | null | undefined,
): boolean {
  const parsed = parseProjectSortRules(raw);
  return (
    parsed.ok &&
    Boolean(parsed.value?.rules.some((rule) => rule.type === "customField"))
  );
}

const priorityOrder: Record<string, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

function getPriorityValue(priority: string | null): number {
  if (!priority) return 0;
  return priorityOrder[priority] ?? 0;
}

function getTimestamp(value: string | null | undefined): number {
  if (!value) return 0;
  const time = new Date(value).getTime();
  return Number.isNaN(time) ? 0 : time;
}

function compareCreatedAtDesc(a: Task, b: Task): number {
  return getTimestamp(b.createdAt) - getTimestamp(a.createdAt);
}

function compareStableTieBreaker(a: Task, b: Task): number {
  const numberDiff = (b.number ?? 0) - (a.number ?? 0);
  if (numberDiff !== 0) return numberDiff;
  return a.id.localeCompare(b.id);
}

function getCustomFieldWeight(
  task: Task,
  rule: Extract<ProjectSortRule, { type: "customField" }>,
  normalizedValues: Map<string, number>,
  options?: SortTasksOptions,
): number {
  const fieldTarget = rule.field.trim().toLowerCase();
  const values =
    options?.getCustomFieldValues?.(task.id) ?? task.customFieldValues ?? [];
  const defaultWeight = rule.defaultWeight ?? 0;
  let matched = false;
  let best = defaultWeight;

  for (const item of values) {
    const matchesField =
      item.fieldId === rule.field ||
      ("fieldName" in item &&
        item.fieldName?.trim().toLowerCase() === fieldTarget);
    if (!matchesField) continue;
    const normalizedValue = item.value?.trim().toLowerCase();
    if (!normalizedValue) continue;
    const weight = normalizedValues.get(normalizedValue);
    if (weight === undefined) continue;
    if (!matched || weight > best) {
      best = weight;
      matched = true;
    }
  }

  return best;
}

function getLabelsWeight(
  task: Task,
  rule: Extract<ProjectSortRule, { type: "labels" }>,
  normalizedWeights: Map<string, number>,
): number {
  const labels = task.labels;
  if (!labels?.length) return 0;
  const seen = new Set<string>();
  let total = 0;
  let maxWeight: number | null = null;

  for (const label of labels) {
    const normalized = label.name.trim().toLowerCase();
    if (seen.has(normalized)) continue;
    seen.add(normalized);
    const weight = normalizedWeights.get(normalized);
    if (weight === undefined) continue;
    if (rule.mode === "max") {
      maxWeight = maxWeight === null ? weight : Math.max(maxWeight, weight);
    } else {
      total += weight;
    }
  }

  return rule.mode === "max" ? (maxWeight ?? 0) : total;
}

function compareByRule(
  a: Task,
  b: Task,
  rule: ProjectSortRule,
  invert: boolean,
  lookupCache: Map<ProjectSortRule, Map<string, number>>,
  options?: SortTasksOptions,
): number {
  const defaultDir: SortDirection =
    rule.type === "dueDate" || rule.type === "title" ? "asc" : "desc";
  const effectiveDir = rule.direction ?? defaultDir;
  const mult = (effectiveDir === "asc" ? 1 : -1) * (invert ? -1 : 1);

  switch (rule.type) {
    case "priority":
      return (
        (getPriorityValue(a.priority) - getPriorityValue(b.priority)) * mult
      );
    case "customField": {
      const valueMap = lookupCache.get(rule) ?? new Map<string, number>();
      const aWeight = getCustomFieldWeight(a, rule, valueMap, options);
      const bWeight = getCustomFieldWeight(b, rule, valueMap, options);
      return (aWeight - bWeight) * mult;
    }
    case "labels": {
      const weightMap = lookupCache.get(rule) ?? new Map<string, number>();
      const aWeight = getLabelsWeight(a, rule, weightMap);
      const bWeight = getLabelsWeight(b, rule, weightMap);
      return (aWeight - bWeight) * mult;
    }
    case "createdAt":
      return (getTimestamp(a.createdAt) - getTimestamp(b.createdAt)) * mult;
    case "dueDate": {
      const aHasDue = Boolean(a.dueDate);
      const bHasDue = Boolean(b.dueDate);
      if (aHasDue !== bHasDue) return aHasDue ? -1 : 1;
      if (!aHasDue) return 0;
      return (getTimestamp(a.dueDate) - getTimestamp(b.dueDate)) * mult;
    }
    case "number":
      return ((a.number ?? 0) - (b.number ?? 0)) * mult;
    case "title":
      return a.title.localeCompare(b.title) * mult;
  }
}

export function sortTasks(
  tasks: Task[],
  config: SortConfig,
  options?: SortTasksOptions,
): Task[] {
  if (config.field === "position") {
    return tasks;
  }

  const directionMultiplier = config.direction === "asc" ? 1 : -1;

  if (config.field === "priority") {
    const parsed = parseProjectSortRules(options?.projectSortRules);
    if (parsed.ok && parsed.value) {
      const { rules } = parsed.value;
      const invert = config.direction === "asc";
      const lookupCache = new Map<ProjectSortRule, Map<string, number>>();
      for (const rule of rules) {
        if (rule.type === "customField") {
          lookupCache.set(
            rule,
            new Map(
              Object.entries(rule.values).map(([k, v]) => [
                k.trim().toLowerCase(),
                v,
              ]),
            ),
          );
        } else if (rule.type === "labels") {
          lookupCache.set(
            rule,
            new Map(
              Object.entries(rule.weights).map(([k, v]) => [
                k.trim().toLowerCase(),
                v,
              ]),
            ),
          );
        }
      }

      return [...tasks].sort((a, b) => {
        for (const rule of rules) {
          const diff = compareByRule(a, b, rule, invert, lookupCache, options);
          if (diff !== 0) return diff;
        }
        return compareStableTieBreaker(a, b);
      });
    }
  }

  return [...tasks].sort((a, b) => {
    switch (config.field) {
      case "priority": {
        const priorityDiff =
          (getPriorityValue(a.priority) - getPriorityValue(b.priority)) *
          directionMultiplier;
        if (priorityDiff !== 0) return priorityDiff;

        const createdAtDiff = compareCreatedAtDesc(a, b);
        if (createdAtDiff !== 0) return createdAtDiff;

        return compareStableTieBreaker(a, b);
      }
      case "dueDate": {
        const aHasDue = Boolean(a.dueDate);
        const bHasDue = Boolean(b.dueDate);
        if (aHasDue !== bHasDue) {
          return aHasDue ? -1 : 1;
        }
        if (aHasDue && bHasDue) {
          const dueDateDiff =
            (getTimestamp(a.dueDate) - getTimestamp(b.dueDate)) *
            directionMultiplier;
          if (dueDateDiff !== 0) return dueDateDiff;
        }

        const priorityDiff =
          getPriorityValue(b.priority) - getPriorityValue(a.priority);
        if (priorityDiff !== 0) return priorityDiff;

        const createdAtDiff = compareCreatedAtDesc(a, b);
        if (createdAtDiff !== 0) return createdAtDiff;

        return compareStableTieBreaker(a, b);
      }
      case "createdAt": {
        const createdAtDiff =
          (getTimestamp(a.createdAt) - getTimestamp(b.createdAt)) *
          directionMultiplier;
        if (createdAtDiff !== 0) return createdAtDiff;
        return compareStableTieBreaker(a, b);
      }
      case "title": {
        const titleDiff = a.title.localeCompare(b.title) * directionMultiplier;
        if (titleDiff !== 0) return titleDiff;
        return compareStableTieBreaker(a, b);
      }
      case "number": {
        const numberDiff =
          ((a.number ?? 0) - (b.number ?? 0)) * directionMultiplier;
        if (numberDiff !== 0) return numberDiff;
        return a.id.localeCompare(b.id);
      }
      default:
        return 0;
    }
  });
}
