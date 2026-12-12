# okazuri_bot 仕様

DLsite のオカズリ(LBL レーベル)雑誌の掲載作品を検索する Discord ボット。Cloudflare Workers(Hono + discord-hono + Drizzle/D1)。
仕様を変えたときは、このファイルも必ず更新する。

## 構成

| 場所 | 役割 |
|---|---|
| `src/index.ts` | Hono。`/api/bot/interaction` に discord-hono、`scheduled` で雑誌の取得を起動 |
| `src/endpoints.ts` | HTTP エンドポイント(`/api/bot/internal/fetch-magazines`、検索) |
| `src/cmd/` | スラッシュコマンド・コンテキストメニュー・コンポーネント |
| `src/cmd_handler.ts` | 検索の実行と返信(`searchHandler`) |
| `src/search/` | 検索クライアント(オカズリ検索 API、Google、Bing) |
| `src/magazines.ts` | D1 の雑誌・号・作品の検索、DLsite からの取得(`Fetcher`、`fetchMagazines`) |
| `src/dlsite.ts`, `src/html.ts` | DLsite の HTML 取得・解析 |
| `src/issue-name.ts`, `src/number-search.ts` | 号の名前の正規化と検索用キー |
| `src/schema.ts` | D1 のテーブル |

## 設定

`wrangler.jsonc`: Worker 名 `okazuri-bot`、cron `0 0 * * *`(毎日)、配置 `aws:ap-northeast-1`、ルートは `okazuri.nae.quest/api/bot/interaction*` と `/api/bot/internal/*` など、Worker が処理するパスだけ(静的サイトは Workers の静的アセット)、D1 は `DB`(okazuri)。
`vars`: `WORKER_URL`、`MAGAZINE_IDS`(対象の LBL id、11件)。

シークレット(`example.dev.vars`): `APPLICATION_ID`, `PUBLIC_KEY`, `BOT_TOKEN`, `OKAZURI_API_URL`(既定 `https://okazuri.nae.quest/api/v1`), `ERROR_LOG_WEBHOOK`, `CRON_SECRET`。コミットしない。

## テーブル(D1)

- `magazines`: id, name, cursorNumberId, cursorPage, completed(取得の進み具合)
- `numbers`: id, name, nameRaw, num, date, magazineId(雑誌の号)
- `authors`: 作者
- `works`: id, name, date, position, numberId, authorId(号に載った作品)

## Discord コマンド

- `/search`: 作品名などを検索する。`by_magazine`(日本語名は「雑誌で検索」) を付けると、入力した作品が載った号の名前に直して検索する。
- `/works`: 雑誌の作品一覧。号の名前(オートコンプリート付き)から掲載作品を一覧する(`listWorks`、`searchNumberNames`)。
- コンテキストメニュー「これらを検索」(`search_this`、設定付きは `search_this_option`):メッセージ中の URL からタイトルを取り(`titlesByUrls`。API の `GET /okazuri/title` が、保存済みの作品、なければページから答える。非対応サイトや失敗は除く)、検索する。
- `/magazine`(旧 `from_work`): 作品名から雑誌を探す。

検索結果は `searchMultiple` で複数クエリを順に検索し、`resultToText` で整形、`splitText` で 2000 文字ごとに分けて返信する。
号が見つからない(`NotFoundError`)ときは利用者向けの案内のみ。okazuri-search-api が時間内に答えない(`isTimeoutError`)ときは「検索が時間内に終わりませんでした」と返し、開発者への通知はしない。それ以外の失敗は汎用メッセージを返し、`ERROR_LOG_WEBHOOK` にエラーを通知する。

## 検索

- オカズリ検索 API: `GET {OKAZURI_API_URL}/okazuri/search?q=…&live=off`。応答の JSON のキーは snake_case(`is_legal`、`translation_ja` など)。
- URL からタイトル: `GET {OKAZURI_API_URL}/okazuri/title?url=…`(1 回に 10 件まで。`titlesByUrls` が分けて呼ぶ)。
- `GET /:engine/search`、`GET /:engine/images/search`: engine は `google` か `bing`。`q` は 1〜150 文字、`start` は 0 以上(任意)。

okazuri-search-api への fetch は、答えが返らないときに操作が固まらないよう `AbortSignal.timeout` で打ち切る。検索(`/okazuri/search`、google の `/search`)とローマ字変換(`/romaji`)は 8 秒(`OKAZURI_SEARCH_TIMEOUT_MS`、`OKAZURI_ROMAJI_TIMEOUT_MS`)、題名の取得(`/okazuri/title`)は API がページを読むため 15 秒(`OKAZURI_TITLE_TIMEOUT_MS`)。打ち切りは `TimeoutError`/`AbortError` として例外になり、`isTimeoutError` で時間切れと見分ける。

## 雑誌の取得 `POST /api/bot/internal/fetch-magazines`

- `Authorization: Bearer ${CRON_SECRET}` を定数時間比較(`safeEqual`)で検査。一致しなければ 404。
- `labelIds` は最大 50 件、各 `^LBL\d+$` に一致すること。
- 親モードが子のチャンクを順に呼ぶ。`MAX_CHUNKS` 40、`DRIVE_MS` 60 秒。
- `scheduled`(毎日)は `triggerFetchMagazines(env)` で起動する。
- 1 回のリクエスト数に上限がある(`DEFAULT_MAX_REQUESTS` 6、SQL パラメータは `MAX_PARAMS` 100 以下)。

## セキュリティ上の注意

- Discord の `/api/bot/interaction` は `PUBLIC_KEY` による署名検証に頼る。
- `/api/bot/internal/*` は `CRON_SECRET` が唯一の防御。
- 検索エンドポイントは認証なしだが、`q` の長さと engine を検査する。
- 外部サイトの HTML を解析するので、結果は必ず長さ・形式を検査して使う。
- トークン・Webhook URL をコードやログに含めない。
