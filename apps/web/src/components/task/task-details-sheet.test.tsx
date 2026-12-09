import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import TaskDetailsSheet from "./task-details-sheet";

const navigateMock = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigateMock,
}));

vi.mock("./header/task-sheet-header", () => ({
  TaskSheetHeader: ({ onClose }: { onClose: () => void }) => (
    <div data-testid="task-sheet-header">
      <button type="button" onClick={onClose}>
        Close
      </button>
    </div>
  ),
}));

vi.mock("./task-shortcuts", () => ({
  TaskShortcuts: () => null,
}));

vi.mock("./task-delete-dialog", () => ({
  default: () => null,
}));

vi.mock("./task-details-content", () => ({
  default: ({
    taskId,
    properties,
  }: {
    taskId: string;
    properties?: React.ReactNode;
  }) => (
    <div data-testid="task-details-content">
      <span>{taskId}</span>
      {properties}
    </div>
  ),
}));

vi.mock("./properties/property-chips", () => ({
  PropertyChips: () => <div data-testid="property-chips" />,
}));

vi.mock("./properties/properties-rail", () => ({
  PropertiesRail: () => <div data-testid="properties-rail" />,
}));

afterEach(() => {
  cleanup();
  navigateMock.mockReset();
});

describe("TaskDetailsSheet", () => {
  it("renders nothing when taskId is undefined", () => {
    const { container } = render(
      <TaskDetailsSheet
        taskId={undefined}
        projectId="project-1"
        workspaceId="workspace-1"
        onClose={vi.fn()}
      />,
    );

    expect(container.firstChild).toBeNull();
    expect(
      document.querySelector('[data-slot="task-details-panel"]'),
    ).toBeNull();
  });

  it("renders an inline aside panel with no backdrop or dialog role when open", () => {
    render(
      <TaskDetailsSheet
        taskId="task-1"
        projectId="project-1"
        workspaceId="workspace-1"
        onClose={vi.fn()}
      />,
    );

    const panel = document.querySelector('[data-slot="task-details-panel"]');
    expect(panel).not.toBeNull();
    expect(panel?.tagName).toBe("ASIDE");
    expect(panel).toHaveAttribute("data-state", "open");
    expect(panel).toHaveAttribute("data-task-view");
    expect(panel).toHaveAttribute("data-shortcuts", "allow");
    expect(document.querySelector('[data-slot="sheet-backdrop"]')).toBeNull();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByText("task-1")).toBeVisible();
  });

  it("calls onClose when pressing Escape on document", () => {
    const onClose = vi.fn();
    render(
      <TaskDetailsSheet
        taskId="task-1"
        projectId="project-1"
        workspaceId="workspace-1"
        onClose={onClose}
      />,
    );

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("does not call onClose on Escape when an open overlay exists", () => {
    const onClose = vi.fn();
    render(
      <>
        <div data-slot="popover-popup" />
        <TaskDetailsSheet
          taskId="task-1"
          projectId="project-1"
          workspaceId="workspace-1"
          onClose={onClose}
        />
      </>,
    );

    fireEvent.keyDown(document, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("does not call onClose on Escape when focused inside an input", () => {
    const onClose = vi.fn();
    render(
      <>
        <input aria-label="Search" />
        <TaskDetailsSheet
          taskId="task-1"
          projectId="project-1"
          workspaceId="workspace-1"
          onClose={onClose}
        />
      </>,
    );

    const input = screen.getByLabelText("Search");
    input.focus();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });
});
