import type { Kind, View } from './engine.ts';

export function isClassic(id: unknown): id is Kind {
  return id === 'durak' || id === 'rummy500' || id === 'yaniv';
}

export type ClassicLaunch = { kind: Kind; seats?: number };

export type ClassicRoomView = {
  game: View;
  /** Human seats use table member IDs, followed by null for each bot. */
  seats: (string | null)[];
  seat: number;
  host: boolean;
  revision: number;
};
