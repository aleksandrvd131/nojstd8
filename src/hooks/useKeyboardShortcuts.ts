import { useEffect } from 'react';
import { isPlaybackActive, useTuringStore } from '../store/useTuringStore';

function isEnterKey(event: KeyboardEvent): boolean {
  return event.key === 'Enter' || event.code === 'Enter' || event.code === 'NumpadEnter';
}

function isUnmodified(event: KeyboardEvent): boolean {
  return !event.isComposing && !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
}

export function isPlaybackNavigationKey(event: KeyboardEvent): boolean {
  return isUnmodified(event) && (event.code === 'KeyQ' || event.code === 'KeyE' || isEnterKey(event));
}

export function isEditorHistoryKey(event: KeyboardEvent): boolean {
  return isUnmodified(event) && (event.code === 'KeyU' || event.code === 'KeyR');
}

export function handleDebuggerKeyboardShortcut(
  e: KeyboardEvent,
  store = useTuringStore.getState()
): boolean {
  if (e.defaultPrevented) return false;
  const target = e.target as HTMLElement | null;
  if ((store.isExportModalOpen || store.isSettingsModalOpen) && target?.closest?.('[aria-modal="true"]')) {
    return false;
  }
  const hasBlockingOverlay =
    store.isRuleModalOpen ||
    store.isAlphabetModalOpen ||
    store.isExportModalOpen ||
    store.isSettingsModalOpen ||
    store.isSessionDrawerOpen ||
    store.confirmModal !== null;

  const inTapeStrip = Boolean(target?.closest?.('[data-tape-strip]'));
  const inInspectorDropdown = Boolean(target?.closest?.('[data-inspector-dropdown]'));
  const isEditingText = Boolean(target?.closest?.('input, textarea, select') || target?.isContentEditable);
  const enterOnEmptyTapeInput = isEnterKey(e) && Boolean(target?.closest?.('[data-empty-tape-input]'));
  const playbackActive = isPlaybackActive(store);

  if (
    store.keyboardShortcutsEnabled && !hasBlockingOverlay && !inInspectorDropdown &&
    (!isEditingText || enterOnEmptyTapeInput) && isPlaybackNavigationKey(e)
  ) {
    if (e.code === 'KeyQ') {
      e.preventDefault();
      store.stepBack();
    } else if (e.code === 'KeyE') {
      e.preventDefault();
      if (playbackActive) store.pauseRunning();
      store.stepForward();
    } else {
      // When paused, preserve Enter activation for focused buttons and links.
      if (!playbackActive && target?.closest?.('button, a[href], [role="button"]')) return false;
      e.preventDefault();
      if (!e.repeat && (playbackActive || (store.runtime.status !== 'halted' && store.runtime.status !== 'error'))) {
        store.toggleRunning();
      }
    }
    return true;
  }

  // During playback, only the dedicated playback keys should affect the workspace.
  if (playbackActive) {
    if (!isEditingText && !hasBlockingOverlay && e.code === 'Space') {
      e.preventDefault();
      return true;
    }
    return false;
  }

  if (
    store.keyboardShortcutsEnabled && !hasBlockingOverlay && !inInspectorDropdown && !isEditingText &&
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
  if ((e.code === 'Escape' || e.key === 'Escape') &&
      inTapeStrip && !hasBlockingOverlay &&
      store.keyboardShortcutsEnabled) {
    e.preventDefault();
    store.resetExecution();
    return true;
  }

  if (isEditingText || inTapeStrip) return false;

  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && !hasBlockingOverlay &&
      !inInspectorDropdown) {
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
    e.code === 'Delete' ||
    e.code === 'Backspace' ||
    e.key === 'Delete' ||
    e.key === 'Backspace';

  if (isDeleteKey && !e.ctrlKey && !e.metaKey && !e.altKey && !blocksGraphDelete) {
    const project = store.getActiveProject();
    const selectedNodes = project.nodes.filter((node) => node.selected).map((node) => node.id);
    const selectedEdges = project.edges.filter((edge) => edge.selected).map((edge) => edge.id);
    if ((selectedNodes.length || selectedEdges.length) && !store.selectedNodeId && !store.selectedEdgeId ||
        selectedNodes.length > 1 || (selectedNodes.length > 0 && selectedEdges.length > 0)) {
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

  // Right Arrow: Step forward
  if (e.code === 'ArrowRight' && !e.altKey) {
    e.preventDefault();
    store.stepForward();
    return true;
  }

  // Left Arrow: Step back
  if (e.code === 'ArrowLeft' && !e.altKey) {
    e.preventDefault();
    store.stepBack();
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
  const keyboardShortcutsEnabled = useTuringStore((s) => s.keyboardShortcutsEnabled);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const listener = (e: KeyboardEvent) => {
      handleDebuggerKeyboardShortcut(e);
    };

    window.addEventListener('keydown', listener);
    return () => window.removeEventListener('keydown', listener);
  }, [keyboardShortcutsEnabled]);
}
