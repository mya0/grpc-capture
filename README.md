# grpc-capture

gRPCサーバーを起動し、受信したリクエストを表示するツールです。
.protoファイルを指定することで、リクエストの詳細を表示できます。

ログをファイルに保存する機能はなく、再起動すると削除されます。

## 使用方法

### 1. 設定ファイルを作成
```bash
cp .env.sample .env
```

### 2. .protoファイルを配置
`protos/` ディレクトリに `.proto` ファイルを配置します：

```
protos/
  ├── user.proto
  └── order.proto
```

### 3. Dockerでサーバー起動
```bash
docker compose up --build
```

- gRPCサーバー: `localhost:50051`
- ログ確認: `http://localhost:3000`

### 4. gRPCクライアントからアクセス
任意のgRPCクライアントから `localhost:50051` に接続してリクエストを送信すると、ログに記録されます。


## 環境変数

| 変数 | デフォルト値 | 説明 |
|------|-------------|------|
| `GRPC_PROTOS_DIR` | `./protos` | .protoファイルのディレクトリ |
| `GRPC_RESPONSE_MODE` | `error` | レスポンス形式（`success`/`error`/`not_found`/`permission_denied`）読み込ませた.protoファイルに存在しないメソッドの場合、常に`Unimplemented`が返されます。 |
| `GRPC_LOG_LEVEL` | `basic` | ログレベル（`none`/`basic`/`detailed`） |
| `GRPC_LOG_FORMAT` | `readable` | 出力形式（`readable`/`json`） |
| `GRPC_HTTP_ENABLED` | `true` | HTTPログサーバー有効/無効 |
| `HTTP_PORT` | `3000` | HTTPサーバーのポート番号 |
| `GRPC_PORT` | `50051` | gRPCサーバーのポート番号 |
