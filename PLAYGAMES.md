# Google Play Games Services — Install & Wiring Guide

Shadow Ronin already speaks to a generic Play Games bridge in
`src/core/PlayServices.js`. To make it real on Android you need three
things: (1) a Capacitor plugin that exposes the Games SDK, (2) game
records in the Play Console, (3) the IDs from that console filled into
`ACHIEVEMENT_MAP` / `LEADERBOARD_MAP`.

## 1. Install the Capacitor plugin

As of 2024 the community plugin of choice is:

```bash
npm install @openforge/capacitor-google-play-games-services
npx cap sync android
```

If that package isn't available in your environment any plugin that
exposes `GooglePlayGames` or `GameServices` under `window.Capacitor.Plugins`
will be auto-detected by `PlayServices._resolvePlugin()`. The expected
method surface is:

```ts
interface Plugin {
  signIn(): Promise<void>;
  submitScore(opts: { leaderboardId: string, score: number }): Promise<void>;
  showLeaderboard(opts: { leaderboardId: string }): Promise<void>;
  unlockAchievement(opts: { achievementId: string }): Promise<void>;
}
```

Adapt the method names in `PlayServices.js` if your chosen plugin uses
different ones — each callsite is a one-liner.

## 2. Set up Play Console records

1. Go to **Play Console → Grow → Play Games Services → Setup and management**.
2. Create achievements that mirror `DailyRewardScene.ACHIEVEMENTS` — IDs:
   `first_blood`, `warrior`, `champion`, `legend`, `combo_3/5/10`,
   `arena_5/10/20`, `rich`, `collector`, `chapter1/5/10`, `level10`,
   `level25`.
3. Create leaderboards: `arena_waves`, `arena_score`, `global_rankings`.
4. Publish them as **testing** first so you don't spam live players.

## 3. Wire the IDs

Replace each `CgkI_REPLACE_*` string in `src/core/PlayServices.js` with
the resource ID the console shows for the matching record. Keys are
the internal game IDs — do not rename those.

## 4. Android OAuth client

Play Games Services requires a Google Cloud Platform project, an
OAuth2 client for your app (SHA-1 signed), and the client ID wired
into `android/app/src/main/res/values/strings.xml` as `app_id`.
See the plugin docs for platform-specific steps.

## 5. Test

```bash
npm run build && npx cap sync android && npx cap open android
```

After signing in, unlock an achievement via the Daily Rewards scene —
watch logcat for `[PlayServices] unlockAchievement …` messages and
verify the achievement pops in-game.

## 6. Fallback behaviour

On web/dev, PlayServices detects no plugin and quietly queues calls.
Achievement clicks still work in the game's own UI, they just aren't
mirrored to Google. This means you can develop without the plugin
installed and integrate later without touching scene code.
