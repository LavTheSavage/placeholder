# DarePop! · Phase 5 · v0.5.1

Play with 2–10 phones. A laptop can display a room for the group. Each player can choose a photo or an illustrated portrait. Keep everyone on version 0.5.1 for the whole game. Finish any earlier match before switching.

If you are updating an existing site, replace the site contents, refresh every device and start a new room. Version 0.5.1 uses a separate room protocol so an older phone cannot interrupt the new shared minigame menu.

## Try it alone

Open **dist/DarePop.html** in a desktop browser. The separate single-file download opens the same game. Select **Try screen demo**, accept **Let’s play**, then try **Play a minigame** before choosing a gift. Two simulated players enter with you. Choose **Back to boxes**, pick a gift and try **Vote now**. The demo controls are local. A live laptop display accepts no game input.

**Try one-device practice** opens the older six-box pass-and-play mode with untimed votes and no cards. The separate **dist/DarePop-Practice.html** goes straight to practice. Both the demo and practice run offline.

## Put the game on your phones for free

Use the small site ZIP. Its top level contains **index.html**, **assets** and **licenses**. If you only have the full project ZIP, extract it and copy those same three entries from **dist**. No build command, backend, account for players or database is required.

### Cloudflare Pages

1. Sign in at [Cloudflare](https://dash.cloudflare.com/). Open **Workers & Pages** and choose **Create application**.
2. In the Pages section select **Get started** and **Drag and drop your files**. Name the project, then upload the site ZIP directly.
3. Choose **Deploy site**. Open the assigned HTTPS address ending in **.pages.dev**. Use the same address on every phone.

The [Direct Upload instructions](https://developers.cloudflare.com/pages/get-started/direct-upload/) describe ZIP and folder uploads. The game fits the [Free plan limits](https://developers.cloudflare.com/pages/platform/limits/). For a future Git-based deployment, create a Pages project with Git integration from the start.

### GitHub Pages

1. Create a public repository for the game on [GitHub](https://github.com/). Extract the site ZIP. Upload and commit index.html and both folders at the top of the main branch.
2. Open **Settings → Pages**. Select **Deploy from a branch**, **main**, **/ (root)** and **Save**.
3. Open the published address shown under Pages. It will usually include the repository name. Keep that part of the address when adding the screen option below.

See [GitHub Pages availability](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages), [publishing settings](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) and [usage limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits).

Both services serve public static files. Save private photos and party content for the game itself. Publishing the site does not create a running game room. The browser that creates a room must stay open and awake.

## Play with phones only

1. On one phone, open the site. Choose a name and photo or illustration. Tap **Create room** and accept the safety note. This phone hosts and plays.
2. Invite friends by QR or join link. They can also open the same address and choose **Join with a code**. Each needs a different name.
3. For a fast test, choose **Quick round** and scroll to **Start game**. This sets one round with ten Home presets and no required writing. For a custom game, use **Rules**. The default asks everyone for three dares. Each person taps **Save dares**.
4. Use **Play**, **Cards** and **Scores** along the bottom during a turn. These shortcuts take you to the turn, your private hand and the live standings. Cards are hidden when disabled.
5. The performer picks a gift. Play an attack or defense during the countdown. After the reveal, perform the dare or decline. Tap **Vote now** to ask the others to vote. Everyone gets a separate rating step. After the result the host chooses **Next turn**.
6. After the last result the host advances through **Start awards**, **Next award**, **Reveal writers** and **Final scores**. Browse **Replay** before selecting **Play again**. The room stays open with the same code.

## Use a laptop as a hands-free display

Open your site on the laptop with **?screen** after the final slash. For example, if your regular address is `https://example.pages.dev/`, bookmark `https://example.pages.dev/?screen` for the laptop. For GitHub Pages keep the repository path, as in `https://example.github.io/darepop/?screen`. Opening that address creates a room immediately. **Host on laptop** on the regular home page opens the same display.

- Join from the phone you want to control the room first. Scan the laptop QR code or use the room code on the regular site. The first phone controls setup, rules, minigames, empty votes, progression, awards, the rematch and ending the room. The laptop stays out of the turn order.
- Another connected phone takes over if the controlling phone disconnects, including while choosing a minigame or returning from a prize. The laptop still runs the game engine, so keep it awake. Hands, submissions and Peek previews stay off the shared display. Credits and long standings advance automatically.
- Choose **Leave room → Leave** on the controlling phone to hand off control. During a match the last connected phone can choose **Stay** to wait for others or **End room for everyone** to close this match and show a fresh room code on the laptop.
- When multiple dares or more than four people tie for an award, the laptop cycles through the winners every 4.8 seconds. Phones can browse the full list. Use **Next award** on the controlling phone when everyone is ready.
- To test without hosting a site, open **dist/DarePop-Display.html** on a laptop. Open **dist/DarePop.html** in two fresh browser windows and join using the seven-character code. Use separate windows and keep all three open. Local files and localhost addresses work with codes. Hosted HTTPS adds the scannable QR.

## Three skips and an empty vote

Each player gets **three free skips per match**. Skipping ends the turn and costs zero points. The fourth skip is disabled. There is no general discard action. You can always decline and tap **Vote now**. Nobody should feel pressured to perform a dare.

If a completion vote times out without a single ballot, only the phone host gets **Reopen vote** and **Discard vote**. Reopening starts another vote. Discarding ends that turn with no points, no rating or writer credit and no skip used. The replay omits that dare and author. An unanswered rating simply times out.

## Win a powerup

With cards enabled and at least two connected players, the phone host can start one minigame per turn before anyone selects a gift. Tap **Play a minigame** to pause the gift board for everyone. Choose a game or **Surprise me** within 25 seconds. Tapping **Back to boxes** or letting the menu expire restores the same gifts and keeps the option to play a minigame this turn.

Each connected player gets one entry. Spectators watch. Entries close after everyone submits or time expires. Every tied winner receives a random enabled powerup and sees the card name privately. With three cards already in hand, replace a card or decline the offer. Nobody earns match points for a minigame. If nobody qualifies there is no prize. The host selects **Back to boxes** after the results to resume the same turn.

| Game | How to win |
| --- | --- |
| Lucky roll | Roll the highest number on a six-sided die. |
| Closest number | Guess from 1 to 100. The smallest distance from the secret number wins. |
| Quick tap | Tap fastest after GO! Tapping while the phone says to wait counts as early even if the message arrives after GO! |
| Perfect circle | Draw one smooth loop and submit it. A steady radius and a closed loop score well. |
| Trivia rush | Choose the correct answer to a random general knowledge question. All correct answers win. |
| Know your crew | After turn one, pick a leader in points, completions, skips or Done votes. Tied leaders count. In a rematch, previous writer likes are eligible once revealed, provided the players have prior results. |
| Stop the clock | Tap Stop closest to a target between three and seven seconds. |

The host times arrivals in Quick tap and Stop the clock. Network delay affects close finishes. Try a shared Wi-Fi connection or choose a game without reaction timing. For a repeatable reward test, have every player enter 42 in Closest number. Everyone should win one card, even when the secret number is different.

## Photos, names and privacy

The camera button opens your device's file picker. Choose a supported photo up to 20 MB. JPEG and PNG are good choices. Zoom and drag the preview, or adjust both axes with the sliders. Then select **Use photo**. DarePop redraws the crop into a 160 × 160 JPEG, limits its data URL to 24,576 characters and sends that thumbnail to the room. The original photo stays on your device. Your choice appears in the lobby, turn banner, live scores, awards, credits, replay and final standings.

Tap your portrait at the top to change, replace or remove a photo, even during play. Your choice applies immediately. **Remember me on this device** saves your name and thumbnail or character for future games in this browser. Leave it unchecked on shared devices. Unchecking removes the saved profile. The room uses temporary tab storage independently for reconnection. Draft storage is scoped to the room, seat and lobby stage. It is cleared on submission, game start or a deliberate exit. A network interruption can delay a photo removal until the host receives an update. Temporary disconnects retain a seat’s thumbnail so refreshing can restore it. The host's tab keeps a recovery copy including the room's thumbnails. Room members can save anything shown to them, so use a photo you are comfortable sharing with everyone in the room, including late arrivals.

The host runs the game and must be trusted. Other players receive only their own hand and submissions, public scores and revealed content. The app stores aggregate dare preferences and the list of seats that have rated. It does not save a choice beside a voter's name. The host receives individual actions while processing them. In small groups vote results may be easy to infer. Share codes privately. There is no account, photo-hosting service or application database.

## Internet and recovery

- Trystero uses public Nostr relays for discovery and browser WebRTC data channels for gameplay. Public signal services and peer connectivity can fail independently. Some mobile, school and hotel networks block direct WebRTC. There is no guaranteed TURN relay. If joining stalls, confirm the code and host tab, then retry on a different connection. The same Wi-Fi with internet is a useful first test.
- A normal reload of the same tab restores the seat and asks the host for current data. The host also saves a tab checkpoint. Browser storage restrictions, closing the tab or opening a fresh tab can lose that identity. Do not duplicate a playing tab. An intentional **Leave** releases a lobby seat and marks a current player away.
- An absent performer can be passed for free by the host. The phone host can reopen an empty completion vote or discard that vote. Late arrivals can watch while seats are available, then play in the rematch. There are ten total seats, including spectators.
- If the device running the engine disappears, guests retain the last visible scores and can retry or exit. Only the phone controls of a laptop room transfer automatically. Hidden writer bonuses only enter the displayed score at the end. Keep the host device awake.
- Phase 6 covers offline installation and offline pairing. A downloaded file contains the whole interface but multiplayer still needs internet discovery.

## Develop and verify

Use Node.js 24 with npm. Open a terminal in the extracted darepop directory. On Windows, Command Prompt or npm.cmd works if PowerShell restricts scripts.

```sh
npm ci
npm run dev
```

Use the local address printed by Vite, normally http://localhost:5173. Stop it with Ctrl+C. A plain HTTP LAN address lacks the secure browser context required for online play. Use HTTPS for other devices.

```sh
npm test
npm run coverage
npm run export
npx playwright install chromium firefox webkit
npm run test:browser
npm run test:table
```

The first install needs internet access. On Linux install the Playwright system libraries too. The browser tests use local discovery fixtures. See CHECKS.md for exact coverage and remaining checks. All direct dependencies are pinned. The lockfile records transitive versions.

| Command | Purpose |
| --- | --- |
| npm run check | Svelte diagnostics and strict TypeScript |
| npm run build | Check and build static assets in dist |
| npm run export | Build the site and all three standalone HTML files |
| npm run preview | Serve the most recent build on localhost |
| npm run test:watch | Watch unit tests while editing |
| npm run coverage | Measure executable core coverage and write coverage/index.html |
| npm run test:browser | Export and exercise local, hosted and WebRTC scenarios |
| npm run test:table | Test ten players with a playing host and with an extra laptop display in Chromium |

## Check on real devices

### iPhone with Safari

- Scan the laptop QR using Camera. Confirm Safari opens the join form and never creates another room. Choose a photo, rotate the phone and check the crop, keyboard and **Use photo** button. Try a replacement and remove it.
- Join first. Start a Quick round. Verify the bottom shortcuts clear the home indicator and gifts remain reachable in portrait with the browser toolbar expanded. Try larger text, VoiceOver labels, sound and Reduce Motion.
- Draw a circle with one finger. The page should stay still as you draw. Clear, redraw, submit and check the result. Try Peek and switch apps. Only your preview should be hidden until you choose to view it again.

### Android with Chrome

- Use the seven-character code to join. Try a narrow phone, large text, the photo picker, mute and TalkBack. Check **Play**, **Cards** and **Scores**, page through ten gifts and open the last one.
- Test Quick tap before and after GO, stop the clock near the target and confirm the volume and vibration where supported. Compare votes and totals with the iPhone.
- Refresh the same tab during a match and check that one seat, your hand and scores come back. Test both Wi-Fi and mobile data. Create a new phones-only room with the Android device as host and repeat the round.

### Both phones together

1. Start a laptop room. On the first phone choose **Quick round**, then **Rules**. Set the completion vote to three seconds and save. Confirm the other phone shows the new setting. Start the game. Open **Play a minigame** and check that the gifts disappear on both phones. Wait 25 seconds, check the gifts return, then try **Closest number**. Have both guess 42 for a tie and compare hands. Only the individual winner's phone should name their prize.
2. Let a completion vote expire. Only the controlling phone should offer both options. Reopen, let it expire again and discard it. No skip or points should be used. Check awards and the writer reveal on the display, then start another game. Verify the same room code.
3. In the lobby, have the controlling phone leave. The other phone should gain **Rules** and show as phone host on the laptop. Choose **End room for everyone** on that phone. The laptop should show a new code.
4. To test the skip limit with two players, select **Quick round**, then set four rounds in **Rules**. Ten presets cover eight turns. Use all three skips, check the fourth is disabled, then decline and vote. A rematch should restore all three skips.
5. If you have a third phone, join all three before starting a fresh match. Open **Play a minigame** and have the controlling phone leave. The next phone should take over the menu. Play **Lucky roll** on both remaining phones. After the roll, have the new controller leave too. The last phone should be able to return to the gifts and end the match without anyone touching the laptop.

## Source map

| Location | Responsibility |
| --- | --- |
| src/core | Deterministic game state, scoring, progression, votes, safe text, snapshots, powers and tests |
| src/ui/phone, src/core/bonus.ts | Mobile shortcuts, minigame menu, drawing pad, challenges, scoring and prizes |
| src/net/Transport.ts | Transport interface, verified Trystero identities, packets, code and portrait validation |
| src/net/session.svelte.ts | Host authority, tab checkpoints, presence, timekeeping, recovery and per-peer updates |
| src/net/match.ts | Per-seat match views, award visibility, writer reveal and replay disclosure |
| src/ui/screen, src/net/screenDemo.ts | Shared lobby, page-synced gifts and repeatable offline walkthrough |
| src/ui/online | Profile crop, invites, lobby, rules, gift board, animated turn, private hand, vote and score views |
| src/ui/online/Finale.svelte, AwardStage.svelte, Trophy.svelte, Replay.svelte | Lazy-loaded ceremony, award illustrations, writer credits and paged match log |
| src/ui/shared, src/styles | Original vector art, palettes, local fonts, focus, reduced motion and paper texture |
| src/audio/engine.ts | Web Audio oscillators, filtered noise, envelopes, compressor, levels and vibration |
| src/data | 125 presets, modifier menu, card definitions, avatars and keyword list |
| src/App.svelte, src/practice.ts, src/checkpoint.ts | Original local practice mode and recovery |
| e2e, scripts/export.mjs | Browser checks and standalone packaging |

## Rules reference

These rules apply to online rooms. The small pass-and-play practice mode uses its own fixed setup.

| Topic | Behavior |
| --- | --- |
| Lobby | 2–10 seats, 3 rounds by default, 1–30 configurable. The custom minimum defaults to 3 and ranges from 0–10. Each submission replaces that player's list. |
| Text | 1–140 Unicode code points per trimmed dare, up to 100 per player. Names use up to 24 code points. Case and extra spaces do not create distinct names. |
| Packs | Home is selected initially with 10 presets at Normal. Intensity is a ceiling applied to presets only. Each pack has 9 Chill, 9 Normal and 7 Wild prompts. If the filtered pool is too small, the host can change the count, intensity or selection. |
| Boxes | The mixed pool is shuffled once. Matching prompts after case, punctuation and spacing normalization are dealt once. A seeded shuffle of contributors assigns credit for shared wording. Custom text takes priority over matching presets. Start requires enough distinct prompts for every turn. Initial setup reserves one box per scheduled turn. Players can get their own submission. Gold chance defaults to 20% and becomes zero when all powers are disabled. |
| Reactions | 5 seconds. First valid attack wins. The current target has at least 2 seconds to defend, including against a last-moment attack. One attack plus one defense is the limit. |
| Double Dare and Swap | Double doubles effort, an optional timer and the completion award. Swap changes the performer without consuming their future scheduled turn. Reflect returns either effect to the attacker. Swaps require a connected new performer. You cannot Reflect a Swap that you played on yourself. |
| Block and Steal | The target can Block before opening, cancelling the turn and any pending attack. Steal draws one random card from the performer at window close unless blocked. |
| Peek and Reroll | Peek privately inspects one sealed box before selection. Reroll costs one point, keeps current modifiers and opens a spare without another attack window. It cannot spend a box reserved for a future turn. |
| Twist | Other players can attack during reactions. The performer can add a Twist after opening if none is applied. Do It Twice changes the task only. The balancing option is unavailable when Travel is selected. |
| Rewards | One random enabled card at start, one per minigame winner, one on a completed gold box, and one to every tied last-place player by visible score after each non-final round. At three cards, replace or decline a waiting offer. If Steal later opens up a slot, Keep fills it. Playing a card declines pending offers. |
| Skips | Three per player per match. No score penalty. You can always decline and open a vote. |
| Votes | Optional 30-second performance clock. Completion defaults to 10 seconds, excludes the performer and counts ties as Done. Missing votes abstain. With no ballots the phone host can reopen voting or discard the vote. |
| Ratings | Separate 8-second anonymous vote. Every participant gets the same acknowledgement. The engine ignores an author's own rating. Only aggregate preferences are stored. Full rating totals wait until reveal to avoid exposing custom prompts early. |
| Points | +2 for Done, +4 when doubled, 0 for Nope. Each like earns the author +1 up to +3 per dare regardless of completion. Raw likes remain uncapped. Secret credit enters public totals at reveal. Presets have no author credit. |
| Finish | Six award steps, reveal, final standings, rematch. Most Loved Dare and Chaos Writer show the prompts with the most likes and dislikes respectively. Writers appear in the credits and the subsequent Awards recap. Bravest counts completions, Best Dare Writer counts likes, Chicken of the Night counts skips and Master Saboteur counts attacks. Zero-value categories have no winner. Ties share awards. Rank by total, completions, then raw likes. |
| Replay | History shows up to eight boxes per page with public prompts, performers, effects, outcomes, points and tallies. A reroll creates a separate entry for the replaced box. Blocked, discarded-vote and absent entries carry no dare text or author. Unopened boxes stay private. Play again keeps settings and online seats, promotes spectators and resets match data. |

The keyword list is a limited English and Nepali prompt to rewrite obvious unsafe submissions. It can miss slang, intent and other languages or flag harmless wording. Agree on limits together and respect anyone who declines. The travel pack is designed for quiet seated play. Never involve bystanders without consent.

## Extend the game

- **Dares** — Add an object with fields `text` and `intensity` to one of the JSON files in src/data/packs. Use chill, normal or wild. Update the pack-count checks and preset maximum if you expand the catalogue.
- **Twists** — Add a stable ID, label and optional hint to src/data/twists.json. The engine reads this list directly. Update the expected menu count and add any contextual restrictions in powerups.ts.
- **Powerups** — Add a definition in src/data/powerups.ts. The Power type follows its keys. Implement eligibility, effect and defense in powerups.ts. Extend the Attack type if relevant. Add an SVG in Icon.svelte, a tip in Hand.svelte and an action in CardActions.svelte or Boxes.svelte. Add valid, invalid, and privacy tests, and update the expected card count.
- **Look and feel** — Change src/styles/tokens.css. Set the root element's data-theme attribute to dark to try the alternate palette. The normal bundle serves the two Latin WOFF2 subsets locally. Other writing systems use the device's font fallback.

