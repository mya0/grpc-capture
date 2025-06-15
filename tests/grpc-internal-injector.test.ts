import * as grpc from '@grpc/grpc-js';
import { 
  _hasRetrieveHandler,
  _hasRespondWithError, 
  _hasHandlers
} from '../src/grpc-internal-injector.js';

describe('gRPC Internal API', () => {
  let server: grpc.Server;
  
  beforeEach(() => {
    server = new grpc.Server();
  });
  
  afterEach(() => {
    server.forceShutdown();
  });

  it('必要な内部APIが全て利用可能', () => {
    expect(_hasRetrieveHandler(server)).toBe(true);
    expect(_hasRespondWithError(server)).toBe(true);
    expect(_hasHandlers(server)).toBe(true);
  });
});