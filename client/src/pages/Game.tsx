import { AnimatePresence } from 'framer-motion';
import type { CardView, GameView, PlayerView, RevealIntent } from '@trioweb/shared';
import { socket } from '../socket.ts';
import { useStore } from '../store/store.ts';
import { Card } from '../components/Card.tsx';

export function Game() {
  const { game, room, mismatch, pushToast, reset } = useStore();
  if (!game) return null;

  // Pendant un tour raté, on affiche les cartes mismatch (2e carte comprise) ;
  // sinon les cartes officiellement révélées de l'état courant.
  const trayCards =
    mismatch ?? game.revealed.map((r) => ({ id: r.card.id, value: r.card.value, faceUp: true }));

  const myTurn = game.currentTurnPlayerId === game.you;
  const special = game.config.specialTrioEnabled ? game.config.specialTrioValue : undefined;
  const me = game.players.find((p) => p.id === game.you);
  const others = game.players.filter((p) => p.id !== game.you);
  const amHost = room?.players.find((p) => p.id === game.you)?.isHost ?? false;

  const reveal = (intent: RevealIntent) => {
    socket.emit('revealCard', intent, (res) => {
      if (!res.ok) pushToast(res.error, 'error');
    });
  };

  const turnName =
    game.players.find((p) => p.id === game.currentTurnPlayerId)?.name ?? '—';

  return (
    <div className="board">
      <div className="row spread" style={{ marginBottom: 8 }}>
        <h1 className="title" style={{ fontSize: 30 }}>
          TRIO
        </h1>
        <button className="btn-ghost" onClick={() => { socket.emit('leave'); reset(); }}>
          Quitter
        </button>
      </div>

      <div className="turn-banner">
        {myTurn ? (
          <span className="me">À toi de jouer ! Révèle des cartes pour former un trio.</span>
        ) : (
          <span>Tour de <b>{turnName}</b>…</span>
        )}
      </div>

      {/* Adversaires */}
      <div className="player-strip">
        {others.map((p) => (
          <PlayerBox
            key={p.id}
            player={p}
            active={p.id === game.currentTurnPlayerId}
            isYou={false}
            special={special}
            myTurn={myTurn}
            onReveal={(end) => reveal({ kind: 'hand', playerId: p.id, end })}
            teamMode={game.config.teamMode}
          />
        ))}
      </div>

      {/* Centre */}
      <div className="center-area">
        <div className="row spread">
          <span className="tag">Centre — {game.center.length} cartes</span>
          {trayCards.length > 0 && (
            <span className={`tag${mismatch ? ' miss' : ''}`}>
              {mismatch ? 'Raté !' : `Révélées : ${trayCards.length}/${game.config.copiesPerValue}`}
            </span>
          )}
        </div>
        <div className={`reveal-tray${mismatch ? ' miss' : ''}`}>
          <AnimatePresence>
            {trayCards.map((c) => (
              <Card key={`rev-${c.id}`} card={c} specialValue={special} />
            ))}
          </AnimatePresence>
          {trayCards.length === 0 && (
            <span style={{ color: 'var(--muted)' }}>Aucune carte révélée ce tour</span>
          )}
        </div>
        <div className="center-grid">
          <AnimatePresence>
            {game.center.map((c) => (
              <Card
                key={c.id}
                card={c}
                specialValue={special}
                clickable={myTurn && !c.faceUp}
                onClick={() => reveal({ kind: 'center', cardId: c.id })}
              />
            ))}
          </AnimatePresence>
        </div>
      </div>

      {/* Ma main */}
      {me && (
        <PlayerBox
          player={me}
          active={me.id === game.currentTurnPlayerId}
          isYou
          special={special}
          myTurn={myTurn}
          onReveal={(end) => reveal({ kind: 'hand', playerId: me.id, end })}
          teamMode={game.config.teamMode}
        />
      )}

      {/* Trios collectés */}
      <TrioTray game={game} special={special} />

      {game.phase === 'finished' && (
        <WinModal game={game} amHost={amHost} />
      )}
    </div>
  );
}

function PlayerBox({
  player,
  active,
  isYou,
  special,
  myTurn,
  onReveal,
  teamMode,
}: {
  player: PlayerView;
  active: boolean;
  isYou: boolean;
  special?: number;
  myTurn: boolean;
  onReveal: (end: 'low' | 'high') => void;
  teamMode: boolean;
}) {
  const available = player.hand.filter((c) => !c.faceUp);
  const lowId = available[0]?.id;
  const highId = available[available.length - 1]?.id;

  return (
    <div className={['player-box', active ? 'active' : '', isYou ? 'you' : ''].filter(Boolean).join(' ')}>
      <div className="row spread">
        <strong>
          {player.name} {isYou && '(toi)'} {player.isHost && <span className="tag host">hôte</span>}
        </strong>
        <span className="row" style={{ gap: 6 }}>
          {teamMode && player.team != null && <span className={`tag team${player.team}`}>Éq. {player.team + 1}</span>}
          <span className="tag">🏆 {player.trioCount}</span>
          {!player.connected && <span className="tag">offline</span>}
        </span>
      </div>
      <div className="hand">
        <AnimatePresence>
          {player.hand.map((c: CardView) => {
            const isEnd = c.id === lowId || c.id === highId;
            const clickable = myTurn && !c.faceUp && isEnd;
            const end = c.id === lowId ? 'low' : 'high';
            return (
              <Card
                key={c.id}
                card={c}
                specialValue={special}
                clickable={clickable}
                onClick={() => onReveal(end)}
              />
            );
          })}
        </AnimatePresence>
        {player.hand.length === 0 && <span style={{ color: 'var(--muted)' }}>plus de cartes</span>}
      </div>
    </div>
  );
}

function TrioTray({ game, special }: { game: GameView; special?: number }) {
  if (game.trios.length === 0) return null;
  return (
    <div className="card-surface" style={{ marginTop: 16 }}>
      <h3 style={{ marginTop: 0 }}>Trios collectés</h3>
      <div className="row" style={{ flexWrap: 'wrap', gap: 16 }}>
        {game.trios.map((t, i) => {
          const owner = game.players.find((p) => p.id === t.ownerId)?.name ?? '?';
          return (
            <div key={i} className="stack" style={{ alignItems: 'center' }}>
              <div className="row">
                {t.cards.map((c) => (
                  <Card key={c.id} card={{ id: c.id, value: c.value, faceUp: true }} specialValue={special} />
                ))}
              </div>
              <small style={{ color: 'var(--muted)' }}>par {owner}</small>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WinModal({ game, amHost }: { game: GameView; amHost: boolean }) {
  let text: string;
  if (game.winnerTeam != null) {
    text = `🎉 L'équipe ${game.winnerTeam + 1} remporte la partie !`;
  } else {
    const name = game.players.find((p) => p.id === game.winnerId)?.name ?? 'Quelqu’un';
    text = `🎉 ${name} remporte la partie !`;
  }
  return (
    <div className="modal-overlay">
      <div className="modal">
        <h2>{text}</h2>
        {amHost ? (
          <button className="btn-primary" onClick={() => socket.emit('restart', () => {})}>
            Rejouer
          </button>
        ) : (
          <p className="subtitle">En attente de l'hôte pour relancer…</p>
        )}
      </div>
    </div>
  );
}
