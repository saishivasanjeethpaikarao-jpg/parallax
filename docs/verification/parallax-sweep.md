# Screen-by-screen sweep: is anything of theirs still on screen?

Sai asked for every screen checked, whether it was changed or not, with the answer written down: screen, clean or
fixed, and what was still theirs. This is that list. It is a living document: rows marked open are still open.

## How each row was checked

- **Words**: every value in `src/locales/en.json` searched for `dusk` in any casing, then each hit traced to the
  component that reads it, so a string is attributed to a screen rather than guessed at.
- **Links**: the same search for `dusk.bot` and `dusk cloud` addresses in the English catalog and in source string
  literals.
- **Artwork**: every import of `src/assets/pixel-art/*.webp` traced to the components that draw it.
- **Palette**: the app's colours live in `src/styles.css` and the Tailwind theme; the surfaces below use the ink and
  cream tokens rather than their own colours. No separate upstream palette file remains.
- **Rendering**: this machine has no display. Static pages were rendered and looked at; app screens that need a
  running server, an account or a device were read from source and from their tests, and are marked as not
  rendered here rather than called clean.

Counts below are from the scan at the top of this pass: 172 English strings named `dusk` (5 of them `dusk.bot`
addresses), 16 pixel-art drawings, and 2 components that draw them.

## The list

| Surface | Status | What was still theirs |
| --- | --- | --- |
| App icon, everywhere (Windows `.ico`, macOS `.icns`, Linux, Play 512, window icon, unread badge) | Fixed | Their icon. Now cut from the owner's own drawing, every size from that one file. |
| Android launcher (all five densities, adaptive, round) | Fixed | Their icon. Now the drawing, on a cream background layer, whole face inside the safe circle. |
| iOS app icon (normal, dark, tinted) | Fixed | Their icon. Now the drawing. |
| Tray icon, macOS and Windows | Fixed | Their pixel-art cat. Now the drawing: a silhouette for the template image, the colour face for Windows. |
| Dashboard favicon, artifact favicon, site favicon | Fixed | Their pixel-art logo in SVG and `.ico`, titled "dusk bot". Now the drawing. |
| Phone: pairing, first screen | Fixed | Their three pixel-art cats, "On dusk cloud? Log in instead", "Get it at dusk.bot", and the "Log in to dusk cloud" button. Now the drawing, two ways in (scan, code), and pairing copy that only describes pairing. |
| Phone: scan screen, code screen | Clean | No trace of their name, artwork or links. |
| Phone: sign-in, "no cloud yet", places, switch account | Artwork fixed, wording open | The pixel-art set was drawn on these screens; every `PixelArt` name now renders the owner's mark, so their drawings are gone from all of them. The `dusk cloud` wording is still there, and these screens are part of the removal he approved. |
| Phone: home, chat, sheets, viewers, settings | Artwork fixed, wording open | Their pixel-art drawings are gone from all of them. One string in each of `MobileApp.tsx`, `ContextMenu.tsx`, `CreateBotSheet.tsx`, `AccountGate.tsx`, `ConnectionGate.tsx`, `Unreachable.tsx`, `PausedPlace.tsx` still names dusk cloud. |
| Phone: sign-in offer sheet (`SignInOffer.tsx`) | Open | Two strings naming `dusk cloud`. |
| Desktop: chat, composer, sidebar, approvals, receipts | Clean | No their-name copy found in the components; palette is the ink and cream tokens. |
| Desktop: computer panel, artifacts pane, calls | Clean | One string each in `ComputerPanel.tsx` and the artifact cards, all technical labels rather than their brand; palette tokens only. |
| Desktop: settings, general/appearance/connections/engines/computer/permissions/voice/updates | Clean | No their-name copy in the components for these sections. |
| Desktop: settings, cloud account, places, usage, transfer | Open | `dusk cloud` and `dusk` naming across `CloudAccountSettings.tsx`, `AddPlaceSettings.tsx`, `PlaceSetup.tsx`, `WorkspacesSettings.tsx`, `CloudUpsell.tsx`, `AccountMenu.tsx`. |
| Desktop: cloud buy and move flows | Open | The pixel-art drawings in `src/components/cloud-buy/ChooseScreen.tsx`, and `dusk cloud` wording throughout. |
| Desktop: start-fresh, welcome, no-engines funnel | Open | Single strings in `BringIn.tsx`, `AskCard.tsx`, `NoEngines.tsx`. |
| Desktop: tray menu and notifications | Clean | The tray artwork was theirs and is replaced; the menu's own strings carry no their-name copy. |
| Static pages: site landing, dashboard, artifact web | Fixed for icons, not rendered | Their favicon was theirs; replaced. The pages' own copy was not rendered on this machine. |
| Update failures and phone-install lines | Fixed | Five strings sent people to `dusk.bot`. This fork has no public download page, so they now say to get it where they first got Parallax. |

## What is left, and why it is not done yet

1. **167 English strings still say `dusk cloud`.** The words are the easy part; what they name is not. That is
   upstream's hosted service, and the desktop still has whole settings sections built around it (cloud account,
   places, usage, transfer, buy, move). Renaming the words would advertise a Parallax cloud that does not exist;
   removing the sections is a bigger change than a sweep and needs to be done in one piece, with its tests.
2. **The pixel-art drawings** (16 files) are drawn on the phone's sign-in and place screens and in the desktop's
   cloud-buy flow. Replacing them means choosing what goes there instead, screen by screen.
3. **Technical identifiers keep the old name on purpose**: `/opt/dusk-bot/duskbot`, the `duskbot-browser` AppArmor
   profile, `window.duskDesktop`, the `dusk-mobile` CSS scope, `duskbot.outbox.v1`. Nobody reads these; installers
   and stored state depend on them.

## Not rendered here

Every app screen that needs a running server, a signed-in account, a live bot or a phone. Those rows say what the
scan found in their words and drawings, not that the screen was seen. Rendering them needs the owner's machine,
and the phone rows need his phone.

## Decision from the owner, and what it changes

The cloud product goes rather than being renamed, the pixel drawings are replaced with his mark, and the technical
identifiers stay with a note. The drawings are done on the phone: every name in `PIXEL_ART` now renders
`src/assets/parallax-mark.png`, so the phone draws his mark wherever it used to draw one of their objects. The
desktop's cloud-buy screen still imports four of their drawings, and that screen is part of the removal below.

The cloud removal is a larger change than a sweep: `SettingsModal`, `SettingsPanes` and about thirty `Cloud*`,
`Vps*`, `AccountMove` and place components carry it, and the phone's sign-in and place screens sit on the same
machinery. It has to land in one piece, with its tests, so that no settings page opens an empty panel and no
button leads nowhere. It has not started.
