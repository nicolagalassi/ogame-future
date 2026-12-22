import { describe, expect, it } from 'vitest';
import { MemoryStore, Store } from '../src/core/storage';
import { translator } from '../src/core/i18n';
import { NEWS, newerVersion } from '../src/data/news';
import { mountNewsTab, NEWS_SEEN_KEY } from '../src/modules/news';

const INBOX = `<div id="messagescomponent"><div class="content"><h3>Newsfeed</h3><div class="mainTabs">
  <div class="singleTab marker" data-category-id="2"><div class="tabImage"></div><div class="tabLabel">Flotte</div></div>
  <div class="singleTab" data-category-id="1"><div class="tabImage"></div><div class="tabLabel">Comunicazione</div></div>
</div><div class="messageContent"><div id="messages">reports</div></div></div></div>`;

describe('Future tab in the inbox', () => {
  it('sits after the game\'s tabs, opens the news in place of the messages, and steps aside for a game tab', () => {
    document.body.innerHTML = INBOX;
    const shared = new Store(new MemoryStore(), 'future');
    const d = { doc: document, shared, t: translator('it'), locale: 'it' as const, version: '1.33.3' };
    mountNewsTab(d);
    mountNewsTab(d);
    const tabs = [...document.querySelectorAll<HTMLElement>('.mainTabs .singleTab')];
    expect(tabs.map((x) => x.querySelector('.tabLabel')?.textContent)).toEqual(['Flotte', 'Comunicazione', 'Future']);
    const future = tabs[2]!;
    // Not opened yet for this version: the game's «new» counter says so.
    expect(future.querySelector<HTMLElement>('.newMessagesCount')!.style.display).toBe('');

    let gameSaw = 0;
    document.querySelector('.mainTabs')!.parentElement!.addEventListener('click', () => gameSaw++);
    future.click();
    expect(gameSaw).toBe(0);
    expect(future.classList.contains('marker')).toBe(true);
    expect(tabs[0]!.classList.contains('marker')).toBe(false);
    // In the game's message area, its own content hidden behind a class.
    const panel = document.getElementById('fut-news')!;
    expect(panel.parentElement!.classList.contains('messageContent')).toBe(true);
    expect(panel.parentElement!.classList.contains('fut-news-on')).toBe(true);
    expect(document.getElementById('messages')).not.toBeNull();
    expect(panel.querySelectorAll('section')).toHaveLength(NEWS.length);
    expect(panel.querySelector('section h4')!.textContent).toContain(`Versione ${NEWS[0]!.version}`);
    // The first item's kind, in words: read from the newest entry, whatever the release.
    expect(panel.querySelector('section .kind')!.textContent).toBe({ new: 'Nuovo', better: 'Migliorato', fix: 'Corretto' }[NEWS[0]!.items[0]![0]]);
    // The version running is marked.
    expect(panel.querySelector('section h4 .now')).not.toBeNull();
    expect([...panel.querySelectorAll('.legend .kind')].map((k) => k.textContent)).toEqual(['Nuovo', 'Migliorato', 'Corretto']);
    expect(shared.get(NEWS_SEEN_KEY, '')).toBe(NEWS[0]!.version);
    expect(future.querySelector<HTMLElement>('.newMessagesCount')!.style.display).toBe('none');

    tabs[1]!.click();
    expect(document.getElementById('fut-news')).toBeNull();
    expect(document.querySelector('.messageContent')!.classList.contains('fut-news-on')).toBe(false);
    expect(future.classList.contains('marker')).toBe(false);
  });

  it('every version has its four languages, newest first', () => {
    for (const e of NEWS) for (const [, text] of e.items) for (const l of ['it', 'en', 'fr', 'de'] as const) expect(text[l].length).toBeGreaterThan(10);
    for (let i = 1; i < NEWS.length; i++) expect(newerVersion(NEWS[i - 1]!.version, NEWS[i]!.version)).toBe(true);
    expect(newerVersion('1.31.0', '1.31.0')).toBe(false);
    expect(newerVersion('1.4.0', '1.31.0')).toBe(false);
  });
});
