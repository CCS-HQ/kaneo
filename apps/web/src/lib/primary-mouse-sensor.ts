import { MouseSensor, type MouseSensorOptions } from "@dnd-kit/core";
import type { MouseEvent } from "react";

const PRIMARY_BUTTON = 0;

export class PrimaryMouseSensor extends MouseSensor {
  static override activators = [
    {
      eventName: "onMouseDown" as const,
      handler: (
        { nativeEvent: event }: MouseEvent,
        { onActivation }: MouseSensorOptions,
      ) => {
        if (event.button !== PRIMARY_BUTTON) {
          return false;
        }

        onActivation?.({ event });
        return true;
      },
    },
  ];
}
