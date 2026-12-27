# Dawa design notes

Dawa should feel warm and friendly: cream paper, soft cards, one calm teal and an apricot accent.
It is a tool for tired caregivers, many of them older, so large type, generous touch targets and
plain words come first. It should still feel quick for younger caregivers: no extra taps, no
oversized chrome, no hand-holding copy.

## Tokens (src/ui/theme/)

Screens never use raw colours, sizes or font names. Everything comes from the theme, usually through
the component kit.

- **Colour** (`palette.ts`, read with `useColors()`): warm cream `background`, white `surface` cards,
  teal `primary`, apricot `accent`. The page is a shade deeper than the cards so a card reads as a
  sheet on top of it, and every text colour keeps at least 4.5:1 on the page. Each status colour has a soft background (`primarySoft`,
  `accentSoft`, `dangerSoft`, ...). Dark mode is a warm brown-black, not blue-grey. Use `Tone`
  (`neutral`, `primary`, `accent`, `success`, `warning`, `danger`) and `toneColors()` rather than
  picking colours by hand. No purple or blue-violet gradients.
- **Type** (`typography.ts`): Figtree for everything. The scale is `display` (34, a tab's page title), `title`
  (26, a detail page's name), `heading` (20, section titles), `subhead` (17 semibold, the title of a
  row or a card), `body` (17), `bodySmall`, `caption`, `label` and `numeric` (tabular figures for times
  and counts). Each step down should be visible: a row title is never the same size as the section
  title above it.
  Custom fonts need a font file per weight, so use the `weight` prop on `Text` (or `familyFor()`), never
  `fontWeight`.
- **Space and size** (`tokens.ts`): `space` runs 2 to 48. Buttons, inputs and rows are at least
  `size.touch` (52pt) tall; `size.touchSm` (44pt) is for secondary and inline actions. See Layout below
  for the width tokens.
- **Shape and depth:** rounded corners: `radius.md` (14) for controls, `radius.lg` (20) for cards,
  `radius.xl` (28) for sheets, `radius.pill` for chips and badges. Cards have a hairline border and the
  soft `shadowCard`; raised surfaces such as the explanation pane use `shadowRaised`. Both are
  cross-platform `boxShadow` strings from the palette.
- **Status** (`status.ts`): `doseStatus()` and `strengthStyle()` turn a dose state or label wording
  level into a label, tone and icon, so the Today list, badges and safety check agree.
- **Motion** (`tokens.ts`, `src/ui/motion.tsx`): entrances fade and lift 10px once (`Reveal`, `FadeIn`,
  Reanimated CSS animations). Presses scale to about 0.97 with a spring. The tab marker slides.
  Everything respects the device's reduce-motion setting.

## Layout

Dawa is one app at three widths. `useWide()` and `useColumns()` (from the theme) are the only
breakpoints; screens do not read the window size themselves.

- **Phone** (under `layout.wideBreakpoint`, 900): a bottom tab bar, a native navigation bar on the
  pages under a tab, one column.
- **Wide** (900 and up): the side rail (`src/ui/side-rail.tsx`) replaces both the tab bar and the
  navigation bar, and stays in place on every page, including detail and form pages. A detail page
  draws its own Back link and page action at the top of the content.
- **Columns** (`layout.columnsBreakpoint`, 1180 and up): a page may add a 320pt `aside` beside the
  main column for supporting content: the facts about a medicine, what needs attention today, a
  legend. On narrower windows the same content sits in the main column.

Every wide page starts at the same left edge. Reading and form content is capped at
`layout.maxContentWidth` (720); the main column plus aside is capped at `layout.maxColumnsWidth`.

`Screen` does all of this. Tab screens pass `title`; pages under a tab pass `nav` (its title, where
Back goes after a reload, the label of the page behind it, and the page action) and never set
`Stack.Screen` options themselves. `nav.title` also names the browser tab. Pass `aside` only when
`useColumns()` is true.

## Component kit (src/ui/kit/)

Import everything from `@/ui/kit`. If a screen needs a style the kit cannot express, add a prop or a
component to the kit rather than an inline style in the screen.

| Folder       | Components                                                                                                                             |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| `primitives` | `Text`, `TextLink`, `Icon`, `Stack` / `HStack` / `VStack`, `PressableBase`                                                             |
| `layout`     | `Screen`, `PageHeader`, `Section`, `Card`, `ListGroup` / `ListItem`, `Fact`, `Divider`, `Disclosure`, `Clamp`, `Chevron`, `BulletList` |
| `forms`      | `Button`, `IconButton`, `InlineButton`, `FormActions`, `TextField`, `Chip`, `SegmentedControl`, `ToggleRow`                            |
| `feedback`   | `Badge`, `StatusPill`, `Notice`, `EmptyState`, `Loading`, `Avatar`, `Dot`, `IconTile`, `ProgressMeter`, `confirm` / `ConfirmHost`      |

Some conventions:

- `Screen` gives every tab and detail page the same padding, width cap, large header and entrance.
  The header is a title with an optional line under it (a date, a count), never a small line above it.
- Facts about one thing (dose, schedule, supply, allergies) are `Fact` rows in one `ListGroup`: the
  label and its value side by side, both at reading size.
- Group related rows in one `ListGroup` instead of a card per row. `ListItem` handles the chevron,
  external-link icon, dividers and the 60pt row height. A control that belongs to a row (Undo, Given)
  goes in its `action` prop, which places it beside the row instead of inside the pressable.
- Size follows urgency. What still needs doing gets the buttons and the weight; what is already
  recorded shrinks to one line with an Undo. Several things that need attention are rows in one
  "Needs attention" group, not a stack of coloured notices.
- Label-check findings are a `FindingList` (src/ui/drug-info.tsx): rows in one sheet, each with a
  tone icon and its wording level. Do not repeat the level where a section heading already says it.
- Long source text (a boxed warning, a label section) goes in `Clamp`, which shows the first lines
  and a "read the whole…" toggle.
- `Text` variants carry their own colour: `bodySmall`, `caption` and `label` default to the secondary
  tone. Pass `tone` for status text instead of a colour.
- `Button` comes in `primary`, `secondary`, `tonal`, `danger`, `destructive` and `ghost`, at `md` or
  `sm` size. Use `InlineButton` for small text actions inside cards, such as "Explain this" or
  show/hide toggles. A form's submit button goes in `FormActions`, so it is full width on a phone and
  a normal-sized button on a wide screen.
- Destructive actions are quiet until asked for: a `ListItem destructive` row at the end of a
  "Manage" group, then `confirm()`, whose dialog carries the one solid `destructive` button. No
  full-width red buttons on a page. `confirm()` shows the in-app `ConfirmHost` dialog on the web and
  the system alert on iOS and Android.
- Spacing between children comes from `gap` on `Stack`, `Card` and `Section`, not margins.

## Things to avoid

These are the common tells of generated UI, and they do not fit Dawa:

- Purple-to-blue gradients, glassmorphism, glows, and decorative blobs.
- Every element in its own identical rounded card. Group related rows in one sheet.
- A phone column stranded in the middle of a desktop window, or the same title printed twice.
- A coloured stripe on the left edge of cards.
- Emoji as icons, and centred icon-in-a-circle empty states.
- Generic copy ("Supercharge your…"). Say what the screen does in plain words.
- Animation for its own sake: no looping, parallax, or bouncy entrances.
- Ad-hoc inline styles, hex colours or magic numbers in screens. Use the kit and tokens.

## Web caveat

Reanimated layout animations (`entering`, `exiting`, `layout`) misplace siblings in browsers.
Use the CSS-animation helpers in src/ui/motion.tsx instead; `listLayout` is native-only.
