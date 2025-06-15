import * as grpc from '@grpc/grpc-js';
import * as http2 from 'http2';
import { Metadata } from '@grpc/grpc-js';

interface GrpcError {
  code?: number;
  details?: string;
  message?: string;
}

function hasRetrieveHandler(server: grpc.Server): boolean {
  const serverInternal = server as any;
  return typeof serverInternal._retrieveHandler === 'function';
}

function hasRespondWithError(server: grpc.Server): boolean {
  const serverInternal = server as any;
  return typeof serverInternal._respondWithError === 'function';
}

function hasHandlers(server: grpc.Server): boolean {
  const serverInternal = server as any;
  return serverInternal.handlers instanceof Map;
}

export function _hasRetrieveHandler(server: grpc.Server): boolean {
  return hasRetrieveHandler(server);
}

export function _hasRespondWithError(server: grpc.Server): boolean {
  return hasRespondWithError(server);
}

export function _hasHandlers(server: grpc.Server): boolean {
  return hasHandlers(server);
}

function isGrpcError(obj: unknown): obj is GrpcError {
  return typeof obj === 'object' && obj !== null &&
         ('code' in obj || 'details' in obj || 'message' in obj);
}

export interface UnimplementedCallInfo {
  methodPath: string;
  peer: string;
  metadata?: Metadata;
  host?: string;
  timestamp: Date;
  detectionMethod: 'handler_hook' | 'stream_hook' | 'response_hook';
}

export type UnimplementedHandler = (callInfo: UnimplementedCallInfo) => void;

/**
 * gRPCサーバーにカスタムハンドラーを注入して、
 * 未実装メソッドの呼び出しをキャッチします
 */
export class GrpcUnimplementedInjector {
  private server: grpc.Server;
  private onUnimplementedCall?: UnimplementedHandler;
  private detectedCalls = new Set<string>();
  private isActive = false;

  constructor(server: grpc.Server) {
    this.server = server;
  }

  setUnimplementedHandler(handler: UnimplementedHandler): void {
    this.onUnimplementedCall = handler;
    this.startDetection();
  }

  private startDetection(): void {
    if (this.isActive) {
      return;
    }
    this.isActive = true;

    const responseHookSuccess = this.hookRespondWithError();
    
    if (!responseHookSuccess) {
      this.hookRetrieveHandler();
    }
  }

  private hookRetrieveHandler(): void {
    if (!hasRetrieveHandler(this.server)) {
      return;
    }

    const serverInternal = this.server as any;
    const original = serverInternal._retrieveHandler;

    serverInternal._retrieveHandler = (path: string) => {
      const handler = original.call(serverInternal, path);

      if (handler === null || handler === undefined) {
        this.reportUnimplementedCall({
          methodPath: path,
          peer: 'unknown',
          timestamp: new Date(),
          detectionMethod: 'handler_hook'
        });
      }

      return handler;
    };
  }

  private hookRespondWithError(): boolean {
    if (!hasRespondWithError(this.server)) {
      return false;
    }

    const serverInternal = this.server as any;
    const original = serverInternal._respondWithError;

    try {
      serverInternal._respondWithError = (
        err: unknown,
        stream: http2.ServerHttp2Stream,
        channelzSessionInfo?: unknown
      ) => {
        if (isGrpcError(err) && err.code === grpc.status.UNIMPLEMENTED) {
          const peer = this.extractPeerFromStream(stream);
          
          this.reportUnimplementedCall({
            methodPath: err.details?.includes('method') ? 
              this.extractMethodFromError(err.details) : 'unknown',
            peer,
            timestamp: new Date(),
            detectionMethod: 'response_hook'
          });
        }

        return original.call(serverInternal, err, stream, channelzSessionInfo);
      };

      return true;
    } catch (error) {
      return false;
    }
  }

  private checkHandlerExists(methodPath: string): boolean {
    try {
      if (!hasHandlers(this.server)) {
        return false;
      }
      const serverInternal = this.server as any;
      return serverInternal.handlers.has(methodPath);
    } catch {
      return false;
    }
  }

  private extractPeerFromStream(stream: http2.ServerHttp2Stream): string {
    try {
      const socket = stream.session?.socket;
      if (socket?.remoteAddress) {
        return socket.remotePort ? 
          `${socket.remoteAddress}:${socket.remotePort}` : 
          socket.remoteAddress;
      }
    } catch (error) {
    }
    return 'unknown';
  }

  private extractMethodFromError(errorDetails: string): string {
    const match = errorDetails.match(/method\s+([^\s]+)/i);
    return match?.[1] || 'unknown';
  }

  private reportUnimplementedCall(callInfo: Omit<UnimplementedCallInfo, 'detectionMethod'> & { detectionMethod: string }): void {
    if (this.onUnimplementedCall) {
      this.onUnimplementedCall(callInfo as UnimplementedCallInfo);
    }
  }

  hasHandler(methodPath: string): boolean {
    return this.checkHandlerExists(methodPath);
  }

  getRegisteredHandlers(): string[] {
    try {
      if (!hasHandlers(this.server)) {
        return [];
      }
      const serverInternal = this.server as any;
      return Array.from(serverInternal.handlers.keys());
    } catch {
      return [];
    }
  }

  getStats(): { registeredHandlers: number; detectedCalls: number } {
    return {
      registeredHandlers: this.getRegisteredHandlers().length,
      detectedCalls: this.detectedCalls.size
    };
  }

  stop(): void {
    this.isActive = false;
    this.detectedCalls.clear();
  }
}

export function createUnimplementedInjector(server: grpc.Server): GrpcUnimplementedInjector {
  return new GrpcUnimplementedInjector(server);
}