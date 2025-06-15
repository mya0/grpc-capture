import * as grpc from '@grpc/grpc-js';
import { ResponseHandler, ResponseMode } from '../src/response-handler';

describe('ResponseHandler', () => {
  let responseHandler: ResponseHandler;
  let mockCallback: jest.Mock;

  beforeEach(() => {
    mockCallback = jest.fn();
  });

  describe('constructor', () => {
    it('デフォルトレスポンスモードを使用する', () => {
      responseHandler = new ResponseHandler();
      responseHandler.handleResponse('testMethod', mockCallback);
      
      expect(mockCallback).toHaveBeenCalledWith({
        code: grpc.status.UNAVAILABLE,
        message: 'Service temporarily unavailable - testMethod'
      });
    });

    it('指定されたレスポンスモードを使用する', () => {
      responseHandler = new ResponseHandler('success');
      responseHandler.handleResponse('testMethod', mockCallback);
      
      expect(mockCallback).toHaveBeenCalledWith(null, {
        message: 'Response from testMethod'
      });
    });

    it('環境変数からレスポンスモードを取得する', () => {
      const originalEnv = process.env.GRPC_RESPONSE_MODE;
      process.env.GRPC_RESPONSE_MODE = 'not_found';
      
      responseHandler = new ResponseHandler();
      responseHandler.handleResponse('testMethod', mockCallback);
      
      expect(mockCallback).toHaveBeenCalledWith({
        code: grpc.status.NOT_FOUND,
        message: 'Method testMethod not found'
      });
      
      process.env.GRPC_RESPONSE_MODE = originalEnv;
    });
  });

  describe('handleResponse', () => {
    describe('successモード', () => {
      beforeEach(() => {
        responseHandler = new ResponseHandler('success');
      });

      it('成功レスポンスを返す', () => {
        responseHandler.handleResponse('getUserInfo', mockCallback);
        
        expect(mockCallback).toHaveBeenCalledWith(null, {
          message: 'Response from getUserInfo'
        });
      });
    });

    describe('errorモード', () => {
      beforeEach(() => {
        responseHandler = new ResponseHandler('error');
      });

      it('UNAVAILABLEエラーを返す', () => {
        responseHandler.handleResponse('getUserInfo', mockCallback);
        
        expect(mockCallback).toHaveBeenCalledWith({
          code: grpc.status.UNAVAILABLE,
          message: 'Service temporarily unavailable - getUserInfo'
        });
      });
    });

    describe('not_foundモード', () => {
      beforeEach(() => {
        responseHandler = new ResponseHandler('not_found');
      });

      it('NOT_FOUNDエラーを返す', () => {
        responseHandler.handleResponse('nonExistentMethod', mockCallback);
        
        expect(mockCallback).toHaveBeenCalledWith({
          code: grpc.status.NOT_FOUND,
          message: 'Method nonExistentMethod not found'
        });
      });
    });

    describe('permission_deniedモード', () => {
      beforeEach(() => {
        responseHandler = new ResponseHandler('permission_denied');
      });

      it('PERMISSION_DENIEDエラーを返す', () => {
        responseHandler.handleResponse('restrictedMethod', mockCallback);
        
        expect(mockCallback).toHaveBeenCalledWith({
          code: grpc.status.PERMISSION_DENIED,
          message: 'Permission denied for restrictedMethod'
        });
      });
    });

    describe('大文字小文字の処理', () => {
      it('レスポンスモードの大文字小文字を正しく処理する', () => {
        responseHandler = new ResponseHandler('SUCCESS' as ResponseMode);
        responseHandler.handleResponse('testMethod', mockCallback);
        
        expect(mockCallback).toHaveBeenCalledWith(null, {
          message: 'Response from testMethod'
        });
      });
    });

    describe('未知のモード', () => {
      it('未知のモードの場合はデフォルト（error）を使用する', () => {
        responseHandler = new ResponseHandler('unknown_mode' as ResponseMode);
        responseHandler.handleResponse('testMethod', mockCallback);
        
        expect(mockCallback).toHaveBeenCalledWith({
          code: grpc.status.UNAVAILABLE,
          message: 'Service temporarily unavailable - testMethod'
        });
      });
    });
  });
});