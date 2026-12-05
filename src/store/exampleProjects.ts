/// <reference types="vite/client" />

import { importProjectFromJSON } from '../engine/exporter';
import binaryCopy from './examples/binary-copy.json?raw';
import normalizedIncrement from './examples/normalized-increment.json?raw';

export const EXAMPLE_PROJECTS = [binaryCopy, normalizedIncrement].map(importProjectFromJSON);
