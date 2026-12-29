// © 2026 Continuum Commerce LLC. MIT licensed.
/**
 * Checks for the home page's experience directory.
 *
 * THERE IS NO DIRECTORY JAVASCRIPT ANY MORE. The page carried a live search box
 * from the start and category filter chips for one day (2026-09-04), and both
 * were removed: with a dozen scenes under three headings the grouping answers
 * the question they answered, and on a phone they pushed the first card three
 * hundred pixels below the fold. So these are all source-text checks over the
 * shipped files, and that is the point of them. An experience listed in one of
 * the site's four files and forgotten in the others, or a category renamed in
 * four of the five places it is written out, is invisible in a browser and in a
 * screenshot of any single part of the page.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const read = (...p) => readFileSync(join(process.cwd(), ...p), 'utf8');
const home = read('www', 'index.html');
const sitemap = read('www', 'sitemap.xml');
const llms = read('www', 'llms.txt');
const css = read('www', 'css', 'site.css');

// The category ids, in the order the groups appear on the page.
const CATEGORY_IDS = ['worlds', 'business', 'personal'];

// Slug to category. Checked against the real markup below, so this cannot
// drift into testing a grouping the site does not actually have.
const CATEGORY_OF = {
    dad: 'personal', family: 'personal', roqui: 'personal', gavin: 'personal', jamar: 'personal',
    whitestone: 'business', automan: 'business', interstate: 'business', seedtoseed: 'business', sunnyvalejenn: 'business',
    steve: 'worlds', mandelbrot: 'worlds', earthdefense: 'worlds', highwater: 'worlds', garden: 'worlds',
    xo: 'worlds', tornado: 'worlds', office: 'worlds', leaves: 'worlds', derby: 'worlds',
    meme: 'worlds', titan: 'worlds', lanterns: 'worlds',
};

// THE MARKUP IS THE SOURCE OF TRUTH now that the catalog array is gone. Each
// group section, its heading label, and the slugs of the cards inside it. A
// group has no nested <section>, so the first closing tag is its own.
const groups = [...home.matchAll(
    /<section class="experience-group" data-category="(\w+)"[\s\S]*?<h2 id="([^"]+)">([^<]+)<\/h2>([\s\S]*?)<\/section>/g)]
    .map((m) => ({
        id: m[1],
        anchor: m[2],
        label: m[3],
        slugs: [...m[4].matchAll(/experience-card" data-slug="([^"]+)"/g)].map((c) => c[1]),
    }));
const slugs = groups.flatMap((g) => g.slugs);

describe('the fixtures above are the real directory', () => {
    test('the groups are the three categories, in order', () => {
        // Everything below leans on this. If it drifts, the rest quietly
        // measures a page that does not exist.
        expect(groups.map((g) => g.id)).toEqual(CATEGORY_IDS);
    });

    test('every card is in the group the fixture puts it in', () => {
        expect(Object.fromEntries(
            groups.flatMap((g) => g.slugs.map((s) => [s, g.id]))))
            .toEqual(CATEGORY_OF);
    });

    test('no group is empty and no card sits outside one', () => {
        // An empty group ships a heading that only ever appears over blank
        // space; a card outside every group is one nothing else here checks.
        for (const g of groups) {
            expect({ [g.label]: g.slugs.length > 0 }).toEqual({ [g.label]: true });
        }
        const all = [...home.matchAll(/experience-card" data-slug="([^"]+)"/g)].map((m) => m[1]);
        expect(slugs.slice().sort()).toEqual(all.slice().sort());
    });
});

// ---- One experience, four files ---------------------------------------------
//
// AN EXPERIENCE IS LISTED IN FOUR PLACES AND NOTHING USED TO CHECK THAT THEY
// AGREE. A static card in index.html, a sitemap URL, an llms.txt line, and the
// JSON-LD in the head. A missing sitemap or llms.txt line is invisible until
// somebody wonders why a page never got indexed. All four are hand-edited, none
// of them near each other, and this is the check that would have caught the
// omission.

// THE LIST COMES OFF THE DISK, NOT OUT OF THE PAGE BEING CHECKED. `slugs` is
// parsed from index.html, so a sweep driven by it can only ever ask "does
// every card have a sitemap line", never "does every sitemap line have a
// card". That direction existed while the list came from the independent
// catalog in www/js/directory.js, and it left with that file: add a <loc> and
// an llms.txt bullet while the card lands in a follow-up PR, and the site
// advertises a URL the home page never links to, suite green.
//
// An experience is a folder under www/ with its own index.html, which is the
// one description of the set that none of the four files can drift away from.
const IGNORED_DIRS = ['js', 'css', 'assets', 'shared', 'lib', 'snaps'];

// SCENES BEING BUILT, which are committed like any other but not yet listed
// anywhere. Named here rather than left to fail, and held to the other half of
// the bargain below: every one must carry `noindex`, so an unreleased scene
// can never be crawled by accident. Releasing one means taking it off this
// list, taking the `noindex` off its page, and adding its card, sitemap line
// and llms.txt line, which the tests above then insist on. (Added 2026-09-23
// for Tornado Alley, M1, and emptied when it was released the same day. The
// list stays, empty, for the next scene built in the open.) Corner Office
// joined it at M0 on 2026-09-24, and left at its M7 release on 2026-09-28.
// Starfall, the first WebGPU scene, joined on 2026-10-01 and stays: Steve
// kept it as an unlisted proof of concept rather than a directory scene.
// The leaf lab (www/leaves), M0 of the leaf blower scene, joined on
// 2026-10-06 and left at its release as Leaf Blower on 2026-10-09.
// Whitestone Home Care joined at M0 on 2026-10-12, on the proto-1 branch.
// Derby Day joined at M1 on 2026-10-19, its graybox race in the open.
// Your Avatar (www/avatar) joined at M3 on 2026-10-23 and left at its release
// on 2026-10-26, into SITE_PAGES below rather than the directory. While it
// was here the home page was allowed to link to it (its chip, nav and footer
// links were built on the release branch, and Steve checked them on the
// page), an exception that left with it: an unreleased scene is unlinked
// everywhere.
// Meme Studio (www/meme) joined at M0 on 2026-10-27, on the meme-1 branch,
// and left at its M7 release on 2026-10-28, into the directory.
// Ember Titans (www/titan, Titan Defense while it was a working title)
// joined at T0 on 2026-11-23, on the titan-1 branch, and left at its T11
// release on 2026-11-29, into the directory.
// Five Lanterns (www/lanterns, The Tree Line in www/nightmare until 2026-12-27)
// joined at N0 on 2026-12-12, on the nightmare-1 branch, and left at its N11
// release, dated 2026-12-27, into the directory.
const UNRELEASED = ['starfall'];

// SITE PAGES IN FOLDERS. Your Avatar draws a figure on a canvas, so the scan
// below finds it with the scenes, but it is not an experience: it is the page
// every scene's visitor figure comes from. Released, it is listed where a
// page is listed (the sitemap, llms.txt under Pages, the home page's nav and
// footer) and nowhere a scene is (no directory card, no JSON-LD list entry),
// and like any released page it carries no noindex.
const SITE_PAGES = ['avatar'];

const sceneSlugs = readdirSync(join(process.cwd(), 'www'), { withFileTypes: true })
    .filter((d) => d.isDirectory() && !IGNORED_DIRS.includes(d.name))
    .map((d) => d.name)
    .filter((name) => existsSync(join(process.cwd(), 'www', name, 'index.html')))
    .filter((name) => readFileSync(join(process.cwd(), 'www', name, 'index.html'), 'utf8')
        .includes('<canvas'))     // a scene page, not a directory blocker
    .sort();
const builtSlugs = sceneSlugs.filter((name) => !UNRELEASED.includes(name) && !SITE_PAGES.includes(name));

describe('scenes still being built', () => {
    // One test that walks the list rather than one per entry, so the rule
    // still runs (and passes) on the days the list is empty: test.each will
    // not take an empty table.
    test('each exists, carries noindex, and is listed nowhere', () => {
        for (const slug of UNRELEASED) {
            expect(sceneSlugs).toContain(slug);
            const page = readFileSync(join(process.cwd(), 'www', slug, 'index.html'), 'utf8');
            expect(page).toMatch(/<meta name="robots" content="noindex, nofollow">/);
            expect(home).not.toContain(`/${slug}/`);
            expect(sitemap).not.toContain(`/${slug}/`);
            expect(llms).not.toContain(`/${slug}/`);
        }
    });
});

describe('site pages in folders', () => {
    test('each exists, is indexed, and is listed as a page, not as a scene', () => {
        for (const slug of SITE_PAGES) {
            expect(sceneSlugs).toContain(slug);
            expect(UNRELEASED).not.toContain(slug);
            // Comments stripped first, for the reason given under "is not
            // quietly hidden from search" below.
            const page = read('www', slug, 'index.html').replace(/<!--[\s\S]*?-->/g, '');
            expect(`${slug} robots: ${/<meta\s+name="robots"/i.test(page)}`).toBe(`${slug} robots: false`);
            expect(`${slug} noindex: ${/noindex/i.test(page)}`).toBe(`${slug} noindex: false`);
            // Listed like a page.
            expect(sitemap).toContain(`<loc>https://www.scenexp.com/${slug}/</loc>`);
            const pagesSection = llms.split('## Experiences')[0];
            expect(pagesSection).toContain(`(https://www.scenexp.com/${slug}/)`);
            expect(home).toContain(`href="/${slug}/"`);
            // And not like a scene.
            expect(slugs).not.toContain(slug);
            expect(home).not.toContain(`"url": "https://www.scenexp.com/${slug}/"`);
        }
    });
});

describe('every card is wired into the whole site', () => {
    test.each(slugs)('%s has a sitemap URL, an llms.txt line, and JSON-LD', (slug) => {
        expect(home).toContain(`<a href="/${slug}/">`);
        expect(sitemap).toContain(`<loc>https://www.scenexp.com/${slug}/</loc>`);
        expect(llms).toContain(`(https://www.scenexp.com/${slug}/)`);
        expect(home).toContain(`"url": "https://www.scenexp.com/${slug}/"`);
    });

    test('and the four files list exactly the experiences that exist', () => {
        // The other direction, and it has to be read OUT of each file
        // rather than looked up in it. Filtering the built slugs by
        // "is it mentioned here" only ever finds the ones that ARE built,
        // so a <loc> for a world that does not exist sails through. Ask
        // each file what it lists, then compare the two lists.
        //
        // A scene URL is one path segment with a trailing slash; the site's
        // own pages (/privacy.html and friends, and the root) are not.
        const sitemapSlugs = [...sitemap.matchAll(
            /<loc>https:\/\/www\.scenexp\.com\/([^/<]+)\/<\/loc>/g)].map((m) => m[1]).sort();
        const llmsSlugs = [...llms.matchAll(
            /\(https:\/\/www\.scenexp\.com\/([^/)]+)\/\)/g)].map((m) => m[1]).sort();

        // The sitemap and llms.txt list the site pages that live in folders
        // too, and the home page's cards never do.
        const listedSlugs = [...builtSlugs, ...SITE_PAGES].sort();
        expect([...slugs].sort()).toEqual(builtSlugs);
        expect(sitemapSlugs).toEqual(listedSlugs);
        expect(llmsSlugs).toEqual(listedSlugs);
    });

    test('the home page is never staler than the newest experience', () => {
        // THE HOME PAGE IS A DIRECTORY. Its content changes every time an
        // experience is added, because a new card lands on it, so a `lastmod`
        // left at whenever the page was last restyled tells a crawler there is
        // nothing new to come back for. This cannot check "somebody added a
        // scene", but it can check the consequence: the directory's date can
        // never be older than the newest thing listed in it.
        const dates = Object.fromEntries(
            [...sitemap.matchAll(
                /<loc>https:\/\/www\.scenexp\.com\/([^<]*)<\/loc>\s*(?:<!--[\s\S]*?-->\s*)?<lastmod>([^<]+)<\/lastmod>/g)]
                .map((m) => [m[1], m[2]]));
        // The regex has to actually find things, or this test passes on an
        // empty object and guards nothing.
        expect(Object.keys(dates).length).toBeGreaterThan(slugs.length);
        const newest = slugs
            .map((slug) => dates[`${slug}/`])
            .reduce((a, b) => (a > b ? a : b));
        // ISO dates compare correctly as plain strings. Reported as an object
        // so a failure names both dates rather than just saying false.
        expect({ home: dates[''], newest, homeIsCurrent: dates[''] >= newest })
            .toEqual({ home: dates[''], newest, homeIsCurrent: true });
    });

    test.each(slugs)('%s is not quietly hidden from search', (slug) => {
        // THE SAME SCAFFOLD THAT ALMOST SHIPPED ON THE GARDEN. A `noindex` put
        // in during development is invisible in every browser, survives every
        // test, and costs the page its entire search presence. It is listed in
        // the sitemap, so the only sign anything is wrong is that the page
        // never appears, which nobody notices for weeks.
        // COMMENTS ARE STRIPPED FIRST, and the first draft of this test did not
        // do that and failed on highwater, whose head carries a comment saying
        // its own noindex is gone and that no robots tag belongs here. That
        // note is the right thing to have written. A test that punishes a page
        // for explaining itself is a test that gets deleted.
        const page = read('www', slug, 'index.html').replace(/<!--[\s\S]*?-->/g, '');
        expect(`${slug}: ${/<meta\s+name="robots"/i.test(page)}`).toBe(`${slug}: false`);
        expect(`${slug}: ${/noindex/i.test(page)}`).toBe(`${slug}: false`);
    });
});

// ---- One taxonomy, five copies ----------------------------------------------
//
// THE CATEGORY NAME IS WRITTEN OUT FIVE TIMES and nothing shares it in code:
// the group heading, the matching "What you will find here" card, the JSON-LD
// name, the JSON-LD @id, and the llms.txt heading. There is no catalog array
// left to hold it once, because every one of those has to be readable without
// JavaScript. A rename that lands in four of the five is invisible in a
// screenshot of any single part of the page.

describe('the categories agree everywhere they are written down', () => {
    test.each(groups)('$label has a heading, an anchor, a card, JSON-LD, and an llms.txt section',
        ({ anchor, label }) => {
            // The anchor is the label lowercased with spaces hyphenated, which
            // is what makes every cross-reference below predictable.
            expect(anchor).toBe(label.toLowerCase().replace(/ /g, '-'));
            expect(home).toContain(`aria-labelledby="${anchor}"`);
            // The "What you will find here" card, which is the same three names
            // a second time and jumps to the group.
            expect(home).toContain(`<h3><a href="#${anchor}">${label}</a></h3>`);
            // The JSON-LD list for this category.
            expect(home).toContain(`"@id": "https://www.scenexp.com/#${anchor}"`);
            expect(home).toContain(`"name": "${label}"`);
            // And llms.txt, which is the copy a model reads.
            expect(llms).toContain(`### ${label}`);
            expect(llms).toContain(`https://www.scenexp.com/#${anchor}`);
        });

    test('every listed experience appears under its category in llms.txt', () => {
        // llms.txt is a flat file with no ids, so the check is positional: a
        // scene has to fall between its own heading and the next one.
        const sections = llms.split(/^### /m).slice(1);
        expect(sections).toHaveLength(groups.length);
        for (const [i, { label, slugs: mine }] of groups.entries()) {
            expect(sections[i].startsWith(label)).toBe(true);
            const listed = [...sections[i].matchAll(
                /\(https:\/\/www\.scenexp\.com\/(\w+)\/\)/g)].map((m) => m[1]);
            expect({ [label]: listed.slice().sort() })
                .toEqual({ [label]: mine.slice().sort() });
        }
    });

    test('every ItemList numbers its own entries 1..n, newest first', () => {
        // Each category's list restarts at 1, and its order is the order of the
        // cards in that group. Adding a scene means renumbering one list, which
        // is exactly the hand edit that lands a second "position": 2.
        const block = home.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
        expect(block).not.toBeNull();
        const lists = JSON.parse(block[1])['@graph']
            .filter((node) => node['@type'] === 'ItemList');
        expect(lists.map((l) => l.name)).toEqual(groups.map((g) => g.label));
        for (const [i, list] of lists.entries()) {
            const positions = list.itemListElement.map((item) => item.position);
            expect({ [list.name]: positions })
                .toEqual({ [list.name]: positions.map((_, n) => n + 1) });
            // AND THE LIST IS THE GROUP, IN THE SAME ORDER. Positions that run
            // 1..n prove nothing on their own if the list names a different set
            // of scenes, or the same ones in a different order.
            const listed = list.itemListElement.map(
                (item) => item.url.replace('https://www.scenexp.com/', '').replace('/', ''));
            expect({ [list.name]: listed }).toEqual({ [list.name]: groups[i].slugs });
        }
    });
});

// ---- The page is static again -----------------------------------------------

describe('the search box and the filter chips are gone for good', () => {
    // A HALF-REMOVAL IS THE FAILURE MODE HERE. Markup left behind after its
    // script is deleted renders as an unstyled label and an inert text box that
    // filters nothing, and CSS left behind is simply invisible. Neither shows
    // up in a test that only reads what the page still does.
    test.each([
        'experience-search', 'search-status', 'search-empty', 'directory-controls',
        'category-filter', 'category-chip', 'category-count', 'experience-group-note',
    ])('%s appears in neither the markup nor the stylesheet', (name) => {
        expect({ [name]: { html: home.includes(name), css: css.includes(name) } })
            .toEqual({ [name]: { html: false, css: false } });
    });

    test('the home page loads no directory script', () => {
        expect(home).not.toContain('directory.min.js');
        // The two site-wide scripts, plus home.js since 2026-10-01, which runs
        // the spotlight and the "New" badges and filters nothing.
        expect(home).toContain('/js/theme.min.js');
        expect(home).toContain('/js/nav.min.js');
        expect(home).toContain('<script type="module" src="/js/home.min.js');
    });

    test('the spotlight above the first card is complete without its script', () => {
        // Between the section head and the first group is the spotlight
        // (2026-10-01), whose slideshow is /js/home.js. Without the script it
        // must still be a finished thing: the first slide marked active so the
        // stylesheet shows it, nothing `hidden` waiting to be revealed, and no
        // controls in the markup (the script builds them), because an inert
        // pause button or a dot that does nothing is worse than no control.
        // Comments are not markup, and the spotlight's own explains itself.
        const between = home.slice(
            home.indexOf('</div>', home.indexOf('class="section-head"')),
            home.indexOf('<section class="experience-group"')).replace(/<!--[\s\S]*?-->/g, '');
        expect(between).not.toMatch(/\shidden(\s|>)/);
        expect(between).not.toMatch(/<button\b/);
        const slides = [...between.matchAll(/<li class="spotlight-slide( is-active)?"/g)];
        expect(slides.length).toBeGreaterThanOrEqual(3);
        expect(slides.length).toBeLessThanOrEqual(4);
        expect(slides.map((m) => Boolean(m[1]))).toEqual(slides.map((m, i) => i === 0));
    });
});

// ---- The card image and the social image ------------------------------------
//
// EVERY CARD POINTS AT ITS SCENE'S SOCIAL IMAGE TODAY, SO NEITHER CAN DISAGREE
// WITH THE OTHER. That stops being true the moment a scene wants a different
// picture in the directory than it shows in a share preview, which is exactly
// what The Auto Man needs: its social card is the gold W on navy, which names
// the business instantly in a message thread and reads as a broken image in a
// grid of thirteen scene renders.
//
// Once a scene has two images, they drift. Somebody reshooting the social card
// has no reason to think about the directory, and somebody reshooting the
// directory card has no reason to think about the share preview. So the
// convention is pinned here instead: `og-<slug>` is the social image, and
// `card-<slug>` is the optional directory-only one. A card may use either. A
// page's og:image may only ever be the first.
//
// This is a PATH check, not a file-exists check, and it has to be. The
// Interstate Tire and Seed to Seed captures show their owners' logos in-scene
// and are withheld from the repository, so they are absent from a fresh clone
// and a file-exists check would fail CI while the live site is perfectly fine.

describe('the directory card image and the social image', () => {
    // Each card's <img> tag, whole, so attribute order does not matter.
    // COMMENTS ARE SKIPPED BETWEEN THE ANCHOR AND THE IMAGE, the same way the
    // sitemap sweep above skips them. The first draft of this did not, and it
    // failed the moment the automan card grew a note explaining why its
    // picture is not its social image. That note is the right thing to have
    // written, and a test that punishes a page for explaining itself is a test
    // that gets deleted.
    const cards = [...home.matchAll(
        /data-slug="(\w+)">\s*<a href="\/\w+\/">\s*(?:<!--[\s\S]*?-->\s*)*(<img\b[\s\S]*?>)/g)]
        .map((m) => ({ slug: m[1], tag: m[2] }));

    test('every card in the grid was found, so the sweep below is not empty', () => {
        expect(cards.map((c) => c.slug).sort()).toEqual(slugs.slice().sort());
    });

    test.each(cards)('$slug names one of the two allowed images, in its own folder', ({ slug, tag }) => {
        const src = tag.match(/\bsrc="([^"]+)"/);
        expect(src).not.toBeNull();
        // Its own scene's assets folder, never another's. A card repointed at
        // the wrong scene looks completely fine until somebody recognises the
        // picture.
        const path = src[1].replace(/\?.*$/, '');
        expect(path.startsWith(`/${slug}/assets/`)).toBe(true);
        const base = path.slice(`/${slug}/assets/`.length);
        expect({ [slug]: base })
            .toEqual({ [slug]: expect.stringMatching(new RegExp(`^(og|card)-${slug}\\.webp$`)) });
    });

    test.each(cards)('$slug carries alt text and its dimensions', ({ slug, tag }) => {
        // A card is a link with no text of its own above the title, and the
        // grid reflows while images load, so both of these are load bearing.
        const alt = tag.match(/\balt="([^"]*)"/);
        expect(alt).not.toBeNull();
        expect(`${slug} alt length: ${alt[1].trim().length > 30}`).toBe(`${slug} alt length: true`);
        expect(tag).toMatch(/\bwidth="1200"/);
        expect(tag).toMatch(/\bheight="630"/);
    });

    test('the first spotlight picture is the one eager, high-priority image, and every card is lazy', () => {
        // THE FIRST PICTURE ON THE PAGE IS THE LCP ELEMENT, and `loading="lazy"`
        // on an LCP element defers the fetch until layout has proved the image
        // is needed, which is late by definition. Until 2026-10-01 that was
        // the first card in the grid. The spotlight (the three newest worlds)
        // now sits above the grid, so its first slide's picture is the one,
        // and every card below stays lazy: eager on all of them pulls the
        // card art of a page nobody has scrolled yet.
        const eager = [...home.matchAll(/<img\b[^>]*\bloading="eager"[^>]*>/g)].map((m) => m[0]);
        expect(eager).toHaveLength(1);
        expect(eager[0]).toMatch(/\bfetchpriority="high"/);
        const spotlight = home.slice(home.indexOf('<section class="spotlight"'), home.indexOf('</section>', home.indexOf('<section class="spotlight"')));
        const firstSlideImg = spotlight.match(/<img\b[\s\S]*?>/)[0];
        expect(firstSlideImg).toBe(eager[0]);
        for (const c of cards) {
            expect(`${c.slug}: ${/\bloading="lazy"/.test(c.tag)}`).toBe(`${c.slug}: true`);
            expect(`${c.slug} fetchpriority: ${/\bfetchpriority=/.test(c.tag)}`)
                .toBe(`${c.slug} fetchpriority: false`);
        }
    });

    test.each(slugs)('%s has exactly one social image, and it is the JPEG', (slug) => {
        // EXACTLY ONE og:image. Apple's link preview renders every og:image it
        // finds, so a second one underneath as a "fallback" puts two identical
        // cards in a message thread rather than one.
        //
        // AND IT NAMES THE JPEG, changed 2026-09-08 from the WebP. LinkedIn
        // does not render a WebP link preview at all, and a promoted link that
        // unfurls with no image is worse than a heavier file that always
        // shows. Note the two rules are independent: this is still one tag,
        // just the other format. The .webp twins stay on disk and are never
        // named here.
        const page = read('www', slug, 'index.html').replace(/<!--[\s\S]*?-->/g, '');
        const og = [...page.matchAll(/<meta property="og:image"\s+content="([^"]+)"/g)].map((m) => m[1]);
        const tw = [...page.matchAll(/<meta name="twitter:image"\s+content="([^"]+)"/g)].map((m) => m[1]);
        expect({ [slug]: { og: og.length, twitter: tw.length } })
            .toEqual({ [slug]: { og: 1, twitter: 1 } });
        // And the social image is the og- one even when the card is not, so a
        // directory-only picture can never quietly become the share preview.
        for (const url of [...og, ...tw]) {
            expect({ [slug]: url.replace(/\?.*$/, '') })
                .toEqual({ [slug]: `https://www.scenexp.com/${slug}/assets/og-${slug}.jpg` });
        }
    });
});

// ---- Heading levels ---------------------------------------------------------

test('the outline runs h1, category h2, card h3 with no level skipped', () => {
    // NO LEVEL MAY BE SKIPPED between the section's single h1, the category
    // headings, and a card title. The cards were h2 before the grouping, and a
    // card left behind at h2 reads as a sibling of the category it lives in.
    expect([...home.matchAll(/<h1[ >]/g)]).toHaveLength(1);
    expect(home).not.toMatch(/<div class="experience-card-body">[\s\S]{0,200}?<h2>/);
    // One h3 per card, plus one per spotlight slide (which sits under its own
    // h2, "Featured", between the h1 and the first category).
    const titles = [...home.matchAll(/<h3>([^<]+)<\/h3>/g)].map((m) => m[1]);
    const slides = [...home.matchAll(/<li class="spotlight-slide/g)].length;
    expect(slides).toBeGreaterThanOrEqual(3);
    expect(slides).toBeLessThanOrEqual(4);
    expect(titles).toHaveLength(slugs.length + slides);
    const h1 = home.indexOf('<h1');
    const spot = home.indexOf('<h2 id="spotlight-heading">');
    const firstGroup = home.indexOf('<section class="experience-group"');
    expect(h1).toBeLessThan(spot);
    expect(spot).toBeLessThan(firstGroup);
});

/** THE SHARED STYLESHEET'S CACHE BUSTER, ACROSS EVERY PAGE THAT LOADS IT.
 *
 *  `styles-1.0.0.css` is edited in place rather than versioned by filename, so
 *  the only thing telling a returning visitor's browser to fetch it again is
 *  the `?v=` on the link. Sixteen pages carry that link twice each (a preload
 *  and the stylesheet), and a bump that reaches fifteen of them ships a scene
 *  styled by a stale sheet, which is invisible to everybody who has never
 *  visited before and therefore invisible in review.
 *
 *  This does not say WHICH version is right. It says there is exactly one. */
describe('the shared stylesheet version', () => {
    const pages = walk(join(process.cwd(), 'www'))
        .filter((f) => f.endsWith('.html'))
        .map((f) => [f, readFileSync(f, 'utf8')])
        .filter(([, body]) => body.includes('styles-1.0.0.min.css'));

    test('every page that loads it agrees on the version', () => {
        expect(pages.length).toBeGreaterThan(10);
        const versions = new Map();
        for (const [file, body] of pages) {
            for (const [, v] of body.matchAll(/styles-1\.0\.0\.min\.css\?v=(\d+)/g)) {
                if (!versions.has(v)) versions.set(v, []);
                versions.get(v).push(file.split('/www/')[1]);
            }
        }
        expect([...versions.keys()]).toHaveLength(1);
    });

    test('and every reference carries one at all', () => {
        for (const [file, body] of pages) {
            const refs = [...body.matchAll(/styles-1\.0\.0\.min\.css(\?v=\d+)?/g)];
            for (const [, query] of refs) {
                expect([file.split('/www/')[1], !!query]).toEqual([file.split('/www/')[1], true]);
            }
        }
    });
});

function walk(dir) {
    const out = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) out.push(...walk(full));
        else out.push(full);
    }
    return out;
}
