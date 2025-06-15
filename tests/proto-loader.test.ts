import path from 'path';
import { ProtoFileLoader, FileSystemInterface } from '../src/proto-loader';

jest.mock('path');

const mockedPath = jest.mocked(path);

describe('ProtoFileLoader', () => {
  let protoLoader: ProtoFileLoader;
  let mockFileSystem: FileSystemInterface;
  let consoleSpy: jest.SpyInstance;

  beforeEach(() => {
    jest.clearAllMocks();
    consoleSpy = jest.spyOn(console, 'log').mockImplementation();
    
    mockFileSystem = {
      existsSync: jest.fn(),
      readdirSync: jest.fn()
    };
    
    protoLoader = new ProtoFileLoader(undefined, mockFileSystem);
    mockedPath.join.mockImplementation((...paths) => paths.join('/'));
  });

  afterEach(() => {
    consoleSpy.mockRestore();
  });

  describe('constructor', () => {
    it('デフォルトのprotosディレクトリを使用する', () => {
      const loader = new ProtoFileLoader();
      expect(loader).toBeDefined();
    });

    it('指定されたprotosディレクトリを使用する', () => {
      const customDir = '/custom/protos';
      const loader = new ProtoFileLoader(customDir);
      expect(loader).toBeDefined();
    });

    it('環境変数からprotosディレクトリを取得する', () => {
      const originalEnv = process.env.GRPC_PROTOS_DIR;
      process.env.GRPC_PROTOS_DIR = '/env/protos';
      
      const loader = new ProtoFileLoader();
      expect(loader).toBeDefined();
      
      process.env.GRPC_PROTOS_DIR = originalEnv;
    });
  });

  describe('loadAllProtoFiles', () => {
    it('protosディレクトリが存在しない場合、空配列を返す', () => {
      jest.mocked(mockFileSystem.existsSync).mockReturnValue(false);
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      
      const result = protoLoader.loadAllProtoFiles('./protos');
      
      expect(result).toEqual([]);
      expect(consoleErrorSpy).toHaveBeenCalledWith('Protos directory not found: ./protos');
      
      consoleErrorSpy.mockRestore();
    });

    it('protosディレクトリが存在するがprotoファイルがない場合、空配列を返す', () => {
      jest.mocked(mockFileSystem.existsSync).mockReturnValue(true);
      jest.mocked(mockFileSystem.readdirSync).mockReturnValue([]);
      
      const result = protoLoader.loadAllProtoFiles('./protos');
      
      expect(result).toEqual([]);
      expect(consoleSpy).toHaveBeenCalledWith('Found 0 proto files:', []);
    });

    it('protoファイルを正しくフィルタリングする、存在しないファイルでエラーが発生する', () => {
      jest.mocked(mockFileSystem.existsSync).mockReturnValue(true);
      jest.mocked(mockFileSystem.readdirSync).mockReturnValue([
        'service.proto',
        'readme.txt',
        'another.proto',
        'config.json'
      ]);
      
      const loadAllProtoFiles = () => protoLoader.loadAllProtoFiles('./protos');
      expect(loadAllProtoFiles).toThrow();
      
      expect(consoleSpy).toHaveBeenCalledWith('Found 2 proto files:', [
        './protos/service.proto',
        './protos/another.proto'
      ]);
    });

    it('カスタムディレクトリを使用、存在しないファイルでエラーが発生する', () => {
      const customDir = '/custom/protos';
      jest.mocked(mockFileSystem.existsSync).mockReturnValue(true);
      jest.mocked(mockFileSystem.readdirSync).mockReturnValue(['test.proto']);
      
      const loadAllProtoFilesFromCustomDir = () => protoLoader.loadAllProtoFiles(customDir);
      expect(loadAllProtoFilesFromCustomDir).toThrow();
      
      expect(mockFileSystem.existsSync).toHaveBeenCalledWith(customDir);
      expect(mockFileSystem.readdirSync).toHaveBeenCalledWith(customDir);
    });
  });

});