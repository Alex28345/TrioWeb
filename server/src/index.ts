import { createServer } from 'node:http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import {
  gameConfigSchema,
  type ClientToServerEvents,
  type ServerToClientEvents,
} from '@trioweb/shared';
import { loadDefaultConfig, mergeConfig } from './configLoader.js';
import { RoomManager } from './roomManager.js';
import { broadcastRoom, broadcastState, handleReveal } from './gameController.js';

const PORT = Number(process.env.PORT ?? 3001);
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? '*';

const defaultConfig = loadDefaultConfig();
const rooms = new RoomManager(defaultConfig);

const app = express();
app.use(cors({ origin: CORS_ORIGIN }));
app.get('/health', (_req, res) => res.json({ ok: true }));
app.get('/api/default-config', (_req, res) => res.json(rooms.defaults));

const httpServer = createServer(app);
const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer, {
  cors: { origin: CORS_ORIGIN },
});

io.on('connection', (socket) => {
  // Code du salon courant pour ce socket (pour le routage à la déconnexion).
  let currentCode: string | null = null;

  socket.on('createRoom', ({ name, token }, cb) => {
    const room = rooms.create();
    const { seat, error } = room.join(token, name, socket.id);
    if (error || !seat) return cb({ ok: false, error: error ?? 'Erreur de création.' });
    socket.join(room.code);
    currentCode = room.code;
    broadcastRoom(io, room);
    cb({ ok: true, data: { code: room.code, seatId: seat.id } });
  });

  socket.on('joinRoom', ({ code, name, token }, cb) => {
    const room = rooms.get(code);
    if (!room) return cb({ ok: false, error: 'Salon introuvable.' });
    const { seat, error } = room.join(token, name, socket.id);
    if (error || !seat) return cb({ ok: false, error: error ?? 'Impossible de rejoindre.' });
    socket.join(room.code);
    currentCode = room.code;
    broadcastRoom(io, room);
    if (room.state) broadcastState(io, room); // reconnexion en cours de partie
    cb({ ok: true, data: { code: room.code, seatId: seat.id } });
  });

  socket.on('updateSettings', ({ patch }, cb) => {
    const room = currentCode ? rooms.get(currentCode) : undefined;
    if (!room) return cb({ ok: false, error: 'Salon introuvable.' });
    const seat = room.seatBySocket(socket.id);
    if (!seat?.isHost) return cb({ ok: false, error: "Seul l'hôte peut changer les réglages." });
    if (room.phase !== 'lobby') return cb({ ok: false, error: 'Partie déjà commencée.' });
    try {
      room.config = mergeConfig(room.config, patch);
      broadcastRoom(io, room);
      cb({ ok: true, data: room.info() });
    } catch (err) {
      cb({ ok: false, error: `Réglages invalides : ${(err as Error).message}` });
    }
  });

  socket.on('setTeam', ({ team }, cb) => {
    const room = currentCode ? rooms.get(currentCode) : undefined;
    if (!room) return cb({ ok: false, error: 'Salon introuvable.' });
    const seat = room.seatBySocket(socket.id);
    if (!seat) return cb({ ok: false, error: 'Joueur introuvable.' });
    seat.team = team;
    broadcastRoom(io, room);
    cb({ ok: true, data: room.info() });
  });

  socket.on('startGame', (cb) => {
    const room = currentCode ? rooms.get(currentCode) : undefined;
    if (!room) return cb({ ok: false, error: 'Salon introuvable.' });
    const seat = room.seatBySocket(socket.id);
    if (!seat?.isHost) return cb({ ok: false, error: "Seul l'hôte peut démarrer." });
    const { error } = room.start();
    if (error) return cb({ ok: false, error });
    broadcastRoom(io, room);
    broadcastState(io, room);
    if (room.state?.currentTurnPlayerId) {
      io.to(room.code).emit('turnChanged', { playerId: room.state.currentTurnPlayerId });
    }
    cb({ ok: true, data: null });
  });

  socket.on('revealCard', (intent, cb) => {
    const room = currentCode ? rooms.get(currentCode) : undefined;
    if (!room) return cb({ ok: false, error: 'Salon introuvable.' });
    const seat = room.seatBySocket(socket.id);
    if (!seat) return cb({ ok: false, error: 'Joueur introuvable.' });
    const { error } = handleReveal(io, room, seat.id, intent);
    if (error) return cb({ ok: false, error });
    cb({ ok: true, data: null });
  });

  socket.on('restart', (cb) => {
    const room = currentCode ? rooms.get(currentCode) : undefined;
    if (!room) return cb({ ok: false, error: 'Salon introuvable.' });
    const seat = room.seatBySocket(socket.id);
    if (!seat?.isHost) return cb({ ok: false, error: "Seul l'hôte peut relancer." });
    room.restartToLobby();
    broadcastRoom(io, room);
    cb({ ok: true, data: null });
  });

  socket.on('leave', () => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (room) {
      room.disconnect(socket.id);
      broadcastRoom(io, room);
    }
    socket.leave(currentCode);
    currentCode = null;
  });

  socket.on('disconnect', () => {
    if (!currentCode) return;
    const room = rooms.get(currentCode);
    if (room) {
      room.disconnect(socket.id);
      broadcastRoom(io, room);
      if (room.state) broadcastState(io, room);
    }
  });
});

// Nettoyage périodique des salons vides.
setInterval(() => rooms.cleanup(), 60_000);

// Validation au démarrage (échoue tôt si le schéma change).
gameConfigSchema.parse(defaultConfig);

httpServer.listen(PORT, () => {
  console.log(`[server] TRIO en écoute sur le port ${PORT}`);
});
