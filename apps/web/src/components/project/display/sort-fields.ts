import {
  DEFAULT_SORT,
  type SortConfig,
  type SortField,
} from "@/lib/sort-tasks";

export { DEFAULT_SORT };

export const SORT_FIELDS: SortField[] = [
  "priority",
  "dueDate",
  "createdAt",
  "number",
  "title",
  "position",
];

export const MANUAL_SORT: SortConfig = { field: "position", direction: "asc" };

export function nextSortForField(field: SortField): SortConfig {
  if (field === "position") return MANUAL_SORT;
  if (field === "priority" || field === "createdAt" || field === "number") {
    return { field, direction: "desc" };
  }
  return { field, direction: "asc" };
}
