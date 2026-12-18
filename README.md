# Purrfect Blocks v3.1 • The Giving Tree

A private bakery puzzle. The ZIP is ready for static hosting. Its root contains index.html, three illustrations, the bundled Firebase browser SDK, scripts, fonts and the art collection. No build step or npm installation is required to play.

## Start here

1. Open index.html directly to play as a guest. Accounts and rankings use the hosted version. On a computer you can also run `python3 -m http.server 8080 --bind 127.0.0.1` from the directory containing index.html, then open [the local game](http://127.0.0.1:8080/).
2. The supplied config.js points to purrfect-blocks-d7cf0. The game uses Firebase Authentication with email and password, plus Realtime Database. No other Firebase product is required.
3. For live scores AND account rewards, open [Firebase Realtime Database](https://console.firebase.google.com/project/purrfect-blocks-d7cf0/database/purrfect-blocks-d7cf0-default-rtdb/rules) and select **Rules**. Save a copy of the current rules. For a database dedicated to this game, paste the contents of database.rules.json and click **Publish**. Publishing a full rules file replaces the existing rules. For a shared database, merge only the purrfectV2 subtree under rules, preserving unrelated rules. Check that ancestor rules do not already allow broad reads or writes. The included score index is essential. Keep scores and add or replace the bakeries sibling under purrfectV2. The v3.1 rules allow saving a custom mix. Do not copy only the scores section.
4. In [Authentication](https://console.firebase.google.com/project/purrfect-blocks-d7cf0/authentication/providers), keep Email/Password enabled. If browser referrer restrictions apply to your web API key, allow your exact hosting origin. This game uses standard password sign-in and Firebase's default reset page. If you later add a custom redirect, add the host under Authentication → Settings → Authorized domains. Do not enter a repository path there.
5. On the hosted game, create an account with a nickname, place a piece, then return to the menu and open Leaderboard. The first score should appear after sync. A second account can test ranking. Use the account button to rename or sign out.

## Christmas 2026

Sign in with a game account. From 18 December 2026 through 6 January 2027 inclusive, every line lights one bulb. A row and a column cleared together give two lights and ten Cookies. Finish at your own pace. All four rewards are automatically owned when you hit their targets. To preview, tap a card on the Giving Tree. To equip, tap a cat in Inventory and select Equip. For a custom selection use Inventory → Edit mix, tap the cats you want, then Save mix. All includes future unlocks. The original six cats are free to everyone.

| Lights | Permanent Christmas skin |
| --- | --- |
| 3 | Ginger Snap |
| 9 | Holly Berry |
| 18 | Frost Queen |
| 30 | Santa Paws |

Each signed-in account starts with 20 Cookies and gets 5 per new line, including after the event. The shop offers Peppermint (35), Hot Cocoa (50), Moonbeam (65), Honey Bee (90), Sakura (110) and Snowberry (140). Cookies have no cash value. A purchase unlocks the skin permanently. Select Equip to wear it. Replaying a cleared line with Undo does not pay it twice.

Guest play and the standalone HTML offer a preview only. Creating a new account on the same site and browser moves your guest run, best score and undo once. Signing in to an existing account keeps its own board. Guest clears earn no retroactive Cookies or lights. If a signed-in device loses connectivity, leave its browser data intact and reconnect with the same account. Pending line credits retry from that browser. Sync before the event ends to earn lights. The shop waits for a database connection. For an existing shortcut, reopen the updated site. Fullscreen is offered in Settings on browsers exposing the fullscreen API. Browser and system overlays can still limit coverage.

## Check the upgrade

1. After publishing the new rules, sign in and open the shop. Check that the balance starts at 20 for an account with no prior v3 progress.
2. Clear three lines. The balance should reach 35. During the event, Ginger Snap should also unlock.
3. Buy Peppermint, select Equip, and reopen the same account. Verify that Peppermint remains equipped and that the balance decreased by 35.

## Keep the game private

The owner-only link has a ChatGPT access check before the game's optional Firebase sign-in. These are separate. Firebase accounts do not restrict access to the static files. Leave GitHub Pages disabled if you want to keep the game private. A private GitHub repository can still have a public Pages site.

If you later choose to host with GitHub Pages and have the necessary rights, extract the ZIP and commit its contents with index.html at the repository root. Under Settings → Pages, choose Deploy from a branch, the intended branch and /(root). All runtime asset references are relative. Use a single root, without a second nested game folder. game.html redirects to the menu for old links. GitHub does not install Firebase rules. The web config is intended for clients. Never add a service account file, Admin SDK key, account password or access token to this folder.

## Progress and privacy

Guest and signed-in play have separate local boards, undo history and best scores. Only older saves from before the v3 storage format need the original score conversion. Scores from another domain or local file stay on that origin. The account best syncs across devices. A game in progress stays in this browser.

The score table lives at purrfectV2/scores/{uid}. Each entry has a nickname and a personal best. Email and password stay out of the database. Signed-in users can query the top 50 and see score records with their Firebase user IDs. Ties share the same displayed rank. Nicknames are not unique. The rules limit writes to the owner's record, reject lower scores, check names and reject extra fields. Scores are computed on the device. A modified client can submit a fabricated high score for its own account. Use this for casual play.

Reward records are private to the matching Firebase UID at purrfectV2/bakeries/{uid}. They hold cumulative lines, winter lines, purchased skin flags, equipment and device counters. The wallet is calculated from these values. Database transactions handle concurrent activity. The supplied rules check ownership, spending, unlock thresholds, server time and bounded increases. Gameplay still runs in the browser. Modified clients could simulate clears, so keep rewards cosmetic. Avoid running the same board simultaneously in multiple tabs.

## Gameplay

- Bakery music starts on your first interaction. Use the speaker button to mute or restore all audio. Settings lets you switch effects and music separately. On the first upgrade, music turns on for players who had effects enabled. Your subsequent choice is saved.
- The mobile game keeps five controls in a single row. The scalloped awning and gingham extend into available screen edges. Safari controls and the status bar may cover part of the decoration.

- Move freely with a mouse, pen or finger. On touchscreens the bottom of the piece sits above your fingertip. Settings → Touch lift offers Low, Medium and High. The preview tolerates a small overhang at the rim and light finger jitter. Release places the piece on the highlighted cells. Green means a fit and red means a collision. Drag away from the board until the highlight disappears to cancel. Tap a cat and tap its intended center as an alternative. Keyboard controls are 1–3, arrows, Enter and Escape.
- Clear rows and columns. Surviving connected fragments get their own outlines. A single clear creates a sweep. A double adds a jumping cat. Triples add a crown and glow. Four or more or an empty board bring out two extra cats. The animation switch and system reduced-motion preference apply.
- Score = (10 × squares placed + 100 × lines² × current combo + clean-sweep bonus) × multiplier. The sweep bonus is 2,000. Three placements without a clear reset the combo. Five lines outside a boost give three double-score moves.
- Every random tray is built in a legal order and shuffled. A large piece may require a clear first. The dealer favors multiple immediate options, snug fits and line clears. It gives extra help on the first five trays, when space runs low, after misses and for three trays after a revive. It considers the last 12 shapes and varies piece families. If a line clear leaves no playable piece, you get a fresh tray at no cost. There is also one manual revive per run. Player choices can still leave no moves.
- Settings → New game offers an empty board or the starter puzzle. For the starter, put the pink horizontal bar in the gap on row six.

## Editing and tests

The game uses logic.js, art.js, progress.js, economy.js, gifts.js, game.js, menu.js, style.css and config.js. The art folder holds the 592 reference SVGs. In play, art.js draws the shapes so that cuts work for any remaining outline. Change that file and run `node export.cjs` to regenerate the art and standalone guest build.

With Node 22+, run `npm test` to test placement coordinates, transformations, scoring and 3,000 planned moves. For optional developer tasks, `npm install` installs the versions listed in package.json. Run `npm run bundle` after editing tools/cloud.cjs. If you change event dates, unlock levels or prices, update economy.js, regenerate rules using `node tools/build-rules.cjs`, test and deploy both together. Changing existing prices will recalculate balances. Run `npm run test:firebase` with Java 21 and Firebase CLI installed. The test only uses the demo-purrfect local emulators. No production config is passed to the test.

The character artwork is fan art based on the provided references. No character license is granted. Fredoka's license is in OFL.txt and Firebase's license is in Firebase-LICENSE.txt.

## References

- [GitHub Pages visibility](https://docs.github.com/en/enterprise-cloud@latest/pages/getting-started-with-github-pages/creating-a-github-pages-site)
- [Setting a Pages source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
- [Firebase Authentication](https://firebase.google.com/docs/auth/web/password-auth)
- [Realtime Database rules](https://firebase.google.com/docs/database/security)
- [Firebase API keys](https://firebase.google.com/docs/projects/api-keys)



## Comparing trays

With a trusted copy of the previous release, run `node tools/compare-deals.cjs ../v2.1/logic.js` using the path to its logic.js. The script replays 2,000 mid-game board samples generated by seeded, simulated play with the previous dealer. Both dealers see the same saved positions and recent history. The samples exclude empty opening trays. The results describe available placements, not human reaction times.

- **immediate** counts boards where at least one piece can clear a line immediately.
- **doublechoice** counts boards where two or more different tray slots can each clear on the first move.
- **multi** counts boards with a simultaneous clear of at least two lines available.
- **all** counts boards where every piece has at least one legal first move.
- **big** counts 3×3, 2×3 and 3×2 blocks across all 6,000 slots. **repeat** counts slots with a shape from the previous tray, including orientation.
