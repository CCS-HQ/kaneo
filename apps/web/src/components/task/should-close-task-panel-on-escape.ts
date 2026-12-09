import { isEditableTarget } from "@/lib/shortcuts/registry";

const OVERLAY_SELECTOR = [
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[role="menu"]',
  '[role="listbox"]',
  '[data-slot="dialog-popup"]',
  '[data-slot="alert-dialog-popup"]',
  '[data-slot="sheet-popup"]',
  '[data-slot="menu-popup"]',
  '[data-slot="select-popup"]',
  '[data-slot="combobox-popup"]',
  '[data-slot="autocomplete-popup"]',
  '[data-slot="popover-popup"]',
  '[data-slot="command-dialog-popup"]',
  '[data-slot="preview-card-content"]',
].join(",");

function hasOpenOverlay(root: ParentNode): boolean {
  for (const overlay of root.querySelectorAll(OVERLAY_SELECTOR)) {
    if (overlay.hasAttribute("data-closed")) continue;
    if (overlay.closest("[hidden]")) continue;
    return true;
  }
  return false;
}

export function shouldCloseTaskPanelOnEscape(
  event: KeyboardEvent,
  root: ParentNode = document,
): boolean {
  if (event.key !== "Escape" || event.defaultPrevented) return false;
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) {
    return false;
  }
  if (isEditableTarget(event.target)) return false;

  return !hasOpenOverlay(root);
}
