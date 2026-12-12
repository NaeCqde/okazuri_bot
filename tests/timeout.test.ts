import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isTimeoutError, OKAZURI_SEARCH_TIMEOUT_MS, OKAZURI_TITLE_TIMEOUT_MS } from '../src/consts';
import { searchOkazuri, titlesByUrls } from '../src/search/okazuri';

type Call = { url: string; init?: RequestInit };

/**
 * fetch の代わり。okazuri-search-api が答えないときのように、打ち切られるまで決して答えない。
 * 打ち切りの signal がなければ永久に待つ(それを検出できるように、待ち続ける)。
 */
function fakeFetch(): Call[] {
    const calls: Call[] = [];

    globalThis.fetch = ((url: string | URL | Request, init?: RequestInit) => {
        calls.push({ url: String(url), init });

        return new Promise((_resolve, reject) => {
            init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
        });
    }) as typeof fetch;

    return calls;
}

function restoreFetch(real: typeof fetch): void {
    globalThis.fetch = real;
}

test('a search the API does not answer is given up as a timeout, not left hanging', async () => {
    const real = globalThis.fetch;
    const calls = fakeFetch();
    const started = Date.now();

    try {
        await assert.rejects(searchOkazuri('https://api.example/api/v1', 'test', 20), (e: unknown) => isTimeoutError(e));
    } finally {
        restoreFetch(real);
    }

    assert.ok(Date.now() - started < 2000, 'the search gives up at its timeout, not later');
    assert.equal(calls.length, 1, 'the search is asked once');
    assert.equal(calls[0].url, 'https://api.example/api/v1/okazuri/search?q=test&live=off');
    assert.ok(calls[0].init?.signal instanceof AbortSignal, 'the fetch is cut at a timeout');
});

test('a title lookup the API does not answer is given up as a timeout', async () => {
    const real = globalThis.fetch;
    const calls = fakeFetch();
    const started = Date.now();

    try {
        await assert.rejects(
            titlesByUrls('https://api.example/api/v1', ['https://example.com/a'], 20),
            (e: unknown) => isTimeoutError(e)
        );
    } finally {
        restoreFetch(real);
    }

    assert.ok(Date.now() - started < 2000, 'the title lookup gives up at its timeout, not later');
    assert.equal(calls.length, 1, 'no second request is made after the timeout');
    assert.ok(calls[0].init?.signal instanceof AbortSignal, 'the fetch is cut at a timeout');
});

test('the defaults: a search waits 8 s, a title lookup longer (the API reads the page first)', () => {
    assert.equal(OKAZURI_SEARCH_TIMEOUT_MS, 8000, 'a search waits 8 s');
    assert.ok(
        OKAZURI_TITLE_TIMEOUT_MS > OKAZURI_SEARCH_TIMEOUT_MS,
        'a title lookup waits longer than a search (the API reads the page first)'
    );
});

test('only a cut of the fetch counts as a timeout', () => {
    assert.equal(isTimeoutError(new DOMException('The operation was aborted due to timeout', 'TimeoutError')), true);
    assert.equal(isTimeoutError(new DOMException('The operation was aborted.', 'AbortError')), true);
    assert.equal(isTimeoutError(new Error('okazuri: Title not found')), false);
    assert.equal(isTimeoutError('boom'), false);
});
