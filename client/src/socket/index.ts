import { io, Socket } from 'socket.io-client';

const SOCKET_URL = '';

class SocketManager {
  private socket: Socket | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private eventHandlers: Map<string, Set<Function>> = new Map();

  connect(): Socket {
    if (this.socket?.connected) return this.socket;

    const token = localStorage.getItem('auth_token');

    this.socket = io(SOCKET_URL, {
      auth: { token },
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
    });

    this.socket.on('connect', () => {
      console.log('Socket connected');
      this.reconnectAttempts = 0;
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
      if (reason === 'io server disconnect') {
        this.reconnectAttempts++;
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
          setTimeout(() => this.connect(), 1000);
        }
      }
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
    });

    this.setupEventForwarding();

    return this.socket;
  }

  private setupEventForwarding() {
    if (!this.socket) return;

    const events = [
      'matchUpdate',
      'matchEvent',
      'skillUsed',
      'announcement',
      'festivalStart',
      'tradeComplete',
      'guildUpdate',
      'userMessage',
    ];

    events.forEach((event) => {
      this.socket!.on(event, (data) => {
        const handlers = this.eventHandlers.get(event);
        if (handlers) {
          handlers.forEach((handler) => {
            try {
              handler(data);
            } catch (error) {
              console.error(`Error in event handler for ${event}:`, error);
            }
          });
        }
      });
    });
  }

  on(event: string, handler: Function): () => void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }
    this.eventHandlers.get(event)!.add(handler);

    return () => {
      this.eventHandlers.get(event)?.delete(handler);
    };
  }

  off(event: string, handler: Function) {
    this.eventHandlers.get(event)?.delete(handler);
  }

  emit(event: string, data?: any) {
    if (!this.socket?.connected) {
      this.connect();
    }
    this.socket?.emit(event, data);
  }

  joinRoom(room: string) {
    this.emit('joinRoom', room);
  }

  leaveRoom(room: string) {
    this.emit('leaveRoom', room);
  }

  joinMatch(matchId: string) {
    this.emit('joinMatch', matchId);
  }

  joinGuild(guildId: string) {
    this.emit('joinGuild', guildId);
  }

  disconnect() {
    this.socket?.disconnect();
    this.socket = null;
    this.eventHandlers.clear();
  }

  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  getId(): string | undefined {
    return this.socket?.id;
  }
}

export const socketManager = new SocketManager();
export const socket = socketManager;
