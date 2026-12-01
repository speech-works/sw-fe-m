# Release scripts

Run store tasks from this Mac with the store API keys. No browser, no Apple ID password, no `eas submit`.

| Command | What it does | Changes the store? |
|---|---|---|
| `npm run release:status` | Shows App Store versions, review submissions, latest builds, and every Play track | No |
| `npm run release:ios:upload [-- file.ipa]` | Uploads an .ipa to App Store Connect / TestFlight | Yes, after you type the phrase |
| `npm run release:android:draft [-- file.aab --track internal]` | Adds an .aab to one Play track as a **draft** release | Yes, after you type the phrase |

`npm run submit:ios:local` now runs `release:ios:upload`.

## Safety rules

- **Nothing changes a release without you.** Each write prints exactly what it will do. Then you must type a phrase such as `upload ios 1.0.6 (53)` in a real terminal. With no terminal (CI, an agent's shell) the script stops and sends nothing.
- **Nothing goes to review.** No script submits to Apple review. The Play commit uses `changesNotSentForReview=true`. If Google refuses that flag, the script deletes the edit and stops.
- **No App Store Connect writes.** The App Store Connect helper has GET only. Uploading a build does not attach it to a version or release it.
- **Play drafts only.** A draft is not rolled out and not reviewed. Releases already on the track stay as they are. If the track already has a draft, the script stops.
- **Play reads change nothing.** Reads use a temporary edit that is always deleted, never committed.

Roll out, attach a build, submit for review and release stay manual in App Store Connect and Play Console.

## Keys

Keys never go in the repo. `.gitignore` blocks `AuthKey_*.p8` and service account JSON files. The scripts also refuse a key inside the repo, or one that other users can read.

| Env var | Default |
|---|---|
| `SW_ASC_KEY_ID` | `7HNLZ9YZRG` (team key "speechworks-release", App Manager) |
| `SW_ASC_ISSUER_ID` | `26357d65-f630-417a-895c-d7cdff654e9f` |
| `SW_ASC_KEY_PATH` | `~/.appstoreconnect/private_keys/AuthKey_<SW_ASC_KEY_ID>.p8` |
| `SW_PLAY_JSON_KEY` | `~/.config/speechworks/play-service-account.json` |

The Play service account is `speechworks-release@speechworks-play-billing.iam.gserviceaccount.com`. It has release permissions for Speechworks only.

## Needs

Ruby with the `googleauth` and `jwt` gems. Both come with fastlane. Also `xcrun altool` (from Xcode) and `node`, to find the latest build in `dist/`.
