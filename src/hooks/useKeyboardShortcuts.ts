import { useEffect } from 'react';
import { isPlaybackActive, useTuringStore } from '../store/useTuringStore';

const tapeStripSelector = '[data-tape-strip]';
const enterControlSelector = 'button, a[href], [role="button"]';

function isEnterKey(event: KeyboardEvent): boolean {
  return event.key === 'Enter' || event.code === 'Enter' || event.code === 'NumpadEnter';
}

function isUnmodified(event: KeyboardEvent): boolean {
  return !event.isComposing && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
}

export function isPlaybackNavigationKey(event: KeyboardEvent): boolean {
  return (
    isUnmodified(event) && (event.code === 'KeyQ' || event.code === 'KeyE' || isEnterKey(event))
  );
}

function isEditorHistoryKey(event: KeyboardEvent): boolean {
  return isUnmodified(event) && (event.code === 'KeyU' || event.code === 'KeyR');
}

function getTapeDirection(event: KeyboardEvent): number {
  if (event.key === 'ArrowLeft' || event.code === 'ArrowLeft') return -1;
  if (event.key === 'ArrowRight' || event.code === 'ArrowRight') return 1;
  return 0;
}

export function handleDebuggerKeyboardShortcut(
  e: KeyboardEvent,
  store = useTuringStore.getState(),
  fromClickedControl = false
): boolean {
  if (e.defaultPrevented) return false;
  const target = e.target as HTMLElement | null;
  if (
    (store.isExportModalOpen || store.isSettingsModalOpen || store.isSubMachineModalOpen) &&
    target?.closest?.('[aria-modal="true"]')
  ) {
    return false;
  }
  const hasBlockingOverlay =
    store.isRuleModalOpen ||
    store.isAlphabetModalOpen ||
    store.isSubMachineModalOpen ||
    store.isExportModalOpen ||
    store.isSettingsModalOpen ||
    store.isSessionDrawerOpen ||
    store.confirmModal !== null;

  const inTapeStrip = Boolean(target?.closest?.(tapeStripSelector));
  const inInspectorDropdown = Boolean(target?.closest?.('[data-inspector-dropdown]'));
  const inExecutionView = Boolean(target?.closest?.('[data-execution-view]'));
  const isEditingText = Boolean(
    target?.closest?.('input, textarea, select') || target?.isContentEditable
  );
  const enterOnEmptyTapeInput =
    isEnterKey(e) && Boolean(target?.closest?.('[data-empty-tape-input]'));
  const playbackActive = isPlaybackActive(store);

  if (inExecutionView && isEnterKey(e) && target?.closest?.(enterControlSelector)) return false;

  if (
    store.keyboardShortcutsEnabled &&
    !hasBlockingOverlay &&
    !inInspectorDropdown &&
    (!isEditingText || enterOnEmptyTapeInput) &&
    isPlaybackNavigationKey(e)
  ) {
    if (e.code === 'KeyQ') {
      e.preventDefault();
      store.stepBack();
    } else if (e.code === 'KeyE') {
      e.preventDefault();
      if (playbackActive) store.pauseRunning();
      store.stepForward();
    } else {
      // Keep Enter available on controls reached by keyboard navigation.
      if (!playbackActive && !fromClickedControl && target?.closest?.(enterControlSelector))
        return false;
      e.preventDefault();
      if (
        !e.repeat &&
        (playbackActive || (store.runtime.status !== 'halted' && store.runtime.status !== 'error'))
      ) {
        store.toggleRunning();
      }
    }
    return true;
  }

  if (inExecutionView && e.key !== 'Escape') return false;

  // During playback, only the dedicated playback keys should affect the workspace.
  if (playbackActive) {
    if (!isEditingText && !hasBlockingOverlay && e.code === 'Space') {
      e.preventDefault();
      return true;
    }
    return false;
  }

  if (
    store.keyboardShortcutsEnabled &&
    !hasBlockingOverlay &&
    !inInspectorDropdown &&
    !isEditingText &&
    !inTapeStrip &&
    isEditorHistoryKey(e)
  ) {
    e.preventDefault();
    if (e.code === 'KeyU') store.undoEditor();
    else store.redoEditor();
    return true;
  }

  if ((e.code === 'Escape' || e.key === 'Escape') && store.isInspectorOpen && !hasBlockingOverlay) {
    const inExternalInput = !inInspectorDropdown && (isEditingText || inTapeStrip);
    if (!inExternalInput) {
      e.preventDefault();
      store.setInspectorOpen(false);
      return true;
    }
  }

  // Tape editing owns its own arrow and delete keys, but Escape remains the
  // global reset shortcut even while the tape has keyboard focus.
  if (
    (e.code === 'Escape' || e.key === 'Escape') &&
    inTapeStrip &&
    !hasBlockingOverlay &&
    store.keyboardShortcutsEnabled
  ) {
    e.preventDefault();
    store.resetExecution();
    return true;
  }

  if (isEditingText || inTapeStrip) return false;

  if (
    (e.ctrlKey || e.metaKey) &&
    !e.altKey &&
    !e.shiftKey &&
    !hasBlockingOverlay &&
    !inInspectorDropdown
  ) {
    if (e.code === 'KeyC' && store.copySelectedNodes()) {
      e.preventDefault();
      return true;
    }
    if (e.code === 'KeyV' && store.pasteSelectedNodes()) {
      e.preventDefault();
      return true;
    }
  }

  // Editor Undo / Redo: Ctrl+Z / Cmd+Z, Ctrl+Shift+Z / Cmd+Shift+Z, Ctrl+Y
  if ((e.ctrlKey || e.metaKey) && !e.altKey) {
    if (e.code === 'KeyZ') {
      e.preventDefault();
      if (e.shiftKey) {
        store.redoEditor();
      } else {
        store.undoEditor();
      }
      return true;
    }
    if (e.code === 'KeyY' && !e.shiftKey) {
      e.preventDefault();
      store.redoEditor();
      return true;
    }
  }

  // Delete / Backspace: Remove currently selected node or edge (when no modal/drawer blocks the editor)
  const blocksGraphDelete = hasBlockingOverlay || inInspectorDropdown;

  const isDeleteKey =
    e.code === 'Delete' || e.code === 'Backspace' || e.key === 'Delete' || e.key === 'Backspace';

  if (isDeleteKey && !e.ctrlKey && !e.metaKey && !e.altKey && !blocksGraphDelete) {
    const project = store.getActiveProject();
    const selectedNodes = project.nodes.filter((node) => node.selected).map((node) => node.id);
    const selectedEdges = project.edges.filter((edge) => edge.selected).map((edge) => edge.id);
    if (
      ((selectedNodes.length || selectedEdges.length) &&
        !store.selectedNodeId &&
        !store.selectedEdgeId) ||
      selectedNodes.length > 1 ||
      (selectedNodes.length > 0 && selectedEdges.length > 0)
    ) {
      e.preventDefault();
      store.deleteGraphElements(selectedNodes, selectedEdges);
      return true;
    }
    if (store.selectedNodeId) {
      e.preventDefault();
      store.deleteNode(store.selectedNodeId);
      store.setSelectedNodeId(null);
      store.setSelectedEdgeId(null);
      return true;
    }
    if (store.selectedEdgeId) {
      e.preventDefault();
      store.onEdgesChange([{ type: 'remove', id: store.selectedEdgeId }]);
      store.setSelectedEdgeId(null);
      return true;
    }
  }

  if (!store.keyboardShortcutsEnabled) return false;

  const tapeDirection = getTapeDirection(e);
  if (tapeDirection && isUnmodified(e) && !hasBlockingOverlay && !inInspectorDropdown) {
    e.preventDefault();
    store.setHeadPosition(store.runtime.headPosition + tapeDirection);
    document.querySelector<HTMLElement>(tapeStripSelector)?.focus({ preventScroll: true });
    return true;
  }

  // Space: Step forward (Shift+Space: Step back)
  if (e.code === 'Space') {
    e.preventDefault();
    if (e.shiftKey) {
      store.stepBack();
    } else {
      store.stepForward();
    }
    return true;
  }

  // Escape: Reset execution
  if ((e.code === 'Escape' || e.key === 'Escape') && !hasBlockingOverlay) {
    e.preventDefault();
    store.resetExecution();
    return true;
  }

  return false;
}

export function useKeyboardShortcuts(): void {
  useEffect(() => {
    if (typeof window === 'undefined') return;

    let clickedControl: Element | null = null;
    const handleClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element)) return;
      clickedControl = e.detail > 0 ? e.target.closest(enterControlSelector) : null;

      const focused = document.activeElement;
      if (
        focused instanceof HTMLElement &&
        focused.matches(tapeStripSelector) &&
        !focused.contains(e.target)
      ) {
        focused.blur();
      }
    };
    const clearClickedControl = () => {
      clickedControl = null;
    };

    // Handle tape arrows and Enter before React Flow can handle them on a focused node.
    const handleNavigationKey = (e: KeyboardEvent) => {
      if (!isEnterKey(e) && !getTapeDirection(e)) return;
      const fromClickedControl =
        clickedControl !== null &&
        e.target instanceof Element &&
        clickedControl === e.target.closest(enterControlSelector);
      if (handleDebuggerKeyboardShortcut(e, useTuringStore.getState(), fromClickedControl)) {
        e.stopPropagation();
      }
    };
    const listener = (e: KeyboardEvent) => {
      if (isEnterKey(e) || getTapeDirection(e)) return;
      handleDebuggerKeyboardShortcut(e);
    };

    window.addEventListener('click', handleClick, true);
    window.addEventListener('focusout', clearClickedControl);
    window.addEventListener('keydown', handleNavigationKey, true);
    window.addEventListener('keydown', listener);
    return () => {
      window.removeEventListener('click', handleClick, true);
      window.removeEventListener('focusout', clearClickedControl);
      window.removeEventListener('keydown', handleNavigationKey, true);
      window.removeEventListener('keydown', listener);
    };
  }, []);
}
