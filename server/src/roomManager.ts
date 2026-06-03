import {
  dealGame,
  validatePlayability,
  type GameConfig,
  type GameState,
  type RoomInfo,
  type SeatInput,
} from '@trioweb/shared';

/** Un siège dans un salon (persiste à travers les déconnexions via le token). */
export interface Seat {
  id: string;
  token: string;
  name: string;
  team: number | null;
  isHost: boolean;
  connected: boolean;
  socketId: string | null;
}

export class Room {
  code: string;
  config: GameConfig;
  seats: Seat[] = [];
  state: GameState | null = null;

  constructor(code: string, config: GameConfig) {
    this.code = code;
    this.config = config;
  }

  get phase(): 'lobby' | 'playing' | 'finished' {
    return this.state?.phase ?? 'lobby';
  }

  hostSeat(): Seat | undefined {
    return this.seats.find((s) => s.isHost);
  }

  seatByToken(token: string): Seat | undefined {
    return this.seats.find((s) => s.token === token);
  }

  seatBySocket(socketId: string): Seat | undefined {
    return this.seats.find((s) => s.socketId === socketId);
  }

  /** Ajoute ou reconnecte un joueur. Retourne le siège, ou une erreur. */
  join(token: string, name: string, socketId: string): { seat?: Seat; error?: string } {
    const existing = this.seatByToken(token);
    if (existing) {
      existing.connected = true;
      existing.socketId = socketId;
      if (name) existing.name = name;
      return { seat: existing };
    }
    if (this.phase !== 'lobby') {
      return { error: 'La partie a déjà commencé.' };
    }
    if (this.seats.length >= this.config.maxPlayers) {
      return { error: 'Le salon est plein.' };
    }
    const seat: Seat = {
      id: `seat-${this.seats.length}-${Math.random().toString(36).slice(2, 7)}`,
      token,
      name: name || `Joueur ${this.seats.length + 1}`,
      team: null,
      isHost: this.seats.length === 0,
      connected: true,
      socketId,
    };
    this.seats.push(seat);
    return { seat };
  }

  /** Marque un joueur déconnecté. En lobby, on le retire complètement. */
  disconnect(socketId: string): void {
    const seat = this.seatBySocket(socketId);
    if (!seat) return;
    seat.connected = false;
    seat.socketId = null;
    if (this.state) {
      const p = this.state.players.find((pl) => pl.id === seat.id);
      if (p) p.connected = false;
    } else {
      // En lobby : retirer le siège et réattribuer l'hôte si besoin.
      this.seats = this.seats.filter((s) => s !== seat);
      if (seat.isHost && this.seats.length > 0) {
        this.seats[0].isHost = true;
      }
    }
  }

  /** Démarre la partie. Retourne une erreur si la config n'est pas jouable. */
  start(): { error?: string } {
    const errors = validatePlayability(this.config, this.seats.length);
    if (this.config.teamMode) {
      const teams = new Set(this.seats.map((s) => s.team).filter((t) => t != null));
      if (teams.size < 2) errors.push('Le mode équipes requiert au moins 2 équipes non vides.');
    }
    if (errors.length > 0) return { error: errors.join(' ') };

    const seatInputs: SeatInput[] = this.seats.map((s) => ({
      id: s.id,
      name: s.name,
      team: this.config.teamMode ? s.team : null,
      isHost: s.isHost,
      connected: s.connected,
    }));
    this.state = dealGame(this.config, seatInputs);
    return {};
  }

  /** Réinitialise vers le lobby (rejouer). */
  restartToLobby(): void {
    this.state = null;
  }

  info(): RoomInfo {
    return {
      code: this.code,
      config: this.config,
      phase: this.phase,
      players: this.seats.map((s) => ({
        id: s.id,
        name: s.name,
        team: s.team,
        connected: s.connected,
        isHost: s.isHost,
      })),
    };
  }
}

export class RoomManager {
  private rooms = new Map<string, Room>();

  constructor(private defaultConfig: GameConfig) {}

  private generateCode(): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code: string;
    do {
      code = Array.from({ length: 4 }, () =>
        alphabet[Math.floor(Math.random() * alphabet.length)]
      ).join('');
    } while (this.rooms.has(code));
    return code;
  }

  create(): Room {
    const room = new Room(this.generateCode(), { ...this.defaultConfig });
    this.rooms.set(room.code, room);
    return room;
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  delete(code: string): void {
    this.rooms.delete(code);
  }

  /** Supprime les salons vides (tous déconnectés). À appeler périodiquement. */
  cleanup(): void {
    for (const [code, room] of this.rooms) {
      if (room.seats.every((s) => !s.connected)) {
        this.rooms.delete(code);
      }
    }
  }

  get defaults(): GameConfig {
    return this.defaultConfig;
  }
}
