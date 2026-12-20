# Dawa design notes

Dawa should feel warm and friendly: cream paper, soft cards, one calm teal and a terracotta accent.
It is a tool for tired caregivers, many of them older, so large type, generous touch targets and
plain words come first. It should still feel quick for younger caregivers: no extra taps, no
oversized chrome, no hand-holding copy.

## Tokens (src/ui/theme/)

Screens never use raw colours, sizes or font names. Everything comes from the theme, usually through
the component kit.

- **Colour** (`palette.ts`, read with `useColors()`): warm cream `background`, white `surface` cards,
  teal `primary`, terracotta `accent`. Each status colour has a soft background (`primarySoft`,
  `accentSoft`, `dangerSoft`, ...). Dark mode is a warm brown-black, not blue-grey. Use `Tone`
  (`neutral`, `primary`, `accent`, `success`, `warning`, `danger`) and `toneColors()` rather than
  picking colours by hand. No purple or blue-violet gradients.
- **Type** (`typography.ts`): Figtree for everything. The scale is `display`, `title`, `heading`,
  `body` (17pt), `bodySmall`, `caption`, `label` and `numeric` (tabular figures for times and counts).
  Custom fonts need a font file per weight, so use the `weight` prop on `Text` (or `familyFor()`), never
  `fontWeight`.
- **Space and size** (`tokens.ts`): `space` runs 2 to 48. Buttons, inputs and rows are at least
  `size.touch` (52pt) tall; `size.touchSm` (44pt) is for secondary and inline actions. Content is capped
  at `layout.maxContentWidth` on wide screens.
- **Shape and depth:** rounded corners: `radius.md` (14) for controls, `radius.lg` (20) for cards,
  `radius.xl` (28) for sheets, `radius.pill` for chips and badges. Cards have a hairline border and the
  soft `shadowCard`; raised surfaces such as the explanation pane use `shadowRaised`. Both are
  cross-platform `boxShadow` strings from the palette.
- **Status** (`status.ts`): `doseStatus()` and `strengthStyle()` turn a dose state or label wording
  level into a label, tone and icon, so the Today list, badges and safety check agree.
- **Motion** (`tokens.ts`, `src/ui/motion.tsx`): entrances fade and lift 10px once (`Reveal`, `FadeIn`,
  Reanimated CSS animations). Presses scale to about 0.97 with a spring. The tab marker slides.
  Everything respects the device's reduce-motion setting.

## Component kit (src/ui/kit/)

Import everything from `@/ui/kit`. If a screen needs a style the kit cannot express, add a prop or a
component to the kit rather than an inline style in the screen.

| Folder       | Components                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------------- |
| `primitives` | `Text`, `TextLink`, `Icon`, `Stack` / `HStack` / `VStack`, `PressableBase`                    |
| `layout`     | `Screen`, `PageHeader`, `Section`, `Card`, `ListGroup` / `ListItem`, `Fact`, `Divider`, `Disclosure`, `Chevron`, `BulletList` |
| `forms`      | `Button`, `IconButton`, `InlineButton`, `TextField`, `Chip`, `SegmentedControl`, `ToggleRow`   |
| `feedback`   | `Badge`, `StatusPill`, `Notice`, `EmptyState`, `Loading`, `Avatar`, `Dot`, `IconTile`, `ProgressMeter`, `confirm` |

Some conventions:

- `Screen` gives every tab and detail page the same padding, width cap, large header and entrance.
  The header is a title with an optional line under it (a date, a count), never a small line above it.
- Facts about one thing (dose, schedule, supply, allergies) are `Fact` rows in one `ListGroup`: the
  label and its value side by side, both at reading size.
- Group related rows in one `ListGroup` instead of a card per row. `ListItem` handles the chevron,
  external-link icon, dividers and the 60pt row height.
- `Text` variants carry their own colour: `bodySmall`, `caption` and `label` default to the secondary
  tone. Pass `tone` for status text instead of a colour.
- `Button` comes in `primary`, `secondary`, `tonal`, `danger` and `ghost`, at `md` or `sm` size. Use
  `InlineButton` for small text actions inside cards, such as "Explain this" or show/hide toggles.
- Spacing between children comes from `gap` on `Stack`, `Card` and `Section`, not margins.

## Things to avoid

These are the common tells of generated UI, and they do not fit Dawa:

- Purple-to-blue gradients, glassmorphism, glows, and decorative blobs.
- Every element in its own identical rounded card. Group related rows in one sheet.
- A coloured stripe on the left edge of cards.
- Emoji as icons, and centred icon-in-a-circle empty states.
- Generic copy ("Supercharge your…"). Say what the screen does in plain words.
- Animation for its own sake: no looping, parallax, or bouncy entrances.
- Ad-hoc inline styles, hex colours or magic numbers in screens. Use the kit and tokens.

## Web caveat

Reanimated layout animations (`entering`, `exiting`, `layout`) misplace siblings in browsers.
Use the CSS-animation helpers in src/ui/motion.tsx instead; `listLayout` is native-only.
