'use client';
import { useEffect, useRef, useState } from 'react';
import { api, ApiError, returnPath } from '@/lib/online/client';
import type { Move } from '@/lib/games/classics/engine';
import type { ClassicRoomView } from '@/lib/games/classics/room';
import { titles } from './help';
import { useRoomTable } from '../../online/room-table';
import { TableManager } from '../table-manager';
import { useBoardLeave } from '../use-board-leave';
import { LeaveDialog, useLeaveDialog } from '../leave-dialog';
import { recordCompletedGame } from '../play-experience';
import { ClassicBoard } from './board';

export default function ClassicRoom({ token }: { token: string }) {
  const path = '/api/classics/' + token;
  const [view, setView] = useState<ClassicRoomView | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const pending = useRef<Promise<void> | null>(null);
  const leaving = useLeaveDialog(() => pending.current ?? Promise.resolve());
  const over = !!view && view.game.winner !== null;
  const recorded = useRef(false);
  const ask = (allow: () => void) =>
    leaving.ask(() => {
      allow();
      window.location.assign(returnPath());
    }, true);
  const allow = useBoardLeave(!!view && !over, ask);
  const room = useRoomTable((destination) => {
    allow();
    window.location.assign(destination);
  });

  useEffect(() => {
    if (view && over && !recorded.current) {
      recorded.current = true;
      recordCompletedGame(titles[view.game.kind]);
    }
  }, [over, view]);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const next = await api<ClassicRoomView>(path);
        if (stopped) return;
        // Leave the same hand instance in place while players select a meld.
        setView((old) =>
          old &&
          (next.revision < old.revision ||
            (next.revision === old.revision &&
              old.host === next.host &&
              old.game.names.every((name, i) => name === next.game.names[i])))
            ? old
            : next,
        );
        setError('');
      } catch (e) {
        if (stopped) return;
        if (e instanceof ApiError && [401, 403, 404, 410].includes(e.status)) {
          setView(null);
          setError(e.message);
          return;
        }
        setError('Reconnecting…');
      }
      timer = setTimeout(poll, document.hidden ? 4000 : 850);
    }
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [path]);

  function submit(move: Move) {
    if (!view || pending.current) return;
    setBusy(true);
    pending.current = api<ClassicRoomView>(path + '/commands', {
      move,
      revision: view.revision,
    })
      .then((next) => {
        setView((old) => (old && old.revision > next.revision ? old : next));
        setError('');
      })
      .catch((e) =>
        setError(e instanceof ApiError ? e.message : 'Reconnecting…'),
      )
      .finally(() => {
        pending.current = null;
        setBusy(false);
      });
  }

  if (!view)
    return (
      <main className="startup-loading" aria-busy={!error}>
        {error && (
          <>
            <span role="alert">{error}</span>
            <a href={returnPath()}>Back</a>
          </>
        )}
      </main>
    );
  // Keep the lobby identity for each human. Bots appear at the table
  // with the shared bot icon and cannot be made admin.
  const table = room.table && {
    ...room.table,
    members: [
      ...room.table.members.map((m) =>
        view.seats.includes(m.id) ? m : { ...m, name: m.name + ' · lobby' },
      ),
      ...view.seats.flatMap((id, seat) =>
        id === null
          ? [
              {
                id: 'classic-bot-' + seat,
                name: view.game.names[seat],
                bot: true,
                connected: true,
                host: false,
                seat,
              },
            ]
          : [],
      ),
    ],
  };
  return (
    <div className="app at-table classics">
      <ClassicBoard
        game={view.game}
        seat={view.seat}
        host={view.host}
        onMove={submit}
        busy={busy}
        onExit={() =>
          over ? window.location.assign(returnPath()) : ask(allow)
        }
      />
      {table && (
        <TableManager
          table={table}
          connected={!room.error}
          disabled={busy || room.busy || room.retry}
          dispatch={room.dispatch}
          error={room.error}
        />
      )}
      {(error || room.error) && (
        <div
          role="alert"
          className="online-notice"
          style={{
            position: 'fixed',
            top: '12%',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 41,
          }}
        >
          {error || room.error}
          {room.retry && (
            <button onClick={() => void room.dispatch()}>Retry</button>
          )}
        </div>
      )}
      <LeaveDialog
        state={leaving}
        title="Leave the match?"
        saved="Your hand is saved at the table."
        leavesPage
      />
    </div>
  );
}
