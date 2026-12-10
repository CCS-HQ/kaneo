import { useMemo } from "react";
import {
  DEFAULT_SORT,
  type SortConfig,
  type SortDirection,
  type SortField,
} from "@/lib/sort-tasks";
import { useStoredState } from "./use-stored-state";

const SORT_FIELD_MAP: Record<SortField, true> = {
  position: true,
  createdAt: true,
  priority: true,
  dueDate: true,
  title: true,
  number: true,
};

const SORT_FIELDS = Object.keys(SORT_FIELD_MAP) as readonly SortField[];

const SORT_DIRECTION_MAP: Record<SortDirection, true> = {
  asc: true,
  desc: true,
};

const SORT_DIRECTIONS = Object.keys(
  SORT_DIRECTION_MAP,
) as readonly SortDirection[];

function isSortField(value: unknown): value is SortField {
  return SORT_FIELDS.includes(value as SortField);
}

function isSortDirection(value: unknown): value is SortDirection {
  return SORT_DIRECTIONS.includes(value as SortDirection);
}

function parseSort(value: unknown): SortConfig | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const candidate = value as Partial<Record<keyof SortConfig, unknown>>;

  if (!isSortField(candidate.field) || !isSortDirection(candidate.direction)) {
    return null;
  }

  return { field: candidate.field, direction: candidate.direction };
}

function normalizeSort(value: unknown): SortConfig {
  return parseSort(value) ?? DEFAULT_SORT;
}

function readLegacyFallback(
  projectId: string | undefined,
  scope: "board" | "backlog",
): SortConfig {
  if (!projectId || typeof window === "undefined") {
    return DEFAULT_SORT;
  }
  try {
    const raw = window.localStorage.getItem(`kaneo:${scope}-sort:${projectId}`);
    if (raw === null) return DEFAULT_SORT;
    const legacy = parseSort(JSON.parse(raw));
    if (legacy && legacy.field !== "position") {
      return legacy;
    }
  } catch {}
  return DEFAULT_SORT;
}

export function useBoardSort(
  projectId: string | undefined,
  scope: "board" | "backlog" = "board",
) {
  const fallback = useMemo(
    () => readLegacyFallback(projectId, scope),
    [projectId, scope],
  );
  const [sort, setSort] = useStoredState(
    projectId ? `kaneo:${scope}-sort:v2:${projectId}` : null,
    normalizeSort,
    fallback,
  );
  return { sort, setSort };
}
