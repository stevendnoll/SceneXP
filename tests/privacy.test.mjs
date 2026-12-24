// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * The privacy policy is a promise, and nothing was checking it.
 *
 * ---- IT SAID THE OPPOSITE OF WHAT THE SITE DOES ----
 *
 * Until 2026-09-01 the policy told visitors that their "progress and settings
 * inside the experiences" all lived in session storage and were "cleared when
 * the tab closes". Three things were not:
 *
 *   www/garden/js/main.js          a whole saved garden, by design
 *   www/earthdefense/js/main.js    sound and control settings
 *   www/shared/js/gamestate-1.0.0  a best score
 *
 * The bullet even named "your movement and look settings", which is exactly
 * one of the things that persists. A privacy policy claiming data is discarded
 * when it is kept is a different kind of wrong from an out-of-date sentence,
 * and no test in the suite could tell: the policy is a static page nobody
 * asserts and the storage calls are spread across four files nobody reads
 * together.
 *
 * ---- SO THE GUARD IS A TRIPWIRE ON THE CALL SITES, NOT ON THE PROSE ----
 *
 * Asserting the wording would only pin today's sentence. What has to be true is
 * that the SET of code that can outlive a visit is the set the policy
 * describes, so this walks the source for writers of `localStorage` and fails
 * on any file not on the list below. Adding one is a two line change: put the
 * file here, and say what it keeps in privacy.html. Failing this test is the
 * reminder that the second half exists.
 *
 * Same shape as tests/directory.test.mjs, which exists because adding a scene
 * touches five files and only four of them are obvious.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const WWW = join(process.cwd(), 'www');

/**
 * Every source file allowed to write something that survives the tab closing,
 * and the sentence in privacy.html that covers it.
 *
 * `www/lib` is skipped: it is vendored Three.js, not ours.
 */
const PERSISTENT = {
    'www/js/theme.js': 'the light or dark theme choice',
    'www/garden/js/main.js': 'the visitor’s saved garden',
    'www/earthdefense/js/main.js': 'sound and control settings',
    'www/office/js/store.js': 'the visitor’s job search in Corner Office',
    'www/shared/js/gamestate-1.0.0.js': 'a best score',
    'www/xo/js/audio.js': 'whether sound is muted',
    'www/xo/js/playbook-ui.js': 'the last play called and the chosen defense',
    'www/xo/js/summary.js': 'the best score in X’s and O’s',
    'www/xo/js/progress.js': 'a game of X’s and O’s that has not finished yet',
    'www/xo/js/colors.js': 'the team and field colors chosen in X’s and O’s',
    'www/xo/js/jump.js': 'whether Auto jump is on in X’s and O’s',
    // Design a Play (specs/custom-plays-PRD, 2026-11-02): the plays a visitor
    // drew, and which of the book's plays they took out of their playbook.
    'www/xo/js/plays-store.js': 'the plays a visitor designs in X’s and O’s, and the plays they took out of their playbook',
    // The shared figure store (promoted from www/leaves/js/cast.js on
    // 2026-10-19), under each scene's own key: Leaf Blower's character, and
    // Derby Day's family (M6, key derby-family).
    'www/shared/js/cast-1.0.0.js': 'the family dressed in Derby Day (and, until Leaf Blower moves it into the avatar, a character chosen there before 2026-10-26)',
    // The site-wide avatar (specs/avatar M1, 2026-10-23): the avatar, its
    // portrait, and the home chip's label rule, under three scenexp-avatar
    // keys.
    'www/shared/js/avatar-1.0.0.js': 'the visitor’s avatar, its portrait, and how often the home page has shown its label',
    'www/leaves/js/best.js': 'the fastest time to clear the lawn in Leaf Blower',
    // Released 2026-10-16, described in privacy.html as "Your home in
    // Whitestone Home Care".
    'www/whitestone/js/store.js': 'the checklists a visitor builds in Whitestone Home Care',
    // The cleaner's page (M4): per shared checklist, its key (from the link),
    // the 12 hour visit pass the PIN gives, and wrong PINs in a row.
    'www/whitestone/tasks/js/main.js': 'on a cleaner’s device, the key and visit pass of a checklist shared with them, and the visit’s marks and add-ons',
    // Derby Day's garage (M3, 2026-10-19): up to four cars, their results,
    // the trophies, and the units and sound settings.
    'www/derby/js/garage.js': 'the cars a visitor builds in Derby Day, their results and trophies, and its settings',
    // Meme Studio's last meme (specs/meme M3, released 2026-10-28): the
    // template, captions, faces, and a friend's avatar when one is in it.
    'www/meme/js/state.js': 'the last meme made in Meme Studio, with a friend’s avatar if one is in it',
    // Ember Titans (specs/titan T2, 2026-11-23, released 2026-11-29):
    // the best winning time on each difficulty, the difficulty chosen last,
    // and the control settings, under three scenexp.titan keys.
    'www/titan/js/store.js': 'the best times, the last difficulty and the control settings in Ember Titans',
    // The Tree Line (specs/nightmare N4, 2026-12-13, not yet released): the
    // hour the longest night ended on each difficulty, the difficulty chosen
    // last, and the settings, under three scenexp.nightmare keys.
    'www/nightmare/js/store.js': 'the longest nights, the last difficulty and the settings in The Tree Line'
};

/**
 * Every source file allowed to open an IndexedDB database, which outlives the
 * tab exactly as local storage does, and what it keeps. Empty until a scene
 * needs one (Whitestone's photos, M0 of that scene, 2026-10-12, added the
 * rule before the first database so the first one cannot slip past it).
 */
const PERSISTENT_DATABASES = {
    // Released 2026-10-16, described in privacy.html with Whitestone.
    // It opens the API stand-in's database too (standin.js, M3 option A):
    // published checklists, sealed with a key it never holds, until the
    // server runs.
    // The cleaner's page opens one too (tasks/js/main.js CACHE_DATABASE): the
    // sealed checklist and photos, kept for the visit pass's hours to reopen
    // offline. Its service worker keeps only the page's own public files.
    'www/whitestone/js/photos.js': 'photos added to a Whitestone checklist, resized and stripped of location; until the server runs, the sealed checklists a visitor publishes; and on a cleaner’s device, a sealed copy of a shared checklist for the hours of the visit'
};

/** Source files only. The built .min copies are the same code twice. */
function sourceFiles(dir, out = []) {
    for (const name of readdirSync(dir)) {
        if (name === 'lib' || name === 'node_modules') continue;
        const full = join(dir, name);
        if (statSync(full).isDirectory()) sourceFiles(full, out);
        else if (name.endsWith('.js') && !name.endsWith('.min.js')) out.push(full);
    }
    return out;
}

/**
 * A WRITER IS ANY FILE THAT CAN WRITE THE STORE, HOWEVER IT HOLDS IT. Until
 * 2026-10-28 this only matched `localStorage.setItem` written out, and Meme
 * Studio's store (www/meme/js/state.js) writes through a handle,
 * `s.setItem(key, ...)`, after looking the store up once. It reached its
 * release day keeping a visitor's meme and a friend's avatar with no word in
 * the policy and this suite green. So a file also counts when its code names
 * the API at all and calls `.setItem` or `.removeItem` on anything. Comments
 * are stripped for that second half, so a file that only mentions the API in
 * prose is not swept in.
 */
function writersOf(api) {
    const found = [];
    for (const full of sourceFiles(WWW)) {
        const src = readFileSync(full, 'utf8');
        const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');
        const direct = new RegExp(`\\b${api}\\.(?:set|remove)Item`).test(src);
        const handle = new RegExp(`\\b${api}\\b`).test(code) && /\.(?:set|remove)Item\s*\(/.test(code);
        if (direct || handle) {
            found.push(full.slice(process.cwd().length + 1));
        }
    }
    return found.sort();
}

test('NOTHING OUTLIVES THE VISIT THAT THE PRIVACY POLICY DOES NOT KNOW ABOUT', () => {
    const writers = writersOf('localStorage');
    // Both directions. An unexpected writer is an undisclosed store; a missing
    // one means the list has rotted and is no longer guarding anything, which
    // is the failure mode of every allowlist ever written.
    expect(writers).toEqual(Object.keys(PERSISTENT).sort());
});

test('NOR ANY DATABASE: opening IndexedDB is held to the same rule', () => {
    // A database is a second door to the same room. Without this, a scene
    // could keep a visitor's photos for years while the list above, and the
    // policy it guards, said nothing.
    const openers = [];
    for (const full of sourceFiles(WWW)) {
        if (/\bindexedDB\.open\s*\(/.test(readFileSync(full, 'utf8'))) {
            openers.push(full.slice(process.cwd().length + 1));
        }
    }
    expect(openers.sort()).toEqual(Object.keys(PERSISTENT_DATABASES).sort());
});

test('and the policy actually describes them, in words a visitor would use', () => {
    const html = readFileSync(join(WWW, 'privacy.html'), 'utf8');
    const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

    // The distinction the old wording got wrong: two kinds of storage, and the
    // page has to tell them apart rather than calling all of it session.
    expect(text).toMatch(/session storage/i);
    expect(text).toMatch(/local storage/i);
    expect(text).toMatch(/cleared when the tab closes/i);

    // Named, because "some data may be stored" is not a disclosure. These are
    // the two experiences whose stores a visitor would actually care about.
    expect(text).toMatch(/Fractal Garden saves your garden/i);
    expect(text).toMatch(/Earth Defense saves your best score/i);
    // The Auto jump switch in X's and O's (2026-09-23).
    expect(text).toMatch(/whether you turned on Auto jump/i);
    // Design a Play (specs/custom-plays-PRD): the plays kept, and the ping
    // that never carries a name or a line.
    expect(text).toMatch(/If you design a play of your own, it keeps that too/i);
    expect(text).toMatch(/never its name or the lines you drew/i);
    // Corner Office (released 2026-09-28): the store a visitor would care
    // about most, a whole job search, and that none of it is sent.
    expect(text).toMatch(/Corner Office keeps everything you enter/i);
    expect(text).toMatch(/never anything you typed/i);
    // The character chosen in Leaves (M4, 2026-10-06) became the visitor's
    // avatar (2026-10-26): the page says where an old choice went, and no
    // longer offers a button that is gone.
    expect(text).toMatch(/moved into your avatar/i);
    expect(text).not.toMatch(/Forget my choice button/i);
    // The avatar page's own pings (2026-10-26): kinds of action, never choices.
    expect(text).toMatch(/count only what kind of thing was done/i);
    expect(text).toMatch(/never what was chosen/i);
    // And its best time to clear the lawn (2026-10-08): only the seconds,
    // and how to clear that too.
    expect(text).toMatch(/keeps your fastest time, just the number of seconds/i);
    expect(text).toMatch(/Forget my best time button/i);

    // Whitestone Home Care (released 2026-10-16): the home a visitor builds,
    // photos stripped of location, the booked copy kept in this same browser
    // (there is no server), the cleaner's page, and how to clear it.
    expect(text).toMatch(/Whitestone demo keeps the home you build/i);
    expect(text).toMatch(/stripped of their location/i);
    expect(text).toMatch(/There is no Whitestone server/i);
    expect(text).toMatch(/cleaner's page/i);
    expect(text).toMatch(/Start over link clears everything/i);
    // And its usage pings (2026-10-16, beacons.js): which button and where,
    // never what was typed, priced, dated, or the PIN.
    expect(text).toMatch(/Whitestone Home Care sends a ping for each button you press/i);
    expect(text).toMatch(/never sends anything you typed, a price, a date or time, or the PIN itself/i);

    // Ember Titans (specs/titan T2, 2026-11-23): only the seconds of a best
    // time, the difficulty and the control settings, and how to clear the times.
    expect(text).toMatch(/Ember Titans keeps your fastest winning time on each difficulty, just the number of seconds/i);
    expect(text).toMatch(/the difficulty you chose last and your control settings/i);
    expect(text).toMatch(/Forget my best times button on its end card/i);

    // The Tree Line (specs/nightmare N4, 2026-12-13): only the hour a night
    // ended, the difficulty and the settings, each setting named, that the
    // way of listening is not kept, and how to clear the hours.
    expect(text).toMatch(/The Tree Line keeps the hour your longest night ended on each difficulty, just a time on its own clock/i);
    // (And, 2026-12-23, whether the score is played: a setting like the rest.)
    expect(text).toMatch(/The settings are the brightness, the sound volume, the look speed, whether looking up and down is inverted, whether sounds are shown on screen, whether the tension music is played, and whether you have had its opening lesson and its \w+ later tips/i);
    // EVERY SWITCH IT KEEPS IS ONE THE PAGE NAMES. The store's plain
    // switches that are not tips: counted from the store, as the tips are.
    const switches = readFileSync(join(WWW, 'nightmare/js/store.js'), 'utf8').match(/for \(const key of \[([^\]]+)\]\)/)[1]
        .split(',').map((word) => word.trim().replace(/'/g, '')).filter((word) => !word.startsWith('met') && word !== 'taught');
    expect(switches.sort()).toEqual(['cues', 'invert', 'score']);
    // HOW MANY TIPS IS COUNTED FROM THE STORE, NOT REMEMBERED (2026-12-20).
    // The page said "four" on the day the fright added five more, and the
    // sentence above matched all the same. Each tip is one `met...` setting.
    const kept = new Set(readFileSync(join(WWW, 'nightmare/js/store.js'), 'utf8').match(/\bmet[A-Z][A-Za-z]*(?=: false)/g));
    const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
    expect(kept.size).toBeGreaterThan(0);
    expect(WORDS[kept.size]).toBeDefined();
    expect(text).toContain(`its opening lesson and its ${WORDS[kept.size]} later tips`);
    expect(text).toMatch(/How you chose to listen is never kept/i);
    expect(text).toMatch(/Forget my longest nights button in its settings/i);
    // ITS SHARE CARD (2026-12-21) makes a picture and a video of the night,
    // on the device. The scene has the shared share-file part and no call
    // of its own that sends a file anywhere, which is what makes this true.
    expect(text).toMatch(/picture or a short video you make of your night is made right on your device and handed only to your own share sheet or downloads folder/i);
    const nightmare = readFileSync(join(WWW, 'nightmare/js/main.js'), 'utf8');
    expect(nightmare).toMatch(/from '\.\.\/\.\.\/shared\/js\/sharefile-1\.0\.0\.min\.js'/);
    expect(nightmare).not.toMatch(/\bfetch\(|XMLHttpRequest|sendBeacon|WebSocket|FormData/);
    // THE VISITOR'S OWN ARM (2026-12-23): a saved avatar dresses the arm
    // that feeds the fire. It is read through the shared cameo part, which
    // only reads, and the scene never names the avatar's key itself, so it
    // cannot keep it again.
    expect(text).toMatch(/If you have saved an avatar, the arm that feeds your fire is dressed to match it, read from where the Your Avatar page keeps it, and nothing about it is kept again or sent anywhere/i);
    expect(nightmare).toMatch(/import \{ loadSaved \} from '\.\.\/\.\.\/shared\/js\/cameo-1\.0\.0\.min\.js'/);
    expect(nightmare).not.toMatch(/scenexp-avatar/);
    const cameo = readFileSync(join(WWW, 'shared/js/cameo-1.0.0.js'), 'utf8');
    expect(cameo).not.toMatch(/setItem|removeItem|\.save\(|\.forget\(/);

    // Derby Day's garage (M3, 2026-10-19): the cars, and how to clear them.
    expect(text).toMatch(/Derby Day saves your cars/i);
    expect(text).toMatch(/Forget my cars button/i);
    // And the family dressed on the family card (M6), forgotten with them.
    expect(text).toMatch(/how you dressed your family/i);
    // The site-wide avatar (specs/avatar, 2026-10-23): what is kept, the
    // portrait drawn on the device, that none of it travels, and how to
    // clear it. The home chip's visit count joins it with the chip (M4).
    expect(text).toMatch(/When you save an avatar on the Your Avatar page/i);
    expect(text).toMatch(/small picture of its face, drawn right on your device/i);
    // Custom colors (2026-10-24), and the one typed field (2026-10-28): a
    // name for the jersey's back, kept with the avatar and carried only in
    // the visitor's own links and files, and said so.
    expect(text).not.toMatch(/with no name and nothing typed/i);
    expect(text).toMatch(/The one thing you can type is a name for the back of a sports jersey/i);
    expect(text).toMatch(/holds only those choices, a jersey.s name among them/i);
    expect(text).toMatch(/never in our usage pings/i);
    // Export my avatar (2026-10-26): the picture or clip is made on the
    // device and goes only to the visitor's own share sheet or downloads.
    expect(text).toMatch(/picture or a short video you export of your avatar is made right on your device/i);
    expect(text).toMatch(/Forget my avatar button/i);
    // Meme Studio (released 2026-10-28): the last meme and a friend's
    // avatar kept, the visitor's own avatar only read, the pings never what
    // was typed, the link's fragment never sent, and how to clear it.
    expect(text).toMatch(/Meme Studio keeps the meme you are making/i);
    expect(text).toMatch(/the avatar of a friend in it/i);
    expect(text).toMatch(/Your own avatar is read from where the Your Avatar page keeps it, never copied/i);
    expect(text).toMatch(/which meme you picked and what kind of thing you did/i);
    expect(text).toMatch(/Start over button clears your meme/i);
    // X's and O's clips and pictures (specs/xo-photos-plan, 2026-10-30): made
    // on the device, handed only to the visitor's own share sheet or
    // downloads, and the pings say only what was done with them.
    expect(text).toMatch(/video clip or a photo of a play is made right on your device/i);
    expect(text).toMatch(/Neither is ever sent to us/i);
    expect(text).toMatch(/which of the four views it was from/i);
    expect(text).toMatch(/The clip itself never leaves your device/i);

    // AND HOW TO GET RID OF IT, which is the part that makes the disclosure
    // useful rather than merely honest.
    expect(text).toMatch(/Start a new garden button/i);
    expect(text).toMatch(/clearing this site.s data/i);

    // It must not still promise that everything is discarded. This is the exact
    // sentence that was wrong, and the one somebody would reintroduce while
    // tidying the two bullets back into one.
    expect(text).not.toMatch(/All of it lives in your browser.s session storage/i);
});

/**
 * The experience each folder that keeps something is, as the policy names it.
 * THE SENTENCES ABOVE ARE CHECKED ONE BY ONE, so an experience whose store
 * is on the lists but whose sentence was never written passed them all: the
 * lists only say a store is KNOWN. Whitestone was on both lists from its
 * first day and missing from the page until its release (2026-10-16). A
 * folder that keeps anything must be named here, and the page must name it.
 */
const NAMED_IN_POLICY = {
    garden: 'Fractal Garden',
    earthdefense: 'Earth Defense',
    office: 'Corner Office',
    xo: "X's and O's",
    leaves: 'Leaf Blower',
    whitestone: 'Whitestone Home Care',
    derby: 'Derby Day',
    meme: 'Meme Studio',
    titan: 'Ember Titans',
    nightmare: 'The Tree Line',
};

test('every experience that keeps something is named in the policy', () => {
    const text = readFileSync(join(WWW, 'privacy.html'), 'utf8').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    // Site-wide files (www/js, www/shared) belong to no one experience.
    const slugs = [...new Set([...Object.keys(PERSISTENT), ...Object.keys(PERSISTENT_DATABASES)]
        .map((p) => p.split('/')[1])
        .filter((s) => s !== 'js' && s !== 'shared'))].sort();
    expect(slugs.length).toBeGreaterThan(4);
    for (const slug of slugs) {
        expect(`${slug}: ${slug in NAMED_IN_POLICY}`).toBe(`${slug}: true`);
        expect(`${slug}: ${text.includes(NAMED_IN_POLICY[slug])}`).toBe(`${slug}: true`);
    }
});

test('the policy keeps house style, like every other page of copy', () => {
    const html = readFileSync(join(WWW, 'privacy.html'), 'utf8');
    // Strip markup and entities first, so `&times;` and any inline SVG path
    // data are not read as prose. Same treatment the garden's copy sweep uses.
    const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/&[a-z]+;/gi, ' ');
    // THE SWEEP HAS TO HAVE SWEPT SOMETHING. A strip that returns whitespace
    // passes both assertions below against anything, which is the failure mode
    // of every text guard in this suite.
    expect(text.replace(/\s+/g, ' ').trim().length).toBeGreaterThan(1500);
    expect(text).not.toMatch(/—/);
    expect(text).not.toMatch(/;/);
});

/**
 * ---- WHAT LEAVES THE DEVICE, AND WHAT THE SERVER WRITES DOWN ----
 *
 * Until 2026-09-18 the page listed the proof-of-work token under "What stays on
 * your device" and closed that list with "Everything above stays on your device
 * and is never sent to us". The token is attached to every usage ping as
 * `hash=`: it is the key the collector groups a visit by. So the page was
 * stating something backwards, in exactly the way the storage bullet above once
 * did, and nothing could tell.
 *
 * The same pass disclosed the ordinary access log, which records IP addresses
 * and user agents. That fact lives in the production nginx config, which is
 * git-ignored and invisible to CI, so this suite can only hold the prose in
 * place. Change the log format and this section needs rereading by hand.
 */
test('the token that travels is not listed as one that stays put', () => {
    const html = readFileSync(join(WWW, 'privacy.html'), 'utf8');
    const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const telemetry = readFileSync(join(WWW, 'shared/js/telemetry-1.0.0.js'), 'utf8');

    // THE CODE FACT THE PAGE NOW DEPENDS ON. If the pings ever stop carrying the
    // token, this fails first, which is the prompt to go back and restore the
    // stronger promise rather than leave a caveat that is no longer needed.
    expect(telemetry).toMatch(/hash:\s*_proofHash/);

    // So the page says the token travels, and never claims UNQUALIFIED that
    // everything on the list stays put. The lookbehind is what allows the
    // corrected sentence ("Apart from that puzzle token, everything above
    // stays...") while still catching the original.
    expect(text).toMatch(/puzzle token that groups one visit.s pings together/i);
    expect(text).not.toMatch(/(?<!puzzle token, )everything above stays on your device/i);
});

test('the ordinary server log is disclosed, with how long it is kept', () => {
    const html = readFileSync(join(WWW, 'privacy.html'), 'utf8');
    const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

    expect(text).toMatch(/What the web server keeps/i);
    expect(text).toMatch(/your IP address/i);
    // A disclosure without a retention period is half of one.
    expect(text).toMatch(/deleted automatically within a year/i);

    // The sentence that invited the wrong reading: pings landing in "the web
    // server's own logs", two sentences before "no IP addresses", read as though
    // the server kept no IPs at all. They land in a separate log that does not.
    expect(text).not.toMatch(/land in the web server.s own logs/i);
    expect(text).toMatch(/separate log of their own/i);
});

test('the summaries that search and social cards show agree with the page', () => {
    // "only anonymized usage counts" was true of the pings and false of the site
    // once the access log is admitted to. Three copies of it, in three tags.
    const html = readFileSync(join(WWW, 'privacy.html'), 'utf8');
    const metas = [...html.matchAll(/<meta[^>]+(?:name|property)="(?:description|og:description|twitter:description)"[^>]*>/g)]
        .map((m) => m[0]);
    expect(metas).toHaveLength(3);
    metas.forEach((tag) => {
        expect(tag).not.toMatch(/only anonymized/i);
        expect(tag).toMatch(/server logs/i);
    });
});
