import { useTranslation } from '../../i18n/useTranslation';
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
  useCallback,
} from 'react';
import { Handle, Position, useUpdateNodeInternals } from '@xyflow/react';
import { sides, type Side, type Role } from '../../engine/ports';

export type PortRoleMap = Map<string, Partial<Record<Side, Role>>>;

export interface PortRolesStore {
  get: (id: string) => Partial<Record<Side, Role>> | undefined;
  subscribe: (id: string, listener: () => void) => () => void;
}

export type PortRolesValue = PortRoleMap | PortRolesStore;

export const PortRoles = createContext<PortRolesValue>(new Map());
export const PortInternalsUpdate = createContext<((id: string) => void) | null>(null);
const positions = {
  left: Position.Left,
  right: Position.Right,
  top: Position.Top,
  bottom: Position.Bottom,
};

export function portSignature(roles?: Partial<Record<Side, Role>>): string {
  return sides.map((side) => roles?.[side] ?? '-').join();
}

export function diffPortRoleMaps(prev: PortRoleMap, next: PortRoleMap): string[] {
  const changed: string[] = [];
  const seen = new Set<string>();
  for (const [id, nextRoles] of next) {
    seen.add(id);
    if (portSignature(prev.get(id)) !== portSignature(nextRoles)) {
      changed.push(id);
    }
  }
  for (const [id, prevRoles] of prev) {
    if (!seen.has(id) && portSignature(prevRoles) !== '-,-,-,-') {
      changed.push(id);
    }
  }
  return changed;
}

export function createPortRolesStore(initial: PortRoleMap = new Map()) {
  let rolesMap = initial;
  const listeners = new Map<string, Set<() => void>>();

  return {
    get: (id: string) => rolesMap.get(id),
    subscribe: (id: string, listener: () => void) => {
      let set = listeners.get(id);
      if (!set) {
        set = new Set();
        listeners.set(id, set);
      }
      set.add(listener);
      return () => {
        set?.delete(listener);
        if (set?.size === 0) listeners.delete(id);
      };
    },
    setRoles: (next: PortRoleMap) => {
      rolesMap = next;
    },
    notify: (ids: string[]) => {
      for (const id of ids) {
        listeners.get(id)?.forEach((fn) => fn());
      }
    },
  };
}

export function NodePorts({ id, readOnly = false }: { id: string; readOnly?: boolean }) {
  const { t } = useTranslation();
  const source = useContext(PortRoles);
  const subscribe = useCallback(
    (notify: () => void) => ('subscribe' in source ? source.subscribe(id, notify) : () => {}),
    [source, id]
  );
  const getSignature = () => portSignature(source.get(id));
  const signature = useSyncExternalStore(subscribe, getSignature);
  const roles = source.get(id);
  const update = useUpdateNodeInternals();
  const enqueueUpdate = useContext(PortInternalsUpdate) ?? update;
  const previous = useRef({ id, signature });
  useLayoutEffect(() => {
    // React Flow's ResizeObserver measures mounts. Only an in-place role
    // change (source/target class) needs a forced pass.
    if (previous.current.id === id && previous.current.signature !== signature) enqueueUpdate(id);
    previous.current = { id, signature };
  }, [id, signature, enqueueUpdate]);

  return (
    <>
      {sides.map((side) => {
        const role = roles?.[side];
        return (
          <Handle
            key={side}
            id={side}
            position={positions[side]}
            type={role === 'in' ? 'target' : 'source'}
            isConnectable={!readOnly}
            title={role === 'in' ? t('Вход') : role === 'out' ? t('Выход') : t('Свободная точка')}
            className={`!w-2.5 !h-2.5 !border-2 !border-white dark:!border-zinc-900 ${
              role === 'in'
                ? '!bg-sky-500 !rounded-full'
                : role === 'out'
                  ? '!bg-amber-500 !rounded-sm'
                  : '!bg-zinc-400 !rounded-full'
            } ${readOnly ? '!pointer-events-none' : ''}`}
          />
        );
      })}
    </>
  );
}
