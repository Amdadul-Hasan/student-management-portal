---
name: theme
description: The visual theme of the CSE 3100 portal web app (frontend/, React + Vite, one plain CSS file). Records the tokens, font, shell layout, components and known gaps as they exist in the code. Use whenever designing, building, restyling or reviewing any page or component in frontend/, or when asked to match, apply or extend the app theme.
---

# CSE 3100 portal theme

This file records the theme as it is in the code today. Use it as the source of truth for new designs. When this file and the code disagree, the code wins, and this file should be fixed.

The look: near-black ground, flat surfaces, sharp corners, one yellow accent used on buttons, Host Grotesk at its heaviest weight for titles. It follows the design brief from designprompts.dev (look: sharp, square buttons, flat cards, no dividers, repeating palette of grounds).

## Rules for any new design

- Change styling only when restyling. Keep fields, labels, routes, handlers and data as they are.
- Everything lives in `frontend/src/styles.css`. Take colors and the font from its `:root` tokens. Do not add hex literals to a page when a token exists. Do not add a UI library.
- Reuse the existing class hooks (`card`, `list`, `chip`, `btn-ghost`, `btn-dark`, `modal`, `option`, `meta`, `toolbar`) before adding one.
- Corners are sharp everywhere: `border-radius: 0`. No shadows, no gradients, no blur.
- Yellow (`--accent`) is for controls: buttons, the active nav item, focus outline and input focus border, the selected exam option, the brand square. Never for text or backgrounds of content.
- Grounds repeat: page `--page`, surface `--surface` (cards, sidebar, forms), alternate `--alt` (the live session banner), inverse `--inv` (modals). Content text stays neutral.
- No divider lines between sections. Hairlines (`--hair`) only separate rows inside tables and lists, where they carry meaning.
- Status is text plus a style, never color alone. Chips are labelled rectangles.
- Sentence case. No uppercase tracked labels, no emoji, no exclamation marks.

## Tokens (`:root` in styles.css)

| Token | Value | Use |
| --- | --- | --- |
| `--page` | `#0e0d0b` | Page ground, input fill, code and option fill on cards |
| `--surface` | `#161512` | Sidebar, cards, forms, exam questions, centered cards |
| `--alt` | `#2a2001` | Alternate ground: live session banner, `chip-yellow` |
| `--inv` / `--inv-ink` | `#efedef` / `#040404` | Inverse ground: modals, `btn-dark`, `chip-green` |
| `--inv-mute` | `#4f4e4f` | Muted text on the inverse ground |
| `--ink` / `--ink2` / `--mute` | `#faf9fa` / `#e5e5e4` / `#d6d6d5` | Primary, secondary, muted text |
| `--accent` / `--accent-hover` / `--accent-ink` | `#ffd43b` / `#ffe27a` / `#040404` | Primary action fill, hover, label |
| `--hair` | `#262522` | Row separators in tables and lists |
| `--line` | `#6b6962` | Input and outlined chip border (about 3:1 on surface, needed to see the field) |
| `--err` / `--ok` | `#ff9d8a` / `#9be8ae` | Error and success text on dark |
| `--err-on-inv` | `#a31d0a` | Error text on the inverse ground |
| `--margin` | `24px` | Page margin and gap between cards |
| `--sidebar-w` | `248px` | Sidebar width |

All text pairings above clear WCAG AA. Placeholder text is `#b0afad`. Keep new text colors to the ink tokens.

## Type

- Font: Host Grotesk, loaded from Google Fonts in `frontend/index.html` (weights 400, 500, 600, 800). Fallback is the system sans stack. Self-host it if the app must work offline.
- Body 16px / 1.5, weight 400. Buttons and nav 500 to 600.
- The brief sets the display size at 7 x body (112px). That is for a marketing page. In the app, `h1` is `clamp(40px, 5vw, 72px)`, weight 800, line-height 0.96, tracking -0.035em. Centered cards use `clamp(36px, 9vw, 48px)`.
- `h2` 24px / 800 / -0.02em (28px in modals). `h3` 18px / 800. Table heads 14px / 500 in `--mute`.
- Code and share links use the system mono stack at 13px.
- No emphasis tricks in titles: no accented word, no italics.

## Components

- Shell: fixed sidebar, 248 wide, full height, `--surface`, no border. Brand is a 24px yellow square and "CSE 3100" at 22px / 800. Nav links are 46 high, square, `--ink2`. Hover goes to `--page`. The active link is a yellow fill with ink text. Logout sits at the bottom.
- Page: `.page` is offset by the sidebar, full width (no max), padding 48 40.
- Card: `--surface`, padding 28, flat. `form`, `.section` and `.active-session` directly under `.page` get the same box.
- Centered card (login, attendance, exam start and result): 460 wide, 36 padding, `--surface`, 10vh from the top.
- Buttons: min height 48, padding 0 24, square, weight 600. Primary is yellow with `#040404` label. `btn-ghost` is a 40 high outline (`rgba(250,249,250,.45)`) on dark. `btn-dark` is the inverse fill, used on the alt ground (Close Session).
- Dropdowns: custom `Select` component, never the native `<select>`. Same box as inputs, 48px right padding so the caret clears the border, menu on `--surface`.
- Inputs, textareas: min height 52, `--page` fill, 1px `--line` border, square. Focus is a yellow border plus a 1px yellow ring. Radios use `accent-color` yellow. Native controls render dark through `color-scheme: dark`.
- Chip: 28 high, square, 14px text. Default is outlined. `chip-green` is the inverse fill and marks the live state (the label says it too). `chip-yellow` is the alt fill.
- Table: `--surface` card, no zebra, row separator `--hair`, row hover `--page`.
- List rows: flex, 16px gap, `--hair` between rows, `.spacer` pushes the last item right.
- Active session banner: `--alt` ground, 20px / 800 title, inverse `btn-dark` button, a 20%-white rule above the live roll.
- Exam option: `--page` fill, 14/16 padding. Selected is a 2px yellow inset ring and weight 600.
- Modal: native `<dialog>` on `--inv`, 32 padding, dark backdrop at 70%. Inputs inside are white with a dark border, the ghost button is dark-outlined, errors use `--err-on-inv`.
- Motion: only color transitions on buttons. `prefers-reduced-motion` turns them off.

## Small screens

Below 860px the sidebar becomes a static top bar (brand on its own row, links wrapping, Logout on the right). `.page` loses the sidebar offset and uses 16px side padding. Cards drop to 20px padding. Check 390px wide for horizontal overflow.

## Known gaps

- The Google Fonts link is an external request. There is no self-hosted copy.
- The modal (students page dialogs) and the exam-taking question view were restyled but were not screenshot-checked. Check them when next touched.
- Page titles still contain spaced em dashes in the source text ("CSE 3100 — Attendance"). Content rules say no em dashes, so reword when those pages are next edited.
- No landing page exists. If one is added, the design brief's section order and 112px display size apply there, not the app scale above.

## Checklist for a page

- [ ] Data, actions and behaviour are unchanged.
- [ ] Colors and font come from the `:root` tokens, no new literals.
- [ ] Corners are sharp, no shadows.
- [ ] One yellow primary action per view, yellow only on controls.
- [ ] Status has a text label.
- [ ] Loading, empty and error states exist.
- [ ] Focus is visible on every control (yellow outline on dark, dark outline on the inverse modal).
- [ ] No horizontal overflow at 390px. Check 1440px wide too.
