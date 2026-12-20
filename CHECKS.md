# DarePop! 0.4.0 verification

Test environment — Node 24.24.0, npm 11.21.3, Vitest 5.1.2 and Playwright 1.62.0 on headless Linux.

## Build and logic

- Strict TypeScript and Svelte diagnostics passed with zero errors and warnings. The production site uses about 150 kB of gzipped HTML, CSS and JS before the two locally served variable fonts. Opening the awards loads about 3 kB more, gzipped. The single-file version embeds the ceremony, fonts and license notices.
- 124 unit and integration cases across nine files. The game simulations inside these tests run 108 deterministic three-round matches, 12 for every seat count from 2 through 10. They reconcile score totals against the replay, check deck and hand limits, and use cards dealt by the engine.
- A separate 10-player, 30-round simulation submits 300 distinct prompts with Devanagari text, exercises all 300 turns and gives every prompt nine eligible likes. All 300 tie for Most Loved Dare. Every player gets 60 performance points and 90 points in capped writer bonuses, with 270 raw likes. This test checks the last live result for each player stays under 8 KiB, and the full replay fits the transport limit.
- Session tests with controlled message delivery cover recovery after a missed acknowledgement, delayed snapshots, an unrelated peer, clock skew, host loss, the retry screen, and matching a host to a code before sending the profile. They also distinguish an inactivity timeout from an explicit departure so a delayed heartbeat or action cannot revive a departed player.
- The transport adapter tests cover ambiguous room codes, malformed or oversized photo data, identity-based recovery, duplicate names, permissions, stale commands, hidden player data, private previews and hand offers, replay redaction, writer bonuses and rematches. They verify that author links and rating totals stay out of all six ceremony views, that only the performer can inspect a preview after reconnecting and that only eligible players receive the replacement grid.
- V8 coverage reached 100% of the executable core statements, branches, functions and lines. The metric is scoped to the nine game logic modules. It excludes the network, UI, practice adapter, declarations and tests.

## Shared laptop checks

- The shared host initially has zero players, admits all ten controllers, rejects the eleventh and has no personal hand, deck text or private player fields in its display view. Its admin controls do not open gifts. An inactive phone, an incorrect turn number or an out-of-range page cannot change the shared grid.
- The demo runs without connecting a transport. Timed unit checks cover the reveal, a doubled four-point score, a Twist, redaction of a discarded dare and cleanup on exit.
- In a real browser session using a local discovery fixture, two phone-sized windows joined the laptop by invite and code. The test checks the photo, seat count and recovery after a host reload. It verifies that selecting a page updates the grid, Peek stays off the laptop and the second phone, and the dare appears on all three after the countdown. It checks votes, scores, awards, a rematch and deliberate room closure.
- The separate three-window test follows START-HERE.txt in a single browser profile. It loads the local game from scratch in three windows, starts a Quick round with the room code, verifies that each player has a hand and ends the room on the host.
- A desktop Chromium check exercised M, F, the dialog shortcut guard and return from fullscreen. The home page, demo and file-based laptop lobby were checked at widths of 320, 375, 768, 800, 1024, 1280, 1366 and 1920 pixels after layout settled. Narrow displays stack content vertically.
- In WebKit, setting Playwright offline before the first navigation prevented it from opening even the local HTML file. The demo test blocks and records HTTP and WebSocket attempts before opening the file, then enables offline emulation in WebKit before the first game interaction. Chromium and Firefox also start offline before opening the file. No network request is expected.
- The release was unpacked separately. A fresh dependency install and production build reproduced the exported game byte for byte. The site archive contains the matching static build, with a separate awards chunk and local font files.

## Browser scenarios

| Scenario | Verified engines |
| --- | --- |
| Offline walkthrough with keyboard and mouse, three turns, scripted powerups, completion and rating votes, awards, credits, final scores, rematch and return home | Chromium, Firefox, WebKit |
| Shared laptop with two phone controllers, hosted join link, code, photos, laptop refresh, private Peek, synchronized gift pages, reveal and scores | Chromium, WebKit |
| Three windows in a single browser profile, standalone file, Quick round with two private hands | Chromium, WebKit |
| Ten players with a participating host, and ten players with a separate laptop host | Chromium |
| One-device practice, rapid taps, reloads, six turns and rematch, storage restrictions, keyboard and touch, enlarged text and screen sizes | Chromium, Firefox, WebKit |
| Unsupported image, actual crop output, 160-pixel JPEG, opt-in saving, removal and illustration selection, mute persistence | Chromium, Firefox, WebKit |
| HTTPS invitation and enlargement of QR, prefilled room code, invalid submissions, in-room photo change, 320–1280 pixel lobby | Chromium, Firefox, WebKit |
| Draft recovery and undo, clear profile on exit, edit a mistyped room code, flag duplicate entries, drag photo crop, masked corners, replacement cancellation and invite share payload | Chromium, Firefox, WebKit |
| Leaving mid-match withdraws a guest photo from the board and the host recovery copy | Chromium, WebKit |
| Two isolated peers on the portable file, player photo visible on a second browser, both tabs reloaded one at a time, Double Dare, shared timer, completion vote, private ratings, four-point gold reward, skip, six awards, both writer credits, replay and final standings, rematch, photo removal and clean room closure | Chromium, WebKit |
| Three isolated peers on the static build, quick duplicate-name retry, late spectator, paged gifts, Block, free discard, vote timeout, host decision, blocked award script on the host with a working fallback ceremony, animated ceremony on the other peers, hidden discarded text in replay, spectator promotion | Chromium, WebKit |
| Six scheduled turns, real draws with a fixed initial seed, reflected Double Dare, Twist menu with Travel selected, private Peek, catch-up draw, two Rerolls, Steal, Swap, tied awards and paging through nine replay slots | Chromium, WebKit |
| Gold rewards with a full hand, replacement and decline, private Peek across a refresh, private discard, another pick and a redacted replay entry | Chromium, WebKit |
| Targeted Swap across three peers, Reflect by the third player, tied completion vote, correct award, unchanged turn order and card credits in Replay | Chromium, WebKit |
| Restored host after a Steal with two rewards waiting, rapid repeat tap, privacy after a simulated visibility change, 14 tied prompts, award reload, long names, credits and replay filters at 320 px | Chromium, Firefox, WebKit |
| Mixed-engine touch game, multi-line submission, guest photo change during play, abrupt host tab closure and last known scores on retry and reload | Chromium host with WebKit guest |

Across the main browser tests and follow-up runs, 68 distinct cases passed. The two ten-seat tests bring the total to 70. Repeat runs count once. The full-room scenarios use separate Chromium browser contexts with native WebRTC. In the second scenario the laptop was an eleventh context. The players shared three thumbnails, nine eligible players voted concurrently and all ten rated the dare. Each display showed five Done, four Nope and a two-point result. Advancing enabled the next controller.

In an independent check, jsQR decoded both sizes of laptop invitation in Chromium, WebKit and Firefox at a 1366 × 768 viewport. All six recovered URLs matched the invitation. The share test checks the payload with a stand-in for the system share sheet. No message was sent.

Eight Firefox multiplayer scenarios were skipped on this loopback-only runner. Firefox gathered no ICE candidates in a standalone WebRTC probe. The default test command attempts these scenarios. Set DAREPOP_LOOPBACK_ONLY=1 only on runners with that limitation.

Browser multiplayer tests substitute a local Nostr discovery fixture, a loopback STUN binding responder and locally fulfilled static assets. The game uses real Trystero peers and native browser WebRTC data channels. These browser tests do not replace game actions, score logic or the data channels. Production builds use the normal Trystero network configuration and do not contain these test fixtures.

### Reproduce the laptop tests

From the extracted darepop directory with Node 24 and npm available, run the following commands.

```sh
npm ci
npm run export
npx playwright install chromium webkit firefox
npx playwright test screen.spec.ts windows.spec.ts
npx playwright test --config=playwright.table.ts
```

### Reproduce the card tests

Run `npm ci`, `npm run export` and `npx playwright install chromium webkit`, then use the following command from the project directory.

```sh
npx playwright test powers.spec hand.spec room.spec swap.spec polish.spec --project=chromium --project=webkit
```

The long match in powers.spec.ts sets the host’s random seed in the lobby checkpoint before dealing. The same two participants then play with the default card pool, Home and Travel packs, ten presets, no custom dares and 100% gold. The three-player scenario in swap.spec.ts fixes the pre-deal seed to give the three seats Block, Swap and Reflect. The other live card scenarios use a one-card pool to make the intended power available. The standalone recovery checks in polish.spec.ts load constructed host checkpoints for rare edge cases. They simulate a visibility change and check the response in the browser. They do not test how physical phones capture app-switcher images. To test with friends, follow the two-player check in README.md.

## Still to verify

Use the phone checklists in README.md. Real iPhone Safari, Android Chrome, public relay availability, carrier and school networks, physical QR scanning, speaker output, haptics, screen readers, frame rates on mid-range hardware and a live ten-device room remain unverified. The browser checks validate QR rendering and invite navigation independently. The game has not been deployed to a public site.
