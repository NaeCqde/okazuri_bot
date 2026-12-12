import { ApplicationIntegrationType, Locale, PermissionFlagsBits } from 'discord-api-types/v10';
import { makeMessageCommand } from 'discord-hono';

import { searchHandler, titlesFromUrls } from '../cmd_handler';
import { isTimeoutError, TIMEOUT_MESSAGE } from '../consts';
import { getUrls } from '../formatter';
import { factory } from '../init';
import { reply } from '../reply';

export const searchThisCommand = factory.command(
    makeMessageCommand('Search this')
        .name_localizations({ [Locale.Japanese]: 'これらを検索' })
        .default_member_permissions(PermissionFlagsBits.ViewChannel.toString())
        .integration_types([
            ApplicationIntegrationType.GuildInstall,
            ApplicationIntegrationType.UserInstall,
        ]),
    (c) => {
        const urls: string[] = getUrls(c.ref.messages?.[c.ref.target_id]?.content ?? '');

        if (urls.length) {
            return c.resDefer(async (c) => {
                let queries: string[];

                try {
                    queries = await titlesFromUrls(c.env.OKAZURI_API_URL, urls);
                } catch (e) {
                    // 題名の取得が時間内に終わらなかった(okazuri-search-api が答えない)。待たせ続けず、返事をする
                    if (!isTimeoutError(e)) throw e;

                    await reply(c, [TIMEOUT_MESSAGE]);

                    return;
                }

                if (!queries.length) {
                    await c.flags('SUPPRESS_EMBEDS').followup({
                        content: '# 検索結果\n## なし',
                    });

                    return;
                }

                return searchHandler(c, queries, false, 'search_this');
            });
        }

        return c.flags('EPHEMERAL', 'SUPPRESS_EMBEDS').res({
            content: '# 検索結果\n## なし',
        });
    }
);
