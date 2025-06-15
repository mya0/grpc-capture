import { LogStorage } from '../src/log-storage';
import { ResponseHandler, ResponseMode } from '../src/response-handler';
import * as grpc from '@grpc/grpc-js';

describe('Integration Tests', () => {
  describe('LogStorage と ResponseHandler の連携', () => {
    let logStorage: LogStorage;
    let responseHandler: ResponseHandler;

    beforeEach(() => {
      logStorage = new LogStorage();
      responseHandler = new ResponseHandler('success');
    });

    it('リクエストを処理してログに記録するフロー', () => {
      const methodName = 'getUserInfo';
      const peer = '127.0.0.1:12345';
      const metadata = { 'user-agent': 'grpc-client' };
      const payload = { userId: 123 };

      // ログを追加
      logStorage.addLog(methodName, peer, metadata, payload);

      // レスポンスを処理
      const mockCallback = jest.fn();
      responseHandler.handleResponse(methodName, mockCallback);

      // ログが正しく記録されていることを確認
      const logs = logStorage.getLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].method).toBe(methodName);
      expect(logs[0].peer).toBe(peer);
      expect(logs[0].metadata).toEqual(metadata);
      expect(logs[0].payload).toEqual(payload);

      // レスポンスが正しく処理されていることを確認
      expect(mockCallback).toHaveBeenCalledWith(null, {
        message: `Response from ${methodName}`
      });
    });

    it('複数のリクエストを連続処理する', () => {
      const requests = [
        { method: 'getUserInfo', peer: '127.0.0.1:12345' },
        { method: 'updateUser', peer: '127.0.0.1:12346' },
        { method: 'deleteUser', peer: '127.0.0.1:12347' }
      ];

      requests.forEach(req => {
        logStorage.addLog(req.method, req.peer);
        
        const mockCallback = jest.fn();
        responseHandler.handleResponse(req.method, mockCallback);
        
        expect(mockCallback).toHaveBeenCalledWith(null, {
          message: `Response from ${req.method}`
        });
      });

      const logs = logStorage.getLogs();
      expect(logs).toHaveLength(3);
      
      requests.forEach((req, index) => {
        expect(logs[index].method).toBe(req.method);
        expect(logs[index].peer).toBe(req.peer);
      });
    });
  });

  describe('エラーハンドリングの統合テスト', () => {
    it('異なるレスポンスモードでのエラー処理', () => {
      const errorModes: Array<{ mode: ResponseMode, expectedCode: number }> = [
        { mode: 'error', expectedCode: grpc.status.UNAVAILABLE },
        { mode: 'not_found', expectedCode: grpc.status.NOT_FOUND },
        { mode: 'permission_denied', expectedCode: grpc.status.PERMISSION_DENIED }
      ];

      const logStorage = new LogStorage();

      errorModes.forEach(({ mode, expectedCode }) => {
        const responseHandler = new ResponseHandler(mode);
        const mockCallback = jest.fn();
        const methodName = `testMethod_${mode}`;
        
        logStorage.addLog(methodName, '127.0.0.1:12345');
        responseHandler.handleResponse(methodName, mockCallback);
        
        expect(mockCallback).toHaveBeenCalledWith(
          expect.objectContaining({
            code: expectedCode,
            message: expect.stringContaining(methodName)
          })
        );
      });

      // すべてのエラーがログに記録されていることを確認
      const logs = logStorage.getLogs();
      expect(logs).toHaveLength(errorModes.length);
    });
  });
});