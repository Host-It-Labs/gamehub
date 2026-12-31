'use client';
import { useState, useEffect, useCallback } from 'react';
import { bot, create, play, view } from '@/lib/games/classics/engine';
import { useBoardLeave } from '../use-board-leave';
import { LeaveDialog, useLeaveDialog } from '../leave-dialog';
import { recordCompletedGame } from '../play-experience';
import { ClassicBoard } from './board';
import { saveKey, type ClassicChoice } from './setup';
import { titles } from './help';

export default function ClassicSolo({
  choice,
  onExit,
}: {
  choice: ClassicChoice;
  onExit: () => void;
}) {
  const [state, setState] = useState(
    () =>
      choice.resume ??
      create(choice.kind, [
        'You',
        ...Array.from({ length: choice.seats - 1 }, (_, i) => 'Bot ' + (i + 1)),
      ]),
  );
  const [saved, setSaved] = useState(true);
  const leaving = useLeaveDialog();
  const done = state.winner !== null;
  const persist = useCallback(() => {
    try {
      if (done) localStorage.removeItem(saveKey(state.kind));
      else localStorage.setItem(saveKey(state.kind), JSON.stringify(state));
      return true;
    } catch {
      return false;
    }
  }, [state, done]);
  useEffect(() => {
    persist();
    if (done) {
      recordCompletedGame(titles[state.kind]);
      return;
    }
    if (state.roundOver || state.turn === 0) return;
    const timer = setTimeout(
      () => setState(play(state, bot(state))),
      state.names.length > 2 ? 510 : 850,
    );
    return () => clearTimeout(timer);
  }, [state, done, persist]);
  function exit(allow?: () => void) {
    const leave = () => {
      allow?.();
      onExit();
    };
    if (done) leave();
    else {
      setSaved(persist());
      leaving.ask(leave);
    }
  }
  useBoardLeave(true, exit);
  return (
    <>
      <ClassicBoard
        game={view(state, 0)}
        seat={0}
        onMove={(m) => setState(play(state, m))}
        onExit={() => exit()}
      />
      <LeaveDialog
        state={leaving}
        title={'Leave ' + titles[state.kind] + '?'}
        saved={
          saved
            ? 'Your match is saved on this device.'
            : 'Storage unavailable. Leaving will lose this hand.'
        }
      />
    </>
  );
}
