// The running order (filled in at checkpoint 2). For now every moment shows the opening sheet.
import { SHEETS } from './sheets.js';
export function stateAt(t) { return { ...SHEETS[0], t, spin: t * 6 }; }
