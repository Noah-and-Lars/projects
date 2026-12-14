// Placeholder until the timing is built (checkpoint 2): every moment shows the first model sheet.
import { SHEETS } from './sheets.js';
export function stateAt(t) { return { ...SHEETS[0], t, clock: t }; }
