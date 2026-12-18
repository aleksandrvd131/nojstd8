import { createContext } from 'react';

export const ReadOnlyDiagram = createContext<{
  nodeId?: string;
  edgeId?: string;
  ruleId?: string;
} | null>(null);
