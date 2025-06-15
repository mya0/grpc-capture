import * as grpc from '@grpc/grpc-js';
import { GrpcLogger, DEFAULT_LOG_LEVEL, DEFAULT_LOG_FORMAT } from './logger.js';
import { ResponseHandler, DEFAULT_RESPONSE_MODE } from './response-handler.js';
import { ProtoFileLoader, ProtoServiceDefinition } from './proto-loader.js';
import { ServiceImplementation, DEFAULT_PORT } from './types.js';
import { createUnimplementedInjector, type UnimplementedHandler } from './grpc-internal-injector.js';

export class DynamicGrpcServer {
  private server: grpc.Server;
  private logger: GrpcLogger;
  private responseHandler: ResponseHandler;
  private protoLoader: ProtoFileLoader;
  
  constructor(logger?: GrpcLogger) {
    this.server = new grpc.Server();
    this.logger = logger || new GrpcLogger();
    this.responseHandler = new ResponseHandler();
    this.protoLoader = new ProtoFileLoader();
    this.setupUnimplementedHandler();
  }

  private isValidServiceDefinition(serviceDefinition: any): serviceDefinition is grpc.ServiceDefinition {
    return serviceDefinition && typeof serviceDefinition === 'object';
  }

  loadAllProtoFiles(protosDir?: string): void {
    const services = this.protoLoader.loadAllProtoFiles(protosDir);
    
    services.forEach(({ serviceName, serviceDefinition }) => {
      const implementation = this.createServiceImplementation(serviceDefinition, serviceName);
      if (this.isValidServiceDefinition(serviceDefinition)) {
        this.server.addService(serviceDefinition, implementation);
      } else {
        console.warn(`Invalid service definition for ${serviceName}, skipping...`);
      }
    });
  }

  private createServiceImplementation(serviceDefinition: ProtoServiceDefinition, serviceName?: string): ServiceImplementation {
    const implementation: ServiceImplementation = {};
    
    Object.keys(serviceDefinition).forEach(methodName => {
      implementation[methodName] = (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => {
        this.logger.logMethodCall(serviceName, methodName, call);
        this.responseHandler.handleResponse(methodName, callback);
      };
    });
    
    return implementation;
  }

  private setupUnimplementedHandler(): void {
    const injector = createUnimplementedInjector(this.server);
    
    const unimplementedHandler: UnimplementedHandler = (callInfo) => {
      this.logger.logUnimplementedCall(callInfo.methodPath, callInfo.peer);
    };
    
    injector.setUnimplementedHandler(unimplementedHandler);
    console.log('Unimplemented method handler has been set up');
  }

  start(port: number = DEFAULT_PORT): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server.bindAsync(
        `0.0.0.0:${port}`,
        grpc.ServerCredentials.createInsecure(),
        (error: Error | null, boundPort: number) => {
          if (error) {
            console.error('Failed to start server:', error);
            reject(error);
            return;
          }
          
          console.log(`Dynamic gRPC server started on port ${boundPort}`);
          console.log(`Response mode: ${process.env.GRPC_RESPONSE_MODE || DEFAULT_RESPONSE_MODE}`);
          console.log(`Log level: ${process.env.GRPC_LOG_LEVEL || DEFAULT_LOG_LEVEL}`);
          console.log(`Log format: ${process.env.GRPC_LOG_FORMAT || DEFAULT_LOG_FORMAT}`);
          resolve();
        }
      );
    });
  }
}

