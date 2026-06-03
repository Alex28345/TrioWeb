import { useEffect } from 'react';
import { socket } from './socket.ts';
import { useStore } from './store/store.ts';
import { Home } from './pages/Home.tsx';
import { Lobby } from './pages/Lobby.tsx';
import { Game } from './pages/Game.tsx';
import { Toasts } from './components/Toasts.tsx';

export function App() {
  const { code, room, game, setRoom, setGame, setMismatch, pushToast } = useStore();

  useEffect(() => {
    socket.on('roomUpdate', setRoom);
    // Tout nouvel état officiel efface l'affichage transitoire du tour raté.
    socket.on('gameState', (g) => {
      setMismatch(null);
      setGame(g);
    });
    // Sur un tour raté, le serveur diffère le nettoyage : on montre la 2e carte
    // (avec celles déjà révélées) le temps que le joueur la voie.
    socket.on('cardRevealed', ({ card, match }) => {
      if (match) return;
      const current = useStore.getState().game;
      const already =
        current?.revealed.map((r) => ({ id: r.card.id, value: r.card.value, faceUp: true })) ?? [];
      setMismatch([...already, { id: card.id, value: card.value, faceUp: true }]);
    });
    socket.on('errorMsg', ({ message }) => pushToast(message, 'error'));
    socket.on('trioWon', ({ trio }) => pushToast(`Trio de ${trio.value} collecté !`, 'success'));
    socket.on('gameOver', () => pushToast('Partie terminée !', 'success'));
    return () => {
      socket.off('roomUpdate');
      socket.off('gameState');
      socket.off('cardRevealed');
      socket.off('errorMsg');
      socket.off('trioWon');
      socket.off('gameOver');
    };
  }, [setRoom, setGame, setMismatch, pushToast]);

  let screen;
  if (!code || !room) {
    screen = <Home />;
  } else if (room.phase === 'lobby' || !game) {
    screen = <Lobby />;
  } else {
    screen = <Game />;
  }

  return (
    <>
      {screen}
      <Toasts />
    </>
  );
}
