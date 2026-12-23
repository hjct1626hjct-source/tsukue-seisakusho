import { cloneSpec, type GameSpec } from "@/game-core";

/**
 * Pure immutable Undo/Redo history stack helper.
 * Live slider drags & canvas pointermove only update `previewSpec`;
 * `commitHistorySnapshot` pushes exactly ONE entry on pointerup / submit.
 */
export interface SpecHistoryState {
  committed: GameSpec;
  preview: GameSpec;
  undoStack: GameSpec[];
  redoStack: GameSpec[];
}

const MAX_HISTORY = 32;

export function createHistoryState(initial: GameSpec): SpecHistoryState {
  const snap = cloneSpec(initial);
  return {
    committed: snap,
    preview: cloneSpec(snap),
    undoStack: [],
    redoStack: [],
  };
}

export function previewSpecChange(
  state: SpecHistoryState,
  nextPreview: GameSpec
): SpecHistoryState {
  return {
    ...state,
    preview: cloneSpec(nextPreview),
  };
}

export function commitSpecChange(
  state: SpecHistoryState,
  nextCommitted: GameSpec
): SpecHistoryState {
  const prevJson = JSON.stringify(state.committed);
  const nextJson = JSON.stringify(nextCommitted);
  if (prevJson === nextJson) {
    return {
      ...state,
      preview: cloneSpec(state.committed),
    };
  }
  const undoStack = [...state.undoStack, cloneSpec(state.committed)];
  if (undoStack.length > MAX_HISTORY) undoStack.shift();
  const snap = cloneSpec(nextCommitted);
  return {
    committed: snap,
    preview: cloneSpec(snap),
    undoStack,
    redoStack: [],
  };
}

export function undoSpec(state: SpecHistoryState): SpecHistoryState {
  if (state.undoStack.length === 0) return state;
  const previous = state.undoStack[state.undoStack.length - 1]!;
  return {
    committed: cloneSpec(previous),
    preview: cloneSpec(previous),
    undoStack: state.undoStack.slice(0, -1),
    redoStack: [...state.redoStack, cloneSpec(state.committed)],
  };
}

export function redoSpec(state: SpecHistoryState): SpecHistoryState {
  if (state.redoStack.length === 0) return state;
  const next = state.redoStack[state.redoStack.length - 1]!;
  return {
    committed: cloneSpec(next),
    preview: cloneSpec(next),
    undoStack: [...state.undoStack, cloneSpec(state.committed)],
    redoStack: state.redoStack.slice(0, -1),
  };
}
