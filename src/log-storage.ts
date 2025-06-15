export interface LogEntry {
  id: string;
  timestamp: string;
  method: string;
  peer: string;
  metadata?: Record<string, any>;
  payload?: any;
}

export class LogStorage {
  private logs: LogEntry[] = [];
  private maxLogs: number;
  private idCounter: number = 0;

  constructor(maxLogs: number = 1000) {
    this.maxLogs = maxLogs;
  }

  addLog(method: string, peer: string, metadata?: Record<string, any>, payload?: any): void {
    const entry: LogEntry = {
      id: (++this.idCounter).toString(),
      timestamp: new Date().toISOString(),
      method,
      peer,
      metadata: metadata && Object.keys(metadata).length > 0 ? metadata : undefined,
      payload: payload && Object.keys(payload).length > 0 ? payload : undefined
    };

    this.logs.push(entry);

    if (this.logs.length > this.maxLogs) {
      this.logs.shift();
    }
  }

  getLogs(limit?: number): LogEntry[] {
    if (limit && limit > 0) {
      return this.logs.slice(-limit);
    }
    return [...this.logs];
  }

  getLogById(id: string): LogEntry | undefined {
    return this.logs.find(log => log.id === id);
  }

  clearLogs(): void {
    this.logs = [];
    this.idCounter = 0;
  }

  getLogCount(): number {
    return this.logs.length;
  }
}