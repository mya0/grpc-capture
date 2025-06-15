import { LogStorage } from '../src/log-storage';

describe('LogStorage', () => {
  let logStorage: LogStorage;

  beforeEach(() => {
    logStorage = new LogStorage(5);
  });

  describe('addLog', () => {
    it('ログエントリを正常に追加できる', () => {
      logStorage.addLog('testMethod', '127.0.0.1:12345');
      
      const logs = logStorage.getLogs();
      expect(logs).toHaveLength(1);
      expect(logs[0].method).toBe('testMethod');
      expect(logs[0].peer).toBe('127.0.0.1:12345');
      expect(logs[0].id).toBe('1');
    });

    it('メタデータとペイロードを含むログを追加できる', () => {
      const metadata = { 'user-agent': 'grpc-test' };
      const payload = { userId: 123, name: 'test' };
      
      logStorage.addLog('testMethod', '127.0.0.1:12345', metadata, payload);
      
      const logs = logStorage.getLogs();
      expect(logs[0].metadata).toEqual(metadata);
      expect(logs[0].payload).toEqual(payload);
    });

    it('空のメタデータとペイロードは未定義として保存される', () => {
      logStorage.addLog('testMethod', '127.0.0.1:12345', {}, {});
      
      const logs = logStorage.getLogs();
      expect(logs[0].metadata).toBeUndefined();
      expect(logs[0].payload).toBeUndefined();
    });

    it('最大ログ数を超えた場合、古いログが削除される', () => {
      for (let i = 1; i <= 6; i++) {
        logStorage.addLog(`method${i}`, `127.0.0.1:${12340 + i}`);
      }
      
      const logs = logStorage.getLogs();
      expect(logs).toHaveLength(5);
      expect(logs[0].method).toBe('method2');
      expect(logs[4].method).toBe('method6');
    });
  });

  describe('getLogs', () => {
    beforeEach(() => {
      for (let i = 1; i <= 3; i++) {
        logStorage.addLog(`method${i}`, `127.0.0.1:${12340 + i}`);
      }
    });

    it('すべてのログを返す', () => {
      const logs = logStorage.getLogs();
      expect(logs).toHaveLength(3);
    });

    it('指定した数のログを最新から返す', () => {
      const logs = logStorage.getLogs(2);
      expect(logs).toHaveLength(2);
      expect(logs[0].method).toBe('method2');
      expect(logs[1].method).toBe('method3');
    });

    it('0以下の制限値の場合、すべてのログを返す', () => {
      const logs = logStorage.getLogs(0);
      expect(logs).toHaveLength(3);
    });
  });

  describe('getLogById', () => {
    beforeEach(() => {
      logStorage.addLog('testMethod', '127.0.0.1:12345');
    });

    it('存在するIDでログを取得できる', () => {
      const log = logStorage.getLogById('1');
      expect(log).toBeDefined();
      expect(log?.method).toBe('testMethod');
    });

    it('存在しないIDの場合はundefinedを返す', () => {
      const log = logStorage.getLogById('999');
      expect(log).toBeUndefined();
    });
  });

  describe('clearLogs', () => {
    it('すべてのログとIDカウンターをクリアする', () => {
      logStorage.addLog('testMethod', '127.0.0.1:12345');
      expect(logStorage.getLogCount()).toBe(1);
      
      logStorage.clearLogs();
      expect(logStorage.getLogCount()).toBe(0);
      
      logStorage.addLog('newMethod', '127.0.0.1:12346');
      const logs = logStorage.getLogs();
      expect(logs[0].id).toBe('1');
    });
  });

  describe('getLogCount', () => {
    it('正しいログ数を返す', () => {
      expect(logStorage.getLogCount()).toBe(0);
      
      logStorage.addLog('method1', '127.0.0.1:12345');
      expect(logStorage.getLogCount()).toBe(1);
      
      logStorage.addLog('method2', '127.0.0.1:12346');
      expect(logStorage.getLogCount()).toBe(2);
    });
  });
});