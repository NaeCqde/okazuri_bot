import { env } from 'node:process';
import { OKAZURI_SEARCH_TIMEOUT_MS } from '../../consts';
import type { GoogleSearchResult } from '../../types';
import { genSearchN } from '../base';

export const googleN = genSearchN(search, 20);

export async function search(query: string, start: number): Promise<GoogleSearchResult[]> {
    query = encodeURIComponent(query);

    const resp = await fetch(env.OKAZURI_API_URL + `/search?q=${query}&start=${start}`, {
        signal: AbortSignal.timeout(OKAZURI_SEARCH_TIMEOUT_MS),
    });

    if (!resp.ok) {
        throw Error(`okazuri: Status code error from google: ${resp.status} ${resp.headers.get('server') ?? ''}`);
    }

    return await resp.json();
}
