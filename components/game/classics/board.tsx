'use client';
import { useState, type CSSProperties } from 'react';
import { Crown, Layers, Shield, Undo2 } from 'lucide-react';
import type { Card, Move, View } from '@/lib/games/classics/engine';
import { GameNavigation } from '../game-navigation';
import { Guide, Help, titles } from './help';
import './board.css';

const suit = (c: number) => '♣♦♥♠'[Math.floor(c / 13) % 4];
const rank = (c: number) =>
  ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'][c % 13];
const label = (c: number) => (c < 0 ? 'Hidden card' : rank(c) + suit(c));
const pipRows = [
  '1',
  '101',
  '111',
  '202',
  '212',
  '222',
  '2122',
  '21212',
  '22122',
  '212212',
];
function Face({ c }: { c: Card }) {
  if (c < 0) return <span className="cc-card cc-back" aria-hidden="true" />;
  const corner = (
    <span>
      {rank(c)}
      <br />
      {suit(c)}
    </span>
  );
  const rows = pipRows[c % 13];
  return (
    <span
      className="cc-card"
      data-red={/[♦♥]/.test(suit(c))}
      aria-label={label(c)}
    >
      {corner}
      <strong data-ace={c % 13 === 0}>
        {rows ? (
          Array.from(rows, (n, i) => (
            <i
              key={i}
              style={{
                transform: i >= rows.length / 2 ? 'rotate(180deg)' : undefined,
              }}
            >
              {suit(c).repeat(+n)}
            </i>
          ))
        ) : (
          <>
            <Crown />
            {rank(c)}
            {suit(c)}
            <Crown />
          </>
        )}
      </strong>
      {corner}
    </span>
  );
}
const total = (hand: Card[]) =>
  hand.reduce((n, c) => n + Math.min((c % 13) + 1, 10), 0);
const actions: Record<string, string> = {
  attack: 'Attack',
  throw: 'Add',
  defend: 'Defend',
  draw: 'Draw',
  drop: 'Drop',
  play: 'Meld / Discard',
  end: '',
};
export function ClassicBoard({
  game: g,
  seat,
  onExit,
  onMove,
  busy = false,
  host = true,
}: {
  game: View;
  seat: number;
  onExit: () => void;
  onMove: (m: Move) => void;
  busy?: boolean;
  host?: boolean;
}) {
  const [help, setHelp] = useState(false);
  const [selected, setSelected] = useState<Card[]>([]);
  const hand = g.hands[seat];
  const multi = g.names.length > 2;
  const other = g.hands[seat === 0 ? 1 : 0];
  const durak = g.kind === 'durak',
    rummy = g.kind === 'rummy500',
    yaniv = g.kind === 'yaniv';
  const legal = busy ? [] : g.moves;
  const move = (type: string, target?: number) =>
    legal.find((m) => m.type === type && m.target === target);
  const matches = legal.filter(
    (m) =>
      m.cards?.length === selected.length &&
      selected.every((c) => m.cards!.includes(c)),
  );
  const send = (m?: Move) => {
    if (m) {
      setSelected([]);
      onMove(m);
    }
  };
  const act = (m: Move | undefined, text: string) =>
    m && (
      <button className="cc-act" onClick={() => send(m)}>
        {text}
      </button>
    );
  const pairs = g.pairs.length ? g.pairs : (g.previous ?? []);
  const ended = g.winner !== null;
  const trump = g.trump === undefined ? undefined : suit(g.trump);
  const myTurn = g.turn === seat && !g.roundOver;
  const result =
    g.winner === -1
      ? 'Draw'
      : ended
        ? g.winners.includes(seat)
          ? 'You win'
          : durak && multi
            ? 'You lose'
            : g.names[g.winner!] + ' wins'
        : yaniv
          ? g.last
          : 'Hand ' + g.round;
  return (
    <main className="cc-table" data-kind={g.kind}>
      <GameNavigation
        name={titles[g.kind]}
        onBack={onExit}
        menu={{ onLeave: onExit, onRules: () => setHelp(true) }}
      />
      <div className="cc-players" data-multi={multi}>
        {g.names.map((name, i) => (
          <div
            key={i}
            data-out={g.eliminated.includes(i)}
            data-self={i === seat}
            data-active={!g.roundOver && i === g.turn}
            title={name}
          >
            <b>{i === seat ? 'You' : name}</b>
            {durak ? (
              <>
                {g.defender === i && !g.roundOver ? (
                  <Shield aria-label="Defender" size={15} />
                ) : (
                  <Layers size={15} />
                )}
                {g.hands[i].length}
              </>
            ) : (
              <strong>
                {g.scores[i]}
                {rummy && !g.roundOver && g.banked[i] > 0 && (
                  <small> +{g.banked[i]}</small>
                )}
              </strong>
            )}
          </div>
        ))}
      </div>
      {multi ? (
        <div className="cc-opponents">
          {g.names.map((name, i) =>
            i === seat || !g.hands[i].length ? null : (
              <span
                key={i}
                title={name}
                aria-label={name + ' · ' + g.hands[i].length + ' cards'}
              >
                <Face c={-1} />
                <small>{g.hands[i].length}</small>
              </span>
            ),
          )}
        </div>
      ) : (
        <div className="cc-rival">
          {other.slice(0, g.roundOver ? other.length : 12).map((c, i) => (
            <Face key={i} c={c} />
          ))}
          {!g.roundOver && <small>×{other.length}</small>}
        </div>
      )}
      <Guide kind={g.kind} onClick={() => setHelp(true)} trump={trump} />
      <section className="cc-field">
        {g.roundOver ? (
          <div className="cc-result">
            <h2>{result}</h2>
            <section className="cc-totals">
              {g.names.map((name, i) => (
                <div key={i}>
                  <b>{i === seat ? 'You' : name}</b>
                  {multi && !durak && (
                    <span className="cc-reveal">
                      {g.hands[i].map((c) => (
                        <span key={c} data-red={/[♦♥]/.test(suit(c))}>
                          {label(c)}
                        </span>
                      ))}
                    </span>
                  )}{' '}
                  {yaniv
                    ? total(g.hands[i]) + ' in hand'
                    : durak
                      ? g.hands[i].length + ' cards'
                      : g.banked[i] + ' melded'}{' '}
                  {!durak && <strong>{g.scores[i]} pts</strong>}
                </div>
              ))}
            </section>
            {ended ? (
              <button className="cc-act" onClick={onExit}>
                Done
              </button>
            ) : (
              host && act(move('next'), 'Next')
            )}
          </div>
        ) : (
          <>
            <div className="cc-piles">
              {g.trump !== undefined && (
                <div className="cc-trump">
                  {g.stock > 0 && <Face c={g.trump} />}
                  <b>Trump {trump}</b>
                </div>
              )}
              {g.stock > 0 && (
                <button
                  aria-label={'Draw from stock, ' + g.stock + ' left'}
                  className="cc-stock"
                  disabled={!move('draw')}
                  onClick={() => send(move('draw'))}
                >
                  <Face c={-1} />
                  <b>{g.stock}</b>
                </button>
              )}
              {!durak && (
                <div
                  className="cc-discard"
                  key={g.discard.length}
                  ref={(el) => {
                    if (el && el.dataset.ready !== 'yes') {
                      el.scrollLeft = el.scrollWidth;
                      el.dataset.ready = 'yes';
                    }
                  }}
                >
                  {g.discard.map((c, i) => (
                    <button
                      key={c}
                      aria-label={'Pick ' + label(c)}
                      disabled={!move('pick', i)}
                      onClick={() => send(move('pick', i))}
                    >
                      <Face c={c} />
                    </button>
                  ))}
                </div>
              )}
            </div>
            {durak && (
              <div className="cc-pairs" data-old={!g.pairs.length}>
                {pairs.map((p) => (
                  <div key={p.attack}>
                    <Face c={p.attack} />
                    {p.defense !== undefined && <Face c={p.defense} />}
                  </div>
                ))}
                {!pairs.length && <div className="cc-outline">{trump}</div>}
              </div>
            )}
            {g.pending.length > 0 && (
              <div className="cc-pending">
                {g.pending.map((c) => (
                  <Face key={c} c={c} />
                ))}
              </div>
            )}
            {g.melds.length > 0 && (
              <div className="cc-melds">
                {g.melds.map((group, i) => {
                  const lay = matches.find(
                    (m) => m.type === 'lay' && m.target === i,
                  );
                  return (
                    <button
                      key={i}
                      disabled={!lay}
                      onClick={() => send(lay)}
                      aria-label={'Extend ' + group.map(label).join(' ')}
                    >
                      {group.map((c) => (
                        <Face key={c} c={c} />
                      ))}
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}
      </section>
      <div className="cc-actions" aria-live="polite">
        {myTurn && !selected.length && (
          <b>
            {g.required !== undefined
              ? 'Use ' + label(g.required)
              : actions[g.phase]}
          </b>
        )}
        {yaniv && !g.roundOver && (
          <span aria-label="Hand total">
            Σ {total(hand)}
            {selected.length > 0 && ' → ' + (total(hand) - total(selected))}
          </span>
        )}
        {act(move('pass'), 'Pass')}
        {act(move('take'), 'Take')}
        {act(move('yaniv'), 'Yaniv')}
        {act(
          matches.find((m) => m.type === 'drop'),
          'Drop',
        )}
        {act(
          matches.find((m) => m.type === 'meld'),
          'Meld',
        )}
        {act(
          matches.find((m) => m.type === 'discard'),
          'Discard',
        )}
        {!!selected.length && (
          <button aria-label="Undo selection" onClick={() => setSelected([])}>
            <Undo2 size={19} />
          </button>
        )}
      </div>
      <div
        className="cc-hand"
        data-large={hand.length > 8}
        style={
          {
            '--count': hand.length,
            '--columns': Math.min(7, Math.ceil(hand.length / 2)),
          } as CSSProperties
        }
      >
        {hand.map((c) => {
          const picked = selected.includes(c);
          const possible = legal.find(
            (m) =>
              m.cards?.includes(c) &&
              selected.every((card) => m.cards!.includes(card)),
          );
          return (
            <button
              key={c}
              data-required={c === g.required}
              aria-pressed={picked}
              disabled={!possible && !picked}
              aria-label={label(c)}
              onClick={() =>
                durak
                  ? send(possible)
                  : setSelected(
                      picked
                        ? selected.filter((v) => v !== c)
                        : [...selected, c],
                    )
              }
            >
              <Face c={c} />
            </button>
          );
        })}
      </div>
      <Help kind={g.kind} open={help} onClose={() => setHelp(false)} />
    </main>
  );
}
