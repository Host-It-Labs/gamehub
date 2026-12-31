import { CircleHelp } from 'lucide-react';
import type { Kind } from '@/lib/games/classics/engine';
import {
  Dialog,
  DialogTitle,
  DialogDescription,
  DialogContent,
} from '@/components/ui/dialog';
import { Rules, RuleSection } from '../rules';
import './guide.css';

export const titles = { durak: 'Durak', rummy500: '500 Rummy', yaniv: 'Yaniv' };
export function Guide({
  kind,
  onClick,
  trump = '♠',
}: {
  kind: Kind;
  onClick: () => void;
  trump?: string;
}) {
  const examples =
    kind === 'durak'
      ? [
          ['Beat', '7♥', '→', '9♥'],
          ['Trump', trump],
          ['Add', '8♣', '8♦'],
        ]
      : kind === 'yaniv'
        ? [
            ['Set', '5♣', '5♥'],
            ['Run', '2♦', '3♦', '4♦'],
            ['Yaniv', '≤7'],
          ]
        : [
            ['Set', '8♥', '8♣', '8♦'],
            ['Run', '5♣', '6♣', '7♣'],
            ['Goal', '500'],
          ];
  return (
    <button
      className="classic-guide"
      onClick={onClick}
      aria-label="How to play"
    >
      {examples.map(([label, ...cards]) => (
        <span key={label}>
          {label}
          {cards.map((card) => (
            <b key={card} data-red={/[♦♥]/.test(card)}>
              {card}
            </b>
          ))}
        </span>
      ))}
      <CircleHelp size={17} />
    </button>
  );
}
export function Help({
  kind,
  open,
  onClose,
}: {
  kind: Kind;
  open: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="modal extension-rules-modal">
        <DialogTitle>{titles[kind]}</DialogTitle>
        <DialogDescription className="sr-only">How to play</DialogDescription>
        <Rules>
          {kind === 'durak' ? (
            <>
              <RuleSection title="Empty your hand">
                <p>
                  Once the deck runs out, avoid being <b>last with cards</b>.
                  You each start with six. The lowest trump opens.
                </p>
              </RuleSection>
              <RuleSection
                title="Attack and defend"
                note="Ranks rise from 6 to ace. The face-up card sets trumps. With six players it belongs to the last player dealt in."
              >
                <p>
                  Tap a card to attack. Beat it with a{' '}
                  <b>higher card of the same suit</b> or a trump. Only a higher
                  trump beats a trump.
                </p>
              </RuleSection>
              <RuleSection
                title="Add or pass"
                note="Attack up to six times per bout, limited by the defender’s starting hand."
              >
                <p>
                  After each defense, add a rank already on the table or{' '}
                  <b>pass</b> for the rest of the bout. A successful defender
                  attacks next.
                </p>
                <p>
                  Choose <b>Take</b> to collect the table. Others may add
                  matching ranks. You skip your attack. Refill to six from the
                  lead attacker clockwise, defender last.
                </p>
              </RuleSection>
            </>
          ) : kind === 'rummy500' ? (
            <>
              <RuleSection title="Race to 500">
                <p>
                  Start with 13 cards each for two players, seven otherwise.
                  With five or six players, use two decks. Score the cards you
                  play and <b>subtract</b> those left in hand.
                </p>
              </RuleSection>
              <RuleSection
                title="Draw one"
                note="You can’t immediately discard a single card you picked from the pile."
              >
                <p>
                  Tap the deck or a discard. Take that discard and{' '}
                  <b>everything above it</b>. If you reach below the top, play
                  the deepest card in a meld immediately.
                </p>
              </RuleSection>
              <RuleSection title="Play your cards">
                <p>
                  Select <b>three or more</b> equal ranks in different suits or
                  consecutive cards of one suit and tap Meld. Aces go low or
                  high. To extend any meld, select one card and tap the lit
                  group.
                </p>
                <p>
                  Play as many times as you like. <b>Discard</b> one card to end
                  your turn.
                </p>
              </RuleSection>
              <RuleSection
                title="Count the points"
                note="Faces count 10, aces 15 or 1 at the low end of a run. Other cards score their number."
              >
                <p>
                  Score when a hand empties or the turn ends with an empty deck.
                  The highest score wins at <b>500 or more</b>. Play another
                  hand on a tie.
                </p>
              </RuleSection>
            </>
          ) : (
            <>
              <RuleSection title="Stay under 101">
                <p>
                  Start with five cards. Keep your total low. Go <b>over 100</b>{' '}
                  and you’re out. The last player left wins.
                </p>
              </RuleSection>
              <RuleSection
                title="Drop then draw"
                note="Aces count 1, faces 10 and other cards their number. No jokers."
              >
                <p>
                  Drop one card, <b>two or more</b> equal ranks or a suited run
                  of at least three. Draw one from the deck or the previous
                  discard. Only the ends of a run are available.
                </p>
              </RuleSection>
              <RuleSection
                title="Call Yaniv"
                note="Land exactly on 50 or 100 and your score halves."
              >
                <p>
                  At <b>7 or less</b>, call before you drop. With the lowest
                  hand you score zero. Everyone else adds their hand value.
                </p>
                <p>
                  If anyone ties or beats you, that’s <b>Asaf</b>. You add 30
                  more. The lowest rival scores zero and leads next.
                </p>
              </RuleSection>
            </>
          )}
        </Rules>
      </DialogContent>
    </Dialog>
  );
}
