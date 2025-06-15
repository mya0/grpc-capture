import * as grpc from '@grpc/grpc-js';
import { LogStorage } from './log-storage.js';

export type LogLevel = 'none' | 'basic' | 'detailed';
export type LogFormat = 'readable' | 'json';

export const DEFAULT_LOG_LEVEL: LogLevel = 'basic';
export const DEFAULT_LOG_FORMAT: LogFormat = 'readable';

export class GrpcLogger {
  private logLevel: LogLevel;
  private logFormat: LogFormat;
  private logStorage?: LogStorage;

  constructor(logLevel?: LogLevel, logFormat?: LogFormat, logStorage?: LogStorage) {
    this.logLevel = logLevel || (process.env.GRPC_LOG_LEVEL as LogLevel) || DEFAULT_LOG_LEVEL;
    this.logFormat = logFormat || (process.env.GRPC_LOG_FORMAT as LogFormat) || DEFAULT_LOG_FORMAT;
    this.logStorage = logStorage;
  }

  logMethodCall(serviceName: string | undefined, methodName: string, call: grpc.ServerUnaryCall<any, any>): void {
    const timestamp = new Date().toISOString();
    const fullMethodName = serviceName ? `${serviceName}.${methodName}` : methodName;
    const peer = call.getPeer();
    const metadata = call.metadata.getMap();
    const payload = call.request || {};

    if (this.logStorage) {
      this.logStorage.addLog(fullMethodName, peer, metadata, payload);
    }

    if (this.logLevel === 'none') {
      return;
    }

    if (this.logFormat === 'json') {
      const logData: any = {
        timestamp,
        method: fullMethodName,
        peer
      };

      if (this.logLevel === 'detailed') {
        logData.metadata = Object.keys(metadata).length > 0 ? metadata : null;
        logData.payload = payload && typeof payload === 'object' && Object.keys(payload).length > 0 ? payload : null;
      }

      console.log(JSON.stringify(logData));
      return;
    }

    if (this.logLevel === 'basic') {
      console.log(`[${timestamp}] ${fullMethodName} - ${peer}`);
      return;
    }

    if (this.logLevel === 'detailed') {
      console.log('\n' + '='.repeat(80));
      console.log(`[${timestamp}] gRPC Method Called: ${fullMethodName}`);
      console.log('='.repeat(80));
      
      console.log('📥 Request Details:');
      console.log(`   Method: ${fullMethodName}`);
      console.log(`   Peer: ${peer}`);
      
      if (Object.keys(metadata).length > 0) {
        console.log('   Metadata:');
        Object.entries(metadata).forEach(([key, value]) => {
          console.log(`     ${key}: ${value}`);
        });
      } else {
        console.log('   Metadata: (none)');
      }
      
      console.log('   Payload:');
      if (payload && typeof payload === 'object' && Object.keys(payload).length > 0) {
        console.log('     ' + JSON.stringify(payload, null, 6).replace(/\n/g, '\n     '));
      } else {
        console.log('     (empty)');
      }
      
      console.log('='.repeat(80) + '\n');
    }
  }

  logUnimplementedCall(methodName: string, peer: string): void {
    const timestamp = new Date().toISOString();

    if (this.logStorage) {
      this.logStorage.addLog(methodName, peer, { error: 'UNIMPLEMENTED' }, { error: 'Method not implemented' });
    }

    if (this.logLevel === 'none') {
      return;
    }

    if (this.logFormat === 'json') {
      const logData = {
        timestamp,
        method: methodName,
        peer,
        status: 'UNIMPLEMENTED'
      };

      console.log(JSON.stringify(logData));
      return;
    }

    if (this.logLevel === 'basic') {
      console.log(`[${timestamp}] ${methodName} - ${peer} (UNIMPLEMENTED)`);
      return;
    }

    if (this.logLevel === 'detailed') {
      console.log('\n' + '='.repeat(80));
      console.log(`[${timestamp}] gRPC Unimplemented Method: ${methodName}`);
      console.log('='.repeat(80));
      
      console.log('❌ Unimplemented Request:');
      console.log(`   Method: ${methodName}`);
      console.log(`   Peer: ${peer}`);
      console.log(`   Status: UNIMPLEMENTED`);
      console.log(`   Details: Method ${methodName} is not implemented`);
      
      console.log('='.repeat(80) + '\n');
    }
  }
}