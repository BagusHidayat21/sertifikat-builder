import { describe, expect, it } from "vitest";
import {
  canRedo,
  canUndo,
  createHistory,
  pushHistory,
  redoHistory,
  serializeEditorSnapshot,
  undoHistory,
  type EditorSnapshot,
} from "./history";

function makeSnapshot(x: number, isDragging = false): EditorSnapshot {
  return {
    certificateTextLayers: [
      {
        id: "name",
        x,
        y: 100,
        xPercent: x / 1000,
        yPercent: 0.1,
        fontSize: 32,
        color: "#000000",
        fontWeight: "bold",
        fontFamily: "Poppins",
        visible: true,
        isDragging,
      },
    ],
    scoreTextLayers: [],
    certificatePhotoLayers: [],
    scorePhotoLayers: [],
    certificateQRLayers: [],
    scoreQRLayers: [],
    printSettings: {},
  };
}

describe("editor history", () => {
  it("supports push, undo, redo, and clears future on new push", () => {
    let state = createHistory("s0");
    expect(canUndo(state)).toBe(false);
    expect(canRedo(state)).toBe(false);

    state = pushHistory(state, "s1");
    state = pushHistory(state, "s2");
    expect(state.present).toBe("s2");
    expect(canUndo(state)).toBe(true);
    expect(canRedo(state)).toBe(false);

    state = undoHistory(state);
    expect(state.present).toBe("s1");
    expect(canRedo(state)).toBe(true);

    state = redoHistory(state);
    expect(state.present).toBe("s2");
    expect(canRedo(state)).toBe(false);

    state = undoHistory(state);
    state = pushHistory(state, "s3");
    expect(state.present).toBe("s3");
    expect(canRedo(state)).toBe(false);
    expect(state.past).toEqual(["s0", "s1"]);
  });

  it("caps past history length to maxEntries", () => {
    let state = createHistory(0);
    for (let i = 1; i <= 5; i++) {
      state = pushHistory(state, i, 3);
    }
    expect(state.present).toBe(5);
    expect(state.past).toEqual([2, 3, 4]);
  });

  it("ignores ephemeral dragging/editing flags when serializing snapshots", () => {
    const idle = makeSnapshot(200, false);
    const dragging = makeSnapshot(200, true);
    const moved = makeSnapshot(250, false);

    expect(serializeEditorSnapshot(idle)).toBe(serializeEditorSnapshot(dragging));
    expect(serializeEditorSnapshot(idle)).not.toBe(serializeEditorSnapshot(moved));
  });
});
