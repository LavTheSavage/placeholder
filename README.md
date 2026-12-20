# DarePop! · Phase 4 · 0.4.0

One laptop shows the party board. Each of 2–10 players controls a seat from a phone. The laptop runs the rules, shows the current player and scores, and handles the awards. It stays out of the turn order. You can still use **Create room** if the host wants a seat on their device.

## Try it by yourself

1. Open `dist/DarePop.html` in a desktop browser. Choose **Try screen demo**, then **Let’s play** if prompted. No installs or network connection are required.
2. Click box 1. A demo player plays Double Dare during the five-second countdown. After the reveal, choose **Vote now**. Expect **+4 pts** once the automatic votes finish.
3. Choose **Next turn**. Play the remaining two turns, then step through **Start awards**, **Reveal writers** and **Final scores**. Try **Replay**. **Play again** restarts the demo. The exit arrow takes you back home.

This demo uses the same turn, voting and scoring logic as a live match. It has a fixed three-box deck, three example players, two scripted card plays and simulated ballots. Closing or refreshing the demo ends it.

## Run a laptop room

1. Open the game on the laptop. For a fast desktop test use the standalone file in three fresh windows. Keep them visible side by side and stay online. For phones, open the same hosted HTTPS site on all devices. The prebuilt site archive extracts with `index.html`, `assets` and `licenses` at its root.
2. Choose **Host on laptop**. Select **Quick round** for one turn per player, optional custom dares and ten normal-or-chill Home presets. To try a longer match, use **Rules**. The default requires three dares from each player.
3. On each phone or player window, use **Join with a code**, enter the seven characters, set a unique name, choose a photo or character and select **Join room**. A hosted QR invitation prefills the code. The laptop lists players and readiness. Only the phones have the submission form. Use **Save dares** when writing your own.
4. Once two or more players are ready, select **Start game** on the laptop. Only the active player can open a gift. Paging through sealed gifts on that phone changes the laptop grid. Peek text and personal cards stay off the shared display. Everyone sees the public reveal and points. Perform the dare, tap **Vote now** on the active phone, vote on the other phones and rate on all phones.
5. Use the laptop for **Next turn**, a missed vote, a disconnected player’s free pass, the awards and **Play again**. Keep this tab visible and the laptop awake. Refresh the same tab to try to restore it. A deliberate **End room** disconnects everyone.

| Laptop key | Action |
| --- | --- |
| Tab, Shift + Tab, Enter and Space | Navigate and activate controls |
| F | Enter or leave fullscreen if supported |
| M | Toggle sound |
| N | Continue from a result, award or writer reveal when its button is available |
| 1, 2, 3 | In the demo, open the corresponding sealed gift |

The laptop is the trusted host. Its interface uses a public view with no personal hand or private preview. Its browser still processes the full room and keeps a recovery checkpoint in tab storage. Use a laptop you trust. Anyone who can inspect the host's storage can see hidden room data. The room code is for friends. Keep it off public streams.

## Cards, rewards and results

- **Eight cards.** The host can choose any combination in Rules. On your device, tap a card under Your cards for tips. When it can be played, an action appears on the board.
- **Gold boxes.** A crown, gold wrapping and sparkles mark gifts that reward a successful performance. The default chance is 20% per box. At three cards, you can replace one or decline the new card. The reward stays private.
- **Six awards.** The host advances the ceremony one award at a time. Friends see the same result together. Tied players and tied dares share awards. A category with a zero score shows a short message instead of naming a winner.
- **Writers and replay.** After the last award, see the writers, ratings and bonuses. Everyone can independently switch between Scores, Awards and Replay on the final screen. Replay includes votes, skips, the final performer, modifiers, reroll costs and discarded slots. Select Play again to reset this match and keep the room.

Use **v0.4.0 on every device**. Find the release number in How to play. Finish an existing game in its original version before opening a new room with this update. Profile photos, optional remembered profiles, sound preferences and one-device practice are still available.

## Create a room with the host as a player

**Fastest on desktop** — Open `dist/DarePop.html` in a current browser. The separately supplied `DarePop-v0.4.0.html` is the same file. Use two separate browser windows or devices with the same build, connected to the internet. If a phone shows raw text, a file preview, or a browser restriction, use the HTTPS option below. For local testing on one computer you can use two independent tabs at the Vite localhost address.

**Best on phones** — Serve the contents of `dist` from a static HTTPS site. Each client opens that site. A hosted room shows a QR code and a copyable join link. Tap the QR to enlarge it. A local file and a localhost address are specific to one device, so their lobby offers a room code instead.

1. Enter a player name. Tap **Use my photo** or choose an illustrated character. Choose **Create room** and read the safety note. Keep this tab open and active.
2. Friends open the invitation or select **Join with a code** and type the seven characters. Use a different name for each friend. A QR invitation also identifies the exact host.
3. The host can adjust rounds, minimum submissions, preset packs, preset count, preset intensity, all eight powerups, gold chance and timers in **Rules**. Everyone submits at least three dares by default. Press **Save dares** on each device and **Start game** on the host. A quick test works well with one round, one dare each and two presets.
4. The active player chooses a sealed box. A player with Peek can privately inspect one box before choosing. The others have five seconds to attack with Double Dare, Swap, Steal or Twist. The target can defend with Block or Reflect when eligible. After opening, optionally choose a Twist or spend a point on Reroll if you hold the card and a spare box remains. Perform the dare and tap **Vote now**, or start the optional timer. The clock starts the vote automatically when it expires.
5. Everyone except the performer votes **Done!** or **Nope**. A separate private like or dislike follows. The host advances after seeing the result. At the last result, tap **Start awards**, then **Next award** to advance. Finish with **Reveal writers** and **Final scores**. The final standings include writer bonuses.
6. Check **Replay** before the host selects **Play again**. A rematch clears the history and keeps the connected group in the room. The game does not save a permanent replay archive.

### Quick two-player card check

Use two people, one round, one custom dare each and zero presets. Select **No cards**, then enable **Double Dare** and set **Gold box chance** to **100%**. Start the game after saving both submissions. Have the other player tap Double Dare in the countdown. Complete the dare, vote Done, then have both players tap Like. The performer should earn four points and a new card. Only the non-writer’s like counts, so the writer should gain one point when the credits appear. A free skip on the next turn takes you to the awards. Check both names in the credits. In Scores, tap Show point breakdown to see +1 from writing for the writer and four points from turns for the performer. Check both entries in Replay, then try Dares I wrote on each phone. Play again should keep the room code.

For a second game, use **All cards** and add extra presets. With only one card selected, every draw gives that card. Use this to try Peek or Reroll directly. Reroll requires one more box than the scheduled turns.

Use **Try one-device practice** for the original three-character pass-and-play game with no network. Practice uses built-in illustrations, six preset boxes, two rounds, no cards and untimed votes. The fixed first deal makes demonstrations repeatable. The separate `dist/DarePop-Practice.html` opens directly in practice.

## Photos, names and privacy

The camera button opens your device's file picker. Choose a supported photo up to 20 MB. JPEG and PNG are good choices. Zoom and drag the preview, or adjust both axes with the sliders. Then select **Use photo**. DarePop redraws the crop into a 160 × 160 JPEG, limits its data URL to 24,576 characters and sends that thumbnail to the room. The original photo stays on your device. Your choice appears in the lobby, turn banner, live scores, awards, credits, replay and final standings.

Tap your portrait at the top to change, replace or remove a photo, even during play. Your choice applies immediately. **Remember me on this device** saves your name and thumbnail or character for future games in this browser. Leave it unchecked on shared devices. Unchecking removes the saved profile. The room uses temporary tab storage independently for reconnection. Draft storage is scoped to the room, seat and lobby stage. It is cleared on submission, game start or a deliberate exit. A network interruption can delay a photo removal until the host receives an update. Temporary disconnects retain a seat’s thumbnail so refreshing can restore it. The host's tab keeps a recovery copy including the room's thumbnails. Room members can save anything shown to them, so use a photo you are comfortable sharing with everyone in the room, including late arrivals.

The host runs the game and must be trusted. Other players receive only their own hand and submissions, public scores and revealed content. The app stores aggregate dare preferences and the list of seats that have rated. It does not save a choice beside a voter's name. The host receives individual actions while processing them. In small groups vote results may be easy to infer. Share codes privately. There is no account, photo-hosting service or application database.

## Internet and recovery

- Trystero uses public Nostr relays for discovery and browser WebRTC data channels for gameplay. Public signal services and peer connectivity can fail independently. Some mobile, school and hotel networks block direct WebRTC. There is no guaranteed TURN relay. If joining stalls, confirm the code and host tab, then retry on a different connection. The same Wi-Fi with internet is a useful first test.
- A normal reload of the same tab restores the seat and asks the host for current data. The host also saves a tab checkpoint. Browser storage restrictions, closing the tab or opening a fresh tab can lose that identity. Do not duplicate a playing tab. An intentional **Leave** releases a lobby seat and marks a current player away.
- An absent performer can be passed for free by the host. An empty completion vote can be reopened or decided by the host. Late arrivals can watch while seats are available, then play in the rematch. There are ten total seats, including spectators.
- If the host disappears, guests retain the last visible scores and can retry or exit. There is no automatic host transfer. Hidden writer bonuses only enter the displayed score at the end. Keep the host device awake.
- The next phases cover the dedicated phone layout, offline installation and offline pairing. A downloaded file contains the whole interface but multiplayer still needs internet discovery.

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
| npm run export | Build the site and both standalone HTML files |
| npm run preview | Serve the most recent build on localhost |
| npm run test:watch | Watch unit tests while editing |
| npm run coverage | Measure executable core coverage and write coverage/index.html |
| npm run test:browser | Export and exercise local, hosted and WebRTC scenarios |
| npm run test:table | Test ten players with a playing host and with an extra laptop display in Chromium |

## Static hosting

To test on phones without a local build, use the prebuilt site ZIP. Upload its extracted contents to a static HTTPS host of your choice. Keep the three root entries together. Open the resulting HTTPS address in a browser on the laptop. Choose **Host on laptop** to show a scannable QR. You can instead use the contents of the project's `dist` folder. The release files do not create a public site by themselves.

**GitHub Pages** — Use a Pages source branch and put the contents of `dist` at its root, including `index.html`, `assets` and `licenses`. In the repository's Pages settings select that branch and its root. Open the resulting HTTPS address, create a fresh room, and scan its QR from another device. Relative asset paths support project subdirectories.

**Cloudflare Pages** — Use the extracted project as the root directory with Node 24, `npm run build` as the build command and `dist` as the output directory. Alternatively use the supplied dist folder as a prebuilt site. Keep the generated files together. No server process, secret or runtime environment variable is required. Hosting is separate from the files in this release.

The hosted build loads the animated award stage and trophy illustrations on demand. The initial download includes the controls, fallback ceremony, credits and results. Keep the generated assets together for the duration of any match. The two single-file exports embed all code, fonts, graphics and notices so the ceremony can open without fetching another file.

## Real-phone checks

### iPhone · Safari

- Scan the laptop QR and join. Add a photo and check that the laptop shows it. Rotate the phone during your turn. Reload the same tab and verify the laptop shows one restored player with the same score.
- Set Rules on the laptop to No cards, then enable Peek and save. On the active phone tap Peek and choose a box. Confirm neither the laptop nor another phone displays its text before the actual reveal.

- Run the quick two-player card check above on a hosted HTTPS copy. Look for the crown and shimmer. Check the curtain, trophy and sound together, then retry with Reduce Motion. Verify the winner’s photo, author credit, last replay entry and Play again are reachable.
- With Peek enabled, inspect a box. Switch apps, then return. Check the preview stays covered and View peek again works. Refresh that same tab and verify the preview is restored only on the performing phone. Use the private discard and confirm the text and author are hidden in Replay.

- Use Share invite when available, then scan the enlarged QR from another device. Confirm both show the same room code. Enter a name and choose a photo from Photos. Verify orientation, drag crop, the keyboard, and that **Use photo** stays reachable. Change back to the frog while a friend watches.
- Confirm the first tap enables sound, then test volume and mute. Rotate during box selection, use larger text and Reduce Motion, and check the bottom actions around Safari's toolbar and safe area. Listen to VoiceOver labels for the gift number and vote choices.
- Edit a submitted dare and refresh before saving. Verify the edit survives, use Undo edits, then refresh the host tab separately. Verify one seat per person, saved submissions, correct scores and the same room code. Test a short lock and return with the host awake. Observe any network recovery delay.

### Android · Chrome

- Join the laptop with the seven-character code. Select Quick round on the laptop. On your turn use More boxes. The laptop should show page two with the same gift. Return to page one, pick a box, check the countdown and finish voting. Compare the phone and laptop scores.
- Let every eligible voter time out once. On the laptop choose Reopen vote. After awards and final scores, start a rematch and confirm that your phone keeps its seat.

- Test on a narrow screen with all eight cards. Try the Twist menu, check that Bus / Travel hides the standing option, and confirm Reroll costs one point. Fill your hand through gold and catch-up cards. Replace one card, then decline another and verify the three-card limit.
- If Steal opens a slot with a reward waiting, verify Keep adds a card without replacing another one. Finish at least nine boxes and page through Replay in both directions. Change filters from the last page and confirm the list resets to the start. Compare ratings, bonuses, final ranks and each tie with the other phone. Check that the ceremony advances together even when a phone reconnects.

- Test a narrow mid-range phone with larger text. Check the photo picker, a large portrait image, zoom, **Remove**, and optional remembering after reopening. Confirm no horizontal scrolling on the game board.
- Try Double Dare near timeout and answer with Block. Check countdown audio, supported vibration, smooth opening, a quick double tap during voting, accessible TalkBack labels, and turning sound off.
- Enter a mistyped code and try Edit room code. Test mobile data against Wi-Fi, then swap host roles in a new room. Let a vote expire, use a free skip, discard an uncomfortable dare, finish a game and rematch. Close the host tab and check the guests' last visible scores.

### Three-device check

Use three different names and the same release on all devices. To get a Swap and Reflect matchup more often, enable just those two cards and set the gold chance to 100%. On the first phone’s turn, the second phone plays Swap and targets the third. If the third has Reflect, return the dare to the second phone. Only the new performer should have Vote now. Split the two completion votes evenly. Done should win, the performer should earn two points, and the replay should show both players’ card actions. Confirm that the original schedule is unchanged on the next turn.

## Source map

| Location | Responsibility |
| --- | --- |
| src/core | Deterministic game state, scoring, progression, votes, safe text, snapshots, powers and tests |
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
| Rewards | One random enabled card at start, one on a completed gold box, and one to every tied last-place player by visible score after each non-final round. At three cards, replace or decline a waiting offer. If Steal later opens up a slot, Keep fills it. Playing a card declines pending offers. |
| Safety | First skip free per player, then −1. Any active participant can flag during performance or voting. A player who used Peek can flag their preview privately and pick again if a spare exists. A flag removes the text and author from replay, clears effects and votes, and draws a free replacement if one is available. Otherwise the turn ends. |
| Votes | Optional 30-second performance clock. Completion defaults to 10 seconds, excludes the performer and counts ties as Done. Missing votes abstain. With no ballots, the host can reopen or decide. |
| Ratings | Separate 8-second anonymous vote. Every participant gets the same acknowledgement. The engine ignores an author's own rating. Only aggregate preferences are stored. Full rating totals wait until reveal to avoid exposing custom prompts early. |
| Points | +2 for Done, +4 when doubled, 0 for Nope. Each like earns the author +1 up to +3 per dare regardless of completion. Raw likes remain uncapped. Secret credit enters public totals at reveal. Presets have no author credit. |
| Finish | Six award steps, reveal, final standings, rematch. Most Loved Dare and Chaos Writer show the prompts with the most likes and dislikes respectively. Writers appear in the credits and the subsequent Awards recap. Bravest counts completions, Best Dare Writer counts likes, Chicken of the Night counts skips and Master Saboteur counts attacks. Zero-value categories have no winner. Ties share awards. Rank by total, completions, then raw likes. |
| Replay | History shows up to eight boxes per page with public prompts, performers, effects, outcomes, points and tallies. A reroll creates a separate entry for the replaced box. A zero-ballot completion shows Host decision. Blocked, flagged and absent entries carry no dare text or author. Unopened boxes stay private. Play again keeps settings and online seats, promotes spectators and resets match data. |

The keyword list is a limited English and Nepali prompt to rewrite obvious unsafe submissions. It can miss slang, intent and other languages or flag harmless wording. Keep the free discard available. The travel pack is designed for quiet seated play. Never involve bystanders without consent.

## Extend the game

- **Dares** — Add an object with fields `text` and `intensity` to one of the JSON files in src/data/packs. Use chill, normal or wild. Update the pack-count checks and preset maximum if you expand the catalogue.
- **Twists** — Add a stable ID, label and optional hint to src/data/twists.json. The engine reads this list directly. Update the expected menu count and add any contextual restrictions in powerups.ts.
- **Powerups** — Add a definition in src/data/powerups.ts. The Power type follows its keys. Implement eligibility, effect and defense in powerups.ts. Extend the Attack type if relevant. Add an SVG in Icon.svelte, a tip in Hand.svelte and an action in CardActions.svelte or Boxes.svelte. Add valid, invalid, and privacy tests, and update the expected card count.
- **Look and feel** — Change src/styles/tokens.css. Set the root element's data-theme attribute to dark to try the alternate palette. The normal bundle serves the two Latin WOFF2 subsets locally. Other writing systems use the device's font fallback.

#   p l a c e h o l d e r  
 