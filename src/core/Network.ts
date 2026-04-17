import { Peer, DataConnection } from 'peerjs';

export class NetworkManager {
  peer: Peer | null = null;
  conn: DataConnection | null = null;
  id: string = '';
  remoteId: string = '';
  isHost: boolean = false;
  
  onDataCallback: ((data: any) => void) | null = null;
  onConnectedCallback: (() => void) | null = null;

  init() {
    this.peer = new Peer();
    
    this.peer.on('open', (id) => {
      this.id = id;
      if (import.meta.env?.DEV) console.log('[Network] My Peer ID:', id);
    });

    this.peer.on('connection', (conn) => {
      if (this.conn) {
          conn.close();
          return;
      }
      this.conn = conn;
      this.isHost = true;
      this._setupConn();
    });
  }

  connect(remoteId: string) {
    if (!this.peer) return;
    this.conn = this.peer.connect(remoteId);
    this.isHost = false;
    this._setupConn();
  }

  private _setupConn() {
    if (!this.conn) return;

    this.conn.on('open', () => {
      if (import.meta.env?.DEV) console.log('[Network] Connected to:', this.conn!.peer);
      this.remoteId = this.conn!.peer;
      if (this.onConnectedCallback) this.onConnectedCallback();
    });

    this.conn.on('data', (data) => {
      if (this.onDataCallback) this.onDataCallback(data);
    });

    this.conn.on('close', () => {
      if (import.meta.env?.DEV) console.log('[Network] Connection closed');
      this.conn = null;
    });
  }

  send(data: any) {
    if (this.conn && this.conn.open) {
      this.conn.send(data);
    }
  }

  disconnect() {
    if (this.conn) {
      this.conn.close();
      this.conn = null;
    }
  }
}

export const network = new NetworkManager();
