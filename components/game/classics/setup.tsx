'use client';
import { useState } from 'react';
import { Bot, Users } from 'lucide-react';
import type { LibraryGame } from '@/lib/games/library-fixtures';
import { MAX_SEATS, type Kind, type State } from '@/lib/games/classics/engine';
import { isClassic, type ClassicLaunch } from '@/lib/games/classics/room';
import {
  PlayButton,
  SetupIntro,
  SetupShell,
  StartGameButton,
} from '../setup-box';
import { Segmented, SetupRow } from '../setup-row';
import { SetupOptions } from '../setup-pages';
import { Guide, Help } from './help';
export { isClassic };
export type ClassicChoice = { kind: Kind; seats: number; resume?: State };
export const saveKey = (kind: Kind) => 'gamehub.classics.v1.' + kind;
function read(id: string) {
  try {
    if (!isClassic(id)) return;
    const s = JSON.parse(
      localStorage.getItem(saveKey(id)) ?? 'null',
    ) as State | null;
    if (
      s?.kind === id &&
      s.winner === null &&
      s.hands?.length >= 2 &&
      s.hands.length <= MAX_SEATS
    )
      return s;
  } catch {
    /* Storage unavailable */
  }
}
export function ClassicSetupBox({
  game,
  table,
  onPlay,
}: {
  game: LibraryGame;
  table?: {
    players: string[];
    disabled: boolean;
    onLaunch: (v: ClassicLaunch) => Promise<void>;
  };
  onPlay?: (v: ClassicChoice) => void;
}) {
  const [saved] = useState(() => (table ? undefined : read(game.id)));
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);
  const humans = table?.players.length ?? 1;
  const [size, setSize] = useState(2);
  const seats = Math.max(size, humans);
  const bots = seats - humans;
  const kind = game.id;
  if (!isClassic(kind)) return null;
  return (
    <SetupShell game={game}>
      <SetupIntro game={game} />
      <SetupOptions className="classic-options">
        <SetupRow label="Players" Icon={Users}>
          <Segmented
            label="Players"
            className="seg-count"
            value={seats}
            options={Array.from({ length: MAX_SEATS - 1 }, (_, i) => ({
              value: i + 2,
              label: <b>{i + 2}</b>,
              disabled: i + 2 < humans,
            }))}
            onChange={setSize}
          />
        </SetupRow>
        <SetupRow label="Bots" Icon={Bot}>
          <Segmented
            label="Bots"
            className="seg-count"
            value={bots}
            options={Array.from({ length: MAX_SEATS }, (_, i) => ({
              value: i,
              label: <b>{i}</b>,
              disabled: humans + i < 2 || humans + i > MAX_SEATS,
            }))}
            onChange={(n) => setSize(humans + n)}
          />
        </SetupRow>
        <strong className="classic-count" aria-live="polite">
          {humans > MAX_SEATS
            ? 'Up to six players'
            : [
                table ? humans + (humans === 1 ? ' person' : ' people') : 'You',
                bots ? bots + (bots === 1 ? ' bot' : ' bots') : '',
              ]
                .filter(Boolean)
                .join(' + ')}
        </strong>
        <SetupRow label="Quick guide">
          <Guide kind={kind} onClick={() => setHelp(true)} />
        </SetupRow>
      </SetupOptions>
      <div className="setup-actions">
        {table ? (
          <PlayButton
            data-starts-game
            disabled={busy || table.disabled || humans > MAX_SEATS}
            onClick={() => {
              setBusy(true);
              void table
                .onLaunch({ kind, seats })
                .finally(() => setBusy(false));
            }}
          />
        ) : (
          <StartGameButton
            name={game.name}
            saved={!!saved}
            onLearn={() => setHelp(true)}
            onPlay={() => onPlay?.({ kind, seats })}
            onResume={() =>
              onPlay?.({
                kind,
                seats: saved?.hands.length ?? seats,
                resume: saved,
              })
            }
          />
        )}
      </div>
      <Help kind={kind} open={help} onClose={() => setHelp(false)} />
    </SetupShell>
  );
}
