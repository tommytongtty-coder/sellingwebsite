# Mobile CSS notes

The site uses inline styles in React components. Responsive overrides live in
`template.js` as global media queries targeting layout class names added to the
components (for example `sell-layout`, `listing-layout`, `negotiate-layout`,
`user-item`, `admin-table`). Inline styles need `!important` in the media
queries to be overridden; this matches the pattern that was already in
`template.js` for the header and home page.

## Breakpoints

- `<= 900px`: multi-column layouts stack (home filters, listing gallery +
  summary, sell photo + form, negotiate form + chat, admin header tabs).
- `<= 640px`: phone layout — smaller card padding and headings, 16px form
  inputs (prevents iOS focus zoom), 44px touch targets, chat composer
  safe-area padding, admin tables keep horizontal scroll with a sticky first
  column.
- `<= 420px`: tighter page padding and hero title.
- `<= 340px`: very narrow / zoomed viewports — smaller headings, tighter
  composer and chat thumbnails, so nothing overflows at 260px or even 195px.

Desktop layout is unchanged above 900px (global `box-sizing` is scoped to the
900px media query). All functionality (API, auth, listing workflow) is
preserved; the only behaviour tweak is that home filters start closed on
narrow screens (applied after mount, so SSR markup is unchanged).

## Checking changes

1. `NODE_ENV=production npm run build`
2. Restart the server (client changes need a restart; the SSR bundle is built
   at startup).
3. Check `/api/health`, `/api/listings`, and login.
4. View at 360 / 390 / 430px wide: no horizontal scrolling, buttons at least
   44px tall, inputs do not zoom on iOS.

## Admin console (phone)

- Listings and logs tables become cards at <=640px: each row is a card,
  fields are labelled via `data-label` pseudo-elements, product title spans
  the card, price input and certified checkbox keep 44px/24px targets.
- Status filter chips above the listings (All + each status with counts),
  horizontally scrollable on phones.
- Product detail modal is a bottom sheet with sticky head/foot and
  safe-area padding; Save spans the footer width.
- Header: tabs are a sticky, horizontally scrollable row; search only shows
  on the products tab; page heading/count follow the active tab.
- Conversation rows use a grid (cover + title/who + preview line); the
  expanded thread compacts specs to a 56px thumbnail, message list caps at
  46dvh, quick replies scroll horizontally, and the composer refocuses after
  quick-reply insert and after send.
