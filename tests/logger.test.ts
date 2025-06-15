import { GrpcLogger, LogLevel, LogFormat, DEFAULT_LOG_LEVEL, DEFAULT_LOG_FORMAT } from '../src/logger';
import { LogStorage } from '../src/log-storage';
import * as grpc from '@grpc/grpc-js';

const createMockCall = (request: any = {}, metadata: { [key: string]: any } = {}, peer: string = '127.0.0.1:12345') => {
  const metadataMap = new grpc.Metadata();
  Object.entries(metadata).forEach(([key, value]) => {
    metadataMap.set(key, value);
  });

  return {
    request,
    metadata: metadataMap,
    getPeer: () => peer
  } as grpc.ServerUnaryCall<any, any>;
};

describe('GrpcLogger', () => {
  let logStorage: LogStorage;
  let consoleSpy: jest.SpyInstance;

  beforeEach(() => {
    logStorage = new LogStorage(100);
    consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    delete process.env.GRPC_LOG_LEVEL;
    delete process.env.GRPC_LOG_FORMAT;
  });

  afterEach(() => {
    consoleSpy.mockRestore();
  });

  describe('constructor', () => {
    it('デフォルト値が正しく設定される', () => {
      const logger = new GrpcLogger();
      expect(logger['logLevel']).toBe(DEFAULT_LOG_LEVEL);
      expect(logger['logFormat']).toBe(DEFAULT_LOG_FORMAT);
    });

    it('パラメーターで指定した値が設定される', () => {
      const logger = new GrpcLogger('detailed', 'json', logStorage);
      expect(logger['logLevel']).toBe('detailed');
      expect(logger['logFormat']).toBe('json');
      expect(logger['logStorage']).toBe(logStorage);
    });

    it('環境変数から設定値を読み込む', () => {
      process.env.GRPC_LOG_LEVEL = 'detailed';
      process.env.GRPC_LOG_FORMAT = 'json';
      
      const logger = new GrpcLogger();
      expect(logger['logLevel']).toBe('detailed');
      expect(logger['logFormat']).toBe('json');
    });

    it('パラメーターが環境変数より優先される', () => {
      process.env.GRPC_LOG_LEVEL = 'detailed';
      process.env.GRPC_LOG_FORMAT = 'json';
      
      const logger = new GrpcLogger('basic', 'readable');
      expect(logger['logLevel']).toBe('basic');
      expect(logger['logFormat']).toBe('readable');
    });
  });

  describe('logMethodCall', () => {
    let logger: GrpcLogger;
    let mockCall: grpc.ServerUnaryCall<any, any>;

    beforeEach(() => {
      logger = new GrpcLogger('basic', 'readable', logStorage);
      mockCall = createMockCall(
        { userId: 123, name: 'test' },
        { 'user-agent': 'grpc-test', 'authorization': 'Bearer token' },
        '192.168.1.1:54321'
      );
    });

    it('ログストレージにログが保存される', () => {
      logger.logMethodCall('UserService', 'getUser', mockCall);
      
      const logs = logStorage.getLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].method).toBe('UserService.getUser');
      expect(logs[0].peer).toBe('192.168.1.1:54321');
      expect(logs[0].metadata).toEqual({ 'user-agent': 'grpc-test', 'authorization': 'Bearer token' });
      expect(logs[0].payload).toEqual({ userId: 123, name: 'test' });
    });

    it('serviceNameがundefinedの場合はmethodNameのみ使用される', () => {
      logger.logMethodCall(undefined, 'getUser', mockCall);
      
      const logs = logStorage.getLogs();
      expect(logs[0].method).toBe('getUser');
    });

    describe('logLevel: none', () => {
      it('ログストレージには保存されるがコンソール出力されない', () => {
        const logger = new GrpcLogger('none', 'readable', logStorage);
        logger.logMethodCall('UserService', 'getUser', mockCall);
        
        expect(logStorage.getLogCount()).toBe(1);
        expect(consoleSpy).not.toHaveBeenCalled();
      });
    });

    describe('logLevel: basic, logFormat: readable', () => {
      it('基本的なログが出力される', () => {
        logger.logMethodCall('UserService', 'getUser', mockCall);
        
        expect(consoleSpy).toHaveBeenCalledTimes(1);
        const logCall = consoleSpy.mock.calls[0][0];
        expect(logCall).toMatch(/\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] UserService\.getUser - 192\.168\.1\.1:54321/);
      });
    });

    describe('logLevel: basic, logFormat: json', () => {
      beforeEach(() => {
        logger = new GrpcLogger('basic', 'json', logStorage);
      });

      it('JSON形式でログが出力される', () => {
        logger.logMethodCall('UserService', 'getUser', mockCall);
        
        expect(consoleSpy).toHaveBeenCalledTimes(1);
        const logOutput = consoleSpy.mock.calls[0][0];
        const logData = JSON.parse(logOutput);
        
        expect(logData.method).toBe('UserService.getUser');
        expect(logData.peer).toBe('192.168.1.1:54321');
        expect(logData.timestamp).toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/);
        expect(logData.metadata).toBeUndefined();
        expect(logData.payload).toBeUndefined();
      });
    });

    describe('logLevel: detailed, logFormat: readable', () => {
      beforeEach(() => {
        logger = new GrpcLogger('detailed', 'readable', logStorage);
      });

      it('詳細なログが出力される', () => {
        logger.logMethodCall('UserService', 'getUser', mockCall);
        
        expect(consoleSpy).toHaveBeenCalledTimes(12);
        const allOutput = consoleSpy.mock.calls.map(call => call[0]).join('\n');
        
        expect(allOutput).toContain('gRPC Method Called: UserService.getUser');
        expect(allOutput).toContain('Peer: 192.168.1.1:54321');
        expect(allOutput).toContain('user-agent: grpc-test');
        expect(allOutput).toContain('authorization: Bearer token');
        expect(allOutput).toContain('"userId": 123');
        expect(allOutput).toContain('"name": "test"');
      });

      it('メタデータが空の場合は(none)と表示される', () => {
        const emptyMetadataCall = createMockCall({ userId: 123 }, {});
        logger.logMethodCall('UserService', 'getUser', emptyMetadataCall);
        
        const allOutput = consoleSpy.mock.calls.map(call => call[0]).join('\n');
        expect(allOutput).toContain('Metadata: (none)');
      });

      it('ペイロードが空の場合は(empty)と表示される', () => {
        const emptyPayloadCall = createMockCall({}, { 'user-agent': 'test' });
        logger.logMethodCall('UserService', 'getUser', emptyPayloadCall);
        
        const allOutput = consoleSpy.mock.calls.map(call => call[0]).join('\n');
        expect(allOutput).toContain('(empty)');
      });
    });

    describe('logLevel: detailed, logFormat: json', () => {
      beforeEach(() => {
        logger = new GrpcLogger('detailed', 'json', logStorage);
      });

      it('詳細なJSON形式でログが出力される', () => {
        logger.logMethodCall('UserService', 'getUser', mockCall);
        
        expect(consoleSpy).toHaveBeenCalledTimes(1);
        const logOutput = consoleSpy.mock.calls[0][0];
        const logData = JSON.parse(logOutput);
        
        expect(logData.method).toBe('UserService.getUser');
        expect(logData.peer).toBe('192.168.1.1:54321');
        expect(logData.metadata).toEqual({ 'user-agent': 'grpc-test', 'authorization': 'Bearer token' });
        expect(logData.payload).toEqual({ userId: 123, name: 'test' });
      });

      it('空のメタデータとペイロードはnullとして出力される', () => {
        const emptyCall = createMockCall({}, {});
        logger.logMethodCall('UserService', 'getUser', emptyCall);
        
        const logOutput = consoleSpy.mock.calls[0][0];
        const logData = JSON.parse(logOutput);
        
        expect(logData.metadata).toBeNull();
        expect(logData.payload).toBeNull();
      });
    });
  });

  describe('logUnimplementedCall', () => {
    let logger: GrpcLogger;

    beforeEach(() => {
      logger = new GrpcLogger('basic', 'readable', logStorage);
    });

    it('ログストレージにエラーログが保存される', () => {
      logger.logUnimplementedCall('UnknownService.unknownMethod', '127.0.0.1:12345');
      
      const logs = logStorage.getLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].method).toBe('UnknownService.unknownMethod');
      expect(logs[0].peer).toBe('127.0.0.1:12345');
      expect(logs[0].metadata).toEqual({ error: 'UNIMPLEMENTED' });
      expect(logs[0].payload).toEqual({ error: 'Method not implemented' });
    });

    describe('logLevel: none', () => {
      it('ログストレージには保存されるがコンソール出力されない', () => {
        const logger = new GrpcLogger('none', 'readable', logStorage);
        logger.logUnimplementedCall('unknownMethod', '127.0.0.1:12345');
        
        expect(logStorage.getLogCount()).toBe(1);
        expect(consoleSpy).not.toHaveBeenCalled();
      });
    });

    describe('logLevel: basic, logFormat: readable', () => {
      it('基本的なエラーログが出力される', () => {
        logger.logUnimplementedCall('unknownMethod', '127.0.0.1:12345');
        
        expect(consoleSpy).toHaveBeenCalledTimes(1);
        const logCall = consoleSpy.mock.calls[0][0];
        expect(logCall).toMatch(/\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] unknownMethod - 127\.0\.0\.1:12345 \(UNIMPLEMENTED\)/);
      });
    });

    describe('logLevel: basic, logFormat: json', () => {
      beforeEach(() => {
        logger = new GrpcLogger('basic', 'json', logStorage);
      });

      it('JSON形式でエラーログが出力される', () => {
        logger.logUnimplementedCall('unknownMethod', '127.0.0.1:12345');
        
        expect(consoleSpy).toHaveBeenCalledTimes(1);
        const logOutput = consoleSpy.mock.calls[0][0];
        const logData = JSON.parse(logOutput);
        
        expect(logData.method).toBe('unknownMethod');
        expect(logData.peer).toBe('127.0.0.1:12345');
        expect(logData.status).toBe('UNIMPLEMENTED');
        expect(logData.timestamp).toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/);
      });
    });

    describe('logLevel: detailed, logFormat: readable', () => {
      beforeEach(() => {
        logger = new GrpcLogger('detailed', 'readable', logStorage);
      });

      it('詳細なエラーログが出力される', () => {
        logger.logUnimplementedCall('unknownMethod', '127.0.0.1:12345');
        
        expect(consoleSpy).toHaveBeenCalledTimes(9);
        const allOutput = consoleSpy.mock.calls.map(call => call[0]).join('\n');
        
        expect(allOutput).toContain('gRPC Unimplemented Method: unknownMethod');
        expect(allOutput).toContain('Peer: 127.0.0.1:12345');
        expect(allOutput).toContain('Status: UNIMPLEMENTED');
        expect(allOutput).toContain('Method unknownMethod is not implemented');
      });
    });

    describe('logLevel: detailed, logFormat: json', () => {
      beforeEach(() => {
        logger = new GrpcLogger('detailed', 'json', logStorage);
      });

      it('詳細なJSON形式でエラーログが出力される', () => {
        logger.logUnimplementedCall('unknownMethod', '127.0.0.1:12345');
        
        expect(consoleSpy).toHaveBeenCalledTimes(1);
        const logOutput = consoleSpy.mock.calls[0][0];
        const logData = JSON.parse(logOutput);
        
        expect(logData.method).toBe('unknownMethod');
        expect(logData.peer).toBe('127.0.0.1:12345');
        expect(logData.status).toBe('UNIMPLEMENTED');
        expect(logData.timestamp).toMatch(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z/);
      });
    });
  });

  describe('LogStorageが設定されていない場合', () => {
    it('logMethodCallでエラーが発生しない', () => {
      const logger = new GrpcLogger('basic', 'readable');
      const mockCall = createMockCall();
      
      expect(() => {
        logger.logMethodCall('TestService', 'testMethod', mockCall);
      }).not.toThrow();
    });

    it('logUnimplementedCallでエラーが発生しない', () => {
      const logger = new GrpcLogger('basic', 'readable');
      
      expect(() => {
        logger.logUnimplementedCall('unknownMethod', '127.0.0.1:12345');
      }).not.toThrow();
    });
  });
});