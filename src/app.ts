import { DynamicGrpcServer } from './server.js';
import { LogStorage } from './log-storage.js';
import { HttpLogServer } from './http-server.js';
import { GrpcLogger } from './logger.js';
import { DEFAULT_PROTOS_DIR } from './proto-loader.js';

class GrpcCaptureApp {
  private grpcServer: DynamicGrpcServer;
  private httpServer?: HttpLogServer;
  private logStorage: LogStorage;
  private httpEnabled: boolean;

  constructor() {
    this.logStorage = new LogStorage();
    const logger = new GrpcLogger(undefined, undefined, this.logStorage);
    this.grpcServer = new DynamicGrpcServer(logger);
    
    this.httpEnabled = process.env.GRPC_HTTP_ENABLED !== 'false';
    
    if (this.httpEnabled) {
      this.httpServer = new HttpLogServer(this.logStorage);
    }
  }

  async start(grpcPort: number = 50051, httpPort: number = 3000): Promise<void> {
    const protosDir = process.env.GRPC_PROTOS_DIR || DEFAULT_PROTOS_DIR;
    console.log(`Using protos directory: ${protosDir}`);
    this.grpcServer.loadAllProtoFiles(protosDir);

    if (this.httpEnabled && this.httpServer) {
      await this.httpServer.start(httpPort);
      console.log(`HTTP log server available at http://localhost:${httpPort}`);
    } else {
      console.log('HTTP log server is disabled');
    }
    
    await this.grpcServer.start(grpcPort);
  }
}

// アプリケーション起動
const app = new GrpcCaptureApp();
app.start().catch(console.error);