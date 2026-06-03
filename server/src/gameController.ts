import type { Server } from 'socket.io';
import {
  applyReveal,
  buildGameView,
  RevealError,
  type ClientToServerEvents,
  type RevealIntent,
  type ServerToClientEvents,
} from '@trioweb/shared';
import type { Room } from './roomManager.js';

type IO = Server<ClientToServerEvents, ServerToClientEvents>;

/** Diffuse la vue filtrée de l'état à chaque joueur connecté du salon. */
export function broadcastState(io: IO, room: Room): void {
  if (!room.state) return;
  for (const seat of room.seats) {
    if (seat.connected && seat.socketId) {
      io.to(seat.socketId).emit('gameState', buildGameView(room.state, seat.id));
    }
  }
}

/** Diffuse les infos de lobby à tous les joueurs du salon. */
export function broadcastRoom(io: IO, room: Room): void {
  io.to(room.code).emit('roomUpdate', room.info());
}

/**
 * Traite une intention de révélation d'un joueur. Vérifie que c'est son tour,
 * applique le moteur, met à jour l'état du salon et émet les événements.
 */
export function handleReveal(
  io: IO,
  room: Room,
  seatId: string,
  intent: RevealIntent
): { error?: string } {
  if (!room.state || room.state.phase !== 'playing') {
    return { error: "La partie n'est pas en cours." };
  }
  if (room.state.currentTurnPlayerId !== seatId) {
    return { error: "Ce n'est pas votre tour." };
  }

  try {
    const result = applyReveal(room.state, intent);
    room.state = result.state;

    io.to(room.code).emit('cardRevealed', {
      card: result.revealedCard,
      source:
        intent.kind === 'center'
          ? { kind: 'center', cardId: result.revealedCard.id }
          : { kind: 'hand', playerId: intent.playerId, end: intent.end },
      match: result.match,
    });

    if (result.trioCompleted) {
      io.to(room.code).emit('trioWon', { trio: result.trioCompleted });
    }
    if (result.turnEnded && room.state.currentTurnPlayerId) {
      io.to(room.code).emit('turnChanged', { playerId: room.state.currentTurnPlayerId });
    }
    if (result.gameOver) {
      io.to(room.code).emit('gameOver', {
        winnerId: room.state.winnerId,
        winnerTeam: room.state.winnerTeam,
      });
    }

    if (!result.match) {
      // Laisse 2s pour voir la carte ratée avant de tout recacher.
      setTimeout(() => broadcastState(io, room), 2000);
    } else {
      broadcastState(io, room);
    }
    return {};
  } catch (err) {
    if (err instanceof RevealError) return { error: err.message };
    throw err;
  }
}
