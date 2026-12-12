import { MessageFlags, type APIInteractionResponseCallbackData } from 'discord-api-types/v10';

export const MAX_MESSAGE_LENGTH: number = 2000;

export const URL_PATTERN: RegExp = /https?:\/\/(?:[^ \n\t\.]+\.)+\w+\/[^ \n\t]+/g;

export const ERROR_MESSAGE: string = `#### エラーが発生しました
エラーを開発者に通知しました`;

export const ERROR_RESPONSE: APIInteractionResponseCallbackData = {
    content: ERROR_MESSAGE,
    flags: MessageFlags.Ephemeral,
};

/** 検索結果の返信に使うメッセージの最大数。超えた分は省略する */
export const MAX_REPLY_MESSAGES: number = 1;

/** 結果が多くて省略したときに、続きを見てもらうサイトの検索ページ */
export const WEB_SEARCH_URL: string = 'https://okazuri.nae.quest/search';

/**
 * okazuri-search-api の検索(GET /okazuri/search)を待つ時間(ミリ秒)。
 * これを過ぎたら打ち切って、操作が固まらないようにする(API が答えないと、応答を待ったまま何も返らなくなる)。
 */
export const OKAZURI_SEARCH_TIMEOUT_MS: number = 8000;

/**
 * okazuri-search-api の題名の取得(GET /okazuri/title)を待つ時間(ミリ秒)。
 * 保存していない作品は API がページを読んでから答えるので、検索より長く待つ(ページ 1 枚に数秒かかることがある)。
 */
export const OKAZURI_TITLE_TIMEOUT_MS: number = 15000;

/** okazuri-search-api のローマ字変換(GET /romaji)を待つ時間(ミリ秒)。変換だけなので、検索と同じだけ待つ */
export const OKAZURI_ROMAJI_TIMEOUT_MS: number = 8000;

/** okazuri-search-api が時間内に答えなかったときの返信 */
export const TIMEOUT_MESSAGE: string = `#### 検索が時間内に終わりませんでした
時間をおいて、もう一度お試しください`;

/**
 * fetch を打ち切ったために起きた例外か(AbortSignal.timeout は TimeoutError、AbortController.abort は AbortError)。
 * 時間切れは利用者への返信で伝えるので、開発者への通知からは外す。
 */
export function isTimeoutError(e: unknown): boolean {
    return e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
}
