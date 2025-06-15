import * as http from 'http';
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';
import { LogStorage } from './log-storage.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));

export class HttpLogServer {
  private server: http.Server;
  private logStorage: LogStorage;

  constructor(logStorage: LogStorage) {
    this.logStorage = logStorage;
    this.server = http.createServer(this.handleRequest.bind(this));
  }

  private handleRequest(req: http.IncomingMessage, res: http.ServerResponse): void {
    const url = new URL(req.url || '', `http://${req.headers.host}`);
    const pathname = url.pathname;
    const method = req.method?.toLowerCase();

    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (method === 'options') {
      res.writeHead(200);
      res.end();
      return;
    }

    switch (pathname) {
      case '/':
        this.serveHtmlFile(res);
        break;
      case '/api/logs':
        if (method === 'get') {
          this.getLogsApi(req, res, url.searchParams);
        } else if (method === 'delete') {
          this.clearLogsApi(res);
        } else {
          this.sendError(res, 405, 'Method Not Allowed');
        }
        break;
      case '/api/logs/count':
        this.getLogCountApi(res);
        break;
      default:
        this.sendError(res, 404, 'Not Found');
    }
  }

  private serveHtmlFile(res: http.ServerResponse): void {
    const htmlPath = path.join(currentDir, '..', 'static', 'index.html');
    
    fs.readFile(htmlPath, 'utf8', (err, data) => {
      if (err) {
        console.error('Failed to read HTML file:', err);
        this.sendError(res, 500, 'Internal Server Error');
        return;
      }
      
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(data);
    });
  }

  private getLogsApi(_req: http.IncomingMessage, res: http.ServerResponse, searchParams: URLSearchParams): void {
    const limit = searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : undefined;
    const logs = this.logStorage.getLogs(limit);
    
    const response = {
      logs,
      totalCount: this.logStorage.getLogCount(),
      limit: limit || null
    };

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(response, null, 2));
  }

  private clearLogsApi(res: http.ServerResponse): void {
    this.logStorage.clearLogs();
    
    const response = {
      success: true,
      message: 'All logs cleared'
    };

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(response));
  }

  private getLogCountApi(res: http.ServerResponse): void {
    const response = {
      count: this.logStorage.getLogCount()
    };

    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(response));
  }

  private sendError(res: http.ServerResponse, statusCode: number, message: string): void {
    res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ error: message }));
  }

  start(port: number = 3000): Promise<void> {
    return new Promise((resolve) => {
      this.server.listen(port, () => {
        console.log(`HTTP log server started on http://localhost:${port}`);
        resolve();
      });
    });
  }

  stop(): void {
    this.server.close();
  }
}