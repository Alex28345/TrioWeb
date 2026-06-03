import { useEffect } from 'react';
import { socket } from './socket.ts';
import { useStore } from './store/store.ts';
import { Home } from './pages/Home.tsx';
import { Lobby } from './pages/Lobby.tsx';
import { Game } from './pages/Game.tsx';
import { Toasts } from './components/Toasts.tsx';

export function App() {
  const { code, room, game, setRoom, setGame, pushToast } = useStore();

  useEffect(() => {
    socket.on('roomUpdate', setRoom);
    socket.on('gameState', setGame);
    socket.on('errorMsg', ({ message }) => pushToast(message, 'error'));
    socket.on('trioWon', ({ trio }) => pushToast(`Trio de ${trio.value} collecté !`, 'success'));
    socket.on('gameOver', () => pushToast('Partie terminée !', 'success'));
    return () => {
      socket.off('roomUpdate');
      socket.off('gameState');
      socket.off('errorMsg');
      socket.off('trioWon');
      socket.off('gameOver');
    };
  }, [setRoom, setGame, pushToast]);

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
