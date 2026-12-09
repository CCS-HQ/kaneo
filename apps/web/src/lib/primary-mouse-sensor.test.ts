import type { MouseEvent } from "react";
import { describe, expect, it, vi } from "vite-plus/test";
import { PrimaryMouseSensor } from "./primary-mouse-sensor";

describe("PrimaryMouseSensor", () => {
  const [{ handler }] = PrimaryMouseSensor.activators;

  it("activates on primary mouse button (button 0)", () => {
    const onActivation = vi.fn();
    const nativeEvent = new MouseEvent("mousedown", { button: 0 });
    const result = handler({ nativeEvent } as unknown as MouseEvent, {
      onActivation,
    });

    expect(result).toBe(true);
    expect(onActivation).toHaveBeenCalledWith({ event: nativeEvent });
  });

  it.each([1, 2, 3])("ignores non-primary mouse button (%i)", (button) => {
    const onActivation = vi.fn();
    const nativeEvent = new MouseEvent("mousedown", { button });
    const result = handler({ nativeEvent } as unknown as MouseEvent, {
      onActivation,
    });

    expect(result).toBe(false);
    expect(onActivation).not.toHaveBeenCalled();
  });
});
