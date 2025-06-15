import * as grpc from '@grpc/grpc-js';

export type ResponseMode = 'success' | 'error' | 'not_found' | 'permission_denied';
export const DEFAULT_RESPONSE_MODE: ResponseMode = 'error';

export class ResponseHandler {
  private responseMode: ResponseMode;

  constructor(responseMode?: ResponseMode) {
    this.responseMode = responseMode || (process.env.GRPC_RESPONSE_MODE as ResponseMode) || DEFAULT_RESPONSE_MODE;
  }

  handleResponse(methodName: string, callback: grpc.sendUnaryData<any>): void {
    try {
      switch (this.responseMode.toLowerCase()) {
        case 'success':
          const successResponse = { message: `Response from ${methodName}` };
          callback(null, successResponse);
          break;
          
        case 'error':
        default:
          const error = {
            code: grpc.status.UNAVAILABLE,
            message: `Service temporarily unavailable - ${methodName}`,
          };
          callback(error);
          break;
          
        case 'not_found':
          const notFoundError = {
            code: grpc.status.NOT_FOUND,
            message: `Method ${methodName} not found`,
          };
          callback(notFoundError);
          break;
          
        case 'permission_denied':
          const permissionError = {
            code: grpc.status.PERMISSION_DENIED,
            message: `Permission denied for ${methodName}`,
          };
          callback(permissionError);
          break;
      }
    } catch (error) {
      console.error(`Error in ${methodName}:`, error);
      const internalError = {
        code: grpc.status.INTERNAL,
        message: `Internal server error in ${methodName}`,
      };
      callback(internalError);
    }
  }
}