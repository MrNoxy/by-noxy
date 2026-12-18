# Purrfect Blocks v2.2

A private bakery puzzle by Noxy. The ZIP is ready for static hosting. Its root contains index.html, both illustrations, the bundled Firebase browser SDK, scripts, fonts and the art collection. No build step or npm installation is required to play.

## Start here

1. Open index.html directly to play as a guest. Accounts and rankings use the hosted version. On a computer you can also run `python3 -m http.server 8080 --bind 127.0.0.1` from the directory containing index.html, then open [the local game](http://127.0.0.1:8080/).
2. The supplied config.js points to purrfect-blocks-d7cf0. The game uses Firebase Authentication with email and password, plus Realtime Database. No other Firebase product is required.
3. For live scores, open [Firebase Realtime Database](https://console.firebase.google.com/project/purrfect-blocks-d7cf0/database/purrfect-blocks-d7cf0-default-rtdb/rules) and select **Rules**. Save a copy of the current rules. For a database dedicated to this game, paste the contents of database.rules.json and click **Publish**. Publishing a full rules file replaces the existing rules. For a shared database, merge only the purrfectV2 subtree under rules, preserving unrelated rules. Check that ancestor rules do not already allow broad reads or writes. The included score index is essential.
4. In [Authentication](https://console.firebase.google.com/project/purrfect-blocks-d7cf0/authentication/providers), keep Email/Password enabled. If browser referrer restrictions apply to your web API key, allow your exact hosting origin. This game uses standard password sign-in and Firebase's default reset page. If you later add a custom redirect, add the host under Authentication → Settings → Authorized domains. Do not enter a repository path there.
5. On the hosted game, create an account with a nickname, place a piece, then return to the menu and open Leaderboard. The first score should appear after sync. A second account can test ranking. Use the account button to rename or sign out.

## Keep the game private

The owner-only link has a ChatGPT access check before the game's optional Firebase sign-in. These are separate. Firebase accounts do not restrict access to the static files. Leave GitHub Pages disabled if you want to keep the game private. A private GitHub repository can still have a public Pages site.

If you later choose to host with GitHub Pages and have the necessary rights, extract the ZIP and commit its contents with index.html at the repository root. Under Settings → Pages, choose Deploy from a branch, the intended branch and /(root). For the existing repo, the normal URL would be https://mrnoxy.github.io/by-noxy/. All runtime asset references are relative. Use a single root, without a second nested game folder. game.html redirects to the menu for old links. GitHub does not install Firebase rules. The web config is intended for clients. Never add a service account file, Admin SDK key, account password or access token to this folder.

## Progress and privacy

Guest and signed-in play have separate local boards, undo history and best scores. Guest progress from the previous release on the same origin is converted to the new 10× scale. Scores from another domain or local file stay on that origin. The account best syncs across devices. A game in progress stays in this browser.

The score table lives at purrfectV2/scores/{uid}. Each entry has a nickname and a personal best. Email and password stay out of the database. Signed-in users can query the top 50 and see score records with their Firebase user IDs. Ties share the same displayed rank. Nicknames are not unique. The rules limit writes to the owner's record, reject lower scores, check names and reject extra fields. Scores are computed on the device. A modified client can submit a fabricated high score for its own account. Use this for casual play.

## Gameplay

- Bakery music starts on your first interaction. Use the speaker button to mute or restore all audio. Settings lets you switch effects and music separately. On the first upgrade, music turns on for players who had effects enabled. Your subsequent choice is saved.
- The mobile game keeps five controls in a single row. The scalloped awning and gingham extend into available screen edges. Safari controls and the status bar may cover part of the decoration.

- Move freely with a mouse, pen or finger. On touchscreens the bottom of the piece sits above your fingertip. Settings → Touch lift offers Low, Medium and High. The preview tolerates a small overhang at the rim and light finger jitter. Release places the piece on the highlighted cells. Green means a fit and red means a collision. Drag away from the board until the highlight disappears to cancel. Tap a cat and tap its intended center as an alternative. Keyboard controls are 1–3, arrows, Enter and Escape.
- Clear rows and columns. Surviving connected fragments get their own outlines. A single clear creates a sweep. A double adds a jumping cat. Triples add a crown and glow. Four or more or an empty board bring out two extra cats. The animation switch and system reduced-motion preference apply.
- Score = (10 × squares placed + 100 × lines² × current combo + clean-sweep bonus) × multiplier. The sweep bonus is 2,000. Three placements without a clear reset the combo. Five lines outside a boost give three double-score moves.
- Every random tray is built in a legal order and shuffled. A large piece may require a clear first. The dealer favors multiple immediate options, snug fits and line clears. It gives extra help on the first five trays, when space runs low, after misses and for three trays after a revive. It considers the last 12 shapes and varies piece families. There is one refill per run. Player choices can still leave no moves.
- Settings → New game offers an empty board or the starter puzzle. For the starter, put the pink horizontal bar in the gap on row six.

## Editing and tests

The game uses logic.js, art.js, game.js, menu.js, style.css and config.js. The art folder holds the 222 reference SVGs. In play, art.js draws the shapes so that cuts work for any remaining outline. Change that file and run `node export.cjs` to regenerate the art and standalone guest build.

With Node 22+, run `node test.cjs` to test placement coordinates, transformations, scoring and 3,000 planned moves. For optional developer tasks, `npm install` installs the versions listed in package.json. Run `npm run bundle` after editing tools/cloud.cjs. Run `npm run test:firebase` with Java 21 and Firebase CLI installed. The test only uses the demo-purrfect local emulators. No production config is passed to the test.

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
