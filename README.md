# Newton's Calm

Twelve small, quiet toys for a pause: a Newton's cradle, bubble wrap, typewriter,
shattering glass, a koi pond, a zen garden, stretchy slime, guided breathing,
flowing particles, minimal ripples, falling sand, and constellations. The site
is static and works offline after the first visit. Games make no third-party
gameplay requests; the homepage includes an optional Buy Me a Coffee support button.

## Project structure

```text
public/                 # Deploy this directory as the site root
  index.html            # Gallery
  games/                # Canonical game pages
  styles/               # Shared, gallery, accessibility, and toy styles
  scripts/
    core/               # Audio, engine, UI, and offline registration
    games/              # One script per toy
    pages/              # Gallery behavior
  assets/
    icons/              # PWA icons
    previews/           # Gallery artwork
    social/             # Social sharing cards
  sw.js                 # Offline app shell
  manifest.webmanifest
  favicon.svg
  robots.txt
  *.html                # Compatibility redirects for legacy game URLs

tools/                  # Local server, checks, and asset/SEO generators
tests/
  unit/                 # Node test runner
  e2e/                  # Playwright browser tests
  helpers/              # Shared unit-test utilities

vercel.json             # Vercel output directory, redirects, and SW caching
```

There is no build step. `npm run serve` serves `public/` directly.

## Run locally

Requires Node.js 20 or newer.

```sh
npm install
npm run serve
```

Open <http://127.0.0.1:4173>. `index.html` is the game gallery. Canonical game
URLs use `/games/<name>.html`; legacy URLs such as `/pendulum.html` redirect to
the new location while preserving query strings and fragments.

## Controls

| Toy | Pointer and keyboard controls |
| --- | --- |
| Pendulum | Select **Breathe** or focus it and press Enter. Drag either end sphere outward to throw it; with the canvas focused, Space selects an end, Left/Right launches that side, and Home resets. |
| Bubbles | Click, tap, or focus a bubble and press Enter/Space. **Get Fresh Sheet** restores the grid. |
| Typewriter | Use a physical keyboard or the on-screen letter, punctuation, Space, Enter, and Backspace keys. **Clear page** starts a fresh sheet. Navigation and utility controls keep their normal keyboard behavior. |
| Shatter | Click/tap the glass, or focus the canvas and press Enter/Space, to crack and eventually shatter it. Activate again for the next object. |
| Pond | Click/tap or drag to make ripples. With the canvas focused, arrow keys move the ripple point and Space/Enter drops a ripple. |
| Garden | Drag to rake. With the canvas focused, arrow keys rake, Space toggles raking, and **Smooth Sand** clears the garden. |
| Slime | Drag to pull. With the canvas focused, hold arrow keys to stretch and press Space/Enter to squish. |
| Breathe | Space/Enter starts or pauses; Left/Right changes the 4-4-6 or 4-7-8 pattern; Home resets. |
| Flow | Move to guide particles; click/tap or Space emits a pulse; arrow keys move the attractor. |
| Ripples | Tap/drag to drop ripples; arrow keys move the drop point; Space/Enter drops; Home clears. |
| Sandfall | Drag to pour; arrows move the source; Space toggles pouring; C clears; 1–5 choose palettes. |
| Constellations | Click/drag to connect stars; arrows move the cursor; Space places; Backspace removes; Home/C clears. |

## Experience features

- **Focus Mode:** hide navigation and instructions; controls auto-hide and return on activity. Press `F` to toggle and `Escape` to exit.
- **Offline PWA:** install the site or revisit it without a connection after the first successful load.
- **Local saves:** Typewriter drafts and Garden snapshots are stored only on your device and appear as resume links in the gallery.
- **Audio mixer:** separate effects and ambience volumes, five procedural soundscapes, mute, and optional haptics.
- **Sharing:** use the native share sheet or copy a direct game link.
- **How to play:** every game includes an accessible, crawlable instructions panel.

Sound and motion buttons are shared where applicable. Sound is optional and
starts muted when that preference was saved. Animated toys respect
`prefers-reduced-motion` by starting paused; the motion button can resume them.

## Accessibility

Every toy supports keyboard use, visible focus, labeled controls, and a marked
current page in the navigation. Canvas interactions have keyboard equivalents,
the typewriter supports on-screen keys and IME composition, and layouts fit
desktop, mobile, and short landscape screens.

## Checks and tests

```sh
npm run check        # JavaScript, local references, metadata, and JSON-LD
npm run social       # Regenerate all local social sharing cards
npm test             # Fast unit tests with Node's built-in test runner
npm run test:browser # End-to-end tests; starts the local server
```

Browser tests use the installed Google Chrome (`channel: 'chrome'`) and cover
the gallery plus all twelve game pages at desktop and mobile sizes, legacy URL
redirects, short-landscape typewriter, keyboard/pointer behavior, reduced
motion, local saves, settings, sharing, and offline support.

## Before public launch

Production metadata is configured for `https://relax.varada.me`. To regenerate
absolute canonical/social URLs, `sitemap.xml`, and the robots sitemap directive
inside `public/` after changing the domain:

```sh
SITE_URL=https://relax.varada.me npm run seo
npm run check
```

Do not deploy generated metadata with `localhost`, `example.com`, or a
placeholder domain.

The gallery includes semantic game cards, unique metadata, OpenGraph/Twitter
cards, WebSite/WebPage/ItemList/FAQ structured data, a web manifest, and local
preview artwork. Game pages include VideoGame and Breadcrumb structured data.

## Static deployment

### Vercel

Import the repository into Vercel. `vercel.json` sets `public/` as the output
directory and adds permanent redirects from every legacy root-level game URL to
its canonical `/games/` URL. Add `relax.varada.me` as the production domain in
the Vercel project settings.

For another static host, upload the **contents of `public/`**, preserving the
folder structure. The included redirect pages keep old game URLs working even
when host-level redirects are unavailable. Service workers require HTTPS (or
localhost). No API keys, backend, external fonts, analytics, or other runtime
network dependencies are required. The homepage's optional support button and
its font are the only external requests and are unavailable offline.

Bump `CACHE_NAME` in `public/sw.js` when shipping a new offline app-shell version.

Recommended post-launch checks:

- Submit `https://relax.varada.me/sitemap.xml` in Google Search Console.
- Verify the live canonical, OpenGraph image, and robots directives.
- Test the gallery and games on a real iPhone and Safari.
- Verify a legacy game URL redirects to its canonical `/games/` URL.

Sound uses the browser's Web Audio API; the mute preference is stored locally.
