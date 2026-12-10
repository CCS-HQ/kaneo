import { describe, expect, it } from "vite-plus/test";
import type Task from "@/types/task";
import {
  DEFAULT_SORT,
  EXAMPLE_PROJECT_SORT_RULES_JSON,
  hasCustomFieldSortRule,
  parseProjectSortRules,
  sortTasks,
} from "./sort-tasks";

function makeTask(overrides: Partial<Task> & { id: string }): Task {
  return {
    title: overrides.id,
    number: 1,
    description: null,
    status: "to-do",
    priority: null,
    startDate: null,
    dueDate: null,
    position: 0,
    createdAt: "2026-12-07T00:00:00.000Z",
    userId: null,
    assigneeId: null,
    assigneeName: null,
    projectId: "proj-1",
    labels: [],
    ...overrides,
  };
}

function label(name: string) {
  return { id: name, name, color: "#000000" };
}

describe("parseProjectSortRules", () => {
  it("parses the example rules JSON", () => {
    const parsed = parseProjectSortRules(EXAMPLE_PROJECT_SORT_RULES_JSON);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.value?.rules).toHaveLength(5);
    }
    expect(hasCustomFieldSortRule(EXAMPLE_PROJECT_SORT_RULES_JSON)).toBe(true);
  });

  it("treats empty or null input as no custom rules", () => {
    expect(parseProjectSortRules(null)).toEqual({ ok: true, value: null });
    expect(parseProjectSortRules("   ")).toEqual({ ok: true, value: null });
  });

  it("rejects invalid JSON and invalid rule types", () => {
    expect(parseProjectSortRules("{bad json").ok).toBe(false);
    expect(
      parseProjectSortRules(JSON.stringify({ rules: [{ type: "unknown" }] }))
        .ok,
    ).toBe(false);
  });
});

describe("sortTasks", () => {
  it("uses priority desc as default sort", () => {
    expect(DEFAULT_SORT).toEqual({ field: "priority", direction: "desc" });
  });

  it("defaults to priority desc -> createdAt desc -> number desc (ignoring dueDate) when no project rules exist", () => {
    const tasks = [
      makeTask({
        id: "high-old-with-due",
        priority: "high",
        dueDate: "2026-12-01T00:00:00.000Z",
        createdAt: "2026-12-07T00:00:00.000Z",
        number: 1,
      }),
      makeTask({
        id: "high-new-no-due",
        priority: "high",
        dueDate: null,
        createdAt: "2026-12-09T00:00:00.000Z",
        number: 2,
      }),
      makeTask({
        id: "urgent-one",
        priority: "urgent",
        createdAt: "2026-12-05T00:00:00.000Z",
        number: 3,
      }),
    ];

    expect(sortTasks(tasks, DEFAULT_SORT).map((t) => t.id)).toEqual([
      "urgent-one",
      "high-new-no-due",
      "high-old-with-due",
    ]);
  });

  it("applies custom projectSortRules (priority, customField Approvals, labels Team-PR/Large-PR, createdAt)", () => {
    const customFields: Record<
      string,
      Array<{ fieldId: string; fieldName: string; value: string | null }>
    > = {
      "high-farion": [
        {
          fieldId: "cf-approvals",
          fieldName: "Approvals",
          value: "Approved - Farion (LGTM)",
        },
      ],
      "high-2of2": [
        { fieldId: "cf-approvals", fieldName: "Approvals", value: "2/2" },
      ],
      "high-1of2-team": [
        { fieldId: "cf-approvals", fieldName: "Approvals", value: "1/2" },
      ],
      "high-1of2-team-large": [
        { fieldId: "cf-approvals", fieldName: "Approvals", value: "1/2" },
      ],
      "high-1of2-normal": [
        { fieldId: "cf-approvals", fieldName: "Approvals", value: "1/2" },
      ],
      "high-1of2-large": [
        { fieldId: "cf-approvals", fieldName: "Approvals", value: "1/2" },
      ],
      "high-0of2": [
        { fieldId: "cf-approvals", fieldName: "Approvals", value: "0/2" },
      ],
    };

    const tasks = [
      makeTask({
        id: "low-farion",
        priority: "low",
        dueDate: "2026-12-01T00:00:00.000Z",
      }),
      makeTask({
        id: "high-1of2-large",
        priority: "high",
        dueDate: "2026-12-01T00:00:00.000Z",
        labels: [label("Large-PR")],
        createdAt: "2026-12-09T12:00:00.000Z",
        number: 99,
      }),
      makeTask({
        id: "high-0of2",
        priority: "high",
        labels: [label("Team-PR")],
        createdAt: "2026-12-09T12:00:00.000Z",
      }),
      makeTask({
        id: "high-1of2-normal",
        priority: "high",
        createdAt: "2026-12-08T10:00:00.000Z",
      }),
      makeTask({
        id: "high-1of2-team-large",
        priority: "high",
        labels: [label("Team-PR"), label("Large-PR")],
        createdAt: "2026-12-07T10:00:00.000Z",
      }),
      makeTask({
        id: "high-1of2-team",
        priority: "high",
        labels: [label("Team-PR")],
        createdAt: "2026-12-06T10:00:00.000Z",
      }),
      makeTask({
        id: "high-2of2",
        priority: "high",
        labels: [label("Large-PR")],
      }),
      makeTask({
        id: "high-farion",
        priority: "high",
        labels: [label("Large-PR")],
      }),
      makeTask({
        id: "urgent-one",
        priority: "urgent",
        createdAt: "2026-12-01T10:00:00.000Z",
      }),
    ];

    const result = sortTasks(tasks, DEFAULT_SORT, {
      getCustomFieldValues: (id) => customFields[id] ?? [],
      projectSortRules: EXAMPLE_PROJECT_SORT_RULES_JSON,
    });

    expect(result.map((t) => t.id)).toEqual([
      "urgent-one",
      "high-farion",
      "high-2of2",
      "high-1of2-team",
      "high-1of2-team-large",
      "high-1of2-normal",
      "high-1of2-large",
      "high-0of2",
      "low-farion",
    ]);
  });

  it("keeps tasks without dueDate at the bottom in both asc and desc dueDate sorts", () => {
    const tasks = [
      makeTask({ id: "no-due-low", priority: "low", dueDate: null }),
      makeTask({ id: "due-early", dueDate: "2026-12-08T00:00:00.000Z" }),
      makeTask({ id: "no-due-high", priority: "high", dueDate: null }),
      makeTask({ id: "due-late", dueDate: "2026-12-20T00:00:00.000Z" }),
    ];

    expect(
      sortTasks(tasks, { field: "dueDate", direction: "asc" }).map((t) => t.id),
    ).toEqual(["due-early", "due-late", "no-due-high", "no-due-low"]);

    expect(
      sortTasks(tasks, { field: "dueDate", direction: "desc" }).map(
        (t) => t.id,
      ),
    ).toEqual(["due-late", "due-early", "no-due-high", "no-due-low"]);
  });

  it("returns original array unchanged for manual position sort", () => {
    const tasks = [
      makeTask({ id: "b", position: 2 }),
      makeTask({ id: "a", position: 1 }),
    ];
    expect(sortTasks(tasks, { field: "position", direction: "asc" })).toBe(
      tasks,
    );
  });
});
