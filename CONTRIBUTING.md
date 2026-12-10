# Contributing to SceneXP

Thank you for considering a contribution. New 3D experiences are warmly
welcomed, and so are fixes and improvements to the site itself.

SceneXP is a home for browser-native 3D experiences: worlds, games,
experiments, stories, and simulations. Some were built to honor a person,
place, or business. Others exist to show visitors what a browser can do. We
would be delighted to host whichever kind you bring.

By participating you agree to our [code of conduct](CODE_OF_CONDUCT.md), and
security concerns are best raised through the steps in
[SECURITY.md](SECURITY.md).

## How the project is put together

There is no framework and no build step beyond minification. Each experience
is a static folder of browser-native HTML, CSS, and JavaScript, powered by
Three.js.

- **One folder per experience.** Every experience lives in its own folder
  under `www/`, like `www/dad`, and `www/family`, with its own
  `index.html`, config, and orchestrator. Styling comes from the shared
  versioned stylesheet in `www/shared/css`, and an experience that needs
  rules of its own can add an optional `css/experience.css`.
- **A shared parts library.** `www/shared/js` holds versioned, general-purpose
  modules (scene, lighting, controls, people, scenery, and more). An
  experience keeps its own `main.js` orchestrator and assembles imported
  parts driven by one plain config object. See `www/shared/js/README.md` for
  the ground rules and versioning scheme.
- **Three.js as a global.** Every experience runs the same vendored
  release, r186. Each `index.html` loads `lib/three/r186/three.min.js` as a
  module script before its own `js/main.min.js`. That bundle sets the global
  `THREE` that experiences and shared parts read, and module scripts run in
  page order, so it is ready before any scene code runs. Three.js requires
  WebGL 2, so a scene's WebGL check should ask for `'webgl2'`.
- **WebGPU and TSL, for scenes that want them.** A scene drawn with three's
  `WebGPURenderer` loads `lib/three/r186/three.webgpu.min.js` instead. It sets
  the same global `THREE`, with the renderer and the TSL shading functions
  (`THREE.TSL`) on it, and falls back to WebGL 2 by itself where a browser
  has no WebGPU. No import map is needed, so the Content Security Policy stays
  as strict as every other page's. GLSL `ShaderMaterial` and `onBeforeCompile`
  do not run under that renderer, so a scene is one kind or the other.
  `www/starfall` is the reference, and `tests/three-release.test.mjs` lists
  the WebGPU scenes by name.
- **Upgrading Three.js.** npm publishes Three.js as unminified ES modules.
  To move to a new release, copy `build/three.module.js`, `build/three.core.js`,
  `build/three.webgpu.js` and `LICENSE` from the npm package into a new
  `www/lib/three/rNNN/` folder, run `npm run build` (it bundles them into
  that folder's `three.min.js` and `three.webgpu.min.js`), then update
  `THREE_RELEASE` in
  `tests/helpers/real-three.mjs` and the two tags on every page.
  `tests/three-release.test.mjs` checks that they all agree.
- **esbuild for minification.** The pages load the `.min.js` and `.min.css`
  builds, so rebuild after any edit.

## Pick an interaction model

Every experience so far follows one of five interaction models, and choosing
one up front is the biggest design decision you will make. All five are
assembled from the same shared parts, so the existing experiences double as
working references. A new model is welcome too, if none of these fits what you
have in mind.

- **Explorable worlds.** First-person scenes that visitors walk through, with
  keyboard and mouse on desktop, dual joysticks on phones, and collision so
  nobody wanders through a wall. Some also offer a guided autopilot tour.
  `www/dad`, `www/family`, `www/interstate`, and `www/seedtoseed` are all built this way.
- **Composed views.** A fixed camera frames one lovingly detailed subject,
  and the scene moves instead of the visitor. A row of floating buttons
  offers gentle pan and zoom, with matching swipe and pinch gestures on
  touch screens, and tapping props opens short lines of story. This is the
  simplest model to build and a great fit for small subjects. Fractal
  Garden (`www/garden`) extends the model, keeping the fixed viewpoint with
  pan, tilt, and a dolly zoom, but tapping the ground plants a tree rather
  than opening a line of dialog, which is worth reading if your scene wants
  the visitor to change it.
- **Hands-off rides.** The scene drives itself and the visitor mostly
  watches, with play, pause, and a reset for light steering. The
  Mandelbrot dive (`www/mandelbrot`) is the reference: its auto zoom
  starts flying the camera the moment the visitor steps in, and a reset
  brings them back to the surface to pick another destination.
  `www/highwater` is the strictest version of this: a pause button (or
  Escape) and a timeline scrubber, both of which fade out
  whenever the pointer is still. For a story like that, one that runs on a
  single clock from a beginning to an ending, the shared player part
  (`www/shared/js/player-1.0.0.js` and its stylesheet) supplies the welcome
  card, pause card, scrubber, fade and ending card, so your scene only has to
  draw a frame at a given second.
- **Piloted flight.** The visitor drives a vehicle through open space rather
  than walking or watching, so the world moves around a camera that never
  stops. `www/earthdefense` is the reference: keyboard and mouse on desktop,
  a throttle on the left thumb and a look joystick on the right on phones,
  with a HUD carrying live ranges and target lock. Reach for this when the
  subject is the movement itself rather than the place.
- **Fixed emplacements.** The visitor stays put on a gun that turns but
  never moves, and the world comes to them. Ember Titans (`www/titan`) is
  the reference: on desktop the pointer is locked to the view and the mouse
  turns the gun, the arrow keys and Space do everything the mouse does, and
  on phones one thumb drags to aim while the other holds a fire button, each
  followed by its own pointer so the two never borrow each other's
  movement. A pinch, the wheel or a button zooms the sight, and the gun
  turns more slowly by exactly the zoom. The input lives in
  `www/titan/js/aim.js`, written to the shared library's rules (settings
  passed in, nothing imported from the game) so the next game with a fixed
  gun can take it as it is. Reach for this when the subject is what is
  coming toward the visitor rather than where they go.

## Layer on the delight

Whichever model you choose, a few optional layers have proven to be the
difference between a scene visitors look at and a scene they share:

- **Discovery checklists.** A short list of things to find in the scene,
  ticked off with a small celebration as visitors discover them.
- **Tap-to-talk props.** Objects and characters that respond to a click or
  tap with a short line of story. In a world built for someone, this is where
  their personality lives.
- **Guided tours.** An autopilot that drives the camera past the highlights
  until the visitor takes over.
- **Featuring a business.** An experience built for a business can carry its
  logo on the loading and welcome screens, a floating button to its website,
  and a warm invitation card that appears as visitors explore. Always with
  the owner's permission, and always in the spirit of a tribute rather than
  an advertisement.
- **Something to take away.** A picture or a short video the visitor made,
  drawn or recorded on their own device and handed to their share sheet or
  downloads folder, with the site's wordmark in the corner. Derby Day's race
  clip, the avatar's clip, Meme Studio's picture and X's and O's clip of a
  play all run on the shared recorder, sharefile and wordmark parts, and
  nothing is ever uploaded.

The shared modules behind each of these live in `www/shared/js`, documented
part by part in its `README.md`.

## Dress the shared controls

Every experience shares one welcome screen, loading screen, crosshair,
joystick pair, floating button set, and panel family. By default that chrome
is a quiet near-white that sits under any scene without competing with it. If
your world has a mood of its own, name a theme on your `<html>` element and
the whole set follows along:

```html
<html lang="en" data-ui-theme="garden">
```

The themes live at the top of `www/shared/css/styles-1.0.0.css`, next to the
`--ui-*` tokens they set. Today's set is `garden` (leaf green), `surf` (sea
glass aqua), `neon` (stage-light rose), and `ember` (deep-space amber).
Leaving the attribute off keeps the default.

Adding a theme is six tokens copied from an existing block. Two things to
keep in mind. Reach for a light tint of your hue rather than the brand color
itself, since the welcome overlay is dark and most brand colors disappear
against it. And keep `--ui-accent-rgb` in step with `--ui-accent`: they are
the same color written twice, because the translucent washes need the
channels separately. `tests/ui-theme.test.mjs` checks both, along with the
contrast of every theme, so a mistake here shows up as a red test rather than
an unreadable welcome screen.

One more token to know about. The mobile joysticks follow your accent unless
you set `--ui-joystick-rgb`, and they are a pair of filled circles sat low on
the screen, one on each side. In pink and flesh tones that arrangement reads
as anatomy rather than as controls, so a theme in that part of the spectrum
points the joysticks somewhere cooler and leaves the rest of its palette
alone. The `neon` theme does exactly this, and the test suite holds the line
for any theme that forgets.

For anything beyond color, an experience can still add its own
`css/experience.css`, loaded after the shared stylesheet. It can read the
same tokens, so custom pieces stay in step with the theme (see the
`.depth-chip` readout in `www/mandelbrot`).

## Run it locally

ES modules need to be served over HTTP, so run any static server from the
`www` folder:

```bash
cd www
python3 -m http.server 8000
# then open http://localhost:8000
```

## Build

```bash
npm install
npm run build   # minifies JS and CSS
npm test        # runs the Jest suite
```

Node 20 or newer is expected (see `.nvmrc`), and CI runs these same steps on
every pull request, including a check that the minified assets were rebuilt.

### What the build writes, and the one call every scene makes

Two things keep a scene's first load quick, and both are easy to trip over
the first time:

- **The build writes a list into your page.** Besides minifying, `npm run
  build` writes one `<link rel="modulepreload">` line for every module your
  `index.html` imports, between two `BEGIN`/`END generated modulepreload`
  comments in the `<head>`. Without it the browser finds each module's imports
  only once that module arrives, one round trip per level. Leave the block to
  the build, and keep the three.js `modulepreload` line from the page you
  copied: the list is placed right after it, and the build stops with an error
  if that line is missing. Any change to what your page imports changes the
  list, so update the page snapshot afterwards
  (`npm test -- -u tests/page-snapshots.test.mjs`).
  `tests/module-preload.test.mjs` checks every list against the real import
  graph.
- **Call `warmShaders()` at the end of your `init()`.** WebGL builds each
  material's shader the first time it is drawn, and blocks the page while it
  does, which lands as a freeze on the very first frame. The shared
  `warmup-1.0.0.js` part builds them behind the loading screen instead:
  `await warmShaders(renderer, [{ scene, camera }])`, once everything the first
  frame draws is in the scene and before the loading screen hides. It never
  holds the page up (a failure or a slow compile just falls through), and
  `tests/shared-warmup.test.mjs` fails for any WebGL scene that does not call
  it. A scene on the WebGPU renderer uses that renderer's own
  `compileAsync` instead (see `www/starfall`).

### Caching

The web server sets the actual `Cache-Control` headers and lives outside this
repository, so what a page can do about caching is choose names and query
strings that make a long `max-age` safe. Two conventions do that work:

- **Stylesheets carry a `?v=N` query** (`experience.min.css?v=1`). Bump it in
  the same commit that changes the file, or a returning visitor keeps the old
  one for as long as the header allows. This is the one that bites, because a
  stale stylesheet over fresh markup does not look like a caching problem, it
  looks like a broken layout.
- **Binary assets are versioned in the FILENAME** rather than by query. The
  Earth Defense textures are `earth_daymap_1k.webp` and friends, so a resize or
  a recompress ships under a new name and no cache anywhere has to be
  persuaded to let go of the old one. Aim for the same when replacing an image:
  new pixels, new filename.

The `main` branch does not accept direct pushes. Every change, including our
own, arrives through a pull request once the CI checks pass.

### Social cards, and the Mac screenshot trap

Each experience ships a 1200 by 630 card as `assets/og-<world>.jpg` with a
`.webp` beside it, and each file has its own job.

**The JPEG is what a share shows.** Every page's `og:image` and
`twitter:image` name the JPEG, and have since 2026-09-08. Until then they named
the WebP, and LinkedIn does not render a WebP link preview at all, so a
promoted link unfurled with no picture. A heavier file that always shows beats
a lighter one that sometimes does not. `tests/directory.test.mjs` holds every
`og:image` to `og-<world>.jpg`. Name exactly one `og:image`: Apple's link
preview draws every one it finds, so listing both formats puts two identical
cards in a message thread.

**The WebP is what the directory shows.** The cards on the home page are
`<img>` tags in a page we control, where every browser renders WebP, so they
take the smaller file. It is also the file to swap back to on a page if the
platforms ever all render WebP previews (each page's comment above its
`og:image` says so).

**One experience splits the two images, and it is worth knowing why before
you copy it.** The www/automan scene's `og:image` is `og-automan.jpg`, his gold
W on navy, because a wordmark is what names the business instantly in a
message thread. His directory card is a different file, `card-automan.webp`, a
render of the showroom, because that same wordmark reads as a broken image in
a grid of scene renders. `tests/directory.test.mjs` allows exactly this split
and still holds the `og:image` to `og-<world>.jpg` either way. Split them only
if your world has a mark worth leading a share with. Otherwise one picture in
two formats is simpler, and it is what every other world does.

The README embeds JPEGs as well. A README is rendered on hosts we do not
control, so the widest-supported format is the right one there.

**A screenshot taken on a Mac carries the display's colour profile, not sRGB.**
Convert it without saying so and the tool keeps the raw numbers and drops the
tag, so a browser reads P3 values as sRGB and the result comes out visibly
duller and darker than the PNG you were looking at. On the Earth Defense card,
Earth's lit limb measured `rgb(47,53,71)` that way against `rgb(54,61,81)`
correctly converted, about thirteen percent down, and the amber pills lost
their warmth. It is easy to miss, because the PNG on your own screen keeps
looking right.

The fix is one flag, and the order matters. `-profile` must come **before**
`-strip`: it converts the pixels out of the display profile, and only then is
the tag safe to drop.

```bash
SRGB="/System/Library/ColorSync/Profiles/sRGB Profile.icc"
magick og-world.png -profile "$SRGB" -strip \
  -define webp:lossless=true -define webp:method=6 og-world.webp
magick og-world.png -profile "$SRGB" -strip \
  -quality 92 -sampling-factor 4:4:4 -interlace Plane og-world.jpg
```

On a Mac, `scripts/image-converter.mjs` handles a whole folder of captures in one
command. It writes a JPG and a WebP beside each PNG and never changes the PNG.
Its JPG matches the recipe above. Its WebP is lossy at quality 92 with sharp YUV,
which is explained below, rather than lossless.

```bash
node scripts/image-converter.mjs path/to/captures
```

`-strip` also removes the screenshot's EXIF and XMP, which is worth doing on
its own account. Two encoder choices are deliberate and worth understanding
rather than copying blindly:

- **`-quality 92` unless you measure a reason not to.** Lossy WebP is always
  4:2:0 internally, which can ring around large type on a dark background. An
  earlier Earth Defense card was a capture of its welcome screen, and its amber
  title measured RMSE 0.0135 over the text region against 0 for lossless, which
  earned the swap. The card that shipped is a gameplay frame whose only type is
  two small nav labels, and those come through at 0.0072, so quality 92 was the
  right answer there and lossless would have cost 186K against 41K to fix
  nothing. Measure your own card rather than inheriting either verdict.
- **`-sampling-factor 4:4:4` for the JPEG.** The default 4:2:0 washes out
  saturated colour against near-black, which on our cards is exactly where the
  accent colour lives.
- **Sharp YUV when the card holds a small saturated object.** Lossy
  WebP is always 4:2:0 internally and there is no flag to change it, so a
  brightly coloured thing only a few pixels across loses half its chroma
  resolution, and **raising the quality will not buy it back**. On the High Water
  card the buoy is a 20 pixel orange float, and its error sat on a floor: RMSE
  0.0127 at quality 88 against 0.0112 at 97. A number that barely moves with
  quality is chroma subsampling rather than ringing, and it is the tell worth
  learning, because the instinct is to reach for a higher quality or for
  lossless and neither helps. Sharp YUV took it to 0.0103 at 24.0 KB against
  24.2, so it cost nothing at all, where lossless would have been 136.6 KB.
  ImageMagick can do this itself with a single define, and its output was
  byte-identical to `cwebp -q 92 -sharp_yuv` when we compared the two:

  ```bash
  magick og-world.png -profile "$SRGB" -strip -alpha off \
    -quality 92 -define webp:use-sharp-yuv=1 og-world.webp
  ```

  Measure your own card. A view with nothing small and saturated in it does not
  need this, and the plain recipe above is fine.
- **Watch what your picture is actually made of.** For the shipped card the
  real risk was never the text but the starfield, since lossy codecs like to
  eat isolated bright pixels on black. Counting them is a one-line check, and
  all 284 in a sample of open sky survived quality 92.

You can check your own conversion rather than trust it:

```bash
magick og-world.png -profile "$SRGB" reference.png
magick compare -metric RMSE reference.png og-world.jpg null:
```

## Tests

Pull requests should include unit tests for the code they add or change. The
suite lives in `tests/`, runs on plain Node with no browser required, and CI
enforces coverage floors: a strict one on the site and shared modules
(`www/js` and `www/shared/js`) and a gentler one on experience code, so a
change without tests is likely to fail the build. You can check the numbers
locally with:

```bash
npm run test:coverage
```

A new experience should ship with a small init test, following the
`tests/<experience>-init.test.mjs` pattern the existing experiences use: a
build-and-tick smoke test plus a few assertions about your world's layout or
behavior. The floor for experience code is sized for exactly that kind of
simple, honest test, and `tests/garden-init.test.mjs` is a good model to copy
from.

Every page under `www/` also has a snapshot of what it says: its head (title,
meta and social tags, canonical link, Content Security Policy, structured
data) and an outline of its markup and visible copy, with comments and
whitespace left out. Any change to a page's markup or copy fails the suite
until it is accepted on purpose. Read the diff first, then accept it in the
same commit as the change:

```bash
npm test -- -u tests/page-snapshots.test.mjs
```

A new page's snapshot is written the first time you run the suite locally.
Please commit it, because CI treats a missing snapshot as a failure.

A snapshot says that a page changed, and `tests/page-rules.test.mjs` says
whether it is wrong. It holds every page to the site's conventions: the full
set of sharing tags with exactly one `og:image`, a same-origin Content
Security Policy with nothing inline, alt text, named buttons, one `h1`,
unique ids, a no-JavaScript fallback on every 3D scene, and house style in
all visitor-facing copy (no em-dashes or semicolons, American spelling). A
failure names the page and the line.

Every JS and CSS file under `www/` is minified automatically by convention
(`build.mjs` gives each one a `.min` sibling), so new files need no build
wiring at all.

## Optional pre-push hook

The repository ships a `pre-push` hook in `.githooks/` that runs the
coverage suite and rebuilds the minified assets before anything leaves your
machine, so anything CI would flag is caught early. It is opt-in, once per
clone:

```bash
git config core.hooksPath .githooks
```

To skip it for a single push, use `git push --no-verify`. CI remains the
source of truth either way.

## Adding a new experience

1. **Fork the repository** at
   [github.com/stevendnoll/SceneXP](https://github.com/stevendnoll/SceneXP)
   and clone your fork.
2. **Create your folder**, for example `www/your-world/`. The existing
   experiences are the best reference: start from their structure with an
   `index.html`, a `js/config.js` describing your world, and a `js/main.js`
   orchestrator that assembles parts from `www/shared/js`.
3. **Follow the metadata pattern.** Every experience page carries a strict
   same-origin Content Security Policy, full Open Graph and Twitter tags,
   JSON-LD structured data, and a polite no-JavaScript fallback. Copy the
   pattern from an existing experience's `index.html`.
4. **Make a social card.** A 1200 by 630 capture of your world, as
   `assets/og-<world>.jpg` (what a share shows) with a `.webp` beside it (what
   the directory shows). See the note below on
   converting one, because a screenshot straight off a Mac will not survive
   the trip unless you ask it to.
5. **Build and test.** Run `npm run build` (your new files are minified
   automatically, and your page's module preload list is written for you)
   and `npm test`. Make sure your `init()` calls `warmShaders()` before the
   loading screen hides (see "What the build writes" above). Please include
   an init test for your
   world, following the `tests/<experience>-init.test.mjs` pattern (see the
   Tests section above), and commit the page snapshot the suite writes for
   your `index.html`. Adding your card in the next step changes the
   directory's snapshot too, so run the snapshot update once more after it.
6. **Add your world to the directory.** The directory is grouped into
   categories, so start by choosing the one your world belongs to:
   `worlds` (Worlds and games) for anything built for its own sake,
   `business` (Small business showcases), or `personal` (Personal tributes).
   Then add one card in `www/index.html`, at the top of that category's
   group, and add your world at the top of that same category's JSON-LD
   `ItemList` in the head of the same file, renumbering that list only.
   The other two groups do not move. Finally, add one URL in
   `www/sitemap.xml` and a short description under your category's heading
   in `www/llms.txt`.

   One more file, and it is the one people miss because it is a test rather
   than a page: add your slug and its category to the `CATEGORY_OF` map at
   the top of `tests/directory.test.mjs`. That map is what holds the card
   and the grouping together, so a world added correctly everywhere else
   still fails the suite without it.

   And one list in the shared parts: the "Next on SceneXP" card that some
   scenes show a visitor who has just finished picks from `EXPERIENCES` in
   `www/shared/js/promo-1.0.0.js`. Add your world there in the same place
   it sits on the home page. `tests/shared-promo.test.mjs` reads the home
   page and fails if the two disagree.

   `tests/directory.test.mjs` checks all of that agrees, so if you put your
   world in one place and forget another, the suite will tell you which.

   There is no search box and no filter, so there is no catalog array to
   update: the cards in `www/index.html` are the list. Both controls
   existed and were removed on 2026-09-04, because a dozen scenes under
   three headings are quicker to scan than to search, and on a phone the
   controls pushed the first card below the fold.
7. **If your world remembers anything, say so in the privacy policy.**
   `sessionStorage` needs nothing: it goes when the tab closes, and the
   policy already covers it. But anything you put in `localStorage` outlives
   the visit, so it has to be named in `www/privacy.html` along with how a
   visitor clears it. `tests/privacy.test.mjs` holds the list of files
   allowed to write persistent storage and will fail the moment yours joins
   them, which is the reminder rather than the rule.
8. **Open a pull request** telling us the story behind your world. We read
   every one with genuine delight.

## Adding a meme template

Meme Studio (`www/meme`) puts a visitor's own avatar into a meme, and it
welcomes new templates. A template is mostly data. Each one is a situation
and a panel layout, never a copy of a source image: name it for what
happens in it, use generic props, and give it nobody's likeness.

1. **Add an entry to `www/meme/js/templates.js`** and put it in the
   `TEMPLATES` list. The comment at the top of that file describes every
   field. In short: an `id` (it travels in remix links and file names, so it
   never changes once shipped), a `title` and a one-line `line` for the
   picker, an `order` in the picker, a `grid` of rows of `{ span }` cells,
   the `roles` (`avatar` for the visitor, `random` for anyone else, and a
   role with the id `friend` is where a friend's avatar stands; a role's
   id is a plain word, since it names that person in a remix link, and
   every `random` role can be dressed by hand with Customize), and one
   entry in `cells` for each grid cell, in reading order. A cell names its
   `figures` (a role, a `pose`, an `expression`, where it stands and which
   way it turns), its caption slots (`top`, `bottom`, `center`, a
   `{ label }` pinned to a figure, or a `{ prop }` drawn on a prop's
   surface), its `camera`, and its `backdrop` color. Sides are the
   figure's own, never the visitor's handedness.
2. **Props, if it needs any**, are a builder in `www/meme/js/scenes/`,
   registered in `scenes/index.js`. `plan.js` (an easel with a chart) is
   the smallest one to copy. **A backdrop that needs more than a color**
   names a painter for the wall or the floor, `paint: { wall: 'city',
   floor: 'sidewalk' }`, and each is painted in that surface's own color
   (`backdrop`, and an optional `floor`). The painters live in
   `www/meme/js/backdrops.js` and draw pixels in code, so nothing is
   downloaded. A new one goes in its `PAINTS` list and is measured in
   `tests/meme-backdrops.test.mjs`.
3. **A new pose or expression is solved on the real rig, not guessed by
   eye.** Poses live in `www/meme/js/poses.js`, with their hand positions
   held by `tests/meme-poses.test.mjs`. Expressions are a shared part, so a
   new one goes in `www/shared/js/avatar-expressions-1.0.0.js` with its
   undo, and `tests/shared-avatar-expressions.test.mjs` checks it on real
   Three.js.
4. **Look at it at thumbnail size before polishing it**, since that is how
   a meme is read in a chat. `npm run build && node
   --experimental-vm-modules scripts/meme-preview.mjs <your-id>` draws each
   panel at 200 and 600 pixels to `specs/meme/previews/` (git-ignored).
   The light there is rough and captions are not drawn, so judge the
   framing and the faces, then look in the browser.
5. **Run the meme suites.** `npm test -- tests/meme-templates.test.mjs
   tests/meme-remix.test.mjs tests/meme-exporter.test.mjs
   tests/meme-shadows.test.mjs` runs the validator over your entry, sends
   it through a remix link and back, fits its boxes in the frame at every
   shape of screen, and checks its shadows stay in their own panels. The catalog suite names every
   template and the picker's order on purpose, so add your id to both lists
   at its top. The catalog is also frozen by a snapshot, so that a shipped
   template only ever changes on purpose: a new one means updating it once,
   deliberately, with `npm test -- -u tests/meme-templates.test.mjs`.

## House rules

- **Give visitors something worth their time.** That is the only test an
  experience has to pass here. Some of ours celebrate a real person, place, or
  business, and those are always welcome. So is a game, a simulation, or an
  experiment that honors nobody at all, which is how Earth Defense, High
  Water, and Fractal Garden were built. Kind worlds only, please, whichever
  kind you bring.
- **Security first.** Same-origin CSP, no third-party scripts, no trackers,
  no CDNs. Everything ships from this domain. That also means every world
  shares one origin, and with it one `localStorage`, so code in any world
  could read what another keeps there: a visitor's saved garden, their
  Corner Office job search, the home they built in the Whitestone demo. The
  CSP keeps outside code out, and review is the safeguard for the code
  inside the repository. So please read and write only your own world's
  storage keys, put anything that comes from data, a link, or a file on the
  page with `textContent` rather than `innerHTML`, and expect a reviewer to
  read a new world with exactly this in mind.
- **Accessible and considerate.** Keyboard support, reduced-motion respect,
  and a no-JavaScript fallback are part of the pattern, not extras. Worth
  checking early rather than late: if the only way into your world's main
  action is a pointer event on the canvas, it has no keyboard story yet, and
  no test will tell you.
- **Nothing leaves the visitor's device.** Storage here is for the visitor's
  benefit and nobody else's, so it stays in their browser and is never sent
  anywhere. If you keep something past the visit, disclose it (step 7 above)
  and give them a way to clear it.
- **Fast on phones.** Many visitors arrive on mobile, so keep assets lean
  and performance in mind.
- **A gracious tone.** User-facing copy should read like a world-class host:
  polite, warm, and professional. As a small house style, please avoid
  em-dashes and semicolons in user-facing text.
- **MIT licensed.** Contributions are published under the project's MIT
  license (see `LICENSE`). The vendored Three.js release in `www/lib/three/`
  keeps its own license from the Three.js Authors.

## Questions

If anything is unclear, please open an issue or reach out through the
[contact page](https://www.scenexp.com/contact.html). We will figure it out
together.
