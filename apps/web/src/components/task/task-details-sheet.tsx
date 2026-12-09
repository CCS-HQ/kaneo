import { useNavigate } from "@tanstack/react-router";
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useRef,
  useState,
} from "react";
import { AlertDialogCreateHandle } from "@/components/ui/alert-dialog";
import { cn } from "@/lib/cn";
import { TaskSheetHeader } from "./header/task-sheet-header";
import { PropertiesRail } from "./properties/properties-rail";
import { PropertyChips } from "./properties/property-chips";
import { shouldCloseTaskPanelOnEscape } from "./should-close-task-panel-on-escape";
import TaskDeleteDialog from "./task-delete-dialog";
import TaskDetailsContent from "./task-details-content";
import { TaskShortcuts } from "./task-shortcuts";

type TaskDetailsSheetProps = {
  taskId: string | undefined;
  projectId: string;
  workspaceId: string;
  onClose: () => void;
};

export default function TaskDetailsSheet({
  taskId,
  projectId,
  workspaceId,
  onClose,
}: TaskDetailsSheetProps) {
  const navigate = useNavigate();
  const [currentTaskId, setCurrentTaskId] = useState<string | undefined>(
    taskId,
  );
  const [deleteHandle] = useState(() => AlertDialogCreateHandle());
  const isOpen = Boolean(taskId);
  const displayedTaskId = taskId ?? currentTaskId;
  const shownTaskId = useDeferredValue(displayedTaskId);

  const lastTaskIdRef = useRef(taskId);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const openedFromKeyboardRef = useRef(false);
  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (taskId) {
      lastTaskIdRef.current = taskId;
      // Update taskId immediately without closing/reopening
      setCurrentTaskId(taskId);
    } else {
      // Delay clearing to allow exit animation
      const timer = setTimeout(() => {
        setCurrentTaskId(undefined);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [taskId]);

  useEffect(() => {
    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = isOpen;

    if (!wasOpen && isOpen) {
      openedFromKeyboardRef.current =
        document.activeElement?.matches(":focus-visible") ?? false;
      if (openedFromKeyboardRef.current) {
        closeButtonRef.current?.focus();
      }
      return;
    }

    if (wasOpen && !isOpen && openedFromKeyboardRef.current) {
      openedFromKeyboardRef.current = false;
      document
        .querySelector<HTMLElement>(`[data-task-id="${lastTaskIdRef.current}"]`)
        ?.focus();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!shouldCloseTaskPanelOnEscape(event, document)) return;
      event.preventDefault();
      onClose();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const handleOpenFullPage = useCallback(() => {
    if (!shownTaskId) return;
    navigate({
      to: "/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId",
      params: {
        workspaceId,
        projectId,
        taskId: shownTaskId,
      },
    });
  }, [navigate, workspaceId, projectId, shownTaskId]);

  if (!isOpen && !currentTaskId) {
    return null;
  }

  return (
    <aside
      data-slot="task-details-panel"
      data-state={isOpen ? "open" : "closed"}
      data-task-view
      data-shortcuts="allow"
      inert={!isOpen}
      aria-hidden={!isOpen || undefined}
      className={cn(
        "@container flex h-full min-h-0 flex-col overflow-hidden bg-popover text-popover-foreground outline-none transition-[width,opacity,translate] duration-200 ease-out motion-reduce:transition-none",
        "max-md:absolute max-md:inset-0 max-md:z-20 max-md:w-full",
        "md:relative md:z-auto md:shrink-0 md:border-border",
        isOpen
          ? "opacity-100 starting:opacity-0 max-md:translate-x-0 max-md:starting:translate-x-4 md:w-[clamp(20rem,48%,52rem)] md:border-l md:starting:w-0"
          : "pointer-events-none opacity-0 max-md:translate-x-4 md:w-0 md:border-l-0",
      )}
    >
      {shownTaskId && (
        <TaskSheetHeader
          taskId={shownTaskId}
          projectId={projectId}
          workspaceId={workspaceId}
          deleteHandle={deleteHandle}
          onOpenFullPage={handleOpenFullPage}
          onClose={onClose}
          closeButtonRef={closeButtonRef}
        />
      )}

      {shownTaskId && (
        <TaskShortcuts
          taskId={shownTaskId}
          projectId={projectId}
          workspaceId={workspaceId}
          enabled={Boolean(taskId)}
        />
      )}
      {shownTaskId && (
        <TaskDeleteDialog
          handle={deleteHandle}
          taskId={shownTaskId}
          onDeleted={onClose}
          shortcutEnabled={Boolean(taskId)}
        />
      )}
      {shownTaskId && (
        <div
          key={shownTaskId}
          className="flex min-h-0 flex-1 flex-col overflow-y-auto @3xl:flex-row @3xl:overflow-hidden"
        >
          <div className="min-w-0 flex-1 @3xl:overflow-y-auto">
            <TaskDetailsContent
              taskId={shownTaskId}
              projectId={projectId}
              workspaceId={workspaceId}
              className="px-5 pt-5 pb-10 @3xl:px-9 @3xl:pt-7"
              properties={
                <PropertyChips
                  taskId={shownTaskId}
                  projectId={projectId}
                  workspaceId={workspaceId}
                  className="pb-5 @3xl:hidden"
                />
              }
            />
          </div>
          <PropertiesRail
            taskId={shownTaskId}
            projectId={projectId}
            workspaceId={workspaceId}
            className="hidden w-73 shrink-0 overflow-y-auto border-border border-l @3xl:flex"
          />
        </div>
      )}
    </aside>
  );
}
