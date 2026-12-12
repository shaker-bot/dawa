# Dawa design notes

Dawa should read like a well-kept pharmacy ledger: warm paper, ink, one pine accent. It is a tool
for tired caregivers, so calm and legible beats flashy.

## Tokens (src/ui/theme.ts)

- **Colour:** paper `background`, `card` sheets, pine `primary`. Status colours are earthy:
  marigold for due, brick for late, moss for given. No purple or blue-violet gradients.
- **Type:** Newsreader (serif) for page titles, Instrument Sans for reading, JetBrains Mono for
  times, counts and small labels. Use `T` variants; `fontWeight` on `T` maps to the right font file.
- **Shape:** small radii (`radius.md` = 10), hairline borders, no drop shadows, no glass blur.
- **Motion:** `motion` tokens. Entrances fade and lift 10px once (`Reveal`, `FadeIn` in
  src/ui/motion.tsx, Reanimated CSS animations). Presses scale to 0.97 with a spring. The tab
  marker slides. Everything respects the device's reduce-motion setting.

## Things to avoid

These are the common tells of generated UI, and they do not fit Dawa:

- Purple-to-blue gradients, glassmorphism, glows, and decorative blobs.
- Every element in its own identical rounded card. Group related rows in one sheet.
- A coloured stripe on the left edge of cards.
- Emoji as icons, and centred icon-in-a-circle empty states.
- Generic copy ("Supercharge your…"). Say what the screen does in plain words.
- Animation for its own sake: no looping, parallax, or bouncy entrances.

## Web caveat

Reanimated layout animations (`entering`, `exiting`, `layout`) misplace siblings in browsers.
Use the CSS-animation helpers in src/ui/motion.tsx instead; `listLayout` is native-only.
