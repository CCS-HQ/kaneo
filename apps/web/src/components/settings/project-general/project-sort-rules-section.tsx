import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { SettingsCard } from "@/components/settings/settings-card";
import { SettingsSection } from "@/components/settings/settings-section";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import useUpdateProject from "@/hooks/mutations/project/use-update-project";
import {
  EXAMPLE_PROJECT_SORT_RULES_JSON,
  parseProjectSortRules,
} from "@/lib/sort-tasks";
import { toast } from "@/lib/toast";
import type { ProjectWithTasks } from "@/types/project";

type ProjectSortRulesSectionProps = {
  project: ProjectWithTasks;
  workspaceId: string | undefined;
  canEdit: boolean;
  flushPendingSave: () => Promise<boolean>;
};

export function ProjectSortRulesSection({
  project,
  workspaceId,
  canEdit,
  flushPendingSave,
}: ProjectSortRulesSectionProps) {
  const queryClient = useQueryClient();
  const { mutateAsync: updateProject, isPending } = useUpdateProject();
  const serverValue = project.sortRules ?? "";
  const [draft, setDraft] = useState(serverValue);

  useEffect(() => {
    setDraft(project.sortRules ?? "");
  }, [project.id, project.sortRules]);

  const validation = useMemo(() => parseProjectSortRules(draft), [draft]);
  const isDirty = draft.trim() !== serverValue.trim();

  const handleSave = async () => {
    if (!canEdit || !validation.ok || !isDirty) return;

    const flushed = await flushPendingSave();
    if (!flushed) return;

    const normalized = validation.value
      ? JSON.stringify(validation.value, null, 2)
      : null;

    try {
      await updateProject({
        id: project.id,
        name: project.name,
        icon: project.icon ?? "Layout",
        slug: project.slug,
        description: project.description ?? "",
        isPublic: Boolean(project.isPublic),
        includeSubtasks: project.includeSubtasks ?? true,
        sortRules: normalized,
      });

      setDraft(normalized ?? "");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["tasks", project.id] }),
        queryClient.invalidateQueries({ queryKey: ["project", project.id] }),
        ...(workspaceId
          ? [
              queryClient.invalidateQueries({
                queryKey: ["projects", workspaceId],
              }),
            ]
          : []),
      ]);
      toast.success("Auto-sort rules saved");
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "Failed to save auto-sort rules",
      );
    }
  };

  return (
    <SettingsSection title="Auto-Sort Rules">
      <SettingsCard>
        <div className="flex flex-col gap-3 p-4">
          <p className="text-xs text-muted-foreground">
            Define ordered JSON rules applied automatically when the board or
            backlog uses default Priority sorting. Supports{" "}
            <code className="font-mono">priority</code>,{" "}
            <code className="font-mono">customField</code>,{" "}
            <code className="font-mono">labels</code>,{" "}
            <code className="font-mono">createdAt</code>,{" "}
            <code className="font-mono">dueDate</code>,{" "}
            <code className="font-mono">number</code>, and{" "}
            <code className="font-mono">title</code>. Leave empty for default
            priority sorting.
          </p>
          <Textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            disabled={!canEdit || isPending}
            rows={12}
            spellCheck={false}
            placeholder={EXAMPLE_PROJECT_SORT_RULES_JSON}
            className="font-mono text-xs leading-relaxed"
          />
          {!validation.ok ? (
            <p role="alert" className="text-xs text-destructive">
              {validation.error}
            </p>
          ) : null}
          {canEdit ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isPending}
                  onClick={() => setDraft(EXAMPLE_PROJECT_SORT_RULES_JSON)}
                >
                  Load template
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isPending || !draft.trim()}
                  onClick={() => setDraft("")}
                >
                  Clear
                </Button>
              </div>
              <Button
                type="button"
                size="sm"
                disabled={isPending || !isDirty || !validation.ok}
                onClick={() => void handleSave()}
              >
                {isPending ? "Saving..." : "Save rules"}
              </Button>
            </div>
          ) : null}
        </div>
      </SettingsCard>
    </SettingsSection>
  );
}
