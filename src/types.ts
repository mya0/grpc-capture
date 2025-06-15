import * as grpc from '@grpc/grpc-js';

export interface ServiceImplementation {
  [methodName: string]: (call: grpc.ServerUnaryCall<any, any>, callback: grpc.sendUnaryData<any>) => void;
}

export const DEFAULT_PORT = 50051;