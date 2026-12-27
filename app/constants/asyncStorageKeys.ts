// source of truth for all keys in Async Storage
export const ASYNC_KEYS_NAME = {
  SW_ZSTORE_PRACTICE_ACTIVITY: "SW_ZSTORE_PRACTICE_ACTIVITY",
  SW_ZSTORE_PRACTICE_SESSION: "SW_ZSTORE_PRACTICE_SESSION",
  SW_ZSTORE_USER: "SW_ZSTORE_USER",
  SW_APP_IS_FIRST_BREATHING_PENDING: "SW_APP_IS_FIRST_BREATHING_PENDING",
  SW_APP_IS_BREATHING_PENDING: "SW_APP_IS_BREATHING_PENDING",
  SW_APP_IS_FIRST_SMOOTHSA_PENDING: "SW_APP_IS_FIRST_SMOOTHSA_PENDING",
  SW_ZSTORE_MOOD_CHECK: "SW_ZSTORE_MOOD_CHECK_V2",
  SW_ZSTORE_PRACTICE_CATEGORY_SUMMARY: "SW_ZSTORE_PRACTICE_CATEGORY_SUMMARY",
  SW_ZSTORE_REMINDERS: "SW_ZSTORE_REMINDERS",
  // No longer written. Listed so a logout still wipes what an older version left.
  SW_ZSTORE_ONBOARDING: "SW_ZSTORE_ONBOARDING",
  // Which of the two later start questions were already asked.
  SW_ZSTORE_START_ASKED: "SW_ZSTORE_START_ASKED",
  SW_ZSTORE_UNSENT_PRACTICES: "SW_ZSTORE_UNSENT_PRACTICES",
  // Which Library videos were watched to the end.
  SW_ZSTORE_LIBRARY_WATCHED: "SW_ZSTORE_LIBRARY_WATCHED",
  // "Who is next?": the friends met, their charms and the small tasks (hidden test).
  SW_ZSTORE_FRIENDS: "SW_ZSTORE_FRIENDS",
  SW_ZSTORE_TRENDS: "SW_ZSTORE_TRENDS",
  SW_ZSTORE_PACKS: "SW_ZSTORE_PACKS",
  SW_ZSTORE_IMPACT_ASSESSMENT: "SW_ZSTORE_IMPACT_ASSESSMENT",
  // No longer written. Listed so a logout still wipes what an older version left.
  SW_ZSTORE_STAMINA_NOTIFICATION: "SW_ZSTORE_STAMINA_NOTIFICATION",
  SW_ZSTORE_TOOL_CONSENT: "SW_ZSTORE_TOOL_CONSENT",
  SW_ZSTORE_AI_CALL_CONSENT: "SW_ZSTORE_AI_CALL_CONSENT",
  // User's chosen reading-guide voice/accent for the Voice Hover tool.
  SW_ZSTORE_VOICE_PREFERENCE: "SW_ZSTORE_VOICE_PREFERENCE",
  // Mirror Work reflection wording-rotation cursor (per-category last-used index).
  SW_MIRROR_REFLECTION_ROTATION: "@mirrorReflection:lastUsedIndices",
  // Mirror Work prompts already used to OPEN a session (for fresh-opener rotation).
  SW_MIRROR_PROMPT_SEEN: "@mirrorPrompts:seenOpeners",
  // The Progress report was removed on 25 Dec 2026. Kept so log out still wipes what older versions saved.
  SW_ZSTORE_PROGRESS_REPORT: "SW_ZSTORE_PROGRESS_REPORT",
  // Avatar Studio work-in-progress (survives an app kill mid-edit; cleared on save).
  SW_ZSTORE_AVATAR_DRAFT: "SW_ZSTORE_AVATAR_DRAFT",
  // Act-1 answers held on-device before an account exists. Health-adjacent, so
  // it must be wiped on logout like any other user-scoped store.
  SW_ZSTORE_ONBOARDING_DRAFT: "SW_ZSTORE_ONBOARDING_DRAFT",
  // Whether we have already offered to list the user in buddy discovery.
  // Holds NO entitlement — whether they ARE discoverable is the server's answer
  // (`user_preferences.discoverable`) and only the server's. This decides
  // whether the ask is made loudly or sits quietly, never whether they appear.
  SW_ZSTORE_DISCOVERY_PROMPT: "SW_ZSTORE_DISCOVERY_PROMPT",
  // Whether the user has asked to be left alone about finishing onboarding.
  // Holds NO entitlement — whether onboarding is COMPLETE is the server's
  // answer (`hasCompletedOnboarding`) and only the server's. This decides
  // volume, never access.
  SW_ZSTORE_ONBOARDING_NUDGE: "SW_ZSTORE_ONBOARDING_NUDGE",
  // Stores only our own bookkeeping — whether the one proactive permission ask
  // has happened, and any "Not now" snooze. The OS permission itself is never
  // cached here; it is read fresh, because the user can change it in system
  // settings without the app ever being told.
  SW_ZSTORE_NOTIFICATION_PERMISSION: "SW_ZSTORE_NOTIFICATION_PERMISSION",
  // Which top-matched program has already had its stamp slammed, and how often.
  // Holds NO entitlement and gates nothing but an animation — the TOP MATCH
  // watermark itself renders from the server's ranking either way.
  SW_ZSTORE_TOP_MATCH_STAMP: "SW_ZSTORE_TOP_MATCH_STAMP",
  // Program checkouts this phone started and has not seen end (intent id, tier
  // SKU, start time). Holds NO entitlement: it only keeps Buy disabled behind
  // "Checking your payment…" after the app was killed mid-purchase, until the
  // server grants the program or it is certain nothing was paid.
  SW_OPEN_CHECKOUTS: "SW_OPEN_CHECKOUTS",
};
