const status = document.querySelector('#dictionary-status');
const fileChoice = document.querySelector('#file-choice');
const fileInput = document.querySelector('#dictionary-file');
const form = document.querySelector('#check-form');
const wordInput = document.querySelector('#word');
const checkButton = document.querySelector('#check-button');
const result = document.querySelector('#result');
const neighbours = document.querySelector('#neighbours');
const wordList = document.querySelector('#word-list');
const endings = document.querySelector('#endings');
const word_rev_list = document.querySelector('#word-rev-list');
const definition = document.querySelector('#definition');
const definition_text = document.querySelector('#definition-text');
const definition_credit = document.querySelector('#definition-credit');
const definition_source = document.querySelector('#definition-source');
const wiktionary_source = document.querySelector('#wiktionary-source');

const main_word_list = 'sowpods.txt';
const reversed_word_list = 'sowpods_reversed_words_sorted.txt';

const list_buffer_rows = 100;
const list_chunk_rows = 100;
const list_state = new WeakMap();

let words = [];
let reversed_words = [];
let definition_request = 0;

async function get_wiktionary_definition(word) {
    const response = await fetch(
        `https://en.wiktionary.org/api/rest_v1/page/definition/${encodeURIComponent(word.toLowerCase())}`,
        { headers: { 'Api-User-Agent': 'WordChecker/1.0' } }
    );
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Wiktionary: HTTP ${response.status}`);

    const entries = await response.json();
    for (const entry of entries.en ?? []) {
        for (const item of entry.definitions ?? []) {
            if (typeof item.definition !== 'string') continue;
            const template = document.createElement('template');
            template.innerHTML = item.definition;
            const text = template.content.textContent.trim();
            if (!text) continue;
            const base_link = template.content.querySelector('.form-of-definition .form-of-definition-link a[title]');
            return { text, base_word: base_link?.getAttribute('title') ?? null };
        }
    }
    return null;
}

async function get_definition(word) {
    const response = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word.toLowerCase())}`
    );
    if (response.status !== 404) {
        if (!response.ok) throw new Error(`Dictionary API: HTTP ${response.status}`);
        const entries = await response.json();
        for (const entry of entries) {
            for (const meaning of entry.meanings ?? []) {
                for (const item of meaning.definitions ?? []) {
                    if (typeof item.definition === 'string' && item.definition.trim()) {
                        return item.definition;
                    }
                }
            }
        }
    }

    const entry = await get_wiktionary_definition(word);
    if (!entry) return null;
    if (!entry.base_word || entry.base_word.toLowerCase() === word.toLowerCase()) return entry.text;

    try {
        const base_entry = await get_wiktionary_definition(entry.base_word);
        if (!base_entry) return `${entry.text} (Base-word definition unavailable.)`;
        const base_source = `https://en.wiktionary.org/wiki/${encodeURIComponent(entry.base_word)}`;
        return `${entry.text} — ${entry.base_word}: ${base_entry.text} (Source: ${base_source})`;
    } catch (error) {
        return `${entry.text} (Base-word lookup failed: ${error.message})`;
    }
}

function reverse_word(word) {
    return Array.from(word).reverse().join('');
}

function parse_word_list(text) {
    const entries = text.split(/\r?\n/).map((word) => word.trim()).filter(Boolean);
    if (entries.length === 0 || entries.some((word, index) =>
        !/^[A-Z]+$/.test(word) || (index > 0 && entries[index - 1] >= word)
    )) {
        throw new Error('The dictionary must contain sorted, unique uppercase words, one per line.');
    }
    return entries;
}

function find_insertion_index(entries, word) {
    let low = 0;
    let high = entries.length;
    while (low < high) {
        const middle = Math.floor((low + high) / 2);
        if (entries[middle] < word) low = middle + 1;
        else high = middle;
    }
    return low;
}

function dictionaries_loaded() {
    return words.length > 0 && reversed_words.length > 0;
}

function finish_loading() {
    if (!dictionaries_loaded()) return;
    status.textContent = `Dictionaries loaded (${words.length.toLocaleString()} words).`;
    fileChoice.hidden = true;
    checkButton.disabled = false;
    update_word();
}

async function loadDefaultDictionary() {
    if (location.protocol === 'file:') {
        status.textContent = `Choose ${main_word_list} and ${reversed_word_list} to load the dictionaries when opening this page directly.`;
        fileChoice.hidden = false;
        return;
    }

    try {
        const [response, reversed_response] = await Promise.all([
            fetch(main_word_list),
            fetch(reversed_word_list)
        ]);
        if (!response.ok) {
            throw new Error(`${main_word_list}: HTTP ${response.status}`);
        }
        if (!reversed_response.ok) {
            throw new Error(`${reversed_word_list}: HTTP ${reversed_response.status}`);
        }
        words = parse_word_list(await response.text());
        reversed_words = parse_word_list(await reversed_response.text());
        finish_loading();
    } catch (error) {
        status.textContent = `Could not load dictionaries: ${error.message}. Choose both files below.`;
        fileChoice.hidden = false;
    }
}

fileInput.addEventListener('change', async () => {
    try {
        for (const file of fileInput.files) {
            const entries = parse_word_list(await file.text());
            if (file.name.includes('reversed')) reversed_words = entries;
            else words = entries;
        }
        if (dictionaries_loaded()) finish_loading();
        else status.textContent = `Choose both ${main_word_list} and ${reversed_word_list}.`;
    } catch (error) {
        status.textContent = `Could not load dictionary: ${error.message}`;
    }
});

function clear_definition() {
    definition_request++;
    definition.hidden = true;
    definition_credit.hidden = true;
}

function clear_endings() {
    endings.hidden = true;
    word_rev_list.replaceChildren();
}

/**
 * Fill a list element with the entries around `target`, marking the match or insertion point.
 * @param {HTMLOListElement} list_element
 * @param {string[]} entries Sorted, unique entries.
 * @param {string} target The entry to look up in `entries`.
 * @param {(entry: string) => string} to_display Maps an entry to the text shown.
 * @returns {boolean} Whether `target` exists in `entries`.
 */
function render_nearby(list_element, entries, target, to_display = (entry) => entry) {
    const low = find_insertion_index(entries, target);
    const found = entries[low] === target;
    const first_after = low + (found ? 1 : 0);
    const marker = make_list_item(found ? to_display(target) : '', found ? 'match' : 'insertion');
    if (!found) marker.setAttribute('aria-label', `${to_display(target)} would appear here`);

    const start = Math.max(0, low - list_buffer_rows);
    const end = Math.min(entries.length, first_after + list_buffer_rows);
    list_state.set(list_element, { entries, to_display, start, end, marker });
    list_element.replaceChildren(
        ...make_list_items(entries, start, low, to_display),
        marker,
        ...make_list_items(entries, first_after, end, to_display)
    );
    return found;
}

function make_list_item(text, class_name = '') {
    const item = document.createElement('li');
    item.textContent = text;
    if (class_name) item.className = class_name;
    return item;
}

function make_list_items(entries, from, to, to_display) {
    return entries.slice(from, to).map((entry) => make_list_item(to_display(entry)));
}

/** Scroll a rendered list so its match or insertion marker is vertically centred. */
function center_list(list_element) {
    const state = list_state.get(list_element);
    if (!state) return;
    const { marker } = state;
    list_element.scrollTop = marker.offsetTop - (list_element.clientHeight - marker.offsetHeight) / 2;
}

/** Load more entries before or after the rendered ones when the user scrolls close to an edge. */
function extend_list(list_element) {
    const state = list_state.get(list_element);
    if (!state) return;
    const { entries, to_display } = state;
    const margin = list_element.clientHeight;

    if (state.start > 0 && list_element.scrollTop < margin) {
        const new_start = Math.max(0, state.start - list_chunk_rows);
        const previous_height = list_element.scrollHeight;
        list_element.prepend(...make_list_items(entries, new_start, state.start, to_display));
        list_element.scrollTop += list_element.scrollHeight - previous_height;
        state.start = new_start;
    }

    const distance_to_bottom = list_element.scrollHeight - list_element.scrollTop - list_element.clientHeight;
    if (state.end < entries.length && distance_to_bottom < margin) {
        const new_end = Math.min(entries.length, state.end + list_chunk_rows);
        list_element.append(...make_list_items(entries, state.end, new_end, to_display));
        state.end = new_end;
    }
}

function update_endings(word) {
    render_nearby(word_rev_list, reversed_words, reverse_word(word), reverse_word);
    endings.hidden = false;
    center_list(word_rev_list);
}

[wordList, word_rev_list].forEach((list_element) => {
    list_element.addEventListener('scroll', () => extend_list(list_element));
});

function update_word() {
    const word = wordInput.value.trim().toUpperCase();
    if (!word || !dictionaries_loaded()) {
        result.textContent = '';
        result.className = 'result';
        neighbours.hidden = true;
        return null;
    }

    if (!/^[A-Z]+$/.test(word)) {
        result.textContent = 'Enter a word using letters A–Z only.';
        result.className = 'result invalid';
        neighbours.hidden = true;
        return null;
    }

    const valid = render_nearby(wordList, words, word);
    result.textContent = valid ? 'VALID' : 'INVALID';
    result.className = `result ${valid ? 'valid' : 'invalid'}`;
    neighbours.hidden = false;
    center_list(wordList);
    return { word, valid };
}

wordInput.addEventListener('input', () => {
    clear_definition();
    clear_endings();
    update_word();
});

form.addEventListener('submit', async (event) => {
    event.preventDefault();
    wordInput.focus();
    wordInput.select();
    clear_definition();
    const request = definition_request;
    const checked_word = update_word();
    if (checked_word) update_endings(checked_word.word);
    else clear_endings();

    if (checked_word && checked_word.valid) {
        definition.hidden = false;
        definition_text.textContent = 'Loading definition...';
        try {
            const text = await get_definition(checked_word.word);
            if (request !== definition_request) return;
            definition_text.textContent = text ?? 'No definition available.';
            if (text) {
                definition_source.href = `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(checked_word.word.toLowerCase())}`;
                wiktionary_source.href =
                    `https://en.wiktionary.org/wiki/${encodeURIComponent(checked_word.word.toLowerCase())}`;
                definition_credit.hidden = false;
            }
        } catch (error) {
            if (request !== definition_request) return;
            definition_text.textContent = `Could not load definition: ${error.message}`;
        }
    }
});

/**
 * Puts a double-clicked list word in the input and runs a check.
 * @param {MouseEvent} event
 */
function check_clicked_word(event) {
    const item = event.target.closest('li');
    const word = item ? item.textContent.trim().toUpperCase() : '';
    if (!/^[A-Z]+$/.test(word)) return;
    wordInput.value = word;
    form.requestSubmit();
}

wordList.addEventListener('dblclick', check_clicked_word);
word_rev_list.addEventListener('dblclick', check_clicked_word);

loadDefaultDictionary();