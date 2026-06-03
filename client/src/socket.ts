import { io, type Socket } from 'socket.io-client';
import type { ClientToServerEvents, ServerToClientEvents } from '@trioweb/shared';

export type TrioSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

// En prod le client et le serveur partagent l'origine (Nginx proxifie /socket.io).
// En dev, le proxy Vite s'en charge — donc on se connecte à l'origine courante.
export const socket: TrioSocket = io({
  autoConnect: true,
  transports: ['websocket', 'polling'],
});

/** Token persistant identifiant ce joueur à travers les reconnexions. */
export function getPlayerToken(): string {
  let token = localStorage.getItem('trio-token');
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem('trio-token', token);
  }
  return token;
}
